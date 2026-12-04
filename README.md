# UstazLab

2026-12-04: первая итерация переработки. Подробности, ограничения и безопасный порядок применения новых миграций — в [FINAL_REPORT.md](./FINAL_REPORT.md). Полное ТЗ ещё не завершено; состояние этапов — в [IMPLEMENTATION_STATUS.md](./IMPLEMENTATION_STATUS.md).

Новые команды проверки (Node.js 22.15+):

```bash
npm ci
npm run typecheck
npm run lint
npm test
npm run build
# В другом терминале: npm run dev
npm run test:e2e
```

E2E по умолчанию использует установленный Chrome. Для другого окружения настройте `channel` в [playwright.config.ts](./playwright.config.ts). Локальные PostgreSQL-тесты выполняются в PGlite без внешней БД. Они не заменяют проверку live Supabase. Для canonical/sitemap задайте подтверждённый `NEXT_PUBLIC_SITE_URL`; при пустом значении домен не выдумывается. Старые scoped localStorage-ключи сохранены для совместимости.

Для новой версии необходимо проверить и применить **обе** дополнительные миграции: [trusted_ai_usage](./supabase/migrations/20261204000000_trusted_ai_usage.sql) и [request_limits](./supabase/migrations/20261204010000_request_limits.sql). Серверный service-role key теперь обязателен для AI-учёта и лимитов загрузки/quiz. Не выкладывайте новую версию без согласованного обновления схемы. Лимит загрузки материала — 4 MB.

Қазақстан мұғалімдеріне арналған сабақ материалдарын дайындау платформасы. Lareper API арқылы ҚМЖ, ашық сабақ, тапсырма, презентация, сұрақ және мұғалімге арналған AI чат генерациясы; DOCX/PDF/PPTX экспорт; Supabase арқылы realtime тестілеу бар. API кілттері тек серверде сақталады.

## Іске қосу

```bash
npm install
Copy-Item .env.example .env.local
npm run dev
```

`.env.local` файлын Supabase URL, Publishable Key, серверге ғана арналған Service Role Key және Lareper кілтімен толтырыңыз. OpenAI-compatible режимі үшін `AI_PROVIDER=openai`, `OPENAI_API_KEY`, `OPENAI_BASE_URL=https://lareper.store/v1` және `OPENAI_MODEL=deepseek-v4.1-flash` қолданыңыз. Settings бетіндегі Lareper тексеруі аутентификацияланған `/models` тізімінен модельдің қолжетімділігін растайды. API кілтін тек сервер environment variable ретінде сақтаңыз.

Anthropic-compatible режимі үшін `AI_PROVIDER=anthropic`, `ANTHROPIC_API_KEY`, `ANTHROPIC_BASE_URL=https://api.lareper.store` және сатушы растаған `ANTHROPIC_MODEL` қажет. Lareper нұсқаулығында Anthropic-compatible Messages API мысалы ретінде `deepseek-v4.1-flash` берілген; нақты кілтке қолжетімділігін тексеріңіз. API кілттерін ешқашан `NEXT_PUBLIC_` префиксімен бермеңіз.

`.env.local` өзгергеннен кейін dev серверін қайта іске қосыңыз. Өндірістік жинақты тексеру және іске қосу:

```bash
npm run build
npm start
```

## Мүмкіндіктер

- ҚМЖ мен ашық сабақ жоспарларын құрастыру, төрт бағанды кестеде өңдеу және минуттарды тексеру.
- Lareper OpenAI-compatible немесе Anthropic-compatible серверлік API арқылы сабақ жоспары, ашық сабақ, тапсырма, тест, сұрақ, презентация контенті және чат.
- AI чат тарихы Supabase-та мұғалім аккаунтына байланыстырылып сақталады.
- Сурет API бағыты мен жеке Supabase Storage сақтауы бар. Сатушы қолдайтыны расталған `OPENAI_IMAGE_MODEL` серверге енгізілгенше сурет генерациясы өшірулі.
- DOCX/PDF экспорт және басып шығару; презентацияны PPTX файл ретінде жүктеу.
- DOCX/PDF оқу материалын мәтінге шығару, AI сұрақтарына дереккөз дәлелін тексеру.
- Supabase Auth: email/құпиясөз, email растау, сессияны cookie арқылы сақтау, құпиясөзді қалпына келтіру және аккаунттан шығу.
- Рөлдер сервер мен RLS арқылы тексеріледі: `super_admin`, `admin`, `teacher`. Тіркелу мен профильді қалпына келтіру тек `teacher` рөлін береді; `super_admin` email сәйкестігі арқылы автоматты тағайындалмайды.
- Профиль, жеке Storage-тағы аватар, көрініс параметрлері, хабарландыру қалаулары және аккаунтты қауіпсіз жою.
- Әкімші панелі: нақты дерекқор статистикасы, пайдаланушыларды басқару, AI күйі, қолдау сұраулары және super_admin параметрлері.
- Қолдау орталығы мен хабарландырулар Supabase-та сақталады; жаңа хабарламалар polling арқылы жаңартылады.
- Жұмыс кеңістігі: құжаттар авторизацияланған пайдаланушы бойынша Supabase-та сақталып, жергілікті scoped көшірмемен синхрондалады.
- Жарық/қараңғы режим. Негізгі интерфейс қазақша; орысша толық аударма әлі енгізілмеген.
- QR-код арқылы оқушыны ашық тестке қосу сақталған; осы тапсырмада `/join/[sessionCode]` және тестке жауап беру маршруттары әдейі ашық қалды.

