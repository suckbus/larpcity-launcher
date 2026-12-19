/* Host bridge: exposes window.pywebview.api to the UI inside our WebView2 host.
 * Mirrors pywebview's JS API surface ({method: (...args) => Promise}) so app.js
 * works unchanged. Loaded before app.js; in plain-browser mock mode
 * (window.chrome.webview missing) it does nothing.
 */
(function () {
  'use strict';
  var wv = window.chrome && window.chrome.webview;
  if (!wv || (window.pywebview && window.pywebview.api)) return;

  var pending = new Map();
  var seq = 0;

  wv.addEventListener('message', function (ev) {
    var msg = ev.data;
    if (typeof msg === 'string') {
      try { msg = JSON.parse(msg); } catch (e) { return; }
    }
    if (!msg || typeof msg !== 'object') return;
    if (msg.type === 'result') {
      var entry = pending.get(msg.id);
      if (!entry) return;
      pending.delete(msg.id);
      if (msg.ok) entry.resolve(msg.result);
      else entry.reject(new Error(msg.error || 'host error'));
    } else if (msg.type === 'event' && msg.name === 'notice_key') {
      window.dispatchEvent(new CustomEvent('host-notice', { detail: msg.detail }));
    }
  });

  function call(method, args) {
    return new Promise(function (resolve, reject) {
      var id = ++seq;
      pending.set(id, { resolve: resolve, reject: reject });
      try {
        wv.postMessage({ id: id, method: method, args: args });
      } catch (e) {
        pending.delete(id);
        reject(e);
      }
    });
  }

  window.pywebview = {
    api: new Proxy({}, {
      get: function (_target, prop) {
        if (typeof prop !== 'string') return undefined;
        return function () { return call(prop, Array.prototype.slice.call(arguments)); };
      }
    })
  };

  // Frameless window dragging: mousedown on elements marked as drag regions.
  document.addEventListener('mousedown', function (e) {
    if (e.button !== 0) return;
    var t = e.target instanceof Element ? e.target : null;
    if (!t) return;
    var region = t.closest('.pywebview-drag-region');
    if (!region || t.closest('button, input, select, textarea, a')) return;
    try { wv.postMessage({ id: 0, method: '_drag', args: [] }); } catch (err) { /* ignore */ }
  });

  // Let app.js know the bridge is ready (same event pywebview fires).
  setTimeout(function () {
    window.dispatchEvent(new Event('pywebviewready'));
  }, 0);
})();
