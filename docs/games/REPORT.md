# Итоговый отчёт команды — раздел «Ойындар» (feature/games)

> **Бренд:** проект ранее назывался Open Lesson AI. Текущее название продукта — **UstazLab**.
> Отчёт описывает состояние на момент завершения раздела «Ойындар», когда бренд ещё не был
> подтверждён, поэтому упоминания Open Lesson AI ниже сохранены как исторические.

Дата: 2026-11-20. Проект: существующий open-lesson-ai (Next.js 16 App Router, React 19, TypeScript, Tailwind 4, Supabase, Lareper/DeepSeek). Новый сайт НЕ создавался.

## 0. Как работала команда
Роли: lead (архитектор/интеграция), backend, designer, frontend, qa. Сессии backend/designer/frontend прервались модельными сбоями до создания файлов; их работу выполнил lead по зафиксированному контракту `docs/games/CONTRACT.md`. QA отработал полностью: скрипты, 34 интеграционных теста, аудит банка (нашёл 6 блокеров — исправлены), финальные прогоны и отчёт `docs/games/QA.md`. Дизайн-концепция зафиксирована в `docs/games/DESIGN.md`.

## 1. Реализованные функции
- Раздел «Ойындар» в Sidebar (иконка Gamepad2, подсветка активного подраздела).
- Страницы: `/games` (две разные карточки с CSS-превью), `/games/ready` (каталог, одна игра), `/games/create` (форма, предпросмотр, ручное добавление, emoji-picker, действия, «Менің ойындарым»), `/games/vowels-consonants` (демо-игра, параметры grade/category/count через query), `/games/play/[id]` (публичный запуск без регистрации, локализованная страница «не найдено»).
- Игра «Дауысты және дауыссыз дыбыстар»: прогресс 5/10/15/20 (по умолчанию 10), легенда, emoji 110–200px, слово, буквы-кнопки с циклом серый→красный→синий→красный, сброс, «Тексеру» с shake незаполненных и сообщением, зелёный контур/галочка/pop при верном, shake/крестик/правильный цвет/текст при ошибке, сводка «с, р – дауыссыз · и, ы – дауысты», «Түзету» (первая ошибка сохраняется в статистике), «Келесі сөз», финальный экран (правильно/всего/процент/1–3 звезды/конфетти при 100%/«Қайта ойнау»/«Басқа ойын»), Fullscreen API с fallback, анимации с prefers-reduced-motion, aria-label на текущем языке, клавиатура и touch.
- Классификация только TypeScript (`classifyWord`): lowercase → NFC → латинская i→і; и/у гласные; отклонение ь/ъ/пробелов/цифр/пунктуации/латиницы/пустой строки.
- Банк 321 уникальное проверенное слово с emoji/категорией/классами; валидация при импорте; `pickBankWords` с фильтрами, exclude и добором.
- AI-генерация `POST /api/games/words` через существующую обёртку Lareper (DeepSeek), промт методиста, JSON-режим, maxTokens 1200, таймаут 20s, снятие Markdown, Zod, дедуп, exclude, classifyWord каждого слова, добор банком. Гость / нет ключа / timeout / невалидный JSON / мало слов → банк, HTTP 200. Rate-limit и журнал через существующий `startAiUsage` (10 запросов/мин на пользователя — существующая система).
- Предзагрузка следующей пачки при ≤3 оставшихся словах, защита от дубликатов и гонок (generation/mounted/inFlight).
- Сохранение игр в Supabase `games`, RLS (владелец CRUD, все читают публичные), owner_id только с сервера, публичная ссылка `/games/play/[id]` без AI и без аккаунта; копирование через Clipboard API с fallback; подтверждение удаления (+Escape).
- Локализация KZ/RU: секция `games` (~100 ключей + categories/grades) в существующем словаре, KZ по умолчанию, переключение без перезагрузки, публичные игровые страницы тоже с переключателем.
- Бренд: `src/config/brand.ts` (название OPEN LESSON AI сохранено — UstazLab не подтверждён), подключён в metadata/OG, Sidebar, Header, Auth, Landing.

