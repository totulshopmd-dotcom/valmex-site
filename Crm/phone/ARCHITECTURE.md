# VALMEX Telefonie — arhitectură și plan de implementare

**Status:** fundație tehnică / document de proiectare  
**Branch:** `feature/valmex-telefonie-foundation`  
**Data:** 2026-12-06

## 1. Obiectiv

Integrarea telefoniei Moldcell Virtual PBX în CRM-ul VALMEX, cu interfață proprie în browser, istoric comun, înregistrări audio private și suport pentru până la 5 apeluri simultane (capacitate care trebuie validată contractual și prin test).

Configurația agreată:
- Număr principal: `+373 780 26212` (Moldcell).
- Apelare și răspuns din browserul CRM.
- Apeluri primite și efectuate.
- Înregistrare automată pentru ambele direcții, conform setărilor și condițiilor legale.
- 5 apeluri simultane solicitate.
- Telefonie persistentă în timpul navigării prin CRM.
- Interfață minimizată automat în colțul din dreapta sus, cu revenire la fereastra mare și buton de închidere a apelului.

## 2. Principii de arhitectură

1. **Moldcell rămâne infrastructura de telefonie.** VALMEX nu implementează propria centrală PBX.
2. **CRM-ul controlează interfața.** Apelarea, răspunsul, starea apelului și asocierea cu clientul se afișează în interfața VALMEX.
3. **Sesiunea telefonică este persistentă.** Componenta de telefonie trebuie montată în shell-ul CRM, în afara containerului de pagină care se schimbă la navigare.
4. **GitHub păstrează codul, nu datele operaționale.** Nu se salvează în repository înregistrări audio, tokenuri, parole, chei sau date ale apelurilor.
5. **Supabase păstrează datele CRM și metadatele apelurilor.** Fișierele audio se păstrează într-un bucket privat Supabase Storage sau într-o arhivă privată compatibilă, în funcție de metoda de export oferită de Moldcell.
6. **Accesul este verificat pe server.** Nici cheia service_role, nici credențialele PBX nu ajung în browser.
7. **Integrarea se livrează separat.** Nu se modifică shell-ul CRM principal și nu se activează în producție până la finalizarea testelor și aprobarea integrării.

## 3. Componente

### Frontend — GitHub

Structură propusă, fără a modifica încă paginile existente:

```
Crm/
  phone/
    index.html                 # interfața de test / laborator
    phone-shell.js             # inițializare și stare persistentă
    phone-widget.js            # fereastra mare și widgetul minimizat
    phone-widget.css           # stiluri desktop/tabletă/mobil
    phone-session.js            # manager WebRTC/SIP după SDK-ul Moldcell
    phone-events.js             # evenimente și sincronizare UI
    phone-api.js                # client către backend-ul VALMEX
    phone-settings.js           # setări și preferințe UI
supabase/
  functions/
    valmex-phone-webhook/       # evenimente PBX către backend
    valmex-phone-session/       # sesiune/token temporar pentru browser
    valmex-phone-recordings/    # import/metadata/acces controlat audio
```

Numele și numărul final de funcții se confirmă după documentația API Moldcell. Nu se creează endpoint-uri speculative.

### Backend — Supabase

Proiect Supabase identificat în conexiunea existentă:
- Proiect: `Valmex.md/angajati`
- Ref: `qejnbbzhpvfjeqzwotwt`
- Regiune: `eu-west-1`

Roluri:
- verifică identitatea utilizatorului CRM;
- emite numai tokenuri de sesiune cu durată scurtă, dacă integrarea PBX permite;
- validează semnătura și sursa webhook-urilor;
- normalizează evenimentele PBX;
- salvează metadatele apelurilor;
- importă sau referențiază înregistrările audio;
- emite evenimente către interfața CRM.

### Stocare audio

Bucket recomandat: `valmex-call-recordings`, privat.

Reguli:
- fără URL public;
- acces doar prin utilizator autentificat și verificare de rol/proprietate;
- linkuri semnate cu expirare scurtă pentru redare/descărcare;
- cale organizată pe an/lună/ID apel, fără nume sau numere de telefon în calea publică;
- metadate în baza de date, fișierul audio în Storage;
- politică de retenție stabilită înainte de activare.

