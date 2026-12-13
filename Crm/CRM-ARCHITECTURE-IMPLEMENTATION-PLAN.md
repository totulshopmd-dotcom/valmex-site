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


### Audit live Supabase — politici RLS confirmate (12 decembrie 2026)
**Sursă:** interogare read-only a catalogului PostgreSQL din proiectul Supabase conectat. Nicio politică nu a fost modificată.

#### Constatări confirmate
- `clients`: SELECT pentru înregistrări active este permis oricărui utilizator autentificat care are `clients.view`; filtrul verifică doar `deleted_at IS NULL`, nu `assigned_to` sau `created_by`.
- `projects`: SELECT pentru înregistrări active este permis oricărui utilizator autentificat care are `projects.view`; filtrul verifică doar `deleted_at IS NULL`, nu `manager_id`, `created_by` sau o relație de colaborator.
- Nu există în schema publică inspectată un tabel de colaboratori/atribuiri de proiect (numele și coloanele publice cu `project`, `client`, `employee_id`, `user_id`, `assigned_to`, `manager_id` au fost inventariate; singurele atribuiri confirmate sunt `clients.assigned_to` și `projects.manager_id`).
- Funcțiile `has_crm_permission(text)` și `current_user_role()` verifică permisiunea de modul/rolul contului, nu domeniul de date al utilizatorului.
- Politicile pentru `documents`, `contracts`, `payments`, `measurements`, `project_photos`, `project_materials`, `warranties`, `interventions`, `quotations` și `quotation_items` folosesc în principal permisiuni de modul sau reguli limitate la creator/rol. Nu aplică în mod uniform accesul pe client/proiect.
- `tasks`, `activities` și `crm_reminders` au reguli proprii de atribuire/creator, dar acestea nu constituie un model comun de acces pentru toate datele unui proiect.
- Nu a fost identificată o tabelă `project_groups` sau `project_group_members` în schema publică verificată.
- Funcția live `valmex_create_manual_offer` confirmă comportamentul problematic deja observat în cod: identifică clientul după telefon, actualizează datele clientului existent și creează automat un proiect nou. Nu cere selecție explicită de proiect și nu verifică accesul la proiect/client ca regulă unică de scope.
- Funcția `has_crm_permission` acordă toate permisiunile utilizatorului cu rol `administrator`; pentru ceilalți verifică doar `employee_permissions`. Nu introduce filtrare pe responsabil sau colaborator.

#### Impact și decizie de implementare
1. Problema este mai largă decât selectorul din Oferte: permisiunile de modul nu echivalează cu dreptul de acces la o anumită fișă.
2. Nu se va aplica o modificare punctuală doar pe `clients`/`projects`, deoarece ar putea produce inconsistențe între pagini și tabelele dependente.
3. Modelul recomandat pentru următoarea migrare controlată este o tabelă explicită de acces/colaboratori la proiect, cu responsabil principal în `projects.manager_id`, acces moștenit de la client pentru utilizatorul `clients.assigned_to` și acces global pentru administrator. Accesul trebuie validat prin funcții helper SECURITY DEFINER cu `search_path` fixat și politici RLS coerente pentru toate tabelele dependente.
4. Înainte de aplicare trebuie definite comportamentul pentru proiecte fără responsabil, clienți fără responsabil, acces la oferte fără proiect, înregistrări istorice orfane și utilizatori cu permisiune de vizualizare globală. Aceste cazuri nu se rezolvă implicit prin presupuneri.
5. Testele negative obligatorii: utilizator fără permisiune; utilizator cu permisiune dar fără atribuire; responsabil; colaborator; administrator; înregistrare arhivată; document cu client/proiect asociat; acces direct prin API și Storage.
6. Până la implementarea completă și testarea acestor scenarii, nu se aplică migrarea de scope în producție. Nu s-au modificat date, politici sau permisiuni live.

#### Următorul pas tehnic
Pregătirea unei propuneri de model de acces și a matricei RLS pe fiecare tabel dependent, apoi implementare într-o singură migrare de mentenanță, cu teste înainte/după și plan de rollback. Separat, RPC-ul de ofertă manuală va fi modificat doar împreună cu UI-ul de selecție explicită client/proiect.


### Audit suplimentar — Storage și funcții SECURITY DEFINER
**Verificare read-only în Supabase; fără modificări live.**

#### Storage
- Bucket-ul privat `valmex-clienti`: citirea fișierelor legate este permisă administratorului sau când există un rând în `documents` cu `storage_path = objects.name`. Politica nu verifică direct dacă utilizatorul are acces la clientul/proiectul din document.
- Încărcarea și actualizarea fișierelor din `valmex-clienti` se bazează în principal pe `documents.manage`; ștergerea este limitată la administrator.
- Bucket-ul `valmex-internal` folosește `quotes.internal_costs` pentru citire/încărcare/actualizare, fără legare vizibilă în politica Storage de proiect/client.
- Bucket-ul `valmex-chat` folosește `chat.access`, fără scope de conversație în politica Storage.
- Fotografiile de profil au reguli separate, limitate la utilizatorul activ.
- Asset-urile trackerului au citire publică și administrare limitată la roluri admin; nu fac parte din datele de client/proiect.
- Înainte de un model de acces pe proiect, politicile Storage trebuie aliniate la calea și documentul asociat; nu este suficientă verificarea permisiunii de modul.

#### Funcții SECURITY DEFINER care ating clienți/proiecte
- `valmex_create_manual_offer`: folosește `auth.uid()` și permisiunea `quotes.create`, dar selectează clientul după telefon, modifică clientul existent și creează automat proiect; nu validează scope de client/proiect.
- `valmex_live_save_offer_legacy`: funcție veche SECURITY DEFINER cu logică de creare/reactivare client, creare proiect și ofertă. Trebuie verificat dacă mai este apelată din aplicație și ce EXECUTE grants are înainte de a o dezactiva sau restricționa.
- `valmex_link_measurement_to_project`: validează permisiunile de calculator/proiect și apartenența măsurătorii la clientul proiectului, dar nu verifică atribuirea utilizatorului la client/proiect.
- `valmex_issue_warranty`: limitată la administrator și verifică relațiile proiect-client-document-contract; acest control de rol nu substituie validarea scope dacă emiterea va fi delegată ulterior.
- `archive_crm_record`: limitată la administrator; arhivează clientul și proiectele sale asociate, deci trebuie păstrată atomicitatea și efectul în recuperare.
- Triggerele de notificări folosesc SECURITY DEFINER pentru a crea notificări; acestea nu trebuie confundate cu funcții de autorizare a citirii.

#### Acțiuni necesare înainte de migrare
1. Inventarierea tuturor funcțiilor SECURITY DEFINER și a EXECUTE grants, inclusiv funcțiile legacy care pot fi apelate direct.
2. Confirmarea apelurilor din frontend pentru `valmex_live_save_offer_legacy`; nu o dezactivăm până nu confirmăm că nu există flux activ.
3. Definirea unui helper unic de scope pentru client/proiect și folosirea lui în RLS, RPC și Storage.
4. Verificarea accesului la documente pe baza client_id/project_id, nu doar pe existența unei căi de fișier.
5. Teste pentru linkuri directe Storage, URL-uri semnate și apeluri RPC directe.


### Confirmare grants și utilizare RPC legacy
- În Supabase, `valmex_live_save_offer_legacy` nu are grant EXECUTE pentru rolul `authenticated`; EXECUTE este acordat doar `postgres` și `service_role`. Nu poate fi apelată direct de clientul CRM autentificat prin grantul standard.
- Căutarea exactă a numelui funcției în repository nu a returnat apeluri frontend. Acest lucru reduce riscul unui flux activ, dar nu demonstrează că nu există apel dintr-o funcție externă/Edge Function sau dintr-un build separat.
- `valmex_create_manual_offer` și `valmex_link_measurement_to_project` au EXECUTE pentru `authenticated`; validarea lor server-side trebuie inclusă în remedierea scope.
- Nu s-a revocat niciun grant și nu s-a modificat nicio funcție live.


### Audit relații DB și starea RLS — 13 decembrie 2026
**Sursă:** catalog PostgreSQL live, interogări exclusiv read-only. Nu s-au executat DDL/DML și nu s-au modificat politici.

#### Relații confirmate prin chei externe
- projects.client_id → clients.id; projects.manager_id și projects.created_by → profiles.id.
- documents.client_id → clients.id; documents.project_id → projects.id; documents.related_document_id → documents.id.
- quotations.client_id → clients.id; quotations.project_id → projects.id; quotation_projects leagă ofertele de proiecte cu două FK și ștergere CASCADE.
- contracts.client_id → clients.id; contracts.project_id → projects.id; contracts.quotation_id → quotations.id; contracts.document_id → documents.id.
- payments.project_id → projects.id; payments.contract_id → contracts.id; payments.document_id → documents.id.
- warranties.client_id → clients.id; warranties.project_id → projects.id; warranties.contract_id → contracts.id; warranties.acceptance_document_id → documents.id.
- measurements, project_photos, interventions, tasks și activities au relații explicite spre client/proiect. project_materials și work_sessions sunt legate de proiect.
- crm_reminders poate avea relații către client, proiect și ofertă; unele relații sunt SET NULL la ștergerea entității. contract_documents depinde de contract.
- Politicile și viitoarele helper-e trebuie să trateze și relațiile indirecte: payment → contract → project, contract_document → contract → project, quotation_item → quotation → project și warranty → project/client.

#### Starea RLS
- RLS este activ pe tabelele verificate: clients, projects, documents, quotations, quotation_items, quotation_projects, contracts, contract_documents, payments, warranties, measurements, project_photos, project_materials, interventions, tasks, activities și crm_reminders.
- FORCE ROW LEVEL SECURITY este dezactivat pe toate tabelele verificate. Proprietarul tabelei poate ocoli RLS; testarea trebuie făcută cu sesiuni reale authenticated și nu prin conexiunea privilegiată de audit.
- Activarea RLS singură nu garantează restricție pe înregistrare. Politicile existente permit încă acces larg în funcție de permisiunea de modul.

#### Consecințe tehnice
1. Nu este suficient să se adauge un tabel project_access; trebuie asigurat accesul coerent prin fiecare relație directă și indirectă, inclusiv Storage.
2. Tabelele care au numai project_id trebuie să verifice proiectul; cele cu client_id și project_id ambele trebuie să respingă inconsistența când proiectul nu aparține clientului indicat.
3. Înregistrările fără project_id sau cu relații istorice incomplete nu trebuie să devină automat vizibile tuturor. Necesită reguli explicite de migrare/izolare și un raport de excepții înainte de activarea politicilor stricte.
4. quotation_projects are CASCADE către ambele părți; operațiile de ștergere/arhivare și restaurare trebuie testate pentru a evita pierderea legăturilor ofertă-proiect.
5. Deoarece RLS nu este FORCE, testele și verificările de securitate trebuie rulate ca utilizatori CRM obișnuiți, nu ca proprietar de tabel sau service role.

