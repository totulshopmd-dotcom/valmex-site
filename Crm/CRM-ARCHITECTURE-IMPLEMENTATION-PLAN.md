# VALMEX CRM — Plan de implementare arhitecturală

## Decizii aprobate
- Aprobări multiple: ANY — primul aprobator autorizat care aprobă închide solicitarea.
- Responsabil proiect: SINGLE — un singur responsabil principal per proiect.
- Migrare: o singură fereastră de mentenanță, cu backup și procedură de revenire.
- Dacă aprobarea este acordată, dar execuția eșuează, solicitarea rămâne „approved / execution_pending” și poate fi reluată fără o nouă aprobare.

## Principii obligatorii
1. Nu se șterg și nu se înlocuiesc module, funcții sau date existente fără dovada că sunt duplicate și fără verificarea dependențelor.
2. Supabase RLS/RPC și Storage policies sunt autoritatea finală pentru acces; ascunderea elementelor din UI nu este securitate.
3. Migrațiile trebuie să fie additive, idempotente unde este posibil și să păstreze istoricul.
4. O acțiune cu efect extern sau ireversibil trebuie să aibă cheie de idempotency, audit și stare de execuție separată de starea aprobării.
5. Fiecare popup păstrează pagina sursă, client_id, project_id, quotation_id și starea de navigare necesară revenirii.
6. Un client are un registru central; proiectele pot fi independente sau grupate opțional. Gruparea nu unește documentele sau finanțele.
7. Fiecare proiect are un singur responsabil principal; colaboratorii pot primi acces separat, fără a deveni responsabili principali.

## Module și servicii centrale
- Identity & Access: sesiune, profil activ, permisiuni, roluri, atribuiri client/proiect.
- Client & Project Core: registru central clienți, proiecte, responsabil principal, grupuri opționale.
- Workflow Engine: tranziții validate și prevenirea stărilor imposibile.
- Approval Engine: reguli pe operațiuni, ANY, expirare, refuz, anulare, audit și execuție reluabilă.
- Document Engine: asociere client/proiect/ofertă/contract, PDF, versiuni, emitere și arhivare.
- Navigation Engine: popup stack, context păstrat și revenire sigură.
- Audit & Notifications: jurnal central, notificări și sincronizare.

## Fluxuri obligatorii
### Client → Proiect → Ofertă
- Identificare/creare client.
- Selectare explicită a unui proiect existent sau creare explicită.
- Validare server-side că proiectul aparține clientului.
- Salvare ofertă și versiuni fără suprascrierea versiunilor transmise/acceptate.
- Acceptarea leagă proiectul de versiunea exactă a ofertei.
- Conversia repetată nu creează proiecte duplicate.

### Documente și garanții
- Documentele au referințe explicite la client și proiect; referința la ofertă/contract se păstrează când există.
- Emiterea certificatului este confirmată doar după generare și arhivare PDF reușite.
- PDF-ul și înregistrarea oficială trebuie corelate tranzacțional sau printr-un flux idempotent recuperabil.
- Documentele emise rămân imuabile; corecțiile se fac prin anulare/reemitere auditată.

### Aprobări
- Regulă configurabilă pentru fiecare operațiune sensibilă.
- Mod implicit aprobat: ANY.
- Solicitarea reține autorul, aprobatorii eligibili, entitatea, operațiunea, payload/version/hash, motiv și timestamps.
- Primul aprobator eligibil finalizează aprobarea; celelalte răspunsuri devin inactive.
- Stări separate: pending, approved, rejected, cancelled; execuție: not_started, pending, running, succeeded, failed.
- Eșecul execuției după aprobare nu anulează aprobarea. Se reia aceeași operațiune cu aceeași cheie de idempotency.
- Nu se permite aprobarea de către solicitant dacă regula o interzice.

## Migrare în mentenanță
1. Inventar final DB, RLS, Storage, RPC, Edge Functions și module.
2. Backup verificat și export de configurări; confirmare procedură restore.
3. Oprire scrieri și verificare operațiuni în curs.
4. Migrare schema/date în ordinea dependențelor.
5. Deploy interfață și servicii.
6. Teste smoke, CRUD, roluri, RLS negative, Storage, PDF, realtime și dispozitive.
7. Redeschidere numai după trecerea criteriilor de acceptare.
8. Monitorizare și păstrarea punctului de revenire.

## Constatări confirmate din codul inspectat
- Registrul principal este `clients`; proiectele folosesc `client_id`.
- Ofertele și documentele au referințe către client/proiect; contractele includ și `quotation_id`.
- Există deja un popup stack central în `Crm/modal-stack.js`; nu trebuie înlocuit, ci verificat și extins pentru contextul entității.
- `Crm/services/permissions.js` lega anterior accesul la modulul Oferte doar de `quotes.create`, deși interfața Angajați definește și `quotes.edit`, `quotes.pdf_client`, `quotes.pdf_internal`, `quotes.internal_costs`, `quotes.internal_profit`. Mapping-ul UI a fost corectat pe această ramură pentru a permite accesul utilizatorilor care au unul dintre drepturile existente.
- `restore_crm_record` restaurează clientul și păstrează relațiile către numeroase înregistrări; trebuie extins cu grijă, nu înlocuit.
- Codul folosește aliasurile `admin` și `administrator` în unele locuri, dar unele funcții SQL/Edge verifică strict `administrator`. Necesită normalizare testată.
- Interfața angajaților și allowlist-ul SQL nu sunt complet aliniate pentru toate cheile, inclusiv `trash.restore`. Necesită remediere în pereche UI + RPC/SQL, după validarea politicilor.

