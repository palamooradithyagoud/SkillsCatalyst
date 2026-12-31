import re
import logging
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
from typing import Optional, Tuple, Dict, Any, List
from fastapi import APIRouter, Depends
from backend.services.supabase_service import get_supabase
from backend.services.auth_service import get_current_user_id, is_valid_uuid
from backend.services.streak_service import (
    is_missing_schema_column_error,
    normalize_active_dates,
    resolve_effective_streak,
)
from backend.routers.profile import _clean_handle

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/dashboard", tags=["dashboard"])
_DASHBOARD_EXECUTOR = ThreadPoolExecutor(max_workers=10, thread_name_prefix="dashboard_db")

ROADMAP_SPECS = {
    "c-programming": {
        "name": "C Programming Mastery",
        "nodes": [
            "1. Introduction", "2. Setting Up", "3. Variables",
            "4. Data Types", "5. Operators", "6. Control Flow", "7. Functions",
            "8. Pointers & Memory", "9. Arrays", "10. Strings", "11. User Defined Types", "12. Common Data Structures",
            "13. Structuring Codebase", "14. Error Handling", "15. File I/O", "16. Standard Library", "17. Build & Compilation",
            "18. Debugging", "19. Testing", "20. Idioms & Design Patterns", "21. Concurrency & Process Management", "22. C Standards"
        ]
    },
    "cpp-programming": {
        "name": "C++ Development Mastery",
        "nodes": [
            "1. Introduction to Language", "2. Setting up your Environment", "3. Basic Operations", "4. Control Flow & Statements", "5. Functions", "6. Data Types", "7. Pointers and References", "8. Structuring Codebase", "9. Structures and Classes", "10. Templates", "11. Language Concepts", "12. Exception Handling", "13. Standard Library + STL", "14. Debuggers", "15. Compilers", "16. Build Systems", "17. Package Managers", "18. Working with Libraries", "19. Frameworks", "20. Idioms", "21. Standards"
        ]
    },
    "python-mastery": {
        "name": "Python Programming",
        "nodes": [
            "1. Introduction",
            "2. Strings",
            "3. Data Structures",
            "4. Variables & Data Types",
            "5. Conditional Statements",
            "6. Loops",
            "7. Arrays",
            "8. Functions",
            "9. Decorators",
            "10. Modules & Packages",
            "11. Object-Oriented Programming",
            "12. Exception Handling",
            "13. Multithreading",
        ]
    },
    "java-spring-boot": {
        "name": "Java & Spring Boot Mastery",
        "nodes": [
            "1. Learn the Basics", "2. Object Oriented Programming", "3. Exception Handling", "4. Lambda & Modern Java", "5. Collections", "6. Dependency Injection", "7. I/O Operations", "8. Concurrency", "9. Core Java Utilities", "10. Functional Programming", "11. Build Tools", "12. Web Frameworks", "13. Database Access", "14. Logging Frameworks", "15. Testing"
        ]
    },
    "react-development": {
        "name": "React Mastery",
        "nodes": [
            "1. CLI Tools", "2. Components", "3. Hooks", "4. Routers", "5. State Management", "6. Writing CSS", "7. Component Libraries", "8. Headless Component Libraries", "9. API Calls", "10. Testing", "11. Frameworks", "12. Forms", "13. Types & Validation", "14. Advanced Topics", "15. Mobile Applications"
        ]
    },
    "nextjs-framework": {
        "name": "Next.js Mastery",
        "nodes": [
            "1. Introduction", "2. Getting Started", "3. Routing", "4. Structuring Routes", "5. Working with data", "6. Rendering & Runtimes", "7. Writing CSS", "8. Optimizations", "9. Configuring", "10. Testing", "11. Deployment"
        ]
    },
    "nodejs-runtime": {
        "name": "Node.js Architecture Mastery",
        "nodes": [
            "1. Introduction to Node.js", "2. Modules", "3. Package Management (npm & npx)", "4. Async Programming", "5. Error Handling", "6. Working with Files", "7. Command Line Apps", "8. Building & Consuming APIs", "9. Development & Templating Tools", "10. Working with Databases", "11. Process & App Management", "12. Testing & Logging", "13. Debugging & Performance"
        ]
    },
    "full-stack-developer": {
        "name": "Full Stack Developer Track",
        "nodes": [
            "HTML", "CSS", "JavaScript", "Checkpoint - Static Webpages", "Checkpoint - Interactivity",
            "Git", "GitHub", "Checkpoint - Collaborative Work", "npm", "Checkpoint - External Packages",
            "React", "Tailwind CSS", "Checkpoint - Frontend Apps",
            "Node.js", "Checkpoint - CLI Apps", "PostgreSQL", "Checkpoint - Simple CRUD Apps",
            "RESTful APIs", "JWT Auth", "Redis", "Checkpoint - Complete App",
            "Linux Basics", "Basic AWS Services (EC2, S3, VPC, Route53, SES)", "Checkpoint - Deployment",
            "Monit", "Checkpoint - Monitoring", "GitHub Actions", "Checkpoint - CI / CD",
            "Ansible", "Checkpoint - Automation", "Terraform", "Checkpoint - Infrastructure"
        ]
    },
    "ai-engineer": {
        "name": "AI Engineer Track",
        "nodes": [
            "Introduction to AI Engineering", "LLM Fundamentals & Tokenization", "Sampling Parameters (Temperature, Top-K, Top-P)",
            "Prompting Techniques (Zero-Shot, Few-Shot, ReAct, CoT)", "Prompt Anatomy & System Prompting", "Model Interaction (Function Calling, Streaming)",
            "Context Engineering & Compaction", "Closed Models (Claude, Gemini, GPT-4o, Cohere)", "Open Source Models (Llama 3, DeepSeek, Qwen)",
            "Hugging Face Ecosystem & Transformers.js", "Local LLM Runtimes (Ollama, LM Studio)", "APIs & SDKs (OpenAI, Anthropic, Gemini)",
            "What are Embeddings & Semantic Search", "Embedding Models (OpenAI, Sentence Transformers)", "Popular Vector DBs (Pinecone, Chroma, Supabase, FAISS)", "Implementing Vector Search & Indexing",
            "What are RAGs & RAG Usecases", "Chunking & Retrieval Pipelines", "RAG Frameworks (LangChain, LlamaIndex, RAGFlow)", "RAG vs Fine-tuning",
            "AI Agents & Multi-Agent Workflows", "Agent SDKs & Tools Calling", "Model Context Protocol (MCP Host, Client, Server)", "Building & Connecting MCP Servers (Local & Remote)",
            "AI Safety, Bias & Prompt Injection Attacks", "Safety Best Practices & Content Moderation APIs", "LLM Observability & Tracing (LangSmith, Langfuse, Helicone)", "LLM Evaluations & Regression Testing (DeepEval, RAGAS)",
            "Multimodal AI (Vision, DALL-E, Whisper, Speech-to-Text)", "Multimodal Application Frameworks", "AI Coding & Dev Tools (Claude Code, Cursor, Windsurf)"
        ]
    },
    "data-analyst": {
        "name": "Data Analyst Track",
        "nodes": [
            "Introduction & Types of Data Analytics", "Key Concepts of Data (Collection, Cleanup, Exploration)", "Excel Analysis & Functions (VLOOKUP, IF, CONCAT, TRIM)", "Excel Charting & Pivot Tables",
            "SQL Database Querying (Joins, CTEs, Aggregations)", "Data Collection (CSV, APIs, Web Scraping)", "Data Cleanup & Transformation (Pandas, Dplyr)", "Handling Missing Data, Outliers & Duplicates",
            "Measures of Central Tendency & Dispersion (Mean, Std Dev, Variance)", "Distribution Shapes (Skewness, Kurtosis)", "Descriptive & Exploratory Analysis", "Statistical Analysis (Hypothesis Testing, Correlation, Regression)",
            "BI Dashboarding (Power BI & Tableau)", "Data Visualization Libraries (Matplotlib, Seaborn, ggplot2)", "Chart Types (Bar, Histograms, Line, Heatmaps, Funnel)",
            "Machine Learning Fundamentals (Supervised & Unsupervised)", "Popular ML Algorithms (Decision Trees, KNN, K-Means, Logistic Regression)", "Model Evaluation Techniques", "Big Data Technologies (Hadoop, Spark, MapReduce)", "Portfolio Projects & Kaggle Competitions"
        ]
    },
    "data-scientist": {
        "name": "Data Scientist Track",
        "nodes": [
            "Inferential Statistics", "Bayesian Probability", "Confidence Intervals", "Sampling Methods",
            "Feature Engineering", "XGBoost & Random Forests", "Hyperparameter Tuning", "ROC-AUC Scoring",
            "Neural Net Architectures", "Time Series Forecasting", "Text Mining & Sentiment",
            "PySpark MLlib", "BigQuery ML", "Distributed Feature Store",
            "FastAPI Model Endpoint", "A/B Test Deployment", "Model Drift Tracking"
        ]
    },
    "devops-engineer": {
        "name": "DevOps Engineer Track",
        "nodes": [
            "1. Learn a Programming Language", "2. Operating System", "3. Terminal Knowledge", "4. Version Control Systems", "5. VCS Hosting", "6. Containers", "7. What is and how to setup X ?", "8. Networking & Protocols", "9. Cloud Providers", "10. Serverless", "11. Provisioning", "12. Configuration Management", "13. CI / CD Tools", "14. Secret Management", "15. Infrastructure Monitoring", "16. Logs Management", "17. Container Orchestration", "18. Observability & Application Monitoring", "19. Artifact Management", "20. GitOps", "21. Service Mesh"
        ]
    },
    "cybersecurity": {
        "name": "Cybersecurity Specialist Track",
        "nodes": [
            "TCP/IP & SSL/TLS Protocols", "Linux Security Hardening", "PKI & Encryption",
            "Nmap Reconnaissance", "Metasploit Exploitation", "Burp Suite Web Security", "OWASP Top 10",
            "Firewall & IDS/IPS Config", "Zero Trust Architecture", "VPN & Tunnels", "Endpoint Protection",
            "Splunk / Elastic SIEM", "Wireshark Packet Analysis", "Threat Hunting Playbooks",
            "SOC2 & ISO 27001 Audit", "PCI-DSS Security Controls", "PenTest Final Reports"
        ]
    },
    "machine-learning": {
        "name": "Machine Learning Engineer Track",
        "nodes": [
            "Calculus (Derivatives, Partial Derivatives, Gradients, Jacobian, Hessian)", "Linear Algebra (Vectors, Matrices, SVD, Eigenvalues, Diagonalization)", "Probability & Statistics (Bayes Theorem, Random Variables, Distributions)", "Python Programming & OOP Syntax", "Essential Libraries (NumPy, Pandas, Matplotlib, Seaborn)",
            "Data Sources & Formats (SQL/NoSQL, APIs, CSV, JSON, Parquet)", "Data Preprocessing & Cleaning Techniques", "Feature Engineering, Selection & Scaling", "Dimensionality Reduction (PCA, Autoencoders)",
            "Supervised Classification (KNN, Logistic Regression, SVM, Decision Trees, Random Forest, XGBoost)", "Supervised Regression (Linear, Polynomial, Lasso, Ridge, ElasticNet)", "Unsupervised Clustering (Exclusive, Overlapping, Hierarchical, Probabilistic)", "Reinforcement Learning (DQN, Policy Gradient, Actor-Critic, Q-Learning)", "Scikit-Learn ML Pipelines (Train-Test Split, Tuning, Model Selection)",
            "Model Evaluation Metrics (Accuracy, Precision, Recall, F1, ROC-AUC, Confusion Matrix)", "Validation Techniques (K-Fold Cross Validation, LOOCV)", "Neural Network Basics (Perceptrons, Backpropagation, Activations, Loss Functions)", "Deep Learning Frameworks (PyTorch, TensorFlow, Keras)", "Convolutional Neural Networks (CNNs) & Applications", "Recurrent Neural Networks (RNN, GRU, LSTM)",
            "Attention Mechanisms & Transformers (Self-Attention, Multi-Head)", "Generative Adversarial Networks (GANs) & Autoencoders", "Natural Language Processing (Tokenization, Lemmatization, Embeddings)", "Explainable AI (XAI)"
        ]
    }
}

