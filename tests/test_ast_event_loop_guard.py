import ast
import json
import os
from pathlib import Path
import pytest


_OFFLOAD_WRAPPERS = {"to_thread", "run_bounded_ai_call", "run_in_executor"}
_BLOCKING_METHODS = {"execute", "upload", "remove", "create_bucket"}


def _blocking_name(call_node: ast.Call) -> str | None:
    func = call_node.func
    if isinstance(func, ast.Attribute) and func.attr in _BLOCKING_METHODS:
        return f".{func.attr}()"
    if isinstance(func, ast.Name) and func.id == "chat_with_groq":
        return "chat_with_groq()"
    if isinstance(func, ast.Attribute) and func.attr == "chat_with_groq":
        return "chat_with_groq()"
    return None


def _contains_direct_blocking(node: ast.AST) -> list[str]:
    """Scan a sync helper body for direct blocking I/O calls."""
    calls: list[str] = []
    for child in ast.walk(node):
        if isinstance(child, ast.Call):
            hit = _blocking_name(child)
            if hit:
                calls.append(hit)
    return calls


def _find_unwrapped_blocking_calls(async_fn: ast.AsyncFunctionDef) -> list[str]:
    """
    Detect synchronous blocking I/O inside an `async def` (with or without `await`)
    that is NOT offloaded via `asyncio.to_thread`, `run_in_executor`, or `run_bounded_ai_call`.
    """
    # Map nested sync helper functions inside this async_def that execute blocking calls
    blocking_local_helpers: dict[str, list[str]] = {}
    for stmt in async_fn.body:
        for inner in ast.walk(stmt):
            if isinstance(inner, ast.FunctionDef):
                inner_hits = _contains_direct_blocking(inner)
                if inner_hits:
                    blocking_local_helpers[inner.name] = inner_hits

    violations: list[str] = []

    def _visit(node: ast.AST) -> None:
        for child in ast.iter_child_nodes(node):
            # Do not descend into nested function/class/lambda definitions directly;
            # blocking helpers are flagged if invoked outside an offload wrapper.
            if isinstance(child, (ast.FunctionDef, ast.AsyncFunctionDef, ast.ClassDef, ast.Lambda)):
                continue

            if isinstance(child, ast.Call):
                callee_name = (
                    child.func.id
                    if isinstance(child.func, ast.Name)
                    else (child.func.attr if isinstance(child.func, ast.Attribute) else "")
                )
                if callee_name in _OFFLOAD_WRAPPERS:
                    # The offloaded target & its arguments run on a worker threadpool.
                    continue

                hit = _blocking_name(child)
                if hit:
                    violations.append(hit)
                elif isinstance(child.func, ast.Name) and child.func.id in blocking_local_helpers:
                    violations.extend(blocking_local_helpers[child.func.id])

            _visit(child)

    _visit(async_fn)
    return sorted(set(violations))


def test_ast_guard_no_unblocked_sync_execute_or_groq_in_async_def():
    """
    GAP 8 & P0-07: AST-based regression guard ensuring no `async def` function
    can execute synchronous blocking calls (.execute(), .upload(), .remove(),
    .create_bucket(), or chat_with_groq()) directly on the asyncio event loop,
    even when `await` is used elsewhere in the same coroutine.
    """
    repo_root = Path(__file__).resolve().parent.parent
    allowlist_path = repo_root / "tests" / "p0_1b_allowlist.json"
    assert allowlist_path.exists(), f"Allowlist missing at {allowlist_path}"

    with open(allowlist_path, "r", encoding="utf-8") as f:
        allowlist_data = json.load(f)

    # Keyed by (normalized_relative_path, function_name)
    allowlist = {
        (item["file"].replace("\\", "/"), item["function"]): item
        for item in allowlist_data
    }

    scan_dirs = [repo_root / "backend" / "routers", repo_root / "backend" / "services"]
    violations = []

    for scan_dir in scan_dirs:
        for py_file in scan_dir.rglob("*.py"):
            rel_path = py_file.relative_to(repo_root).as_posix()
            try:
                with open(py_file, "r", encoding="utf-8") as src:
                    tree = ast.parse(src.read(), filename=str(py_file))
            except Exception as e:
                pytest.fail(f"Failed to parse AST for {rel_path}: {e}")

            for node in ast.walk(tree):
                if isinstance(node, ast.AsyncFunctionDef):
                    blocking_calls = _find_unwrapped_blocking_calls(node)
                    if blocking_calls:
                        key = (rel_path, node.name)
                        if key not in allowlist:
                            violations.append({
                                "file": rel_path,
                                "function": node.name,
                                "line": node.lineno,
                                "calls": blocking_calls,
                            })

    if violations:
        msg = (
            f"Found {len(violations)} unblocked async def functions with synchronous I/O "
            f"(.execute() / .upload() / chat_with_groq()) on the event loop:\n"
        )
        for v in violations:
            msg += f"  - {v['file']}:{v['line']} in `{v['function']}()`: called {v['calls']}\n"
        msg += "\nFix by converting to `def` (if route) or offloading to threadpool via `to_thread`/`run_bounded_ai_call`."
        pytest.fail(msg)
