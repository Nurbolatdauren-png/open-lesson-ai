import assert from "node:assert/strict";
import { test } from "node:test";
import { WORD_BANK, pickBankWords } from "../src/lib/games/word-bank.ts";
import { classifyWord, normalizeWord } from "../src/lib/kazakh-letters.ts";

test("банк содержит минимум 150 слов", () => {
  assert.ok(WORD_BANK.length >= 150, `банк: ${WORD_BANK.length} слов`);
});

test("все слова банка уникальны", () => {
  const seen = new Set();
  for (const entry of WORD_BANK) {
    const normalized = normalizeWord(entry.word);
    assert.ok(!seen.has(normalized), `дубликат: ${entry.word}`);
    seen.add(normalized);
  }
});

test("каждое слово банка проходит classifyWord", () => {
  for (const entry of WORD_BANK) {
    const result = classifyWord(entry.word);
    assert.equal(result.length, [...normalizeWord(entry.word)].length, entry.word);
  }
});

test("у каждого слова есть emoji, категория и классы", () => {
  const validCategories = new Set([
    "жануарлар", "жемістер мен көкөністер", "мектеп",
    "табиғат", "тағам", "көлік", "үй мен отбасы",
  ]);
  for (const entry of WORD_BANK) {
    assert.ok(entry.emoji && entry.emoji.length > 0, `emoji: ${entry.word}`);
    assert.ok(validCategories.has(entry.category), `категория: ${entry.word}`);
    assert.ok(Array.isArray(entry.grades) && entry.grades.length > 0, `grades: ${entry.word}`);
    for (const grade of entry.grades) {
      assert.ok(grade >= 1 && grade <= 4, `grade ${grade}: ${entry.word}`);
    }
  }
});

test("все категории представлены", () => {
  const categories = new Set(WORD_BANK.map((e) => e.category));
  assert.equal(categories.size, 7);
});

test("pickBankWords возвращает нужное количество без дубликатов", () => {
  const words = pickBankWords({ category: "аралас", grade: 1, count: 10, exclude: [] });
  assert.equal(words.length, 10);
  assert.equal(new Set(words.map((w) => w.word)).size, 10);
});

test("pickBankWords учитывает exclude (lowercase)", () => {
  const exclude = ["сиыр", "ИТ", "мысық"];
  const words = pickBankWords({ category: "жануарлар", grade: 1, count: 20, exclude });
  for (const w of words) {
    assert.ok(!exclude.map((e) => normalizeWord(e)).includes(normalizeWord(w.word)), w.word);
  }
});

test("pickBankWords добирает из других категорий при нехватке", () => {
  const words = pickBankWords({ category: "көлік", grade: 1, count: 20, exclude: [] });
  assert.equal(words.length, 20);
});

test("pickBankWords не бросает при count больше банка", () => {
  const words = pickBankWords({ category: "аралас", grade: 1, count: 1000, exclude: [] });
  assert.ok(words.length <= WORD_BANK.length);
  assert.ok(words.length >= 150);
});