#### Stadiu
Auditul relațiilor și al stării RLS este documentat. Nu se creează încă migrarea de restricționare: trebuie finalizate inventarul de politici pe fiecare tabel, regulile pentru date istorice fără proiect și matricea de operațiuni CRUD înainte de redactarea unei migrații atomice.


### Audit matrice RLS CRUD — 13 decembrie 2026
**Sursă:** `pg_policies` din proiectul Supabase conectat; numai SELECT read-only.

#### Politici care nu aplică încă scope client/proiect
- `documents`: citirea se bazează pe `documents.view` sau `quotes.internal_costs` și pe categoria documentului; INSERT are reguli de permisiune/uploader/categorie; UPDATE folosește `documents.manage`. Nu se verifică accesul la clientul/proiectul documentului.
- `contracts`: SELECT folosește `documents.view`; INSERT verifică uploaderul și `documents.manage`; UPDATE folosește permisiunea de modul. DELETE este administrator. Scope-ul proiectului nu este verificat uniform.
- `contract_documents`: SELECT folosește `documents.view`; INSERT/UPDATE verifică contractul doar pentru administrator sau utilizator de vânzări care l-a creat. Nu există verificare generală a responsabilului/colaboratorului proiectului.
- `payments`: SELECT/INSERT folosesc `finance.revenue`; UPDATE/DELETE sunt administrator. Politicile nu verifică `project_id` sau proiectul contractului.
- `measurements`: SELECT/UPDATE folosesc `calculator.access`; INSERT verifică `measured_by = auth.uid()` și permisiunea. Nu se verifică scope-ul clientului/proiectului.
- `project_photos`: SELECT folosește `projects.view`; INSERT/UPDATE folosesc `projects.edit` și uploaderul la INSERT. Nu se verifică scope-ul proiectului.
- `project_materials`: SELECT folosește `projects.view`; INSERT/UPDATE folosesc `materials.manage` și creatorul la INSERT. Nu se verifică scope-ul proiectului.
- `interventions`: SELECT folosește `warranty.view`; INSERT/UPDATE folosesc `interventions.manage` și creatorul la INSERT. Nu se verifică scope-ul proiectului.
- `warranties`: SELECT folosește `warranty.view`; nu apare o politică CRUD completă pentru operațiile verificate. Emiterea este gestionată separat prin RPC administrator.
- `quotations`: SELECT este acordat prin `quotes.create`; INSERT limitează rolurile la administrator/vânzări, creatorul și `quotes.create`; UPDATE limitează administratorul sau creatorul de vânzări. SELECT nu este limitat la proiect/client.
- `quotation_items`: SELECT folosește `quotes.create`; INSERT/UPDATE verifică oferta părinte pentru administrator sau creatorul de vânzări; DELETE administrator. Scope-ul ofertei/proiectului nu este verificat.
- `quotation_projects`: politicile ALL și SELECT verifică permisiunile de ofertă/proiect, fără validarea scope-ului nici pentru ofertă, nici pentru proiect.
- `clients` și `projects`: politicile SELECT pentru active sunt numai permisiune de modul + `deleted_at IS NULL`; UPDATE verifică doar permisiunea de editare. INSERT verifică permisiunea de creare; DELETE este administrator.
- `activities`, `tasks` și `crm_reminders` au reguli separate bazate pe creator, responsabil, rol sau utilizator activ. Nu trebuie înlocuite fără a păstra fluxurile lor actuale și a le lega corect de scope-ul proiectului.

#### Inventar de date active — instantaneu la audit
- Clienți: 20 în total, 3 activi; dintre cei activi, 1 nu are `assigned_to`; niciun client activ nu este fără `created_by`.
- Proiecte: 34 în total, 4 active; toate proiectele active au `manager_id`; niciun proiect activ nu este fără `created_by`.
- Aceste numere sunt un instantaneu al bazei la momentul interogării, nu valori permanente. Nu s-au citit datele personale ale clienților.

#### Reguli de proiectare rezultate
1. Permisiunea de modul rămâne necesară, dar trebuie combinată cu verificarea scope-ului pentru fiecare SELECT/INSERT/UPDATE/DELETE.
2. Pentru tabelele dependente, verificarea trebuie să urmeze relația reală până la proiect sau client. Exemple: `payments → projects` (sau contractul legat), `contract_documents → contracts → projects`, `quotation_items → quotations → projects`.
3. Pentru o înregistrare care conține simultan `client_id` și `project_id`, helper-ul trebuie să verifice că proiectul aparține clientului indicat; nu se acceptă o combinație contradictorie.
4. Tabelele cu mai multe proiecte per ofertă (`quotation_projects`) necesită verificarea ambelor capete ale relației.
5. Pentru tabelele fără proiect asociat, accesul trebuie definit separat după tipul înregistrării; nu se acordă automat acces global.
6. Politicile UPDATE trebuie să aibă atât condiția de acces la rândul existent (`USING`), cât și validarea rândului rezultat (`WITH CHECK`), pentru a preveni mutarea unei înregistrări către un alt client/proiect fără drept.

#### Decizii încă neconfirmate — nu se implementează prin presupunere
- Dacă `clients.assigned_to` acordă acces la fișa clientului בלבד sau și la toate proiectele clientului.
- Dacă creatorul unui client/proiect păstrează acces după schimbarea responsabilului.
- Cine poate vedea/gestiona clienți și proiecte fără responsabil și dacă există roluri cu acces global operațional în afara administratorului.
- Cum se tratează ofertele/documentele istorice fără proiect și înregistrările cu legături incomplete.
- Dacă accesul la chat și fișiere interne trebuie să urmeze același scope sau reguli separate pe conversație/rol.

**Concluzie:** nu este sigură încă redactarea unei migrații RLS finale. Mai întâi trebuie aprobate explicit regulile de moștenire client → proiect și accesul la datele fără responsabil. Nu s-au modificat politici, date sau grants în Supabase live.


### Decizie aprobată — moștenirea accesului client → proiect (13 decembrie 2026)
- Utilizatorul căruia îi este repartizat clientul prin `clients.assigned_to` primește automat acces la fișa clientului și la toate proiectele active asociate acelui client.
- Responsabilul principal al proiectului (`projects.manager_id`) păstrează accesul la proiect chiar dacă nu este responsabilul clientului.
- Colaboratorii autorizați explicit la proiect primesc acces la acel proiect, fără acces automat la celelalte proiecte ale clientului.
- Accesul la nivel de client nu modifică responsabilul principal al proiectului și nu rescrie atribuiri existente.
- Administratorul păstrează acces global conform regulilor de rol existente.
- Regula de moștenire trebuie implementată server-side în helper-ul comun de scope și reflectată în RLS, RPC și Storage; UI doar consumă rezultatul.

#### Model de acces propus pentru implementare
Un utilizator are acces la un proiect dacă îndeplinește cel puțin una dintre condițiile:
1. este administrator;
2. este utilizatorul repartizat clientului părinte (`clients.assigned_to = auth.uid()`);
3. este responsabilul principal al proiectului (`projects.manager_id = auth.uid()`);
4. este colaborator activ explicit al proiectului prin tabelul de acces dedicat.

Accesul la client este acordat administratorului, responsabilului clientului și utilizatorilor care au acces la cel puțin un proiect al clientului numai dacă permisiunea modulului cere acces la acel client prin acel proiect. Nu se deduce acces general la fișa clientului din simpla calitate de colaborator al unui proiect; acest caz rămâne limitat la datele proiectului, până la aprobarea unei reguli mai largi.

#### Puncte care rămân de stabilit înainte de migrarea RLS
- Dacă autorul clientului/proiectului păstrează acces automat după schimbarea responsabilului.
- Cine poate accesa și repartiza clienți/proiecte fără responsabil.
- Cum se gestionează ofertele și documentele istorice fără proiect sau cu legături incomplete.
- Care roluri, în afara administratorului, pot avea acces operațional global printr-o permisiune explicită.
- Schema finală a colaboratorilor, inclusiv cine poate acorda/revoca accesul și jurnalizarea acestor operații.

Nu s-a modificat baza live. Decizia de moștenire client → proiect este documentată pentru implementarea în ramura de mentenanță.


### Decizie aprobată — creatorul nu păstrează acces automat după realocare (13 decembrie 2026)
- Dacă responsabilul unui client sau proiect este schimbat, creatorul inițial nu păstrează automat accesul la înregistrare.
- Câmpurile de audit privind creatorul și istoricul acțiunilor rămân păstrate; schimbarea responsabilului nu rescrie autorul inițial.
- După realocare, fostul responsabil/creator poate accesa înregistrarea numai dacă primește o atribuire activă conform regulilor de scope sau este adăugat explicit ca și colaborator la proiect.
- Accesul nu se moștenește din simplul fapt că utilizatorul a creat clientul/proiectul.
- Regula se aplică împreună cu permisiunea de modul; atribuirea sau colaborarea nu acordă singură drepturi CRUD pe care utilizatorul nu le are.
- În cazul realocării clientului, noul utilizator din `clients.assigned_to` primește accesul moștenit la client și proiectele sale conform deciziei aprobate anterior. Creatorul vechi nu păstrează accesul prin `created_by`.
- În cazul realocării proiectului, noul `projects.manager_id` primește accesul de responsabil principal; creatorul vechi nu păstrează accesul prin `created_by`.
- Istoricul atribuirilor trebuie jurnalizat (cine a schimbat, de la cine, către cine și când), fără ștergerea valorilor de audit anterioare.

Această decizie este aprobată pentru proiectarea modelului de acces. Nu s-au modificat încă politicile RLS, funcțiile RPC sau datele din Supabase live.


### Inventar frontend — dependențe de acces Client/Proiect (13 decembrie 2026)
**Verificare statică pe ramura de mentenanță; nu s-au executat acțiuni în CRM live.**

#### Pagini principale
- `Crm/clienti.html`: încarcă registrul activ de clienți cu paginare de 500 de rânduri; pentru fișa clientului numără proiecte, documente, oferte și măsurători prin `client_id`. Lista nu adaugă în frontend un filtru obligatoriu după `assigned_to`; după introducerea scope-ului, RLS trebuie să limiteze datele, iar paginarea trebuie să funcționeze cu setul vizibil utilizatorului.
- `Crm/proiecte.html`: încarcă lista de clienți pentru selector și toate proiectele active cu paginare; nu aplică un filtru local obligatoriu după `manager_id`. Ambele liste depind de RLS pentru limitarea reală a înregistrărilor.
- `Crm/fisa-proiect.html`: deschide proiectul după ID din URL și se bazează pe răspunsul RLS pentru a determina dacă proiectul există/accesibil. Încarcă apoi documente, contracte, plăți, garanții, oferte, fotografii, materiale și măsurători după `project_id`; include și o secțiune de măsurători neasociate proiectului, căutate după `client_id`.
- `Crm/oferte.html`: încarcă oferte și documente interne asociate proiectelor, editează versiuni de ofertă și creează PDF-uri în Storage. Operațiile de actualizare, arhivare a versiunii și inserare document trebuie să respecte același scope; fluxul de curățare la eroare nu trebuie să șteargă sau să arhiveze o înregistrare preexistentă ori un proiect selectat existent.

