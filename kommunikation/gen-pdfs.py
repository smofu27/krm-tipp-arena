# Erzeugt Regelwerk-Onepager (2 Seiten DE/HR) + Aushang (1 Seite) im KRM-Look.
# Lauf: python3 kommunikation/gen-pdfs.py
import os
from reportlab.lib.pagesizes import A4
from reportlab.lib.colors import HexColor, white
from reportlab.pdfgen import canvas
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.lib.utils import ImageReader

HERE = os.path.dirname(os.path.abspath(__file__))
GREEN = HexColor("#2a743c")
DARK = HexColor("#193d24")
LIGHT = HexColor("#f0f9f1")
AMBER = HexColor("#b45309")
GRAY = HexColor("#555555")

pdfmetrics.registerFont(TTFont("DejaVu", "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"))
pdfmetrics.registerFont(TTFont("DejaVu-Bold", "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"))

W, H = A4  # 595 x 842
M = 42     # Rand

URL = "krm-tipp-arena.vercel.app"
QR = os.path.join(HERE, "qr-code.png")


def header(c, title, subtitle):
    c.setFillColor(GREEN)
    c.rect(0, H - 78, W, 78, fill=1, stroke=0)
    c.setFillColor(white)
    c.setFont("DejaVu-Bold", 24)
    c.drawString(M, H - 46, title)
    c.setFont("DejaVu", 11.5)
    c.drawString(M, H - 65, subtitle)


def section(c, y, label):
    c.setFillColor(GREEN)
    c.setFont("DejaVu-Bold", 11.5)
    c.drawString(M, y, label)
    c.setStrokeColor(GREEN)
    c.setLineWidth(1.2)
    c.line(M, y - 4, W - M, y - 4)
    return y - 18


def lines(c, y, rows, size=9.4, leading=12.6, bold_first=0, color=DARK):
    for i, row in enumerate(rows):
        c.setFillColor(color)
        c.setFont("DejaVu-Bold" if i < bold_first else "DejaVu", size)
        c.drawString(M, y, row)
        y -= leading
    return y


def points_table(c, y, rows):
    rowh = 15.5
    for i, (label, pts) in enumerate(rows):
        if i % 2 == 0:
            c.setFillColor(LIGHT)
            c.rect(M, y - 4, W - 2 * M, rowh - 1.5, fill=1, stroke=0)
        c.setFillColor(DARK)
        c.setFont("DejaVu", 9.6)
        c.drawString(M + 6, y, label)
        c.setFont("DejaVu-Bold", 9.6)
        c.drawRightString(W - M - 6, y, pts)
        y -= rowh
    return y - 4


def onepager_page(c, L):
    header(c, L["title"], L["subtitle"])
    y = H - 102

    y = section(c, y, L["s_punkte"])
    y = points_table(c, y, L["punkte_rows"])
    c.setFillColor(GRAY); c.setFont("DejaVu", 8.4)
    c.drawString(M, y, L["punkte_note"]); y -= 20

    y = section(c, y, L["s_extra"])
    y = lines(c, y, L["extra_rows"], size=9.4, leading=12.8); y -= 8

    y = section(c, y, L["s_bonus"])
    y = points_table(c, y, L["bonus_rows"])
    c.setFillColor(AMBER); c.setFont("DejaVu-Bold", 9.2)
    c.drawString(M, y, L["bonus_deadline"]); y -= 22

    y = section(c, y, L["s_preise"])
    y = points_table(c, y, L["preis_rows"]); y -= 6

    y = section(c, y, L["s_pot"])
    y = lines(c, y, L["pot_rows"]); y -= 8

    col2 = y
    y = section(c, y, L["s_regeln"])
    y = lines(c, y, L["regeln_rows"]); y -= 8

    y = section(c, y, L["s_daten"])
    y = lines(c, y, L["daten_rows"], size=8.2, leading=11, color=GRAY)

    # Fußzeile mit Kontakt + Mini-QR
    c.setFillColor(LIGHT)
    c.rect(0, 0, W, 64, fill=1, stroke=0)
    qr = ImageReader(QR)
    c.drawImage(qr, W - M - 52, 7, 50, 50)
    c.setFillColor(DARK)
    c.setFont("DejaVu-Bold", 10.5)
    c.drawString(M, 40, L["kontakt1"])
    c.setFont("DejaVu", 9.5)
    c.drawString(M, 25, L["kontakt2"])
    c.setFont("DejaVu-Bold", 9.5)
    c.setFillColor(GREEN)
    c.drawString(M, 10, "→ " + URL)


