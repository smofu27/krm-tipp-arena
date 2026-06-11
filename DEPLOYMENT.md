# DEPLOYMENT.md — in ~30 Minuten live (nur Web-Oberflächen, kein CLI)

Du brauchst: einen Browser, dieses Repo als ZIP/Ordner, deinen Brevo-SMTP-Zugang.
Reihenfolge einhalten: **Supabase → Brevo-SMTP → Vercel → Rauchtest.**

---

## Teil 1 — Supabase (≈ 12 Min)

### 1.1 Projekt anlegen
1. https://supabase.com → **Sign in** → **New project**.
2. Organisation wählen, Name: `krm-tipp-arena`, **Database Password** generieren lassen (gut wegspeichern), Region: **Central EU (Frankfurt)**.
3. **Create new project** klicken, ~2 Min warten bis „Project is ready“.

### 1.2 Datenbank einspielen (ein einziges Script)
1. Linke Seitenleiste → **SQL Editor** → **New query**.
2. Inhalt von **`supabase/setup_all.sql`** komplett einfügen (Strg/Cmd+A im File, kopieren, einfügen).
3. Rechts unten **Run** klicken. Erwartung: „Success. No rows returned“.
   Das Script ist idempotent — bei Fehlern (z. B. Verbindungsabbruch) einfach noch einmal komplett laufen lassen.
4. Kontrolle: **Table Editor** → Tabelle `matches` → 104 Zeilen, `teams` → 48 Zeilen.

### 1.3 Auth konfigurieren
1. **Authentication → Sign In / Up → Auth Providers → Email**: eingeschaltet lassen, **„Confirm email“ AUS** (Magic Link reicht). Speichern.
2. **Authentication → URL Configuration**:
   - **Site URL**: `https://krm-tipp-arena.vercel.app` (bzw. deine finale URL — nach Teil 3 ggf. zurückkommen und exakt eintragen!)
   - **Redirect URLs** → Add URL: `https://krm-tipp-arena.vercel.app/**` und zusätzlich `http://localhost:3000/**` (für lokale Tests). Speichern.
3. **Authentication → Rate Limits**: Standardwerte sind okay (der eigentliche Engpass fällt mit Custom SMTP weg, siehe 1.4).

### 1.4 🚨 LAUNCH-BLOCKER: Custom SMTP (Brevo) in Supabase Auth
Ohne diesen Schritt limitiert Supabase Magic-Link-Mails auf ~2–4/Stunde — die Registrierung von 40+ Leuten am ersten Tag SCHLÄGT FEHL.

1. Linke Seitenleiste → **Project Settings** (Zahnrad) → **Authentication** (Reiter „SMTP Settings“ / bei neuer UI: Project Settings → **Auth** → Abschnitt **SMTP Settings**).
2. Schalter **„Enable Custom SMTP“** aktivieren.
3. Eintragen (Werte aus deinem Brevo-Konto, dort unter SMTP & API → SMTP):
   - **Sender email**: `e.kruschitz@krm-recycling.com`
   - **Sender name**: `KRM Tipp-Arena`
   - **Host**: `smtp-relay.brevo.com`
   - **Port**: `587`
   - **Username**: dein Brevo-SMTP-Login (sieht aus wie `9xxxxx001@smtp-brevo.com`)
   - **Password**: dein Brevo-SMTP-Key
4. **Save** klicken.
5. Wichtig in **Brevo**: Die Absender-Adresse `e.kruschitz@krm-recycling.com` muss dort als verifizierter Sender bestätigt sein (Brevo → Senders & Domains), sonst lehnt Brevo den Versand ab.
6. Danach **Authentication → Rate Limits**: „Rate limit for sending emails“ auf z. B. **100/Stunde** erhöhen (geht erst nach Aktivierung von Custom SMTP).

### 1.5 Magic-Link-Mail-Template (DE+HR, scanner-fest)
⚠️ Wichtig: Dieses Template nutzt `{{ .TokenHash }}` + Zwischenseite `/auth/confirm` statt
`{{ .ConfirmationURL }}` — Firmen-Mail-Scanner, die Links vorab aufrufen, können den Login
so NICHT mehr verbrauchen. Zusätzlich enthält die Mail den 6-stelligen Code `{{ .Token }}`
als zweiten Anmeldeweg.

1. **Authentication → Emails → Templates** (bzw. „Email Templates“) → Reiter **Magic Link**.
2. **Subject**: `⚽ Dein Login-Link / Tvoj link za prijavu — KRM Tipp-Arena 26`
3. **Body (Source/HTML)** ersetzen durch:

