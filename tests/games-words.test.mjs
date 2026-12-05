import assert from "node:assert/strict";
import { afterEach, beforeEach, test } from "node:test";
import {
  extractJson,
  sanitizeAiWords,
  topUpWithBank,
  generateGameWords,
  wordsRequestSchema,
} from "../src/lib/games/words.ts";

const originalFetch = globalThis.fetch;
const originalEnv = {
  AI_PROVIDER: process.env.AI_PROVIDER,
  OPENAI_BASE_URL: process.env.OPENAI_BASE_URL,
  OPENAI_MODEL: process.env.OPENAI_MODEL,
  OPENAI_API_KEY: process.env.OPENAI_API_KEY,
};

function aiResponse(content) {
  return Response.json({
    model: "deepseek-v4.1-flash",
    choices: [{ finish_reason: "stop", message: { content } }],
  });
}

const baseInput = {
  type: "vowels-consonants",
  grade: 1,
  category: "жануарлар",
  count: 10,
  exclude: [],
};

beforeEach(() => {
  process.env.AI_PROVIDER = "openai";
  process.env.OPENAI_BASE_URL = "https://lareper.store/v1";
  process.env.OPENAI_MODEL = "deepseek-v4.1-flash";
  process.env.OPENAI_API_KEY = "mock-only";
});

afterEach(() => {
  globalThis.fetch = originalFetch;
  for (const [key, value] of Object.entries(originalEnv)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
});

test("wordsRequestSchema: валидный запрос проходит", () => {
  const parsed = wordsRequestSchema.safeParse(baseInput);
  assert.ok(parsed.success);
});

test("wordsRequestSchema: невалидные значения отклоняются", () => {
  assert.ok(!wordsRequestSchema.safeParse({ ...baseInput, count: 0 }).success);
  assert.ok(!wordsRequestSchema.safeParse({ ...baseInput, count: 21 }).success);
  assert.ok(!wordsRequestSchema.safeParse({ ...baseInput, grade: 5 }).success);
  assert.ok(!wordsRequestSchema.safeParse({ ...baseInput, grade: 0 }).success);
  assert.ok(!wordsRequestSchema.safeParse({ ...baseInput, type: "other" }).success);
  assert.ok(!wordsRequestSchema.safeParse({ ...baseInput, category: "unknown" }).success);
  assert.ok(!wordsRequestSchema.safeParse({ ...baseInput, exclude: Array(51).fill("а") }).success);
});

test("extractJson: чистый JSON", () => {
  assert.deepEqual(extractJson('{"words":[]}'), { words: [] });
});

test("extractJson: Markdown-обёртка снимается", () => {
  const text = '```json\n{"words":[{"word":"ит","emoji":"🐶"}]}\n```';
  assert.deepEqual(extractJson(text), { words: [{ word: "ит", emoji: "🐶" }] });
});

test("extractJson: текст вокруг JSON", () => {
  const text = 'Міне сөздер:\n{"words":[]}\nРақмет!';
  assert.deepEqual(extractJson(text), { words: [] });
});

test("extractJson: невалидный JSON бросает", () => {
  assert.throws(() => extractJson("not json at all"));
  assert.throws(() => extractJson('{"words":['));
});

test("sanitizeAiWords: дедуп, exclude, classifyWord", () => {
  const raw = {
    words: [
      { word: "сиыр", emoji: "🐄" },
      { word: "СИЫР", emoji: "🐄" }, // дубликат
      { word: "ит", emoji: "🐶" },
      { word: "альбом", emoji: "📷" }, // ь — отклонить
      { word: "hello", emoji: "❓" }, // латиница — отклонить
      { word: "қой", emoji: "🐑" },
    ],
  };
  const result = sanitizeAiWords(raw, ["ит"]);
  assert.deepEqual(result.map((w) => w.word), ["сиыр", "қой"]);
});

test("sanitizeAiWords: невалидная структура → пустой массив", () => {
  assert.deepEqual(sanitizeAiWords({ nope: true }, []), []);
  assert.deepEqual(sanitizeAiWords(null, []), []);
});

test("topUpWithBank: добирает до count без дубликатов", () => {
  const input = { ...baseInput, count: 10 };
  const words = topUpWithBank([{ word: "сиыр", emoji: "🐄" }], input);
  assert.equal(words.length, 10);
  assert.equal(new Set(words.map((w) => w.word)).size, 10);
  assert.equal(words[0].word, "сиыр");
});

test("generateGameWords: валидный AI-ответ → source ai", async () => {
  const aiWords = ["сиыр", "ит", "қой", "аю", "қоян", "піл", "балық", "құс", "ара", "ешкі"]
    .map((word) => ({ word, emoji: "🐾" }));
  globalThis.fetch = async () => aiResponse(JSON.stringify({ words: aiWords }));
  const result = await generateGameWords(baseInput);
  assert.equal(result.words.length, 10);
  assert.equal(result.source, "ai");
});

test("generateGameWords: невалидный JSON → банк", async () => {
  globalThis.fetch = async () => aiResponse("совсем не json");
  const result = await generateGameWords(baseInput);
  assert.equal(result.words.length, 10);
  assert.equal(result.source, "bank");
});

test("generateGameWords: HTTP-ошибка → банк", async () => {
  globalThis.fetch = async () => new Response("error", { status: 500 });
  const result = await generateGameWords(baseInput);
  assert.equal(result.source, "bank");
  assert.equal(result.words.length, 10);
});

test("generateGameWords: timeout → банк", async () => {
  globalThis.fetch = async (_url, options) => {
    // Имитируем зависание до срабатывания AbortSignal обёртки.
    return new Promise((_resolve, reject) => {
      const signal = options?.signal;
      if (signal) {
        signal.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError")));
      }
    });
  };
  // Ускоряем: подменяем таймаут невозможно напрямую, но generateGameWords
  // имеет собственный 20s race. Чтобы тест не ждал 20s, проверяем rejection через signal.
  const start = Date.now();
  const result = await generateGameWords({ ...baseInput, count: 5 });
  const elapsed = Date.now() - start;
  assert.equal(result.source, "bank");
  assert.ok(elapsed < 25_000, `elapsed ${elapsed}ms`);
}, { timeout: 30_000 });

test("generateGameWords: мало валидных слов → добор банком", async () => {
  globalThis.fetch = async () => aiResponse(JSON.stringify({
    words: [{ word: "сиыр", emoji: "🐄" }, { word: "badword", emoji: "❓" }],
  }));
  const result = await generateGameWords(baseInput);
  assert.equal(result.words.length, 10);
  assert.equal(result.words[0].word, "сиыр");
  assert.equal(result.source, "bank"); // 1 из 10 — меньше половины
});

test("generateGameWords: exclude соблюдается", async () => {
  globalThis.fetch = async () => aiResponse(JSON.stringify({
    words: [{ word: "сиыр", emoji: "🐄" }],
  }));
  const result = await generateGameWords({ ...baseInput, exclude: ["сиыр", "ит"] });
  for (const w of result.words) {
    assert.ok(w.word !== "сиыр" && w.word !== "ит");
  }
});

test("generateGameWords: без API-ключа → банк, не бросает", async () => {
  delete process.env.OPENAI_API_KEY;
  const result = await generateGameWords(baseInput);
  assert.equal(result.source, "bank");
  assert.equal(result.words.length, 10);
});
