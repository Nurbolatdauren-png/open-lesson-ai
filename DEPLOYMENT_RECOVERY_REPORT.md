# UstazLab — отчёт о восстановлении Production

Дата проверки: 2026-12-05, Asia/Almaty. **Восстановление не завершено.** Доступ к Supabase и Vercel требует входа владельца. Причина failed deployment по Build Logs не установлена; статус Ready не подтверждён.

## GitHub и локальный проект

- `git fetch origin` успешен. HEAD и origin/main совпадают: `a6bd48c11eb555216c314622f3968ef9893095d0`, расхождение 0/0.
- Локальная ветка: `ustazlab-final`, на 3 коммита впереди origin/ustazlab-final. Remote fetch/push: https://github.com/Nurbolatdauren-png/open-lesson-ai.git.
- Последние коммиты: a6bd48c (email), ad029e5 (автор), 3285b20 (merge PR #1). Удалённый ref PR #1: 3dbeed754b92120fac7a379548f1f1c2e432088e.
- Git author: Nurbolatdauren-png <nurbolatdauren@icloud.com>.
- До начала проверки уже изменён [supabase/bootstrap/README.md](supabase/bootstrap/README.md), уже существовал неотслеживаемый файл этого отчёта. README сохранён без изменений, отчёт обновлён.
- Используется [package-lock.json](package-lock.json); pnpm lock-файл, packageManager, engines, vercel.json и локальная привязка .vercel отсутствуют.
- Node.js локально 26.13.1, pnpm 12.21.0, Next.js 16.4.6. Глобальных Vercel/Supabase CLI в PATH нет; через npx доступны Vercel 68.6.0 и Supabase 3.5.0.
- [package.json](package.json) задаёт `next build --webpack`. [next.config.ts](next.config.ts) содержит правило Turbopack с @tailwindcss/turbopack; проверенная webpack-сборка проходит. Это правило не объявлено причиной ошибки Vercel без логов и не изменялось. Прочитана соответствующая локальная документация Next.js.

## Подтверждённые проблемы и пределы диагностики

| Наблюдение | Подтверждённая причина / неизвестное |
| --- | --- |
| pnpm frozen install не выполняется | ERR_PNPM_NO_LOCKFILE: отсутствует pnpm-lock.yaml. Успешно выполнена воспроизводимая установка npm ci по существующему lock-файлу. Это не доказанная причина Error в Vercel. |
| Локальный Supabase не соответствует целевому | Локальный URL указывает на hdugjphtsfuoavhrudza.supabase.co, а целевой ref — mafpaomszezryinibhdc. URL и ключи не менялись и не смешивались. |
| Целевой API недоступен | mafpaomszezryinibhdc.supabase.co возвращает ENOTFOUND. Причина отсутствия DNS без доступа к Dashboard не установлена. |
| Нет доступа к Supabase management | Dashboard показывает Sign in, CLI возвращает AccessTokenRequiredError. |
| Нет доступа к Vercel Build Logs | Dashboard сообщает The request is missing an authentication token; CLI whoami — Logged out. Попытка списка Production deployments запустила login flow, отменённый без входа. |
| Production public game перенаправляет на login | Проверено HTTP-запросом /games/play?id=nature&mode=quiz. Локальная сборка пропускает этот маршрут публично. Конкретный обслуживающий deployment/commit не установлен. |
| Production /api/health возвращает 401 | Проверено отдельно. Локально тот же маршрут возвращает 200. |
| Production landing не проходит мобильный E2E | Проверка documentElement.scrollWidth <= innerWidth возвращает false. В локальной сборке тест проходит. |

## Supabase: до и после

Целевой проект: https://supabase.com/dashboard/project/mafpaomszezryinibhdc.

До проверки: владелец сообщил Suspended/Paused. Независимо подтверждены только экран входа и недоступный DNS API. После проверки: Restore Project не выполнен, фактический статус проекта неизвестен. База данных, Auth, Storage и REST API целевого проекта не подтверждены как работающие.

Таблицы, RPC, RLS policies, triggers и история применённых миграций в production не прочитаны из-за отсутствия доступа. Резервная копия не создана. Production SQL не выполнялся, миграции не применялись, пользовательские данные не изменялись. Новый проект не создавался; reset, отключение RLS и ротация секретов не выполнялись.

В репозитории 13 миграций. Три новых миграции прочитаны:

| Миграция | Содержание и условия |
| --- | --- |
| [20261204000000_trusted_ai_usage.sql](supabase/migrations/20261204000000_trusted_ai_usage.sql) | Отзывает клиентские изменения ai_usage_logs, ограничивает start_ai_usage ролью service_role, вводит 10 стартов/минуту. Требует существующей таблицы и согласованного серверного кода. |
| [20261204010000_request_limits.sql](supabase/migrations/20261204010000_request_limits.sql) | Создаёт RLS-таблицу счётчиков и service-role RPC; удаляет только устаревшие счётчики лимитов. Требует сверки текущей схемы. |
| [20261204020000_document_titles.sql](supabase/migrations/20261204020000_document_titles.sql) | Проверяет ожидаемый constraint, расширяет заголовки до 500 символов и валидирует ограничение в транзакции. Содержимое документов не удаляет. |

Для всех трёх статус применения в production неизвестен. Локальные PostgreSQL/PGlite-тесты проверяют изоляцию пользователей, bootstrap/recovery и AI usage, но не заменяют аудит целевой базы. Скрипты первичной установки не запускались в production.

## Vercel и переменные окружения

Команда/проект: dauka1/open-lesson-ai. Проверяемый URL из существующего отчёта: https://openlessonai.vercel.app/. Главная отвечает 200; связь этого домена с текущим deployment не подтверждена через Vercel.

Production/Preview env, Node.js/pnpm version, Install Command, Build Command, Root Directory, Next.js Framework Preset, Production Branch и GitHub Integration остаются непроверенными в Vercel. Последние Error deployments, их ID, commit и реальные Build Logs недоступны. Причина Error не установлена. Redeploy не выполнялся, Ready не подтверждён.

Код использует NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY с fallback на NEXT_PUBLIC_SUPABASE_ANON_KEY, а также серверный SUPABASE_SERVICE_ROLE_KEY для учёта AI, лимитов и quiz API. Эти переменные присутствуют локально, но относятся к другому Supabase; Production значения неизвестны.

AI использует AI_PROVIDER, OPENAI_API_KEY, OPENAI_BASE_URL, OPENAI_MODEL либо Anthropic-переменные. Для Lareper OpenAI-compatible endpoint — https://lareper.store/v1. Для изображений дополнительно необходим OPENAI_IMAGE_MODEL. В локальном env-файле AI-настроек нет; OPENAI_API_KEY присутствует в окружении процесса, но его пригодность для Lareper не установлена. Запросы с этим ключом провайдеру не отправлялись. Секретные значения не выводились.

## Результаты проверок текущей сессии

| Проверка | Результат |
| --- | --- |
| pnpm install --frozen-lockfile | FAIL: ERR_PNPM_NO_LOCKFILE |
| npm ci --no-audit --no-fund | PASS: 467 пакетов |
| npm run typecheck | PASS |
| npm run lint | PASS |
| npm test | PASS: 33/33 |
| npm run build | PASS: webpack, TypeScript и 48/48 страниц, build traces завершены |
| npm run test:e2e, локальная production-сборка на 127.0.0.1:3100 | PASS: 8/8 за 11.9 секунды |
| npm run test:e2e -- --timeout=10000 --output=test-results/production, E2E_BASE_URL=https://openlessonai.vercel.app | FAIL: 0/8 |
| Диагностика редактора | Ошибок нет |
| git diff --check | PASS |

Предупреждения npm о deprecated eslint 9 и postinstall core-js, а также Node MODULE_TYPELESS_PACKAGE_JSON не заблокировали сборку/тесты. Локальный сервер после проверки остановлен.

На Production четыре режима игры, конструктор и arena не находят ожидаемые игровые элементы (таймаут 10 секунд), landing имеет горизонтальное переполнение, metadata/health проверка получает 401 вместо 200. Ошибки и снимки сохранены в игнорируемом [test-results/production/](test-results/production/). Увеличение таймаута не исправляет подтверждённый redirect игры на login.

Локально проверены quiz/words/matching/arena, очки и перезапуск, таймаут, валидация конструктора, preview после reload, запрет сохранения гостю, KZ/RU и сохранение темы, ширины 320–1920, переход к регистрации и отображение формы, metadata/health, защита приватных маршрутов и API.

Реальные вход, регистрация, восстановление пароля, AI-чат, генерация ҚМЖ/открытых уроков/презентаций/заданий/вопросов/изображений, сохранение документов, workspace/projects, профили, админ-панель, уведомления, кредитная система и live quiz с целевой БД НЕ подтверждены. Гостевые redirect/401 не доказывают работу функций после входа. Успешный локальный тест AI использует mock и не подтверждает доступность провайдера.

## Изменения и что действительно выполнено

Выполнены установка зависимостей, диагностика, полный доступный набор локальных проверок и проверка опубликованного сайта. Обновлён только этот отчёт. Код, дизайн и существующее изменение bootstrap README сохранены. Сгенерированное тестом изменение отслеживаемого скриншота отменено; созданный CLI временный файл удалён.

По локальным проверкам ошибки кода не воспроизводятся, причина Production Error по логам ещё неизвестна. Поэтому лишний commit/push не создавался, история Git не изменялась. Из env-файлов отслеживается только .env.example; .env.local игнорируется. Секреты не включены в отчёт или Git.

## Необходимое действие владельца и порядок продолжения

1. Войти в [Supabase Dashboard](https://supabase.com/dashboard/project/mafpaomszezryinibhdc) и [Vercel](https://vercel.com/dauka1/open-lesson-ai), предоставить авторизованные вкладки, либо выполнить локально `npx supabase login` и `npx vercel login`. Пароли/токены в чат не отправлять. Именно отсутствие входа блокирует продолжение; дополнительное разрешение на уже порученное восстановление не требуется.
2. В Supabase проверить ref mafpaomszezryinibhdc и фактический статус. При наличии кнопки Restore Project нажать её и дождаться активности сервисов. Если восстановление недоступно, сохранить точное сообщение Dashboard для выбора следующего шага; не создавать заменяющий проект.
3. До изменения production получить доступную резервную копию, прочитать каталоги таблиц/RPC/RLS/triggers и supabase_migrations.schema_migrations. Сопоставить с локальными миграциями и применить только отсутствующие совместимые изменения.
4. В Vercel открыть последние Error deployments → Build Logs, сверить конфигурацию и переменные отдельно в Production/Preview. Для текущего репозитория проверены npm ci и npm run build; необходимость смены Vercel-настроек установить по фактическим значениям и логам.
5. Исправить установленную по логам причину. Если потребуется код — commit правильным автором, безопасная синхронизация и push в main без force; иначе Redeploy существующего commit. Дождаться Ready, проверить фактический Production URL, повторить E2E и авторизованные пользовательские сценарии.

**Главная цель пока не достигнута:** активность целевой базы, Ready нового deployment и полная работа UstazLab не подтверждены.
