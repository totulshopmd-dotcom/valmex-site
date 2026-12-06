/* Persistent CRM call-history bridge.
 * Reads only calls visible under Supabase RLS; the browser never receives PBX secrets.
 */
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const esc = value => String(value ?? '').replace(/[&<>"']/g, ch => ({
    '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'
  })[ch]);
  const labels = {
    ringing:'Sună', active:'În curs', answered:'Răspuns', missed:'Nepreluat',
    rejected:'Respins', completed:'Finalizat', failed:'Eșuat', cancelled:'Anulat'
  };
  const fmtDuration = seconds => {
    const n = Math.max(0, Number(seconds) || 0);
    return String(Math.floor(n / 60)).padStart(2,'0') + ':' + String(Math.floor(n % 60)).padStart(2,'0');
  };
  const fmtDate = value => {
    if (!value) return '—';
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? '—' : date.toLocaleString('ro-RO');
  };
  function render(rows) {
    const body = $('phoneCrmHistoryRows');
    if (!body) return;
    if (!rows.length) {
      body.innerHTML = '<tr><td colspan="6" class="table-empty">Nu există apeluri înregistrate.</td></tr>';
    } else {
      body.innerHTML = rows.map(call => {
        const client = call.client;
        const clientName = client ? [client.first_name, client.last_name].filter(Boolean).join(' ') : '';
        const number = call.direction === 'incoming' ? call.from_number : call.to_number;
        const contact = clientName || number || call.from_number || call.to_number || 'Număr necunoscut';
        const direction = call.direction === 'incoming' ? 'Primit' : call.direction === 'outgoing' ? 'Efectuat' : 'Intern';
        const status = labels[call.status] || call.status || '—';
        const resultClass = ['missed','rejected','failed'].includes(call.status) ? 'missed' : 'ok';
        const employee = call.employee?.full_name ? '<small class="phone-call-employee">' + esc(call.employee.full_name) + '</small>' : '';
        return '<tr><td><b>' + esc(contact) + '</b>' + employee + '</td><td class="direction">' + direction + '</td><td>' + esc(fmtDate(call.started_at)) + '</td><td>' + esc(fmtDuration(call.duration_seconds)) + '</td><td><span class="result ' + resultClass + '">' + esc(status) + '</span></td><td>' + (call.recording_status === 'available' ? 'Disponibilă' : '—') + '</td></tr>';
      }).join('');
    }
    const callsToday = rows.filter(call => {
      if (!call.started_at) return false;
      const d = new Date(call.started_at), n = new Date();
      return d.getFullYear() === n.getFullYear() && d.getMonth() === n.getMonth() && d.getDate() === n.getDate();
    });
    if ($('crmStatCalls')) $('crmStatCalls').textContent = String(callsToday.length);
    if ($('crmStatMissed')) $('crmStatMissed').textContent = String(rows.filter(c => c.status === 'missed').length);
  }
  async function refresh() {
    try {
      const rows = await window.VALMEX_PHONE_DATA.listCalls({ limit: 100 });
      render(rows);
      const note = document.querySelector('#phoneCrmHistoryPanel .panel-head p');
      if (note) note.textContent = 'Istoric sincronizat cu registrul CRM.';
    } catch (error) {
      const note = document.querySelector('#phoneCrmHistoryPanel .panel-head p');
      if (note) note.textContent = 'Istoricul CRM se activează după instalarea schemei telefoniei.';
      console.info('VALMEX phone history is not yet available:', error?.message || error);
    }
  }
  async function lookupContact() {
    const input = $('phoneNumber');
    if (!input || !input.value.trim()) return;
    try {
      const matches = await window.VALMEX_PHONE_DATA.findClientsByPhone(input.value);
      const message = $('dialerMessage');
      if (!message) return;
      if (matches.length === 1) {
        const c = matches[0];
        message.textContent = 'Client identificat: ' + [c.first_name, c.last_name].filter(Boolean).join(' ') + (c.assigned_to ? ' · client atribuit' : '');
      } else if (matches.length > 1) {
        message.textContent = 'Există mai multe fișe cu acest număr. Asocierea automată va necesita confirmare.';
      }
    } catch (error) {
      console.info('Client lookup unavailable:', error?.message || error);
    }
  }
  document.addEventListener('DOMContentLoaded', async () => {
    if (!window.VALMEX_PHONE_DATA) return;
    await refresh();
    try {
      window.VALMEX_PHONE_DATA.subscribe(() => refresh());
    } catch (error) {
      console.info('Phone realtime subscription unavailable:', error?.message || error);
    }
    $('phoneNumber')?.addEventListener('blur', lookupContact);
  });
})();
