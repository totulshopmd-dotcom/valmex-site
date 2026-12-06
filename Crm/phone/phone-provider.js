/* Provider-neutral phone adapter contract.
 * Moldcell implementation is intentionally not included until official access details
 * and WebRTC/API capabilities are supplied by the operator.
 */
(function (w) {
  'use strict';
  const REQUIRED = ['getCapabilities','connect','disconnect','startCall','answerCall','hangup','setMuted','subscribe'];
  let active = null;

  function register(name, adapter) {
    if (!name || !adapter) throw new TypeError('Provider name and adapter are required.');
    const missing = REQUIRED.filter(method => typeof adapter[method] !== 'function');
    if (missing.length) throw new Error('Provider adapter incomplete: ' + missing.join(', '));
    if (active) throw new Error('A phone provider adapter is already registered.');
    active = { name: String(name), adapter };
    return active;
  }
  function getStatus() {
    return active ? { provider: active.name, connected: true, capabilities: active.adapter.getCapabilities() }
      : { provider: null, connected: false, capabilities: {
          inbound: false, outbound: false, browserAudio: false, transfer: false,
          mute: false, dtmf: false, recordings: false, concurrentCalls: null
        }};
  }
  function requireAdapter() {
    if (!active) throw new Error('Telefonia nu este conectată la un furnizor.');
    return active.adapter;
  }
  async function connect(context) { return requireAdapter().connect(context || {}); }
  async function disconnect() { if (active) return active.adapter.disconnect(); }
  async function startCall(number, options) { return requireAdapter().startCall(number, options || {}); }
  async function answerCall(callId) { return requireAdapter().answerCall(callId); }
  async function hangup(callId) { return requireAdapter().hangup(callId); }
  async function setMuted(callId, muted) { return requireAdapter().setMuted(callId, Boolean(muted)); }
  function subscribe(handler) { return requireAdapter().subscribe(handler); }

  w.VALMEX_PHONE_PROVIDER = Object.freeze({
    register, getStatus, connect, disconnect, startCall, answerCall, hangup, setMuted, subscribe
  });
})(window);
