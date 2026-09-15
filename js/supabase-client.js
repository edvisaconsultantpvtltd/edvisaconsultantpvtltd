/**
 * Shared Supabase browser client (anon key only).
 */
(function () {
  "use strict";
  var cfg = window.EDVISA_CONFIG && window.EDVISA_CONFIG.supabase;
  if (!cfg || !cfg.url || !cfg.anonKey) {
    window.edvisaSb = null;
    return;
  }

  function ready(cb) {
    if (window.edvisaSb) return cb(window.edvisaSb);
    if (window.supabase && window.supabase.createClient) {
      window.edvisaSb = window.supabase.createClient(cfg.url, cfg.anonKey, {
        auth: { persistSession: true, autoRefreshToken: true },
      });
      return cb(window.edvisaSb);
    }
    var s = document.createElement("script");
    s.src = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.js";
    s.onload = function () {
      window.edvisaSb = window.supabase.createClient(cfg.url, cfg.anonKey, {
        auth: { persistSession: true, autoRefreshToken: true },
      });
      cb(window.edvisaSb);
    };
    s.onerror = function () {
      window.edvisaSb = null;
      cb(null);
    };
    document.head.appendChild(s);
  }

  window.edvisaSupabaseReady = ready;
})();
