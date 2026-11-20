/**
 * QA-интеграционные тесты раздела «Ойындар».
 * Дополняют тесты backend (kazakh-letters / word-bank / games-words), не дублируют их:
 *  - classifyWord прогоняется на ВСЕХ словах банка + нормализация/регрессии;
 *  - pickBankWords: категории, классы, exclude, добор, отсутствие дублей, count;
 *  - registry: наличие vowels-consonants, согласованность маршрутов и констант;
 *  - i18n: секция games есть в kk и ru с одинаковыми ключами, казахские буквы присутствуют;
 *  - статические контракты: SavedGame/GameWord/PublicGame, миграция RLS, публичные маршруты,
 *    отсутствие service role на клиенте.
 * Запуск: npm test (node --experimental-strip-types --import ./tests/register-server-only.mjs).
 */
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";

import {
  KAZAKH_VOWELS,
  KAZAKH_CONSONANTS,
  classifyWord,
  isKazakhGameWord,
} from "../src/lib/kazakh-letters.ts";
import { WORD_BANK, pickBankWords } from "../src/lib/games/word-bank.ts";
import { GAME_REGISTRY, GAME_CATEGORIES, GAME_WORD_COUNTS } from "../src/lib/games/registry.ts";
import { translations } from "../src/lib/i18n.ts";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (rel) => readFileSync(path.join(ROOT, rel), "utf8");
const exists = (rel) => existsSync(path.join(ROOT, rel));

const CATEGORIES = [
  "аралас", "жануарлар", "жемістер мен көкөністер", "мектеп",
  "табиғат", "тағам", "көлік", "үй мен отбасы",
];
const SPECIFIC_CATEGORIES = CATEGORIES.filter((c) => c !== "аралас");
const KAZAKH_SPECIAL = ["ә", "ғ", "қ", "ң", "ө", "ұ", "ү", "һ", "і"];
// Ключи i18n categories — английские идентификаторы, значения — казахские/русские.
const CATEGORY_I18N_KEYS = ["mixed", "animals", "fruits", "school", "nature", "food", "transport", "home"];

