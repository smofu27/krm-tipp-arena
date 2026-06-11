# ADMIN-CHECKLIST.md — deine ersten 10 Minuten (und der Alltag)

## Sofort nach dem Deployment (heute, 10.6.)
- [ ] **1.** Selbst einloggen mit `e.kruschitz@krm-recycling.com` → du bist automatisch Admin (Mehr → Admin sichtbar).
- [ ] **2.** Onboarding selbst durchspielen + 2–3 Tipps setzen (bestes Frühwarnsystem).
- [ ] **3.** Admin → **Banner** prüfen: Der Start-Banner (Bonusfragen-Deadline Fr 20:00) ist aktiv — Text bei Bedarf anpassen.
- [ ] **4.** Test mit einer zweiten E-Mail (privat): Kommt der Magic Link schnell? Absender = Brevo? Falls Mails träge/limitiert → DEPLOYMENT.md §1.4 (Custom SMTP) nochmal prüfen — das ist der häufigste Fehler.
- [ ] **5.** **Einladung an die Belegschaft schicken** (WhatsApp/Aushang/Mail), z. B.:
  > ⚽ **KRM Tipp-Arena 26** ist live: https://krm-tipparena.vercel.app
  > Am Handy öffnen, E-Mail eingeben, Link in der Mail antippen — fertig (kein Passwort).
  > Tipp: „Zum Startbildschirm hinzufügen“, dann ist es wie eine App.
  > 🇭🇷 Otvori na mobitelu, upiši e-mail, klikni link — gotovo. Bonus pitanja do petka 20:00!
  > Bonusfragen bis **Freitag 12.6., 20:00**! Pot: 5 € bar bei Erich.
- [ ] **6.** QR-Code für die Produktion drucken: https://krm-tipparena.vercel.app in einen QR-Generator, Aushang an die Stempeluhr/Kantine.

## Täglicher Ablauf während der WM (≈ 5 Min/Tag)
- [ ] **Nach jedem Spieltag:** Admin → **Ergebnisse** → Endstand eintragen (Gruppe: 90-Min-Stand). Speichern = Punkte sofort live, kein extra Schritt.
- [ ] **K.o.-Spiele:** 120-Min-Stand eintragen (OHNE Elferschießen). Bei Remis fragt die App, wer aufgestiegen ist (Elferschießen zählt hier).
- [ ] **Vertipper?** Einfach Ergebnis korrigieren und neu speichern — alles wird automatisch neu gewertet, jede Änderung steht im Audit-Log.
- [ ] **Pot-Zahler abhaken:** Admin → Nutzer → „5 € bezahlt“ ankreuzen, sobald jemand bar zahlt.

## Einmalige Termine
- [ ] **Fr 12.6., 20:00:** Bonusfragen-Deadline (sperrt automatisch — nichts zu tun).
- [ ] **Ab 27./28.6.:** Sobald K.o.-Paarungen feststehen → Admin → **K.o.-Paarungen** → Teams zuweisen (erst dann können alle tippen!). Banner-Hinweis schalten: „Sechzehntelfinale ist tippbar!“
- [ ] **Turnierende:** Admin → **Bonusfragen auflösen**: Weltmeister + Stufen für AUT/CRO/BIH + Torschützenkönig (Freitext-Antworten ankreuzen, mehrere richtig möglich) + Tore-Gesamtzahl (für Tiebreaker) eintragen, jeweils „Gewertet“ ✓.
- [ ] **Wochensieger:** Tabelle → Woche → Wx; Pot-Tab zeigt direkt den besten Pot-Teilnehmer der Woche (= Auszahlung).
- [ ] **31.8.2026:** Supabase-Projekt löschen (Datenschutz-Zusage!) — Project Settings → General → Delete project.

## Wenn etwas klemmt
- **User bekommt keine Mail:** Spam prüfen → Brevo-Dashboard → Logs. Notfall: Supabase → Authentication → Users → „Send magic link“.
- **Falscher Alias:** Admin → Nutzer → Alias-Feld direkt editieren (Feld verlassen = gespeichert).
- **User deaktivieren:** Admin → Nutzer → Haken „Aktiv“ raus (verschwindet aus allen Tabellen, Daten bleiben).
- **Spiel versehentlich gewertet:** Ergebnisse → „Wertung zurücknehmen“ → Spiel ist wieder offen.
