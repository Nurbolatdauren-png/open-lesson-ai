# QA-отчёт раздела «Ойындар» (feature/games)

> **Бренд:** проект ранее назывался Open Lesson AI. Текущее название продукта — **UstazLab**.
> Упоминания старого бренда ниже — историческая запись проверки, проведённой до ребрендинга.

Дата финального прогона: 2026-11-20 (Asia/Bishkek). Окружение: Node v26.13.1, npm 11.20.0, Windows.
Все статусы ниже — по фактическим запускам QA на финальном коде (после последних правок lead в playAgain/restart и исправлений банка QA-01…06). Проверки, которые не запускались, помечены явно.

## 1. Команды и статусы (финальные, фактические запуски QA)

| # | Проверка | Команда | Статус | Детали |
|---|----------|---------|--------|--------|
| 1 | Типизация | `npm run typecheck` (`tsc --noEmit`) | ПРОЙДЕНА | exit 0, ошибок нет (финальный перезапуск после правок lead). |
| 2 | Линт | `npm run lint` (`eslint`) | ПРОЙДЕНА | exit 0, замечаний нет (финальный перезапуск). |
| 3 | Production build | `npm run build` (`next build --webpack`) | ПРОЙДЕНА | exit 0; 48 страниц сгенерировано; все маршруты /games и 4 API games присутствуют; все 25 старых API routes на месте (см. §2.5). Финальный перезапуск QA после правок lead. |
| 4 | Unit-тесты | `npm test` | ПРОЙДЕНА | 73 теста, 73 pass, 0 fail, exit 0 (~21 s; 20 s — реальный timeout-тест generateGameWords). Файлы: lesson-plan-generation (11), kazakh-letters (11), word-bank (9), games-words (8), games-integration QA (34). |

Добавлено в package.json (область QA, согласовано lead): `"test": "node --experimental-strip-types --import ./tests/register-server-only.mjs --test ./tests/*.test.mjs"`, `"typecheck": "tsc --noEmit"`. Glob проверен на Windows/Node 26.

Базовая линия (2026-11-19, до завершения реализации): lint — ПРОЙДЕНА; typecheck — НЕ ПРОЙДЕНА (types.ts ссылался на ещё не созданный word-bank.ts); npm test — 11/11 старых тестов ПРОЙДЕНЫ, games-integration падал на отсутствующем registry.ts (ожидаемо). Все промежуточные падения устранены в финале.

## 2. Проверки §20

### 2.1 Автоматические тесты — tests/games-integration.test.mjs (QA, 34 теста, все ПРОЙДЕНЫ)

- classifyWord на КАЖДОМ слове WORD_BANK (321 слово): валидность, длина классификации, V/C; уникальность lowercase; категории из контракта; grades ⊆ [1..4]; emoji непустой; ≥150 слов — ПРОЙДЕНА.
- classifyWord регрессии: и/у = V, й/щ = C, регистр, латинская i → і, все ә/ғ/қ/ң/ө/ұ/ү/һ/і; отклонение пробелов/цифр/пунктуации/ь/ъ/латиницы/пустой строки; непересечение наборов — ПРОЙДЕНА.
- pickBankWords: строгий фильтр категория×класс, аралас из всех категорий, exclude lowercase, добор (тот же класс → любые слова), count > банка, count=0, без дублей, перемешивание, «никогда не бросает» — ПРОЙДЕНА.
- registry: vowels-consonants, route=/games/vowels-consonants, titleKey/descriptionKey, GAME_CATEGORIES (8), GAME_WORD_COUNTS=[5,10,15,20], server-safe (без react) — ПРОЙДЕНА.
- types.ts: GameWord/GameSettings/SavedGame по §4 БЕЗ хранения ответов; PublicGame без owner — ПРОЙДЕНА.
- i18n: секция games в kk и ru, паритет ключей, непустые значения, минимальный набор §8 (categories.mixed/animals/fruits/school/nature/food/transport/home; grades.grade1..grade4), titleKey/descriptionKey резолвятся, буквы ә/ғ/қ/ң/ө/ұ/ү/і в kk.games + һ ∈ KAZAKH_CONSONANTS — ПРОЙДЕНА.
- Статические контракты: proxy/app-provider/layout-shell публичные маршруты; миграция RLS; database.types.ts games; Zod/owner_id/timeout в API; отсутствие service role в клиентских игровых файлах; наличие всех страниц — ПРОЙДЕНА.