#### Servicii comune și funcții contextuale
- `Crm/phone/phone-data.js`: `listClients()` poate lista până la 200 clienți și filtrează după `assigned_to` numai dacă apelantul transmite `opts.assignedTo`; `findClientsByPhone()` caută după numărul de telefon fără filtru de responsabil. Aceste căutări trebuie să rămână limitate de RLS și să nu dezvăluie existența unui client inaccesibil.
- `Crm/components/reminders.js`: citește și modifică reamintiri, apoi verifică existența/starea clientului, proiectului, sarcinii și ofertei asociate. Accesul la reminder și la toate entitățile referite trebuie verificat server-side; simpla verificare că entitatea nu este arhivată nu reprezintă autorizare.
- `Crm/components/internal-toast-feed.js`: verifică dacă entitățile din notificările conversațiilor sunt active. Verificarea de stare nu trebuie confundată cu dreptul de acces la conversație/client/proiect; RLS trebuie să blocheze referințele neautorizate.
- `Crm/fisa-proiect.html` verifică permisiuni de modul în frontend pentru unele operațiuni, dar acestea nu înlocuiesc verificările RLS/RPC pe înregistrare.

#### Riscuri și cerințe pentru migrare
1. Nu se introduc filtre JS ca substitut pentru RLS. Interfața poate îmbunătăți experiența, dar API-ul trebuie să refuze accesul la înregistrările neatribuite.
2. Paginile de listă și selectorii trebuie retestați după restricționarea RLS: liste goale, paginare, căutare, contorizări și selectarea clientului/proiectului.
3. Căutarea după telefon din telefonie/ofertare trebuie să returneze numai clienți accesibili utilizatorului; răspunsurile nu trebuie să confirme existența unui client ascuns.
4. Reminder-ele, notificările și deep-link-urile trebuie să refuze deschiderea unei entități dacă utilizatorul a pierdut accesul după realocare, chiar dacă înregistrarea este încă activă.
5. Fișa proiectului și fluxurile de documente/PDF trebuie testate pentru toate tabelele dependente, inclusiv Storage și relațiile indirecte.
6. Operațiunile de rollback/cleanup din ofertare trebuie revizuite separat înainte de modificarea RPC-ului: un eșec la generarea PDF-ului nu trebuie să arhiveze un proiect existent selectat de utilizator.

**Concluzie:** sunt identificate dependențe frontend importante, dar ele nu justifică modificări UI înainte de finalizarea helper-ului de scope și a matricei RLS. Următorul pas este proiectarea regulilor pentru date fără responsabil/proiect și roluri cu vizibilitate globală, apoi migrarea de test și validarea pe sesiuni autentificate.


### Propunere de politică — înregistrări fără responsabil și vizibilitate globală (13 decembrie 2026)
**Statut: propunere tehnică pentru validare; nu este decizie aprobată și nu se implementează încă.**

#### Constatări din schema activă
- În profilurile active verificate există rolurile `administrator` și `employee`; nu a fost identificat un al treilea rol operațional global.
- Permisiunile existente `clients.view` și `projects.view` sunt permisiuni de modul, nu permisiuni de vizibilitate globală.
- Editorul de angajați nu expune în prezent permisiuni distincte pentru vizualizarea sau repartizarea înregistrărilor fără responsabil.
- Instantaneul auditului anterior a identificat un client activ fără `assigned_to`; proiectele active verificate aveau `manager_id`. Situația trebuie reverificată înainte de migrare.

#### Regula recomandată pentru clienți fără responsabil
1. Clientul cu `assigned_to IS NULL` este vizibil implicit numai administratorilor.
2. Un angajat poate vedea clienții fără responsabil numai dacă primește o permisiune dedicată, propusă ca `clients.view_unassigned`.
3. Dreptul de a repartiza/repartaja clienți este separat, propus ca `clients.assign`; simpla vizualizare nu permite schimbarea responsabilului.
4. Repartizarea trebuie să fie o acțiune auditată: utilizator inițiator, responsabil anterior, responsabil nou, dată și motiv opțional.
5. După repartizare, accesul se acordă noului responsabil prin regula `clients.assigned_to`; creatorul anterior nu păstrează acces prin `created_by`.

#### Regula recomandată pentru proiecte fără acces prin responsabil sau client
1. Un proiect este vizibil responsabilului principal, responsabilului clientului părinte, colaboratorilor activi și administratorului, conform regulilor aprobate.
2. Dacă proiectul nu are `manager_id` și clientul părinte nu are `assigned_to`, proiectul este vizibil implicit numai administratorilor.
3. Pentru trierea acestor proiecte se propun permisiuni separate: `projects.view_unassigned` și `projects.assign`.
4. `projects.assign` permite atribuirea unui responsabil principal; nu acordă automat acces global la alte proiecte.
5. Dacă proiectul are client, dar clientul este deja atribuit unui angajat, acel angajat păstrează accesul prin moștenirea client → proiect, chiar dacă `manager_id` este NULL.

#### Vizibilitate globală și roluri
- Administratorul rămâne singurul rol cu vizibilitate globală implicită.
- Rolul `employee` nu primește acces global doar prin `clients.view`, `projects.view`, `documents.view` sau `quotes.create`.
- Dacă VALMEX dorește ulterior un coordonator cu vizibilitate extinsă, se recomandă permisiuni explicite și limitate pe domeniu, nu un rol global implicit: de exemplu `clients.view_unassigned`, `projects.view_unassigned`, `clients.assign`, `projects.assign`.
- Orice permisiune nouă trebuie adăugată coerent în editorul de angajați, allowlist-ul RPC de salvare a permisiunilor, helper-ele SQL, politicile RLS și testele negative. O bifă în UI nu este suficientă.

#### Cazuri-limită propuse
- Client atribuit, proiect fără manager: accesul responsabilului clientului se moștenește la proiect.
- Client fără responsabil, proiect cu manager: managerul are acces la proiect; accesul la fișa completă a clientului nu se deduce automat din colaborarea la proiect.
- Client fără responsabil și proiect fără manager: acces implicit numai administratorului; utilizatorii desemnați cu permisiuni de triere pot vedea și atribui.
- Creator diferit de responsabil: creatorul nu are acces automat după realocare; auditul creatorului rămâne.
- Proiect colaborator: acces limitat la proiect și datele strict necesare proiectului; nu se extinde la celelalte proiecte ale clientului sau la fișa completă a clientului.
- Înregistrări arhivate: nu intră în listele active; restaurarea urmează separat permisiunile și istoricul atribuirilor.

#### Condiții înainte de implementare
1. Confirmarea de către VALMEX a regulilor propuse și a persoanelor care vor primi permisiunile de triere/repartizare.
2. Inventar actualizat al înregistrărilor active fără responsabil și al relațiilor incomplete.
3. Proiectarea auditului pentru schimbarea responsabilului și a permisiunilor de atribuire.
4. Matrice RLS completă pentru fiecare tabel dependent și Storage.
5. Teste pe sesiuni reale de angajați și administrator, inclusiv acces direct la API și URL-uri Storage.

Nu s-au adăugat permisiuni noi, nu s-au schimbat roluri și nu s-au modificat politici/date în Supabase live.


### Decizie aprobată — acces și repartizare pentru înregistrările fără responsabil (13 decembrie 2026)
**Confirmată de utilizator: numai administratorul poate vedea și repartiza înregistrările fără responsabil. Această decizie înlocuiește orice propunere anterioară care permitea angajaților acces separat la înregistrările neatribuite.**

- Administratorul are acces global la clienți și proiecte, inclusiv la cele fără responsabil.
- Clienții fără responsabil (`clients.assigned_to IS NULL`) sunt vizibili numai administratorului.
- Proiectele fără responsabil și fără acces moștenit de la clientul părinte sunt vizibile numai administratorului.
- Angajații văd numai clienții atribuiți lor și proiectele la care au acces prin responsabilitatea clientului părinte, prin `projects.manager_id` sau prin colaborarea explicită activă la acel proiect.
- Angajații nu primesc permisiuni de tip `clients.view_unassigned` sau `projects.view_unassigned`; aceste excepții nu fac parte din modelul aprobat.
- Numai administratorul poate atribui sau realoca responsabilul clientului (`clients.assigned_to`) și responsabilul principal al proiectului (`projects.manager_id`). Angajații nu pot efectua aceste operații.
- Vizualizarea și repartizarea sunt controale distincte. Accesul de administrator la înregistrările neatribuite nu trebuie confundat cu accesul angajaților la înregistrările atribuite.
- Repartizarea/repartajarea trebuie jurnalizată cu utilizatorul inițiator, responsabilul anterior, responsabilul nou, data și motivul opțional.
- Un proiect cu responsabil principal sau cu responsabil de client părinte rămâne accesibil persoanei respective conform regulilor de scope aprobate anterior. Colaboratorii expliciți rămân limitați la proiectul autorizat.
- Creatorul inițial nu păstrează acces automat după realocare; istoricul creatorului și al atribuirilor se păstrează.
- Modificarea responsabililor trebuie validată server-side și jurnalizată atomic. Nicio bifă UI sau filtrare locală nu acordă singură acces.
- Decizia aprobă politica funcțională, dar nu autorizează aplicarea migrărilor în Supabase live sau publicarea în producție.

#### Pași tehnici următori
1. Reverificarea datelor active fără responsabil și a relațiilor incomplete.
2. Proiectarea tabelului de colaboratori/acces la proiect și a jurnalului de atribuire, fără a modifica assigned_to sau manager_id în afara fluxurilor explicite.
3. Definirea helper-elor comune de scope și matricei complete CRUD pentru tabelele dependente și Storage.
4. Pregătirea migrării și a testelor negative într-un mediu de test; validare cu sesiuni autentificate de administrator și angajat.
5. Abia după trecerea testelor și backup verificat se poate solicita aprobarea separată pentru fereastra de mentenanță și aplicarea în producție.

Nu s-au modificat roluri, permisiuni, politici, date sau migrări în proiectul Supabase live.