def _normalize_rid(rid: str) -> str:
    if not rid:
        return "python-mastery"
    clean = str(rid).lower().strip()
    if "cpp" in clean or "c++" in clean or "2. c++" in clean:
        return "cpp-programming"
    if "c-prog" in clean or "c prog" in clean or "systems c" in clean or "c programming" in clean or "1. c" in clean:
        return "c-programming"
    if "python" in clean:
        return "python-mastery"
    if "java" in clean or "spring" in clean:
        return "java-spring-boot"
    if "react" in clean and "native" not in clean:
        return "react-development"
    if "next" in clean:
        return "nextjs-framework"
    if "node" in clean:
        return "nodejs-runtime"
    if "machine learning" in clean or "ml engineer" in clean or "machine-learning" in clean:
        return "machine-learning"
    if "ai" in clean or "ai engineer" in clean:
        return "ai-engineer"
    if "data analyst" in clean or "analyst" in clean:
        return "data-analyst"
    if "data scientist" in clean or "scientist" in clean:
        return "data-scientist"
    if "cyber" in clean or "security" in clean or "hacking" in clean:
        return "cybersecurity"
    if "devops" in clean or "cloud" in clean:
        return "devops-engineer"
    if "full" in clean or "web" in clean:
        return "full-stack-developer"
    return clean


