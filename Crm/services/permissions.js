/* UI access checks based on the permission rows loaded by VALMEX_AUTH. Supabase RLS/RPC remains authoritative. */
(function (w) {
  'use strict';
  const ADMIN_ROLES = ['admin', 'administrator'];
  const MODULE_PERMISSION = Object.freeze({
    clients:'clients.view',
    'lead-tracker':'clients.view',
    forms:'clients.view',
    projects:'projects.view',
    'project-file':'projects.view',
    calculator:'calculator.access',
    quotations:['quotes.create','quotes.edit','quotes.pdf_client','quotes.pdf_internal','quotes.internal_costs','quotes.internal_profit'],
    // Until the dedicated permission is assigned, Voucher remains administrator-only.
    voucher:'voucher.manage',
    chat:'chat.access',
    messages:'chat.access',
    phone:'phone.access',
    tasks:['tasks.manage','tasks.view_all'],
    timesheet:'projects.view',
    documents:{all:['documents.view','clients.view','projects.view']},
    contracts:'documents.manage',
    materials:['materials.view','materials.manage'],
    auto:'auto.view',
    warranties:'warranty.view',
    interventions:'warranty.view',
    employees:'employees.view',
    finance:['finance.revenue','finance.reports'],
    reports:['finance.reports','reports.view'],
    audit:'audit.view',
    trash:'trash.view',
    settings:'settings.manage',
    cms:'cms.manage',
    'video-studio':'cms.manage'
  });
  function isAdmin(profile) { return ADMIN_ROLES.includes(String(profile?.role || '').toLowerCase()); }
  function canSeeModule(moduleId, profile) {
    if (!profile || profile.active !== true) return false;
    if (isAdmin(profile)) return true;
    if (moduleId === 'trash') return Boolean(profile.permissions instanceof Set && profile.permissions.has('trash.view'));
    if (moduleId === 'personal-settings') return true;
    const required = MODULE_PERMISSION[moduleId];
    return Boolean(required && profile.permissions instanceof Set && (Array.isArray(required) ? required.some(key => profile.permissions.has(key)) : required.all ? required.all.every(key => profile.permissions.has(key)) : profile.permissions.has(required)));
  }
  w.VALMEX_PERMISSIONS = Object.freeze({ isAdmin, canSeeModule, modulePermission:MODULE_PERMISSION });
})(window);