### Proiectare tehnică — modelul de acces la proiect și jurnalul de atribuire (13 decembrie 2026)
**Statut: proiect tehnic în ramura de mentenanță; nu este migrare executată și nu schimbă baza live.**

#### Verificare read-only actualizată
- Schema live confirmă clients.assigned_to → profiles.id, projects.manager_id → profiles.id și projects.client_id → clients.id.
- clients și projects au chei primare UUID și coduri unice (client_code, respectiv project_code).
- Instantaneu nou: 3 clienți activi, dintre care 1 fără responsabil; 4 proiecte active, toate cu responsabil principal.
- Profiluri active observate: 1 administrator și 1 angajat. Acesta este doar un instantaneu al conturilor active la momentul verificării.
- Nu s-au citit date personale ale clienților și nu s-a executat nicio comandă DDL/DML.

#### Structuri propuse
1. project_access — tabel de colaboratori expliciți:
   - id uuid primary key
   - project_id uuid not null references projects(id)
   - user_id uuid not null references profiles(id)
   - granted_by uuid not null references profiles(id)
   - created_at timestamptz not null
   - revoked_at timestamptz null
   - revoked_by uuid null references profiles(id)
   - reason text null
   - Index unic parțial pentru perechea (project_id, user_id) numai când revoked_at IS NULL, plus indexuri pentru căutarea după user_id și project_id.
   - O singură atribuire activă per utilizator/proiect; revocarea păstrează istoricul, iar o nouă acordare creează o înregistrare nouă.
   - Accesul de colaborator este numai la proiect și la datele strict legate de proiect; nu conferă acces la registrul complet al clientului sau la alte proiecte.

2. crm_assignment_history — jurnal append-only pentru schimbarea responsabilului:
   - id uuid primary key
   - entity_type text limitat prin CHECK la client sau project
   - client_id uuid null references clients(id)
   - project_id uuid null references projects(id)
   - CHECK: exact una dintre referințele client_id și project_id este completată și corespunde lui entity_type.
   - previous_user_id uuid null references profiles(id)
   - new_user_id uuid null references profiles(id)
   - changed_by uuid not null references profiles(id)
   - changed_at timestamptz not null default now()
   - reason text null
   - Înregistrările de istoric nu se actualizează și nu se șterg prin interfața CRM. Corecțiile administrative, dacă vor fi necesare, trebuie să lase urmă de audit.
   - Indexuri după entitate și dată, precum și după utilizatorul nou responsabil.

#### Reguli de acces rezultate
- Accesul la client: administrator sau utilizatorul din clients.assigned_to; colaboratorul de proiect nu primește automat acces la fișa completă a clientului.
- Accesul la proiect: administrator, responsabilul clientului părinte, projects.manager_id sau colaboratorul activ din project_access.
- Vizibilitatea înregistrărilor neatribuite: administrator implicit; angajat numai cu permisiunea separată clients.view_unassigned / projects.view_unassigned și permisiunea normală de modul.
- Repartizarea clientului: necesită clients.assign; repartizarea proiectului: necesită projects.assign. Vizualizarea neatribuitelor nu implică dreptul de repartizare.
- Permisiunea de atribuire nu trebuie să ofere automat acces de citire la toate datele clientului/proiectului.
- created_by nu intră în condițiile helper-elor de acces.
- projects.manager_id rămâne responsabilul principal unic; colaborarea nu modifică acest câmp.
- Schimbarea responsabilului clientului modifică accesul moștenit la toate proiectele acelui client, fără a rescrie projects.manager_id.
- Schimbarea responsabilului proiectului modifică numai accesul de responsabil principal la acel proiect.

#### Controlul operațiilor de atribuire
- Modificarea clients.assigned_to și projects.manager_id trebuie să treacă prin operații controlate care verifică sesiunea, permisiunea dedicată, utilizatorul destinatar activ și rolul eligibil.
- Jurnalul trebuie scris în aceeași tranzacție cu schimbarea responsabilului; dacă auditul nu poate fi salvat, atribuirea nu se finalizează.
- UI nu trebuie să actualizeze direct aceste coloane și nici să considere ascunderea butonului drept control de securitate.
- Orice funcție privilegiată necesară trebuie să aibă search_path fix, verificare explicită auth.uid(), validarea permisiunilor și EXECUTE acordat numai rolurilor necesare; nu se acordă EXECUTE implicit către PUBLIC.
- Pentru tabelul de colaboratori, acordarea/revocarea trebuie să fie auditată și să valideze separat permisiunea de administrare a accesului la proiect. Nu se deduce automat că projects.assign include dreptul de a adăuga colaboratori.

#### Matrice inițială de scope pentru tabele dependente
- Client direct: clients — client_id/responsabil client.
- Proiect direct: projects, project_photos, project_materials, work_sessions, interventions, measurements — scope prin proiect; pentru tabele cu client_id și project_id, se verifică și concordanța ambelor relații.
- Documente și contracte: documents, contracts, warranties — verificare după proiect și/sau client, cu respingerea legăturilor contradictorii; documentele fără proiect necesită regulă separată bazată pe client și categorie.
- Relații indirecte: payments prin proiect sau contract; contract_documents prin contract; quotation_items prin ofertă; quotation_projects la ambele capete; crm_reminders prin fiecare entitate legată.
- Activitate și sarcini: tasks, activities, crm_reminders — se păstrează regulile existente de creator/assignee numai acolo unde sunt compatibile cu scope-ul; atribuirea sarcinii nu trebuie să ocolească accesul la proiectul părinte.
- Oferte: quotations și elementele aferente — scope-ul se rezolvă prin proiectele asociate și client; ofertele fără proiect intră într-o regulă separată, nu devin globale implicit.
- Storage: valmex-clienti trebuie verificat prin documentul asociat și scope-ul acelui document; valmex-internal trebuie legat de oferta/proiectul corespunzător și de dreptul financiar; valmex-chat necesită reguli separate pe conversație. Permisiunea de modul singură nu este suficientă pentru fișiere legate de proiect.

#### Aspecte care rămân deschise înainte de migrare
1. Inventar complet al înregistrărilor active și arhivate cu client_id/project_id lipsă sau contradictorii, inclusiv documente și oferte istorice.
2. Identificarea tuturor apelurilor de frontend/Edge Function care actualizează direct assigned_to sau manager_id.
3. Stabilirea permisiunii distincte pentru acordarea/revocarea colaboratorilor (propunere: projects.manage_access).
4. Definirea regulilor pentru fișierele și conversațiile fără legătură explicită cu proiectul.
5. Validarea operațiilor de restaurare/arhivare astfel încât să nu reînvie atribuiri sau colaborări revocate.
6. Testarea helper-elor și politicilor ca utilizatori autentificați reali, inclusiv teste negative pentru API direct și Storage.

#### Stadiu
Modelul de date și regulile de scope sunt documentate ca proiect tehnic. Nu s-au creat tabele, indexuri, funcții, politici sau grants în Supabase. Următoarea etapă este inventarul de excepții relaționale și dependențele frontend/RPC pentru atribuire, înainte de redactarea migrării de test.
### Audit frontend — modificări directe ale responsabililor (13 decembrie 2026)
**Verificare statică pe ramura de mentenanță. Nu s-au modificat fișierele aplicației și nu s-au executat operații în CRM.**

- Crm/clienti.html: formularul de editare include assigned_to în același payload cu datele clientului și execută direct UPDATE pe clients. În forma actuală, schimbarea responsabilului nu este o operație separată și nu scrie un jurnal dedicat.
- Crm/proiecte.html: formularul de editare include manager_id în payload și execută direct UPDATE pe projects. Schimbarea responsabilului principal este amestecată cu editarea generală a proiectului.
- Crm/fisa-proiect.html: formularul de editare a proiectului include manager_id ca un câmp generic de tip person și salvează modificările proiectului direct prin UPDATE. Există deci cel puțin două puncte UI de unde poate fi schimbat manager_id.
- Crm/phone/phone-data.js: listClients poate filtra local după assignedTo numai dacă apelantul transmite filtrul; findClientsByPhone caută clienți după telefon fără filtru local de responsabil. Aceste funcții trebuie să rămână protejate de RLS și nu pot fi considerate mecanism de autorizare.
- Crm/garantii.html și alte pagini care încarcă liste de clienți/proiecte trebuie reverificate după aplicarea scope-ului; lista vizibilă prin RLS trebuie să fie singura sursă pentru selectoare.
- Crm/oferte.html conține operații de actualizare și cleanup asupra ofertelor/proiectelor. Înainte de schimbarea RPC-ului de ofertă manuală trebuie testat că cleanup-ul nu arhivează un proiect existent selectat și că nu șterge entități preexistente.

#### Modificări obligatorii înainte de migrarea RLS
1. Separarea acțiunii de repartizare client de formularul general: câmpul assigned_to nu trebuie să poată fi schimbat printr-un UPDATE generic.
2. Separarea acțiunii de repartizare proiect de editarea generală: manager_id nu trebuie să poată fi schimbat prin UPDATE generic.
3. Înlocuirea ambelor actualizări directe cu operații server-side controlate care verifică clients.assign / projects.assign, destinatarul activ și scrierea atomică în crm_assignment_history.
4. Păstrarea celorlalte câmpuri de profil/proiect editabile prin fluxul existent, fără a include coloanele de responsabil în payload.
5. Actualizarea UI pentru afișarea istoricului responsabililor și confirmarea schimbării înainte de salvare.
6. Revizuirea deep-link-urilor, telefoniei și selectorilor după realocare: utilizatorul vechi nu trebuie să poată vedea entitatea doar fiindcă pagina era deja deschisă sau ID-ul este cunoscut.

#### Limită de implementare
Acest audit identifică punctele frontend confirmate, dar nu demonstrează că toate Edge Functions, integrările sau scripturile externe au fost inventariate. Înainte de migrare trebuie căutate și verificate toate scrierile în assigned_to și manager_id din întregul repository și din funcțiile deployate. Nu se schimbă încă UI-ul sau RPC-urile până la completarea inventarului și testelor.
### Audit read-only — excepții de relaționare în datele existente (13 decembrie 2026)
**Interogări agregate pe Supabase live; fără extragerea datelor personale și fără modificări. Numerele reprezintă rândurile existente la momentul verificării, nu neapărat numai înregistrări active.**

