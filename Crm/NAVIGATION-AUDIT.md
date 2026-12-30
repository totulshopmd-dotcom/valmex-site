# Audit navigare CRM VALMEX

## Scop
Unificarea navigării, păstrând modulele, autentificarea și verificările de permisiuni existente.

## Arhitectura constatată
- `modules/module-registry.js`: catalog central de module și grupuri.
- `services/permissions.js`: filtrare UI în funcție de rol/permisiuni; Supabase RLS rămâne controlul autoritativ.
- `dashboard.html`: renderer propriu de navigare alimentat de catalog (actualizat anterior).
- `components/app-shell.js`: sidebar pentru paginile construite cu App Shell.
- `components/persistent-nav.js`: adaptor pentru pagini legacy; se oprește dacă pagina Dashboard, globalbar existent sau root `valmexApp` este detectat.
- `modules/module-config.js`: configurări pentru paginile bazate pe App Shell.

## Verificări făcute
- Catalogul include 22 de module, cu Dashboard.
- Maparea centrală de permisiuni a fost completată pentru employees, finance, reports, audit, settings și cms.
- Auto Lead Tracker este mapat la `clients.view`.
- Paginile shell simple (sarcini, contracte, documente, financiar, garanții, intervenții, rapoarte, notificări, setări, audit) folosesc App Shell și configurația de modul.
- `persistent-nav.js` nu montează bara sa pe paginile care conțin `valmexApp`, evitând meniu dublu acolo.

## Probleme / verificări rămase
1. Dashboard și App Shell încă au renderer-e distincte; catalogul comun este reutilizat, dar stilul și implementarea nu sunt încă un singur renderer.
2. Permisiunile UI nu înlocuiesc Supabase RLS. Verificarea politicilor RLS pentru fiecare tabel este în afara acestei etape de navigare.
3. Nu s-a efectuat test browser pe mobil/desktop și nici test complet cu conturi de roluri diferite.
4. Trebuie verificată maparea permisiunilor în Dashboard și App Shell pentru fiecare rol real, inclusiv module admin.
5. Paginile legacy trebuie inspectate individual pentru meniuri și linkuri locale duplicate.

## Modificări publicate în etapa curentă
- Registry central și renderer Dashboard.
- Maparea Lead Tracker la permisiunea de client.
- Mapări centralizate suplimentare pentru angajați, financiar, rapoarte, jurnal, configurări și CMS.
- Curățare format în registry.

## Criteriu de încheiere
Navigarea nu va fi declarată finalizată până când paginile, linkurile, permisiunile pe roluri și afișarea responsive nu sunt verificate în browser.


## Continuare — verificare pagini legacy și App Shell
- App Shell Dashboard link a fost aliniat la href/title din registrul central, cu fallback Dashboard.html. Commit bdb93f9.
- Paginile legacy verificate prin inspectarea HTML: lead-tracker, clienti, proiecte, chat, pontaj și oferte. Acestea au antete proprii; adaptorul persistent adaugă o bară de navigare comună, astfel aspectul cu două zone de branding/header trebuie evaluat vizual și nu eliminat automat.
- Lead Tracker are link direct către Dashboard în header; Oferte are buton Dashboard și logout. Aceste controale sunt funcționale locale potențiale și trebuie păstrate până la testarea comportamentului.
- Materiale folosește App Shell; persistent-nav este inclus, dar adaptorul se oprește la detectarea root valmexApp, evitând montarea barei duplicate.
- Inspecția HTML nu constituie test browser; încă nu confirmăm starea responsive, interacțiuni sau navigarea efectivă cu sesiuni/roluri.


## Continuare — accesibilitatea barei legacy
- Bara persistentă legacy a primit legătura explicită `aria-controls` între butonul de meniu și panoul de module.
- Adăugate stări de focus vizibile pentru buton, linkurile din meniu și linkul către website, utile navigării cu tastatura.
- Modificare limitată la componenta de navigare; nu au fost schimbate linkurile de module, filtrele de rol sau funcțiile paginilor.
- Commit `816e401`: îmbunătățirea accesibilității navigării legacy.
- Validarea în browser și cu tastatura rămâne neefectuată.


## Continuare — semantica meniului și curățare CSS
- Eliminată declarația redundantă `position:sticky;top:0` din stilul barei; comportamentul sticky nu a fost eliminat (nu era definit ca parte din componenta originală în această declarație redundantă).
- Butonul de meniu indică și faptul că deschide un meniu (`aria-haspopup`), alături de `aria-controls` și starea `aria-expanded` actualizată la deschidere/închidere.
- Commit `7b9aeb1`.
- Paginile Clienți/Proiecte/Lead Tracker au header local și bara legacy; momentan nu eliminăm controale locale până la testare browser.


## Continuare — corectarea ordinii de inițializare în App Shell
- Inspecția statică a identificat o eroare de inițializare în rendererul sidebar: variabila Dashboard era utilizată înainte de declararea sa (`const`), ceea ce putea opri construirea meniului cu ReferenceError.
- Declararea referinței la modulul Dashboard a fost mutată înainte de generarea HTML-ului linkului.
- Remedierea este punctuală; filtrarea permisiunilor și linkurile rămân neschimbate.
- Nu s-a efectuat test browser, deci confirmarea runtime rămâne necesară.


## Continuare — verificare statică a destinațiilor și fișierelor CRM
- Verificarea directorului `Crm` prin GitHub Contents API confirmă existența fișierelor HTML pentru toate cele 22 de destinații din catalogul `module-registry.js` (inclusiv `admin.html`, `fisa-proiect.html`, `calculator-live.html` și paginile App Shell). Nu a fost identificată, în lista verificată, o destinație lipsă pentru href-urile catalogului.
- Identificate fișiere cu conținut de numai 1 byte: `Crm/Vasile.html`, `Crm/components/Index.html` și `Crm/services/Index.html`. Acestea sunt anomalii/posibile fișiere placeholder; nu au fost șterse, deoarece nu este confirmat că sunt nefolosite.
- Paginile wrapper App Shell pentru `contracte`, `documente`, `financiar`, `garantii`, `interventii`, `notificari`, `rapoarte`, `sarcini` și `setari` sunt foarte mici (aprox. 757–760 bytes), iar configurațiile sunt centralizate în `module-config.js`. Acest lucru nu confirmă implementarea funcțională a acestor module: unele pot fi ecrane placeholder.
- Inspecția statică nu a identificat duplicate de href în catalog; verificarea runtime și compararea tuturor butoanelor locale cu meniurile rămân necesare.
- Commit `f552ab8`: corectarea atributului HTML malformed din butonul navigării legacy.
- Verificarea destinațiilor a fost statică, nu test de browser.


## Continuare — eliminarea fișierelor placeholder create la structurarea folderelor
- Eliminat `Crm/Vasile.html`, `Crm/assets/Index.html`, `Crm/components/Index.html`, `Crm/finance/Index.html` și `Crm/services/Index.html`. Toate erau fișiere de 1 byte cu conținut gol și nu constituiau pagini sau logică CRM.
- Ștergerile au fost publicate separat în branch `main`; directoarele rămân reprezentate de fișierele lor reale.

## Continuare — constatare importantă despre modulele App Shell
- `modules/module-config.js` configurează 11 pagini, dar `components/app-shell.js` le afișează în principal ca structură generică: carduri informative și mesaj de spațiu pregătit, fără implementarea operațională pentru funcțiile descrise.
- Excepții confirmate din codul Shell: mount special pentru modulul Financiar dacă `VALMEX_FINANCE` este disponibil și pentru Materiale dacă `VALMEX_MATERIAL_CATALOG` este disponibil. Restul paginilor shell configurate nu au integrare specială în mount și, în această implementare, sunt ecrane placeholder.
- Acest lucru este o problemă de funcționalitate, nu de navigare. Nu vom transforma aceste pagini în funcționalități noi fără verificarea datelor/tabelelor existente. Următoarea investigație trebuie să inventarieze modulele și conexiunile Supabase, apoi să prioritizăm implementarea și să audităm RLS.


## Continuare — investigarea Calculator LIVE, Oferte și modulele de date

### Calculator LIVE — constatări statice
- Calculatorul LIVE interoghează `material_catalog` pentru chei de configurare și poate aplica valori centrale la parametri precum `tile_cost`, `accessories_percent`, `labor_cost`, `consumables`, `wood_cost_per_m3`, `beam_cost_per_m3` și alți parametri de beton/zidărie.
- Dacă interogarea eșuează sau catalogul nu conține chei, calculatorul păstrează setările locale/default; astfel, centralizarea nu este garantată în toate scenariile. Comportamentul de fallback este important și trebuie testat.
- În fragmentul inspectat, funcția `client(k)` citește `client_price`, dar nu este utilizată în acel bloc; tarifele de vânzare pentru acoperiș la cheie rămân în `roofTariffs`, iar setările calculatorului sunt stocate în `localStorage` per browser. Rezultă două surse de configurație (catalog central și browser), nu o centralizare completă.
- Nu modificăm acum calculatorul sau prețurile. Urmează inventarierea exactă a cheilor calculatorului, a setărilor locale, a salvării ofertelor și a datelor istorice.

### Oferte — constatări statice
- Pagina Oferte verifică accesul UI prin `quotes.create` și citește registrul `quotations`, `quotation_items`, clienți și proiecte.
- Citirea este limitată la 500 oferte în interogarea inspectată; trebuie verificat dacă aceasta afectează listele/istoricul și dacă pagination/filtering este necesar.
- Nu s-a testat fluxul de salvare, revizie, ștergere, asociere proiect/client sau generare PDF în browser.