### 2.2 Сценарии игры — статический анализ (vowels-consonants-game.tsx, use-game-words.ts, globals.css)

| Сценарий | Статус | Доказательство (файл:строки) |
|----------|--------|------------------------------|
| Переключение цветов кнопок | ПРОЙДЕНА (статически) | cycleColor: none→red→blue→red (vowels-consonants-game.tsx:129–143). Начальный цвет кружка #C9C9F0 (globals.css .game-circle), red #C0314F / blue #1E4ED8 через data-color. Замечание: после первого клика цикл red↔blue, возврат к «не выбрано» только кнопкой reset — соответствует механике «серый→красный→синий», но серый недостижим повторным тапом (см. §4, QA-09, low). |
| Проверка букв через classifyWord | ПРОЙДЕНА (статически + тесты) | answer = classifyWord(currentWord.word) (:64–71); сравнение colors[i] === expectedColor(kind) (:165–167); V→red, C→blue (:26–28). classifyWord покрыт 20+ unit-тестами. |
| Незаполненные кружки: «Тексеру» → shake + сообщение | ПРОЙДЕНА (статически) | check: emptyIndices → states="empty-warn" + showFillWarning (:154–163); CSS .game-circle[data-state="empty-warn"] animation game-shake + красная обводка; сообщение text.fillAll role="alert" (:439–443); автосброс через 1600 ms, таймер очищается при unmount (:111–113). |
| Правильные/неправильные ответы | ПРОЙДЕНА (статически) | correct: зелёный контур #16A34A + Check + pop-анимация; wrong: X + shake + точка правильного цвета (:398–418); текстовая классификация дублирует цвет (не только цвет, :401–410); сводка answerSummary (:217–225). |
| Исправление: первая ошибка сохраняется | ПРОЙДЕНА (статически) | fix сбрасывает только wrong→idle/none и checked=false (:177–182); firstTryFailed/hadErrorThisWord НЕ сбрасываются; nextWord засчитывает слово в correctCount только если !firstTryFailed && !hadErrorThisWord (:189–191). |
| Переход к следующему слову | ПРОЙДЕНА (статически) | nextWord доступен только при checked && все correct (:184–197); смена index → сброс кружков через wordKey-паттерн (:75–85); последнее слово → finished. Кнопка finish («Нәтижені көру») на последнем слове (:482). |
| Прогресс | ПРОЙДЕНА (статически) | «n / total» aria-live=polite (:337), progressbar с aria-valuenow/min/max (:339–348), ширина по finishedCount/totalPlayed. |
| Подсчёт результатов | ПРОЙДЕНА (статически) | correctCount/totalPlayed → percent (:211–212); звёзды: ≥90%→3, ≥60%→2, >0→1 (:213). Замечание: при words.length<count знаменатель totalPlayed=words.length — корректно. |
| Финальный экран | ПРОЙДЕНА (статически) | finished-ветка (:228–276): звёзды с aria-label «n / 3», percent, correctWords/totalWords, конфетти при 100% (CSS, aria-hidden), кнопки playAgain/otherGame. |
| Повторная игра | ПРОЙДЕНА (статически) | playAgain сбрасывает index/correctCount/finishedCount/finished/checked/firstTryFailed/hadErrorThisWord/showFillWarning + restart() (:199–209, правка lead подтверждена в коде). restart: fixedWords → те же слова; иначе generation+1, очистка collected, ожидание in-flight (120 ms poll) с проверкой mounted/generation (use-game-words.ts:109–130) — гонки исключены. |
| Fullscreen | ПРОЙДЕНА (статически) | requestFullscreen/exitFullscreen c try/catch-fallback (:115–127), fullscreenchange listener (:103–109), aria-label и локализованный текст fullscreen/exitFullscreen (:326–329). Замечание: iOS Safari не поддерживает элементный fullscreen — fallback молча оставляет игру в окне (приемлемо). |
| Клавиатура | ПРОЙДЕНА (статически) | Все интерактивы — нативные button (Enter/Space из коробки); focus-visible outline на буквах и «Тексеру» (:386, :451); aria-label буквы+цвет (:387); Enter/Escape в инпутах формы (game-create-form.tsx:371, :422); role=alert/status/progressbar/dialog. Замечание: модалка удаления без focus-trap (QA-10, low). |
| Touch | ПРОЙДЕНА (статически) | onClick (тап) на всех кнопках; -webkit-tap-highlight-color: transparent; :active scale(0.92) обратная связь; кружки 56px (h-14) на мобильном ≥44px touch-target; действия карточек слов видны на мобильном (opacity-100, hover-only лишь sm:+, game-create-form.tsx:383). Hover нигде не несёт уникальной логики. |

