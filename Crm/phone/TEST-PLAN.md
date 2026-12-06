# Plan de testare — Telefonie VALMEX CRM

Mediu: branch de test, fără integrare Moldcell activă.  
Toate apelurile din interfață sunt simulate local; nu se apelează numere reale.

## A. Teste demo în interfață

1. Introducere număr prin tastatură și prin tastele dispozitivului.
2. Validare: număr gol sau prea scurt nu pornește apelul.
3. Apel efectuat: apare fereastra de apel, cronometrul pornește, închiderea adaugă intrarea în istoricul demo.
4. Apel primit: apare starea „Apel primit”; răspunsul pornește cronometrul convorbirii.
5. Apel primit fără răspuns: închiderea înregistrează „Nepreluat” și durata 00:00.
6. Minimizare și redeschidere: fereastra apelului rămâne accesibilă.
7. Apeluri simultane: pot exista maximum cinci sesiuni active/în așteptare; a șasea este refuzată cu mesaj.
8. Închiderea unui apel din listă nu închide celelalte apeluri.
9. Istoricul demo poate fi șters local; operația nu șterge date din CRM.

## B. Separarea istoricului demo de istoricul CRM

- Istoricul demo rămâne în tabelul de test local.
- Istoricul CRM sincronizat are propriul tabel și propriul status.
- Scriptul de demo nu mai suprascrie rândurile istoricului CRM la fiecare secundă.
- Datele CRM sunt citite exclusiv prin clientul autentificat și filtrate de RLS.
- Înregistrările PBX nu sunt accesate din browser prin URL-uri externe în acest stadiu.

## C. Teste UI după autentificare (manual, necesită browser)

1. Administratorul vede panoul de asociere PBX.
2. Angajatul cu `phone.access` vede modulul, dar nu panoul de asociere.
3. Angajatul fără `phone.access` primește mesajul „Acces nepermis”.
4. Panoul persistent din dashboard se afișează numai utilizatorilor cu drept de telefonie.
5. Modulul Telefonie se deschide în containerul CRM și nu înlocuiește pagina principală.
6. Layout-ul este verificat pe mobil, tabletă și desktop.
7. Navigarea în alte module nu elimină widgetul persistent.

## D. Notificări telefonice — numai după aprobarea migrării

1. Apel primit: feed CRM și FCM sunt direcționate către angajatul PBX asociat și/sau responsabilul clientului.
2. Fără asociere de angajat și fără responsabil client: fallback către administratorii activi.
3. Angajatul primește push numai dacă administratorul i-a activat categoria `phone` în permisiunile FCM.
4. Preferința personală `phone=false` sau `push_enabled=false` oprește FCM pentru acel utilizator.
5. Evenimentele duplicate nu trebuie să creeze notificări duplicate în feed.
6. Maparea `HISTORY` urmează documentația oficială Moldcell: `cmd=history`, `status=Missed/Success/Cancel/Busy/NotAvailable/NotAllowed/NotFound`, `type=in/out`, `phone`, `user`, `ext`, `start`, `duration`. Rămâne necesară validarea cu un callback real din contul VALMEX.
7. Dacă Firebase nu este configurat sau livrarea FCM eșuează, callback-ul PBX trebuie să poată salva evenimentul în CRM.

## E. Teste de integrare — numai după aprobarea migrării

- Administrator versus doi angajați cu permisiuni diferite.
- RLS pentru apeluri, mapări PBX, evenimente și înregistrări.
- Realtime INSERT/UPDATE cu verificarea vizibilității fiecărui cont.
- Deduplicarea callback-urilor și notificărilor.
- Numere necunoscute, clienți multipli cu același număr și mapări PBX duplicate.
- Link-uri și fișiere audio doar prin mecanism privat autorizat.

## F. Rezultatul verificării automate curente

- Sintaxa JavaScript verificată pentru `phone-widget.js`, `phone-history-ui.js`, `phone-data.js`, `phone-settings-ui.js`, `phone-provider.js` și `phone-dock.js`: fără erori de parsare.
- Scriptul inline din `index.html`: fără erori de parsare.
- Testele de browser reale nu au fost rulate în această sesiune.
- Schema telefoniei nu există încă în Supabase; testele RLS și Realtime pentru noile tabele sunt în așteptare.
- Nu s-a făcut deploy, nu s-a aplicat SQL și nu s-a activat Moldcell.
