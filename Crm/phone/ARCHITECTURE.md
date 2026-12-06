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