def _build_roadmap_item(rid: str, completed_set: set, last_timestamp: str = None) -> dict:
    completed_count = len(completed_set)
    matched_key = _normalize_rid(rid)

    spec = ROADMAP_SPECS.get(matched_key)
    if spec:
        title = spec["name"]
        spec_nodes = spec["nodes"]
        total_milestones = len(spec_nodes)
        progress_percent = min(100, round((completed_count / max(1, total_milestones)) * 100))

        current_node = None
        next_node = None
        for node in spec_nodes:
            if node in completed_set or any(c.lower() in node.lower() for c in completed_set if isinstance(c, str)):
                current_node = node
            elif not next_node:
                next_node = node

        current_module = {"id": current_node, "title": current_node} if current_node else None
        next_module = {"id": next_node, "title": next_node} if next_node else {"id": "completed", "title": "Roadmap Completed 🎉"}
    else:
        title = re.sub(r'^\d+\.\s*', '', str(rid)).replace("-", " ").title()
        total_milestones = max(15, completed_count)
        progress_percent = min(100, round((completed_count / total_milestones) * 100))
        current_module = None
        next_module = {"id": "next", "title": "Next Milestone Topic"}

    return {
        "roadmap_id": matched_key,
        "title": title,
        "progress_percent": progress_percent,
        "completed_milestones": completed_count,
        "total_milestones": total_milestones,
        "current_module": current_module,
        "next_module": next_module,
        "last_activity_at": last_timestamp
    }


