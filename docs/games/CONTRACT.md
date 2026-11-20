# Контракты раздела «Ойындар» — единый источник истины

> **Бренд (обновлено на Этапе 2):** проект ранее назывался Open Lesson AI. Текущее название
> продукта — **UstazLab**. Раздел §9 описывал состояние до подтверждения бренда и сохранён
> как историческая запись; актуальные значения — в `src/config/brand.ts`.

Этот файл согласован Team Lead. Backend и Frontend обязаны придерживаться этих типов и API. Не менять без согласования с lead.

## 1. Классификация букв — `src/lib/kazakh-letters.ts` (Backend)

```ts
export type LetterKind = "V" | "C";
export const KAZAKH_VOWELS: readonly string[];   // а ә е ё и о ө ұ ү ы і э ю я у
export const KAZAKH_CONSONANTS: readonly string[]; // б в г ғ д ж з й к қ л м н ң п р с т ф х һ ц ч ш щ
export function classifyWord(word: string): LetterKind[]; // бросает Error при недопустимом символе
export function isKazakhGameWord(word: string): boolean;  // true если classifyWord не бросает
```

Правила: lowercase → NFC → латинская `i` → кириллическая `і`. Отклонять пробелы, цифры, пунктуацию, `ь`, `ъ`, буквы других алфавитов, пустую строку. `и` и `у` = гласные. Никакого автозамены визуально похожих латинских букв, кроме `i`.

## 2. Банк слов — `src/lib/games/word-bank.ts` (Backend)

```ts
export type GameCategory =
  | "аралас" | "жануарлар" | "жемістер мен көкөністер" | "мектеп"
  | "табиғат" | "тағам" | "көлік" | "үй мен отбасы";

export interface BankWord {
  word: string;
  emoji: string;
  category: Exclude<GameCategory, "аралас">;
  grades: number[]; // подмножество [1,2,3,4]
}
export const WORD_BANK: readonly BankWord[]; // >= 150 уникальных, каждое проходит classifyWord
export function pickBankWords(opts: { category: GameCategory; grade: number; count: number; exclude: string[] }): { word: string; emoji: string }[];
```

`pickBankWords`: фильтрует по категории (`аралас` = все) и классу (слово подходит, если grade ∈ grades), исключает exclude (сравнение lowercase), убирает дубликаты, перемешивает детерминированно-случайно, возвращает до count. Если не хватает — добирает из любых категорий того же класса, затем из любых слов. Никогда не бросает.

## 3. Реестр игр — `src/lib/games/registry.ts` (Backend, без React-компонентов)

```ts
export type GameType = "vowels-consonants";
export interface GameDefinition {
  id: GameType;
  titleKey: string;      // ключ в translations[locale].games
  descriptionKey: string;
  grades: number[];
  route: string;         // "/games/vowels-consonants"
}
export const GAME_REGISTRY: readonly GameDefinition[];
export const GAME_CATEGORIES: readonly GameCategory[];
export const GAME_WORD_COUNTS: readonly number[]; // [5,10,15,20]
```

Frontend связывает id с компонентом в своём коде (не в registry, чтобы registry оставался server-safe).

## 4. Формат слов и настроек (общий) — `src/lib/games/types.ts` (Backend)

```ts
export interface GameWord { word: string; emoji: string; }
export interface GameSettings { grade: number; category: GameCategory; count: number; }
export interface SavedGame {
  id: string;
  type: GameType;
  title: string;
  settings: GameSettings;
  words: GameWord[];
  isPublic: boolean;
  createdAt: string;
}
```

Правильные ответы НЕ хранятся. Вычисляются через classifyWord на клиенте.

## 5. API

### POST /api/games/words (Backend) — генерация пачки
Request (Zod): `{ type: "vowels-consonants", grade: 1..4, category: GameCategory, count: 1..20, exclude: string[] (max 50) }`
Response 200: `{ words: GameWord[], source: "ai" | "bank" }`
- Без авторизации → сразу банк, source "bank", HTTP 200 (не 401).
- Авторизован + AI настроен → rate-limit через startAiUsage (operation "games_words"), DeepSeek, валидация каждого слова classifyWord, дедуп, exclude, добор банком. Успех → ai_usage_logs complete. Ошибка/timeout/мало слов → банк, source "bank", HTTP 200.
- Невалидный запрос → 400 `{ error }`.
- Никогда не показывать сырые ошибки AI пользователю; в игре только «Сөздер дайындалуда...».
- Таймаут AI ~20s (использовать AbortSignal.timeout(20000) вокруг createLareperCompletion; обёртка имеет свой 120s — нужен собственный контроль).

### GET /api/games (Backend) — мои игры (requireUser)
Response: `{ games: SavedGame[] }` (owner_id = user.id, order created_at desc)

### POST /api/games (Backend) — сохранить (requireUser)
Request: `{ type, title?: string, settings, words: GameWord[], isPublic?: boolean }`
- owner_id = user.id с сервера. Валидация каждого слова classifyWord. title пустой → стандартное из games.defaultTitle.
Response: `{ game: SavedGame }`

### PATCH /api/games/[id] (Backend) — обновить (requireUser, owner)
Request: `{ title?, settings?, words?, isPublic? }` → `{ game }`

### DELETE /api/games/[id] (Backend) — удалить (requireUser, owner) → `{ deleted: true }`

