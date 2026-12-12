/* VALMEX public-site account control.
   Public pages remain accessible; authenticated users enter CRM only by choice.
   Authorization remains enforced by CRM permissions and Supabase RLS. */
(function () {
  'use strict';

  const SUPABASE_URL = 'https://qejnbbzhpvfjeqzwotwt.supabase.co';
  const SUPABASE_KEY = 'sb_publishable_xbF3ggFeZ475werOTmFWvA_Ho_cxYov';
  const STORAGE_KEY = 'sb-qejnbbzhpvfjeqzwotwt-auth-token';

  let client = null;
  let root = null;
  let trigger = null;
  let menu = null;
  let dashboardLink = null;
  let logoutButton = null;

  function addStyles() {
    if (document.getElementById('valmex-account-styles')) return;
    const style = document.createElement('style');
    style.id = 'valmex-account-styles';
    style.textContent = `
      .valmex-account{position:relative;display:inline-flex;align-items:center;margin-left:8px;z-index:1000}
      .valmex-account-trigger{display:inline-flex;align-items:center;justify-content:center;gap:7px;min-height:36px;padding:5px 7px;border:0;border-radius:5px;background:transparent;color:#292929;font:600 13px Inter,Arial,Helvetica,sans-serif;cursor:pointer;white-space:nowrap;transition:color .18s ease,background .18s ease}
      .valmex-account-trigger svg{width:16px;height:16px;flex:0 0 16px;stroke:#e30613;stroke-width:1.7;fill:none}
      .valmex-account-trigger:hover{background:#f7f7f7;color:#e30613}
      .valmex-account-trigger:focus-visible{outline:2px solid #e30613;outline-offset:2px}
      .valmex-account-menu{position:absolute;right:0;top:calc(100% + 8px);min-width:190px;padding:6px;background:#fff;border:1px solid #e9e9e9;border-radius:8px;box-shadow:0 8px 24px rgba(0,0,0,.11);z-index:1002}
      .valmex-account-menu[hidden]{display:none}
      .valmex-account-menu a,.valmex-account-menu button{display:flex;width:100%;min-height:38px;align-items:center;gap:10px;box-sizing:border-box;padding:8px 10px;border:0;border-radius:5px;background:transparent;color:#292929;text-align:left;text-decoration:none;font:500 13px Inter,Arial,Helvetica,sans-serif;cursor:pointer;transition:background .16s ease,color .16s ease}
      .valmex-account-menu a svg,.valmex-account-menu button svg{width:16px;height:16px;flex:0 0 16px;stroke:currentColor;stroke-width:1.7;fill:none}
      .valmex-account-menu a:hover,.valmex-account-menu button:hover{background:#f6f6f6}
      .valmex-account-menu a{font-weight:600}
      .valmex-account-menu button{color:#666;border-top:1px solid #eee;border-radius:0;margin-top:4px;padding-top:10px}
      .valmex-account-menu button:hover{color:#b42318;background:#fff7f7}
      @media(max-width:760px){#nav .valmex-account{display:flex;width:100%;box-sizing:border-box;margin:12px 0 4px;padding:12px 0 4px;border-top:1px solid rgba(0,0,0,.1);z-index:1001}#nav .valmex-account-trigger{width:100%;justify-content:center;min-height:44px;font-size:14px}#nav .valmex-account-menu{position:static;width:100%;box-sizing:border-box;margin-top:8px;box-shadow:none;border-color:#e7e7e7}#nav .valmex-account-menu a,#nav .valmex-account-menu button{min-height:44px} .valmex-account{margin-left:6px}.valmex-account-trigger{padding:8px 10px;font-size:12px;min-height:36px}}
    `;
    document.head.appendChild(style);
  }

  function buildControl() {
    const header = document.querySelector('#mainHeader') || document.querySelector('header');
    if (!header || header.querySelector('[data-valmex-account]')) return;
    addStyles();

    root = document.createElement('div');
    root.className = 'valmex-account';
    root.setAttribute('data-valmex-account', '');

    trigger = document.createElement('button');
    trigger.type = 'button';
    trigger.className = 'valmex-account-trigger';
    trigger.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="3.5"></circle><path d="M5 20c.6-3.5 3.1-5.5 7-5.5s6.4 2 7 5.5"></path></svg><span>Autentificare</span>';
    trigger.setAttribute('aria-haspopup', 'true');
    trigger.setAttribute('aria-expanded', 'false');

    menu = document.createElement('div');
    menu.className = 'valmex-account-menu';
    menu.hidden = true;

    dashboardLink = document.createElement('a');
    dashboardLink.href = '/Crm/dashboard.html';
    dashboardLink.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="3.5" width="7" height="7" rx="1"></rect><rect x="13.5" y="3.5" width="7" height="7" rx="1"></rect><rect x="3.5" y="13.5" width="7" height="7" rx="1"></rect><rect x="13.5" y="13.5" width="7" height="7" rx="1"></rect></svg><span>Dashboard</span>';

    logoutButton = document.createElement('button');
    logoutButton.type = 'button';
    logoutButton.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 17l5-5-5-5M15 12H3"></path><path d="M12 3h6a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-6"></path></svg><span>Deconectare</span>';

    menu.append(dashboardLink, logoutButton);
    root.append(trigger, menu);

    const nav = header.querySelector('#nav') || header.querySelector('nav');
    const cta = header.querySelector('.header-cta');
    const mobile = window.matchMedia('(max-width: 760px)');
    function placeAccountControl() {
      if (mobile.matches && nav) {
        // In mobile layout, show account controls as the final item inside the opened hamburger menu.
        nav.appendChild(root);
      } else if (cta && cta.parentNode) {
        cta.parentNode.insertBefore(root, cta);
      } else {
        header.appendChild(root);
      }
    }
    placeAccountControl();
    if (mobile.addEventListener) mobile.addEventListener('change', placeAccountControl);
    else if (mobile.addListener) mobile.addListener(placeAccountControl);

    trigger.addEventListener('click', () => {
      if (trigger.dataset.loggedIn !== 'true') {
        window.location.href = '/Crm/index.html';
        return;
      }
      menu.hidden = !menu.hidden;
      trigger.setAttribute('aria-expanded', String(!menu.hidden));
    });

    logoutButton.addEventListener('click', async () => {
      logoutButton.disabled = true;
      try {
        if (client) await client.auth.signOut();
      } finally {
        setLoggedOut();
        logoutButton.disabled = false;
      }
    });

    document.addEventListener('click', event => {
      if (root && !root.contains(event.target)) closeMenu();
    });
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape') closeMenu();
    });
  }

  function closeMenu() {
    if (!menu || !trigger) return;
    menu.hidden = true;
    trigger.setAttribute('aria-expanded', 'false');
  }

  function setLoggedOut() {
    if (!trigger) return;
    trigger.querySelector('span').textContent = 'Autentificare';
    trigger.dataset.loggedIn = 'false';
    trigger.setAttribute('aria-label', 'Autentificare angajați și parteneri VALMEX');
    closeMenu();
  }

  function setLoggedIn(profile) {
    if (!trigger) return;
    trigger.querySelector('span').textContent = 'Contul meu';
    trigger.dataset.loggedIn = 'true';
    trigger.setAttribute('aria-label', 'Deschide meniul contului VALMEX');
    if (profile && profile.full_name) trigger.title = profile.full_name;
  }

  function loadSupabase() {
    if (window.supabase && window.supabase.createClient) return Promise.resolve();
    return new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2';
      script.onload = resolve;
      script.onerror = reject;
      document.head.appendChild(script);
    });
  }

  async function refreshAccount() {
    if (!client) return;
    const { data: { session }, error } = await client.auth.getSession();
    if (error || !session) {
      setLoggedOut();
      return;
    }
    const { data: profile, error: profileError } = await client.from('profiles')
      .select('id,full_name,role,active').eq('id', session.user.id).maybeSingle();
    if (profileError || !profile || profile.active !== true || !profile.role) {
      await client.auth.signOut();
      setLoggedOut();
      return;
    }
    setLoggedIn(profile);
  }

  buildControl();
  loadSupabase().then(async () => {
    const storage = localStorage.getItem(STORAGE_KEY) ? localStorage :
      (sessionStorage.getItem(STORAGE_KEY) ? sessionStorage : localStorage);
    client = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, {
      auth: { storage, storageKey: STORAGE_KEY, persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
    });
    await refreshAccount();
    client.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT') setLoggedOut();
      else if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED' || event === 'USER_UPDATED') {
        window.setTimeout(refreshAccount, 0);
      }
    });
  }).catch(error => console.warn('VALMEX account control unavailable:', error));
})();