Dacă Moldcell nu oferă export automat al fișierelor sau webhook cu link securizat, arhivarea în Supabase nu se activează până la identificarea unei metode suportate.

## 4. Model de date propus — nu este încă migrare SQL

### `phone_calls`
- `id` UUID
- `provider_call_id` text, unic per furnizor
- `direction` incoming / outgoing
- `from_number`, `to_number`
- `contact_id` nullable, referință către contactul CRM existent după confirmarea schemei
- `employee_id` nullable, referință către profilul existent
- `status` ringing / active / answered / missed / rejected / completed / failed
- `started_at`, `answered_at`, `ended_at`
- `duration_seconds`
- `recording_status` pending / available / unavailable / failed
- `created_at`, `updated_at`

### `phone_recordings`
- `id` UUID
- `call_id` referință către `phone_calls`
- `storage_bucket`, `storage_path`
- `mime_type`, `file_size_bytes`, `duration_seconds`
- `retention_until`
- `created_at`

### `phone_provider_events`
- `id` UUID
- `provider_event_id` text, unic dacă furnizorul oferă ID
- `provider_call_id`
- `event_type`
- `received_at`
- `processed_at`
- `processing_status`
- payload minim necesar, fără secrete și fără date excesive.

Tabelele de mai sus sunt o schiță. Înainte de migrare se verifică schema actuală pentru contacte, profiluri, roluri, politici RLS și convențiile de audit, astfel încât să nu se creeze tabele sau relații duplicate.

## 5. Telefonie persistentă și navigare CRM

Componenta telefonică va fi atașată shell-ului comun al CRM-ului, nu paginii individuale.

Stări UI:
- **Expanded:** fereastra telefonică mare, peste conținutul CRM.
- **Minimized:** widget fix în colțul din dreapta sus, peste paginile CRM.
- **In-call minimized:** afișează clientul/numărul, durata și starea apelului; buton „Revenire” și buton „Închide apel”.
- **Idle minimized:** buton compact pentru redeschiderea tastaturii telefonice.
- **Reconnecting:** indicator vizibil când conexiunea WebRTC se restabilește.

Navigarea între Oferte, Proiecte, Contacte etc. nu trebuie să demonteze managerul sesiunii, să oprească microfonul sau să închidă apelul. Pe mobil și tabletă, widgetul și fereastra mare se adaptează ecranului.

Butonul „Închide apel” încheie apelul, nu doar ascunde fereastra. Închiderea ferestrei nu trebuie confundată cu terminarea apelului.

Reîncărcarea completă a browserului sau pierderea rețelei poate întrerupe WebRTC; nu se promite continuitate în aceste situații. Se implementează reconectare controlată și reconciliere cu starea PBX.

## 6. Fluxuri de apel

### Apel primit
1. PBX notifică backend-ul despre apelul nou.
2. Backend-ul verifică sursa evenimentului și înregistrează apelul.
3. CRM primește evenimentul în timp real.
4. Interfața afișează apelul primit și contactul identificat, dacă există.
5. Apelul este distribuit conform regulilor PBX.
6. La încheiere, backend-ul actualizează durata, rezultatul și înregistrarea.

### Apel efectuat
1. Angajatul inițiază apelul din contact sau tastatură.
2. Backend-ul verifică permisiunile și obține datele de sesiune necesare.
3. Browserul stabilește conexiunea folosind SDK-ul/metoda oficială Moldcell.
4. Evenimentele apelului actualizează istoricul.
5. Înregistrarea este preluată prin mecanismul oficial oferit de PBX.

## 7. Securitate și confidențialitate

- RLS activ pentru toate tabelele noi din schema expusă.
- Politici diferențiate: administrator, angajat, acces la apelurile proprii/alocate, conform regulii operaționale aprobate.
- Webhook-urile verifică semnătura sau secretul furnizorului și protecția anti-replay.
- Credințialele PBX și cheile service_role rămân exclusiv în secretele Edge Functions.
- Nu se expun înregistrări audio prin bucket public.
- Accesul la redare/descărcare este jurnalizat.
- Informarea interlocutorilor și retenția înregistrărilor se configurează conform cerințelor legale aplicabile.
- Nu se înregistrează apeluri în medii de test cu clienți reali fără aprobările necesare.