def _parse_utc_date(raw_ts: Any) -> Optional[Any]:
    """Parses ISO-8601 timestamp into a UTC calendar date."""
    if not raw_ts:
        return None
    text = str(raw_ts).strip()
    if not text:
        return None
    try:
        dt = datetime.fromisoformat(text.replace("Z", "+00:00"))
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=timezone.utc)
        return dt.astimezone(timezone.utc).date()
    except Exception:
        match = re.match(r"^(\d{4}-\d{2}-\d{2})", text)
        if match:
            try:
                return datetime.strptime(match.group(1), "%Y-%m-%d").date()
            except Exception:
                return None
    return None


def _fetch_roadmap_rows(sb, user_id: str) -> List[Dict[str, Any]]:
    """Fetches user's roadmap_progress rows safely (short-circuiting non-UUID guests)."""
    if not sb or not is_valid_uuid(user_id):
        return []
    try:
        res = (
            sb.table("roadmap_progress")
            .select("roadmap_id, node_id, status, completed_at")
            .eq("user_id", user_id)
            .order("completed_at", desc=True)
            .execute()
        )
        rows = getattr(res, "data", None)
        return rows if isinstance(rows, list) else []
    except Exception as e:
        logger.error(f"Dashboard roadmap query error: {type(e).__name__}")
        return []


def _aggregate_roadmap_rows(rows: List[Dict[str, Any]]) -> Dict[str, Any]:
    """Aggregates raw roadmap_progress rows into active roadmap summary + full roadmap list."""
    if not rows:
        return {"has_active_roadmap": False}

    grouped: Dict[str, Dict[str, Any]] = {}
    for row in rows:
        if not isinstance(row, dict):
            continue
        raw_rid = row.get("roadmap_id")
        if not raw_rid:
            continue
        key = _normalize_rid(str(raw_rid))
        if key not in grouped:
            grouped[key] = {
                "completed_set": set(),
                "last_ts": row.get("completed_at"),
            }
        node_id = row.get("node_id")
        status_val = str(row.get("status") or "").lower()
        if status_val == "completed" and node_id and str(node_id) != "_roadmap_enrolled":
            grouped[key]["completed_set"].add(str(node_id))
        if not grouped[key]["last_ts"] and row.get("completed_at"):
            grouped[key]["last_ts"] = row.get("completed_at")

    if not grouped:
        return {"has_active_roadmap": False}

    items = [
        _build_roadmap_item(rid, meta["completed_set"], meta["last_ts"])
        for rid, meta in grouped.items()
    ]
    primary = items[0]
    return {
        "has_active_roadmap": True,
        "roadmap_id": primary["roadmap_id"],
        "title": primary["title"],
        "progress_percent": primary["progress_percent"],
        "completed_milestones": primary["completed_milestones"],
        "total_milestones": primary["total_milestones"],
        "current_module": primary["current_module"],
        "next_module": primary["next_module"],
        "last_activity_at": primary["last_activity_at"],
        "roadmaps": items,
    }


def _fetch_weekly_activity_timestamps(sb, user_id: str, cutoff_iso: str) -> List[Any]:
    """Fetches real 7-day learning/practice timestamps from video, aptitude, and question attempts."""
    timestamps: List[Any] = []
    if not sb or not is_valid_uuid(user_id):
        return timestamps

    for table_name, col_name, extra_eq in (
        ("video_progress", "completed_at, updated_at", ("watched", True)),
        ("user_aptitude_attempts", "attempted_at", None),
        ("question_attempts", "attempted_at", None),
    ):
        try:
            date_filter_col = "updated_at" if table_name == "video_progress" else "attempted_at"
            query = sb.table(table_name).select(col_name).eq("user_id", user_id)
            if extra_eq:
                query = query.eq(extra_eq[0], extra_eq[1])
            res = query.gte(date_filter_col, cutoff_iso).execute()
            rows = getattr(res, "data", None)
            if isinstance(rows, list):
                for row in rows:
                    if isinstance(row, dict):
                        ts = row.get("completed_at") or row.get("updated_at") or row.get("attempted_at")
                        if ts:
                            timestamps.append(ts)
        except Exception as e:
            logger.debug(f"Dashboard weekly activity notice ({table_name}): {type(e).__name__}")

    return timestamps