```html
<h2>⚽ KRM Tipp-Arena 26</h2>
<p><strong>Hallo!</strong> Tippe auf den Button und bestätige auf der nächsten Seite — kein Passwort nötig.</p>
<p><strong>Bok!</strong> Klikni na gumb i potvrdi na sljedećoj stranici — lozinka nije potrebna.</p>
<p style="margin:24px 0;">
  <a href="{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email"
     style="background:#2a743c;color:#fff;padding:14px 28px;border-radius:10px;
            text-decoration:none;font-weight:bold;display:inline-block;">
    Anmelden / Prijava
  </a>
</p>
<p style="margin:16px 0 4px;color:#333;font-size:14px;">
  Oder gib diesen Code in der App ein / Ili upiši ovaj kod u aplikaciji:
</p>
<p style="margin:0 0 16px;">
  <span style="display:inline-block;background:#f0f9f1;border:2px solid #2a743c;border-radius:10px;
               padding:10px 22px;font-size:28px;font-weight:bold;letter-spacing:6px;color:#193d24;">
    {{ .Token }}
  </span>
</p>
<p style="color:#666;font-size:13px;">Link und Code sind 1 Stunde gültig. / Link i kod vrijede 1 sat.<br>
Falls du das nicht warst, ignoriere diese Mail. / Ako ovo nisi bio ti, zanemari ovaj e-mail.</p>
```
4. **Save**.
5. Gegenprüfen unter **Authentication → URL Configuration**:
   - **Site URL** = `https://krm-tipp-arena.vercel.app` (wird im Template als `{{ .SiteURL }}` verwendet!)
   - **Redirect URLs** enthält `https://krm-tipp-arena.vercel.app/**` (deckt `/auth/confirm` ab) und `http://localhost:3000/**`.

### 1.6 API-Keys notieren
**Project Settings → API**:
- **Project URL** → wird `NEXT_PUBLIC_SUPABASE_URL`
- **anon public** Key → wird `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- **service_role** Key (⚠️ geheim!) → wird `SUPABASE_SERVICE_ROLE_KEY`

---

## Teil 2 — Code zu GitHub (≈ 5 Min)

Vercel deployt am bequemsten aus einem Git-Repo:
1. https://github.com/new → Name `krm-tipp-arena`, **Private**, ohne README → **Create repository**.
2. Auf der leeren Repo-Seite: **„uploading an existing file“** klicken.
3. Den GESAMTEN Projektordner (ohne `node_modules/`, ohne `.next/`, ohne `.env.local`) ins Browserfenster ziehen. GitHub lädt die Ordnerstruktur hoch.
4. Unten **Commit changes**.

*(Alternative mit Git: `git init && git add -A && git commit -m "Tier 1" && git remote add origin … && git push` — das lokale Repo ist schon committet.)*

---

## Teil 3 — Vercel (≈ 8 Min)

1. https://vercel.com → **Add New… → Project** → **Import** neben deinem GitHub-Repo `krm-tipp-arena` (ggf. erst „Install GitHub App“ erlauben).
2. Framework wird automatisch als **Next.js** erkannt — nichts ändern.
3. **Environment Variables** aufklappen und eintragen (Name → Wert):

   | Name | Wert |
   |---|---|
   | `NEXT_PUBLIC_SUPABASE_URL` | aus 1.6 |
   | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | aus 1.6 |
   | `SUPABASE_SERVICE_ROLE_KEY` | aus 1.6 (⚠️ geheim) |
   | `NEXT_PUBLIC_SITE_URL` | `https://krm-tipp-arena.vercel.app` |
   | `ADMIN_EMAIL` | `e.kruschitz@krm-recycling.com` |
   | `SMTP_HOST` | `smtp-relay.brevo.com` |
   | `SMTP_PORT` | `587` |
   | `SMTP_USER` | dein Brevo-SMTP-Login |
   | `SMTP_PASS` | dein Brevo-SMTP-Key |
   | `SMTP_FROM` | `KRM Tipp-Arena <e.kruschitz@krm-recycling.com>` |
   | `CRON_SECRET` | langer Zufallsstring, z. B. aus https://generate-secret.vercel.app/32 |

4. **Deploy** klicken (~2 Min). 
5. **Wunsch-URL setzen:** Project → **Settings → Domains** → `krm-tipp-arena.vercel.app` eintragen (falls frei) → Add.
6. Falls die finale URL anders lautet: in **Supabase → Authentication → URL Configuration** Site URL + Redirect URL entsprechend korrigieren UND `NEXT_PUBLIC_SITE_URL` in Vercel anpassen (Settings → Environment Variables → Edit → Redeploy).
7. Der tägliche Reminder-Cron (07:00 MESZ) ist über `vercel.json` automatisch aktiv (Vercel → Project → Settings → Cron Jobs zum Prüfen).

---

## Teil 4 — Rauchtest (≈ 5 Min)

1. `https://krm-tipp-arena.vercel.app` am **Handy** öffnen → Login-Seite (DE+HR) erscheint.
2. Mit **e.kruschitz@krm-recycling.com** anmelden → Magic-Link-Mail kommt (von deiner Brevo-Adresse!) → Link öffnen.
3. Onboarding durchlaufen (Sprache → Alias → Pot → Bonusfragen) → Tipp-Tab erscheint, 104 Spiele, Eröffnungsspiel „Heute 21:00“.
4. Einen Tipp setzen → grünes ✓ (Autosave). Seite neu laden → Tipp ist da.
5. **Mehr → Admin** ist sichtbar (nur für dich) → Banner-Text testweise ändern → erscheint oben in der App.
6. Zweites Gerät/zweite E-Mail testen: Alias-Kollision, fremde Tipps unsichtbar vor Anstoß.

Fertig. 🎉 Details für die ersten 10 Minuten als Admin: **ADMIN-CHECKLIST.md**.

---

## Anhang: Lokal entwickeln
```bash
npm install
cp .env.example .env.local   # Werte eintragen
npm test                     # 19 Scoring-Tests
npm run dev                  # http://localhost:3000
```
Seed neu erzeugen nach Datenänderung: `npm run gen:seed && npm run gen:setup`.