- documents: 53 rânduri; 0 fără project_id; 0 combinații client_id/project_id contradictorii.
- contracts: 1 rând; 0 fără project_id; 0 combinații client_id/project_id contradictorii.
- quotations: 4 rânduri; 0 fără project_id; 0 combinații client_id/project_id contradictorii.
- measurements: 32 rânduri; 0 fără project_id; 0 combinații client_id/project_id contradictorii.
- project_photos: 6 rânduri; 0 fără project_id; 0 combinații client_id/project_id contradictorii.
- interventions: 1 rând; 0 fără project_id; 0 combinații client_id/project_id contradictorii.
- tasks: 1 rând; 0 fără project_id; 0 combinații client_id/project_id contradictorii.
- warranties: 3 rânduri; 0 fără project_id; 0 combinații client_id/project_id contradictorii.
- activities: 11 rânduri; toate 11 au project_id NULL, dar toate au client_id completat. Acestea necesită regulă de acces la nivel de client și nu trebuie ascunse sau făcute globale automat.
- crm_reminders: 13 rânduri; 2 fără client_id și 2 fără project_id. Trebuie stabilit accesul prin entitatea legată (inclusiv quotation_id) sau o regulă separată pentru reminder fără legături.
- payments: 4 rânduri; toate au project_id. contract_documents: 0 rânduri. quotation_items: 22 rânduri. quotation_projects: 2 rânduri.

#### Concluzii pentru proiectarea RLS
1. Nu s-a identificat în eșantionul agregat o problemă de concordanță client-proiect pentru tabelele verificate.
2. Activities nu pot folosi doar project_id; trebuie să verifice client_id și permisiunea/scope-ul clientului.
3. crm_reminders necesită rezolvare pe tipul și identificatorul entității legate; reminder-ele orfane nu pot fi expuse implicit tuturor angajaților.
4. Numărul zero din contract_documents nu elimină necesitatea unei politici corecte pentru viitoarele înregistrări.
5. Înainte de migrare trebuie extins auditul la legături indirecte și starea arhivată, inclusiv payments.contract_id, warranties.contract_id, quotations cu mai multe proiecte prin quotation_projects și obiectele Storage.

Nu s-au modificat rânduri, relații, permisiuni sau politici în Supabase live.
### Decizie aprobată — administrarea colaboratorilor proiectelor (13 decembrie 2026)
**Confirmată de utilizator: numai administratorul poate acorda sau revoca accesul colaboratorilor la proiecte.**

- Permisiunea propusă `projects.manage_access` nu se acordă angajaților în etapa inițială; operația este rezervată administratorului.
- Administratorul poate adăuga sau revoca un colaborator pentru un proiect individual.
- Orice acordare/revocare trebuie înregistrată cu utilizatorul care a efectuat operația, utilizatorul vizat, proiectul și data/ora; revocarea păstrează istoricul.
- Colaboratorul primește acces numai la proiectul indicat și la înregistrările care aparțin acelui proiect, conform regulilor comune de scope. Nu primește automat acces la fișa completă a clientului sau la alte proiecte.
- Calitatea de colaborator nu schimbă `projects.manager_id` și nu acordă dreptul de a repartiza responsabilul principal.
- Operațiile trebuie validate server-side; ascunderea butoanelor în UI nu reprezintă control de securitate.
- Această confirmare privește strict administrarea colaboratorilor. Nu reprezintă confirmarea propunerii separate privind vizibilitatea și repartizarea înregistrărilor neatribuite.

**Stadiu:** decizia este aprobată și documentată. Nu s-au creat permisiuni, tabele, funcții sau politici în Supabase live.
### Inventar suplimentar — căutare scrieri atribuire în repository (13 decembrie 2026)
- Căutarea statică a scrierilor directe a reconfirmat UPDATE-ul generic din Crm/clienti.html și cele două fluxuri de editare proiect din Crm/proiecte.html și Crm/fisa-proiect.html.
- Crm/oferte.html conține UPDATE-uri de cleanup pentru arhivarea proiectului/clientului creat de RPC atunci când finalizarea ofertei eșuează. Acest flux trebuie protejat la refactorizare: cleanup-ul nu trebuie să atingă proiectul/clientul preexistent ales explicit.
- supabase/functions/valmex-chat-api/index.ts construiește datele clientului importat din chat cu assigned_to egal responsabilului conversației sau angajatului curent. Este o atribuire inițială backend, nu o schimbare de responsabil existent; trebuie păstrată doar dacă utilizatorul curent are dreptul de a crea/importa clientul și dacă responsabilul rezultat este valid și activ.
- phone/phone-data.js doar citește assigned_to; webhook-ul Moldcell copiază responsabilul clientului în phone_calls.assigned_to. Această copiere privește înregistrarea apelului, nu modifică assigned_to pe client.
- Căutarea în codul indexat GitHub nu poate garanta inventarierea tuturor scripturilor externe, codului deployat separat sau referințelor din build-uri. Verificarea funcțiilor Edge deployate rămâne necesară.

### Decizie aplicată în model — administrarea colaboratorilor
- Confirmare utilizator: numai administratorul poate acorda și revoca accesul colaboratorilor la proiecte.
- Accesul colaboratorilor rămâne strict la proiectul desemnat; nu oferă acces la toate proiectele clientului și nu schimbă responsabilul principal.
- Această decizie nu aprobă automat propunerea separată privind vizibilitatea/repartizarea clienților și proiectelor neatribuite.

### Audit Edge Functions deployate — atribuire și permisiuni (13 decembrie 2026)
**Verificare read-only prin Supabase Management MCP; fără deploy, modificări de cod sau schimbări în baza activă.**

#### Inventar și constatări
- Inventarul live conține 16 Edge Functions active. Majoritatea au `verify_jwt=false`; acest flag nu demonstrează singur o vulnerabilitate, deoarece unele funcții validează tokenul în cod sau folosesc autentificare specifică webhook-urilor. Fiecare funcție trebuie evaluată după contractul său real.
- `admin-manage-employees` este deployată la versiunea 24 și nu este prezentă ca sursă completă în repository-ul ramurii inspectate. Sursa deployată a fost citită direct, fără a extrage secrete.
- Funcția verifică manual Bearer token prin `auth.getUser(token)`, apoi verifică în profil rolul exact `administrator` și `active=true`. Verificarea administratorului precedă operațiile administrative.
- Pentru acțiunea de creare a angajatului, allowlist-ul deployat este limitat la: `calculator.access`, `chat.access`, `clients.view`, `documents.view`, `finance.costs`, `finance.revenue`, `materials.view`, `notifications.manage`, `projects.view`, `quotes.create`, `warranty.view`. Nu include drepturile de arhivă/recuperare, telefonie sau viitoarele drepturi de atribuire.
- Pentru `set_permissions`, Edge Function validează forma cheilor, apoi apelează RPC `admin_replace_employee_permissions`; allowlist-ul efectiv este în funcția SQL, nu în Edge Function.
- Definiția live actuală a RPC-ului SQL nu include `trash.view`, `trash.restore`, `phone.access`, `phone.recordings`, `clients.assign` sau `projects.assign`. Migrarea de aliniere existentă în ramura Git nu a fost aplicată live.
- Prin urmare, există o diferență confirmată între interfața de permisiuni, allowlist-ul pentru creare cont din Edge Function deployată și allowlist-ul RPC live. Nu trebuie presupus că adăugarea unei permisiuni în UI o face utilizabilă în fluxul de creare sau editare.
- `valmex-chat-api` este deployată la versiunea 73 și folosește un client administrativ pentru operații backend. În fluxul de import al clientului din chat, atribuirea inițială este stabilită din responsabilul conversației sau angajatul curent. Acest flux trebuie inclus în modelul final: responsabilul rezultat trebuie să fie activ și valid, iar crearea clientului trebuie să respecte regulile aprobate. Nu s-a modificat funcția.
- `github-repo-bridge` este deployată la versiunea 14 cu `verify_jwt=true`; verifică suplimentar tokenul și rolul administratorului activ înainte de operațiile GitHub. Nu face parte din fluxul de atribuire CRM și nu a fost modificată.

#### Consecințe pentru implementare
1. Înainte de activarea noilor permisiuni, trebuie actualizate împreună: editorul angajaților, allowlist-ul `create` din `admin-manage-employees`, RPC-ul SQL pentru `set_permissions`, funcțiile de atribuire și testele.
2. Pentru modelul aprobat, numai administratorul atribuie/reatribuie clienți și proiecte. Nu se adaugă `clients.assign` sau `projects.assign` în lista permisiunilor angajaților; acțiunile vor fi rezervate rolului administrator prin verificare server-side explicită. Permisiunile `clients.view_unassigned` și `projects.view_unassigned` nu se introduc.
3. Sursa deployată a `admin-manage-employees` trebuie adusă sub controlul repository-ului înainte de o modificare viitoare, după verificarea dependențelor și a versiunii active. Nu se suprascrie funcția live pe baza unei surse parțiale.
4. Trebuie inspectate și celelalte Edge Functions care citesc/scriu clienți, proiecte, conversații și notificări; verificarea de până acum nu reprezintă audit complet al tuturor fluxurilor.
5. Flag-ul `verify_jwt=false` se evaluează funcție cu funcție. Pentru endpoint-urile publice/webhook se păstrează autentificarea specifică; pentru operațiile CRM cu efect privilegiat se cere verificarea tokenului și autorizarea rolului/entității în cod.

#### Stadiu
Constatările sunt documentate pentru proiectarea securității. Nu s-au schimbat Edge Functions deployate, allowlist-uri live, permisiuni, tabele sau politici RLS. Nu s-au efectuat teste de creare/modificare cont, iar noile drepturi de atribuire nu sunt implementate.

### Audit suplimentar Edge Functions — notificări și fluxuri cu date CRM (13 decembrie 2026)
**Citire read-only a surselor deployate; nu s-au trimis notificări și nu s-au modificat funcții.**

- `valmex-reminder-push` v19 citește clienți/proiecte/remindere cu client administrativ, verifică dacă entitățile legate există și sunt active și apoi actualizează starea reminderelor/notificărilor. Verificarea activității nu este echivalentă cu verificarea scope-ului utilizatorului; fiind flux backend de notificare, trebuie stabilit clar cine îl poate declanșa și dacă notificarea poate dezvălui date unui destinatar fără acces curent.
- `valmex-fcm-events` v7 rezolvă proiecte, clienți și oferte active, inclusiv relațiile `quotation_projects`, și pregătește notificări pentru sarcini/proiecte. Verifică existența/activitatea entităților, dar această verificare nu demonstrează că destinatarul are acces la înregistrarea CRM după realocare.
- `valmex-lead-intake` v14 folosește cheia administrativă pentru înregistrarea evenimentelor de lead și notificări. În fragmentele verificate nu a fost identificată o scriere directă în `clients` sau `projects`; nu trebuie confundat evenimentul public de lead cu un client CRM atribuit.
- `valmex-native-push-send` v14 are `verify_jwt=false`, dar validează manual tokenul Bearer, apoi verifică profilul activ și rolul admin/administrator înainte de trimiterea broadcast. Nu este flux de acces la clienți/proiecte.
- Aceste funcții folosesc acces server-side privilegiat pentru operații tehnice/notify. RLS pentru utilizatorii CRM nu filtrează automat interogările executate cu cheia administrativă; fiecare funcție trebuie să aplice propriile reguli pentru identitatea apelantului, destinatar și entitatea notificată.
- Pentru modelul nou, notificările către fostul responsabil trebuie oprite după realocare, cu excepția unor evenimente istorice explicit permise. Colaboratorii primesc notificări numai pentru proiectul la care au acces activ. Responsabilul clientului poate primi notificări pentru proiectele clientului conform moștenirii de acces aprobate.
- Inventarul nu este încă complet: trebuie inspectate integral verificările de autentificare/semnătură, apelanții și toate funcțiile rămase, inclusiv endpoint-urile tracker, push subscribe/unsubscribe și test-broadcast. Nu se trage concluzia că un endpoint este sigur doar din `verify_jwt` sau CORS.

