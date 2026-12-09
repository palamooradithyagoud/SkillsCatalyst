import { describe, it, afterEach } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  playAnswerFeedbackSound,
  resetQuizAudioContextForTests,
  unlockQuizAudioContext,
} from "../lib/aptitude/audio";

const CURRENT_DIR = path.dirname(fileURLToPath(import.meta.url));
const MODAL_PATH = path.resolve(CURRENT_DIR, "../components/PlacementPrepModal.tsx");
const modalSource = fs.readFileSync(MODAL_PATH, "utf-8");

describe("PlacementPrepModal quiz UX, lock tiles, white 3/55, audio, and solution layout", () => {
  afterEach(() => {
    resetQuizAudioContextForTests();
    delete (globalThis as Record<string, unknown>).window;
  });

  it("removes golden amber color from locked question index items", () => {
    assert.doesNotMatch(modalSource, /bg-amber-50 dark:bg-\[#1C1812\]/);
    const mobileChipsMatch = modalSource.match(/Mobile Horizontal Question Selector Chips[\s\S]*?In-Flow Content:/);
    assert.ok(mobileChipsMatch, "Expected mobile horizontal chips section");
    assert.doesNotMatch(mobileChipsMatch[0], /text-amber|#4D3B18|#1C1812/);

    const desktopIndexMatch = modalSource.match(/Right Question Index Palette[\s\S]*?Mobile Bottom Sheet Modal/);
    assert.ok(desktopIndexMatch, "Expected desktop Questions Index grid");
    assert.doesNotMatch(desktopIndexMatch[0], /text-amber|#4D3B18|#1C1812/);

    const mobileSheetMatch = modalSource.match(/Mobile Bottom Sheet Modal[\s\S]*?Mode B: Full Practice Sheet/);
    assert.ok(mobileSheetMatch, "Expected mobile bottom sheet question grid");
    assert.doesNotMatch(mobileSheetMatch[0], /text-amber|#4D3B18|#1C1812/);
  });

  it("removes duplicate right-side emoji on retry/solve-again controls", () => {
    assert.doesNotMatch(modalSource, /🔄/);
    assert.match(modalSource, /isWrongAnswer \? "Try Again" : "Solve again"/);
  });

  it("uses white text for 3/55 count indicators in dark mode instead of acid lime", () => {
    assert.match(modalSource, /dark:text-white font-extrabold">\{answeredCount\}\/\{totalQuestions\}/);
    assert.match(modalSource, /dark:text-white font-black text-xs[\s\S]*?\{answeredCount\}\/\{totalQuestions\} Practiced/);
  });

  it("defers submission to Check Answer downside, styles wrong options with red border + You Marked notch, and keeps Img 6 & 7 layout", () => {
    assert.match(modalSource, /handleCheckAnswer\(currentQ\.id\)/);
    assert.match(modalSource, /<span>Check Answer<\/span>/);
    assert.match(modalSource, /<span>You Marked<\/span>/);
    assert.match(modalSource, /border-rose-400 dark:border-\[#E06C75\]/);
    assert.doesNotMatch(modalSource, /bg-rose-500 border-rose-600 text-white/);
    assert.match(modalSource, /Show Correct Answer/);
    assert.match(modalSource, /Show Solution/);
    assert.match(modalSource, /Previous/);
  });

  it("plays distinct Web Audio tones: ascending chime for correct and low buzz + filtered noise for wrong", () => {
    const oscillators: Array<{ type: string; freqs: number[] }> = [];
    const noiseFilters: Array<{ type: string; freq: number }> = [];
    let bufferCreated = false;
    let resumeCalled = false;

    class MockAudioContext {
      state = "suspended";
      currentTime = 0;
      sampleRate = 44100;
      destination = {};

      resume() {
        resumeCalled = true;
        this.state = "running";
        return Promise.resolve();
      }

      createOscillator() {
        const entry = { type: "sine", freqs: [] as number[] };
        oscillators.push(entry);
        return {
          get type() {
            return entry.type;
          },
          set type(val: string) {
            entry.type = val;
          },
          frequency: {
            setValueAtTime: (f: number) => entry.freqs.push(f),
            exponentialRampToValueAtTime: (f: number) => entry.freqs.push(f),
          },
          connect: () => {},
          start: () => {},
          stop: () => {},
        };
      }

      createGain() {
        return {
          gain: {
            setValueAtTime: () => {},
            linearRampToValueAtTime: () => {},
            exponentialRampToValueAtTime: () => {},
          },
          connect: () => {},
        };
      }

      createBuffer(_channels: number, length: number) {
        bufferCreated = true;
        const arr = new Float32Array(length);
        return { getChannelData: () => arr };
      }

      createBufferSource() {
        return {
          buffer: null,
          connect: () => {},
          start: () => {},
          stop: () => {},
        };
      }

      createBiquadFilter() {
        const filterEntry = { type: "bandpass", freq: 0 };
        noiseFilters.push(filterEntry);
        return {
          get type() {
            return filterEntry.type;
          },
          set type(val: string) {
            filterEntry.type = val;
          },
          frequency: {
            setValueAtTime: (f: number) => {
              filterEntry.freq = f;
            },
          },
          Q: { setValueAtTime: () => {} },
          connect: () => {},
        };
      }
    }

    (globalThis as Record<string, unknown>).window = { AudioContext: MockAudioContext };

    unlockQuizAudioContext();
    assert.equal(resumeCalled, true);

    playAnswerFeedbackSound(true);
    assert.equal(oscillators.length, 3);
    assert.ok(oscillators.every((o) => o.type === "sine"));

    oscillators.length = 0;
    bufferCreated = false;
    noiseFilters.length = 0;

    playAnswerFeedbackSound(false);
    assert.equal(oscillators.length, 1);
    assert.equal(oscillators[0].type, "sawtooth");
    assert.equal(bufferCreated, true);
    assert.equal(noiseFilters.length, 1);
    assert.equal(noiseFilters[0].type, "bandpass");
  });
});
