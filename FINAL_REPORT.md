# UstazLab — ағымдағы күй, 2026-12-04

Кейінгі түзетулер кодта сақталған, жария сайтқа әлі жеткізілмеген. Supabase және Vercel сессиялары аяқталған; иесінің қайта кіруі қажет. Соңғы live REST тексерісі `profiles`, `user_documents`, `support_conversations`, `quiz_sessions`, `ai_usage_logs`, `request_limit_buckets` кестелеріне PGRST205 қайтарды. [Қалпына келтіру SQL-ы](./supabase/bootstrap/RECOVER_EMPTY_SCHEMA.sql) дайын, live жобаға қолданылмаған; ол public схемасының бос болуын талап етеді және бар Auth аккаунттарын сақтайды.

- Ойындар мен Арена мәзірге, іздеуге және кабинетке қосылған. Дайын жинақтар, өз ойынын құру, сөз табу, сәйкестендіру, викторина және бір экрандағы екі командалық Арена бар. Құрастыру нұсқасы аккаунт пен құжат бойынша бөлек осы қойындыда сақталады.
- Сақтау/жою нәтижесі сервер растағаннан кейін көрсетіледі. `updated_at` нұсқасын тексеру басқа қойындының өзгерісін басып жазуға жол бермейді; 409 қатесінде өңделіп тұрған материал қалады, көшірме ретінде сақтау батырмасы бар.
- PostgREST күндерінің `+00:00` пішімі қабылданады. Ұзын атаулар үшін [қосымша миграция](./supabase/migrations/20261204020000_document_titles.sql) қажет және ол bootstrap/recovery транзакцияларына енгізілген. Тарихи миграциялар өзгертілмеген.
- Презентация/тапсырма/тест формаларындағы әдепкі сан мен стиль нақты сұрауға қосылады. Генерацияны тоқтату және қайталанатын сұраудан қорғау қосылған. Формадан пайдаланушыға арналмаған Supabase баптау нұсқаулары алынған.

Соңғы тексеріс: **35 Node/PostgreSQL тесті, 9 Playwright сценарийі, lint және production build өтті**. PostgreSQL тесттері профильді өңдеуді, құжат/қолдау сақтауды, екі пайдаланушының оқшаулануын және ескірген нұсқамен сақтаудан қорғауды тексереді. Браузер тесттері 4 ойын режимін, ұпайды, таймерді, draft қалпына келуін және public/auth маршруттарын тексереді. Бұл live Supabase, нақты AI генерациясы және жария сайттағы авторизацияланған жұмыс толық тексерілді дегенді білдірмейді. Жергілікті ортада AI кілті жоқ.

Ойын бетінің скриншоттары: [desktop](./screenshots/games-ready-1440.png), [mobile](./screenshots/games-ready-390.png). Төмендегі бастапқы есеп — бұрынғы итерацияның жазбасы; ағымдағы күй жоғарыда берілген.

---

# Бірінші итерацияның тарихи есебі

Дата: 2026-12-04. **Полное ТЗ из 39 разделов ещё не выполнено.** Реализованы существенные исправления безопасности/AI, новый основной интерфейс и локальная проверка. Подробный список оставшейся работы — [IMPLEMENTATION_STATUS.md](./IMPLEMENTATION_STATUS.md).

## Исходное состояние и обнаруженные проблемы

Предоставлена распакованная папка Next.js-приложения без `.git`, `node_modules` и `.env.local`. Поэтому историю ветки, незакоммиченные изменения относительно Git и production-состояние установить невозможно. Существовали Auth/roles, документы, ҚМЖ, chat streaming, генераторы, PPTX/DOCX/PDF и realtime quiz. Данные пользователей не удалялись; старые миграции сохранены.

Основные подтверждённые дефекты: пользовательские mutation grants на AI-журнал позволяли менять время записей и обходить лимит; два генератора напрямую парсили JSON; Auth redirect принимал обратные слеши; загрузка доверяла расширению и не ограничивала распаковку DOCX; навигации недоставало управления фокусом и Escape; бренд/палитра и страницы были неоднородны. Детали — [AUDIT.md](./AUDIT.md).

## Что изменилось