## 8. Testare și criterii de acceptare

1. Apel primit către numărul VALMEX.
2. Apel efectuat din contact și din tastatura CRM.
3. Apel pierdut și notificare de revenire.
4. Minim 5 apeluri simultane, testate cu conturi/dispozitive distincte.
5. Navigare între pagini fără întreruperea apelului.
6. Minimizare automată, revenire și închidere explicită a apelului.
7. Redare audio numai pentru utilizatorii autorizați.
8. Izolare între angajați și acces complet administrator.
9. Reconciliere după refresh/reconectare.
10. Teste desktop, tabletă și mobil.

## 9. Etape de livrare

- Etapa 0 — verificare documentație și credențiale Moldcell; identificare SDK/API, webhook-uri, limite și metoda de acces la înregistrări.
- Etapa 1 — schelet frontend și manager persistent, fără apeluri reale.
- Etapa 2 — backend și model de date, după auditul schemei și aprobarea migrației.
- Etapa 3 — conectare PBX în mediu de test.
- Etapa 4 — înregistrări audio private și reguli de retenție.
- Etapa 5 — test simultan, permisiuni și testare responsive.
- Etapa 6 — integrare controlată în shell-ul CRM principal.

## 10. Elemente încă necesare de la Moldcell

- Documentația tehnică exactă pentru Virtual PBX API.
- SDK/URL-uri și parametrii WebRTC/SIP pentru browser.
- Metoda de autentificare și durata tokenurilor de client.
- Formatul webhook-urilor și metoda de verificare a semnăturii.
- API sau mecanism pentru accesul automat la fișierele înregistrate.
- Confirmarea celor 5 canale simultane pentru numărul și abonamentul VALMEX.
- Politica de retenție, export și ștergere a înregistrărilor.

**Notă:** aprobarea arhitecturii nu înseamnă că apelurile reale sau înregistrarea automată sunt deja implementate. Acest document fixează structura și condițiile de acceptare; conectarea efectivă începe după verificarea interfețelor oficiale Moldcell.


## 11. Verificare documentației oficiale Moldcell — 06.12.2026

Documentație consultată:
- Moldcell Virtual PBX — REST API VPBX (CRM), document PDF oficial: https://wiki.pbx.moldcell.md/eng/_media/crm_rest_api.pdf
- Moldcell Virtual PBX — WebRTC pentru amoCRM: https://wiki.pbx.moldcell.md/rom/amocrm_webrtc
- Moldcell Virtual PBX — Softphones: https://wiki.pbx.moldcell.md/eng/sidebar
- Pagina comercială Virtual PBX: https://moldcell.md/rom/pbx

### 11.1 API REST confirmat

Documentația REST API descrie integrare bidirecțională prin HTTPS:
- PBX -> CRM: solicitări POST către un endpoint configurat în PBX, cu `crm_token`.
- CRM -> PBX: cereri către `https://{domain}/crmapi/v1/{endpoint}`, autentificate prin header `X-API-KEY`.
- Cheile sunt obținute în procesul de configurare a integrării și trebuie păstrate numai în secretele backend.

### 11.2 Evenimente PBX către CRM

Comanda `event` transmite notificări pentru:
- `INCOMING`
- `ACCEPTED`
- `COMPLETED`
- `CANCELLED`
- `OUTGOING`
- `TRANSFERRED`

Datele includ `callid`, `phone`, `user`, `direction` și, după caz, `diversion`, `ext`, `groupRealName`, `second_callid`.

Comanda `history` este trimisă după apel și poate include direcția, utilizatorul PBX, numărul clientului, începutul apelului, durata, statusul, ID-ul unic și linkul către înregistrare.

Comanda `contact` permite PBX să solicite numele clientului și angajatul responsabil după numărul de telefon. Acest lucru poate susține afișarea automată a fișei clientului și rutarea apelului către responsabil, dacă opțiunea este activată în cont.

