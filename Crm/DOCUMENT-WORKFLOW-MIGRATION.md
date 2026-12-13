# VALMEX CRM — Document Workflow Migration

Status: discovery and dependency mapping. No production behavior is changed by this document.

## Target

Remove the standalone `documente.html` page only after its document operations are mounted inside existing CRM contexts. Keep the existing Supabase records, storage objects, permissions, numbering, PDF generation, archive, preview, print and scanner behavior.

## Verified dependencies

| Area | Current dependency | Migration requirement |
|---|---|---|
| Project sheet | `fisa-proiect.html` calls `launchProjectDocumentOperation()`, which opens `documente.html?client_id=...&project_id=...&operation=...` | Mount the workflow in the project sheet and pass the already loaded client/project context. |
| Offers | `oferte.html` routes `create-doc` and `scan-doc` actions to `documente.html` | Mount the same workflow from the selected offer, preserving its client/project IDs. |
| Runtime | `documente-runtime.js` uses global `document.getElementById`, global state and an automatic `init()` | Refactor to an explicit mount API with a scoped root and injected context; avoid duplicate global IDs and auto-init. |
| Document UI | `documente.html` contains the picker, registry workspace, upload forms, modals and runtime script tags in one page | Extract only reusable workflow UI/styles. Do not bring the standalone registry header/dashboard into project or offer contexts. |
| Modal navigation | `modal-stack.js` recognizes `documente.html` and `contracte.html` | Remove obsolete route names after all callers are migrated. |
| Module navigation | `modules/module-registry.js` currently has no standalone Documente entry | Keep it that way; document operations belong to their client/project/offer context. |
| Legacy route | `contracte.html` redirects to `documente.html` | Replace with a safe CRM route or remove only after confirming no inbound links remain. |
| Android scanner | `CrmWebViewActivity.java` opens `/Crm/documente.html` | Point it to the integrated CRM host and preserve the scanner JavaScript bridge. |

## Runtime coupling confirmed

The current runtime initializes permissions and listeners in `init()`, then wires controls by fixed IDs. It owns client/project selection, document upload, archive download, PDF generation (advance confirmation, contract, estimate, handover, recalculation note), preview, download and print. This means moving only the visible picker would not remove the page dependency: the operation handlers and their DOM dependencies must move together.

The runtime also routes warranty creation to `garantii.html`; that workflow is a separate dependency and must remain permission-checked.

## Migration sequence

1. Extract the reusable document workflow markup and styles from the standalone page, excluding its global registry/dashboard shell.
2. Refactor runtime selectors to a scoped root and expose `mount({ root, clientId, projectId, operation, source })` plus `destroy()`. Do not initialize automatically.
3. Mount it in `fisa-proiect.html`; verify create, scan, upload, preview, archive and PDF generation.
4. Mount the same component in `oferte.html`; preserve offer selection and accepted-quotation requirements.
5. Mount from the client profile and any remaining entry points.
6. Update Android scanner launch and modal routing.
7. Search the whole repository for `documente.html`; remove the legacy page only when no runtime caller remains.
8. Run static checks and an authenticated browser regression pass before deleting the old page.

## Non-regression requirements

- Do not alter database schema, existing records, storage paths or RLS policies in this migration.
- Preserve independent permissions for documents, finance, warranties and quotations.
- Preserve unique document numbering and client/project association.
- Every generated PDF must continue to use the shared VALMEX PDF branding helper and favicon mark.
- Do not expose internal calculation documents to clients.
- Test both direct-page and modal-stack contexts, desktop, tablet and phone.
- Do not claim browser verification based only on static source inspection.

## Current verified state

- Branch: `refactor/document-center-integration-2026-12-13`
- No application files have been modified yet.
- This inventory records verified call sites and guards against prematurely deleting the legacy page.


## Additional runtime inspection (second pass)

The runtime contains 27 top-level functions and approximately 235 calls through its local ID helper. It also accesses the document outside the workflow root (20 selector calls, 10 body-class accesses and several elements created directly under `document.body`). Therefore a safe component conversion requires a deliberate root-scoping pass, not a simple string replacement.