### Dashboard — constatări statice
- Dashboard folosește registry și filtrează modulele pe permission rows, iar secțiunile de analiză financiară sunt ascunse dacă lipsesc permisiunile relevante.
- Linkul de Dashboard este introdus independent de filtrul modulelor; trebuie verificată intenția accesului de bază la Dashboard pentru fiecare rol, nu presupusă vulnerabilitate.

### Priorități de testare
1. Verificarea sursei de preț calculator: central catalog versus local storage/default.
2. Testarea salvării ofertelor și a istoricului de versiuni, inclusiv limitele de încărcare/listare.
3. Teste cu roluri autorizate și neautorizate pentru calculator, cost intern și profit intern.
4. Confirmarea că exporturile client nu includ costuri sau marje interne.
5. Testarea browserului pe telefon, tabletă și desktop înainte de refactorizare.


## Continuare — remediere acces la diferența internă în PDF
- Inspecția `makePdf('internal')` a identificat că rândul „Diferență înainte de alte cheltuieli” era afișat în calculul intern PDF indiferent de permisiunea separată `quotes.internal_profit`, deși interfața calculatorului condiționa afișarea de această permisiune.
- Remediat în `Crm/calculator-live.html`: rândul diferenței este inclus în PDF numai dacă `crmAccess.internalProfit` este true. Costurile interne rămân protejate prin verificarea `quotes.internal_costs`.
- Commit `d5f61f3`.
- Verificare: confirmare statică a codului modificat; nu s-a testat PDF-ul în browser sau cu conturi reale. Recomand test cu rol având `quotes.internal_costs` fără `quotes.internal_profit`.


## Continuare — fluxul Calculator LIVE către CRM

### Salvare în dosarul CRM
- Butonul „Adaugă la clienți în CRM” folosește RPC-ul Supabase `valmex_live_save_offer`, în loc să creeze separat client/proiect/ofertă din browser. Codul verifică sesiunea și profilul activ înainte de apel.
- Salvarea confirmă în UI client, proiect, măsurătoare și ofertă numai dacă RPC-ul returnează identificatorii necesari.
- După RPC, PDF-ul clientului este generat, încărcat în Storage și înregistrat în tabela `documents`.
- În sesiunea curentă de browser, rezultatul RPC este păstrat în `crmSaveResult`; retry-ul după eșecul încărcării PDF-ului reutilizează rezultatul, reducând riscul duplicării în aceeași sesiune. La refresh, variabila se pierde, deci protecția împotriva duplicării după o salvare parțială nu este confirmată.
- PDF-ul este încărcat cu `upsert:true`, dar înregistrarea `documents` este creată prin `insert`; retry repetat după încărcare reușită și inserare eșuată poate produce fișier/înregistrări inconsististente. Necesită verificarea constrângerilor, RPC-ului și RLS.
- Nu s-a inspectat încă definiția RPC sau politicile Supabase/storage. Atomicitatea, deduplicarea și securitatea server-side nu sunt confirmate.

### Arhiva Calculator LIVE
- Arhiva locală este păstrată în `localStorage`; sincronizarea cloud utilizează tabela `valmex_live_archives` și contul autentificat.
- Sincronizarea îmbină arhiva locală cu cloud, însă propagarea ștergerilor locale în cloud nu este confirmată.
- Registrul Oferte (`quotations`) este separat de arhiva LIVE; RPC-ul este integrarea pentru dosarul CRM.

### Următorii pași
1. Inspectarea definiției RPC `valmex_live_save_offer`, constrângerilor și idempotency.
2. Inspectarea politicilor RLS pentru tabelele CRM relevante și bucket-ul `valmex-clienti`.
3. Auditul ștergerii din arhiva locală/cloud și al documentelor/PDF-urilor.
4. Teste cu roluri autorizate și neautorizate; browser testing nu a fost efectuat.


## Supabase — audit RPC, RLS și Storage (28.11.2026)
- Proiect Supabase activ verificat: Valmex.md/angajati (ref qejnbbzhpvfjeqzwotwt).
- RPC `valmex_live_save_offer` este SECURITY DEFINER și executabil de authenticated; funcția legacy este SECURITY DEFINER, dar ACL-ul nu acordă execute direct rolului authenticated.
- Wrapperul RPC folosește `auth.uid()`, fingerprint pentru payload și blocare advisory, cu cache idempotent de 5 minute.
- Funcția legacy verifică `calculator.access`, `quotes.create`, profil activ/rol permis și telefon normalizat; verifică duplicatele de client și blochează cazul clientului arhivat cu același telefon.
- Creează proiect, măsurătoare, ofertă și poziții în aceeași funcție legacy; aceasta reduce riscul de salvare parțială în baza de date (tranzacția SQL), deși PDF-ul se procesează separat în client.
- RPC-ul nu verifică explicit `projects.view` în codul inspectat, deși policy-ul INSERT projects cere aceasta. SECURITY DEFINER ocolește RLS, dar validările din funcție rămân obligatorii; verificarea diferenței de permisiuni și impactul trebuie testate înainte de schimbări.
- Policy-urile Storage pentru bucket `valmex-clienti` cer `documents.view` la upload, update și select; policy-ul tabelului documents pentru insert cere `documents.view`. În calculator, salvarea RPC și upload PDF sunt separate: profil cu calculator/quotes permissions dar fără documents.view poate salva datele CRM, însă upload/registrarea PDF poate eșua.
- RLS este activ pe tabelele inspectate. Politicile pentru clients, projects, measurements, quotations, quotation_items, documents și archives sunt restrictive pe rol/permisiuni sau ownership în definițiile verificate; nu s-a efectuat test din sesiuni distincte.
- Nu s-au modificat SQL, RLS sau Storage în acest audit.
- Prioritate: test matrice de roluri pentru permisiunea documents.view în calculator, verificare idempotency după retry și analiză completă a RLS (inclusiv funcțiile helper și bucket access).


## Continuare — audit funcții helper și configurația permisiunilor (28.11.2026)
- `current_user_role()` este SECURITY DEFINER, STABLE și `search_path` gol; returnează rolul profilului autentificat doar dacă profilul este activ. ACL permite apel pentru authenticated.
- `has_crm_permission(key)` este SECURITY DEFINER, STABLE și `search_path` gol; administratorul primește implicit true, iar pentru ceilalți utilizatori permisiunea este citită din `employee_permissions` pentru UID-ul autentificat și profil activ. ACL permite authenticated.
- Aceste helper-e folosesc schema explicită și `auth.uid()`/profilul activ; din definițiile inspectate nu rezultă o expunere prin alegerea obiectelor din search_path.
- Inventarul profilurilor arată momentan un profil activ administrator și un profil activ employee. Pentru profilul employee sunt configurate 11 permisiuni, toate granted: calculator.access, chat.access, clients.view, documents.view, finance.costs, finance.revenue, materials.view, notifications.manage, projects.view, quotes.create și warranty.view.
- **Risc de configurare / acces excesiv:** rolul employee are inclusiv `finance.costs` și `finance.revenue`, precum și permisiuni de gestionare notificări și creare oferte. Nu am schimbat atribuirea: nu este clar dacă acest profil reprezintă un angajat de test sau dacă setul complet este intenționat. Recomand revizuirea manuală a drepturilor, aplicând principiul accesului minim.
- Nu au fost expuse nume sau UUID-uri de profil în raport și nu s-au schimbat permisiuni, SQL sau RLS.
- Wrapperul `valmex_live_save_offer` este SECURITY DEFINER, executabil authenticated; verifică sesiunea, tipul/numărul și dimensiunea pozițiilor, fingerprint-ul, blocarea advisory și cache idempotent de 5 minute înainte de delegarea către funcția legacy. Funcția legacy nu este executabilă direct de authenticated conform ACL inspectat.
- **Următorul test:** matrice de acces pentru profil employee (mai ales finance.costs/revenue și profit/costuri interne), apoi verificarea funcțiilor helper suplimentare și a sincronizării arhivei.


## Continuare — audit activități, acces clienți și arhivă Calculator LIVE
- RLS pentru `clients`: SELECT se bazează pe `clients.view`; INSERT/UPDATE sunt restricționate la administrator/vânzări și permisiunea clients.view; DELETE administrator. Acest lucru limitează modificările, dar lectura este la nivelul tuturor clienților pentru utilizatorii care au permisiunea, nu pe ownership.
- RLS pentru `projects`: SELECT prin `projects.view`; INSERT/UPDATE restricționate pe roluri permise și această permisiune; DELETE administrator.
- RLS pentru `activities`: INSERT necesită UID creator și clients.view sau projects.view; SELECT permite creatorul, asignatul sau rolurile administrator/vânzări/responsabil șantier; UPDATE condiționează ownership/admin și permisiunea. Observație: accesul SELECT al rolurilor privilegiate din policy este formulat pe rol, fără condiție suplimentară de permisiune în această policy; trebuie comparat cu UI și alte policy-uri înainte de concluzie.
- RLS pentru `employee_permissions`: angajații pot citi propriile permisiuni, administratorii toate; operațiile de scriere sunt limitate la administrator.
- RLS pentru `valmex_live_archives`: operațiile sunt limitate la `user_id=auth.uid()`. Protecția ownership este prezentă.
- **Problemă confirmată în calculator-live, sincronizare arhivă:** `deleteArchived()` elimină recordul din localStorage înainte de a încerca ștergerea cloud. Dacă ștergerea cloud eșuează, afișează avertizare, dar nu restaurează recordul local. Recordul cloud poate reveni la următoarea sincronizare deoarece merge-ul cloud/local include recordurile cloud care lipsesc local. Nu am modificat comportamentul încă; remedierile trebuie să păstreze arhiva și să evite eliminarea locală confirmată în cazul unei erori cloud.
- Acest audit este static; nu s-au testat sesiuni/roluri distincte sau scenarii offline/rețea în browser.


