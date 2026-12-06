/* VALMEX Phone data layer.
 * Uses the existing authenticated Supabase client. RLS remains authoritative.
 * This module does not initiate provider calls and never handles provider secrets.
 */
(function (w) {
  'use strict';
  const TABLE_CALLS = 'phone_calls';
  const TABLE_MAPPINGS = 'phone_provider_users';

  function db() {
    const client = w.VALMEX_DB;
    if (!client) throw new Error('Conexiunea CRM nu este disponibilă.');
    return client;
  }
  function normalizePhone(value) {
    const digits = String(value || '').replace(/\D/g, '');
    if (!digits) return '';
    if (digits.startsWith('00')) return '+' + digits.slice(2);
    if (digits.length === 8) return '+373' + digits;
    if (digits.length === 9 && digits.startsWith('0')) return '+373' + digits.slice(1);
    if (digits.length === 11 && digits.startsWith('373')) return '+' + digits;
    return digits.length >= 8 ? '+' + digits : '';
  }
  async function currentProfile() {
    const client = db();
    const { data: auth, error: authError } = await client.auth.getUser();
    if (authError) throw authError;
    if (!auth.user) throw new Error('Sesiunea CRM a expirat.');
    const { data, error } = await client.from('profiles')
      .select('id,full_name,role,active,avatar_path')
      .eq('id', auth.user.id).maybeSingle();
    if (error) throw error;
    if (!data || data.active !== true) throw new Error('Profil CRM inactiv.');
    return data;
  }
  async function listCalls(filters) {
    const client = db();
    const opts = filters || {};
    let query = client.from(TABLE_CALLS)
      .select('id,provider_call_id,direction,from_number,to_number,contact_id,employee_id,assigned_to,status,started_at,answered_at,ended_at,duration_seconds,recording_status,created_at,client:clients!phone_calls_contact_id_fkey(id,first_name,last_name,phone),employee:profiles!phone_calls_employee_id_fkey(id,full_name)')
      .order('started_at', { ascending: false, nullsFirst: false })
      .limit(Math.min(Math.max(Number(opts.limit) || 50, 1), 200));
    if (opts.from) query = query.gte('started_at', opts.from);
    if (opts.to) query = query.lt('started_at', opts.to);
    if (opts.status) query = query.eq('status', opts.status);
    if (opts.contactId) query = query.eq('contact_id', opts.contactId);
    if (opts.employeeId) query = query.eq('employee_id', opts.employeeId);
    if (opts.search) {
      const q = String(opts.search).replace(/[,%()]/g, ' ').trim();
      if (q) query = query.or('from_number.ilike.%' + q + '%,to_number.ilike.%' + q + '%');
    }
    const { data, error } = await query;
    if (error) throw error;
    return data || [];
  }
  async function listClients(filters) {
    const opts = filters || {};
    const limit = Math.min(Math.max(Number(opts.limit) || 100, 1), 200);
    let query = db().from('clients')
      .select('id,first_name,last_name,phone,assigned_to,created_at')
      .is('deleted_at', null)
      .order('created_at', { ascending: false, nullsFirst: false })
      .limit(limit);
    if (opts.search) {
      const q = String(opts.search).replace(/[,%()]/g, ' ').trim();
      if (q) query = query.or('first_name.ilike.%' + q + '%,last_name.ilike.%' + q + '%,phone.ilike.%' + q + '%');
    }
    if (opts.assignedTo) query = query.eq('assigned_to', opts.assignedTo);
    const { data, error } = await query;
    if (error) throw error;
    return data || [];
  }
  async function findClientsByPhone(value) {
    const normalized = normalizePhone(value);
    if (!normalized) return [];
    const digits = normalized.replace(/\D/g, '');
    const variants = [...new Set([normalized, digits, digits.startsWith('373') ? '0' + digits.slice(3) : ''])].filter(Boolean);
    const { data, error } = await db().from('clients')
      .select('id,first_name,last_name,phone,assigned_to')
      .in('phone', variants).is('deleted_at', null).limit(10);
    if (error) throw error;
    return data || [];
  }
  function subscribe(onChange) {
    const channel = db().channel('valmex-phone-calls')
      .on('postgres_changes', { event: '*', schema: 'public', table: TABLE_CALLS }, payload => {
        if (typeof onChange === 'function') onChange(payload);
      }).subscribe();
    return function unsubscribe() { db().removeChannel(channel); };
  }
  async function listEmployeeProfiles() {
    const { data, error } = await db().from('profiles')
      .select('id,full_name,role,active')
      .eq('active', true).neq('role', 'administrator').neq('role', 'admin').order('full_name', { ascending: true });
    if (error) throw error;
    return data || [];
  }
  async function listProviderMappings() {
    const { data, error } = await db().from(TABLE_MAPPINGS)
      .select('id,profile_id,provider_user_id,extension,active,profile:profiles(id,full_name,role)')
      .order('extension', { ascending: true });
    if (error) throw error;
    return data || [];
  }
  async function saveProviderMapping(mapping) {
    const value = {
      provider: 'moldcell',
      profile_id: String(mapping.profile_id || ''),
      provider_user_id: String(mapping.provider_user_id || '').trim(),
      extension: String(mapping.extension || '').trim(),
      active: mapping.active !== false
    };
    if (!value.profile_id || (!value.provider_user_id && !value.extension)) {
      throw new Error('Selectează angajatul și completează extensia sau identificatorul PBX.');
    }
    const { data, error } = await db().from(TABLE_MAPPINGS)
      .upsert(value, { onConflict: 'provider,profile_id' })
      .select('id,profile_id,provider_user_id,extension,active')
      .single();
    if (error) throw error;
    return data;
  }
  async function removeProviderMapping(id) {
    const { error } = await db().from(TABLE_MAPPINGS).delete().eq('id', id);
    if (error) throw error;
  }

  w.VALMEX_PHONE_DATA = Object.freeze({
    normalizePhone, currentProfile, listCalls, listClients, findClientsByPhone, subscribe,
    listEmployeeProfiles, listProviderMappings, saveProviderMapping, removeProviderMapping
  });
})(window);
