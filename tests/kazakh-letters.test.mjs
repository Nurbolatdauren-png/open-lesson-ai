import assert from "node:assert/strict";
import { test } from "node:test";
import {
  classifyWord,
  isKazakhGameWord,
  normalizeWord,
  KAZAKH_VOWELS,
  KAZAKH_CONSONANTS,
} from "../src/lib/kazakh-letters.ts";

test("примеры из задания классифицируются правильно", () => {
  assert.deepEqual(classifyWord("сиыр"), ["C", "V", "V", "C"]);
  assert.deepEqual(classifyWord("ит"), ["V", "C"]);
  assert.deepEqual(classifyWord("үй"), ["V", "C"]);
  assert.deepEqual(classifyWord("аю"), ["V", "V"]);
  assert.deepEqual(classifyWord("қой"), ["C", "V", "C"]);
  assert.deepEqual(classifyWord("жұлдыз"), ["C", "V", "C", "C", "V", "C"]);
});

test("lowercase и NFC-нормализация", () => {
  assert.deepEqual(classifyWord("СИЫР"), ["C", "V", "V", "C"]);
  assert.deepEqual(classifyWord("Сиыр"), ["C", "V", "V", "C"]);
  // NFC: составные символы нормализуются (ә как a + комбинирующий знак не существует,
  // но проверка NFC на йо/ё: e + combining diaeresis → ё)
  assert.deepEqual(classifyWord("е\u0308"), ["V"]); // е + диерезис → ё (гласная)
});

test("латинская i заменяется на кириллическую і", () => {
  assert.equal(normalizeWord("iт"), "іт");
  assert.deepEqual(classifyWord("iт"), ["V", "C"]);
  assert.deepEqual(classifyWord("сиыр".replace("и", "i")), ["C", "V", "V", "C"]);
});

test("другие латинские буквы НЕ преобразуются и отклоняются", () => {
  assert.throws(() => classifyWord("cиыр")); // латинская c
  assert.throws(() => classifyWord("аlма")); // латинская l
  assert.throws(() => classifyWord("oла")); // латинская o
  assert.throws(() => classifyWord("hello"));
});

test("ь и ъ отклоняются", () => {
  assert.throws(() => classifyWord("альбом"));
  assert.throws(() => classifyWord("объект"));
  assert.throws(() => classifyWord("ь"));
  assert.throws(() => classifyWord("ъ"));
});

test("пробелы, цифры, пунктуация отклоняются", () => {
  assert.throws(() => classifyWord("сиыр "));
  assert.throws(() => classifyWord("си ыр"));
  assert.throws(() => classifyWord("сиыр1"));
  assert.throws(() => classifyWord("сиыр!"));
  assert.throws(() => classifyWord("сиыр-"));
  assert.throws(() => classifyWord("сиыр."));
});

test("пустая строка отклоняется", () => {
  assert.throws(() => classifyWord(""));
  assert.throws(() => classifyWord("   "));
});

test("и и у считаются гласными по правилам проекта", () => {
  assert.deepEqual(classifyWord("и"), ["V"]);
  assert.deepEqual(classifyWord("у"), ["V"]);
  assert.deepEqual(classifyWord("су"), ["C", "V"]);
});

test("все казахские специфические буквы классифицируются", () => {
  for (const letter of ["ә", "ғ", "қ", "ң", "ө", "ұ", "ү", "һ", "і"]) {
    const result = classifyWord(letter);
    assert.equal(result.length, 1);
  }
  assert.deepEqual(classifyWord("ә"), ["V"]);
  assert.deepEqual(classifyWord("ғ"), ["C"]);
  assert.deepEqual(classifyWord("ң"), ["C"]);
  assert.deepEqual(classifyWord("һ"), ["C"]);
});

test("isKazakhGameWord не бросает", () => {
  assert.equal(isKazakhGameWord("сиыр"), true);
  assert.equal(isKazakhGameWord("альбом"), false);
  assert.equal(isKazakhGameWord(""), false);
  assert.equal(isKazakhGameWord("hello"), false);
});

test("константы полны и не пересекаются", () => {
  assert.equal(KAZAKH_VOWELS.length, 15);
  assert.equal(KAZAKH_CONSONANTS.length, 25);
  const overlap = KAZAKH_VOWELS.filter((v) => KAZAKH_CONSONANTS.includes(v));
  assert.deepEqual(overlap, []);
  for (const letter of [...KAZAKH_VOWELS, ...KAZAKH_CONSONANTS]) {
    assert.equal(classifyWord(letter).length, 1);
  }
});
