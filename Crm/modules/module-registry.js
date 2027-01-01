(function (w) {
  'use strict';
  w.VALMEX_MODULES = [
    // GENERAL
    { id:'trash', title:'Coșul de gunoi', href:'cos.html', group:'', desc:'Arhivă recuperabilă a înregistrărilor CRM.' },
    { id:'dashboard', title:'Dashboard central', href:'dashboard.html', group:'General', desc:'Indicatori operaționali și acces rapid.' },

    // COMERCIAL — de la client la ofertă
    { id:'clients', title:'Clienți și solicitări', href:'clienti.html', group:'Comercial', desc:'Registru unic, contacte și istoric.' },
    { id:'calculator', title:'Calculator LIVE', href:'calculator-live.html', group:'Comercial', desc:'Calcul, ofertare și salvarea dosarului.' },
    { id:'quotations', title:'Oferte', href:'oferte.html', group:'Comercial', desc:'Oferte, versiuni și aprobări.' },
    { id:'voucher', title:'Voucher', href:'voucher.html', group:'Comercial', desc:'Gestionarea voucherelor și a beneficiarilor recomandați.' },
    { id:'lead-tracker', title:'Solicitări website', href:'lead-tracker.html', group:'Comercial', desc:'Registrul central pentru solicitări și lead-uri.' },

    // COMUNICARE
    { id:'chat', title:'Chat VALMEX', href:'chat.html', group:'Comunicare', desc:'Conversații și solicitări de pe website.' },
    { id:'phone', title:'Telefonie', href:'phone/index.html', group:'Comunicare', desc:'Apeluri, contacte și istoric telefonic.' },
    { id:'messages', title:'Mesaje', href:'messages.html', group:'Comunicare', desc:'Inbox comun pentru WhatsApp, Messenger și Viber.' },

    // OPERAȚIUNI
    { id:'projects', title:'Proiecte', href:'proiecte.html', group:'Operațiuni', desc:'Lucrări, responsabilități și dosare.' },
    { id:'project-file', title:'Fișa proiectului', href:'fisa-proiect.html', group:'Operațiuni', desc:'Detalii, documente și cronologia lucrării.' },
    { id:'tasks', title:'Sarcini și Calendar', href:'sarcini.html', group:'Operațiuni', desc:'Sarcini, programări, reamintiri și termene într-un singur calendar și registru.' },
    { id:'materials', title:'Materiale', href:'materiale.html', group:'Operațiuni', desc:'Catalog, aprovizionare și consum.' },
    { id:'auto', title:'Auto', href:'auto.html', group:'Operațiuni', desc:'Parc auto, curse, combustibil și monitorizare.' },
    { id:'timesheet', title:'Pontaj', href:'pontaj.html', group:'Operațiuni', desc:'Sesiuni de lucru și corectări.' },

    // SERVICE

    { id:'interventions', title:'Intervenții', href:'interventii.html', group:'Service', desc:'Solicitări și lucrări după finalizare.' },

    // MARKETING
    { id:'auto-tracker', title:'Auto Lead Tracker', href:'auto-lead-tracker.html', group:'Marketing', desc:'Segmentare și remarketing Web Push.' },
    { id:'native-push', title:'Notificări website', href:'native-push-admin.html', group:'Marketing', desc:'Expedierea manuală a notificărilor către abonații website-ului.' },
    { id:'video-studio', title:'Video Studio', href:'video-studio.html?v=20261226-embedded2', group:'Marketing', desc:'Import și pregătire proiecte video VALMEX.' },

    // MANAGEMENT
    { id:'finance', title:'Financiar', href:'financiar.html', group:'Management', desc:'Încasări, costuri și rezultate.' },
    { id:'reports', title:'Rapoarte și analiză', href:'rapoarte.html', group:'Management', desc:'Indicatori, activitate și audit.' },

    // ADMINISTRARE
    { id:'employees', title:'Angajați', href:'angajati.html', group:'Administrare', desc:'Conturi, roluri și profiluri.' },
    
    { id:'cms', title:'CMS Website', href:'admin.html', group:'Administrare', desc:'Conținut, SEO, imagini și publicare.' },
    { id:'settings', title:'Configurări', href:'setari.html', group:'Administrare', desc:'Configurări generale ale platformei.' },
    { id:'audit', title:'Jurnal de audit', href:'audit.html', group:'Administrare', desc:'Istoricul acțiunilor importante.' },

    // CONTUL MEU
    { id:'personal-settings', title:'Setări personale', href:'setari-personale.html', group:'Contul meu', desc:'Preferințe și notificări pentru contul autentificat.' }
  ];

  // One SVG icon source for every CRM sidebar renderer (Dashboard, App Shell, legacy pages).
  const iconMarkup = {
    'activity-client': '<circle cx="12" cy="8" r="3.4"/><path d="M5 20a7 7 0 0 1 14 0"/>',
    'activity-project': '<path d="m12 3 9 4.8-9 4.8-9-4.8L12 3Z"/><path d="m3 12 9 4.8 9-4.8M3 16.2l9 4.8 9-4.8"/>',
    'notification-chat': '<path d="M20.5 11.5a7.8 7.8 0 0 1-8 7.5 8.8 8.8 0 0 1-3.4-.7L4 20l1.2-4.1a7.2 7.2 0 0 1-1-3.9A7.8 7.8 0 0 1 12.5 4a7.8 7.8 0 0 1 8 7.5Z"/><path d="M8.5 11.5h8M8.5 14.5h5"/>',
    'notification-lead': '<path d="M4 19.5V5.8M4 19.5h16"/><path d="m7.5 15 3.2-3.3 2.7 2.1 4.8-6"/><path d="M15.5 7.8h2.7v2.7"/>',
    'notification-offer': '<path d="M6 3h8l4.5 4.5v13.7H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z"/><path d="M14 3v4.8h4.5M8 12h8M8 16h5"/>',
    'notification-followup': '<circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3.5 2M18.5 4.8l1.7 2.1-2.4 1.2"/>',
    'notification-task': '<rect x="4.5" y="3.5" width="15" height="18" rx="2"/><path d="M9 3.5V2.8h6v.7M7.8 11.5l2.2 2.2 4.8-5M7.8 17.5h8.4"/>',
    'notification-phone': '<path d="M7 3.5h3l1.5 4-2 1.5a14 14 0 0 0 5.5 5.5l1.5-2 4 1.5v3a2 2 0 0 1-2.2 2A16.5 16.5 0 0 1 5 5.7 2 2 0 0 1 7 3.5Z"/>',
    'notification-system': '<path d="m12 2.8 8 3v5.7c0 5.1-3.4 8.5-8 10.3-4.6-1.8-8-5.2-8-10.3V5.8Z"/><path d="m8.5 12.2 2.3 2.3 4.8-5"/>',
    trash: '<path d="M3.5 7h17M9 7V4.5h6V7M6.5 7l1 13h9l1-13M10 10.5v6M14 10.5v6"/>',
    dashboard: '<rect x="3.5" y="3.5" width="7" height="7" rx="1.3"/><rect x="13.5" y="3.5" width="7" height="4.5" rx="1.3"/><rect x="13.5" y="10.5" width="7" height="10" rx="1.3"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.3"/>',
    clients: '<path d="M16 20.5v-1.7a3.8 3.8 0 0 0-3.8-3.8H7.8A3.8 3.8 0 0 0 4 18.8v1.7"/><circle cx="10" cy="7.5" r="3.7"/><path d="M16.5 4.2a3.8 3.8 0 0 1 0 7.2M18 15.2a3.8 3.8 0 0 1 2 3.4v1.9"/>',
    'lead-tracker': '<path d="M4 19.5V5.8"/><path d="M4 19.5h16"/><path d="m7.5 15 3.2-3.3 2.7 2.1 4.8-6"/><path d="M15.5 7.8h2.7v2.7"/>',
    calculator: '<rect x="5" y="2.8" width="14" height="18.4" rx="2"/><path d="M8.2 6.3h7.6"/><path d="M8.3 10.4h.1M12 10.4h.1M15.7 10.4h.1M8.3 14.1h.1M12 14.1h.1M15.7 14.1h.1M8.3 17.8h.1M12 17.8h3.8"/>',
    'auto-tracker': '<circle cx="12" cy="12" r="8.8"/><circle cx="12" cy="12" r="4.8"/><path d="M12 1.8v3M22.2 12h-3M12 22.2v-3M1.8 12h3"/><path d="m12 12 5.4-5.4"/>',
    'native-push': '<path d="M18 9a6 6 0 0 0-12 0c0 7-2.5 7.5-2.5 9h17C20.5 16.5 18 16 18 9Z"/><path d="M10 21h4"/>',
    'video-studio': '<path d="M4 5.5h16v13H4z"/><path d="m4 5.5 4 4 4-4 4 4 4-4M9 18.5l3-4 3 4"/><path d="M8 12h.1M16 12h.1"/>',
    projects: '<path d="M3 7.5h7l2 2H21v9.7a1.8 1.8 0 0 1-1.8 1.8H4.8A1.8 1.8 0 0 1 3 19.2Z"/><path d="M3 7.5V5.8A1.8 1.8 0 0 1 4.8 4h4.7l2 2H19a2 2 0 0 1 2 2v1.5"/>',
    'project-file': '<path d="M6 2.8h8l4.5 4.5v13.9H6a2 2 0 0 1-2-2V4.8a2 2 0 0 1 2-2Z"/><path d="M14 2.8v4.8h4.5M8 12h8M8 15.7h8M8 19.2h5"/>',
    'quotations': '<path d="M6 2.8h8l4.5 4.5v13.9H6a2 2 0 0 1-2-2V4.8a2 2 0 0 1 2-2Z"/><path d="M14 2.8v4.8h4.5M8 12h6M8 16l2.2 2.2L15.5 13"/>',
    voucher: '<path d="M3.5 8.5h17v11h-17z"/><path d="M3.5 8.5 7 4.5h10l3.5 4M8 12h8M8 15.5h4"/><path d="M7 8.5v-2m10 2v-2"/>',
    phone: '<path d="M7 3.5h3l1.5 4-2 1.5a14 14 0 0 0 5.5 5.5l1.5-2 4 1.5v3a2 2 0 0 1-2.2 2A16.5 16.5 0 0 1 5 5.7 2 2 0 0 1 7 3.5Z"/>',
    messages: '<path d="M4 5.5h13a3 3 0 0 1 3 3v6a3 3 0 0 1-3 3h-5l-5 3v-3H7a3 3 0 0 1-3-3Z"/><path d="M8 10h8M8 13h5"/>',
    chat: '<path d="M20.5 11.5a7.8 7.8 0 0 1-8 7.5 8.8 8.8 0 0 1-3.4-.7L4 20l1.2-4.1a7.2 7.2 0 0 1-1-3.9A7.8 7.8 0 0 1 12.5 4a7.8 7.8 0 0 1 8 7.5Z"/><path d="M8.5 11.5h8M8.5 14.5h5"/>',
    forms: '<rect x="5" y="4.2" width="14" height="17" rx="2"/><path d="M9 4.2V3.4A1.4 1.4 0 0 1 10.4 2h3.2A1.4 1.4 0 0 1 15 3.4v.8M8.5 10h7M8.5 13.7h7M8.5 17.4h4.5"/>',
    tasks: '<rect x="4.5" y="3.5" width="15" height="18" rx="2"/><path d="M9 3.5V2.8h6v.7M7.8 11.5l2.2 2.2 4.8-5M7.8 17.5h8.4"/>',
    timesheet: '<circle cx="12" cy="12" r="9"/><path d="M12 6.5v5.8l3.8 2.2"/>',
    employees: '<path d="M15.8 20.5v-1.7a3.5 3.5 0 0 0-3.5-3.5H7a3.5 3.5 0 0 0-3.5 3.5v1.7"/><circle cx="9.7" cy="7.5" r="3.5"/><path d="M17 4.5a3.5 3.5 0 0 1 0 6.8M17.5 15.5a3.7 3.7 0 0 1 3 3.6v1.4"/>',
    documents: '<path d="M7 3h8l4 4v13.5a1.5 1.5 0 0 1-1.5 1.5h-10A1.5 1.5 0 0 1 6 20.5v-16A1.5 1.5 0 0 1 7.5 3Z"/><path d="M15 3v4h4M9 11h6M9 14.5h6M9 18h4"/>',
    contracts: '<path d="M6.5 3h8l4 4v8"/><path d="M14.5 3v4h4M6.5 3A1.5 1.5 0 0 0 5 4.5v15A1.5 1.5 0 0 0 6.5 21h6"/><path d="m14.5 18.5 5.2-5.2 2 2-5.2 5.2-2.8.8Z"/>',
    materials: '<path d="m12 2.8 8.5 4.5v9.4L12 21.2l-8.5-4.5V7.3Z"/><path d="m3.8 7.5 8.2 4.4 8.2-4.4M12 12v9M8 5l8.2 4.4"/>',
    calendar: '<rect x="3.5" y="4.5" width="17" height="16" rx="2"/><path d="M7.5 2.5v4M16.5 2.5v4M3.5 9h17M8 13h3m-3 3.5h3m3-3.5h2m-2 3.5h2"/>',
    auto: '<path d="M5 11.5 6.8 6.8A2.8 2.8 0 0 1 9.4 5h5.2a2.8 2.8 0 0 1 2.6 1.8l1.8 4.7"/><path d="M3.5 11.5h17v6a1.5 1.5 0 0 1-1.5 1.5H5a1.5 1.5 0 0 1-1.5-1.5Z"/><path d="M6.5 19v1.5M17.5 19v1.5M6.5 14.5h.1M17.5 14.5h.1"/><path d="M5 11.5 3.5 14M19 11.5l1.5 2"/>',
    finance: '<rect x="3" y="5.5" width="18" height="14" rx="2"/><path d="M3.5 9.5h17M15 14.5h3.5M6.5 3.5h11"/>',
    warranties: '<path d="m12 2.5 8 3v5.7c0 5.1-3.4 8.5-8 10.3-4.6-1.8-8-5.2-8-10.3V5.5Z"/><path d="m8.5 12.2 2.3 2.3 4.8-5"/>',
    interventions: '<path d="M14.2 6.1a5 5 0 0 0-6.4 6.4L3 17.3a2.1 2.1 0 0 0 3 3l4.8-4.8a5 5 0 0 0 6.4-6.4l-3 3-3.1-3.1Z"/><path d="m16.8 4.1 3.1 3.1"/>',
    reports: '<path d="M3.5 20.5V4M3.5 20.5h17"/><rect x="7" y="12" width="2.8" height="5.5" rx=".5"/><rect x="12" y="8.5" width="2.8" height="9" rx=".5"/><rect x="17" y="5.5" width="2.8" height="12" rx=".5"/>',
    cms: '<rect x="3" y="4" width="18" height="15" rx="2"/><path d="M3 8h18M8 21h8M12 19v2M7 6h.1M10 6h.1"/>',
    settings: '<path d="M4 6h16M4 12h16M4 18h16"/><circle cx="9" cy="6" r="2"/><circle cx="15" cy="12" r="2"/><circle cx="8" cy="18" r="2"/>',
    'personal-settings': '<circle cx="12" cy="8" r="3.2"/><path d="M5 20a7 7 0 0 1 14 0M19.5 4.5v4M17.5 6.5h4M19.5 16v4M17.5 18h4"/>',
    audit: '<path d="M9 6h11M9 12h11M9 18h11"/><path d="m3.5 6 1.2 1.2L6.8 5M3.5 12l1.2 1.2L6.8 11M3.5 18l1.2 1.2L6.8 17"/>'
  };
  w.VALMEX_ICON_SVG = function (id) {
    const key = String(id || '');
    const inner = iconMarkup[key] || '<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M8 9h8M8 13h8M8 17h5"/>';
    return '<svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" shape-rendering="geometricPrecision" vector-effect="non-scaling-stroke">' + inner + '</svg>';
  };

})(window);