### GET /api/games/public/[id] (Backend) — публичная игра (БЕЗ авторизации)
- Читать через anon-клиент, RLS разрешает is_public = true.
- Response: `{ game: { id, type, title, settings, words } }` (без owner_id).
- Не найдена/закрыта → 404 `{ error }`.

Все ответы ошибок: `{ error: string }` на казахском (по умолчанию) — Frontend локализует по коду/ключу при необходимости. Использовать errorResponse/ApiError из lib/supabase/auth.

## 6. Supabase migration (Backend) — `supabase/migrations/20261119000000_games.sql`

Таблица public.games: id uuid pk default gen_random_uuid(), owner_id uuid references auth.users(id) on delete cascade, type text not null, title text not null, settings jsonb not null default '{}', words jsonb not null default '[]', is_public boolean not null default true, created_at timestamptz not null default now().
RLS enabled. Policies:
- select own: owner_id = auth.uid()
- select public: is_public = true (для anon и authenticated)
- insert: owner_id = auth.uid()
- update: owner_id = auth.uid()
- delete: owner_id = auth.uid()
Index on owner_id, index on is_public. Добавить тип games в database.types.ts.

## 7. Публичные маршруты (Frontend правит proxy.ts + app-provider + layout-shell)

Сделать публичными (без редиректа на login): `/games`, `/games/ready`, `/games/vowels-consonants`, `/games/play/[id]`, `/api/games/public/[id]`, `/api/games/words`.
`/games/create` и `/api/games` (GET/POST/PATCH/DELETE) остаются защищёнными.
В app-provider isPublicRoute и layout-shell добавить эти пути, чтобы игра работала без аккаунта и показывала язык-переключатель.

## 8. i18n (Frontend) — добавить секцию `games` в TranslationSet и оба словаря

Ключи (минимум): nav, hubTitle, hubSubtitle, createCardTitle, createCardBody, createCardCta, readyCardTitle, readyCardBody, readyCardCta, readyTitle, readySubtitle, vowelsTitle, vowelsDesc, play, createTitle, createSubtitle, gameType, gameName, gameNamePlaceholder, grade, category, wordCount, prepareWords, preparingWords, preview, addWord, addWordPlaceholder, edit, remove, replace, save, saved, copyLink, linkCopied, copyFailed, delete, deleteConfirm, myGames, myGamesEmpty, myGamesEmptyHint, loading, loadError, saveError, deleteError, notFound, notFoundHint, backToGames, gameTitle, progress, legendVowel, legendConsonant, instruction, check, fillAll, correct, hasErrors, fix, nextWord, result, correctWords, totalWords, percent, stars, playAgain, otherGame, fullscreen, exitFullscreen, vowel, consonant, reset, wordLabel, letterAria, categories.{...}, grades.{...}, defaultTitle, invalidWord, invalidWordHint, emojiPicker, wordsReady, aiUnavailable (нейтрально, без слова AI в детском UI), publicLink, createdOn, wordsCount, classLabel.

Все тексты KZ и RU. KZ по умолчанию. Не хардкодить в компонентах.

## 9. Бренд (Frontend) — `src/config/brand.ts`

Название НЕ подтверждено пользователем как UstazLab → оставить текущее «OPEN LESSON AI», но централизовать:
```ts
export const brand = {
  name: "OPEN LESSON AI",
  shortName: "OPEN LESSON",
  taglineKk: "Ұстазға арналған ақылды құралдар",
  taglineRu: "Умные инструменты для учителя",
  description: "...",
  seoTitle: "OPEN LESSON AI — Мұғалімнің AI платформасы",
};
```
Подключить в layout metadata, sidebar, header, auth-form, landing footer. НЕ менять repo/env/таблицы/domain.

## 10. Дизайн-токены (Designer → Frontend)

Существующие: navy #252923, purple #244B36, blue #78866A, background #F6F7F4, surface #fff, border #E4E7E0. Игровое поле #EAF1F8. Цвета игры: red #C0314F, blue #1E4ED8, initial #C9C9F0, correct green contour #16A34A. Emoji fallback: Noto Color Emoji, Apple Color Emoji, Segoe UI Emoji, sans-serif. Тёмная тема через .dark .app-shell переопределения. prefers-reduced-motion уже глобально обрабатывается.

## 11. Области записи (не пересекаться)

- Backend: src/lib/kazakh-letters.ts, src/lib/games/**, src/app/api/games/**, supabase/migrations/*games*, src/lib/supabase/database.types.ts (только добавить games), src/lib/ai/lareper.ts (только если нужен timeout-параметр — согласовать), tests/kazakh-letters.test.mjs, tests/word-bank.test.mjs, tests/games-words.test.mjs.
- Designer: docs/games/DESIGN.md (только документ).
- Frontend: src/app/games/**, src/components/games/**, src/lib/i18n.ts, src/config/brand.ts, src/components/sidebar.tsx, src/components/header.tsx, src/components/layout-shell.tsx, src/components/app-provider.tsx, src/proxy.ts, src/app/layout.tsx, src/app/globals.css (добавить игровые стили в конец), src/components/auth-form.tsx, src/app/page.tsx (бренд).
- QA: tests/** (кроме файлов Backend), package.json (scripts test), отчёт docs/games/QA.md.
- Lead: интеграция, финальный review, коммиты.