def _build_weekly_chart_data(roadmap_rows: List[Dict[str, Any]], activity_timestamps: List[Any]) -> List[Dict[str, Any]]:
    """Builds chronological 7-day UTC activity series ending today."""
    today = datetime.now(timezone.utc).date()
    window_dates = [today - timedelta(days=offset) for offset in range(6, -1, -1)]
    day_counts = {d: 0 for d in window_dates}

    for row in roadmap_rows:
        if not isinstance(row, dict):
            continue
        if str(row.get("status") or "").lower() == "completed" and str(row.get("node_id") or "") != "_roadmap_enrolled":
            dt = _parse_utc_date(row.get("completed_at"))
            if dt in day_counts:
                day_counts[dt] += 1

    for raw_ts in activity_timestamps:
        dt = _parse_utc_date(raw_ts)
        if dt in day_counts:
            day_counts[dt] += 1

    return [{"day": d.strftime("%a"), "solved": day_counts[d]} for d in window_dates]


def get_active_roadmap_data(user_id: str) -> dict:
    if not is_valid_uuid(user_id):
        return {"has_active_roadmap": False}
    sb = get_supabase()
    if not sb:
        return {"has_active_roadmap": False}
    return _aggregate_roadmap_rows(_fetch_roadmap_rows(sb, user_id))


@router.get("/active-roadmap")
def get_active_roadmap_endpoint(user_id: str = Depends(get_current_user_id)):
    return get_active_roadmap_data(user_id)


@router.delete("/active-roadmap/{roadmap_id}")
def delete_active_roadmap_endpoint(roadmap_id: str, user_id: str = Depends(get_current_user_id)):
    if not is_valid_uuid(user_id):
        return {"success": False, "message": "Authenticated user required to manage roadmaps"}
    sb = get_supabase()
    if sb:
        norm_id = _normalize_rid(roadmap_id)
        candidates = list({roadmap_id, norm_id})
        try:
            sb.table("roadmap_progress").delete().eq("user_id", user_id).in_("roadmap_id", candidates).execute()
        except Exception as e:
            logger.error(f"Failed deleting roadmap progress: {type(e).__name__}")
            return {"success": False, "message": "Could not remove roadmap progress"}
    return {"success": True, "message": f"Removed roadmap {roadmap_id}"}


def _fetch_learning_metrics(sb, user_id: str) -> Tuple[int, int, int]:
    """Fetches saved playlists and calculates total and completed video counts."""
    saved_playlists_count = 0
    total_videos = 0
    completed_count = 0
    try:
        res_saved = (
            sb.table("saved_playlists")
            .select("playlist_id, video_count")
            .eq("user_id", user_id)
            .execute()
        )
        saved_pids = []
        if res_saved.data:
            saved_playlists_count = len(res_saved.data)
            for row in res_saved.data:
                pid = row.get("playlist_id")
                if pid:
                    saved_pids.append(pid)
                vc_str = str(row.get("video_count", "0"))
                match = re.search(r'\d+', vc_str)
                if match:
                    total_videos += int(match.group())

        if saved_pids:
            res_completed = (
                sb.table("video_progress")
                .select("video_id", count="exact")
                .eq("user_id", user_id)
                .in_("playlist_id", saved_pids)
                .eq("watched", True)
                .execute()
            )
            completed_count = res_completed.count or (len(res_completed.data) if res_completed.data else 0)
    except Exception as e:
        logger.error(f"Dashboard learning metrics query error: {type(e).__name__}")

    return saved_playlists_count, total_videos, completed_count