- Доверенный серверный AI-учёт, отдельная миграция отзыва клиентских grants/RPC. Атомарные rate limits для quiz и загрузок в отдельной таблице с HMAC-ключами и автоматическим удалением устаревших bucket-записей.
- Единое извлечение JSON, Markdown fences, Zod, count/unique/answer проверки и одна повторная генерация при невалидном результате. Transport/payment/rate-limit ошибки не повторяются. Отмена передаётся Lareper; две попытки делят 120-секундный бюджет. Провайдер и модель сохранены. maxDuration не выдумывался: тариф/лимиты Vercel неизвестны.
- Вопросы по теме без обязательного материала и строгий source-режим с прежними 160 символами/evidence. Topic результат обозначен черновиком, источники не выдумываются. Дополнительно проверяются ID, ключи ответов, число, типы и баллы.
- Загрузка 4 MB, проверка MIME/сигнатуры/ZIP-структуры/реальной распаковки/путей/числа записей; PDF до 100 страниц, очистка parser в finally. Worker sandbox и жёсткие CPU/memory/time ограничения ещё нужны.
- UstazLab в видимом UI, метаданных и экспортах; общий brand config. Добавлены SVG icon, manifest, sitemap, robots, health, 404, error boundary. Подтверждённый сайт задаётся `NEXT_PUBLIC_SITE_URL`; иначе canonical/sitemap не содержат выдуманного домена. Приватные страницы — noindex/no-store. Service worker не добавлялся.
- Новый landing с инструментами, процессом работы, FAQ и явно обозначенным примером материала. Новые light/dark стили, dashboard с реальными документами, избранными инструментами и передачей темы в форму ҚМЖ.
- Sidebar с группами и сворачиванием, mobile focus trap/возврат фокуса/блокировка фона/закрытие по Escape/overlay/ссылке. Общий поиск Ctrl/Cmd+K по инструментам и загруженным документам.
- ҚМЖ: Undo/Redo, изменение/добавление/удаление этапов, фазы, сумма минут и валидация сохранения; отмена и защита повторного запуска. Исправлена потеря фокуса заголовка этапа. Существующие экспорт и печать сохранены.
- Auth: показ пароля, безопасные redirects. Профильные имя и тема читаются с сервера. Старые scoped localStorage-ключи сохранены, данные под новым брендом не сбрасываются.

## Основные новые и изменённые файлы

Git diff недоступен; перечислены логические группы изменений.

| Область | Файлы |
| --- | --- |
| Главная и dashboard | [landing-page.tsx](./src/components/landing-page.tsx), [dashboard-workspace.tsx](./src/components/dashboard-workspace.tsx), [page.tsx](./src/app/page.tsx), [dashboard/page.tsx](./src/app/dashboard/page.tsx) |
| Дизайн и навигация | [globals.css](./src/app/globals.css), [sidebar.tsx](./src/components/sidebar.tsx), [layout-shell.tsx](./src/components/layout-shell.tsx), [header.tsx](./src/components/header.tsx), [search-dialog.tsx](./src/components/search-dialog.tsx), [tool-catalog.ts](./src/lib/tool-catalog.ts) |
| Бренд/SEO/ошибки | [brand.ts](./src/lib/brand.ts), [layout.tsx](./src/app/layout.tsx), [icon.svg](./src/app/icon.svg), [manifest.ts](./src/app/manifest.ts), [robots.ts](./src/app/robots.ts), [sitemap.ts](./src/app/sitemap.ts), [error.tsx](./src/app/error.tsx), [not-found.tsx](./src/app/not-found.tsx), [health](./src/app/api/health/route.ts), [proxy.ts](./src/proxy.ts) |
| AI | [structured-output.ts](./src/lib/ai/structured-output.ts), [lareper.ts](./src/lib/ai/lareper.ts), [lesson-plan-output.ts](./src/lib/ai/lesson-plan-output.ts), [prompts.ts](./src/lib/ai/prompts.ts), [rate-limit.ts](./src/lib/ai/rate-limit.ts), все пять generation routes в [api/ai](./src/app/api/ai/) |
| Формы и данные | [education.ts](./src/lib/education.ts), [question-generator.ts](./src/lib/question-generator.ts), [questions-workspace.tsx](./src/components/questions-workspace.tsx), [lesson-workspace.tsx](./src/components/lesson-workspace.tsx), [app-provider.tsx](./src/components/app-provider.tsx), [auth-form.tsx](./src/components/auth-form.tsx), [safe-redirect.ts](./src/lib/safe-redirect.ts), [callback](./src/app/auth/callback/route.ts) |
| Upload/quiz/API | [material-validation.ts](./src/lib/material-validation.ts), [extract](./src/app/api/material/extract/route.ts), [source-material-input.tsx](./src/components/source-material-input.tsx), [request-limit.ts](./src/lib/request-limit.ts), [join](./src/app/api/quiz-sessions/[code]/join/route.ts), [answer](./src/app/api/quiz-sessions/[code]/answer/route.ts), [auth.ts](./src/lib/supabase/auth.ts), [database.types.ts](./src/lib/supabase/database.types.ts) |
| Совместимый ребрендинг | Видимые строки в [i18n.ts](./src/lib/i18n.ts), экспортных модулях, Settings/Support/прочих компонентах; старые storage keys и имена внутренних enum сохранены |
| Проверки/запуск | [package.json](./package.json), [package-lock.json](./package-lock.json), [playwright.config.ts](./playwright.config.ts), [tests](./tests/), [tasks.json](./.vscode/tasks.json), [.gitignore](./.gitignore), [.env.example](./.env.example), [README.md](./README.md) |

## Новые миграции и безопасное применение

1. [20261204000000_trusted_ai_usage.sql](./supabase/migrations/20261204000000_trusted_ai_usage.sql): только сервер изменяет AI-журнал и вызывает start_ai_usage. RLS сохранён; существующие записи не меняются.
2. [20261204010000_request_limits.sql](./supabase/migrations/20261204010000_request_limits.sql): служебные minute buckets и service-only атомарная функция. Устаревшие записи служебных лимитов удаляются; пользовательские документы/профили не затрагиваются.