## 2. Созданные файлы
| Файл | Назначение |
|---|---|
| src/lib/kazakh-letters.ts | classifyWord / isKazakhGameWord / normalizeWord, константы |
| src/lib/games/types.ts | GameWord, GameSettings, SavedGame, PublicGame, GameType |
| src/lib/games/word-bank.ts | 321 слово, pickBankWords, валидация банка |
| src/lib/games/registry.ts | GAME_REGISTRY, GAME_CATEGORIES, GAME_WORD_COUNTS |
| src/lib/games/words.ts | wordsRequestSchema, промт, extractJson, sanitizeAiWords, topUpWithBank, generateGameWords (20s) |
| src/lib/games/validation.ts | Zod-схемы создания/обновления, validateGameWords, rowToSavedGame/PublicGame |
| src/app/api/games/words/route.ts | POST генерация пачки (гость→банк) |
| src/app/api/games/route.ts | GET мои игры, POST сохранить |
| src/app/api/games/[id]/route.ts | PATCH/DELETE своей игры |
| src/app/api/games/public/[id]/route.ts | GET публичной игры без авторизации |
| supabase/migrations/20261119000000_games.sql | таблица games, индексы, 5 RLS-политик, grants |
| src/config/brand.ts | единый источник бренда |
| src/app/games/page.tsx | главная раздела |
| src/app/games/ready/page.tsx | каталог |
| src/app/games/create/page.tsx | создание |
| src/app/games/vowels-consonants/page.tsx | демо-игра с query-параметрами |
| src/app/games/play/[id]/page.tsx | публичный запуск + notFound |
| src/components/games/vowels-consonants-game.tsx | игровая механика |
| src/components/games/use-game-words.ts | загрузка/предзагрузка слов |
| src/components/games/game-create-form.tsx | форма, предпросмотр, мои игры, модалка |
| src/components/games/emoji-picker.tsx | компактный выбор emoji |
| tests/kazakh-letters.test.mjs, tests/word-bank.test.mjs, tests/games-words.test.mjs | unit-тесты (36) |
| tests/games-integration.test.mjs | 34 интеграционных/контрактных теста QA |
| docs/games/CONTRACT.md, DESIGN.md, QA.md, REPORT.md | контракты, дизайн, QA, этот отчёт |