## Remediere — ștergerea arhivei Calculator LIVE (28.11.2026)
- `deleteArchiveCloudRecord` acum cere UID autentificat, șterge numai recordul asociat UID-ului și verifică returnarea ID-ului prin `select('id')`; dacă nu există confirmare, aruncă eroare.
- `deleteArchived()` elimină recordul local și mementourile numai după confirmarea ștergerii Cloud. În caz de eșec, oferta rămâne locală și UI afișează avertizare.
- Astfel se previne ștergerea locală înaintea confirmării Cloud și reapariția normală a recordului cloud în sincronizare.
- Commit `6325353`.
- Verificare statică după editare; nu a fost testat în browser, offline sau cu roluri distincte. Ștergerea arhivei necesită acum conexiune/auth Cloud confirmată.


## Remediere — paginare registru Oferte (28.11.2026)
- Registrul `Crm/oferte.html` încărca anterior numai primele 500 de oferte, iar interogările pentru poziții, clienți și proiecte nu aveau paginare explicită. În proiecte cu volume mari, istoricul putea fi incomplet, iar referințele asociate puteau lipsi dacă se depășea limita implicită a API.
- Implementată funcția de paginare `fetchAllPages` cu intervale de 500 de înregistrări pentru ofertele, pozițiile, clienții și proiectele afișate în registru. Eroarea la orice pagină oprește încărcarea și este afișată în UI, nu ascunde erorile în mod silențios.
- Commit: `676d164`.
- Verificare statică: patch aplicat. Nu au fost testate interogări live în browser, volume mari sau sesiuni cu permisiuni distincte. Paginarea tuturor tabelelor poate crește timpul de încărcare în cazul bazei de date foarte mari; ulterior se poate optimiza prin filtrare după ID-urile ofertelor și paginare server-side asociată.


## Continuare — verificare RLS registru Oferte (28.11.2026)
- Policy-urile consultate confirmă că SELECT pentru `quotations` și `quotation_items` se bazează pe `has_crm_permission('quotes.create')`; astfel, permisiunea de creare ofertă este folosită și ca permisiune de vizualizare a registrului complet.
- INSERT la quotations este restricționat la administrator/vânzări, UID-ul creatorului și `quotes.create`. UPDATE este administrator sau creator vânzări, cu permisiunea. DELETE administrator.
- INSERT/UPDATE pentru quotation_items sunt condiționate de administrator sau creator vânzări al devizului; DELETE administrator.
- În UI-ul registrului, interogările de clienți/proiecte ignoră erorile acestora, construind map-uri incomplete, ceea ce poate afișa date lipsă fără mesaj explicit. Totuși, nu am schimbat acest comportament până la verificarea designului paginii și a efectului asupra filtrării.
- Nu s-a efectuat test de acces cu conturi distincte. Observația privind permisiunea `quotes.create` folosită și pentru vizualizare este de design/privilegii, nu o vulnerabilitate confirmată; revizuirea rolurilor rămâne necesară.
- Încercarea de a continua citirea definițiilor SQL a fost respinsă de interfața instrumentului din cauza identificatorului proiectului; nu s-au făcut modificări SQL.


## Remediere — prevenire duplicate în registrul documentelor PDF (28.11.2026)
- La reîncercarea încărcării PDF pentru o ofertă LIVE, funcția verifică acum dacă există deja un rând în `documents` pentru aceeași cale Storage (`storage_path`) înainte de INSERT.
- PDF-ul poate fi încărcat cu `upsert`, dar reîncercarea nu mai creează în mod normal o înregistrare duplicată în tabelul documents pentru aceeași cale.
- Erorile la verificarea registrului sunt raportate explicit; nu sunt ignorate.
- Commit: `dc50fc7`.
- Verificare statică; nu s-a verificat în browser sau pe baza de date. Nu elimină complet riscul de duplicate în caz de reîncercări simultane; o constrângere unică DB ar fi soluția robustă, dar necesită verificare și intervenție SQL.


## Optimizare — registrul Oferte (28.11.2026)
- `Crm/oferte.html` nu mai descarcă integral tabelele clients, projects și quotation_items pentru a construi registrul.
- Întâi încarcă ofertele, apoi obține în loturi de maximum 200 ID-urile asociate pentru poziții, clienți și proiecte, cu paginare pentru fiecare lot. Reduce încărcarea inutilă a datelor și menține verificarea erorilor de query.
- Commit: `4f2641e`.
- Verificare statică; nu s-au efectuat teste în browser ori pe baza live.


## Remediere — feedback vizibil pentru sincronizarea arhivei LIVE (28.11.2026)
- `showArchive()` afișează acum în interfață avertizare și buton de reîncercare când sincronizarea Cloud eșuează, în loc să rămână doar mesajul consolei.
- Avertizarea precizează că datele locale sunt păstrate și să nu fie șterse datele browserului până la confirmarea sincronizării.
- Commit: `120cda9`.
- Verificare statică; test browser/cloud neefectuat.


## Remediere — coadă pentru sincronizarea mementourilor LIVE (28.11.2026)
- În `Crm/calculator-live.html`, apelurile de sincronizare Cloud care porneau în timp ce o sincronizare anterioară era activă se opreau imediat; o modificare locală în acel interval putea rămâne nesincronizată până la următorul apel.
- Adăugat indicator de sincronizare în așteptare; după încheierea operației active, funcția lansează o nouă sincronizare pentru starea locală actualizată.
- Commit `46699eb`.
- Verificare statică: patch aplicat; nu s-a testat în browser, cu rețea fluctuantă sau pe Supabase.


## Remediere — sincronizarea stării notificării memento (28.11.2026)
- `checkReminders()` marca mementoul `notified` local, dar nu trimitea această schimbare în Cloud; pe un alt dispozitiv memento-ul putea rămâne nemarcat ca notificat și reapărea ca alertă.
- După salvarea locală a stării de notificare, codul pornește sincronizarea Cloud și raportează erorile în consolă. Se folosește coada de sincronizare introdusă anterior.
- Commit `a404185`.
- Verificare statică; notificări și sincronizare cross-device nevalidate în runtime.


## Continuare — arhivă LIVE și modul Documente
- Sincronizarea arhivei favorizează versiunea Cloud pentru ID-uri deja existente și completează Cloud cu înregistrări locale care lipsesc; sincronizarea nu tratează ștergerile ca tombstone-uri (ștergerile confirmate sunt procesate separat). Nu s-a identificat în această verificare o condiție sigură pentru modificarea merge-ului fără risc asupra istoricului.
- Salvarea unei oferte în arhiva locală folosește direct `localStorage.setItem` înainte de salvarea Cloud; această cale nu are feedback UI separat pentru eroare localStorage. Îmbunătățirea necesită refactorizare prudentă a fluxului de salvare și confirmare.
- Modulul Documente a fost mutat în componenta integrată `components/document-center.*`, lansată din Fișa proiectului și Oferte. Pagina autonomă `documente.html` și runtime-ul ei au fost eliminate din branch-ul de migrare; testarea browser, roluri, PDF, arhivare și Android/USB OTG rămâne obligatorie înainte de merge.
- Aceste constatări sunt statice; nu au fost testate browserul, cloud-ul sau sesiuni diferite.


## Remediere — confirmare salvare arhivă Calculator LIVE (28.11.2026)
- `saveCurrentOffer()` afișează starea de salvare și verifică succesul scrierii în localStorage înainte să confirme oferta sau să navigheze în arhivă.
- Dacă scrierea locală eșuează (de ex. storage indisponibil/plin), funcția reactivă butonul, afișează avertizare și oprește fluxul; nu pretinde că oferta a fost salvată. Oferta nu este confirmată Cloud-only în acest flux.
- Sincronizarea Cloud rămâne secundară după salvarea locală reușită; eșecul Cloud nu elimină copia locală.
- Commit: `1c1aa81`.
- Verificare statică; test de browser/storage plin neefectuat.


## Remediere — Auto Lead Tracker și permisiunea `clients.view` (28.11.2026)
- Pagina Lead Tracker anterior permitea doar roluri hardcodate administrator/vanzari, deși maparea centrală a modulului folosește `clients.view`. Angajații cu această permisiune explicită puteau fi respinși.
- Verificarea paginii acceptă acum admin/administrator/vanzari sau permisiunea `clients.view` acordată în `employee_permissions`. Eșecul interogării permisiunilor restricționează accesul.
- Modificare UI/client-side; RLS Supabase rămâne autoritatea. Nu a fost verificată politica RLS live pentru `lead_events`.
- Commit `cd3556d`. Verificare statică; test runtime pe conturi/roluri neefectuat.


## Remediere — registru Clienți paginat (28.11.2026)
- `clienti.html` încărca registrul cu un singur SELECT fără `.range()`, riscând limitarea implicită a API-ului și afișarea doar a unei porțiuni de clienți.
- Încărcarea acum citește pagini de 500, în ordine descrescătoare, până la pagina incompletă; la erori afișează feedback și nu înlocuiește lista cu date parțiale.
- Filtrarea/search rămâne locală după încărcarea completă.
- Commit `d76d19a`; test static, fără test runtime.


