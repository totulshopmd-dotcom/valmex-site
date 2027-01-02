/* VALMEX CRM – due reminder popup, shared by CRM pages using services/supabase.js. */
(function (w, d) {
  'use strict';
  const DB = w.VALMEX_DB;
  if (!DB || w.VALMEX_REMINDER_ALERTS) return;

  const PREFIX = 'valmex:reminder-alert:v1:';
  const SNOOZE_MS = 30 * 60 * 1000;
  const POLL_MS = 15000;
  let userId = null, isAdmin = false, panel = null, rows = [], busy = false, timer = null, channel = null;

  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({
    '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'
  }[c]));
  const storageKey = id => PREFIX + userId + ':' + id;
  function readState(id) {
    try { return JSON.parse(w.localStorage.getItem(storageKey(id)) || '{}') || {}; }
    catch (_) { return {}; }
  }
  function writeState(id, value) {
    try { w.localStorage.setItem(storageKey(id), JSON.stringify(value)); } catch (_) {}
  }
  function clearState(id) {
    try { w.localStorage.removeItem(storageKey(id)); } catch (_) {}
  }
  function targetFor(row) {
    const fallback = row.quotation_id
      ? 'oferte.html?quote=' + encodeURIComponent(row.quotation_id)
      : row.project_id
        ? 'fisa-proiect.html?id=' + encodeURIComponent(row.project_id)
        : row.entity_type === 'task' && row.entity_id
          ? 'sarcini.html?task=' + encodeURIComponent(row.entity_id)
          : row.target_url || 'sarcini.html';
    try {
      const url = new URL(row.target_url || fallback, w.location.href);
      if (url.origin !== w.location.origin || !url.pathname.toLowerCase().includes('/crm/')) {
        throw new Error('Invalid reminder destination');
      }
      url.searchParams.set('crm_reminder', row.id);
      return url.pathname + url.search + url.hash;
    } catch (_) {
      return '/Crm/sarcini.html?crm_reminder=' + encodeURIComponent(row.id);
    }
  }
  function ensurePanel() {
    if (panel && panel.isConnected) return panel;
    panel = d.createElement('section');
    panel.id = 'vmx-due-reminder-popup';
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-modal', 'true');
    panel.setAttribute('aria-labelledby', 'vmx-due-reminder-title');
    panel.style.cssText = 'position:fixed;inset:0;z-index:2147483000;display:none;align-items:center;justify-content:center;padding:16px;background:rgba(15,23,42,.58);backdrop-filter:blur(3px);font:14px/1.5 Arial,sans-serif';
    panel.innerHTML = '<article style="position:relative;width:min(480px,100%);max-height:90vh;overflow:auto;background:#fff;color:#202938;border:1px solid #e7eaf0;border-radius:17px;padding:23px;box-shadow:0 24px 70px #0f172a44"><button type="button" data-snooze aria-label="Amână reamintirea cu 30 de minute" title="Amână 30 de minute" style="position:absolute;right:13px;top:13px;width:36px;height:36px;border:1px solid #e5e7eb;border-radius:50%;background:#f8fafc;color:#344054;font-size:23px;line-height:1;cursor:pointer">×</button><div style="font-size:11px;font-weight:800;letter-spacing:.09em;color:#e30613">VALMEX CRM · REAMINTIRE</div><div id="vmx-due-reminder-counter" style="margin-top:7px;color:#8a94a3;font-size:11px"></div><h2 id="vmx-due-reminder-title" style="margin:8px 42px 8px 0;font-size:20px;line-height:1.3"></h2><div id="vmx-due-reminder-message" style="white-space:pre-wrap;overflow-wrap:anywhere;color:#475467"></div><div id="vmx-due-reminder-meta" style="margin-top:14px;padding:10px 12px;border-radius:9px;background:#f6f7f9;color:#667085;font-size:12px"></div><button type="button" data-open style="display:flex;align-items:center;justify-content:center;gap:8px;width:100%;min-height:45px;margin-top:17px;border:0;border-radius:10px;background:#e30613;color:#fff;font-weight:800;cursor:pointer">Vezi reamintirea <span aria-hidden="true">→</span></button><div style="margin-top:9px;text-align:center;color:#98a2b3;font-size:11px">Dacă deschizi reamintirea fără să o marchezi ca rezolvată, aceasta revine în 30 de minute. X amână la fel.</div></article>';
    d.body.appendChild(panel);
    panel.addEventListener('click', event => {
      if (event.target === panel || event.target.closest('[data-snooze]')) snoozeCurrent();
      if (event.target.closest('[data-open]')) openCurrent();
    });
    return panel;
  }
  function dueRows() {
    const now = Date.now();
    return rows.filter(row => {
      const state = readState(row.id);
      const due = new Date(row.due_at).getTime();
      return Number.isFinite(due) && due <= now && Number(state.snoozedUntil || 0) <= now &&
        Number(state.snoozedUntil || 0) <= now && row.status === 'pending';
    }).sort((a,b) => new Date(a.due_at) - new Date(b.due_at));
  }
  let currentId = null;
  function render() {
    if (busy) return;
    const due = dueRows();
    if (!due.length) {
      if (panel) panel.style.display = 'none';
      currentId = null;
      return;
    }
    const row = due[0], box = ensurePanel();
    currentId = row.id;
    box.querySelector('#vmx-due-reminder-counter').textContent = due.length > 1 ? 'Reamintire 1 din ' + due.length : 'Atenție necesară';
    box.querySelector('#vmx-due-reminder-title').textContent = row.title || 'Reamintire VALMEX';
    box.querySelector('#vmx-due-reminder-message').textContent = row.message || '';
    const date = new Date(row.due_at);
    box.querySelector('#vmx-due-reminder-meta').textContent =
      (row.client_name || 'Reamintire programată') + ' · ' +
      (Number.isNaN(date.getTime()) ? '' : date.toLocaleString('ro-RO')) +
      (row.quotation_code ? ' · ' + row.quotation_code : '') +
      (row.project_code ? ' · ' + row.project_code : '');
    box.style.display = 'flex';
  }
  function snoozeCurrent() {
    if (!currentId) return;
    writeState(currentId, { snoozedUntil: Date.now() + SNOOZE_MS });
    currentId = null;
    render();
  }
  function openCurrent() {
    if (!currentId) return;
    const row = rows.find(item => item.id === currentId);
    if (!row) return;
    writeState(currentId, { snoozedUntil: Date.now() + SNOOZE_MS });
    w.location.href = targetFor(row);
  }
  async function refresh() {
    if (!userId || d.hidden) return;
    const now = new Date().toISOString();
    let query = DB.from('crm_reminders')
      .select('id,title,message,due_at,status,entity_type,entity_id,source_type,target_url,quotation_id,project_id,client_id,assigned_to,created_by')
      .eq('status','pending')
      .lte('due_at', now);
    if (!isAdmin) query = query.or('assigned_to.eq.' + userId + ',created_by.eq.' + userId);
    const { data, error } = await query.order('due_at',{ascending:true}).limit(50);
    if (error) {
      console.warn('VALMEX reminder popup: nu s-au putut încărca reamintirile.', error);
      return;
    }
    rows = data || [];
    const quoteIds = [...new Set(rows.map(row => row.quotation_id).filter(Boolean))];
    const projectIds = [...new Set(rows.map(row => row.project_id).filter(Boolean))];
    const clientIds = new Set(rows.map(row => row.client_id).filter(Boolean));
    const [quotesResult, projectsResult] = await Promise.all([
      quoteIds.length ? DB.from('quotations').select('id,quotation_code,client_id').in('id', quoteIds) : Promise.resolve({data:[],error:null}),
      projectIds.length ? DB.from('projects').select('id,project_code,client_id').in('id', projectIds) : Promise.resolve({data:[],error:null})
    ]);
    const quotes = new Map((quotesResult.data || []).map(item => [item.id,item]));
    const projects = new Map((projectsResult.data || []).map(item => [item.id,item]));
    quotes.forEach(item => { if (item.client_id) clientIds.add(item.client_id); });
    projects.forEach(item => { if (item.client_id) clientIds.add(item.client_id); });
    const clientsResult = clientIds.size
      ? await DB.from('clients').select('id,first_name,last_name,client_code').in('id',[...clientIds])
      : {data:[],error:null};
    const clients = new Map((clientsResult.data || []).map(item => [item.id,item]));
    rows = rows.map(row => {
      const quote = quotes.get(row.quotation_id);
      const project = projects.get(row.project_id);
      const client = clients.get(row.client_id || quote?.client_id || project?.client_id);
      return {
        ...row,
        client_name: client ? [client.first_name,client.last_name].filter(Boolean).join(' ').trim() || client.client_code || '' : '',
        quotation_code: quote?.quotation_code || '',
        project_code: project?.project_code || ''
      };
    });
    render();
  }
  function onReminderUpdate(event) {
    const detail = event.detail || {};
    if (detail.id && ['completed','cancelled'].includes(detail.status)) {
      clearState(detail.id);
      rows = rows.filter(row => row.id !== detail.id);
      render();
    } else {
      refresh().catch(() => {});
    }
  }
  async function init() {
    const { data, error } = await DB.auth.getUser();
    if (error || !data?.user) return false;
    userId = data.user.id;
    const { data: profile } = await DB.from('profiles').select('role').eq('id', userId).maybeSingle();
    isAdmin = ['admin','administrator'].includes(String(profile?.role || '').toLowerCase());
    await refresh();
    if (timer) w.clearInterval(timer);
    timer = w.setInterval(() => refresh().catch(() => {}), POLL_MS);
    d.addEventListener('visibilitychange', () => { if (!d.hidden) refresh().catch(() => {}); });
    w.addEventListener('focus', () => refresh().catch(() => {}));
    w.addEventListener('valmex:reminders-updated', onReminderUpdate);
    try {
      channel = DB.channel('valmex-due-reminders-' + userId)
        .on('postgres_changes',{event:'*',schema:'public',table:'crm_reminders'},() => refresh().catch(() => {}))
        .subscribe();
    } catch (_) {}
    return true;
  }
  w.VALMEX_REMINDER_ALERTS = Object.freeze({
    init,
    snooze(id) {
      if (!id) return;
      writeState(id, { snoozedUntil: Date.now() + SNOOZE_MS });
      if (panel) panel.style.display = 'none';
      currentId = null;
      render();
    }
  });
  if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', () => init().catch(error => console.warn(error)), { once:true });
  else init().catch(error => console.warn('VALMEX reminder popup init failed:', error));
})(window, document);