def _fetch_coding_profiles(sb, user_id: str) -> Dict[str, Any]:
    """Fetches and parses external coding profile stats (LeetCode, GFG, Codeforces, etc.)."""
    extracted_solved = 0
    leetcode_solved = 0
    leetcode_easy = 0
    leetcode_med = 0
    leetcode_hard = 0
    leetcode_user = ""
    leetcode_ranking = 0
    leetcode_configured = False
    try:
        res_code = (
            sb.table("user_coding_profiles")
            .select("leetcode_url, stats_json")
            .eq("user_id", user_id)
            .execute()
        )
        if res_code.data and len(res_code.data) > 0:
            code_row = res_code.data[0]
            stats_json = code_row.get("stats_json") or {}
            raw_lc_url = code_row.get("leetcode_url") or ""

            lc = stats_json.get("leetcode", {})
            if isinstance(lc, dict) and (lc.get("configured") or "total_solved" in lc):
                leetcode_configured = True
                leetcode_solved = lc.get("total_solved") or lc.get("solved") or 0
                leetcode_easy = lc.get("easy_solved", 0)
                leetcode_med = lc.get("medium_solved", 0)
                leetcode_hard = lc.get("hard_solved", 0)
                leetcode_user = lc.get("username", "") or _clean_handle(raw_lc_url)
                leetcode_ranking = lc.get("ranking", 0)
            elif raw_lc_url:
                leetcode_user = _clean_handle(raw_lc_url)
                leetcode_configured = bool(leetcode_user)

            for platform, pdata in stats_json.items():
                if isinstance(pdata, dict):
                    ts = pdata.get("total_solved") or pdata.get("solved") or 0
                    if isinstance(ts, (int, float)):
                        extracted_solved += int(ts)
    except Exception as e:
        logger.error(f"Dashboard coding profiles query error: {type(e).__name__}")

    problems_solved = extracted_solved if extracted_solved > 0 else leetcode_solved
    return {
        "problems_solved": problems_solved,
        "leetcode_solved": leetcode_solved,
        "leetcode_easy": leetcode_easy,
        "leetcode_med": leetcode_med,
        "leetcode_hard": leetcode_hard,
        "leetcode_user": leetcode_user,
        "leetcode_ranking": leetcode_ranking,
        "leetcode_configured": leetcode_configured,
    }


def _fetch_academic_profile(sb, user_id: str) -> Optional[str]:
    """Fetches user's full name from academic profile if populated."""
    try:
        res_profile = (
            sb.table("user_academic_profile")
            .select("full_name")
            .eq("user_id", user_id)
            .execute()
        )
        if res_profile.data and res_profile.data[0].get("full_name"):
            name_val = res_profile.data[0].get("full_name")
            if name_val:
                return name_val
    except Exception as e:
        logger.error(f"Dashboard academic profile query error: {type(e).__name__}")
    return None


def _fetch_user_progress(sb, user_id: str) -> Dict[str, Any]:
    """Fetches user gamification progress stats (success rate, effective streak, level, XP, diamonds, freezes)."""
    stats: Dict[str, Any] = {
        "success_rate": 0.0,
        "streak_days": 0,
        "level": 0,
        "total_xp": 0,
        "diamonds": 0,
        "streak_freezes": 0,
        "last_login_date": None,
        "active_dates": [],
        "resume_score": 0,
    }
    res_user_prog = None
    for cols in (
        "success_rate, resume_readiness_score, streak_days, last_login_date, level, total_xp, diamonds, streak_freezes, last_freeze_date, active_dates",
        "success_rate, resume_readiness_score, streak_days, last_login_date, level, total_xp",
    ):
        try:
            res_user_prog = (
                sb.table("user_progress")
                .select(cols)
                .eq("user_id", user_id)
                .execute()
            )
            break
        except Exception as e:
            if "diamonds" in cols and is_missing_schema_column_error(e):
                continue
            logger.error(f"Dashboard user progress query error: {type(e).__name__}")
            return stats

    if res_user_prog and res_user_prog.data and len(res_user_prog.data) > 0:
        prog_row = res_user_prog.data[0]
        raw_last_login = prog_row.get("last_login_date")
        freezes_val = int(prog_row.get("streak_freezes") or 0) if prog_row.get("streak_freezes") is not None else 0
        stats["success_rate"] = float(prog_row.get("success_rate") or 0.0)
        stats["streak_days"] = resolve_effective_streak(
            prog_row.get("streak_days"),
            raw_last_login,
            streak_freezes=freezes_val,
            last_freeze_date=prog_row.get("last_freeze_date"),
        )
        stats["level"] = int(prog_row.get("level") or 0)
        stats["total_xp"] = int(prog_row.get("total_xp") or 0)
        stats["diamonds"] = max(0, int(prog_row.get("diamonds") or 0))
        stats["streak_freezes"] = max(0, freezes_val)
        stats["last_login_date"] = str(raw_last_login)[:10] if raw_last_login else None
        stats["active_dates"] = normalize_active_dates(
            prog_row.get("active_dates"),
            stats["last_login_date"],
        )
        if prog_row.get("resume_readiness_score"):
            stats["resume_score"] = round(float(prog_row.get("resume_readiness_score")))

    return stats