**Stadiu:** audit parțial al funcțiilor deployate. Nicio Edge Function nu a fost modificată sau redeployată; nu s-au schimbat date, RLS sau Storage.

### Audit finalizat — Edge Functions rămase și suprafața publică (13 decembrie 2026)
**Citire read-only a surselor deployate. Nu s-au făcut apeluri de test către endpoint-uri, nu s-au trimis notificări și nu s-au schimbat funcții.**

#### Funcții tracker și push
- `valmex-auto-tracker-event` v7 este endpoint public fără JWT obligatoriu. Verifică originea VALMEX, formatul visitor UUID, tipul evenimentului, segmentul și consimțământul transmis. Folosește cheia administrativă pentru a crea/actualiza vizitatori, evenimente și scoruri; conversia `lead_submit` este delegată unui RPC atomic. Nu operează direct asupra registrului `clients/projects` în codul inspectat. Validarea CORS/origin nu substituie verificarea datelor de intrare sau limitele anti-abuz.
- `valmex-auto-tracker-click` v1 acceptă un `attempt_id` UUID și marchează ca accesată o trimitere existentă cu status sent. Endpoint-ul este public și se bazează pe caracterul greu de ghicit al identificatorului; trebuie verificat dacă RPC-ul/istoricul limitează asocierea și dacă un click poate fi atribuit doar încercării corecte.
- `valmex-native-push-subscribe` v7 salvează abonamente și le poate lega de un visitor UUID. Protecția principală este originea browserului și validarea structurii abonamentului; acestea nu reprezintă autentificare a utilizatorului CRM. Datele sunt înregistrări de push publice, nu atribuiri de clienți.
- `valmex-native-push-unsubscribe` v1 dezactivează abonamentul după endpoint URL, fără autentificare suplimentară în codul inspectat. Cunoașterea endpoint-ului poate permite dezactivarea abonamentului; recomandată verificare prin token de abonament/secret de dezabonare sau altă dovadă de posesie înainte de o schimbare viitoare.
- `valmex-native-push-test` v7 validează Bearer token și profil admin activ înainte de testarea unui singur dispozitiv.
- `valmex-auto-tracker-test-broadcast` v3 este dezactivată intenționat și răspunde HTTP 410; nu execută broadcast.
- `valmex-auto-tracker-sender` v8 și `valmex-auto-tracker-dispatcher` v1 validează secretul cron prin RPC; sender-ul are și cale de autentificare admin pentru rulare manuală, iar expedierea folosește operații atomice de claim/limitare. `sender-preview` v2 și `worker-preview` v3 cer token și verifică profilul/rolul înainte de preview.
- `valmex-auto-tracker-click`, subscribe și unsubscribe nu acordă acces la clienți/proiecte și trebuie tratate separat de RLS-ul CRM.

#### Inventar Edge Functions
Au fost inventariate 17 funcții active:
`admin-manage-employees`, `github-repo-bridge`, `valmex-auto-tracker-click`, `valmex-auto-tracker-dispatcher`, `valmex-auto-tracker-event`, `valmex-auto-tracker-sender`, `valmex-auto-tracker-sender-preview`, `valmex-auto-tracker-test-broadcast`, `valmex-auto-tracker-worker-preview`, `valmex-chat-api`, `valmex-fcm-events`, `valmex-lead-intake`, `valmex-native-push-send`, `valmex-native-push-subscribe`, `valmex-native-push-test`, `valmex-native-push-unsubscribe`, `valmex-reminder-push`.
- `verify_jwt=false` apare la mai multe funcții. Pentru funcțiile publice, unele validează explicit token, secret cron sau origine și altele folosesc contract public de consimțământ; verificarea trebuie făcută după modelul endpoint-ului, nu doar după flag.
- Funcțiile care folosesc service role ocolesc RLS în operațiile lor server-side. Pentru operațiile CRM trebuie să valideze identitatea apelantului, rolul, scope-ul entității și dreptul destinatarului la notificare. Funcțiile publice de tracker/push nu trebuie să poată modifica responsabilul unui client/proiect.
- CORS și verificarea headerului Origin nu sunt mecanisme de autorizare; cererile non-browser pot falsifica headerul. Operațiile sensibile trebuie să aibă dovadă de autentificare/posesie și validare server-side.
- Acesta este un audit static al surselor deployate disponibile în Supabase Management MCP. Nu include testare dinamică, verificarea tuturor apelanților din site, analiza completă a tuturor RPC-urilor tracker sau verificarea secretelor/configurațiilor.

#### Priorități de remediere
1. Înainte de migrarea scope: sincronizarea sursei `admin-manage-employees` v24 cu repository-ul și alinierea allowlist-urilor UI, Edge Function și RPC SQL.
2. Definirea helper-elor comune de scope și aplicarea lor la RLS, Storage, RPC și notificările CRM.
3. Restricționarea funcțiilor de notificare astfel încât destinatarul să fie autorizat la momentul trimiterii, nu doar entitatea să fie activă.
4. Separat de arhitectura CRM: revizuirea autentificării pentru dezabonarea push și a legării click-urilor tracker.
5. Teste negative cu sesiuni autentificate și apeluri API directe înainte de orice deploy.

**Stadiu:** inventarul tuturor celor 17 funcții active a fost obținut și sursele rămase relevante au fost inspectate static. Nu s-a făcut testare dinamică și nu s-au modificat funcții, permisiuni, date, RLS sau Storage.

### Audit Supabase Security Advisors — SECURITY DEFINER și tabele fără politici RLS (13 decembrie 2026)
**Rezultat citit din Security Advisors Supabase; interogările SQL de verificare au fost read-only. Nicio recomandare nu a fost aplicată automat.**

#### Avertizări confirmate de advisor
- 5 tabele au RLS activ, dar nu au politici: `chat_offer_intakes`, `chat_rate_limits`, `offer_save_idempotency`, `valmex_auto_tracker_delivery_attempts`, `valmex_auto_tracker_guard_audit`. Acest lucru poate fi intenționat pentru tabele operate exclusiv de funcții server-side/service role. Trebuie verificate GRANT-urile, apelanții și necesitatea accesului direct înainte de a adăuga politici; nu se deschide accesul doar pentru a elimina avertizarea.
- 1 funcție SECURITY DEFINER este executabilă de rolul `anon`: `public.valmex_verify_warranty(p_code text)`. Funcția este un endpoint de verificare publică a garanției și returnează numai codul, starea, categoria lucrării și datele de acceptare/valabilitate/emitere; nu returnează numele, telefonul sau adresa clientului. Accesul public pare să fie funcțional intenționat, dar trebuie păstrat numai dacă verificarea publică este cerință explicită. Funcția folosește `search_path=public`, spre deosebire de `search_path` gol folosit de alte funcții; se recomandă calificarea completă a obiectelor și setarea `search_path` gol la o revizie controlată, fără a elimina endpoint-ul public înainte de confirmarea fluxului.
- 21 funcții SECURITY DEFINER pot fi apelate de `authenticated`. Avertizarea nu dovedește singură o vulnerabilitate: fiecare funcție trebuie verificată pentru `auth.uid()`, rol activ, permisiune, validarea entității și scope. Nu se revocă în bloc EXECUTE, deoarece poate întrerupe fluxuri CRM legitime.
- Advisor raportează și Leaked Password Protection dezactivată. Este o setare Auth separată de arhitectura scope; trebuie evaluată și activată separat, după verificarea impactului asupra autentificării.

#### Funcții SECURITY DEFINER prioritare pentru verificare scope
- `valmex_create_manual_offer`: are autentificare și `quotes.create`, dar nu verifică accesul utilizatorului la client/proiect; actualizează datele clientului existent și creează mereu proiect nou. Remedierea UI + RPC rămâne obligatorie.
- `valmex_convert_quotation_to_project`: verifică roluri și permisiuni de ofertă/proiect, dar nu verifică scope-ul ofertei/clientului înainte de a crea proiectul. Poate crea proiect nou cu managerul setat la utilizatorul apelant; trebuie aliniată regulii de acces și regulii de atribuire numai de administrator.
- `valmex_link_measurement_to_project`: verifică rol și permisiuni, plus concordanța clientului măsurătorii cu proiectul, dar nu verifică dacă apelantul are acces la acel client/proiect.
- `valmex_live_save_offer`: wrapper-ul folosește `auth.uid()` și idempotency, apoi apelează funcția legacy; trebuie verificată funcția legacy și toate efectele ei asupra clientului/proiectului.
- `archive_crm_record`: verifică administratorul activ prin `auth.uid()`/rol, potrivit politicii de arhivare aprobată.
- `restore_crm_record`: permite și angajaților cu `trash.restore` să restaureze. După restaurare, accesul trebuie recalculat din atribuirea curentă; istoricul atribuirilor și colaborările revocate nu trebuie reactivate automat.
- `valmex_verify_warranty`: acces public fără sesiune, cu date de verificare limitate; necesită revizuire separată a codurilor și protecției anti-enumerare, nu includere în scope-ul obișnuit al angajaților.

#### Decizii tehnice
1. Nicio funcție SECURITY DEFINER nu se revocă în bloc. Se construiește matrice funcție-cu-funcție: apelant, EXECUTE grant, rol, permisiune, scope, efecte, idempotency și audit.
2. Funcțiile care citesc sau modifică date CRM trebuie să folosească aceleași helper-e de scope ca politicile RLS; rolul de modul singur nu este suficient.
3. Pentru orice SECURITY DEFINER nou sau revizuit: `search_path` fix și sigur, obiecte calificate, validare explicită a utilizatorului și grants minime; nu se acordă EXECUTE către PUBLIC implicit.
4. Tabelele fără politici rămân închise pentru rolurile publice până la confirmarea modelului de acces și a GRANT-urilor.
5. Avertizările advisor se retestează după remediere; nu se urmărește doar reducerea numărului de avertizări, ci păstrarea fluxurilor intenționate și eliminarea accesului neautorizat.

