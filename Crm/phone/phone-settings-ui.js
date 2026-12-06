/* Administrator-only editor for CRM profile <-> PBX identity mapping. */
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const esc = value => String(value ?? '').replace(/[&<>"']/g, ch => ({
    '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'
  })[ch]);
  async function init() {
    const panel = $('phoneAdminSettings');
    if (!panel || !window.VALMEX_PHONE_DATA) return;
    try {
      const profile = await window.VALMEX_PHONE_DATA.currentProfile();
      if (!['administrator','admin'].includes(String(profile.role).toLowerCase())) return;
      panel.hidden = false;
      const [employees, mappings] = await Promise.all([
        window.VALMEX_PHONE_DATA.listEmployeeProfiles(),
        window.VALMEX_PHONE_DATA.listProviderMappings()
      ]);
      const mapped = new Map(mappings.map(row => [row.profile_id, row]));
      $('phoneMappingRows').innerHTML = employees.map(employee => {
        const mapping = mapped.get(employee.id) || {};
        return '<tr data-profile="' + esc(employee.id) + '"><td><b>' + esc(employee.full_name || 'Fără nume') + '</b><small>' + esc(employee.role || '') + '</small></td><td><input class="phone-extension" type="text" inputmode="numeric" maxlength="12" placeholder="Ex. 101" value="' + esc(mapping.extension || '') + '"></td><td><input class="phone-provider-user" type="text" maxlength="80" placeholder="ID utilizator PBX (opțional)" value="' + esc(mapping.provider_user_id || '') + '"></td><td><button class="secondary-btn phone-map-save" type="button">Salvează</button></td></tr>';
      }).join('') || '<tr><td colspan="4">Nu există angajați activi.</td></tr>';
      $('phoneMappingRows').addEventListener('click', async event => {
        const button = event.target.closest('.phone-map-save');
        if (!button) return;
        const row = button.closest('tr');
        const extension = row.querySelector('.phone-extension').value.trim();
        const providerUserId = row.querySelector('.phone-provider-user').value.trim();
        const status = $('phoneMappingStatus');
        if (!extension && !providerUserId) {
          status.textContent = 'Completează extensia sau identificatorul PBX.';
          return;
        }
        button.disabled = true;
        try {
          await window.VALMEX_PHONE_DATA.saveProviderMapping({
            profile_id: row.dataset.profile, extension, provider_user_id: providerUserId, active: true
          });
          status.textContent = 'Asocierea a fost salvată.';
        } catch (error) {
          status.textContent = 'Nu s-a putut salva: ' + (error?.message || 'eroare');
        } finally {
          button.disabled = false;
        }
      });
    } catch (error) {
      const status = $('phoneMappingStatus');
      if (status) status.textContent = 'Configurarea asocierilor va fi disponibilă după instalarea schemei telefoniei.';
      console.info('Phone mapping UI unavailable:', error?.message || error);
    }
  }
  document.addEventListener('DOMContentLoaded', init);
})();