### 11.3 Istoric și înregistrări

Sunt documentate:
- `GET /crmapi/v1/history/json` — istoricul apelurilor externe;
- `GET /crmapi/v1/history/csv` — istoricul extern CSV;
- `GET /crmapi/v1/history/inner/json` — istoricul apelurilor interne;
- `GET /crmapi/v1/record` — setările înregistrării apelurilor.

Istoricul poate furniza ID-ul apelului, tipul, statusul, numărul clientului, angajatul, data, durata, timpul de așteptare și câmpul `record` cu linkul înregistrării, când este disponibil.

**Consecință arhitecturală:** nu trebuie presupus că toate fișierele audio vor fi transferate automat în Supabase. Documentația confirmă existența unui link de înregistrare în datele de istoric, dar nu confirmă în materialul verificat un API public de export binar sau webhook separat pentru fișierul audio. În prima versiune putem păstra metadatele și linkul furnizorului; importul în bucket privat se implementează doar după verificarea accesului, autentificării, expirării și permisiunilor acelui link.

### 11.4 Apelare click-to-call prin REST API

Endpoint confirmat: `POST /crmapi/v1/makecall`.

Parametri:
- `phone` — numărul clientului, obligatoriu;
- `user` — utilizatorul sau extensia angajatului, obligatoriu;
- `clid` — numărul de ieșire, opțional;
- `show_phone` — opțional.

**Limitare esențială:** descrierea Moldcell precizează că PBX apelează mai întâi telefonul angajatului și apoi conectează angajatul cu clientul. Prin urmare, acest endpoint permite click-to-call din CRM, dar nu demonstrează apelare audio directă în browser.

### 11.5 WebRTC — ce este confirmat și ce nu

Moldcell documentează WebRTC pentru integrarea amoCRM:
- apeluri primite și efectuate în interfața CRM;
- răspuns din widget;
- tastatură pentru numere nesalvate;
- transfer către alt angajat sau număr extern;
- fereastră cu controlul apelului;
- funcționare în browsere suportate și cu microfon/căști;
- maparea utilizatorilor CRM cu utilizatorii PBX.

Acest lucru demonstrează că infrastructura Moldcell are suport WebRTC într-o integrare CRM. **Nu am identificat în documentația publică examinată un SDK JavaScript public, un protocol de autentificare pentru integrare personalizată sau un API WebSocket documentat pentru un widget independent.** Nu vom copia sau reproduce mecanismul intern amoCRM și nu vom inventa endpoint-uri/parametri.

Moldcell documentează separat softphone/Communicator pentru desktop și clienți SIP externi. Aceasta este o alternativă validă dacă accesul la WebRTC personalizat nu este oferit.

### 11.6 Capacitatea de apeluri simultane

Pagina comercială Moldcell descrie număr virtual multicanal și rutarea apelurilor către angajați. Nu am găsit o confirmare contractuală clară că abonamentul VALMEX actual permite exact cinci conversații simultane în condițiile dorite. Numărul de canale, licențele și eventualele limite trebuie confirmate de Moldcell.

### 11.7 Decizia tehnică actualizată

Ordinea recomandată:
1. Implementăm integrarea REST în backend pentru evenimente, istoricul apelurilor, contact lookup și click-to-call.
2. Construim widgetul persistent VALMEX și conectăm stările lui la evenimentele PBX.
3. Pentru audio în browser, cerem Moldcell acces/documentație pentru WebRTC custom sau confirmarea că integrarea WebRTC poate fi activată pentru un CRM propriu.
4. Dacă nu există suport oficial pentru WebRTC custom, folosim Communicator/softphone sau click-to-call cu telefonul/extensia angajatului, fără a promite audio în browser.
5. Înregistrările: păstrăm linkul furnizorului inițial; arhivarea în Supabase se face doar după verificarea unei metode oficiale de preluare.

### 11.8 Întrebări concrete pentru Moldcell

