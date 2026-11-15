# OPEN LESSON AI

Қазақстан мұғалімдеріне арналған сабақ материалдарын дайындау платформасы. Lareper API арқылы ҚМЖ, ашық сабақ, тапсырма, презентация, сұрақ және мұғалімге арналған AI чат генерациясы; DOCX/PDF/PPTX экспорт; Supabase арқылы realtime тестілеу бар. API кілттері тек серверде сақталады.

## Іске қосу

```bash
npm install
Copy-Item .env.example .env.local
npm run dev
```

`.env.local` файлын Supabase URL және Publishable Key, сондай-ақ Lareper кілтімен толтырыңыз. OpenAI-compatible режимі үшін `AI_PROVIDER=openai`, `OPENAI_API_KEY`, ресми `OPENAI_BASE_URL=https://api.lareper.store/v1` және `OPENAI_MODEL` қолданыңыз. Бұл жоба `deepseek-v4-flash`-ийг анхдагч болгож тохируулна; Lareper-ийн нийтэд нээлттэй зааварт `deepseek-v4.1-flash`, `deepseek-v4-pro`, `glm-5.3` жишээ болгон дурдагдсан. Сонгосон model ID-г өөрийн түлхүүрээр `/models` шалгана уу.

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
- Рөлдер сервер мен RLS арқылы тексеріледі: `super_admin`, `admin`, `teacher`. Негізгі аккаунт тек расталған email арқылы дерекқор trigger-інде танылады.
- Профиль, жеке Storage-тағы аватар, көрініс параметрлері, хабарландыру қалаулары және аккаунтты қауіпсіз жою.
- Әкімші панелі: нақты дерекқор статистикасы, пайдаланушыларды басқару, AI күйі, қолдау сұраулары және super_admin параметрлері.
- Қолдау орталығы мен хабарландырулар Supabase-та сақталады; жаңа хабарламалар polling арқылы жаңартылады.
- Жұмыс кеңістігі: құжаттар авторизацияланған пайдаланушы бойынша Supabase-та сақталып, жергілікті scoped көшірмемен синхрондалады.
- Жарық/қараңғы режим. Негізгі интерфейс қазақша; орысша толық аударма әлі енгізілмеген.
- QR-код арқылы оқушыны ашық тестке қосу сақталған; осы тапсырмада `/join/[sessionCode]` және тестке жауап беру маршруттары әдейі ашық қалды.

## Supabase және AI орнату

1. Supabase ішінде жоба ашып, Publishable Key пен URL мәндерін `.env.local` ішіне орнатыңыз.
2. Supabase SQL Editor ішінде ретімен `supabase/migrations/20260601000000_realtime_quiz.sql`, `supabase/migrations/20261115000000_ai_workspace.sql`, `supabase/migrations/20261115010000_ai_usage_storage_repair.sql` және соңында `supabase/migrations/20261115020000_platform_workspace.sql` миграцияларын орындаңыз. Миграциялар ағымдағы деректерді жоймайды.
3. Supabase Auth-та Email провайдерін қосып, **Confirm email** параметрін белсенді қалдырыңыз. Redirect URL тізіміне `http://localhost:3000/auth/callback` және production доменіндегі `/auth/callback` мекенжайын қосыңыз.
4. Vercel-де `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` және тек серверде қолданылатын `SUPABASE_SERVICE_ROLE_KEY` айнымалыларын енгізіңіз. Service-role кілтін `NEXT_PUBLIC_` деп ешқашан атамаңыз.
5. Lareper кілтін `AI_PROVIDER` мәніне сай `OPENAI_API_KEY` не `ANTHROPIC_API_KEY` сервер айнымалысына енгізіңіз. Баптаулар бетіндегі «Lareper API-ді тексеру» батырмасы авторизацияланған `/models` endpoint-і арқылы кілт пен модельді тексереді.
6. Сурет генерациясын қосу үшін Lareper-ден OpenAI-compatible Images API және модель қолдауын растаңыз да, `OPENAI_IMAGE_MODEL` мәнін серверге енгізіңіз.

Бірінші пайдаланушы `nurbolatdauren12@gmail.com` адресімен тіркеліп, email-ін растаған соң migration trigger-і оған `super_admin` рөлін береді. Қажет болса, Supabase SQL Editor-де Auth-та расталған аккаунттың UUID-сін қойып, осы қауіпсіз сұрауды орындаңыз:

```sql
update public.profiles as p
set role = 'super_admin'
from auth.users as u
where p.id = u.id
  and u.id = 'PASTE_AUTH_USER_UUID_HERE'::uuid
  and lower(u.email) = 'nurbolatdauren12@gmail.com'
  and u.email_confirmed_at is not null;
```

Сұрау бір жолды жаңартып, email расталмаған немесе басқа аккаунт болса ештеңе өзгертпейді. Есепте `UPDATE 1` күтіледі.

API кілті болмаса серверлік генерация істемейді. Lareper-дің модель тізімі API кілтін талап етеді; UI тек авторизацияланған `/models` тексеруі арқылы модельдің қолжетімділігін көрсетеді. Токен балансын тексерудің API бағыты құжаттамада көрсетілмеген; баланс сатушының «Мой баланс» терезесінде тексеріледі. Құжаттарды серверде сақтау үшін соңғы platform migration орындалуы керек; LocalStorage тек пайдаланушыға тиесілі scoped көшірме ретінде қолданылады. Admin/user deletion пен бірнеше server-side әкімшілік әрекеттері үшін service-role кілті міндетті; ол тек Vercel/server environment ішінде сақталуы тиіс. Жобаға DOCX үлгісі берілмегендіктен, экспорт жалпы төрт бағанды ҚМЖ құрылымын қолданады.

AI сұраныстарының минуттық шектеуі сервердегі SQL RPC арқылы атомды түрде тексеріледі. Сақталған суреттерге API бір сағатқа жарамды қолтаңбаланған URL береді.
