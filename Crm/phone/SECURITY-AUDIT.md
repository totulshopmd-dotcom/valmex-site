# Audit de securitate — Telefonie VALMEX CRM

Data verificării: 06.12.2026  
Mediu: proiectul Supabase VALMEX conectat; verificări SQL exclusiv SELECT și Advisors.  
Status: analiză și documentație pe branch; nicio migrare aplicată.

## 1. Starea bazei de date

La verificare nu există încă tabelele:
- `phone_calls`
- `phone_recordings`
- `phone_provider_events`
- `phone_provider_users`

Prin urmare, politicile RLS ale telefoniei nu pot fi testate pe date reale până la instalarea schemei aprobate.

## 2. Modelul de acces revizuit

- Administratorul activ (`administrator`) vede toate apelurile.
- Angajatul vede apelurile unde `employee_id = auth.uid()` sau `assigned_to = auth.uid()`.
- Accesul la metadatele înregistrărilor cere `phone.access` și `phone.recordings`, plus dreptul de vizualizare asupra apelului asociat.
- `phone_provider_events` rămâne backend-only; payload-urile PBX nu sunt expuse utilizatorilor CRM.
- `phone_provider_users` poate fi administrată doar de administrator.
- Nicio permisiune nu se acordă automat.

Funcția live `has_crm_permission(text)` este SECURITY DEFINER, are `search_path` gol și acordă implicit acces administratorului activ; angajații sunt verificați prin `employee_permissions`.

## 3. Corecție aplicată în SQL-ul draft

Constrângerea reală `profiles_role_check` permite rolurile:
`administrator`, `vanzari`, `masuratori`, `montaj`, `responsabil_santier`, `employee`.

SQL-ul draft a fost corectat astfel încât RPC-ul de administrare a permisiunilor să accepte aceste roluri de angajați, nu doar valoarea `employee`. Lista de permisiuni include `phone.access` și `phone.recordings`.

Funcția existentă `admin_replace_employee_permissions(uuid,text[],uuid)` este executabilă numai de `service_role` și `postgres` în proiectul live. Draft-ul păstrează acest model: revocă accesul `PUBLIC`, `anon`, `authenticated` și acordă EXECUTE doar `service_role`. Nu se expune RPC-ul direct browserului.

## 4. Verificări necesare după migrare

Nu pot fi declarate trecute înainte ca tabelele să existe. După aprobarea și aplicarea separată a migrației trebuie testate:

1. Administrator: vede toate apelurile și mapările PBX.
2. Angajat A: vede apelurile sale și cele alocate lui, nu apelurile angajatului B.
3. Angajat fără `phone.access`: nu vede registrul.
4. Angajat cu `phone.access`, fără `phone.recordings`: vede apelurile, dar nu metadatele/fișierele înregistrărilor.
5. Angajat cu ambele permisiuni: poate accesa doar înregistrările apelurilor pe care le poate vedea.
6. Angajat: nu poate crea, modifica sau șterge mapări PBX.
7. `anon` și utilizatorii autentificați nu pot citi evenimentele PBX.
8. Evenimente duplicate: webhook-ul nu dublează apelurile și notificările.
9. Apeluri cu numere necunoscute sau duplicate: nu se asociază automat la un client ambiguu.

## 5. Rezultatul Advisors — proiectul existent

Advisors a semnalat și constatări generale, preexistente fundației telefoniei:
- tabele cu RLS activ, dar fără politici;
- funcții cu `search_path` modificabil;
- funcții SECURITY DEFINER executabile de `anon` sau `authenticated`;
- politici RLS permisive multiple pe unele tabele.

Aceste constatări nu au fost introduse de modificările telefoniei. Nu au fost modificate funcții sau politici existente, deoarece ar putea afecta alte module CRM. Ele necesită audit separat, individual, înainte de remediere.

## 6. Limite și activări excluse

- Nicio modificare SQL nu a fost executată.
- Webhook-ul Moldcell nu este deployat.
- Niciun secret sau token nu a fost creat/modificat.
- Bucket-ul privat pentru înregistrări nu a fost creat.
- Nu s-a activat audio, click-to-call sau WebRTC.
- Nu s-a făcut deploy și nu s-a modificat branch-ul principal.
## 7. Audit FCM și notificări — 06.12.2026

Verificare statică a codului din branch, fără trimiterea de notificări reale:

- `Crm/fcm-register.js` cere permisiunea browserului numai după acțiunea utilizatorului și înregistrează tokenul pentru utilizatorul autentificat.
- `Crm/fcm-sw.js` primește mesaje FCM data-only și afișează o notificare prin `showNotification`. La apăsare, redeschide sau focalizează o fereastră CRM și navighează către URL-ul notificării.
- `supabase/functions/_shared/valmex-fcm.ts` verifică categoria, destinatarii activi, permisiunea Push pentru categoria respectivă și preferințele personale `push_enabled` / `phone`. Erorile FCM nu anulează salvarea notificării CRM în webhook.
- `Crm/angajati.html` include categoria „Apeluri telefonice” în editorul permisiunilor Push, cu încărcare și salvare pe angajat.
- `Crm/components/notification-center.js` include Telefonie în feed și preferințe; `Crm/phone/phone-dock.js` citește notificările telefonice personale și actualizează badge-ul prin Realtime.
- Notificarea FCM pentru apel are un `event_id` stabil, folosit și pentru `tag` în service worker; retrimiterea aceluiași eveniment actualizează notificarea existentă în browser în loc să creeze în mod normal încă una vizibilă.

### Observații și limite

1. Permisiunea de acces la modul (`phone.access`) și permisiunea de a primi Push (`crm_push_permissions.event_type = phone`) sunt două setări distincte. Un angajat poate vedea telefonia fără să primească Push dacă administratorul nu i-a acordat categoria.
2. Preferința personală pentru Push este verificată de senderul comun. Preferința nu blochează salvarea notificării în feed-ul CRM, ceea ce este intenționat.
3. În cazul unui apel atribuit unui angajat, notificarea CRM este adresată angajatului și/sau responsabilului clientului. Administratorii sunt fallback numai când nu există destinatari identificați; nu primesc automat fiecare apel atribuit altui angajat.
4. Testarea reală a permisiunilor browserului, a livrării FCM în fundal și a redeschiderii CRM pe Android/iOS nu a fost efectuată. Verificarea de cod nu confirmă livrarea pe dispozitive.
5. Migrarea pentru categoria `phone`, tabelele telefoniei și actualizarea Edge Function active `admin-manage-employees` rămân neaplicate. Până la aceste activări, unele operații de administrare a permisiunilor `phone.access` / `phone.recordings` vor fi respinse de backend-ul live.
6. Endpoint-ul de test `valmex-fcm-dispatch` este separat de webhook-ul Moldcell; nu a fost invocat în acest audit.