## Continuare — paginare Proiecte și selecția clienților
- `Crm/proiecte.html`: încărcarea proiectelor și lista de clienți folosită în formular sunt acum paginate în blocuri de 500, evitând plafonul implicit al rezultatelor Supabase.
- Determinarea codului PR-XXXX citește paginat codurile existente, pentru a nu calcula următorul cod pe baza unui set incomplet.
- În cazul erorilor la citire, pagina afișează mesajul și nu prezintă date parțiale drept listă completă.
- Commit reparare: `1bfb20c`.
- Verificare statică; fără test runtime, concurența la alocarea codurilor rămâne dependentă de constrângerea UNIQUE și retry.


## Continuare — paginare în Fișa proiectului
- `Crm/fisa-proiect.html`: helperul comun `getRows()` citește acum tabelele aferente proiectului în blocuri de 500, astfel încât istoricul măsurătorilor, materialelor, fotografiilor, documentelor, sarcinilor, contractelor/plăților și intervențiilor să nu fie limitat implicit la primul bloc.
- La eroare, helperul semnalează tabelul afectat și nu tratează setul parțial ca succes.
- Commit `9693d3c`.
- Verificare statică; accesul RLS și încărcarea efectivă în browser rămân netestate.


## Continuare — codificare client VMX
- `Crm/clienti.html`: `nextClientCode()` citește acum codurile VMX în pagini de 500, evitând determinarea codului următor pe un set trunchiat de clienți.
- Retry-ul pentru coliziuni de cod `23505` rămâne prezent; o constrângere UNIQUE în baza de date este esențială pentru protecția la inserări simultane.
- Commit `d47080f`.
- Verificare statică, fără test live.


## Continuare — Coș Dashboard
- `Crm/dashboard.html`: lista elementelor șterse (clienți și proiecte) din Coș este acum încărcată paginat, în blocuri de 500, cu sortare după data ștergerii.
- Erorile de interogare sunt prezentate în secțiunea Coș; nu se afișează un coș gol ca rezultat al unei citiri eșuate.
- Commit `06cf4ea`.
- Verificare statică, fără test live.


## Continuare — paginare pentru termenele Dashboard
- `loadTodayItems()` nu mai limitează datele la primele 100 de sarcini/proiecte; utilizează încărcare paginată în loturi de 500 și afișează eroare dacă una dintre interogări eșuează, în loc de rezultate incomplete.
- Sortarea și filtrarea intervalului de 7 zile rămân în client, după încărcarea completă a seturilor.
- Commit `e309c78`: reparare paginare pentru termenele din Dashboard.
- Verificare statică; test runtime/browser și accesul RLS nu au fost validate.


## Continuare — pipeline proiecte paginat
- Pipeline-ul Dashboard pentru stările proiectelor folosește acum helperul de paginare și nu se bazează pe limita implicită a unei singure interogări.
- Erorile de încărcare sunt afișate explicit; nu mai renderizează un pipeline parțial ca și cum ar fi complet.
- Commit `2fb910d`: paginare pipeline proiecte.
- Verificare statică, fără test runtime/browser sau verificare RLS.


## Continuare — paginare statistici Dashboard
- Graficele de încasări și clienți folosesc acum helperul de paginare, în loc de interogări care puteau returna doar primul lot de date.
- Dacă încărcarea datelor eșuează, graficele afișează starea de eroare, fără a prezenta rezultate parțiale drept totaluri.
- Commit `f2a561c`: paginare pentru datele grafice Dashboard.
- Verificare statică; test runtime/browser și validarea RLS nu au fost efectuate.


## Plan verificare — notificări operaționale CRM / website (28.11.2026)
- Cerință: Dashboard-ul/centrul de notificări trebuie să alerteze pentru mesajele chat website VALMEX (inclusiv conversații preluate de AI și mesaje noi în conversații), lead-uri din formulare/calculatoare, solicitări/ofertă și remindere de revenire/contact.
- Inspecția statică confirmă existența `Crm/chat.html` (inbox staff), `chat-widget.js`, Edge Function `valmex-chat-api`, Edge Function `valmex-lead-intake`, `valmex-notifications.js` și paginii wrapper `Crm/notificari.html`.
- `valmex-chat-api` și `valmex-lead-intake` conțin deja rutine OneSignal push (utilizând secrets `ONESIGNAL_APP_ID`/`ONESIGNAL_REST_API_KEY`), dar rutinele inspectate trimit în prezent către administratorii activi sau către utilizatorul atribuit, în funcție de flux. Acest lucru nu confirmă integrarea completă, preferințe per utilizator, feed persistent în dashboard sau monitorizarea livrării.
- Dashboard-ul include deja link către Lead Tracker și Notificări, iar secțiunea „Astăzi și termene apropiate” afișează sarcini/proiecte; nu există în inspecția curentă dovada unui feed unificat de evenimente pentru chat, lead intake, oferte și remindere.
- Modul Documente/livrări documente este exclus din prioritatea curentă; se investighează și implementează notificările înainte.
- Următorul audit trebuie să determine sursele/tabelele și payloadurile exacte, să evite notificările duplicate și să definească feed persistent, preferințe și push OneSignal; nu se schimbă încă schema/logică de trimitere până la verificarea completă a accesului, RLS și fluxurilor existente.
- Verificare statică pe fișiere GitHub; nu s-au testat livrări push, acces live la Supabase, browser sau RLS.


## Remediere — alerte chat website în Dashboard (28.11.2026)
- Dashboard-ul adaugă o secțiune „Chat website · alerte”, alimentată din Edge Function `valmex-chat-api` prin acțiunea autorizată `staff_inbox`, cu tokenul sesiunii CRM.
- Afișează conversațiile cu `staff_unread_count` sau status `nou`/`escaladat`, preview-ul ultimului mesaj, numele vizitatorului și link către inboxul Chat CRM; include reîncărcare manuală.
- Încărcarea este integrată în inițializarea Dashboard-ului. Nu modifică tabele, statusuri sau mesajele chatului și nu trimite push suplimentar, pentru a evita duplicarea fluxului OneSignal existent.
- Commit dashboard: `c4ed26a03f71386ea8785a5c81774bc8739babac`.
- Verificare statică; acces runtime, autorizare Edge Function, RLS și afișare în browser nu au fost testate.


## Modificare — salvarea Calculator LIVE în Registrul Oferte (28.11.2026)
- În ecranul de ofertă finală, butonul de arhivare locală a fost înlocuit cu acțiunea `Salvează în Oferte`, legată de fluxul existent `addToCrm()` și RPC `valmex_live_save_offer`.
- Fluxul salvează clientul/proiectul/măsurătoarea/quotation în CRM și atașează PDF client dacă permis și disponibil; mesajul UI indică Registrul Oferte și urmărirea/notificările.
- Arhiva Calculator LIVE nu a fost eliminată: rămâne accesibilă separat din butonul de sus „Arhivă” pentru istoricul local/cloud existent.
- Commit: `71885a2ca9b5a3646e8edc27011f2e0ae48be6bd`.
- Static review; RPC, PDF/storage și UI browser nu au fost testate în runtime.
- Următoarea etapă: definirea și implementarea în Registrul Oferte a strategiei de follow-up (stare contact, următoarea acțiune, dată reminder, notificare Dashboard/Push). Schema DB trebuie verificată înainte de a scrie câmpuri noi.


## Implementare urmărire ofertă în Registru (28.11.2026)
- Registrul Oferte adaugă câmpuri pentru etapa follow-up, data/ora reminderului, următoarea acțiune și nota de contact per ofertă.
- Persistența este realizată în coloana existentă `quotations.notes`, folosind un marker JSON intern `[[VMXFU:...]]`, fără migrare de schemă; textul anterior din notes este păstrat.
- Salvarea updatează oferta prin Supabase și oferă feedback la eroare; aceste câmpuri sunt încă UI/manual, nu generează automat notificări Dashboard sau push.
- Commit: `ba6c6f9958dfeae7c9330fc4406390f79f3bfc15`.
- Static review; testare browser/RLS/runtime neefectuată.


## Remediere — parsare marker urmărire oferte (28.11.2026)
- Corectată expresia de parsare/eliminare marker `[[VMXFU:...]]` din `quotations.notes`, care era escapata necorespunzător și putea să nu identifice datele JSON persistate.
- Funcția de compunere a notei păstrează textul existent și adaugă markerul pe linie separată (newline real).
- Commit: `b645cfd`. Verificare statică; browser, RLS și persistenta Supabase nevalidate.


## Dashboard — remindere pentru revenire la ofertele VALMEX (28.11.2026)
- Secțiunea „Astăzi și termene apropiate” include reminder-ele persistate în markerul `[[VMXFU:...]]` din notes quotation, cu data, acțiunea și etapa follow-up.
- Reminderele acceptate/refuzate sunt excluse; elementele sunt marcate ca întârziate dacă data este în trecut și duc la registrul Oferte.
- Citirea reminderelor ofertelor este izolată: dacă accesul quotations eșuează, sarcinile/proiectele Dashboard rămân afișate.
- Commit dashboard: `2b5110c` și protecție la query separat `08817ca`. Verificare statică; browser, RLS și notificări push nevalidate.