**Stadiu:** avertizările și funcțiile prioritare sunt documentate. Nu s-au modificat grants, funcții, politici RLS, setări Auth sau date în Supabase live.

### Revizie detaliată a funcțiilor SECURITY DEFINER accesibile utilizatorilor autentificați (13 decembrie 2026)
**Definițiile au fost citite din Supabase live, fără executarea funcțiilor și fără modificări.**

#### Inventar corectat
- Interogarea controlată a catalogului PostgreSQL a identificat 51 funcții `SECURITY DEFINER` în schema `public`.
- Dintre acestea, 21 au EXECUTE pentru rolul `authenticated`, iar una are EXECUTE pentru `anon`: `valmex_verify_warranty`. Restul sunt rezervate rolurilor interne/serviciilor conform grants-urilor observate.
- Avertizările Security Advisor corespund funcțiilor apelabile prin API; avertizarea nu înseamnă automat că toate sunt vulnerabile.

#### Funcții cu verificare proprie și limitare la utilizatorul curent
- `classify_activity_event`: verifică utilizatorul autentificat și profilul activ; procesează doar evenimentul de activitate care îi aparține utilizatorului curent și este încă neconfirmat.
- `end_work_session`, `pause_work_session`, `resume_work_session`: limitează operația la sesiunea cu `user_id = auth.uid()`; nu permit modificarea pontajului altui angajat prin acești parametri.
- `set_my_avatar_path`: verifică faptul că fișierul este în directorul utilizatorului curent și actualizează numai profilul propriu.
Aceste funcții au controale de proprietate adecvate pentru scopul lor, dar testele de sesiune autentificată rămân necesare.

#### Funcții cu autorizare administrativă explicită
- `review_work_session_correction`: numai administratorul poate aproba/respinge corectările pontajului.
- `valmex_cancel_warranty`, `valmex_delete_warranty`, `valmex_issue_warranty`: numai administratorul activ poate anula, șterge sau emite certificate; operațiile cer motiv unde este cazul și păstrează jurnalul garanției. Emiterea verifică relațiile proiect-client-document-contract.
- `valmex_auto_tracker_admin_stats`: verifică profil activ cu rol admin/administrator înainte de returnarea statisticilor.
- `archive_crm_record`: administrator-only.
Aceste verificări de rol sunt potrivite operațiilor administrative, dar trebuie păstrate grants minime și verificate scenariile de utilizator inactiv.

#### Probleme de scope confirmate
- `start_work_session(p_project_id, p_notes)` verifică autentificarea și existența unui profil cu rol, apoi verifică doar că proiectul există și nu este arhivat. Nu verifică dacă utilizatorul are acces la proiect prin `clients.assigned_to`, `projects.manager_id` sau colaborare activă. Astfel, un angajat care cunoaște ID-ul unui proiect activ poate porni pontaj pentru un proiect din afara scope-ului său. Este un defect de autorizare pe care trebuie să-l corectăm înainte de activarea noului model.
- `valmex_convert_quotation_to_project`, `valmex_create_manual_offer`, `valmex_link_measurement_to_project` au deja documentate lipsurile de scope și/sau de selecție explicită. Acestea rămân priorități critice.
- `restore_crm_record` permite `trash.restore` angajaților, conform permisiunii existente. Restaurarea în sine nu trebuie să redea accesul creatorului inițial sau colaboratorilor revocați; scope-ul trebuie recalculat din atribuirile actuale. Este necesară și verificarea dacă un angajat poate restaura înregistrări pe care nu le poate vedea în mod normal.
- `valmex_verify_warranty` este publică și returnează câmpuri limitate, dar codul este verificat prin potrivire directă, fără un mecanism anti-enumerare evident în definiția funcției. Recomandată limitare de rată și coduri greu de ghicit; păstrarea verificării publice se decide separat de accesul CRM.

#### Ordinea remediilor
1. **Prioritate critică:** adăugarea verificării scope în `start_work_session` înainte de a accepta `p_project_id`; pontajul fără proiect poate rămâne permis dacă este cerință operațională.
2. **Prioritate critică:** refacerea RPC-urilor ofertă manuală, conversie ofertă-proiect și asociere măsurătoare pentru a valida clientul/proiectul în scope-ul apelantului.
3. **Prioritate ridicată:** verificarea `restore_crm_record` față de dreptul de acces la înregistrarea arhivată și regulile de restaurare a relațiilor.
4. **Prioritate separată:** protecția anti-enumerare pentru verificarea publică a garanțiilor.
5. Nu se schimbă grants sau definiții live până când versiunile noi sunt pregătite, testate în mediu de test și aprobate pentru fereastra de mentenanță.

**Stadiu:** inventarul și verificările au fost documentate. Funcțiile live nu au fost executate sau modificate. Nu au fost schimbate grants, RLS, date sau Storage.

### Verificare RLS pentru pontaj și legături cu proiectele (13 decembrie 2026)
**Politicile au fost citite din catalogul live; nu au fost schimbate.**

- `work_sessions` permite INSERT utilizatorului pentru propria sesiune și SELECT propriu, cu vizibilitate suplimentară pentru rolurile administrator/responsabil de șantier. UPDATE este limitat administratorului.
- `work_session_pauses` permite citirea sesiunilor proprii și a unor roluri de coordonare, prin relația cu sesiunea.
- `work_session_activity` limitează inserarea la evenimentele utilizatorului pentru o sesiune proprie activă; citirea este proprie sau administrator.
- `work_session_corrections` limitează cererea la pontajul propriu; citirea este proprie sau administrator, iar UPDATE este administrator-only.
- Politicile RLS pentru pontaj sunt mai restrictive decât multe tabele de proiect, însă funcția SECURITY DEFINER `start_work_session` ocolește verificarea scope la nivelul RPC: verifică doar proiectul activ și nu verifică dacă angajatul are acces la proiect. Politica INSERT directă nu rezolvă acest risc deoarece funcția rulează cu privilegiile owner-ului.
- Pentru remediere, funcția trebuie să verifice accesul la proiect prin helper-ul central de scope, iar administratorul să poată porni pontaj pe proiectele permise. Angajatul poate porni pontaj doar pentru proiectul vizibil în scope-ul său. Sesiunea fără proiect poate rămâne permisă, cu condiția să fie o opțiune operațională intenționată.
- `clients` și `projects` încă au SELECT activ bazat doar pe permisiunea de modul și `deleted_at IS NULL`; nu filtrează `assigned_to`, `manager_id` sau colaboratorii. UPDATE este de asemenea bazat pe permisiune, fără a restrânge modificarea câmpurilor de atribuire la administrator. Aceasta confirmă necesitatea RLS și a unei funcții/RPC administrative pentru schimbarea responsabililor.
- `project_materials` SELECT este bazat pe `projects.view`, fără verificarea accesului la proiectul individual. INSERT/UPDATE sunt bazate pe `materials.manage`, iar DELETE este administrator-only. După introducerea scope-ului, toate operațiile trebuie legate de proiectul părinte, nu doar de permisiunea de modul.

#### Criterii obligatorii pentru testul de pontaj
1. Angajatul nu poate începe sesiune pe proiectul altui responsabil dacă nu are acces explicit.
2. Angajatul poate începe sesiune pe proiectul clientului atribuit lui.
3. Angajatul poate începe sesiune pe proiectul unde este responsabil principal.
4. Angajatul poate începe sesiune pe proiectul la care are colaborare activă.
5. După revocarea colaborării sau realocarea clientului/proiectului, sesiunile noi sunt blocate dacă nu mai există alt temei de acces.
6. Administratorul poate începe sesiune pe orice proiect activ.
7. ID-uri inexistente/arhivate și proiecte asociate altui client sunt respinse.
8. Pontajele fără proiect sunt tratate separat și nu oferă acces la datele proiectului.

**Stadiu:** reguli și cazuri de test documentate; nu au fost executate teste cu sesiuni reale și nu s-a schimbat RLS/RPC live.


### Audit detaliat — restaurarea CRM și conversia ofertă → proiect (13 decembrie 2026)
**Definițiile SQL și EXECUTE grants au fost citite din Supabase live prin interogare read-only. Funcțiile nu au fost executate și nu s-au modificat date sau grants.**

#### `restore_crm_record(p_type, p_id)`
- Funcția este `SECURITY DEFINER`, cu `search_path` gol și EXECUTE acordat rolului `authenticated`.
- Autorizează administratorul sau orice angajat activ care are `trash.restore`; nu verifică dacă angajatul are acces la clientul/proiectul arhivat înainte de restaurare.
- Pentru `client`, reactivează clientul și proiectele copil care au exact același `deleted_at` ca înregistrarea clientului. Nu modifică responsabilul clientului, responsabilul proiectelor sau colaborările.
- Pentru `project`, reactivează proiectul după ID și nu verifică accesul utilizatorului la clientul părinte.
- Funcția numără și returnează relațiile păstrate, dar această listă nu înseamnă că toate relațiile au fost restaurate sau că apelantul are drept de acces la ele.
- Risc: un angajat cu `trash.restore` poate restaura o înregistrare cunoscând UUID-ul, chiar dacă nu are acces normal la ea. După restaurare, RLS-ul actual permite citirea largă pe baza permisiunii de modul; după implementarea scope-ului, accesul trebuie recalculat strict din atribuirea curentă.
- Remediere: verificare server-side pentru dreptul de restaurare și pentru domeniul înregistrării arhivate; restaurarea nu trebuie să reactiveze atribuiri sau colaborări revocate și nu trebuie să acorde acces implicit creatorului.

#### `valmex_convert_quotation_to_project(p_quotation_id)`
- Funcția este `SECURITY DEFINER`, cu `search_path` gol și EXECUTE acordat rolului `authenticated`.
- Verifică rolurile `administrator`, `vanzari`, `responsabil_santier` și permisiunile `quotes.create` + `projects.view`, dar nu verifică dacă apelantul are acces la oferta/clientul asociat.
- Dacă oferta are deja `project_id`, returnează proiectul asociat fără verificare explicită de scope asupra proiectului.
- Dacă oferta nu are proiect, creează un proiect nou și setează `manager_id` și `created_by` la utilizatorul apelant. Aceasta ocolește regula arhitecturală încă neimplementată conform căreia numai administratorul poate atribui/re-atribui responsabilul principal.
- Asociază automat măsurătoarea clientului dacă există exact una nelegată și documentele clientului nelegate care corespund codului ofertei. Aceste efecte trebuie protejate de aceeași validare de scope și de apartenență.
- Remediere: verificarea accesului la ofertă și client înainte de orice citire/returnare sau modificare; atribuirea managerului trebuie stabilită prin regula administrativă aprobată, nu automat prin identitatea apelantului; validarea idempotentă și a legăturilor trebuie păstrată.