## Supabase және AI орнату

1. Supabase ішінде жоба ашып, Publishable Key пен URL мәндерін `.env.local` ішіне орнатыңыз.
2. Production-та миграция тарихы мен бар кестелердің бағандарын алдымен read-only тексеріңіз. Қолданыстағы AI кестелерінің схемасы және миграция тарихы расталмайынша файлдарды іске қоспаңыз. Тарихта орындалған миграцияларды қайта іске қоспай, тек расталған жетіспейтін нұсқаларды timestamp ретімен орындаңыз: `supabase/migrations/20260601000000_realtime_quiz.sql`, `supabase/migrations/20261115000000_ai_workspace.sql`, `supabase/migrations/20261115010000_ai_usage_storage_repair.sql`, `supabase/migrations/20261115020000_platform_workspace.sql`, `supabase/migrations/20261115030000_profiles_repair.sql`, `supabase/migrations/20261115040000_ensure_own_profile_rpc.sql`, `supabase/migrations/20261115050000_owner_admin_assignment.sql`, `supabase/migrations/20261115060000_notification_preferences.sql`, `supabase/migrations/20261115070000_production_runtime_repair.sql`, `supabase/migrations/20261116000000_profiles_mutation_guard.sql`. Бұл жобада 0000 және 0100 бұрын қолданылды деп хабарланған, бірақ live migration history бөлек расталуы керек; 202606 күйі белгісіз. 0600 хабарландыру қалауларын орнатады, 0700 runtime repair, ал 0800 профильдің `id`/`role` қорғанысын және бағандық UPDATE құқықтарын бекітеді.
3. Supabase Auth-та Email провайдерін қосып, **Confirm email** параметрін белсенді қалдырыңыз. Redirect URL тізіміне `http://localhost:3000/auth/callback` және production доменіндегі `/auth/callback` мекенжайын қосыңыз.
4. Vercel-де `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` және тек серверде қолданылатын `SUPABASE_SERVICE_ROLE_KEY` айнымалыларын енгізіңіз. Service-role кілтін `NEXT_PUBLIC_` деп ешқашан атамаңыз.
5. Lareper кілтін `AI_PROVIDER` мәніне сай `OPENAI_API_KEY` не `ANTHROPIC_API_KEY` сервер айнымалысына енгізіңіз. Баптаулар бетіндегі «Lareper API-ді тексеру» батырмасы авторизацияланған `/models` endpoint-і арқылы кілт пен модельді тексереді.
6. Сурет генерациясын қосу үшін Lareper-ден OpenAI-compatible Images API және модель қолдауын растаңыз да, `OPENAI_IMAGE_MODEL` мәнін серверге енгізіңіз.

`super_admin` рөлі тек Supabase дерекқор иесі орындаған бөлек тағайындау функциясы арқылы беріледі. Барлық қажетті миграциялар қолданылғаннан кейін және басқа `super_admin` жоқ екені тексерілгенде, SQL Editor-ге Auth-тағы расталған аккаунттың нақты UUID-сін қойып орындаңыз:

```sql
select public.assign_initial_super_admin('PASTE_AUTH_USER_UUID_HERE'::uuid);
```

Функция `authenticated`, `anon`, `service_role` және `PUBLIC` рөлдеріне EXECUTE бермейді; UUID `auth.users` ішінде болуы, email расталуы және профилі бар болуы керек. Бұл SQL-ді Production-да тек дерекқор иесі қолмен орындауы тиіс; қолданба триггері немесе кәдімгі RPC аккаунтқа әкімші рөлін бермейді.

API кілті болмаса серверлік генерация істемейді. Lareper-дің модель тізімі API кілтін талап етеді; UI тек авторизацияланған `/models` тексеруі арқылы модельдің қолжетімділігін көрсетеді. Токен балансын тексерудің API бағыты құжаттамада көрсетілмеген; баланс сатушының «Мой баланс» терезесінде тексеріледі. Құжаттарды серверде сақтау үшін соңғы platform migration орындалуы керек; LocalStorage тек пайдаланушыға тиесілі scoped көшірме ретінде қолданылады. Admin/user deletion пен бірнеше server-side әкімшілік әрекеттері үшін service-role кілті міндетті; ол тек Vercel/server environment ішінде сақталуы тиіс. Жобаға DOCX үлгісі берілмегендіктен, экспорт жалпы төрт бағанды ҚМЖ құрылымын қолданады.

AI сұраныстарының минуттық шектеуі сервердегі SQL RPC арқылы атомды түрде тексеріледі. Сақталған суреттерге API бір сағатқа жарамды қолтаңбаланған URL береді.