## Investigare — arhitectura Centrului de notificări (28.11.2026)
- `Crm/notificari.html` este wrapper App Shell; `Crm/modules/module-config.js` descrie carduri pentru notificări, preferințe și livrare, dar `Crm/components/app-shell.js` montează pagina generic placeholder, fără handler pentru notifications.
- Chat API `staff_inbox` furnizează până la 100 conversații (status, preview, staff_unread_count, last_message_at etc.) prin endpoint autorizat. Dashboard poate afișa feed live, dar nu este istoric de notificări.
- Edge Function `valmex-chat-api` și `valmex-lead-intake` conțin push OneSignal existent. Nu există în migrațiile vizibile o tabelă notification-feed/preferences; folder migrations conține numai `20261121000100_auto_lead_tracker.sql` la verificarea curentă.
- Nu se creează feed persistent sau preferințe doar din UI, deoarece schema, RLS și endpointurile autorizate nu sunt confirmate. Următoarea etapă trebuie să inspecteze Edge Functions, auth/permissions și sursele de evenimente, apoi să planifice migrare cu deduplicare, user targeting și read state.
- Verificare statică repo; acces live Supabase, schema actuală, browser și push delivery nevalidate.


## Centru notificări — fundație feed persistent + interfață (28.11.2026)
- Creată migrarea `20261128000100_crm_notification_center.sql`: `crm_notifications` cu deduplicare per destinatar, feed indexat și RLS (select propriu, update limitat la read_at); `crm_notification_preferences` cu acces individual RLS.
- Componenta `Crm/components/notification-center.js` implementează listă, filtru toate/necitite și marcarea citit. `Crm/notificari.html` încarcă componenta, iar App Shell o montează pentru modulul notifications.
- Feed-ul va afișa mesaj privind disponibilitatea tabelului dacă migrarea nu este încă aplicată. Migrarea SQL nu a fost executată în Supabase, feed-ul încă nu este populat din sursele de evenimente, push/preferences nu sunt conectate.
- Commit migration: `2031765`; UI commits: `f01b5e4`, `0c990a6`, `970c7be`. Static review only; runtime/browser/Supabase validation not performed.


## Continuare — feed notificări pentru Chat și Lead Intake (28.11.2026)
- Edge Function `valmex-chat-api`: după salvarea mesajului vizitatorului, creează feed persistent per utilizator destinat (operator atribuit sau administratorii activi), cu deduplicare pe ID mesaj. Preview-ul este limitat; payload-ul păstrează ID-urile conversației și mesajului, nu telefon/email.
- Edge Function `valmex-lead-intake`: după înregistrarea lead-ului, creează notificări feed către administratorii activi, deduplicate per lead; descrierea feed-ului evită duplicarea telefonului.
- Ambele fluxuri verifică preferința de categorie dacă tabelul este disponibil; inserarea feed-ului este fail-open și nu blochează mesajul/lead-ul principal. Push OneSignal existent este păstrat în această etapă; preferința push globală nu este încă aplicată la push.
- Commit-uri: integrarea Chat și Lead Intake. Verificare statică; Supabase migration nu a fost aplicată live, feed, RLS și runtime nu au fost testate.


## Preferințe push OneSignal Chat/Lead (28.11.2026)
- Push-urile OneSignal existente din Chat și Lead Intake consultă acum preferințele per utilizator: categoria Chat/Lead și toggle global push_enabled.
- Dacă preferințele nu sunt disponibile (migrația neaplicată ori eroare), fluxul păstrează comportamentul existent pentru a nu pierde alerte. După aplicarea migrației, preferințele sunt active.
- Feed-ul persistent și push-ul rămân separate; deduplicarea feed-ului nu deduplicatează push-ul. Testarea live rămâne necesară.


## Continuare — notificări automate pentru termene CRM
- Dashboard-ul `loadTodayItems()` creează acum feed entries pentru sarcini, proiecte programate și reveniri la oferte aflate în fereastra de 7 zile, incluzând și termene întârziate care rămân în fereastră.
- Notificările sunt pentru utilizatorul autentificat și respectă preferințele feed `task`, `project`, `followup` (dezactivate explicit = omit); nu declanșează push OneSignal.
- Dedupe se bazează pe tip + titlu/identificator disponibil + zi calendaristică. Verifică feed-ul existent înainte de insert pentru a evita upsert și permisiuni UPDATE nejustificate.
- Commit dashboard: `688f7f7`, ajustarea insert-only: `1e6814e`.
- Verificarea este statică; migration/RLS și comportamentul real al feed-ului trebuie testate în Supabase. În modulele shell Sarcini, ecranul este încă placeholder, iar dashboard-ul este sursa actuală a termenelor.


## Continuare — panou de preferințe notificări
- Modulul Feed notificări include acum setări per categorie: chat, lead, ofertă, revenire, sarcină și proiect, plus control general OneSignal.
- Preferințele se salvează în `crm_notification_preferences` pentru utilizatorul autentificat, cu timestamp `updated_at`; RLS/politica own din migrare este baza accesului.
- Commit componentă: `4b52320`.
- Verificare statică doar; nu am confirmat migrarea aplicată, salvarea în runtime sau sincronizarea reală OneSignal.


## Implementare live — notificări pentru atribuire și actualizare Proiecte/Sarcini (28.11.2026)
- Migrarea feed-ului persistent și preferințelor a fost aplicată în Supabase live (proiect Valmex.md/angajati): tabele `crm_notifications` și `crm_notification_preferences`, indexuri, RLS și acces own-feed.
- Migrarea triggerelor server-side pentru Proiecte și Sarcini a fost aplicată. Triggers notifică responsabilul activ pentru atribuire și pentru schimbări relevante de stare/termene; exclud notificarea actorului când `auth.uid()` coincide cu destinatarul, verifică preferințele de categorie și deduplicatează feed entries.
- Funcția trigger este SECURITY DEFINER cu search_path fix; execute direct este revocat pentru rolurile public/anon/authenticated.
- Proiectele notifică managerul la atribuire/creare cu manager și schimbări status/date; Sarcinile notifică responsabilul la atribuire și schimbări status/termen. Linkul proiectului duce la fișa proiectului; linkul sarcinii momentan duce la pagina Sarcini (wrapper placeholder).
- Migrarea live a fost confirmată ca reușită de Supabase. Nu s-a efectuat test real de inserare/actualizare cu conturi distincte; notificările push OneSignal pentru aceste trigger events nu sunt incluse.


## Modul Sarcini — implementare operațională (29.11.2026)
- Înlocuit wrapperul placeholder `Crm/sarcini.html` cu registru operațional: filtrare/căutare, scope „Sarcinile mele/Toate vizibile”, KPI, creare/editare, termene, prioritate, status, asociere proiect/client și responsabil.
- Codul folosește schema existentă tasks și proiecte/clienți/profiluri; nu adaugă câmpuri de schemă. Interfața aplică rol manager (administrator/responsabil_santier) pentru creare și editare alocare, iar utilizatorul atribuit poate edita câmpurile taskului în limitele RLS existente.
- RLS tasks verificat: SELECT pentru assigned_to/created_by/manager; INSERT pentru administrator/responsabil_santier cu created_by UID; UPDATE pentru assigned_to/manager. Politică DELETE nu exista; a fost adăugată live pentru administrator/responsabil_santier.
- Commit pagină: 8d3213c. Migrare policy DELETE aplicată live. Static review; nu s-a testat browserul sau cu conturi distincte.


## Notificări — deep links și feed realtime (29.11.2026)
- Trigger task notifications target_url actualizat la `/Crm/sarcini.html?task=<uuid>`.
- Modul Sarcini citește query parameter task și, după încărcare, deschide modalul sarcinii exacte dacă utilizatorul are acces (manager, assigned_to sau created_by).
- Notification Center subscribes la INSERT/UPDATE realtime pentru feed personal; tabelul crm_notifications a fost adăugat în publication supabase_realtime.
- Realtime publication configurată live; test efectiv multi-user/browser încă pending.
- Commit deep link task: c03c4009; realtime feed commit: 1f6927c1.


## Dashboard și navigare — badge notificări necitite (29.11.2026)
- Dashboard: contor necitite în linkul modulului Notificări; refresh la evenimente realtime din crm_notifications.
- Navigarea persistentă pentru paginile CRM legacy: contor necitite și subscription realtime, dacă clientul DB este disponibil.
- Commit dashboard: fce12975; commit navigare: c8b7cfd6.
- Verificarea în browser și test cu utilizatori diferiți rămân necesare.


## Remediere — sincronizare contor necitite cu filtrare per destinatar (29.11.2026)
- Contoarele Dashboard și navigare persistentă interoghează explicit recipient_id pentru utilizatorul autentificat și se abonează realtime doar la notificările acelui utilizator.
- Evită evenimentele globale și query-urile fără filtru explicit; RLS rămâne protecția principală.
- La marcarea notificării citite, realtime UPDATE refresh-uiește feed-ul și contoarele; feed-ul reîncarcă și lista.
- Verificare statică; browser și test multi-user neefectuate.


## Incident de stabilizare Dashboard (29.11.2026)
- Identificată eroare de sintaxă introdusă în două modificări recente: secvența `\\n` a fost inserată ca text literal, în loc de newline real, concatenând codul de inițializare badge-urilor realtime și provocând eroare JavaScript în Dashboard și navigarea persistentă.
- Secvențele literale au fost convertite în newline reale în `Crm/dashboard.html` și `Crm/components/persistent-nav.js`.
- Această eroare este o cauză concretă ce putea opri scriptul; browser/device verification încă nu a fost efectuată.


