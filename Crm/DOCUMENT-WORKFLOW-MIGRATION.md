# VALMEX CRM — Flux integrat de generare a documentelor

Status: implementare în `main`; verificarea în browser cu sesiune autentificată rămâne necesară.

## Arhitectură activă

Nu există o pagină autonomă `Crm/documente.html` în arborele curent al proiectului și fluxurile operaționale nu trebuie să o deschidă sau să depindă de ea.

Generarea folosește componenta comună:
- `components/document-center.js` — încarcă dependențele și montează componenta într-un Shadow DOM.
- `components/document-center-template.js` — furnizează markup-ul și stilurile componentei; nu se mai face fetch pentru un fișier HTML separat.
- `components/document-center-runtime.js` — gestionează selectorul de documente, formularele, PDF-urile, scanarea, arhivarea și confirmarea rezultatului.

Șablonul vechi `components/document-center-template.html`, care conținea pagina completă a registrului, a fost eliminat. În modul integrat se afișează doar:
1. alegerea tipului de document;
2. selectarea proiectului, când fluxul pornește din Oferte;
3. formularul sau acțiunea documentului;
4. confirmarea generării și atașării, cu clientul, proiectul și documentul identificat.

## Flux din Oferte

1. Oferta transmite clientul și toate proiectele asociate.
2. Lista proiectelor se construiește din `quotations.project_id` și relațiile `quotation_projects`.
3. Utilizatorul alege tipul documentului.
4. Apare selectorul de proiect chiar și când oferta are un singur proiect; pentru două sau mai multe proiecte, se poate alege explicit destinația.
5. După selectare, componenta încarcă datele proiectului și pornește operația cerută.
6. PDF-ul sau fișierul este arhivat în dosarul proiectului selectat. Confirmarea de succes se afișează numai după ce arhivarea a fost confirmată.

## Flux din Fișa proiectului

Fișa proiectului transmite clientul și proiectul deja deschis. Componenta nu cere o selecție redundantă a proiectului: utilizatorul alege documentul, apoi urmează formularul sau acțiunea de generare. Butonul de închidere revine la fișa proiectului.

## Păstrarea funcționalităților

- Se păstrează tabelele, relațiile, datele existente, politicile RLS și căile de stocare Supabase.
- Se păstrează verificările separate pentru documente, finanțe, oferte și garanții.
- Se păstrează numerotarea documentelor, PDF branding-ul VALMEX, arhivarea, previzualizarea, descărcarea, imprimarea și scanarea.
- Documentele generate sunt legate de `client_id` și de `project_id` selectat; selectarea unui proiect pentru o ofertă comună nu presupune atașarea automată la toate proiectele.
- Pentru contracte, devize și acte de predare, oferta acceptată se selectează în contextul proiectului ales.
- Erorile de generare sau arhivare trebuie raportate ca eșec; interfața nu trebuie să confirme atașarea dacă salvarea nu a fost verificată.

## Fișiere actualizate

- `Crm/components/document-center.js`
- `Crm/components/document-center-template.js`
- `Crm/components/document-center-runtime.js`
- `Crm/oferte.html`
- `Crm/fisa-proiect.html`

Fișierul vechi `components/document-center-template.html` a fost eliminat după mutarea template-ului în componenta JavaScript. Nu există o rută activă către `documente.html`.

## Verificări

Verificările statice trebuie să confirme:
- parsarea JavaScript-ului loaderului, runtime-ului și template-ului;
- parsarea scripturilor inline din Oferte și Fișa proiectului;
- existența tuturor ID-urilor folosite de runtime în template;
- absența referințelor active către `documente.html` și `document-center-template.html`;
- acoperirea atât a proiectului principal, cât și a relațiilor suplimentare `quotation_projects`.

Testarea vizuală și funcțională autentificată rămâne obligatorie pe desktop și tabletă/telefon: alegere document, oferte cu 1/2/3 proiecte, generarea fiecărui tip, atașarea la proiectul ales, mesajele de succes/eșec, scanare, previzualizare, descărcare și imprimare. Verificarea codului publicat nu înlocuiește această testare.