## 3. Изменённые файлы
- src/lib/i18n.ts — appNav.games, тип GamesTranslation, секции games kk/ru.
- src/lib/supabase/database.types.ts — таблица games.
- src/components/sidebar.tsx — пункт Ойындар, активный подраздел, бренд.
- src/components/header.tsx — заголовки /games*, бренд.
- src/components/layout-shell.tsx — рендер игровых страниц в shell.
- src/components/app-provider.tsx — публичные игровые маршруты.
- src/proxy.ts — публичные /games, /games/ready, /games/vowels-consonants, /games/play/*, /api/games/public/*, /api/games/words; /games/create и CRUD защищены.
- src/app/layout.tsx — metadata/OG из brand.
- src/app/page.tsx, src/components/auth-form.tsx — бренд из config.
- src/app/globals.css — игровые стили/анимации/тёмная тема в конце (существующие токены не тронуты).
- package.json — scripts test, typecheck.
- tsconfig.json — allowImportingTsExtensions (для node --experimental-strip-types тестов).

## 4. Supabase
- Миграция: `supabase/migrations/20261119000000_games.sql` (идемпотентная, в транзакции).
- Таблица `public.games` (id, owner_id→auth.users cascade, type, title, settings jsonb, words jsonb, is_public default true, created_at).
- Политики: games_select_own, games_select_public (anon+authenticated), games_insert_own, games_update_own, games_delete_own; anon только SELECT.
- **Нужно применить вручную** в Supabase Dashboard → SQL Editor (или `supabase db push`). До применения сохранение/мои игры/публичные ссылки вернут локализованную ошибку; демо-игра и банк работают.

## 5. Environment variables
Новых переменных НЕ требуется. Используются существующие: NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY (или ANON_KEY), AI_PROVIDER, OPENAI_API_KEY, OPENAI_BASE_URL, OPENAI_MODEL. Без AI-ключа игра работает через банк.

## 6. Проверки (фактические запуски lead и QA на финальном коде)
| Проверка | Статус |
|---|---|
| tsc --noEmit (`npm run typecheck`) | ПРОЙДЕНА (exit 0) |
| eslint (`npm run lint`) | ПРОЙДЕНА (exit 0) |
| Production build (`npm run build`) | ПРОЙДЕНА (exit 0, 48 страниц, все старые routes на месте) |
| Unit + интеграционные тесты (`npm test`) | ПРОЙДЕНА (73/73) |
| classifyWord: примеры, NFC, латинская i, ь/ъ, пустая строка, неизвестные буквы | ПРОЙДЕНА |
| Все 321 слово банка через classifyWord, уникальность, категории, классы | ПРОЙДЕНА |
| API words: валидный/невалидный запрос, timeout (реальные 20s), невалидный JSON, HTTP 500, мало слов, exclude, без ключа | ПРОЙДЕНА (mock fetch) |
| Контракты RLS/Zod/owner_id/public без owner_id/нет service role на клиенте | ПРОЙДЕНА (статические тесты) |
| KZ/RU паритет ключей, отсутствие хардкода UI-строк | ПРОЙДЕНА |
| 13 сценариев игры (§20) | ПРОЙДЕНЫ статически (см. QA.md §2.2) |
| Мобильная адаптивность | ПРОЙДЕНА статически |
| Браузерный визуальный прогон, touch на устройстве, fullscreen в браузере | НЕ ЗАПУСКАЛАСЬ |
| Применение миграции к живой базе, RLS на реальной Supabase, авторизация E2E | НЕ ЗАПУСКАЛАСЬ |
| Боевой вызов DeepSeek и списание/лимит на реальном аккаунте | НЕ ЗАПУСКАЛАСЬ |

## 7. Что проверить вручную
1. Применить миграцию в Supabase Dashboard; проверить в Table Editor, что RLS включён и 5 политик созданы.
2. Войти как учитель → /games/create → «Сөздерді дайындау» (с AI-ключом и без) → отредактировать/заменить/удалить слово → добавить вручную неверное слово («альбом», «hello») → увидеть ошибку → «Сақтау» → «Сілтемені көшіру».
3. Открыть ссылку в приватном окне без входа → игра запускается, язык переключается, технические сообщения отсутствуют.
4. Удалить игру → ссылка перестаёт работать (страница «Ойын табылмады»).
5. Вторым аккаунтом попытаться PATCH/DELETE чужую игру → 404.
6. Игра: 10 слов, ошибки → исправить → результат не 100%; 100% → конфетти; «Толық экран» на интерактивной панели; телефон 360px — нет горизонтального скролла; Tab/Enter.
7. Старые разделы (ҚМЖ, Ашық сабақ, Презентация, Тесты, AI Chat, Image) — открыть и убедиться, что работают.
8. Тёмная тема на игровых страницах.

## 8. Нерешённые / ограничения
- Системы кредитов в проекте нет — списание не реализовано (по ТЗ не выдумывать); используется существующий rate-limit 10/мин и журнал ai_usage_logs.
- UstazLab не подтверждён — название оставлено OPEN LESSON AI в config/brand.ts; смена в одном файле.
- Миграция не применена к живой базе; браузерный и боевой AI-прогон не выполнялся.
- QA-08: при 0% — 0 звёзд (педагогически строго, оставлено). QA-09: цикл цвета без возврата в серый тапом — соответствует ТЗ. QA-12: timeout-тест ждёт реальные 20s.
- Focus-trap в модалке удаления не реализован (Escape и клик по фону есть).
- Emoji у ряда слов банка —近似 (например, інжір 🫒), учитель может заменить вручную при создании игры; в самой игре emoji не редактируется.
- Агенты backend/designer/frontend завершились сбоем модели; их вклад выполнен lead — это отражено честно.

## 9. Git
- Ветка: `feature/games` (создана от main 65e2d62).
- Коммиты: f91dda3 (backend), 2c11ea6 (frontend), 4992638 (тесты/доки), f0042b0 (финальные правки + QA-отчёт), + коммит этого отчёта.
- `git status`: чисто, кроме неотслеживаемого `.vscode/` (пользовательские настройки, не трогали).
- `git push` и публикация в Production НЕ выполнялись.
