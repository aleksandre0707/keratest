# კერა — ონლაინ მაღაზია (kera.ge)

საოჯახო ტექნიკის ონლაინ მაღაზია. პროექტის სრული კონტექსტი, წესები და ეტაპები — [CLAUDE.md](CLAUDE.md).

**სტეკი:** Next.js (App Router) + TypeScript + Tailwind CSS · Supabase (Postgres, Auth, RLS, Storage, Edge Functions) · Vitest + Playwright · GitHub Actions.

> ახლა მიმდინარეობს **ეტაპი 1 (საფუძველი)**: root-ში არის Next.js ჩონჩხი ერთი საწყისი გვერდით. მაღაზიის ფუნქციები ჯერ მხოლოდ ძველ კოდშია — [legacy/](legacy/) — და ეტაპ 2–3-ში გადმოვა.

## გაშვება ლოკალურად

საჭიროა [Node.js](https://nodejs.org) (ვერსია — `.nvmrc`).

```
npm install
copy .env.example .env.local
npm run dev
```

გახსენი `http://localhost:3000`.

### ლოკალური ბაზა (Supabase)

საჭიროა [Docker Desktop](https://www.docker.com/products/docker-desktop/).

```
npx supabase start
npx supabase db reset
```

- `supabase start` აჩვენებს **API URL**-ს და **anon key**-ს — ჩაწერე `.env.local`-ში.
- `supabase db reset` თავიდან ქმნის ბაზას: უშვებს ყველა მიგრაციას (`supabase/migrations`) და შემდეგ `supabase/seed.sql`-ს (63 პროდუქტი).
- TypeScript ტიპების განახლება სქემის ცვლილების შემდეგ: `npm run db:types`.
- ბაზის ტესტები (RLS, ფასების სერვერზე დათვლა): `npx supabase test db` — ტესტები დევს `supabase/tests`-ში.
- ლოკალური პორტები 4432x-ია (API `44321`, ბაზა `44322`, Studio `44323`), არა Supabase-ის ნაგულისხმევი 5432x: Windows-ზე Hyper-V ხშირად არეზერვებს 5432x დიაპაზონს და კონტეინერი ვერ ეშვება.

### ადმინ-პანელი

პანელი `/admin`-ზეა. ადმინის უფლება საიტიდან არ ენიჭება — მხოლოდ ბაზაში, ხელით.

- **ლოკალურად:** დარეგისტრირდი საიტზე (`/register`), შემდეგ `npm run db:make-admin -- you@example.com`. სკრიპტი მხოლოდ ლოკალურ ბაზაზე მუშაობს.
- **ნამდვილ ბაზაზე (ერთხელ, მფლობელის ანგარიშისთვის):** დარეგისტრირდი საიტზე, შემდეგ Supabase-ის პანელში → SQL Editor:

  ```sql
  update public.profiles set is_admin = true
  where id = (select id from auth.users where email = 'შენი@ელფოსტა');
  ```

  გასვლა და თავიდან შესვლა საჭირო არ არის. ადმინის ანგარიშს ძლიერი, უნიკალური პაროლი უნდა ჰქონდეს.

**ორფაქტორიანი შესვლა (2FA).** ადმინ-პანელი იხსნება მხოლოდ პაროლით და ტელეფონის ავთენტიფიკატორის აპის (Google Authenticator, Microsoft Authenticator და მსგავსი) კოდით ერთად. პირველ შესვლაზე `/admin` თვითონ გთავაზობთ აპის დაყენებას (QR კოდი); შემდეგ ყოველ ახალ შესვლაზე კოდს ითხოვს. ამას ბაზაც ამოწმებს: მხოლოდ პაროლით შესული ადმინი API-ითაც ვერაფერს ხედავს და ვერ ცვლის.

- ნამდვილ პროექტზე: Supabase → Authentication → Multi-Factor → **TOTP** ჩართული უნდა იყოს (ლოკალურად `supabase/config.jsonc`-შია ჩართული).
- ტელეფონი დაიკარგა ან აპი წაიშალა: სარეზერვო კოდები არ არის. Supabase → SQL Editor-ში წაშალეთ ძველი აპის ჩანაწერი და `/admin` თავიდან შემოგთავაზებთ დაყენებას:

  ```sql
  delete from auth.mfa_factors
  where user_id = (select id from auth.users where email = 'თქვენი@ელფოსტა');
  ```

  ამიტომ Supabase-ის ანგარიშიც ძლიერი პაროლით და 2FA-თი უნდა იყოს დაცული — ვისაც იქ წვდომა აქვს, მას მაღაზიაზეც აქვს.

სტუმარი `/admin`-ზე შესვლის გვერდზე გადადის, ჩვეულებრივი მყიდველი 404-ს ხედავს. მონაცემებს ამის მიუხედავად ბაზაც იცავს (RLS).

## ბრძანებები

| ბრძანება                             | რას აკეთებს                                                                              |
| ------------------------------------ | ---------------------------------------------------------------------------------------- |
| `npm run dev`                        | დეველოპმენტის სერვერი                                                                    |
| `npm run build`                      | production ბილდი                                                                         |
| `npm run lint`                       | ESLint                                                                                   |
| `npm run typecheck`                  | TypeScript-ის შემოწმება                                                                  |
| `npm run test`                       | unit ტესტები (Vitest)                                                                    |
| `npm run test:e2e`                   | e2e ტესტები (Playwright; დესკტოპი + 390px მობილური); საჭიროა გაშვებული ლოკალური Supabase |
| `npm run format`                     | Prettier                                                                                 |
| `npm run db:types`                   | `src/lib/supabase/database.types.ts` ლოკალური ბაზიდან                                    |
| `npm run db:make-admin -- <ელფოსტა>` | ლოკალურ ანგარიშს ადმინის უფლებას აძლევს                                                  |

Playwright-ის პირველი გაშვების წინ: `npx playwright install chromium`.

## სამუშაო წესები

- ყოველი ფუნქცია — ცალკე ბრენჩი; `main`-ზე პირდაპირ არ ვწერთ.
- ბაზის ცვლილება — მხოლოდ ახალი მიგრაციით: `npx supabase migration new <სახელი>`. არსებულ მიგრაციას არ ვცვლით.
- merge-მდე: `lint`, `typecheck`, `test` გადის; მობილური ვერსია (390px) მოწმდება.
- `service_role` გასაღები და სხვა საიდუმლოები არასდროს — ფრონტენდში ან რეპოზიტორიაში. `.env.local` git-ში არ ხვდება.

## სტრუქტურა

```
src/app/                 გვერდები (App Router)
src/lib/                 საერთო კოდი (მაღაზიის მონაცემები, Supabase კლიენტები)
e2e/                     Playwright ტესტები
supabase/migrations/     ბაზის სქემა, RLS, ფუნქციები
supabase/seed.sql        საწყისი პროდუქტები
.github/workflows/       CI
legacy/                  ძველი v2 კოდი (vanilla JS + Vite) — ფუნქციების სპეციფიკაცია
```

## ძველი ვერსია (legacy)

`legacy/`-ში დევს მომუშავე v2 მაღაზია; მისი ინსტრუქცია — [legacy/README.md](legacy/README.md). გაშვება:

```
cd legacy
npm install
npm run dev
```

`legacy/supabase/schema.sql` ძველი, ხელით გასაშვები სქემაა. ახალი ბაზისთვის გამოიყენება მხოლოდ `supabase/migrations`.

## Telegram შეტყობინებები

ახალ შეკვეთასა და მოთხოვნაზე შეტყობინება მოდის Telegram-ში.

1. Telegram-ში @BotFather-თან შექმენით ბოტი და დაიმახსოვრეთ მისი ტოკენი.
2. ტოკენი ერთხელ ჩაწერეთ ბაზაში (Supabase → SQL Editor). ის არსად ჩანს — არც საიტზე, არც ადმინ-პანელში, და რეპოზიტორიაში არ ინახება:

   ```sql
   insert into public.app_secrets (key, value) values ('telegram_bot_token', '<ბოტის ტოკენი>')
   on conflict (key) do update set value = excluded.value;
   ```

3. ბოტს მისწერეთ `/start` იმ ანგარიშიდან, სადაც შეტყობინებები უნდა მოვიდეს (ჯგუფისთვის — დაამატეთ ბოტი ჯგუფში).
4. ადმინ-პანელში, „პარამეტრები“-ში, ჩაწერეთ Chat ID, შეინახეთ და დააჭირეთ „სატესტო შეტყობინება“.

## ფასების ავტომატური განახლება

პროდუქტს შეიძლება ჰქონდეს წყაროს ბმული — მისი გვერდი ee.ge-ზე ან megatechnica.ge-ზე (პროდუქტის რედაქტორი → „წყაროს ბმული“). დღეში ოთხჯერ GitHub-ის განრიგი (`.github/workflows/price-sync.yml`) უშვებს `scripts/price-sync.mjs`-ს: ის კითხულობს წყაროს გვერდებს (საიტების მიერ მოთხოვნილი პაუზებით) და წაკითხულს გადასცემს ბაზის ფუნქციას `price_sync_apply`, რომელიც თვითონ წყვეტს, რა შეიცვალოს:

- ჩვეულებრივი ცვლილება მაშინვე გამოიყენება (ფასი, ძველი ფასი, მარაგი);
- 40%-ზე დიდი ცვლილება ჩერდება და გამოიყენება მხოლოდ მაშინ, თუ შემდეგი შემოწმებაც იმავე ფასს აჩვენებს;
- ვერწაკითხული გვერდი არაფერს ცვლის; წყაროდან გამქრალი პროდუქტი გადადის „ამოიწურა“-ზე.

პრობლემაზე (გვერდი სამჯერ ზედიზედ ვერ წაიკითხა, გვერდების მესამედი ვერ წაიკითხა, დიდი ცვლილება შეჩერდა) მოდის Telegram-ის შეტყობინება — იგივე ბოტით, რაც ახალ შეკვეთაზე. მდგომარეობა ჩანს ადმინში, ჩანართში „ფასების განახლება“.

ჩართვა ნამდვილ პროექტზე:

1. შექმენით შემთხვევითი გასაღები (მინ. 24 სიმბოლო) და ჩაწერეთ ბაზაში SQL-ით:
   `insert into public.app_secrets (key, value) values ('price_sync', '<გასაღები>') on conflict (key) do update set value = excluded.value;`
2. GitHub-ის რეპოზიტორიაში (Settings → Secrets and variables → Actions) დაამატეთ სამი საიდუმლო: `PRICE_SYNC_KEY` (იგივე გასაღები), `PRICE_SYNC_SUPABASE_URL` (პროექტის მისამართი) და `PRICE_SYNC_SUPABASE_ANON_KEY` (საჯარო გასაღები).
3. Actions → „Price sync“ → „Run workflow“ — პირველი გაშვება ხელით; შემდეგ განრიგი თვითონ მუშაობს.

**ee.ge ღრუბლის სერვერებს ბლოკავს** (GitHub-ს და Supabase-ს HTTP 403-ით პასუხობს), ამიტომ GitHub-ის განრიგი კითხულობს მხოლოდ megatechnica.ge-ს (`--shop=megatechnica.ge`), ee.ge-ს კი — ჩვეულებრივი ინტერნეტ-კავშირის მქონე კომპიუტერი: Windows-ის განრიგის დავალება „Kera price sync (ee.ge)“ (06:30, 12:30, 16:30, 20:30; გამოტოვებული გაშვება კომპიუტერის ჩართვისას სრულდება) უშვებს `scripts/price-sync-ee.cmd`-ს. მას სჭირდება რეპოზიტორიის ძირში ფაილი `.env.price-sync` (არ იკომიტება) სამი ხაზით: `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `PRICE_SYNC_KEY`. ჟურნალი — `.catalog/price-sync-ee.log`. შეჩერება — დავალების წაშლა Windows-ის Task Scheduler-ში. დაბლოკვის გვერდის ავლა შუამავალი სერვერებით არ კეთდება.

ლოკალურად: `.env.local`-ში `PRICE_SYNC_KEY`, იგივე მნიშვნელობა `app_secrets`-ში, და `node --env-file=.env.local scripts/price-sync.mjs` (`--dry` — მხოლოდ წაკითხვა, ცვლილების გარეშე). სანამ გასაღები ბაზაში არ წერია, ფუნქციები ყველას უარს ეუბნება.

## Captcha და დაცვა ბოტებისგან

შეკვეთის, შეკვეთის ძებნის (`/track`) და მოთხოვნის (`/request`) ფორმებს სამი რამ იცავს; რეგისტრაციას, შესვლას და პაროლის აღდგენას — Supabase-ის საკუთარი captcha. ლოკალურად captcha გამორთულია (გასაღებები ცარიელია), დანარჩენი ჩართულია სატესტო მნიშვნელობით.

ნამდვილ საიტზე, ამ რიგით:

1. **Cloudflare → Turnstile → Add widget**, დომენი `kera.ge`. მიიღებთ ორ გასაღებს: Site key და Secret key.
2. **საიტის საიდუმლო გასაღები** — გრძელი შემთხვევითი სტრიქონი (მაგ. `openssl rand -base64 32`). ის არსად ინახება რეპოზიტორიაში.
3. **Vercel → Environment Variables** (Production) და ახალი deploy:
   - `NEXT_PUBLIC_TURNSTILE_SITE_KEY` — Site key
   - `TURNSTILE_SECRET_KEY` — Secret key
   - `SITE_GATE_SECRET` — მე-2 ნაბიჯის სტრიქონი
4. **მხოლოდ deploy-ის შემდეგ** იგივე სტრიქონი ჩაწერეთ ბაზაში (Supabase → SQL Editor). ამ მომენტიდან ბაზა შეკვეთას, შეკვეთის ძებნას და მოთხოვნას მხოლოდ საიტიდან იღებს; თუ საიტს ეს მნიშვნელობა ჯერ არ აქვს, შეკვეთები არ გაფორმდება:

   ```sql
   insert into public.app_secrets (key, value) values ('site_gate', '<იგივე სტრიქონი>')
   on conflict (key) do update set value = excluded.value;
   ```

5. **Supabase → Authentication → Attack Protection → Enable Captcha protection**, provider Turnstile, Secret key იგივე. ეს იცავს რეგისტრაციას, შესვლას და პაროლის აღდგენას, მათ შორის პირდაპირ API-ით.
6. შემოწმება: ადმინ-პანელი → „პარამეტრები“ → „დაცვა ბოტებისგან“ — სამივე სტრიქონი „ჩართულია“; შემდეგ ერთი სატესტო შეკვეთა და `/track`.

გასაღების შეცვლა: ჯერ Vercel-ში და deploy, შემდეგ ბაზაში (შუალედში შეკვეთები რამდენიმე წამით ვერ გაფორმდება). `SITE_GATE_SECRET`-ის შეცვლის შემდეგ სტუმრებს შეკვეთის სანახავად ნომრის და ტელეფონის თავიდან შეყვანა მოუწევთ.

## ელ. წერილები

ორი სახის წერილი იგზავნება, ორივე ერთი SMTP ანგარიშით:

- **შეკვეთის წერილები** (შეკვეთა მიღებულია, სტატუსი შეიცვალა) — აგზავნის საიტი (`src/lib/mailer.ts`, ტექსტები `src/lib/order-email.ts`).
- **ანგარიშის წერილები** (ელ. ფოსტის დადასტურება, პაროლის აღდგენა) — აგზავნის Supabase Auth; შაბლონები `supabase/templates/`.

ლოკალურად ყველა წერილი ხვდება სატესტო ყუთში: http://127.0.0.1:44324 (არსად იგზავნება).

ნამდვილ საიტზე, ამ რიგით (მაგალითი Resend-ზე; ნებისმიერი SMTP მომწოდებელი გამოდგება):

1. **Resend → Domains → Add domain** `kera.ge`. Resend გაჩვენებთ DNS ჩანაწერებს (SPF, DKIM; სასურველია DMARC) — დაამატეთ დომენის პანელში და დაელოდეთ „Verified“-ს. ამის გარეშე წერილები სპამში მოხვდება ან საერთოდ არ მივა.
2. **Resend → API Keys** — ახალი გასაღები „Sending access“ უფლებით. ეს არის SMTP პაროლი.
3. **Vercel → Environment Variables** (Production) და ახალი deploy:
   - `SMTP_HOST` — `smtp.resend.com`
   - `SMTP_PORT` — `465`
   - `SMTP_USER` — `resend`
   - `SMTP_PASS` — მე-2 ნაბიჯის გასაღები
   - `MAIL_FROM` — `კერა <orders@kera.ge>`
4. **Supabase → Authentication → Emails → SMTP Settings → Enable custom SMTP** — იგივე host, port, user, პაროლი და გამგზავნი. იქვე **Rate Limits**-ში გაზარდეთ წერილების ლიმიტი საათში (ნაგულისხმევი ძალიან დაბალია).
5. **Supabase → Authentication → Emails → Templates**: „Confirm signup“ და „Reset password“ — ჩასვით `supabase/templates/confirmation.html` და `recovery.html` (სათაურები — `supabase/config.jsonc`-დან). **URL Configuration → Site URL**: `https://kera.ge`.
6. **Supabase → Authentication → Sign In / Providers → Email → Confirm email** — ჩართეთ. ამის შემდეგ ახალი ანგარიში აქტიურდება მხოლოდ წერილის ბმულით; შეკვეთა ანგარიშის გარეშეც ფორმდება.
7. შემოწმება: სატესტო შეკვეთა საკუთარ ელ. ფოსტაზე (მოდის „შეკვეთა … მიღებულია“), ადმინში სტატუსის შეცვლა (ქვემოთ ჩანს „მყიდველს წერილი გაეგზავნა“), ახალი რეგისტრაცია და პაროლის აღდგენა. შეამოწმეთ, რომ წერილები Gmail-ში „შემოსულებში“ ხვდება და არა სპამში.

თუ `SMTP_HOST` ცარიელია, საიტი შეკვეთის წერილებს არ აგზავნის და ადმინს სტატუსის შეცვლისას ამას ეუბნება. ძველი Edge Function `order-status-email` (Database Webhook) აღარ გამოიყენება — თუ Supabase პროექტში ასეთი webhook ჩართულია, გამორთეთ, თორემ მყიდველი ორ წერილს მიიღებს.

## მონიტორინგი (Sentry)

საიტი და სერვერი შეცდომებს Sentry-ში აგზავნის, როცა `NEXT_PUBLIC_SENTRY_DSN` ჩაწერილია; მის გარეშე არაფერი იგზავნება. იგზავნება მხოლოდ შეცდომები — წარმადობის ჩანაწერები, ეკრანის ჩანაწერები (Replay), ლოგები და ვიზიტების აღრიცხვა გამორთულია.

რა **არ** მიდის შეცდომასთან ერთად (`src/lib/monitoring.ts`): ქუქები, ფორმის მონაცემები, მისამართის პარამეტრები (`?q=…`), მომხმარებლის ვინაობა და IP, შეთავაზების ბმულის ტოკენი, შეკვეთის ნომერი მისამართში; ტექსტში ელ. ფოსტა და გრძელი რიცხვები (ტელეფონი, ს/კ) იფარება.

ჩართვა:

1. **sentry.io** → ახალი პროექტი, პლატფორმა Next.js (უფასო გეგმა საკმარისია; სასურველია EU რეგიონი). აიღეთ DSN.
2. **Sentry → Project Settings → Security & Privacy**: ჩართეთ „Prevent Storing of IP Addresses“ — IP-ს Sentry თვითონ ხედავს კავშირიდან, ეს საიტიდან ვერ ითიშება.
3. **Vercel → Environment Variables** (Production) და ახალი deploy: `NEXT_PUBLIC_SENTRY_DSN`. DSN საიდუმლო არ არის.
4. სურვილისამებრ, წაკითხვადი შეცდომის ადგილისთვის (source maps): `SENTRY_ORG`, `SENTRY_PROJECT` და `SENTRY_AUTH_TOKEN` (Sentry → Settings → Auth Tokens; ეს საიდუმლოა და მხოლოდ build-ს სჭირდება).
5. შემოწმება: Sentry-ის პროექტში „Issues“ — deploy-ის შემდეგ პირველივე ნამდვილი შეცდომა იქ გამოჩნდება. Alerts-ში ჩართეთ წერილი ახალ შეცდომაზე.