## Eroare confirmată din captura tabletei — dashboardFetchAll (29.11.2026)
- Captura a raportat explicit `dashboardFetchAll is not defined` în analiza venituri, iar analiza clienților nu se încărca.
- În `Crm/dashboard.html` funcția era apelată în pipeline, termene și analytics, dar lipsea definiția.
- Am introdus helper-ul paginat `dashboardFetchAll(buildQuery)`, care colectează paginile Supabase (1000 rânduri/pagină) și propagă erorile către tratarea existentă.
- Fix commit: `1ce14623`. Verificarea în browser după deploy rămâne necesară.


## Remediere montare centru notificări (29.11.2026)
- Captura arată că `notificari.html` rămânea pe placeholder-ul App Shell, iar feed-ul din `notification-center.js` nu era montat.
- În `components/app-shell.js` montarea centrului notificări a fost întărită: dacă globalul modulului lipsește la momentul montării, scriptul este încărcat dinamic și montarea este reluată.
- Commit `77736cdd`. Browser test post-deploy încă necesar.


## Centrul notificărilor — eroare de sintaxă confirmată (29.11.2026)
- Captura post-fix arăta placeholder-ul App Shell în continuare, indicând că mount-ul componentului feed nu rula.
- În `Crm/components/notification-center.js` au fost găsite două secvențe `\\n` literale, care produceau sintaxă invalidă între instrucțiuni JavaScript și împiedicau executarea IIFE.
- Secvențele au fost înlocuite cu newline reale. Commit `9d461731`. Test browser după publicare necesar.


## Toast intern discret și contor notificări (29.11.2026)
- Navigarea persistentă afișează toast discret la INSERT nou în crm_notifications, fără butoane, cu dispariție automată după 5 secunde.
- Toast-ul este limitat la maximum 3 simultan și folosește textContent pentru titlu/body.
- Contorul de necitite se actualizează la INSERT și UPDATE realtime.
- Toast-ul nu marchează notificarea drept citită; numărul necititelor rămâne indicatorul permanent în meniul CRM.
- Commit `88ecf176`. Browser test după deploy necesar.


## Reintegrare popup toast prin componentă comună (29.11.2026)
- Identificată problemă de arhitectură: persistent-nav exclude Dashboard și App Shell, astfel toast-ul din acel script nu putea funcționa pe aceste pagini.
- Creat `Crm/components/internal-toast-feed.js` ca feed toast separat, ascultând INSERT recipient-filtered pe crm_notifications, cu toast temporar fără butoane și limită 3.
- App Shell încarcă scriptul după validarea sesiunii; Dashboard expune clientul său ca `window.VALMEX_DB` și încarcă scriptul.
- Commit componentă `e7673905`, App Shell `5d37dfd8`, Dashboard `a8ff3233`.
- Test în browser/tabletă încă necesar; încărcarea scriptului App Shell nu a fost verificată dinamic și trebuie confirmat comportamentul realtime.


## Continuare — remediere navigare toast (29.11.2026)
- Toast-urile interne nu aveau destinație implicită atunci când notificarea nu includea `target_url`; clicul pe toast putea să nu facă nimic.
- Remediat `Crm/components/internal-toast-feed.js`: chat-ul navighează către `chat.html?conversation_id=...` când payload-ul conține conversation_id; notificările de ofertă au fallback către `oferte.html`, iar lead-urile către `lead-tracker.html`. `target_url` explicit rămâne prioritar.
- Commit: `9f9318187bb48747d4d6898be19db1d1789d4cec`.
- Confirmare: patch publicat în branch main; nu s-a efectuat test browser live.
- Următoarea prioritate: auditarea producerilor `crm_notifications` (event_type, payload, target_url) și eliminarea eventualelor abonări duplicate.


## Continuare — eliminare logică toast duplicată (29.11.2026)
- `persistent-nav.js` conținea o funcție locală `showNotifToast()` și `lastNotifIds`, neutilizate, în paralel cu feed-ul real `internal-toast-feed.js`.
- Eliminat codul mort din navigare; feed-ul central `internal-toast-feed.js` rămâne singurul responsabil de toast-uri/remindere, iar `persistent-nav.js` rămâne responsabil de badge-uri.
- Commit: `474a2702cbeaf5aa5d364e0996dcf891e928d02f`.
- Separarea reduce confuzia și riscul ca toast-urile să fie implementate/activate duplicat în două locuri. Nu s-a efectuat test live în browser.


## 2026-11-29 — Lead push preference filtering
- Fixed a runtime defect in `supabase/functions/valmex-lead-intake/index.ts`: the recipient list was declared `const` but later reassigned while filtering OneSignal preferences, causing the filter operation to throw and be caught. It now uses `let`, allowing lead/push preference filtering to complete.
- Static source correction committed; deployment of the Supabase Edge Function and live push delivery still require runtime verification.


## 2026-11-29 — Live deployment: lead push recipient filtering
- Deployed the corrected `valmex-lead-intake` Edge Function to Supabase project `qejnbbzhpvfjeqzwotwt`.
- Supabase deployment response: ACTIVE, version 5.
- The recipient array is now mutable and preference filtering for `lead` and `push_enabled` can proceed without the prior const reassignment exception.
- Live push delivery itself has not been verified with an actual submitted lead/device.


## 2026-11-29 — Realtime pentru badge Formular
- Verificarea live a publicației `supabase_realtime` a arătat că `crm_notifications` era publicat, însă `lead_events` nu era inclus; astfel, badge-ul Formular nu putea reacționa instant la inserări sau schimbări de status.
- Adăugat `public.lead_events` la publicația `supabase_realtime` prin migrare Supabase live. Subscription-ul existent din navigarea persistentă ascultă INSERT/UPDATE și recalculează badge-urile.
- Confirmare live: tabela `lead_events` apare în `pg_publication_tables` pentru `supabase_realtime`.
- Migrare: `add_lead_events_realtime_badge_sync`. Test UI/browser încă neefectuat.


## 2026-11-29 — Stabilizare refresh realtime badge-uri
- Recalcularea badge-urilor din navigarea persistentă este acum debounced (250 ms), pentru a grupa evenimentele INSERT/UPDATE apropiate și evita query-uri repetate la burst-uri de notificări/formulare.
- La reconnect/subscription status `SUBSCRIBED` se declanșează refresh de reconciliere, pentru a sincroniza numerele după reconectare.
- Statusul subscription-ului este expus în `window.__VMX_BADGE_SUB_STATUS` pentru diagnostic.
- Commit componentă: `ae1463e8`. Verificare statică; browser test încă neefectuat.


## 2026-11-29 — reconciliere toast după reconectarea Realtime
- Feed-ul toast central folosește un set local de ID-uri pentru deduplicarea evenimentelor (inclusiv limita de retenție a setului în sesiune).
- La reconectările ulterioare statusului inițial SUBSCRIBED, încearcă să recupereze notificările recipientului din intervalul de întrerupere, prin query după created_at; evenimentele recuperate trec prin același deduplicator.
- Înainte de montarea canalului, componenta încearcă să elimine canalul toast anterior global, pentru a reduce abonările duplicate la reîncărcarea componentei.
- Commit: 1126b4a2. Modificare statică; reconnect, livrare și deduplicare nu au fost testate în browser/runtime. Reconcilierea este limitată la 100 de notificări pe interval.


## 2026-11-29 — verificarea fluxului Chat și reconciliere reconnect
- Supabase live: verificată politica SELECT pentru crm_notifications, filtrată recipient_id=auth.uid(); UPDATE read own și INSERT own, confirmând izolarea citirii notificărilor la recipient (în baza politicilor interogate).
- Supabase live: verificat un singur trigger pentru trg_crm_notify_visitor_chat_message pe chat_messages.
- Cod: identificată și corectată o posibilă cursă temporală în recuperarea toasturilor după reconnect: cutoff-ul este acum capturat/actualizat înainte de query-ul de recuperare; notificările recuperate sunt procesate prin deduplicatorul existent.
- Commit-uri: 9026a500 și 4b7e9743.
- Test browser/device real: neefectuat.


## 2026-11-29 — sincronizare live Formulare și Lead Tracker
- Paginile Formulare și Lead Tracker încărcau registrul doar la inițializare, refresh manual sau schimbarea filtrului; nu aveau abonare proprie la modificările lead_events.
- Adăugată abonare Supabase Realtime la evenimente INSERT/UPDATE/DELETE (*), cu debounce 450 ms, pentru reîmprospătarea registrului după modificări din alte sesiuni/pagini.
- La unload, canalul paginii este eliminat și timerul este curățat. Statusul abonării este expus pentru diagnostic în window (__VMX_FORMS_LIVE_STATUS / __VMX_TRACKER_LIVE_STATUS).
- Modificări: commits d46b7f34 (Formulare) și e86b3019 (Lead Tracker).
- Test browser/runtime neefectuat; verificare statică a codului modificat.


## 2026-11-29 — badge Lead Tracker și destinație alertă Dashboard
- Bara de navigare persistentă afișa badge-uri Chat, Oferte și Formulare; Lead Tracker nu avea contor pentru toate sursele.
- Adăugat contor badge pentru Lead Tracker: toate înregistrările lead_events cu status nou, separat de badge-ul Formulare (website_form/contact_form).
- Alertele chat din Dashboard deschideau generic chat.html; schimbat linkul pentru a include conversation_id și a indica direct conversația selectată.
- Commits: 45f51950 (badge Lead Tracker) și 51ce3139 (link conversație).
- Verificare statică; browser test și test realtime pe mai multe dispozitive încă neefectuate.