1. Este disponibilă integrarea WebRTC pentru un CRM dezvoltat intern, nu doar amoCRM/Bitrix24?
2. Există SDK JavaScript, documentație SIP over WebSocket sau un pachet oficial pentru browser?
3. Ce domenii/origini trebuie autorizate și ce metodă de autentificare folosește widgetul?
4. Poate fi activat WebRTC pentru fiecare utilizator/extensie PBX?
5. Poate fi folosit simultan din mai multe sesiuni CRM și care este limita pe utilizator?
6. Abonamentul și numărul VALMEX permit minimum cinci apeluri externe simultane?
7. Linkurile de înregistrare din `history` sunt permanente, semnate sau expirabile? Pot fi descărcate automat prin API?
8. Există webhook-uri pentru evenimentele apelurilor în timp real și care este mecanismul de retry/semnare?
9. Ce condiții de stocare, retenție și acces la înregistrări se aplică?

**Surse oficiale:** REST API VPBX (CRM), capitolele 1–6, 11 și 17; ghidul Moldcell WebRTC pentru amoCRM; pagina comercială Virtual PBX. Concluziile de mai sus disting funcțiile descrise explicit de funcțiile care necesită confirmare de la operator.

## 12. Cercetare comparativă — integrare independentă de operator

Data verificării: 06.12.2026. Scopul este să alegem un model tehnic reutilizabil pentru mai mulți operatori, fără să presupunem că un singur SDK funcționează cu orice centrală.

### 12.1 Modele existente pe piață

| Soluție | Model de integrare documentat | Principiu preluabil |
|---|---|---|
| Moldcell Virtual PBX | REST API bidirecțional, evenimente către CRM, istoric, click-to-call; WebRTC documentat pentru amoCRM | Primul conector VALMEX |
| Zadarma | API REST + webhook-uri; widget WebRTC propriu cu cheie temporară generată pe server | Widget audio furnizor-specific și token securizat |
| 3CX | Integrare CRM prin API REST și șabloane configurabile; lookup contacte, creare contacte, call journaling | Contract comun PBX–CRM |
| Asterisk | PBX configurabil cu PJSIP WebSocket și WebRTC pentru browser | Opțiune SIP/WebRTC dacă va fi necesar un gateway controlat de VALMEX |
| CloudTalk | API și integrare CRM; click-to-call prin aplicația desktop/legături de apel | Click-to-call nu înseamnă automat audio în browser |

Surse:
- Zadarma CRM + WebRTC widget: https://zadarma.com/en/support/instructions/crm-zadarma/
- Zadarma API: https://zadarma.com/en/support/api/
- 3CX CRM Integration Wizard: https://www.3cx.com/docs/crm-integration/
- 3CX CRM integrations: https://www.3cx.com/docs/crm-integration-guides/
- Asterisk WebRTC: https://docs.asterisk.org/Configuration/WebRTC/Configuring-Asterisk-for-WebRTC-Clients/
- CloudTalk click-to-call: https://www.cloudtalk.io/click-to-call/

### 12.2 Concluzie despre compatibilitatea internațională

Integrarea CRM poate fi proiectată independent de țară, dar conexiunea audio nu este universală. Operatorii diferă prin API și evenimente, autentificare, disponibilitatea SDK-ului WebRTC, SIP over WebSocket sau SDK proprietar, rutare și extensii, acces la înregistrări, număr de canale simultane și restricții comerciale/naționale.

Prin urmare, VALMEX va avea un nucleu comun și adaptoare separate pentru fiecare furnizor. Nu vom construi un singur widget care pretinde că poate apela prin orice operator fără conectorul specific.

### 12.3 Arhitectura recomandată: nucleu comun + adaptoare

VALMEX CRM Phone UI
→ VALMEX Phone Core (contacte, permisiuni, stare apel, istoric, înregistrări, notificări, concurență, audit)
→ Provider Adapter Interface
→ Moldcell Adapter / Zadarma Adapter (viitor) / 3CX Adapter (viitor) / SIP-Asterisk Adapter (viitor)
→ PBX / WebRTC / SIP al furnizorului

Nucleul CRM nu trebuie să cunoască endpoint-urile specifice Moldcell sau Zadarma. Fiecare adaptor traduce protocolul furnizorului în evenimentele interne VALMEX.