Дополнительно: prefers-reduced-motion глобально гасит все анимации (globals.css:70–79); тёмная тема .dark .app-shell .game-field/.game-card/.game-letter-btn переопределена; emoji fallback Noto Color Emoji → Apple → Segoe UI Emoji (:711–715). Загрузка: skeleton + «Сөздер дайындалуда...», технические ошибки AI не показываются (error → нейтральный generateError, use-game-words.ts:78–82). Предзагрузка следующей пачки при remaining ≤ 3 (ensureAhead), дедуп через collected+normalizeWord, пачки по 10, exclude ≤ 50.

### 2.3 KZ/RU

| Проверка | Статус | Детали |
|----------|--------|--------|
| Все ключи games в обоих словарях | ПРОЙДЕНА | Автотест паритета kk↔ru (плоские ключи, включая categories.*/grades.*) — 0 расхождений; все значения непустые строки. |
| Минимальный набор §8 | ПРОЙДЕНА | 82 ключа + 8 categories + 4 grades присутствуют; extras (generateError, finish, loginToSave, letterAriaColored и др.) тоже в обоих словарях. |
| Нет хардкода RU/EN строк в игровых компонентах | ПРОЙДЕНА (grep) | grep кириллицы ≥3 букв по src/components/games и src/app/games: только комментарии разработчика, значения категорий-идентификаторов ("аралас" и т.п. — данные контракта) и демо-слово «сиыр» в CSS-превью хаба (нейтрально, казахское). Английских UI-строк в JSX не найдено (grep >текст< и кавычек). Все UI-тексты через translations[locale].games. |
| Казахские буквы отображаются | ПРОЙДЕНА (статически + тесты) | ә/ғ/қ/ң/ө/ұ/ү/і присутствуют в kk.games (автотест); һ классифицируется (KAZAKH_CONSONANTS, автотест) и отображается в буквах игры (шрифт Noto Sans покрывает казахскую кириллицу — все буквы банка рендерятся тем же шрифтом, что и остальной UI). Визуальный прогон в браузере НЕ ВЫПОЛНЯЛСЯ (см. §5). |
| KZ по умолчанию | ПРОЙДЕНА (статически) | app-provider: useState<Locale>("kk") (:56); переключатель языка доступен на публичных игровых страницах (layout-shell games-ветка рендерит Header с LanguageSwitcher). |
| Детский UI без слова «AI» | ПРОЙДЕНА (grep) | В игровых компонентах «AI» встречается только в комментарии; aiUnavailable = «Сөздер дайын банкадан алынды.» — нейтрально. |

### 2.4 Supabase / безопасность