Обе миграции выполнены **только в изолированном PGlite тесте**, а не на вашем Supabase.

Порядок rollout:

1. Сделать backup и read-only сверку истории миграций/таблиц/grants в staging и production. Использовать существующие [preflight](./supabase/diagnostics/production_preflight.sql) и [инструкцию](./supabase/diagnostics/PRODUCTION_MIGRATION_GUIDE.md). Не запускать уже применённые старые миграции повторно.
2. В отдельной staging Supabase сначала подтвердить baseline-схему, затем применить новые миграции по timestamp. Проверить SELECT из двух настоящих teacher-аккаунтов; прямые INSERT/UPDATE/DELETE AI-журнала и start_ai_usage для authenticated должны отклоняться.
3. Убедиться, что service-role key находится только на сервере. Проверить AI, счётчик запросов, upload, quiz на двух браузерах, сохранение/экспорт. Для ingress вне Vercel до нагрузки определить доверенный источник IP: текущая настройка намеренно использует общий bucket.
4. Production-схему и приложение обновлять согласованно в maintenance window после отдельного разрешения владельца. Старый код не работает с новыми service-only grants; новый код не работает со старым authenticated-only start_ai_usage. Код и SQL нельзя выкатывать независимо без окна обслуживания.
5. При проблемах оставить maintenance и исправлять вперёд. Не возвращать широкие mutation grants и не отключать RLS ради отката. Автоматический rollback и destructive SQL не выполнялись.

## Результаты проверок

Среда: Windows, Node.js 26.13.1, npm 11.20.0, установленный Next.js 16.4.6. Тестовые scripts используют Node registerHooks (нужен Node.js 22.15+).

| Команда/проверка | Фактический результат |
| --- | --- |
| `npm ci --no-audit --no-fund` | Успешно; затем добавлены dev dependencies Playwright и PGlite, lock обновлён npm |
| `npm run typecheck` | Успешно: next typegen + tsc |
| `npm run lint` | Успешно, финальный прогон без предупреждений |
| `npm test` | 29/29: AI parser/retry/timeout, source/topic validation, redirects, guest cookies, public payload, ZIP protection, SQL security |
| `npm run build` | Успешно; 47/47 статических страниц сгенерированы, routes/API собраны |
| `npm run test:e2e` | 2/2 Playwright-сценария прошли; семь размеров viewport, RU/dark persistence, auth UI, metadata, closed-route protection |
| VS Code Problems | Ошибок в src не найдено |
| Browser | Главная реально открыта на http://127.0.0.1:3000; runtime pageerrors в проверенных сценариях отсутствуют |
| Реальный Supabase/Lareper/email/export workflow | Не проверен: нет локальной конфигурации и тестовых аккаунтов |
| Lighthouse / Web Vitals / нагрузка | Не запускались; баллы и метрики не заявляются |

PGlite проверяет реальную PostgreSQL-семантику grants/RLS/functions в локальной минимальной модели схемы с двумя пользователями. Это сильнее статического поиска SQL-строк, но не подтверждает настройки PostgREST/JWT/Storage/Realtime вашего Supabase. В тестах остаётся безвредное предупреждение Node о выводе ESM-типа для TypeScript.

## Скриншоты

- [Главная KZ, desktop 1440](./screenshots/landing-kk-1440.png)
- [Главная KZ, mobile 390](./screenshots/landing-kk-390.png)
- [Главная RU, dark desktop](./screenshots/landing-ru-dark-1440.png)
- [Регистрация RU, mobile 320](./screenshots/register-ru-320.png)

Скриншоты сняты в dev-режиме, где виден стандартный индикатор Next.js. Пример в landing — иллюстративный, не реальный сохранённый пользовательский документ. Авторизованные dashboard/editor скриншоты без настоящей сессии не создавались.

## Запуск и готовность

Публичная часть доступна сейчас на http://127.0.0.1:3000. Запуск заново:

```powershell
npm ci
Copy-Item .env.example .env.local
# Заполнить свои Supabase/Lareper переменные, не публикуя файл.
npm run dev
```

Для текущих E2E нужен установленный Chrome. `E2E_BASE_URL` позволяет указать другой локальный сервер; эти smoke-сценарии рассчитаны на отсутствие авторизации. Dev server был запущен через npm, поскольку task-tool вернул `No invocation context`; добавлены обычные VS Code tasks для последующих запусков.

**К production пока не готово:** внешние интеграции и live security checks не подтверждены; остаются concurrency/версии документов, полный аудит всех RLS, полная локализация старых форм, полный presentation editor и крупные новые модули. Не реализованы games engine/builder, БЖБ/ТЖБ, библиотека/модерация, календарь, общий lesson project, кредиты/referrals/Pro/Kaspi. Платежи не включались, ответы провайдера не подменялись mock-генерацией.

Ничего не отправлено на GitHub; production deploy и изменения внешней БД не выполнялись. Продолжение — со staging-проверки безопасности и надёжности документов, затем отдельными итерациями крупных модулей, как предусмотрено исходным ТЗ.