The runtime's initialization currently binds:
- permission state from `VALMEX_AUTH.requireSession()` and `profile.permissions`;
- client/project context and the document picker;
- upload and payment forms;
- quotation selection and the estimate/contract/handover flows;
- preview, download, print and client archive actions.

The project sheet already has a separate document upload path backed by its own `documents` table integration. This must not be replaced or duplicated. The integrated workflow should call the shared generator for generated PDFs and retain the existing project-sheet upload path for ordinary files until both are unified safely.

## Safe extraction boundary

The first reusable component must contain the operation picker and the operation forms/modals, but not the standalone document register, global client/project registry filters, dashboard header or archive-wide navigation. The caller supplies a validated project context; the component must not ask the user to reselect a client/project when opened from an offer or project sheet.

A mount implementation is not considered ready until:
- every element lookup is scoped to the component root;
- all runtime selectors and event handlers are instance-safe;
- cleanup removes listeners and revokes temporary object URLs;
- permission checks are repeated at operation time, not only at mount;
- generated PDFs are archived to the existing client/project record before the UI reports success.


## Implementare — integrare Document Center (13.12.2026)

- Creat `components/document-center-template.html`: markup și stiluri ale fluxului, izolate într-un Shadow DOM.
- Creat `components/document-center-runtime.js`: runtime cu `mount({host, root, context})` și `destroy()`; fără auto-init; selectorii DOM sunt limitați la rădăcina componentei.
- Creat `components/document-center.js`: încărcare controlată a serviciilor CRM, bibliotecilor PDF, template-ului, runtime-ului și scannerului.
- Integrat în `fisa-proiect.html` pentru creare și scanare, cu transmiterea automată a clientului și proiectului.
- Integrat în `oferte.html` pentru acțiunile „Creează document” și „Scanează document”, cu verificarea proiectului asociat.
- Scannerul a fost adaptat pentru rădăcina izolată și își curăță starea la închiderea componentei.
- Android WebView deschide acum registrul Oferte; scanarea se lansează din proiectul selectat.
- Eliminată maparea paginilor vechi din modal stack; `contracte.html` oferă doar instrucțiuni către fluxul integrat.
- Șterse `documente.html` și `documente-runtime.js` din branch după migrarea punctelor de acces identificate.

### Verificări efectuate
- Sintaxă JavaScript verificată pentru loader, runtime, scanner și modal stack.
- Verificate cele 232 de referințe statice la ID-uri din runtime: toate cele 97 de ID-uri necesare există în template; niciun ID lipsă.
- Verificate scripturile inline din Fișa proiectului și Oferte: parsare fără erori.
- Verificat că template-ul nu conține scripturi inline și că paginile integrate nu mai referă `documente.html`.
- Compararea branch-ului cu `main`: 15 commit-uri înainte, 0 în urmă.

### Limitări rămase
- Nu a fost efectuată încă testare reală în browser, cu sesiuni și roluri diferite, generare PDF, arhivare Supabase, Android/USB OTG sau printare. Ștergerea paginii vechi este făcută doar în branch-ul de lucru; nu se face merge în `main` până la testarea acestor fluxuri.

## Integrated warranty issuance update

- The warranty certificate action now opens inside the Document Center; the integrated flow no longer navigates to `garantii.html`.
- Issuance remains administrator-only and requires a finalized project plus an attached handover/acceptance document.
- The existing `valmex_issue_warranty` RPC remains the source of the unique warranty code and warranty record; no database schema or RLS changes were made.
- The editor captures the acceptance date, work category, optional contract, Romanian and Russian warranty terms, covered works, exclusions, and optional manufacturer/material details.
- The generated PDF contains two A4 pages (RO/RU), VALMEX PDF branding, a verification QR code on both pages, and is archived under the project using the existing `documents` table and `valmex-clienti` storage bucket.
- The standalone warranty register link was removed from the Document Center. Existing legacy warranty records remain readable through the integrated project document list.
- Static validation completed: runtime JavaScript parses, host-page inline scripts parse, all runtime ID selectors resolve in the component template, and no warranty creation redirect to `garantii.html` remains.
- Browser, Supabase-authenticated, PDF-rendering, storage-archive, QR scan, and mobile/print tests are still pending.