### 12.4 Contract intern comun pentru adaptoare

Fiecare adaptor va implementa, numai când furnizorul oferă funcția:
- initializeSession(user) — pregătește sesiunea audio și autentificarea;
- startCall(number, options) — inițiază apelul;
- answerCall(callId) — răspunde;
- hangup(callId) — încheie apelul;
- mute(callId, muted) — activează/dezactivează microfonul;
- sendDtmf(callId, digits) — transmite taste DTMF;
- transferCall(callId, destination) — transferă apelul;
- normalizeEvent(payload) — convertește evenimentul furnizorului în modelul intern;
- getCallHistory(filters) — citește istoricul;
- getRecording(callId) — returnează un link sau un flux audio doar dacă API-ul oficial permite.

Metodele nesuportate trebuie declarate ca indisponibile; nu se simulează succesul și nu se afișează controale funcționale false.

### 12.5 Model intern normalizat al apelului

Câmpuri standard:
- provider, provider_call_id;
- direction: inbound / outbound / internal;
- from_number, to_number;
- employee_id, contact_id;
- state: ringing / alerting / active / held / completed / missed / rejected / failed;
- started_at, answered_at, ended_at;
- duration_seconds;
- recording_state: pending / available / unavailable / failed;
- recording_reference — referință privată, nu URL public;
- raw_event_reference — referință către evenimentul original minimizat pentru audit.

Se păstrează ID-ul furnizorului pentru deduplicare și reconciliere. Evenimentele pot sosi în ordine diferită sau pot fi repetate; procesarea trebuie să fie idempotentă.

### 12.6 Ce construim acum fără acces Moldcell

1. Interfața telefonică persistentă în CRM, în mod demo fără apeluri reale.
2. Modelul comun de apel și stările UI.
3. Tastatura, lista apelurilor recente și afișarea contactului asociat.
4. Managerul de sesiune separat de paginile CRM, pregătit pentru adaptor audio.
5. Interfața JavaScript/TypeScript a adaptorului și adaptor mock pentru testare.
6. Structura pentru permisiuni, evenimente și istoric, după auditul schemei existente.
7. Teste pentru cinci apeluri simulate simultan, navigare între pagini și reconectare.
8. Setări furnizor: Moldcell selectat, dar neconectat până la primirea datelor.

Nu se activează încă apeluri reale, migrații de producție, import audio sau acces la microfon în producție.

### 12.7 Ce rămâne specific operatorului

Pentru Moldcell trebuie completate doar datele și mecanismele confirmate oficial: URL-uri, chei, tokenuri, maparea utilizatorilor/extensiilor, endpoint-ul de evenimente, metoda WebRTC/SIP și accesul la înregistrări. Dacă Moldcell oferă SDK-ul WebRTC, adaptorul îl va folosi. Dacă nu, vom activa numai varianta oficial suportată (Communicator/softphone sau click-to-call), fără să compromitem nucleul CRM.


## 13. Stadiul implementării — laborator UI

Au fost adăugate pe branch-ul de dezvoltare:
- `Crm/phone/index.html` — laboratorul de telefonie;
- `Crm/phone/phone-widget.css` — interfață responsive;
- `Crm/phone/phone-widget.js` — manager local de sesiuni demo;
- legătură „Telefonie” în dashboard, lângă modulul Chat;
- verificare sesiune Supabase și profil activ înainte de afișarea paginii.

Funcții demonstrabile în laborator:
- tastatură numerică și inițiere apel demo;
- simulare apel primit și răspuns;
- încheiere apel și înregistrare în istoricul local al sesiunii;
- listă de apeluri active și limită de cinci sesiuni simulate;
- fereastră de apel și widget minimizat;
- layout desktop, tabletă și mobil.

Limitări cunoscute ale acestei etape:
- datele demo există doar în memoria paginii și dispar la reîncărcare;
- butonul de mut și controalele audio sunt doar vizuale în demo;
- nu există conexiune audio, webhook, import istoric sau fișiere de înregistrare reale;
- pagina este pe branch-ul de dezvoltare și nu este încă integrată în producție.