| Проверка | Статус | Детали |
|----------|--------|--------|
| Миграция games | ПРОЙДЕНА (статически + автотест-контракт) | supabase/migrations/20261119000000_games.sql: таблица по §6 (uuid pk, owner_id FK auth.users on delete cascade, jsonb settings/words, is_public default true, created_at); RLS enabled; 5 политик: select own (authenticated, owner=auth.uid()), select public (anon+authenticated, is_public=true), insert/update/delete owner=auth.uid() (update с with check); индексы owner_id, is_public (partial), created_at desc; revoke all from anon + grant select — аноним только читает. Транзакция begin/commit, idempotent (if not exists / drop policy if exists). |
| owner_id с сервера | ПРОЙДЕНА (статически) | POST /api/games: owner_id: user.id из requireUser (route.ts:61); PATCH/DELETE: .eq("owner_id", user.id) + 404 при чужой игре ([id]/route.ts:56, :80). Клиент не может передать owner_id (Zod-схема его не содержит). |
| Публичное чтение | ПРОЙДЕНА (статически) | GET /api/games/public/[id]: без requireUser, .eq("is_public", true), ответ через rowToPublicGame — только id/type/title/settings/words, без owner_id/is_public/createdAt; невалидный uuid → 400, не найдена/закрыта → 404. |
| Zod-валидация API | ПРОЙДЕНА (статически + тесты) | words: wordsRequestSchema (lib/games/words.ts, type literal, grade 1–4, category enum, count 1–20, exclude max 50); CRUD: createGameSchema/updateGameSchema (lib/games/validation.ts) + validateGameWords (classifyWord каждое слово, дедуп); id: z.uuid(); невалидный JSON → 400; все ошибки через errorResponse {error}. |
| Таймаут AI 20s | ПРОЙДЕНА (статически + тест) | AbortSignal.timeout(AI_TIMEOUT_MS=20_000) + Promise.race (words.ts:137–147); реальный timeout-тест generateGameWords проходит за 20 s → source "bank". |
| Нет service role на клиенте | ПРОЙДЕНА (grep + автотест) | SUPABASE_SERVICE_ROLE_KEY только в src/lib/supabase/admin.ts и src/lib/realtime-quiz-guest.ts — оба import "server-only". В src/components/games и src/app/games — ни SERVICE_ROLE, ни импорта admin-клиента (автотест обходит все файлы). |
| Публичные маршруты proxy | ПРОЙДЕНА (статически + автотест) | proxy.ts: /games, /games/ready, /games/vowels-consonants в publicPages; /games/play/*, /api/games/public/*, /api/games/words в isPublicGamesRoute; /games/create и /api/games CRUD остаются защищёнными. app-provider isPublicRoute и layout-shell games-ветка согласованы. |
| database.types.ts | ПРОЙДЕНА | Таблица games: Row/Insert/Update добавлены (:324–347), соответствует миграции. |
| Rate-limit AI | ПРОЙДЕНА (статически) | words/route.ts: гость/не настроен AI → банк 200 без 401; авторизован → startAiUsage(operation "games_words"), complete/failed в ai_usage_logs. |

### 2.5 Старая функциональность

| Проверка | Статус | Детали |
|----------|--------|--------|
| Production build | ПРОЙДЕНА | exit 0, 48 страниц. |
| Существующие routes на месте | ПРОЙДЕНА | Сверка вывода финального build с базовой линией: все 25 старых API routes (quiz-sessions×5, ai×8, admin×3, support×2, account×2, notifications, presentations/export, material/extract, workspace/documents, auth/callback) присутствуют; все старые страницы (/, dashboard, ai-chat, planner, open-lesson, presentation, tasks, quiz, questions, projects, workspace, image-generator, settings, support, support-project, admin, login/register/forgot/reset, join/[sessionCode]) на месте. Добавлены только /games* и /api/games*. |
| Старые unit-тесты | ПРОЙДЕНА | 11 тестов lesson-plan-generation проходят в финальном npm test. |
| Бренд | ПРОЙДЕНА (статически) | src/config/brand.ts: «OPEN LESSON AI» (не UstazLab), импортирован в layout, sidebar, header, auth-form, landing (page.tsx) — 5 подключений по grep. |

### 2.6 Мобильная адаптивность (статически)

| Проверка | Статус | Детали |
|----------|--------|--------|
| Breakpoints | ПРОЙДЕНА (статически) | Игровое поле max-w-4xl mx-auto, p-4→sm:p-8→lg:p-10; кружки h-14 (56px) → sm:h-20 → lg:h-24 → xl:104px; emoji 110px→160px→200px; буквы flex-wrap justify-center — длинные слова переносятся, не скроллят; форма grid-cols-1→sm:grid-cols-2; превью grid-cols-2→sm:3→lg:5; хаб lg:grid-cols-2; ready sm:2→xl:3. |
| Нет фиксированных ширин → горизонтальный скролл | ПРОЙДЕНА (статически) | grep w-[≥3 цифр px]/min-w-[…]/width:… по игровым файлам: единственная фиксированная ширина — xl:w-[104px] кружка (≥1280px viewport, безопасно). Все контейнеры w-full/max-w-*/flex-wrap. min-width:720px в globals.css относится к .a4-document (старый печатный документ, не игры; в @media print сбрасывается). Emoji-picker dropdown w-64 (256px) умещается в 320px viewport. |
| Touch-таргеты | ПРОЙДЕНА (статически) | Кружки ≥56px, кнопки py-2.5–4 px-4–10 (≥40px), emoji-picker 44px (h-11). Мелкие иконки действий карточек (p-1.5, ~28px) — ниже рекомендации 44px (QA-11, low). |
| Визуальный прогон на мобильном viewport | НЕ ВЫПОЛНЯЛСЯ | Требуется браузерная проверка (см. §5). |