## Porți de siguranță înainte de migrarea bazei active
Nu se aplică încă modificări SQL în producție. Auditul disponibil din repository este datat 19 noiembrie 2026 și declară explicit că nu acoperă toate testele CRUD, RLS negative, Storage și Edge Functions. Starea actuală a proiectului Supabase și backup-ul live trebuie verificate în fereastra de mentenanță înainte de aplicarea migrărilor.

## Criterii de acceptare
- Accesul la fiecare client/proiect este verificat server-side pentru fiecare rol.
- Utilizatorul fără atribuire și fără permisiune nu poate citi sau modifica prin URL/API direct.
- O ofertă nu poate fi asociată unui proiect al altui client.
- Repetarea unei acțiuni nu creează duplicate.
- Aprobarea ANY este atomică și unică.
- Execuția eșuată după aprobare se poate relua fără reaprobare și fără efect dublu.
- PDF-ul nu este declarat emis înainte de arhivare.
- Restaurarea readuce relațiile și documentele relevante.
- Navigarea din popup revine la aceeași entitate și aceeași ofertă.
- Testele desktop/tabletă/telefon trec fără regresii.

## Progres implementare — ramura crm-architecture-maintenance-2026

### Aplicat în ramură
- Corectat mapping-ul modulului Oferte: accesul UI se acordă dacă utilizatorul are cel puțin una dintre permisiunile existente relevante, nu doar `quotes.create`.
- Editorul permisiunilor pentru angajații existenți afișează acum `trash.view` și `trash.restore`, la fel ca formularul de creare.
- Adăugată migrarea `20261212160000_align_archive_employee_permissions.sql`: allowlist-ul RPC include permisiunile Coșului și drepturile telefoniei deja prezente în formular. Păstrează verificarea strictă `administrator`, revocarea pentru `public/anon/authenticated` și EXECUTE numai pentru `service_role`.
- Modificările sunt numai în această ramură. Migrarea SQL nu a fost aplicată în proiectul Supabase activ.

### Probleme confirmate pentru etapa următoare
- `valmex_create_manual_offer` caută clientul după ultimele 8 cifre ale telefonului și respinge potrivirile multiple, dar când găsește un singur client actualizează automat câmpurile lui cu datele trimise din formular.
- Aceeași funcție creează automat un proiect nou la fiecare ofertă manuală; nu acceptă încă selectarea explicită a unui proiect existent.
- Interfața Oferte trimite datele clientului și proiectului, dar nu oferă încă un selector de proiect existent. Remedierea trebuie făcută împreună în UI și RPC, cu validare server-side că proiectul aparține clientului. Nu se schimbă automat datele existente ale clientului.
- În repository nu este disponibil codul Edge Function activ `admin-manage-employees`; prin urmare, allowlist-ul separat pentru acțiunea de creare a contului nu poate fi verificat complet doar din acest repository.
- Nu există încă dovada că migrarea nouă a fost aplicată sau că testele au fost rulate pe conturi cu roluri diferite.

### Validare realizată
- Comparația GitHub confirmă ramura fără divergență față de `main`; schimbările sunt izolate în ramura de mentenanță.
- Verificare statică a fișierelor modificate și a cheilor de permisiuni.
- Nu s-au executat teste browser, teste RLS negative, teste Storage sau operații pe baza Supabase live.


### Continuare audit — securitatea selectorilor Client/Proiect
- Verificată lista completă a migrărilor SQL urmărite în repository-ul ramurii. Nu este inclusă migrarea inițială/schema completă care definește politicile RLS pentru tabelele `clients` și `projects`; migrările disponibile inspectate nu oferă o funcție de tip `can_access_client/project` și nici politica completă de atribuire.
- Confirmat din codul CRM că `clients.assigned_to` este câmpul de atribuire al clientului, iar `projects.manager_id` este responsabilul proiectului. Aceste câmpuri nu demonstrează singure întreaga regulă de acces; nu este sigur să presupunem că `created_by` sau `manager_id` acordă automat acces la client/proiect.
- Documentația internă de audit a navigării precizează că RLS nu a fost verificat pentru fiecare tabel. Prin urmare, selectorii nu trebuie construiți pe presupunerea că interogările directe din browser sunt suficient de restrânse.
- Decizie tehnică: nu se adaugă acum o regulă SQL inventată și nu se expun selectoare care ar putea lista date din afara domeniului utilizatorului. Pentru implementarea sigură este necesară citirea politicilor live din Supabase (pg_policies, funcțiile helper și grants) sau includerea migrărilor istorice complete în repository.
- Până la obținerea acestor definiții, fluxul existent de ofertă manuală rămâne neschimbat în UI și baza activă. Nu s-a aplicat nicio migrare în producție.
- Următorul pas după confirmarea modelului live: modificare coordonată UI + RPC, cu client existent/creare explicită, proiect existent/creare explicită, verificare de apartenență client-proiect și refuz server-side pentru orice înregistrare inaccesibilă.