Următoarea etapă: auditarea permisiunilor CRM și a schemei Supabase, apoi proiectarea modelului de date și a Edge Functions fără a introduce credențiale PBX în frontend.


## 14. Audit efectiv al proiectului Supabase — 06.12.2026

Audit efectuat în proiectul conectat `qejnbbzhpvfjeqzwotwt`. Au fost executate doar interogări de citire; nu s-au creat/alterat tabele, politici, funcții, bucket-uri sau secrete.

### 14.1 Structuri reutilizabile confirmate

- `profiles`: profilurile utilizatorilor, cu `id`, `full_name`, `role`, `active`.
- `employee_permissions`: permisiuni individuale cu `employee_id`, `permission_key`, `granted`.
- `clients`: registrul unic de clienți, cu număr de telefon, nume, responsabil și status.
- `activities`: jurnalul activităților CRM asociabile unui client și unui angajat.
- `crm_notifications`: notificări individuale, cu destinatar, tip, text, payload, URL și marcaj de citire.
- `crm_fcm_devices`: dispozitive FCM înregistrate pentru utilizatori.

Tabelele relevante enumerate mai sus au RLS activ. Sistemul are funcțiile `current_user_role()` și `has_crm_permission(text)`; administratorul primește acces complet prin funcția existentă, iar angajații sunt verificați prin `employee_permissions`.

### 14.2 Stocare existentă

Bucket-uri private identificate:
- `valmex-chat`
- `valmex-clienti`
- `valmex-internal`
- `valmex-profile-photos`

Bucket-ul public existent este pentru activele Auto Tracker, nu pentru documente sau audio confidențial. Recomandarea rămâne un bucket distinct `valmex-call-recordings`, privat, cu politici separate. Nu am creat bucket-ul.

### 14.3 Infrastructură existentă

- Notificările CRM sunt deja persistate și legate de destinatar.
- FCM este deja integrat prin funcții Edge dedicate.
- Există funcții Edge active pentru chat, lead intake, notificări și administrare angajați.
- Nu există tabele de apeluri, evenimente PBX sau înregistrări telefonice.
- Nu a fost identificat un conector Moldcell deja instalat în Edge Functions.

### 14.4 Consecințe pentru modelul telefoniei

Nu se creează:
- tabele noi pentru contacte sau profiluri;
- un al doilea registru de notificări;
- un al doilea sistem de roluri.

Modelul de date propus se limitează la:
1. `phone_calls` — registrul normalizat al apelurilor și legăturile către `clients` / `profiles`;
2. `phone_provider_events` — inbox idempotent pentru evenimente PBX și reconciliere;
3. `phone_recordings` — metadate și cale privată către fișier, fără URL public;
4. opțional `phone_provider_users` — maparea profilului CRM către extensia/login-ul Moldcell, dacă nu există deja o mapare în configurarea PBX.

Cheile API Moldcell, tokenul PBX și orice secret webhook rămân în secretele Edge Functions. Nu se salvează în tabele accesibile frontendului.

### 14.5 Permisiune CRM

A fost adăugată în branch permisiunea UI `phone.access`:
- înregistrare în `Crm/modules/module-registry.js`;
- mapare în `Crm/services/permissions.js`;
- shortcut-ul dashboard folosește `phone.access`;
- pagina telefoniei verifică profilul activ și, pentru angajați, permisiunea individuală.

Administratorul păstrează accesul conform funcției existente. Angajații nu primesc automat permisiunea nouă; aceasta trebuie acordată explicit prin administrarea permisiunilor. Nicio înregistrare de permisiune nu a fost adăugată direct în baza de date.

### 14.6 Următorul pas tehnic

Înainte de orice migrare pe baza live:
- definim exact cine poate vedea toate apelurile și cine doar apelurile proprii/alocate;
- stabilim dacă angajații pot asculta/descărca înregistrări și ce roluri au acest drept;
- pregătim SQL-ul de migrare și politicile RLS folosind funcțiile de autorizare deja existente;
- verificăm compatibilitatea Data API pentru tabele noi, deoarece Supabase a schimbat implicit expunerea tabelelor noi;
- abia după aprobarea explicită se aplică schema și se verifică prin interogări și advisors.