## 3. Найденные ошибки (история)

| ID | Severity | Файл:строка (на момент находки) | Описание | Статус |
|----|----------|--------------------------------|----------|--------|
| QA-01 | blocker | word-bank.ts:102 | «апельсин» с «ь» → classifyWord бросает → assertBankValid ронял импорт модуля (проверено запуском node). | ИСПРАВЛЕНО lead: заменено на «мандарин» (:99); финальный аудит — все 321 слово валидно, тесты проходят. |
| QA-02 | blocker | word-bank.ts:262 | «печенье» с «ь». | ИСПРАВЛЕНО: «піспенан» (:258). |
| QA-03 | blocker | word-bank.ts:287 | «руль» с «ь». | ИСПРАВЛЕНО: удалено/заменено; «руль» в банке отсутствует. |
| QA-04 | blocker | word-bank.ts:86,257 | Дубликат «құрт» (жануарлар/тағам). | ИСПРАВЛЕНО: сырный → «ірімшік» (:224); «құрт» единственный (:84). |
| QA-05 | blocker | word-bank.ts:291,328 | Дубликат «шам» (көлік/үй). | ИСПРАВЛЕНО: көлік → «бағдаршам» (:285); «шам» единственный (:322). |
| QA-06 | low | word-bank.ts:77–87 | Семантически сомнительные слова («марқа», «ақтүйе», «шәкі», «ұлу»). | ИСПРАВЛЕНО lead (банк переработан, 321 слово, все валидны; спорные удалены). |

Все блокеры закрыты; финальные typecheck/lint/build/test — зелёные.

## 4. Новые замечания финального разбора (не блокеры)

