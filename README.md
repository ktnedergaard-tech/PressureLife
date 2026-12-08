# PressureLife AI

Intelligent, mobiloptimeret blodtryksapp (PWA) med personlig AI-sundhedscoach. React + TypeScript, Supabase, Claude API fra Anthropic (server-side), Recharts.

## Funktioner
- **Dashboard**: seneste/gennemsnitligt blodtryk, 30-dages graf, hvilepuls, vægt, søvn, aktivitet, dagens plan, mål, AI-observationer, fremdriftsscore (vaner – ikke medicinsk vurdering).
- **Blodtryksregistrering**: foto af måler (kamera/upload, aflæses af AI-vision), manuel indtastning, sessioner med gennemsnit, morgen/eftermiddag/aften, stress, symptomer, noter, sikkerhedsadvarsler (ESH 2023/ESC 2024).
- **Historik**: 7/14/30/90/365 dage, filtrering pr. tidspunkt, gennemsnit/højeste/laveste, fordeling, redigér/slet, CSV.
- **AI-coach**: chat om egne data + statistisk analysemotor (Welch t-test, Pearson) der skelner mellem *dokumenteret i forskning*, *muligt mønster i dine data* og *tilfældigt udsving*.
- **Daglig handlingsplan**, **dagslog**, **kost** (AI-billedanalyse med skala-referencer), **medicin** (påmindelser, adhærens, bivirkninger), **mål & milepæle**, **ugerapport + PDF** (inkl. seneste 3 dages målinger), **integrationer** (ærlig status – intet simuleres), **GDPR** (samtykke, eksport, sletning).
- Light/Dark mode, sprog følger iPhone (dansk/engelsk), installerbar PWA med push-notifikationer.

## Kør lokalt
```bash
npm install
npm run dev
```
Uden Supabase-konfiguration kører appen i **lokal tilstand** (data i browseren, offline-analyse uden AI).

## Opsætning af backend (Supabase)
1. Opret Supabase-projekt (EU-region) og kopiér `.env.example` → `.env` med URL og anon key.
2. Kør migration: `supabase db push` (eller indsæt `supabase/migrations/*.sql` i SQL-editoren).
3. Google-login: Authentication → Providers → Google (Client ID/secret fra Google Cloud). Tilføj app-URL under Redirect URLs.
4. Secrets: `supabase secrets set ANTHROPIC_API_KEY=...` (valgfrit `CLAUDE_MODEL`, standard `claude-opus-5-5`)
   - Integrationer (valgfrit): `WITHINGS_CLIENT_ID/SECRET`, `OURA_CLIENT_ID/SECRET`, `WHOOP_CLIENT_ID/SECRET` (redirect-URI: `https://<projekt>.supabase.co/functions/v1/integrations-oauth`).
   - Push: `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`, `CRON_SECRET` (+ `VITE_VAPID_PUBLIC_KEY` i `.env`). Generér nøgler med `npx web-push generate-vapid-keys`. Aktivér pg_cron-jobbet i bunden af migrationen.
5. Deploy functions: `supabase functions deploy`
   Projektet er `vxpumefiuuskozjenirk`: `supabase link --project-ref vxpumefiuuskozjenirk` og derefter `supabase functions deploy` deployer repoets kode (den kanoniske version).
6. Byg og host: `npm run build` → `dist/` (Vercel, Netlify, Cloudflare Pages m.fl.).

## Arkitektur
```
src/                     React-app (PWA)
  data/store.ts          CloudStore (Supabase + RLS) / LocalStore (enhed)
  native/health.ts       Bro til native iOS HealthKit (Capacitor)
supabase/functions/
  _shared/               Delt kode (klinisk logik, statistik, plan, rapport) – bruges af både app og server
  ai-coach, bp-ocr, meal-analyze, daily-plan, weekly-report, integrations-oauth, integrations-sync, send-reminders
supabase/migrations/     Skema, RLS-politikker, kontosletning
tests/                   Tests af klinisk logik og statistik (npm test)
```
Se også `docs/NATIVE_IOS.md` og `docs/PDF_TEMPLATE.md`.

## Sikkerhed & GDPR
- Row Level Security på alle tabeller; integrations-tokens er utilgængelige for klienten.
- API-nøgler kun server-side. AI modtager pseudonymiserede data (ingen navn/e-mail).
- Billeder gemmes ikke; EXIF fjernes før upload.
- Udtrykkeligt samtykke (art. 9), eksport (art. 20) og sletning (art. 17) i appen.

> Appen stiller ikke diagnoser og erstatter ikke lægelig behandling.