## 2026-11-29 — audit live lead_events (RLS, sort activity)
- SQL live: lead_events este în publication supabase_realtime.
- RLS live: SELECT policy pentru administrator/vanzari; UPDATE policy administrator/vanzari. Nu s-au găsit policy INSERT/DELETE în lista live (intake-ul poate utiliza service role; nu s-a testat inserarea client-side).
- SQL live: nu există trigger non-intern pe lead_events; last_activity_at nu este garantat automat la update de status.
- Corecție: Formulare și Lead Tracker actualizează acum explicit last_activity_at împreună cu updated_at la schimbarea statusului, pentru ca ordonarea registrului să reflecte activitatea.
- Commits: f712ddd3 (Formulare), d08dac7f (Lead Tracker).
- Publication confirmată; browser/realtime delivery test neefectuat.


## 2026-11-29 — Remediere registru Oferte / follow-up
- În registrul Oferte, câmpurile de urmărire (status, reminder, acțiune și notă) sunt acum prepopulate cu valorile salvate anterior; editarea unui follow-up nu mai resetează accidental câmpurile la valori goale.
- Corectată expresia regex pentru eliminarea blocului VMXFU înainte de salvare, astfel încât blocurile precedente să fie înlocuite în loc să se acumuleze.
- Commit: `da22c4e9`. Verificare statică după commit; test browser și salvare live încă neefectuate.


## 2026-11-29 — Izolare explicită Feed notificări
- Feed-ul din `notification-center.js` aplică acum filtrul explicit `recipient_id` la SELECT și UPDATE de marcarea citită, pe lângă protecția RLS.
- Îmbunătățește claritatea query-urilor și reduce riscul ca UI-ul să solicite date fără target explicit.
- Commit: `74b438da`. Static review; test browser multi-user încă neefectuat.


## 2026-11-29 — Reminder ofertă către deviz exact
- Dashboard-ul construiește acum linkul reminderului de revenire cu ID-ul ofertei (`oferte.html?quote=<id>`), nu către registru generic.
- Registrul Oferte identifică cardul după ID și îl evidențiază/aduce în vizualizare la deschidere din reminder.
- Identificatorul ofertă este inclus în elementul de listă pentru navigare directă. Commit-uri: `834767fc` Dashboard, `3eca4a73` registru.
- Static review; browser test și verificarea reminderelor în runtime rămân pending.


## 2026-11-29 — Prioritizare termene Dashboard
- Reminderele și sarcinile întârziate mai vechi de 30 zile nu mai intră în lista de 12 elemente, pentru a evita blocarea listei de către termene istorice.
- Elementele întârziate sunt sortate de la cele mai recente întârzieri la cele mai vechi; cele viitoare rămân în ordine cronologică.
- ID-urile de ofertă păstrează navigarea directă.
- Commit Dashboard: `d38e1566`. Static review, test în browser pending.


## 2026-11-29 — Badge Oferte include reveniri
- Badge-ul navigării pentru Oferte numără notificările necitite de tip `offer` și `followup`, astfel încât revenirile programate să nu fie omise din indicator.
- Commit: `98da81e4` (`persistent-nav.js`). Static review; test realtime/browser pending.


## 2026-11-29 — Sincronizare badge-uri în App Shell
- Modulele care folosesc `components/app-shell.js` au acum updater central pentru badge-urile Chat, Oferte (offer+followup), Formulare și Auto Lead Tracker, cu recipient-specific pentru crm_notifications și status nou pentru lead_events.
- Badge-urile sunt refresh-uite la evenimente realtime crm_notifications și lead_events, plus la abonare.
- Status canal expus prin `window.__VMX_SHELL_BADGE_STATUS`.
- Commit `bb83e67e`. Verificare statică; test browser/realtime încă pending.



## 2026-11-29 — Audit structural: navigare CRM duplicată
- Confirmate trei forme de navigare: Dashboard cu registry-rendered sidebar propriu, App Shell cu sidebar propriu, iar paginile independente (Chat/Oferte/Formulare/Lead Tracker) injectează `components/persistent-nav.js` cu dropdown.
- `persistent-nav.js` exclude explicit Dashboard și paginile cu `#valmexApp`; această excludere explică de ce nu apare același meniu peste tot.
- Registry central este `Crm/modules/module-registry.js`; următoarea etapă de consolidare trebuie să reutilizeze acest registry și să păstreze verificările `VALMEX_PERMISSIONS`, fără schimbări de acces.
- Nu s-a făcut încă înlocuirea structurală, pentru că un patch global de navigare fără auditul markup-ului/boot-ului fiecărui modul poate afecta autentificarea și funcțiile existente.


## 2026-11-29 — Badge refresh parity patch
- Updated `Crm/components/persistent-nav.js` realtime subscriptions to listen for all event types (`*`) on `crm_notifications` and `lead_events`, including DELETE events, so counters can refresh after removals as well as inserts/updates.
- Confirmed `Crm/components/app-shell.js` already uses wildcard realtime events for both tables; no duplicate patch applied.
- Static source review only; live browser/Realtime verification remains pending.


## 2026-11-29 — Navigation grouping pass
- Registry: moved the communication links into a consistent order (Chat VALMEX, Oferte, Formulare).
- Auto Lead Tracker now has a distinct `Lead Tracker` group instead of being grouped under Comercial.
- Added the `Lead Tracker` group to persistent-nav, App Shell, and dashboard registry navigation group lists.
- Permission mapping was not changed. Static review only; browser validation pending.


## 2026-11-29 — Sincronizare structurală meniuri CRM
- Dashboard, App Shell și navigarea persistentă legacy derivă acum lista grupurilor din `VALMEX_MODULES` (registry), în loc de liste independente hardcodate.
- Ordinea și grupurile din registry devin sursa comună pentru toate cele trei navigări; filtrarea permisiunilor existentă a fost păstrată.
- Commits: persistent-nav `6b9ebe8e`, App Shell `017e629c`, Dashboard `5c18c43a`.
- Verificare statică a patch-urilor; test browser/device, sincronizare badge-uri live și navigare multi-role încă pending.


## 2026-11-29 — Dashboard badge-uri live
- Dashboard-ul a fost completat cu actualizare live a badge-urilor din navigarea registrului central pentru Chat, Oferte, Formulare și Lead Tracker.
- Realtime ascultă modificări (wildcard) în crm_notifications și lead_events; badge-urile sunt ascunse când valoarea este zero.
- Commit: `09351b80`.
- Migrarea completă a paginilor legacy la aspectul App Shell nu este încă terminată; patch-ul acesta rezolvă sincronizarea badge-urilor Dashboard, nu pretinde migrare vizuală completă.


## 2026-11-29 — Migrare navigare pagini legacy
- În `components/persistent-nav.js`, dropdown-ul de navigare pentru paginile legacy a fost înlocuit cu sidebar întunecat, fix, cu grupurile și modulele din registry, badge-uri existente și comportament mobil de tip drawer.
- Commit: `3e27d04e864fd96501406f0b796310dc1e975ee6`.
- Dashboard și paginile care folosesc App Shell rămân pe implementările lor existente; verificarea vizuală în browser și unificarea lor completă nu sunt încă validate.



## 2026-12-25 — Modul Sarcini: acces, registru, calendar și colaborare
- Diagnosticul Supabase a confirmat 0 rânduri în `tasks`; cele 9 rânduri `crm_reminders` pending sunt follow-up-uri / reamintiri și nu sunt convertite automat în sarcini. Registrul afișează stare goală explicită, în loc să rămână la „Se încarcă…”.
- Corectat RLS pentru permisiunea existentă `tasks.view_all`: angajații care o au pot citi toate sarcinile, fără să primească implicit `tasks.manage`. Rolul `responsabil_santier` este tratat consecvent ca manager pentru creare/editare și colaborare; ștergerea rămâne doar pentru rolurile manager prevăzute de RLS.
- Separată încărcarea registrului de contextul opțional al calendarului; interogările principale au timeout și erorile sunt afișate explicit. Păstrată filtrarea legăturilor către proiecte/clienți arhivați.
- Păstrate vizualizările listă și calendar lunar/săptămânal; din calendar se poate deschide fișa unei sarcini și pentru conturile cu acces de citire.
- Adăugate detalii de sarcină, comentarii și atașamente foto/PDF într-o tabelă proprie `task_comments` și bucket privat `valmex-task-comments`; RLS limitează comentarea la creator, responsabil sau utilizator cu drept de gestionare, iar atașamentele folosesc linkuri semnate.
- `task_comments` adăugat în publicația Realtime. Verificat SQL live: RLS permite contului cu `tasks.view_all` să vadă o sarcină neatribuită, dar respinge comentarea fără atribuire/creare/permisiune de gestionare. Testele au folosit tranzacții rollback; nu au rămas înregistrări de probă.
- Validare statică: scriptul inline din `sarcini.html` compilează. Quality Gate de repository rămâne blocat de trei erori independente: sintaxă JS inline în calculatoarele RO/RU și destinația lipsă Video Studio. Test vizual direct în browser și test multi-device nu au fost efectuate.
- Commits: task view page `c17ad5ac`, empty state `b1941de`, calendar read-only details `abd1c718`; RLS view-all `450e7dd`; task comments `8b37da4e`; RLS/realtime alignment `ac85c075`.