DE = {
    "title": "KRM Tipp-Arena 26 — Die Regeln",
    "subtitle": "Das WM-Tippspiel der KRM Kunststoff-Recycling-Maschinen GmbH · 11. Juni – 19. Juli 2026",
    "s_punkte": "PUNKTE PRO SPIEL",
    "punkte_rows": [
        ("Exaktes Ergebnis getippt", "4 Punkte"),
        ("Richtige Tordifferenz (auch richtiges Remis mit anderem Ergebnis)", "3 Punkte"),
        ("Richtige Tendenz (Sieger stimmt)", "2 Punkte"),
        ("Daneben", "0 Punkte"),
        ("K.o.-Spiele zusätzlich: richtiger Aufsteiger (Elferschießen zählt mit)", "+1 Punkt"),
    ],
    "punkte_note": "Gewertet wird der Stand nach 90 Min (Gruppe) bzw. 120 Min ohne Elfmeterschießen (K.o.). Tippen & Ändern bis zum Anstoß.",
    "s_extra": "DOPPELTE PUNKTE",
    "extra_rows": [
        "★ Herzensteam-Spiele ×2: Jedes Spiel mit Österreich, Kroatien oder Bosnien-Herzegowina zählt für ALLE doppelt.",
        "» Joker ×2: Du hast 3 Joker — genau einen pro Phase (Gruppenphase / Sechzehntel- + Achtelfinale / Viertelfinale bis",
        "Finale). Setzen oder umsetzen bis zum Anstoß. Herzensteam + Joker = ×4!",
    ],
    "s_bonus": "BONUSFRAGEN",
    "bonus_rows": [
        ("Wer wird Weltmeister?", "10 Punkte"),
        ("Wer wird Torschützenkönig?", "5 Punkte"),
        ("Wie weit kommen Österreich / Kroatien / Bosnien? (exakte Stufe)", "je 5 Punkte"),
        ("Schätzfrage: Tore in der Gruppenphase (entscheidet bei Gleichstand)", "Tiebreaker"),
    ],
    "bonus_deadline": "Deadline für alle Bonusfragen: Freitag, 12. Juni, 20:00 Uhr!",
    "s_preise": "WERTUNGEN & PREISE (Don-Carlo-Gutscheine, Völkermarkt)",
    "preis_rows": [
        ("1. Platz Gesamtwertung", "80 €"),
        ("2. Platz Gesamtwertung", "50 €"),
        ("3. Platz Gesamtwertung", "30 €"),
        ("Beste Vorrunde", "20 €"),
        ("Goldener Tipp (höchste Punktzahl aus einem einzelnen Spiel)", "20 €"),
        ("Tipper:in der Woche (W1–W6), beste K.o.-Phase, Abteilungs-Battle", "Ruhm & Ehre"),
    ],
    "s_pot": "ZUSATZ-POT (FREIWILLIG)",
    "pot_rows": [
        "5 € Einsatz, bar bei Erich. Der gesamte Pot wird zu 100 % an die Wochensieger ausgeschüttet (nur Pot-Teilnehmer;",
        "ist der Wochensieger nicht im Pot, erbt der/die bestplatzierte Pot-Teilnehmer:in der Woche).",
    ],
    "s_regeln": "GUT ZU WISSEN",
    "regeln_rows": [
        "Gleichstand: mehr Punkte → mehr exakte Tipps → geringste Abweichung bei der Schätzfrage → Los durch den Admin.",
        "Späteinstieg: jederzeit bis zum Ende der Gruppenphase (28.6.) möglich — verpasste Spiele zählen 0 Punkte.",
        "Nach Anstoß werden alle Tipps zum Spiel öffentlich sichtbar (Transparenz). Vorher sieht niemand fremde Tipps.",
    ],
    "s_daten": "DATENSCHUTZ",
    "daten_rows": [
        "Teilnahme freiwillig & kostenlos. Öffentlich sichtbar ist nur dein Spitzname — nie Name oder E-Mail. Die E-Mail dient nur",
        "der Organisation und Gewinnbenachrichtigung. Löschung jederzeit per Mail an Erich; alle Daten werden bis 31.08.2026",
        "vollständig gelöscht.",
    ],
    "kontakt1": "Fragen? Erich Kruschitz",
    "kontakt2": "e.kruschitz@krm-recycling.com",
}

