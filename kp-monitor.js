/* KRISTIYAN — Console de surveillance (module autonome)
   Bouton 🛡️ dans l'en-tête + raccourci 7. Ouvre admin.html dans une iframe
   plein écran, relié au bus du proxy (/ _kp/bus/*). Fournit aussi le lien agent
   à ouvrir sur l'appareil suivi. */
(function () {
  "use strict";

  function $(id) { return document.getElementById(id); }

  function base() {
    try {
      if (typeof proxyOriginBase === "function") return String(proxyOriginBase()).replace(/\/+$/, "");
    } catch (e) {}
    return "";
  }

  function busKey() {
    return localStorage.getItem("kp_bus_key") || "";
  }

  function siteRoot() {
    var p = location.pathname;
    return location.origin + p.replace(/[^/]*$/, "");
  }

  var overlay = null;

  function build() {
    if (overlay) return overlay;
    overlay = document.createElement("div");
    overlay.id = "kpMonitorOverlay";
    overlay.className = "hidden fixed inset-0 z-[120] bg-[#03050A]/97 backdrop-blur-xl flex flex-col p-2 sm:p-5";
    overlay.innerHTML =
      '<div class="w-full max-w-7xl mx-auto flex flex-wrap items-center gap-2 mb-2">' +
      '<div class="font-display font-bold text-white mr-2">🛡️ Surveillance</div>' +
      '<input id="kpMonRelay" placeholder="URL du relais (ex: https://…up.railway.app)" class="flex-1 min-w-[200px] bg-obsidian/80 border border-white/10 rounded-lg px-2 py-1.5 font-mono text-[11px] text-white" />' +
      '<input id="kpMonKey" placeholder="clé bus" class="w-32 bg-obsidian/80 border border-white/10 rounded-lg px-2 py-1.5 font-mono text-[11px] text-white" />' +
      '<button id="kpMonSave" class="px-3 py-1.5 rounded-lg btn-primary text-xs text-white">Connecter</button>' +
      '<button id="kpMonAgent" class="px-3 py-1.5 rounded-lg btn-glass text-xs text-sapphire-ice">Lien agent</button>' +
      '<button id="kpMonClose" class="px-3 py-1.5 rounded-lg btn-glass text-xs text-rose-200">✕</button>' +
      "</div>" +
      '<iframe id="kpMonFrame" class="w-full max-w-7xl mx-auto flex-1 min-h-0 rounded-2xl border border-white/15 bg-[#05070d]"></iframe>';
    document.body.appendChild(overlay);

    overlay.querySelector("#kpMonClose").addEventListener("click", function () {
      overlay.classList.add("hidden");
      overlay.querySelector("#kpMonFrame").src = "about:blank";
    });

    overlay.querySelector("#kpMonSave").addEventListener("click", function () {
      var relay = overlay.querySelector("#kpMonRelay").value.trim().replace(/\/+$/, "");
      var key = overlay.querySelector("#kpMonKey").value.trim();
      if (relay) {
        localStorage.setItem("kp_bus_relay", relay);
        try {
          if (typeof saveProxyOrigin === "function") saveProxyOrigin(relay);
        } catch (e) {}
      }
      localStorage.setItem("kp_bus_key", key);
      loadFrame();
    });

    overlay.querySelector("#kpMonAgent").addEventListener("click", function () {
      var relay = (overlay.querySelector("#kpMonRelay").value.trim() || base()).replace(/\/+$/, "");
      if (!relay) {
        if (typeof showToast === "function") showToast("Renseigne l'URL du relais d'abord.", "error");
        return;
      }
      var key = overlay.querySelector("#kpMonKey").value.trim();
      var link = siteRoot() + "agent.html?relay=" + encodeURIComponent(relay) + (key ? "&key=" + encodeURIComponent(key) : "");
      if (typeof copyText === "function") copyText(link, "Lien agent copié");
      else if (navigator.clipboard) navigator.clipboard.writeText(link);
    });

    return overlay;
  }

  function loadFrame() {
    if (!overlay) return;
    var relay = (overlay.querySelector("#kpMonRelay").value.trim() || base()).replace(/\/+$/, "");
    var key = overlay.querySelector("#kpMonKey").value.trim();
    var frame = overlay.querySelector("#kpMonFrame");
    if (!relay) {
      frame.srcdoc = '<body style="background:#05070d;color:#93C5FD;font:14px system-ui;padding:24px">' +
        "Démarre <code>proxy-service</code> (npm start) ou colle l'URL du relais hébergé, puis reviens ici.</body>";
      return;
    }
    frame.src = siteRoot() + "admin.html?relay=" + encodeURIComponent(relay) + (key ? "&key=" + encodeURIComponent(key) : "");
  }

  function openConsole() {
    var ov = build();
    ov.classList.remove("hidden");
    ov.querySelector("#kpMonRelay").value = localStorage.getItem("kp_bus_relay") || base();
    ov.querySelector("#kpMonKey").value = busKey();
    loadFrame();
  }

  window.kpOpenMonitor = openConsole;

  function headerButton() {
    if ($("kpMonitorBtn")) return;
    var header = document.querySelector("header");
    if (!header) return;
    var cluster = header.querySelector('[onclick*="openPanic"], [onclick*="Panic"], .header-actions') ||
      header.querySelector("div.flex.items-center.gap-1\\.5") ||
      header.querySelector("div.flex.items-center.gap-2");
    var b = document.createElement("button");
    b.id = "kpMonitorBtn";
    b.title = "Console de surveillance";
    b.textContent = "🛡️";
    b.className = "h-9 px-2.5 rounded-full bg-white/[0.05] hover:bg-white/10 border border-white/10 text-xs text-steel hover:text-white flex items-center justify-center";
    b.addEventListener("click", openConsole);
    if (cluster) cluster.insertBefore(b, cluster.firstChild);
    else header.appendChild(b);
  }

  document.addEventListener("keydown", function (e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    var tag = (e.target && e.target.tagName) || "";
    if (/INPUT|TEXTAREA|SELECT/.test(tag)) return;
    if (e.key === "7") openConsole();
  });

  function boot() {
    try { headerButton(); } catch (err) { console.error("[monitor]", err); }
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