| ID | Severity | Файл:строки | Описание | Рекомендация |
|----|----------|-------------|----------|--------------|
| QA-07 | low | src/app/globals.css:702 | Новый комментарий «===== Игровые стили =====» записан в невалидной UTF-8 кодировке (read-инструмент отклоняет файл; в PowerShell видны кракозябры). CSS работает (комментарий игнорируется), но файл теряет UTF-8-целостность и ломает инструменты. Старый файл был валидным UTF-8 — порча внесена правкой. | Перезаписать комментарий в UTF-8 (однострочная правка lead). |
| QA-08 | low | vowels-consonants-game.tsx:212–213 | percent считается по totalPlayed (все слова раунда), а не по finishedCount: на финальном экране корректно, но звёзды 0 при percent=0 — ребёнок, решивший всё с исправлениями, получает 0 звёзд и 0%. Это соответствует правилу «первая ошибка сохраняется», но педагогически жёстко. | На усмотрение lead/дизайнера: возможно, 1 звезда за завершение раунда. |
| QA-09 | low | vowels-consonants-game.tsx:129–136 | Цикл цвета none→red→blue→red: вернуться к «не выбрано» тапом нельзя, только reset всего слова. | Если задуман цикл из 3 состояний — добавить blue→none; иначе оставить (reset есть). |
| QA-10 | low | game-create-form.tsx:569–600 | Модалка подтверждения удаления: role=dialog/aria-modal есть, но нет focus-trap и Escape-закрытия; фокус не возвращается на кнопку после закрытия. | Добавить onKeyDown Escape + удержание фокуса (улучшение a11y). |
| QA-11 | low | game-create-form.tsx:384–407 | Иконки edit/replace/remove ~28px — меньше рекомендованных 44px touch-таргетов (на мобильном видны всегда). | Увеличить padding до p-2.5 на мобильном. |
| QA-12 | info | tests/games-words.test.mjs (lead) | Timeout-тест ждёт реальные 20 s (доминирует в длительности npm test). | Инъекция таймаута/fake timers ускорит прогон; не обязательно. |

## 5. Что НЕ проверялось (честные ограничения)

- Браузерный/визуальный прогон (рендеринг казахских букв, реальный fullscreen, touch на устройстве, мобильный viewport, тёмная тема визуально) — НЕ ВЫПОЛНЯЛСЯ: QA выполнял статический анализ + unit/интеграционные тесты + production build. Рекомендуется ручная проверка lead/пользователем по чек-листу §2.2.
- Применение миграции к реальной базе Supabase и RLS-поведение вживую (anon select public, отказ anon insert) — НЕ ВЫПОЛНЯЛСЯ: проверена только корректность SQL и политик статически.
- Реальный вызов DeepSeek/Lareper в /api/games/words — НЕ ВЫПОЛНЯЛСЯ с боевым ключом; AI-путь покрыт mock-тестами (валидный ответ, невалидный JSON, HTTP-ошибка, timeout, мало слов, exclude, без ключа).
- E2E сохранение/загрузка/удаление игры с авторизацией — НЕ ВЫПОЛНЯЛСЯ (нет тестового аккаунта); API-логика проверена статически.

## 6. Итог

Раздел «Ойындар» готов к приёмке lead: все 4 обязательные команды ПРОЙДЕНЫ на финальном коде (typecheck 0, lint 0, build 0, test 73/73), сценарии §20 подтверждены статически и тестами, KZ/RU полны и без хардкода, Supabase-контракт корректен, service role на клиенте отсутствует, старые разделы не сломаны, мобильная вёрстка без горизонтального скролла. Блокеры QA-01…06 исправлены. Остались 6 low/info замечаний (§4) — ни одно не блокирует релиз; QA-07 (кодировка комментария) желательно поправить до коммита.

## Приложение A. Изменения QA

- package.json: scripts `test`, `typecheck` (согласовано lead).
- tests/games-integration.test.mjs: 34 интеграционных/контрактных теста QA.
- docs/games/QA.md: этот отчёт.

## Приложение B. Хронология прогонов

| Когда | typecheck | lint | build | test |
|-------|-----------|------|-------|------|
| 2026-11-19 базовая линия (реализация в процессе) | НЕ ПРОЙДЕНА (TS2307 word-bank) | ПРОЙДЕНА | не запускался | 11/11 старых pass, games-integration fail (нет registry) |
| 2026-11-20 после правок тестов QA | — | — | — | 73/73 pass |
| 2026-11-20 финал (после всех правок lead) | ПРОЙДЕНА exit 0 | ПРОЙДЕНА exit 0 | ПРОЙДЕНА exit 0, 48 страниц | ПРОЙДЕНА 73/73 exit 0 |
