import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const FRONTEND_DIR = process.cwd();

function readFrontend(relPath: string): string {
  return fs.readFileSync(path.join(FRONTEND_DIR, relPath), "utf8");
}

describe("AI Catalyst butterfly emblem, Studio removal, and non-glass Acid Lime theme", () => {
  const mentorPageSrc = readFrontend("app/ai-mentor/page.tsx");
  const chatInputSrc = readFrontend("components/ui/ai-chat-input.tsx");
  const taskCardSrc = readFrontend("components/ai-mentor/TaskActionCard.tsx");
  const butterflySrc = readFrontend("components/ai-mentor/CatalystButterflyIcon.tsx");

  it("replaces VoicePoweredOrb with CatalystButterflyIcon and removes Personalization Studio controls", () => {
    assert.ok(!mentorPageSrc.includes("VoicePoweredOrb"), "ai-mentor page must not render VoicePoweredOrb");
    assert.ok(mentorPageSrc.includes("CatalystButterflyIcon"), "ai-mentor page must render CatalystButterflyIcon");
    assert.ok(butterflySrc.includes("AI Catalyst butterfly emblem") && butterflySrc.includes("<svg"), "CatalystButterflyIcon must render crisp vector SVG butterfly");
    assert.ok(!mentorPageSrc.includes("Personalization Studio"), "Personalization Studio button must be removed");
    assert.ok(!mentorPageSrc.includes("PersonalizationDrawer"), "PersonalizationDrawer must be removed");
    assert.ok(!mentorPageSrc.includes(">Studio<"), "Top-right Studio pill must be removed");
  });

  it("removes all purple/violet/indigo/fuchsia accents and backdrop-blur glass surfaces across AI Catalyst", () => {
    const forbiddenColorRe = /\b(bg|text|border|from|via|to|ring|focus:ring|focus-within:border|focus-within:ring|focus-visible:ring)-(purple|violet|indigo|fuchsia)-/;
    for (const [name, src] of [
      ["ai-mentor/page.tsx", mentorPageSrc],
      ["ai-chat-input.tsx", chatInputSrc],
      ["TaskActionCard.tsx", taskCardSrc],
      ["CatalystButterflyIcon.tsx", butterflySrc],
    ]) {
      const m = src.match(forbiddenColorRe);
      assert.strictEqual(m, null, `Unexpected purple/indigo accent in ${name}: ${m?.[0]}`);
      assert.ok(!src.includes("backdrop-blur"), `${name} must not contain backdrop-blur glass styles`);
    }
    assert.ok(mentorPageSrc.includes("#D5FF38"), "ai-mentor page must apply Acid Lime (#D5FF38)");
    assert.ok(chatInputSrc.includes("#D5FF38"), "PromptInput must apply Acid Lime (#D5FF38)");
  });
});