HR = {
    "title": "KRM Tipp-Arena 26 — Pravila",
    "subtitle": "Natjecanje u tipovanju KRM Kunststoff-Recycling-Maschinen GmbH · 11. lipnja – 19. srpnja 2026.",
    "s_punkte": "BODOVI PO UTAKMICI",
    "punkte_rows": [
        ("Pogođen točan rezultat", "4 boda"),
        ("Točna gol-razlika (i neriješeno s drugim rezultatom)", "3 boda"),
        ("Pogođen pobjednik", "2 boda"),
        ("Promašaj", "0 bodova"),
        ("Nokaut dodatno: pogođen prolazak dalje (penali se računaju)", "+1 bod"),
    ],
    "punkte_note": "Računa se stanje nakon 90 min (grupa) odn. 120 min bez penala (nokaut). Tipuješ i mijenjaš do početka utakmice.",
    "s_extra": "DUPLI BODOVI",
    "extra_rows": [
        "★ Utakmice naših timova ×2: Svaka utakmica Austrije, Hrvatske ili Bosne i Hercegovine vrijedi DUPLO za sve.",
        "» Joker ×2: Imaš 3 jokera — točno jedan po fazi (grupna faza / šesnaestina + osmina finala / četvrtfinale do finala).",
        "Postavi ili promijeni do početka utakmice. Naši timovi + joker = ×4!",
    ],
    "s_bonus": "BONUS PITANJA",
    "bonus_rows": [
        ("Tko će biti svjetski prvak?", "10 bodova"),
        ("Tko će biti najbolji strijelac?", "5 bodova"),
        ("Dokle će stići Austrija / Hrvatska / Bosna? (točna razina)", "po 5 bodova"),
        ("Procjena: golovi u grupnoj fazi (odlučuje kod izjednačenja)", "tiebreaker"),
    ],
    "bonus_deadline": "Rok za sva bonus pitanja: petak, 12. lipnja u 20:00!",
    "s_preise": "LJESTVICE I NAGRADE (Don-Carlo poklon-bonovi, Völkermarkt)",
    "preis_rows": [
        ("1. mjesto ukupno", "80 €"),
        ("2. mjesto ukupno", "50 €"),
        ("3. mjesto ukupno", "30 €"),
        ("Najbolja grupna faza", "20 €"),
        ("Zlatni tip (najviše bodova iz jedne utakmice)", "20 €"),
        ("Tipster tjedna (T1–T6), najbolji nokaut, bitka odjela", "slava i čast"),
    ],
    "s_pot": "DODATNI POT (DOBROVOLJNO)",
    "pot_rows": [
        "Ulog 5 €, gotovinom kod Ericha. Cijeli pot se 100 % isplaćuje tjednim pobjednicima (samo sudionici pota; ako tjedni",
        "pobjednik nije u potu, nagradu nasljeđuje najbolje plasirani sudionik pota tog tjedna).",
    ],
    "s_regeln": "DOBRO JE ZNATI",
    "regeln_rows": [
        "Izjednačenje: više bodova → više točnih tipova → najmanja razlika kod procjene golova → ždrijeb (admin).",
        "Kasniji ulazak: moguć u svakom trenutku do kraja grupne faze (28.6.) — propuštene utakmice nose 0 bodova.",
        "Nakon početka utakmice svi tipovi za tu utakmicu postaju javni (transparentnost). Prije toga nitko ne vidi tuđe tipove.",
    ],
    "s_daten": "ZAŠTITA PODATAKA",
    "daten_rows": [
        "Sudjelovanje je dobrovoljno i besplatno. Javno je vidljiv samo tvoj nadimak — nikad ime ni e-mail. E-mail služi samo za",
        "organizaciju i obavijest o nagradama. Brisanje podataka u svakom trenutku e-mailom Erichu; svi podaci bit će potpuno",
        "izbrisani do 31.08.2026.",
    ],
    "kontakt1": "Pitanja? Erich Kruschitz",
    "kontakt2": "e.kruschitz@krm-recycling.com",
}