**Rezultat:** auditul confirmă că proiectul are deja infrastructura necesară pentru autentificare, permisiuni, notificări și asocierea cu clienții. Lipsesc doar structurile specifice telefoniei și integrarea oficială Moldcell.


## 15. Fundația CRM fără activare Moldcell — 06.12.2026

Au fost adăugate pe branch, fără publicare în producție:
- `Crm/phone/phone-data.js` — acces la istoricul telefonic prin sesiunea Supabase existentă, identificare client după număr, profiluri active, abonare Realtime și operații de mapare PBX;
- `Crm/phone/phone-provider.js` — contract neutru pentru adaptorul unui furnizor. Nu conține endpoint-uri sau metode Moldcell presupuse;
- `Crm/phone/phone-history-ui.js` — încărcare istoric din baza CRM, actualizare Realtime și afișarea clientului/operatorului;
- `Crm/phone/phone-settings-ui.js` — interfață administrativă pentru asocierea profilurilor CRM cu extensiile/ID-urile PBX;
- `phone_provider_users` — adăugat în SQL-ul draft, cu administrare doar de către administrator;
- webhook-ul de fundație — încearcă asocierea identificatorului `user` / `ext` la profilul CRM și setează `employee_id` numai când există o singură potrivire.

Numele angajaților se citesc din `profiles.full_name`; în tabela de mapare se păstrează doar identificatorul PBX și profilul asociat. Interfața de mapare este vizibilă doar administratorului.

### Limite actuale
- Tabelele telefoniei nu sunt create în Supabase; istoricul persistent și mapările devin funcționale după aplicarea migrației aprobate.
- Webhook-ul nu este deployat și nu primește încă evenimente Moldcell reale.
- Adaptorul Moldcell/WebRTC nu este implementat.
- Nu se inițiază și nu se răspunde la apeluri reale.
- Nu s-a creat bucket-ul de înregistrări.
- Nu s-au adăugat permisiuni automat angajaților.
- Nu s-a modificat branch-ul main și nu s-a făcut deploy.

### Testare rămasă înainte de integrare
1. Verificare sintaxă și testare izolată a scripturilor frontend.
2. Aplicare controlată a migrației numai după aprobarea explicită.
3. Test RLS cu administrator și două conturi angajat.
4. Test de mapare extensie/profil și asociere client după număr.
5. Test notificări CRM și actualizare Realtime.
6. Test responsive în browser pe desktop, tabletă și mobil.


## 16. Widget persistent și notificări CRM — 06.12.2026

A fost adăugat `Crm/phone/phone-dock.js` și încărcat din `Crm/dashboard.html`:
- widget fix în colțul din dreapta-jos, vizibil peste modulele deschise în fereastra CRM;
- starea explicită „Operator neconectat”; butonul nu pornește apeluri și nu prezintă acțiuni demo ca apeluri reale;
- panou cu ultimele notificări telefonice ale utilizatorului autentificat;
- numărul notificărilor necitite este calculat din `crm_notifications.read_at`;
- accesul la widget este verificat după profilul activ și permisiunea `phone.access` (administratorii au acces conform rolului);
- abonare Realtime la notificările destinatarului și la modificările registrului de apeluri.

Webhook-ul sursă a fost extins să pregătească notificări deduplicate în tabela existentă `crm_notifications` pentru:
- apel primit (`INCOMING`);
- apel pierdut, dacă evenimentul HISTORY conține un status recunoscut ca missed.

Notificările se trimit operatorului asociat și responsabilului clientului, dacă există; în lipsa unei asocieri, către administratorii activi. Folosește tipul `phone`, cheie de deduplicare per apel și link către modulul Telefonie.

**Limitare importantă:** aceste fluxuri nu sunt încă active. Webhook-ul nu este deployat, iar callback-urile Moldcell și forma exactă a statusului HISTORY trebuie validate cu operatorul. Widgetul poate afișa notificările după migrare și după ce backend-ul primește evenimente reale.
