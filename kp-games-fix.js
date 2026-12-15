/* KRISTIYAN — Réparation des jeux (module autonome)
   • Route les sources qui refusent l'iframe (playkovo, poki, crazygames…) via le relais UV.
   • Diagnostic : HEAD sur chaque jeu intégré, rapport lisible, un clic pour relancer.
   • Bouton COI : active crossOriginIsolated (/Games/) pour les builds Unity multithread.
   Chargé après le script principal : ne modifie pas les fichiers du catalogue. */
(function () {
  "use strict";

  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function toast(msg, type) {
    if (typeof showToast === "function") showToast(msg, type || "info");
  }

  // Hôtes qui envoient X-Frame-Options / frame-ancestors : jamais jouables en iframe directe.
  var FRAMING_BLOCKERS = [
    "playkovo.com",
    "poki.com",
    "crazygames.com",
    "crazygames.fr",
    "now.gg",
    "y8.com",
    "miniclip.com",
    "silvergames.com",
    "gamesgames.com",
    "friv.com"
  ];

  function hostOf(url) {
    try {
      var abs = new URL(url, location.href);
      if (abs.origin === location.origin) return "";
      return abs.hostname.replace(/^www\./, "");
    } catch (e) {
      return "";
    }
  }

  function isBlocker(url) {
    var h = hostOf(url);
    return Boolean(h) && FRAMING_BLOCKERS.some(function (b) { return h === b || h.endsWith("." + b); });
  }

  function proxyAvailable() {
    try {
      return typeof proxyUrlFor === "function";
    } catch (e) {
      return false;
    }
  }

  /* ----------------------------------------------1. routage via le relais -- */

  var originalResolve = window.resolveGameLaunchUrl;
  if (typeof originalResolve === "function") {
    window.resolveGameLaunchUrl = async function (g) {
      var out = await originalResolve.apply(this, arguments);
      try {
        var url = out && out.url;
        if (!url || out.isBlob) return out;
        if (!isBlocker(url)) return out;
        if (!proxyAvailable()) return out;
        return { url: proxyUrlFor(url), isBlob: false, viaProxy: true };
      } catch (err) {
        return out;
      }
    };
  }

  /* --------------------------------------------------- 2. diagnostic jeux -- */

  async function checkOne(g) {
    var raw = (g.source_url || g.url || "").trim();
    if (!raw) return { id: g.id, name: g.name, state: "aucune-source", detail: "ni URL ni fichier" };
    if (g.hasLocalBlob) return { id: g.id, name: g.name, state: "ok", detail: "stockage local (IndexedDB)" };
    if (raw.startsWith("cloud-blob://")) return { id: g.id, name: g.name, state: "cloud", detail: "blob Supabase" };

    var abs;
    try {
      abs = new URL(raw, location.href);
    } catch (e) {
      return { id: g.id, name: g.name, state: "url-invalide", detail: raw };
    }

    if (abs.origin !== location.origin) {
      if (isBlocker(abs.href)) {
        return { id: g.id, name: g.name, state: proxyAvailable() ? "relais" : "bloqué", detail: abs.hostname + " refuse l'iframe" + (proxyAvailable() ? " → relais UV" : " → configure le relais") };
      }
      return { id: g.id, name: g.name, state: "externe", detail: abs.hostname };
    }

    try {
      var res = await fetch(abs.href, { method: "HEAD", cache: "no-store" });
      if (!res.ok) return { id: g.id, name: g.name, state: "cassé", detail: "HTTP " + res.status + " " + abs.pathname };
      var ct = (res.headers.get("content-type") || "").toLowerCase();
      if (ct.indexOf("text/html") === -1 && ct !== "") {
        return { id: g.id, name: g.name, state: "suspect", detail: "content-type " + ct };
      }
      return { id: g.id, name: g.name, state: "ok", detail: abs.pathname };
    } catch (err) {
      return { id: g.id, name: g.name, state: "réseau", detail: err.message };
    }
  }

  function reportModal() {
    var exist = $("kpDoctorModal");
    if (exist) exist.remove();
    var modal = document.createElement("div");
    modal.id = "kpDoctorModal";
    modal.className = "fixed inset-0 z-[130] bg-[#03050A]/95 backdrop-blur-xl flex items-center justify-center p-4";
    modal.innerHTML =
      '<div class="glass-modal rounded-2xl max-w-3xl w-full max-h-[86dvh] flex flex-col overflow-hidden">' +
      '<div class="flex items-center justify-between p-4 border-b border-white/10">' +
      '<div><div class="font-display font-bold text-white">🩺 Diagnostic des jeux</div>' +
      '<div class="font-mono text-[11px] text-steel" id="kpDoctorSum">vérification…</div></div>' +
      '<button id="kpDoctorClose" class="btn-glass px-3 py-1.5 rounded-lg text-xs text-white">Fermer</button>' +
      "</div>" +
      '<div class="p-4 overflow-auto space-y-1.5 font-mono text-[11px] text-steel" id="kpDoctorList">' +
      '<div class="text-sapphire-ice">Scan des sources…</div></div>' +
      "</div>";
    document.body.appendChild(modal);
    modal.querySelector("#kpDoctorClose").addEventListener("click", function () { modal.remove(); });
    return modal;
  }

  function paintRow(r) {
    var color = r.state === "ok" ? "text-emerald-300"
      : r.state === "relais" || r.state === "externe" || r.state === "cloud" ? "text-sky-300"
      : "text-rose-300";
    return '<div class="flex items-start gap-2 py-1 border-b border-white/5">' +
      '<span class="' + color + ' shrink-0 w-24">' + esc(r.state) + "</span>" +
      '<span class="text-white shrink-0 w-56 truncate">' + esc(r.name) + "</span>" +
      '<span class="truncate">' + esc(r.detail) + "</span></div>";
  }

  window.kpGameDoctor = async function () {
    var modal = reportModal();
    var listEl = modal.querySelector("#kpDoctorList");
    var sumEl = modal.querySelector("#kpDoctorSum");
    try { if (typeof getVisibleGames !== "function") throw new Error("catalogue indisponible"); } catch (e) {
      listEl.innerHTML = '<div class="text-rose-300">Catalogue indisponible.</div>';
      return;
    }
    var games = getVisibleGames();
    var results = [];
    for (var i = 0; i < games.length; i++) {
      results.push(await checkOne(games[i]));
      if (i % 4 === 0) {
        listEl.innerHTML = results.map(paintRow).join("") +
          '<div class="text-sapphire-ice pt-1">… ' + (i + 1) + "/" + games.length + "</div>";
      }
    }
    var broken = results.filter(function (r) {
      return ["cassé", "bloqué", "url-invalide", "réseau", "suspect", "aucune-source"].indexOf(r.state) !== -1;
    });
    sumEl.textContent = results.length + " jeux • " + broken.length + " problème(s) • COI " +
      (window.crossOriginIsolated ? "actif" : "inactif");
    listEl.innerHTML = results.map(paintRow).join("") || '<div>Aucun jeu.</div>';
  };

  /* -------------------------------------------------------- 3. bouton COI -- */

  async function enableCOI() {
    if (!("serviceWorker" in navigator)) {
      toast("Service worker indisponible sur ce protocole.", "error");
      return;
    }
    try {
      await navigator.serviceWorker.register("Games/coi-serviceworker.js", { scope: "Games/" });
      toast("COI activé — rechargement…", "info");
      setTimeout(function () { location.reload(); }, 900);
    } catch (err) {
      toast("Échec COI : " + err.message, "error");
    }
  }

  window.kpEnableCOI = enableCOI;

  function arcadeButtons() {
    var hub = $("hub-arcade");
    if (!hub || $("kpDoctorBtn")) return;
    var row = null;
    var buttons = hub.querySelectorAll("button");
    for (var i = 0; i < buttons.length; i++) {
      if (/launchRandomArcadeGame/.test(buttons[i].getAttribute("onclick") || "")) {
        row = buttons[i].parentElement;
        break;
      }
    }
    if (!row) return;

    var doc = document.createElement("button");
    doc.id = "kpDoctorBtn";
    doc.className = "btn-glass px-3.5 py-2 rounded-xl text-xs font-semibold text-sapphire-ice hover:text-white flex items-center gap-1.5 shrink-0";
    doc.innerHTML = "<span>🩺 Diagnostic</span>";
    doc.addEventListener("click", function () { window.kpGameDoctor(); });
    row.insertBefore(doc, row.firstChild);

    if (!window.crossOriginIsolated) {
      var coi = document.createElement("button");
      coi.id = "kpCoiBtn";
      coi.className = "btn-glass px-3.5 py-2 rounded-xl text-xs font-semibold text-amber-200 hover:text-white flex items-center gap-1.5 shrink-0";
      coi.title = "Active crossOriginIsolated pour les jeux Unity/WASM multithread";
      coi.innerHTML = "<span>⚡ COI</span>";
      coi.addEventListener("click", enableCOI);
      row.insertBefore(coi, doc.nextSibling);
    }
  }

  function boot() {
    try { arcadeButtons(); } catch (err) { console.error("[games-fix]", err); }
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