## 2026-12-29 — Audit general Sarcini, Calendar și legături CRM
- Identificată cauza traseului incomplet către calendar: handlerul click al mini-calendarului Dashboard reconstruia URL-ul fără `full=1`, deși linkul vizibil avea parametrul. Corectate intrările Dashboard (linkul Calendar sarcini, selectarea zilei din mini-calendar și widgetul calendar), redirectul `calendar.html` și revenirea dintr-o reamintire, care păstrează acum modul complet.
- Corectată dimensionarea calendarului pe mobil: grila lunară primește o înălțime minimă reală, iar modul complet folosește derulare verticală pentru a evita comprimarea grilei și a agendei.
- Adăugat control centralizat al acțiunilor calendarului și raportare vizibilă a erorilor JS; handler-ele acoperă navigarea lună/săptămână/zi/agendă, selectarea datei, filtrarea, adăugarea sarcinilor/reamintirilor și acțiunile din evenimente.
- Confirmare Supabase: `tasks` are 0 înregistrări. Așadar, cele șase contoare de sarcini afișează corect zero; reamintirile nu sunt sarcini și nu trebuie transformate automat în sarcini.
- Confirmare Supabase: `crm_reminders` are 13 înregistrări: 9 pending (toate cu termen trecut la data auditului), 3 completed și 1 cancelled. Înregistrările pending sunt în mare parte follow-up-uri istorice; cele 9 trebuie tratate ca restante, nu ca programări viitoare.
- Calitatea legăturilor reminder: 5 rânduri au client arhivat/lipsă, 7 au proiect arhivat/lipsă, iar 3 remindere de ofertă nu au `quotation_id` și nici ofertă recuperabilă prin `entity_id`. Filtrarea actuală le exclude intenționat din calendarul activ; datele nu au fost modificate automat.
- Proiecte: 13 proiecte active, niciunul cu `estimated_start` sau `estimated_end`. Intervenții: 0 programări. Calendarul nu are, în prezent, etape de proiect sau intervenții de afișat din aceste surse.
- RLS este activ pentru `tasks`, `task_comments` și `crm_reminders`. Permisiunea `tasks.view_all` este acordată unui cont de angajat; nu este acordată implicit permisiunea `tasks.manage`. Politica de citire a reminderelor rămâne mai restrânsă (creator, responsabil sau administrator), deci accesul global la sarcini nu implică automat acces global la toate reminderele.
- Verificate relațiile: `task_comments.task_id` are ON DELETE CASCADE; bucketul `valmex-task-comments` este privat, cu limită 10 MB și tipuri JPEG/PNG/WebP/PDF. Politicile Storage sunt prezente.
- Scripturile inline din `sarcini.html` și `modal-stack.js` trec verificarea de sintaxă; verificările statice pentru toate traseele de calendar au trecut. Nu s-au creat/șters date în Supabase. Testarea efectivă în browser și verificarea interacțiunilor pe telefon rămân necesare înainte de a declara modulul complet validat.
- Commit-uri finale de remediere: Dashboard `dd3fa409`, modal stack `668e125a`, calendar redirect `77929856`, layout și acțiuni Sarcini `a964db78`.


## Remediere modul Sarcini și calendar — 29.12.2026
- În `Crm/components/operational-ui.css`, regula globală pentru butoane impune o lățime minimă de 132 px. Calendarul folosește butoane pentru fiecare zi; această regulă afecta grila de 7 coloane și putea forța elementele să depășească zona vizibilă, în timp ce containerul calendarului ascunde overflow-ul orizontal.
- În `Crm/sarcini.html` au fost adăugate suprascrieri CSS limitate la calendar: celulele zilelor au lățime minimă zero și ocupă coloana, iar controalele, acțiunile din evenimente și butoanele de creare nu mai moștenesc lățimea minimă globală.
- Eliminată interceptarea click-urilor în faza capture de la nivelul documentului. Aceasta concura cu handler-ele locale deja existente și oprea propagarea evenimentelor; acțiunile rămân gestionate de handler-ele directe sau delegate pe containere.
- Eliminat atributul `data-view` de pe comutatoarele Calendar/Listă, pentru a separa aceste controale de acțiunile „Detalii” ale sarcinilor.
- Grila calendarului este randată imediat cu zilele lunii înainte de terminarea încărcării datelor din Supabase. Datele reale înlocuiesc apoi starea inițială la finalizarea inițializării.
- Verificări statice după publicare: fără ID-uri HTML duplicate, fără referințe `$()` către elemente inexistente, JavaScript inline compilat fără erori; handler-ele de creare/salvare și delegarea pe calendar sunt prezente.
- Commit: `ae6fdb05b9337bfba11ef77589633fd861e1b188`.
- **Limită de validare:** nu a fost efectuat test interactiv în browser cu sesiune CRM reală. Nu se declară încă verificată salvarea efectivă în Supabase, fluxul complet de reamintiri sau afișarea pe dispozitive reale.


## Continuare — calendarul rămâne gol în ecranul modal (30.12.2026)
- Captura transmisă arată că zona grilei este complet goală, iar Agenda zilei păstrează textele HTML inițiale. Asta indică faptul că randarea JavaScript nu a ajuns să actualizeze calendarul; problema nu este lipsa sarcinilor din tabel.
- În `Crm/sarcini.html` a fost adăugat un renderer de rezervă, independent de inițializarea Supabase, care afișează imediat zilele lunii și permite navigarea lună/săptămână/zi/agendă și selectarea unei date. Dacă aplicația CRM pornește normal, randarea reală înlocuiește calendarul de rezervă.
- În modul de rezervă, butonul Sarcină deschide formularul cu data selectată; acțiunile de reamintire afișează un mesaj clar dacă serviciul CRM nu este disponibil. Salvarea unei sarcini depinde în continuare de inițializarea CRM/Supabase.
- Scripturile inline au fost compilate static după modificări; nu s-a efectuat test browser cu sesiune autentificată. Cauza exactă a opririi scriptului principal trebuie confirmată din browser/console dacă calendarul de rezervă apare, dar acțiunile CRM nu se inițializează.
- Commit-uri: `6594db7e581fa399a6c58b0016877fed7ffc8c97`, `bfc2ea27e7e16ac4d0582861b3c886123940996a`, `333f41963ebc3004a85b2d55e240c64c6063cd4b`.


## Unificare navigare Sarcini / Calendar — 30.12.2026
- Verificarea `Crm/calendar.html` confirmă că fișierul nu implementează un calendar separat: este doar o pagină de redirecționare către `sarcini.html?view=calendar&full=1`.
- Registry-ul avea două module distincte (`tasks` și `calendar`) deși ambele deschideau aceeași interfață. Acest lucru afișa două intrări redundante în sidebar și putea crea confuzie privind existența a două module.
- Registry-ul are acum o singură intrare „Sarcini și Calendar”, către `sarcini.html`; intrarea duplicată `calendar` a fost eliminată. `calendar.html` rămâne ca rută veche compatibilă și redirecționează către calendarul din Sarcini.
- Eliminată maparea de permisiuni separată pentru `calendar`; modulul unificat folosește permisiunea existentă `tasks.manage` / `tasks.view_all` prin id-ul `tasks`.
- Actualizate denumirile din modal stack pentru a afișa același titlu la ambele rute legacy.
- Verificare statică: registry-ul conține doar un modul relevant (`tasks`), iar calendar.html rămâne redirect către sarcini.html. Browser test încă neefectuat.


## Fuziune completă Sarcini + Calendar — 30.12.2026
- Funcționalitățile calendarului (lună/săptămână/zi/agendă, navigare, selectare dată, agendă, filtre și creare) rămân în `Crm/sarcini.html`, împreună cu registrul de sarcini și reamintiri.
- Fișierul separat `Crm/calendar.html` era exclusiv un redirect către `sarcini.html?view=calendar&full=1`; nu conținea funcții sau date distincte. A fost eliminat complet.
- Sidebar-ul păstrează o singură intrare „Sarcini și Calendar”, cu id-ul `tasks` și permisiunile existente pentru sarcini.
- `modal-stack.js` nu mai conține aliasul sau versiunea de cache pentru `calendar.html`; versiunea paginii unificate a fost actualizată la `20261230-unified-calendar1`.
- Mini-calendarul Dashboard deschide direct `sarcini.html?view=calendar&full=1`; titlul modalului a fost unificat.
- Commit-uri: `babf2586cbc895cbfd4e54761193a88157b6ab4c`, `1b7599dca2e1c31450eb4f41c1bd9dabc67cbaa8`, `7cb26e44857ee4a95e9c617e1ad28740e3d54191`.


## Modul nou — Mesaje multicanal (30.12.2026)
- A fost creată pagina `Crm/messages.html` pentru inbox central WhatsApp Business, Facebook Messenger și Viber.
- În registrul `Crm/modules/module-registry.js`, „Mesaje” apare imediat după „Telefonie”, în grupul Comunicare.
- Modulul reutilizează permisiunea CRM existentă `chat.access`; administratorul vede panoul pentru configurarea canalelor.
- Fișierul `Crm/MESSAGES-INTEGRATION.md` documentează numele secretelor, webhook-urile și arhitectura backend planificată.
- Cheile furnizorilor nu sunt colectate în browser și nu sunt comise în GitHub; acestea trebuie adăugate ulterior în Supabase Edge Function Secrets.
- Interfața și navigarea sunt publicate în repository. Recepționarea/trimiterea mesajelor externe, migrarea bazei de date și Edge Functions nu sunt încă implementate sau testate.
- Chat VALMEX pentru conversațiile website rămâne separat și nemodificat.
- Verificare statică a fișierelor și referințelor; test browser, autentificare runtime, RLS și conexiuni reale API nu au fost efectuate.