#### Prioritate
1. Înainte de activarea modelului nou: închiderea accesului de restaurare pe UUID fără scope și validarea efectelor secundare la restaurarea clientului/proiectului.
2. Refacerea conversiei ofertă-proiect pentru a aplica scope și regula de atribuire a responsabilului.
3. Teste negative cu angajat fără acces, responsabil client, manager proiect, colaborator activ/revocat și administrator.
4. Păstrarea grants-urilor necesare fluxului numai după testarea versiunilor corectate; nu se revocă în bloc EXECUTE.

**Stadiu:** constatări adăugate planului din ramura de mentenanță. Nu s-a aplicat nicio schimbare în Supabase live și nu s-a făcut deploy.

### Decizie aprobată — accesul la înregistrările neatribuite

**Confirmare explicită a utilizatorului: 13 decembrie 2026.**

- Numai administratorul poate vedea clienții și proiectele fără responsabil și le poate repartiza.
- Angajații nu văd înregistrările neatribuite.
- Angajații văd clienții atribuiți lor și proiectele la care au acces prin responsabilitatea principală sau colaborare activă.
- Permisiunea de modul (de exemplu `clients.view` sau `projects.view`) nu acordă singură acces la toate înregistrările.
- Înregistrările fără responsabil rămân administrabile doar de administrator până la repartizare.
- Repartizarea și schimbarea responsabilului sunt operații administrative, auditate; creatorul înregistrării nu păstrează accesul doar pentru că a creat-o.
- Colaboratorii au acces doar la proiectul pentru care administratorul le-a acordat drepturi, nu la fișa clientului sau la alte proiecte.

Această regulă este aprobată pentru proiectarea arhitecturii. Aplicarea ei în Supabase live rămâne condiționată de migrare, backup, teste de acces și autorizare explicită pentru fereastra de mentenanță.


### Proiectare model central de acces — versiunea de lucru (13 decembrie 2026)
**Această secțiune este specificație tehnică pentru implementare și testare pe ramura de mentenanță. Nu reprezintă o migrare aplicată.**

#### 1. Modelul de acces aprobat
Permisiunea de modul și accesul la înregistrare sunt două verificări independente. O operație este permisă numai dacă ambele sunt adevărate:
- utilizatorul are permisiunea funcțională necesară;
- utilizatorul are scope activ asupra clientului/proiectului vizat.

Funcții helper propuse, cu utilizatorul derivat din `auth.uid()` în apelurile publice:
- `can_access_client(client_id)`: administrator activ sau client activ cu `assigned_to = auth.uid()`. Nu acordă acces pe baza `created_by`.
- `can_access_project(project_id)`: administrator activ sau proiect activ pentru care utilizatorul este `projects.manager_id`, este responsabilul clientului părinte (`clients.assigned_to`) sau are colaborare activă în tabela de acces la proiect.
- Un proiect fără responsabil poate fi totuși accesibil angajatului dacă acesta are o colaborare activă aprobată de administrator. Dacă nu există niciunul dintre temeiurile de acces, proiectul este vizibil numai administratorului.
- O colaborare la proiect nu acordă acces la fișa clientului sau la alte proiecte ale aceluiași client.
- Accesul moștenit de la client permite acces la proiectele active ale acelui client; realocarea clientului schimbă imediat acest temei de acces, dar nu șterge responsabilul de proiect sau colaborările independente.
- `created_by` rămâne informație de audit și nu este temei de acces.

#### 2. Tabela de colaboratori
Propunere: `public.project_access` cu:
- `id uuid primary key`;
- `project_id uuid not null references projects(id)`;
- `user_id uuid not null references profiles(id)`;
- `granted_by uuid not null references profiles(id)`;
- `granted_at timestamptz not null default now()`;
- `revoked_by uuid null references profiles(id)`;
- `revoked_at timestamptz null`;
- `reason text null`.
Reguli:
- Numai administratorul activ poate acorda/revoca accesul, prin RPC dedicat.
- Păstrăm istoricul; revocarea completează `revoked_at/revoked_by`, nu șterge rândul.
- Cel mult o colaborare activă pentru perechea `project_id,user_id`; constrângere unică parțială.
- Nu permitem acordarea către profil inactiv sau către administrator (administratorul are acces global).
- Colaborarea nu modifică `projects.manager_id`.
- RLS nu permite angajaților să citească integral istoricul de acces sau să scrie direct în tabel; accesul la administrarea colaboratorilor este prin funcții administrative controlate.

#### 3. Istoricul atribuirilor
Propunere: `public.crm_assignment_history` pentru auditul schimbărilor de responsabil:
- entitate: `client` sau `project`;
- `entity_id uuid`;
- `old_assignee uuid null`, `new_assignee uuid null`;
- `changed_by uuid`, `changed_at timestamptz`, `reason text null`.
Înregistrarea trebuie făcută server-side în aceeași tranzacție cu schimbarea câmpului `clients.assigned_to` sau `projects.manager_id`. Tabela de audit este append-only pentru utilizatorii CRM. Înainte de implementare trebuie aleasă o cheie FK sigură pentru cele două tipuri de entități; nu se adaugă FK polimorf fals către ambele tabele.

#### 4. Modificarea responsabililor
- UPDATE direct din clientul browserului nu trebuie să permită modificarea `clients.assigned_to` sau `projects.manager_id` de către angajați.
- Se introduc RPC-uri administrative separate pentru repartizarea clientului și schimbarea responsabilului principal al proiectului.
- RPC-urile verifică profil activ administrator, profilul destinatar activ, existența și starea entității, motivul unde este cerut, apoi actualizează și scriu auditul atomic.
- UI-ul angajaților poate afișa responsabilul, dar nu oferă control de modificare.
- Operațiile de atribuire nu se bazează pe ascunderea câmpurilor din interfață; RLS/grants/RPC sunt obligatorii.

#### 5. Matricea de aplicare
- `clients`: SELECT/UPDATE/DELETE soft numai cu permisiunea relevantă și `can_access_client`; atribuirea exclusiv prin RPC admin.
- `projects`: SELECT/UPDATE numai cu permisiunea relevantă și `can_access_project`; schimbarea managerului exclusiv prin RPC admin.
- Înregistrări legate direct de proiect: scope prin `can_access_project(project_id)`.
- Înregistrări legate numai de client: scope prin `can_access_client(client_id)`.
- Înregistrări cu ambele legături: ambele FK trebuie să fie coerente; accesul se acordă prin relația proiectului/clientului, fără a permite o legătură inconsistentă să lărgească scope-ul.
- Relații indirecte (plăți→contract→proiect, documente de contract→contract→proiect, item-uri→ofertă→proiect, rezumate financiare→proiect) folosesc helper-ul proiectului părinte și verifică integritatea legăturii.
- Remindere/orfani fără client, proiect sau ofertă validă nu devin vizibile global; accesul lor se limitează la autorul/assignee-ul propriu și permisiunea funcțională până la reconcilierea datelor.
- Storage privat: citirea fișierului trebuie să verifice documentul asociat și scope-ul client/proiect al acelui document; permisiunea de modul singură nu este suficientă. Upload-ul trebuie să valideze aceeași asociere înainte de a salva metadatele. Bucket-urile interne și chat se tratează prin politici distincte, nu se amestecă cu accesul la documentele clientului.

#### 6. Cerințe pentru helper-ele SECURITY DEFINER
- `search_path = ''`, nume de schemă/tabel/funcție complet calificate.
- Utilizatorul obișnuit nu poate transmite arbitrar un `user_id` care să-i substituie identitatea; helper-ul public derivă identitatea din `auth.uid()`.
- Verifică profil activ și normalizează rolurile `admin`/`administrator` într-un singur helper intern.
- EXECUTE acordat numai rolurilor necesare; fără grant implicit către `PUBLIC`.
- Funcțiile de administrare verifică explicit administratorul activ și nu se bazează numai pe permisiuni UI.
- Testează recursia RLS și bypass-ul owner/service role; funcțiile helper trebuie proiectate să evite recursia politicilor.

#### 7. Migrare și ordine de implementare
1. Inventar complet al politicilor/grants și testarea schemei existente; identificarea tuturor apelurilor UI/RPC/Edge.
2. Migrare additive pentru tabela de colaboratori, audit și indexuri; fără schimbarea imediată a politicilor existente.
3. Crearea helper-elor și RPC-urilor administrative, apoi teste unitare SQL.
4. Actualizarea RLS pentru clienți/proiecte și toate tabelele copil/indirecte într-un singur set coerent.
5. Alinierea Storage policies și Edge Functions/notifications la scope.
6. Actualizarea interfețelor de atribuire și selectorilor Client/Proiect.
7. Teste negative pe roluri și scope, apoi verificare browser desktop/tabletă/telefon.
8. Aplicare live doar în fereastra unică de mentenanță, după backup verificat și aprobare explicită.

#### 8. Puncte care necesită verificare înainte de SQL final
- Dacă utilizatorul cu rol operațional `responsabil_santier` trebuie să aibă vreo vizibilitate globală specială. În modelul de mai sus nu primește excepție globală fără atribuire/colaborare; orice excepție trebuie aprobată separat.
- Cum sunt tratate ofertele fără proiect: propunere de scope prin clientul asociat; dacă nu au client, numai autorul activ și administratorul, cu permisiunile aferente.
- Dacă documentele interne de cost trebuie să urmeze scope-ul proiectului plus `quotes.internal_costs`, nu doar permisiunea financiară. Propunerea este să fie necesare ambele.
- Reminderele și activitățile orfane trebuie raportate și remediate controlat, fără atribuiri automate speculative.

**Stadiu:** model proiectat la nivel de specificație. Nicio tabelă, funcție, politică RLS, grant sau Storage policy nu a fost creată ori modificată în Supabase live.

### Confirmare — cele trei reguli operaționale pentru scope

**Confirmare explicită a utilizatorului: 13 decembrie 2026.**

1. Rolul `responsabil_santier` nu primește vizibilitate globală implicită. Accesul său la clienți/proiecte este determinat de atribuirea clientului, responsabilitatea principală a proiectului sau colaborarea activă autorizată.
2. Ofertele fără proiect sunt accesibile prin clientul asociat, dacă utilizatorul are acces la acel client și permisiunea de ofertă necesară. Dacă oferta nu are client, accesul este limitat la autorul activ și administrator, cu permisiunile funcționale aferente.
3. Costurile interne necesită simultan permisiunea `quotes.internal_costs` și acces activ la proiectul/clientul asociat. Permisiunea financiară singură nu acordă acces la înregistrări din afara scope-ului.

Aceste reguli sunt aprobate pentru proiectarea și testarea arhitecturii. Aplicarea în Supabase live rămâne condiționată de backup verificat, teste complete și autorizare explicită pentru fereastra de mentenanță.
