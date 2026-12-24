# VALMEX VIDEO STUDIO — ghid de utilizare

## 1. Deschiderea aplicației

Din CRM:
1. Deschide modulul **Video Studio** din meniul Marketing.
2. Apasă **Deschide Video Studio**.
3. Aplicația se deschide într-o filă separată.

Adresă: `Crm/video-studio/index.html`

## 2. Importul unui proiect

Din Dashboard sau Proiecte, apasă **Importă HTML / ZIP**.

Formate acceptate:
- un fișier HTML autonom;
- mai multe fișiere HTML/CSS/JS selectate împreună;
- arhivă ZIP care păstrează directoarele și resursele proiectului.

Pentru proiecte cu multe fișiere, recomandă ZIP. Proiectul trebuie să conțină un fișier HTML principal; aplicația selectează automat `index.html`, dacă există.

La import sunt verificate referințele locale din HTML și CSS. Fișierele externe pot necesita conexiune la internet. Verificarea este orientativă și nu înlocuiește testarea în previzualizare.

Butonul **Încarcă exemplul VALMEX** importă proiectul demonstrativ `exemple/valmex_film_v2.html`.

## 3. Previzualizarea proiectului

1. Deschide un proiect.
2. Apasă **Rulează proiectul**.
3. Folosește redarea, oprirea, reîncărcarea și ecranul complet.
4. Pentru proiectele care au un control temporal HTML de tip range, glisorul Timeline poate deplasa animația.
5. Schimbă formatul de previzualizare din selectorul de format.

Proiectele importate rulează într-un iframe izolat. Importă și rulează numai fișiere HTML în care ai încredere.

## 4. Export video

Butonul **Exportă videoclipul** este activ numai când aplicația detectează în fișierul principal un mecanism propriu de înregistrare bazat pe `MediaRecorder`, `captureStream()` și un buton compatibil (`#rec`, `#record`, `#export` sau `data-vs-export`).

În această situație, Video Studio transmite comanda către proiect, preia fișierul video rezultat și îl descarcă. Exportul este salvat și în istoricul local.

**Important:** formatul rezultat depinde de suportul browserului și de motorul proiectului. Proiectul demonstrativ poate genera MP4 în browsere compatibile sau WebM ca alternativă. Această versiune nu include încă un convertor universal WebM → MP4 și nu poate exporta automat orice pagină HTML ca video.

## 5. Biblioteca media

Încarcă imagini, SVG, videoclipuri și fișiere audio. Poți atribui un director/categorie, căuta, descărca sau șterge materialele.

Biblioteca media este o zonă de stocare locală. Materialele nu sunt trimise automat către server și nu sunt incluse automat în proiectele HTML importate.

## 6. Salvarea și arhivarea proiectelor

Proiectele și materialele se salvează în IndexedDB în browserul și dispozitivul pe care lucrezi.

Recomandări:
- Descarcă periodic fiecare proiect prin butonul ZIP.
- Păstrează separat arhivele originale pe calculator sau în cloud.
- Nu șterge datele browserului înainte să arhivezi proiectele și materialele importante.
- Stocarea locală nu sincronizează automat proiectele între telefon, tabletă și calculator.

## 7. Limitări cunoscute ale acestei versiuni

- Timeline-ul controlează un slider de animație detectat în proiect; nu este încă un editor multitrack cu piste video/audio.
- Exportul central necesită un recorder integrat în proiectul HTML.
- Nu există încă transcoding universal în MP4, montaj multitrack sau sincronizare cloud.
- Fișierele mari pot depăși spațiul disponibil în browser, mai ales pe dispozitive mobile.
- Testarea finală trebuie făcută în browserul în care aplicația va fi utilizată.

## 8. Structura repository

```
Crm/video-studio/
├── index.html
├── CITESTE.md
├── assets/
│   ├── app.js
│   └── app.css
└── exemple/
    └── valmex_film_v2.html
```
