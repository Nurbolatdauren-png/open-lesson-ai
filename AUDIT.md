# UstazLab: аудит и план исправлений

Дата: 2026-12-04. Проверяется локальная копия проекта, без `.git` и `.env.local`. Секреты не читались. Live Supabase, миграции production, тариф Vercel и доступность Lareper не подтверждены.

| Приоритет | Наблюдение | Файлы | Решение / состояние |
| --- | --- | --- | --- |
| P0 | authenticated может INSERT/UPDATE AI-журнал и изменить created_at, обходя лимит | `supabase/migrations/20261115010000_ai_usage_storage_repair.sql`, `src/lib/ai/rate-limit.ts` | Новая миграция, только service_role пишет и вызывает start_ai_usage. Старые миграции сохраняются. Требует применения в тестовой БД. |
| P1 | generate/questions используют прямой JSON.parse, без восстановления структурированного ответа | `src/app/api/ai/generate/route.ts`, `src/app/api/ai/questions/route.ts` | Общий парсер, Zod, проверка качества и одна повторная попытка в общем бюджете времени. |
| P1 | Отмена клиента не передаётся completion-запросам | `src/lib/ai/lareper.ts`, AI routes | Передать request.signal, сохранить тайм-аут; не задавать неподтверждённый maxDuration. |
| P1 | Загрузка доверяет расширению; DOCX не ограничивает распаковку; 12 MB превышает обычный лимит запроса Vercel Functions | `src/app/api/material/extract/route.ts` | Проверка MIME/сигнатуры/ZIP-каталога, лимит 4 MB, лимиты PDF и распаковки. Изоляция парсинга в worker остаётся отдельной задачей. |
| P1 | Старый бренд, декоративные AI-изображения, зелёная палитра, неоднородные поверхности | `src/app/page.tsx`, `src/app/globals.css`, shell/auth/export | Единый бренд, синяя палитра, новый landing и dashboard. |
| P1 | Mobile sidebar без Escape, focus trap, возврата фокуса и блокировки фона | `src/components/layout-shell.tsx`, `src/components/sidebar.tsx` | Доступный drawer и сворачиваемая desktop-навигация. |
| P1 | Нет Ctrl+K, поиск доступен только на широком экране | `src/components/header.tsx` | Общий диалог поиска инструментов и личных материалов. |
| P1 | Нет sitemap/robots/manifest; proxy защищает все неявно публичные SEO-ресурсы | `src/proxy.ts`, `src/app/layout.tsx` | Явные публичные ресурсы; canonical только при заданном URL. |
| P1 | Локальные операции считаются успешными до серверного сохранения; отсутствуют ревизии и защита от конфликтов | `src/components/app-provider.tsx`, documents API | Требуется отдельная миграция версий и переработка синхронизации. Не заявлять текущий кеш полноценной синхронизацией. |
| P1 | questions поддерживает только source-grounded сценарий | questions API, education schemas, workspace | Отдельный topic-режим должен сохранять строгую проверку evidence для source-режима. |
| P1 | Нет общего test/typecheck script | `package.json`, `tests/` | Добавить scripts с next typegen и существующими Node-тестами. |
| P2 | Нет самостоятельного games engine, БЖБ/ТЖБ, библиотеки, календаря, кредитов, referrals и подписок | инвентарь `src/app`, migrations | Отдельные безопасные итерации; не подменять эти модули декоративными ссылками и mock-балансом. |

Уже реализовано и сохраняется: Supabase Auth, проверка ролей в API, RLS личных документов, server-side оценивание quiz, гостевые токены, streaming чата, проверка трёх фаз и суммы минут ҚМЖ, DOCX/PDF/PPTX export, локализация части интерфейса. Отдельные миграции уже защищают роль профиля; автоматического super_admin по email нет.

## Проверки до изменений

- `npm ci --no-audit --no-fund`: 463 пакета установлены, npm сообщил deprecation ESLint 9.
- `npm run lint`: успешно.
- `npx tsc --noEmit`: отсутствует RouteContext до `next typegen`; это генерируемый helper Next.js, не ошибка API-контрактов.
- Git branch/status/log: недоступны, папка не Git-репозиторий.
- `.env.local`: отсутствует. Сетевые интеграции и тесты двух аккаунтов не выполнялись.

Результаты после изменений и оставшиеся задачи фиксируются в `IMPLEMENTATION_STATUS.md` и `FINAL_REPORT.md`.

## Уточнения после реализации

- Дополнительно найден и закрыт P0 open redirect: проверка только startsWith('/') принимала `/\\external-host`. Исправлены `src/components/auth-form.tsx` и `src/app/auth/callback/route.ts`, общий валидатор — `src/lib/safe-redirect.ts`.
- Source/topic режимы вопросов реализованы; source-проверка не удалена. Ключ локальных matching-пар исправлен.
- Обе новые security-миграции действительно выполнены в PGlite PostgreSQL. Два пользователя видят только собственные записи; mutation grants и RPC для authenticated отклоняются. Тесты не заменяют проверку всей live-схемы Supabase.
- Публичные quiz join/poll/answer и material extract используют общие лимиты в БД; схема лимитов создана только в локальной тестовой среде.
- Playwright нашёл overflow шапки 320 px. После исправления все семь целевых ширин прошли. RU/dark сохраняются после reload, регистрация и показ пароля работают. Закрытый Dashboard перенаправляет к login при отсутствующей конфигурации.
- Итог: 29 Node/SQL-тестов и 2 E2E-сценария прошли; typecheck, lint и production build успешны. Не измерены Lighthouse/Web Vitals; не проверены реальные внешние сервисы и защищённые сценарии с сессией.