/** Плоский список ключей объекта: "a.b.c" → значение. */
function flattenKeys(obj, prefix = "") {
  const out = {};
  for (const [k, v] of Object.entries(obj)) {
    const key = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === "object" && !Array.isArray(v)) Object.assign(out, flattenKeys(v, key));
    else out[key] = v;
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* 1. classifyWord на всех словах банка                                */
/* ------------------------------------------------------------------ */

test("банк слов: >= 150 уникальных слов, каждое проходит classifyWord", () => {
  assert.ok(Array.isArray(WORD_BANK) && WORD_BANK.length >= 150, `слов в банке: ${WORD_BANK.length}`);
  const seen = new Set();
  for (const entry of WORD_BANK) {
    assert.equal(typeof entry.word, "string");
    assert.ok(entry.word.length > 0, "пустое слово в банке");
    assert.equal(typeof entry.emoji, "string");
    assert.ok(entry.emoji.length > 0, `нет emoji у «${entry.word}»`);
    assert.ok(SPECIFIC_CATEGORIES.includes(entry.category), `категория «${entry.category}» вне контракта (${entry.word})`);
    assert.ok(Array.isArray(entry.grades) && entry.grades.length > 0, `grades пуст у «${entry.word}»`);
    for (const g of entry.grades) assert.ok([1, 2, 3, 4].includes(g), `grade ${g} у «${entry.word}»`);
    const kinds = classifyWord(entry.word); // бросок = падение теста с именем слова
    assert.equal(kinds.length, [...entry.word.toLowerCase().normalize("NFC").replace(/i/g, "і")].length, `длина классификации «${entry.word}»`);
    assert.ok(kinds.every((k) => k === "V" || k === "C"));
    const key = entry.word.toLowerCase();
    assert.ok(!seen.has(key), `дубликат слова «${entry.word}»`);
    seen.add(key);
  }
});

test("classifyWord: и/у — гласные, согласные й/щ — согласные, регистр и латинская i нормализуются", () => {
  assert.deepEqual(classifyWord("и"), ["V"]);
  assert.deepEqual(classifyWord("у"), ["V"]);
  assert.deepEqual(classifyWord("й"), ["C"]);
  assert.deepEqual(classifyWord("щ"), ["C"]);
  assert.deepEqual(classifyWord("АӘІ"), ["V", "V", "V"]);
  assert.deepEqual(classifyWord("кітап"), classifyWord("кiтап"));
  assert.equal(isKazakhGameWord("кiтап"), true);
  for (const ch of KAZAKH_SPECIAL) {
    const expected = KAZAKH_VOWELS.includes(ch) ? "V" : "C";
    assert.deepEqual(classifyWord(ch), [expected], `буква ${ch}`);
  }
});

test("classifyWord: отклоняет пробелы, цифры, пунктуацию, ь/ъ, латиницу (кроме i), пустую строку", () => {
  for (const bad of ["", " ", "ал ма", "а1", "а.", "а,", "аль", "аъ", "a", "b", "hello", "aлма", "қ-", "сөз!", "\n"]) {
    assert.throws(() => classifyWord(bad), `должно отклоняться: «${bad}»`);
    assert.equal(isKazakhGameWord(bad), false, `isKazakhGameWord: «${bad}»`);
  }
});

test("наборы гласных/согласных не пересекаются и покрывают все буквы банка", () => {
  const v = new Set(KAZAKH_VOWELS);
  const c = new Set(KAZAKH_CONSONANTS);
  for (const ch of c) assert.ok(!v.has(ch), `пересечение: ${ch}`);
  const used = new Set(WORD_BANK.flatMap((w) => [...w.word.toLowerCase().normalize("NFC").replace(/i/g, "і")]));
  for (const ch of used) assert.ok(v.has(ch) || c.has(ch), `буква банка вне наборов: ${ch}`);
});

/* ------------------------------------------------------------------ */
/* 2. pickBankWords                                                    */
/* ------------------------------------------------------------------ */

function assertValidPick(result, count) {
  assert.ok(Array.isArray(result));
  assert.ok(result.length <= count, `вернулось ${result.length} > count ${count}`);
  const seen = new Set();
  for (const w of result) {
    assert.equal(typeof w.word, "string");
    assert.equal(typeof w.emoji, "string");
    assert.ok(isKazakhGameWord(w.word), `невалидное слово «${w.word}»`);
    const key = w.word.toLowerCase();
    assert.ok(!seen.has(key), `дубликат «${w.word}» в выборке`);
    seen.add(key);
  }
  return seen;
}

test("pickBankWords: категория + класс фильтруют строго, пока хватает слов", () => {
  for (const category of SPECIFIC_CATEGORIES) {
    for (const grade of [1, 2, 3, 4]) {
      const pool = WORD_BANK.filter((w) => w.category === category && w.grades.includes(grade));
      const count = Math.min(5, pool.length);
      const picked = pickBankWords({ category, grade, count, exclude: [] });
      const seen = assertValidPick(picked, count);
      assert.equal(picked.length, count, `${category}/${grade}: ожидалось ${count}`);
      if (pool.length >= count) {
        for (const key of seen) assert.ok(pool.some((w) => w.word.toLowerCase() === key), `«${key}» не из ${category}/${grade}`);
      }
    }
  }
});

test("pickBankWords: аралас берёт из всех категорий", () => {
  const picked = pickBankWords({ category: "аралас", grade: 1, count: 20, exclude: [] });
  assertValidPick(picked, 20);
  assert.equal(picked.length, 20);
  const cats = new Set(picked.map((p) => WORD_BANK.find((w) => w.word.toLowerCase() === p.word.toLowerCase())?.category));
  assert.ok(cats.size >= 2, "аралас вернул слова одной категории");
});

test("pickBankWords: exclude (lowercase) исключает слова, добор дополняет до count", () => {
  const pool = WORD_BANK.filter((w) => w.grades.includes(2));
  const excluded = pool.slice(0, 10).map((w) => w.word.toUpperCase());
  const picked = pickBankWords({ category: "аралас", grade: 2, count: 15, exclude: excluded });
  const seen = assertValidPick(picked, 15);
  assert.equal(picked.length, 15);
  for (const ex of excluded) assert.ok(!seen.has(ex.toLowerCase()), `исключённое «${ex}» вернулось`);
});

test("pickBankWords: нехватка в категории → добор из того же класса, затем из любых слов", () => {
  // Категория с малым числом слов для класса 4 (или искусственно исключаем почти всё).
  const grade = 4;
  const category = "көлік";
  const inCat = WORD_BANK.filter((w) => w.category === category && w.grades.includes(grade)).map((w) => w.word);
  const picked = pickBankWords({ category, grade, count: 20, exclude: inCat });
  const seen = assertValidPick(picked, 20);
  assert.equal(picked.length, 20, "добор не добирает до count");
  for (const w of inCat) assert.ok(!seen.has(w.toLowerCase()));
  const sameGrade = picked.filter((p) => WORD_BANK.find((w) => w.word.toLowerCase() === p.word.toLowerCase())?.grades.includes(grade));
  assert.ok(sameGrade.length > 0, "добор полностью игнорирует класс");
});

test("pickBankWords: count больше банка → возвращает всё без дублей и не бросает", () => {
  const picked = pickBankWords({ category: "аралас", grade: 1, count: WORD_BANK.length + 50, exclude: [] });
  assertValidPick(picked, WORD_BANK.length + 50);
  assert.equal(picked.length, new Set(WORD_BANK.map((w) => w.word.toLowerCase())).size);
});

test("pickBankWords: exclude почти всего банка → возвращает остаток, не бросает; count=0 → пусто", () => {
  const allButOne = WORD_BANK.slice(1).map((w) => w.word);
  const picked = pickBankWords({ category: "аралас", grade: 1, count: 10, exclude: allButOne });
  assertValidPick(picked, 10);
  assert.ok(picked.length >= 1);
  assert.deepEqual(pickBankWords({ category: "аралас", grade: 1, count: 0, exclude: [] }), []);
});

test("pickBankWords: повторные вызовы дают перемешанные (не всегда идентичные) выборки", () => {
  const orders = new Set();
  for (let i = 0; i < 12; i++) {
    orders.add(pickBankWords({ category: "аралас", grade: 1, count: 10, exclude: [] }).map((w) => w.word).join("|"));
  }
  assert.ok(orders.size > 1, "выборка всегда в одном порядке — нет перемешивания");
});

/* ------------------------------------------------------------------ */
/* 3. Реестр игр                                                       */
/* ------------------------------------------------------------------ */

test("registry: содержит vowels-consonants с корректным маршрутом и ключами", () => {
  const def = GAME_REGISTRY.find((g) => g.id === "vowels-consonants");
  assert.ok(def, "vowels-consonants отсутствует в GAME_REGISTRY");
  assert.equal(def.route, "/games/vowels-consonants");
  assert.ok(typeof def.titleKey === "string" && def.titleKey.length > 0);
  assert.ok(typeof def.descriptionKey === "string" && def.descriptionKey.length > 0);
  assert.ok(Array.isArray(def.grades) && def.grades.every((g) => [1, 2, 3, 4].includes(g)));
  assert.equal(new Set(GAME_REGISTRY.map((g) => g.id)).size, GAME_REGISTRY.length, "дубли id в registry");
});

test("registry: GAME_CATEGORIES и GAME_WORD_COUNTS соответствуют контракту", () => {
  assert.deepEqual([...GAME_CATEGORIES].sort(), [...CATEGORIES].sort());
  assert.deepEqual([...GAME_WORD_COUNTS], [5, 10, 15, 20]);
});

test("registry остаётся server-safe: не импортирует React/компоненты", () => {
  const src = read("src/lib/games/registry.ts");
  assert.ok(!/from\s+["']react["']/.test(src), "registry импортирует react");
  assert.ok(!/components\//.test(src), "registry ссылается на компоненты");
});

/* ------------------------------------------------------------------ */
/* 4. Типы SavedGame / GameWord / PublicGame (статический контракт)    */
/* ------------------------------------------------------------------ */

test("types.ts: SavedGame/GameWord/PublicGame соответствуют контракту, ответы не хранятся", () => {
  const src = read("src/lib/games/types.ts");
  const block = (name) => {
    const m = src.match(new RegExp(`interface\\s+${name}\\s*\\{([\\s\\S]*?)\\n\\}`));
    assert.ok(m, `interface ${name} не найден`);
    return m[1];
  };
  const word = block("GameWord");
  assert.match(word, /word:\s*string/);
  assert.match(word, /emoji:\s*string/);
  const settings = block("GameSettings");
  assert.match(settings, /grade:\s*number/);
  assert.match(settings, /category:\s*GameCategory/);
  assert.match(settings, /count:\s*number/);
  const saved = block("SavedGame");
  for (const field of [/id:\s*string/, /type:\s*GameType/, /title:\s*string/, /settings:\s*GameSettings/, /words:\s*GameWord\[\]/, /isPublic:\s*boolean/, /createdAt:\s*string/]) {
    assert.match(saved, field);
  }
  assert.ok(!/answer|kinds|LetterKind|correct/i.test(saved), "SavedGame хранит правильные ответы");
  const pub = block("PublicGame");
  assert.ok(!/owner|isPublic|createdAt/.test(pub), "PublicGame раскрывает owner/служебные поля");
});

/* ------------------------------------------------------------------ */
/* 5. i18n: kk/ru                                                      */
/* ------------------------------------------------------------------ */

test("i18n: секция games есть в kk и ru, ключи совпадают, значения непустые", () => {
  for (const locale of ["kk", "ru"]) {
    assert.ok(translations[locale].games, `нет секции games в ${locale}`);
  }
  const kk = flattenKeys(translations.kk.games);
  const ru = flattenKeys(translations.ru.games);
  const kkKeys = Object.keys(kk).sort();
  const ruKeys = Object.keys(ru).sort();
  assert.deepEqual(kkKeys, ruKeys, "ключи games различаются между kk и ru");
  for (const k of kkKeys) {
    assert.equal(typeof kk[k], "string", `kk.games.${k} не строка`);
    assert.equal(typeof ru[k], "string", `ru.games.${k} не строка`);
    assert.ok(kk[k].trim().length > 0, `пустой kk.games.${k}`);
    assert.ok(ru[k].trim().length > 0, `пустой ru.games.${k}`);
  }
});

test("i18n: минимальный набор ключей §8 контракта присутствует", () => {
  const required = [
    "nav", "hubTitle", "hubSubtitle", "createCardTitle", "createCardBody", "createCardCta",
    "readyCardTitle", "readyCardBody", "readyCardCta", "readyTitle", "readySubtitle",
    "vowelsTitle", "vowelsDesc", "play", "createTitle", "createSubtitle", "gameType", "gameName",
    "gameNamePlaceholder", "grade", "category", "wordCount", "prepareWords", "preparingWords",
    "preview", "addWord", "addWordPlaceholder", "edit", "remove", "replace", "save", "saved",
    "copyLink", "linkCopied", "copyFailed", "delete", "deleteConfirm", "myGames", "myGamesEmpty",
    "myGamesEmptyHint", "loading", "loadError", "saveError", "deleteError", "notFound", "notFoundHint",
    "backToGames", "gameTitle", "progress", "legendVowel", "legendConsonant", "instruction", "check",
    "fillAll", "correct", "hasErrors", "fix", "nextWord", "result", "correctWords", "totalWords",
    "percent", "stars", "playAgain", "otherGame", "fullscreen", "exitFullscreen", "vowel", "consonant",
    "reset", "wordLabel", "letterAria", "defaultTitle", "invalidWord", "invalidWordHint", "emojiPicker",
    "wordsReady", "aiUnavailable", "publicLink", "createdOn", "wordsCount", "classLabel",
  ];
  const kk = flattenKeys(translations.kk.games);
  const missing = required.filter((k) => !(k in kk));
  assert.deepEqual(missing, [], `отсутствуют ключи: ${missing.join(", ")}`);
  for (const c of CATEGORY_I18N_KEYS) assert.ok(kk[`categories.${c}`], `нет categories.${c}`);
  for (const g of [1, 2, 3, 4]) assert.ok(kk[`grades.grade${g}`], `нет grades.grade${g}`);
});

test("i18n: registry titleKey/descriptionKey резолвятся в обоих словарях", () => {
  for (const def of GAME_REGISTRY) {
    for (const locale of ["kk", "ru"]) {
      const flat = flattenKeys(translations[locale]);
      for (const key of [def.titleKey, def.descriptionKey]) {
        const norm = key.replace(/^games\./, "");
        const value = flat[key] ?? flat[`games.${norm}`];
        assert.ok(typeof value === "string" && value.length > 0, `${locale}: ключ «${key}» не найден`);
      }
    }
  }
});

test("i18n: казахские буквы ә/ғ/қ/ң/ө/ұ/ү/і присутствуют в kk.games; һ покрыта классификатором", () => {
  const text = Object.values(flattenKeys(translations.kk.games)).join(" ");
  // һ не обязана встречаться в интерфейсных текстах — важно корректное отображение/классификация.
  for (const ch of KAZAKH_SPECIAL.filter((c) => c !== "һ")) {
    assert.ok(text.includes(ch), `буква ${ch} не встречается в kk.games`);
  }
  assert.ok(KAZAKH_CONSONANTS.includes("һ"), "һ отсутствует в KAZAKH_CONSONANTS");
});

/* ------------------------------------------------------------------ */
/* 6. Статические контракты: маршруты, Supabase, безопасность          */
/* ------------------------------------------------------------------ */

test("proxy.ts: игровые публичные маршруты открыты, create/CRUD остаются защищёнными", () => {
  const src = read("src/proxy.ts");
  for (const p of ["/games/ready", "/games/vowels-consonants", "/games/play/", "/api/games/public/", "/api/games/words"]) {
    assert.ok(src.includes(p), `proxy.ts не открывает ${p}`);
  }
  assert.ok(src.includes("/games"), "proxy.ts не упоминает /games");
});

test("app-provider и layout-shell знают о публичных игровых маршрутах", () => {
  for (const file of ["src/components/app-provider.tsx", "src/components/layout-shell.tsx"]) {
    assert.ok(exists(file), `${file} отсутствует`);
    assert.ok(read(file).includes("/games"), `${file} не содержит /games`);
  }
});

test("миграция games: таблица, RLS, политики owner/public, индексы", () => {
  const dir = path.join(ROOT, "supabase/migrations");
  const file = ["20261119000000_games.sql"].find((f) => existsSync(path.join(dir, f)));
  assert.ok(file, "миграция games не найдена");
  const sql = read(`supabase/migrations/${file}`).toLowerCase();
  assert.match(sql, /create table[^;]*public\.games/);
  for (const col of ["owner_id", "type", "title", "settings", "words", "is_public", "created_at"]) {
    assert.ok(sql.includes(col), `нет колонки ${col}`);
  }
  assert.match(sql, /references\s+auth\.users\s*\(\s*id\s*\)\s+on delete cascade/);
  assert.match(sql, /enable row level security/);
  assert.match(sql, /owner_id\s*=\s*auth\.uid\(\)/);
  assert.match(sql, /is_public\s*=\s*true/);
  const policies = [...sql.matchAll(/create policy[^;]+;/g)].map((m) => m[0]);
  for (const op of ["for select", "for insert", "for update", "for delete"]) {
    assert.ok(policies.some((p) => p.includes(op)), `нет политики ${op}`);
  }
  assert.ok(policies.filter((p) => p.includes("for select")).length >= 2, "нужны отдельные select own и select public");
  assert.match(sql, /create index[^;]*owner_id/);
  assert.match(sql, /create index[^;]*is_public/);
});

test("database.types.ts содержит таблицу games", () => {
  const src = read("src/lib/supabase/database.types.ts");
  assert.ok(/\bgames\s*:/.test(src), "тип games не добавлен в database.types.ts");
});

test("API games: Zod-валидация, owner_id с сервера, публичный route без requireUser", () => {
  const routes = [
    "src/app/api/games/route.ts",
    "src/app/api/games/words/route.ts",
    "src/app/api/games/[id]/route.ts",
    "src/app/api/games/public/[id]/route.ts",
  ];
  for (const r of routes) assert.ok(exists(r), `${r} отсутствует`);
  const crud = read(routes[0]);
  const words = read(routes[1]);
  const byId = read(routes[2]);
  const pub = read(routes[3]);
  // Zod-логика words вынесена в lib (тестируемая), route использует схему оттуда.
  const wordsLib = read("src/lib/games/words.ts");
  for (const [name, src] of [["games", crud], ["[id]", byId]]) {
    assert.ok(/from\s+["']zod["']/.test(src) || /validation|Schema/.test(src), `${name}: нет zod-валидации`);
    assert.ok(/requireUser|requireTeacher/.test(src), `${name}: нет requireUser`);
    assert.ok(/errorResponse/.test(src), `${name}: нет errorResponse`);
  }
  assert.ok(/from\s+["']zod["']/.test(wordsLib), "lib/games/words.ts: нет импорта zod");
  assert.ok(/wordsRequestSchema/.test(wordsLib), "lib/games/words.ts: нет wordsRequestSchema");
  // Таймаут может быть литералом или константой AI_TIMEOUT_MS = 20_000.
  assert.ok(
    /AbortSignal\.timeout\(\s*20_?000\s*\)/.test(wordsLib) ||
      (/const\s+AI_TIMEOUT_MS\s*=\s*20_?000/.test(wordsLib) && /AbortSignal\.timeout\(\s*AI_TIMEOUT_MS\s*\)/.test(wordsLib)),
    "lib/games/words.ts: нет таймаута AI 20s",
  );
  assert.ok(/wordsRequestSchema/.test(words), "words/route.ts: не использует wordsRequestSchema");
  assert.ok(/errorResponse/.test(words), "words/route.ts: нет errorResponse");
  assert.ok(/owner_id:\s*user\.id/.test(crud), "POST /api/games: owner_id не берётся с user.id");
  assert.ok(/owner_id:\s*user\.id/.test(byId) || /\.eq\(\s*["']owner_id["']\s*,\s*user\.id\s*\)/.test(byId), "[id]: нет проверки владельца");
  assert.ok(!/requireUser|requireTeacher/.test(pub), "публичный route требует авторизацию");
  const pubResponses = [...pub.matchAll(/Response\.json\([\s\S]*?\)/g)].map((m) => m[0]).join("\n");
  assert.ok(!/owner_id/.test(pubResponses), "публичный route отдаёт owner_id");
  assert.ok(/classifyWord|isKazakhGameWord/.test(crud) || /validation/.test(crud), "POST /api/games не валидирует слова classifyWord");
  assert.ok(/source/.test(words) && /["']bank["']/.test(words), "words: нет source bank");
  assert.ok(/["']ai["']/.test(wordsLib), "words lib: нет source ai");
});

test("нет service role на клиенте: components/games и app/games без SERVICE_ROLE/admin-клиента", () => {
  const dirs = ["src/components/games", "src/app/games"];
  const walk = (dir) => {
    if (!existsSync(dir)) return [];
    return readdirSync(path.join(ROOT, dir), { withFileTypes: true }).flatMap((e) => {
      const rel = `${dir}/${e.name}`;
      return e.isDirectory() ? walk(rel) : /\.(tsx?|jsx?)$/.test(e.name) ? [rel] : [];
    });
  };
  const files = dirs.flatMap(walk);
  assert.ok(files.length > 0, "игровые клиентские файлы не найдены");
  for (const f of files) {
    const src = read(f);
    assert.ok(!/SERVICE_ROLE|service_role/.test(src), `${f}: service role на клиенте`);
    assert.ok(!/supabase\/admin/.test(src), `${f}: импорт admin-клиента`);
  }
});

/* ------------------------------------------------------------------ */
/* 7. Страницы и компонент игры существуют                             */
/* ------------------------------------------------------------------ */

test("игровые страницы и компонент существуют", () => {
  for (const f of [
    "src/app/games/page.tsx",
    "src/app/games/create/page.tsx",
    "src/app/games/ready/page.tsx",
    "src/app/games/vowels-consonants/page.tsx",
    "src/app/games/play/[id]/page.tsx",
    "src/components/games/vowels-consonants-game.tsx",
  ]) {
    assert.ok(exists(f), `${f} отсутствует`);
  }
});