def _fetch_resume_score(sb, user_id: str) -> Optional[int]:
    """Fetches latest resume review score from resume_scores table."""
    try:
        res_resume = (
            sb.table("resume_scores")
            .select("overall_score, ats_compatibility_score")
            .eq("user_id", user_id)
            .order("created_at", desc=True)
            .limit(1)
            .execute()
        )
        if res_resume.data and len(res_resume.data) > 0:
            sc = res_resume.data[0].get("overall_score") or res_resume.data[0].get("ats_compatibility_score")
            if sc is not None:
                return round(float(sc))
    except Exception as e:
        logger.error(f"Dashboard resume score query error: {type(e).__name__}")
    return None


@router.get("")
def get_dashboard_data(user_id: str = Depends(get_current_user_id)):
    # user_id is now guaranteed to be a valid authenticated Supabase UUID (auth raises 401 otherwise)
    sb = get_supabase()
    completed_count = 0
    total_videos = 0
    problems_solved = 0
    saved_playlists_count = 0
    user_success_rate = 0.0
    display_name = user_id.split("@")[0] if "@" in user_id else user_id
    user_streak = 0
    user_level = 0
    user_total_xp = 0
    user_diamonds = 0
    user_streak_freezes = 0
    user_last_login_date: Optional[str] = None
    user_active_dates: List[str] = []
    resume_score = 0
    leetcode_easy = 0
    leetcode_med = 0
    leetcode_hard = 0
    leetcode_user = ""
    leetcode_solved = 0
    leetcode_ranking = 0
    leetcode_configured = False

    roadmap_rows: List[Dict[str, Any]] = []
    weekly_timestamps: List[Any] = []
    cutoff_iso = (datetime.now(timezone.utc).date() - timedelta(days=6)).isoformat() + "T00:00:00+00:00"

    if sb:
        # Submit all independent database queries concurrently to eliminate sequential network round trips
        f_learn = _DASHBOARD_EXECUTOR.submit(_fetch_learning_metrics, sb, user_id)
        f_coding = _DASHBOARD_EXECUTOR.submit(_fetch_coding_profiles, sb, user_id)
        f_academic = _DASHBOARD_EXECUTOR.submit(_fetch_academic_profile, sb, user_id)
        f_prog = _DASHBOARD_EXECUTOR.submit(_fetch_user_progress, sb, user_id)
        f_resume = _DASHBOARD_EXECUTOR.submit(_fetch_resume_score, sb, user_id)
        f_roadmap = _DASHBOARD_EXECUTOR.submit(_fetch_roadmap_rows, sb, user_id)
        f_weekly = _DASHBOARD_EXECUTOR.submit(_fetch_weekly_activity_timestamps, sb, user_id, cutoff_iso)

        try:
            saved_playlists_count, total_videos, completed_count = f_learn.result()
        except Exception as e:
            logger.error(f"Dashboard learning metrics retrieval error: {type(e).__name__}")

        try:
            coding_data = f_coding.result()
            problems_solved = coding_data["problems_solved"]
            leetcode_solved = coding_data["leetcode_solved"]
            leetcode_easy = coding_data["leetcode_easy"]
            leetcode_med = coding_data["leetcode_med"]
            leetcode_hard = coding_data["leetcode_hard"]
            leetcode_user = coding_data["leetcode_user"]
            leetcode_ranking = coding_data["leetcode_ranking"]
            leetcode_configured = coding_data["leetcode_configured"]
        except Exception as e:
            logger.error(f"Dashboard coding profiles retrieval error: {type(e).__name__}")

        try:
            name_val = f_academic.result()
            if name_val:
                display_name = name_val
        except Exception as e:
            logger.error(f"Dashboard academic profile retrieval error: {type(e).__name__}")

        prog_resume_score = 0
        try:
            prog_stats = f_prog.result()
            user_success_rate = prog_stats["success_rate"]
            user_streak = prog_stats["streak_days"]
            user_level = prog_stats["level"]
            user_total_xp = prog_stats["total_xp"]
            user_diamonds = prog_stats["diamonds"]
            user_streak_freezes = prog_stats["streak_freezes"]
            user_last_login_date = prog_stats["last_login_date"]
            user_active_dates = prog_stats["active_dates"]
            prog_resume_score = prog_stats["resume_score"]
        except Exception as e:
            logger.error(f"Dashboard user progress retrieval error: {type(e).__name__}")

        try:
            res_score = f_resume.result()
            if res_score is not None:
                resume_score = res_score
            elif prog_resume_score:
                resume_score = prog_resume_score
        except Exception as e:
            logger.error(f"Dashboard resume score retrieval error: {type(e).__name__}")

        try:
            roadmap_rows = f_roadmap.result()
        except Exception as e:
            logger.error(f"Dashboard roadmap rows retrieval error: {type(e).__name__}")

        try:
            weekly_timestamps = f_weekly.result()
        except Exception as e:
            logger.error(f"Dashboard weekly activity retrieval error: {type(e).__name__}")

    active_rm = _aggregate_roadmap_rows(roadmap_rows)
    roadmap_completed_count = int(active_rm.get("completed_milestones") or 0)
    roadmap_pct = int(active_rm.get("progress_percent") or 0)
    active_roadmap_name = str(active_rm.get("title") or "")
    next_mod = active_rm.get("next_module")
    next_topic = next_mod.get("title", "") if isinstance(next_mod, dict) else (str(next_mod) if next_mod else "")
    roadmap_total = int(active_rm.get("total_milestones") or 0)
    roadmap_subtitle = (
        f"{roadmap_completed_count}/{roadmap_total} milestones completed"
        if active_rm.get("has_active_roadmap")
        else "No active roadmap"
    )
    weekly_chart_data = _build_weekly_chart_data(roadmap_rows, weekly_timestamps)

    if total_videos > 0:
        if completed_count > total_videos:
            total_videos = completed_count
        pct = round((completed_count / total_videos) * 100)
        subtitle_text = f"{completed_count}/{total_videos} videos completed"
    elif completed_count > 0:
        pct = 0
        subtitle_text = f"{completed_count} video{'s' if completed_count != 1 else ''} completed"
    else:
        pct = 0
        subtitle_text = "0 videos completed"

    calc_success_rate = round(user_success_rate) if user_success_rate > 0 else (75 if problems_solved > 0 else 0)
    resume_subtitle = f"ATS Score: {resume_score}/100" if resume_score > 0 else "No upload yet"

    # Calculate Personal Readiness Index (PRI) with 15% Learning Progress weight
    coding_score = min(100.0, (problems_solved / 50.0) * 100.0)
    pri_score = round((resume_score * 0.35) + (coding_score * 0.35) + (pct * 0.15) + (roadmap_pct * 0.15), 1)

    interview_unlocked = pri_score >= 50.0
    interview_subtitle = (
        f"Ready for placements ({pri_score}% PRI)"
        if interview_unlocked
        else (
            f"Unlocks at 50% PRI ({round(pri_score)}% current)"
            if pri_score > 0
            else "Unlocks at 50% readiness"
        )
    )

    leetcode_subtitle = (
        f"Easy: {leetcode_easy} • Med: {leetcode_med} • Hard: {leetcode_hard}"
        if (leetcode_solved > 0 or (leetcode_easy + leetcode_med + leetcode_hard) > 0)
        else (f"Linked @{leetcode_user}" if leetcode_user else "Connect in Settings")
    )

    return {
        "user": {
            "name": display_name,
            "status": "ACTIVE",
            "streakDays": user_streak,
            "level": user_level,
            "totalXp": user_total_xp,
            "diamonds": user_diamonds,
            "streakFreezes": user_streak_freezes,
            "lastLoginDate": user_last_login_date,
            "activeDates": user_active_dates,
        },
        "metrics": {
            "personalReadinessIndex": {
                "score": pri_score,
                "learningWeightPct": 15,
                "resumeWeightPct": 35,
                "codingWeightPct": 35,
                "roadmapWeightPct": 15
            },
            "learningProgress": {
                "percentage": pct,
                "completedVideos": completed_count,
                "totalVideos": total_videos,
                "subtitle": subtitle_text
            },
            "roadmapProgress": {
                "has_active_roadmap": active_rm.get("has_active_roadmap", False),
                "count": roadmap_completed_count,
                "percentage": roadmap_pct,
                "subtitle": roadmap_subtitle,
                "roadmapName": active_roadmap_name,
                "nextTopic": next_topic,
                "roadmapId": active_rm.get("roadmap_id"),
                "roadmaps": active_rm.get("roadmaps", [])
            },
            "resumeReadiness": {
                "percentage": resume_score,
                "subtitle": resume_subtitle
            },
            "leetcodeProgress": {
                "totalSolved": leetcode_solved or problems_solved,
                "easySolved": leetcode_easy,
                "mediumSolved": leetcode_med,
                "hardSolved": leetcode_hard,
                "username": leetcode_user,
                "ranking": leetcode_ranking,
                "configured": leetcode_configured,
                "subtitle": leetcode_subtitle
            },
            "codingProgress": {
                "totalSolved": problems_solved,
                "leetcodeSolved": leetcode_solved or problems_solved,
                "easySolved": leetcode_easy,
                "mediumSolved": leetcode_med,
                "hardSolved": leetcode_hard,
                "username": leetcode_user,
                "ranking": leetcode_ranking,
                "configured": leetcode_configured,
                "subtitle": leetcode_subtitle
            },
            "interviewReadiness": {
                "isLocked": not interview_unlocked,
                "score": pri_score,
                "subtitle": interview_subtitle
            }
        },
        "practiceOverview": {
            "problemsSolved": problems_solved,
            "successRate": calc_success_rate,
            "contests": 0,
            "chartData": weekly_chart_data
        }
    }
