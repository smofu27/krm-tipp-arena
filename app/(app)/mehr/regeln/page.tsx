"use client";

import { useI18n } from "@/lib/i18n";

const CONTENT = {
  de: [
    ["⚽ So wird getippt", "Für jedes der 104 WM-Spiele tippst du das exakte Ergebnis. Ändern kannst du deinen Tipp bis zum Anstoß — danach ist er fix und für alle sichtbar. Gruppenspiele zählen nach 90 Minuten, K.o.-Spiele nach 120 Minuten (ohne Elfmeterschießen)."],
    ["🎯 Punkte pro Spiel", "4 Punkte für das exakte Ergebnis · 3 Punkte für die richtige Tordifferenz (auch Remis mit falschem Ergebnis, z. B. 0:0 statt 1:1) · 2 Punkte für die richtige Tendenz (Sieger korrekt) · 0 Punkte sonst."],
    ["🚀 K.o.-Spiele: Wer steigt auf? (+1)", "Bei jedem K.o.-Spiel tippst du zusätzlich, wer weiterkommt — Elfmeterschießen zählt hier mit. Tippst du einen Sieg, ist der Aufsteiger automatisch dein getipptes Siegerteam. Nur bei einem Remis-Tipp wählst du den Aufsteiger extra (Pflicht). Der richtige Aufsteiger bringt +1 Punkt."],
    ["⭐ Herzensteam-Spiele (×2)", "Jedes Spiel mit Österreich, Kroatien oder Bosnien-Herzegowina zählt für ALLE doppelt. Diese Spiele sind mit ⭐ markiert."],
    ["🃏 Joker (×2)", "Du hast 3 Joker — genau einen pro Phase: 1) Gruppenspiele, 2) Sechzehntel- + Achtelfinale, 3) Viertelfinale bis Finale. Ein Joker verdoppelt deine Punkte aus diesem Spiel. Setzen oder umsetzen geht bis zum Anstoß. Herzensteam + Joker = ×4!"],
    ["🎁 Bonusfragen (bis Fr 12.6., 20:00)", "Weltmeister (10 P.) · Torschützenkönig (5 P.) · Wie weit kommen Österreich, Kroatien, Bosnien? (je 5 P., nur die exakte Stufe zählt) · Schätzfrage Tore in der Gruppenphase (0 P. — nur Tiebreaker)."],
    ["📅 Wertungen", "Gesamtwertung (Hauptpreise) · Wochenwertung W1–W6 (Mo–So, Wien-Zeit; W1: 11.–14.6.) → „Tipper:in der Woche“ · Beste Vorrunde & beste K.o.-Phase · Goldener Tipp: höchste Punktzahl aus einem einzelnen Spiel · Abteilungs-Battle (Durchschnitt; zählt ab 50 % getippter Spiele)."],
    ["🏆 Preise (Don-Carlo-Gutscheine, 200 €)", "1. Platz 80 € · 2. Platz 50 € · 3. Platz 30 € · Beste Vorrunde 20 € · Goldener Tipp 20 €. Dazu der freiwillige 5-€-Pot: wird zu 100 % an die Wochensieger ausgeschüttet (nur Pot-Teilnehmer; ist der Wochensieger nicht im Pot, erbt der beste Pot-Teilnehmer der Woche)."],
    ["⚖️ Gleichstand", "1) Punkte → 2) mehr exakte Tipps → 3) geringste Abweichung bei der Schätzfrage → 4) Los durch den Admin. Wochenwertung: mehr exakte Tipps in der Woche, sonst geteilt."],
    ["🕐 Späteinstieg", "Einstieg bis 28.6. (Ende Gruppenphase) möglich. Verpasste Spiele = 0 Punkte."],
  ],
  hr: [
    ["⚽ Kako se tipuje", "Za svaku od 104 utakmice SP-a tipuješ točan rezultat. Tip možeš mijenjati do početka utakmice — nakon toga je fiksan i vidljiv svima. Grupne utakmice računaju se nakon 90 minuta, nokaut utakmice nakon 120 minuta (bez penala)."],
    ["🎯 Bodovi po utakmici", "4 boda za točan rezultat · 3 boda za točnu gol-razliku (i neriješeno s krivim rezultatom, npr. 0:0 umjesto 1:1) · 2 boda za točnog pobjednika · 0 bodova inače."],
    ["🚀 Nokaut: Tko prolazi? (+1)", "Kod svake nokaut utakmice dodatno tipuješ tko prolazi dalje — penali se računaju. Ako tipuješ pobjedu, prolaz je automatski tvoj pobjednik. Samo kod neriješenog tipa biraš tko prolazi (obavezno). Točan prolaz donosi +1 bod."],
    ["⭐ Utakmice naših timova (×2)", "Svaka utakmica Austrije, Hrvatske ili Bosne i Hercegovine vrijedi DUPLO za sve. Te utakmice označene su sa ⭐."],
    ["🃏 Joker (×2)", "Imaš 3 jokera — točno jedan po fazi: 1) grupna faza, 2) šesnaestina + osmina finala, 3) četvrtfinale do finala. Joker udvostručuje bodove te utakmice. Postavljanje ili promjena do početka utakmice. Naši timovi + joker = ×4!"],
    ["🎁 Bonus pitanja (do petka 12.6. u 20:00)", "Svjetski prvak (10 b.) · Najbolji strijelac (5 b.) · Dokle će stići Austrija, Hrvatska, Bosna? (po 5 b., vrijedi samo točna razina) · Procjena golova u grupnoj fazi (0 b. — samo tiebreaker)."],
    ["📅 Ljestvice", "Ukupna ljestvica (glavne nagrade) · Tjedna ljestvica W1–W6 (pon–ned, bečko vrijeme; W1: 11.–14.6.) → „tipster tjedna“ · Najbolja grupna faza i najbolji nokaut · Zlatni tip: najviše bodova iz jedne utakmice · Bitka odjela (prosjek; računa se od 50 % tipovanih utakmica)."],
    ["🏆 Nagrade (Don-Carlo poklon-bonovi, 200 €)", "1. mjesto 80 € · 2. mjesto 50 € · 3. mjesto 30 € · Najbolja grupna faza 20 € · Zlatni tip 20 €. Plus dobrovoljni pot od 5 €: 100 % se isplaćuje tjednim pobjednicima (samo sudionici pota; ako tjedni pobjednik nije u potu, nasljeđuje najbolji sudionik pota tog tjedna)."],
    ["⚖️ Izjednačenje", "1) bodovi → 2) više točnih tipova → 3) najmanja razlika kod procjene golova → 4) ždrijeb (admin). Tjedna ljestvica: više točnih tipova u tjednu, inače podijeljeno."],
    ["🕐 Kasniji ulazak", "Ulazak je moguć do 28.6. (kraj grupne faze). Propuštene utakmice = 0 bodova."],
  ],
} as const;

export default function RegelnPage() {
  const { lang, t } = useI18n();
  return (
    <div className="px-3 py-4">
      <h1 className="text-xl font-extrabold mb-3 px-1">📖 {t("rules.title")}</h1>
      <div className="space-y-3">
        {CONTENT[lang].map(([title, body]) => (
          <section key={title} className="card p-4">
            <h2 className="font-bold mb-1.5">{title}</h2>
            <p className="text-sm text-gray-600 leading-relaxed">{body}</p>
          </section>
        ))}
      </div>
    </div>
  );
}