def build_onepager():
    path = os.path.join(HERE, "regelwerk-onepager.pdf")
    c = canvas.Canvas(path, pagesize=A4)
    c.setTitle("KRM Tipp-Arena 26 — Regeln / Pravila")
    onepager_page(c, DE)
    c.showPage()
    onepager_page(c, HR)
    c.save()
    print("OK:", path)


def build_aushang():
    path = os.path.join(HERE, "aushang.pdf")
    c = canvas.Canvas(path, pagesize=A4)
    c.setTitle("KRM Tipp-Arena 26 — Aushang")

    # Kopf
    c.setFillColor(GREEN)
    c.rect(0, H - 110, W, 110, fill=1, stroke=0)
    c.setFillColor(white)
    c.setFont("DejaVu-Bold", 30)
    c.drawCentredString(W / 2, H - 62, "★ KRM TIPP-ARENA 26 ★")
    c.setFont("DejaVu", 14)
    c.drawCentredString(W / 2, H - 90, "Das WM-Tippspiel der KRM · KRM-ovo natjecanje za SP")

    # Riesen-Headline
    c.setFillColor(DARK)
    c.setFont("DejaVu-Bold", 40)
    c.drawCentredString(W / 2, H - 170, "Tippst du mit?")
    c.setFillColor(GREEN)
    c.setFont("DejaVu-Bold", 40)
    c.drawCentredString(W / 2, H - 218, "Igraš li s nama?")

    # QR-Code groß und mittig
    qr = ImageReader(QR)
    qsize = 240
    c.drawImage(qr, (W - qsize) / 2, H - 480, qsize, qsize)
    c.setFillColor(DARK)
    c.setFont("DejaVu-Bold", 17)
    c.drawCentredString(W / 2, H - 505, URL)
    c.setFillColor(GRAY)
    c.setFont("DejaVu", 12)
    c.drawCentredString(W / 2, H - 524, "Handy-Kamera drauf — los geht's! · Uperi kameru mobitela — i krećemo!")

    # 3 Bullets
    y = H - 575
    bullets = [
        ("★  Spiele von Österreich, Kroatien & Bosnien zählen DOPPELT",
         "    Utakmice Austrije, Hrvatske i Bosne vrijede DUPLO"),
        ("✓  Kostenlos, freiwillig — ganzer Spieltag in 1 Minute getippt",
         "    Besplatno i dobrovoljno — cijelo kolo tipuješ za 1 minutu"),
        ("€  Bonustipps bis Fr 12.6., 20:00 · Einstieg bis 28.6. möglich",
         "    Bonus tipovi do petka 12.6. u 20:00 · ulazak do kraja grupne faze"),
    ]
    for de_line, hr_line in bullets:
        c.setFillColor(DARK)
        c.setFont("DejaVu-Bold", 14.5)
        c.drawString(M + 12, y, de_line)
        y -= 19
        c.setFillColor(GREEN)
        c.setFont("DejaVu", 13.5)
        c.drawString(M + 12, y, hr_line)
        y -= 27

    # Preis-Teaser-Band
    c.setFillColor(LIGHT)
    c.rect(0, 64, W, 72, fill=1, stroke=0)
    c.setFillColor(AMBER)
    c.setFont("DejaVu-Bold", 17)
    c.drawCentredString(W / 2, 108, "★ 200 € Don-Carlo-Gutscheine: 80 / 50 / 30 € ★")
    c.setFont("DejaVu-Bold", 11.5)
    c.drawCentredString(W / 2, 86, "+ 20 € beste Vorrunde · + 20 € Goldener Tipp / zlatni tip · 5-€-Pot für Wochensieger")

    # Fußzeile
    c.setFillColor(GREEN)
    c.rect(0, 0, W, 56, fill=1, stroke=0)
    c.setFillColor(white)
    c.setFont("DejaVu-Bold", 13)
    c.drawCentredString(W / 2, 33, "Heute 21:00 rollt der Ball — erster Tipp bis Anpfiff! · Večeras u 21:00 kreće!")
    c.setFont("DejaVu", 12)
    c.drawCentredString(W / 2, 13, "Fragen? → Erich · Pitanja? → Erich (e.kruschitz@krm-recycling.com)")

    c.save()
    print("OK:", path)


build_onepager()
build_aushang()
