/* KRISTIYAN - Bypass (module autonome)
   Hub #hub-bypass : navigateur relaye, sandbox stricte, presets, historique,
   camouflage d'onglet et ecran de panique. Remplace Lab et ChromeOS.
   100% client : l'URL passee au relais ne sort que vers le relais du site. */
(function () {
  "use strict";

  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function copy(text) {
    if (typeof copyText === "function") return copyText(text, "Copie !");
    if (navigator.clipboard) navigator.clipboard.writeText(text).catch(function () {});
  }
  function toast(msg, type) {
    if (typeof showToast === "function") showToast(msg, type || "info");
  }

  var PRESETS = [
    ["YouTube", "https://www.youtube.com"],
    ["Discord", "https://discord.com/app"],
    ["TikTok", "https://www.tiktok.com"],
    ["Instagram", "https://www.instagram.com"],
    ["Roblox", "https://www.roblox.com"],
    ["Twitch", "https://www.twitch.tv"],
    ["Reddit", "https://www.reddit.com"],
    ["Google", "https://www.google.com"],
    ["ChatGPT", "https://chatgpt.com"],
    ["Wikipedia", "https://fr.wikipedia.org"],
    ["Netflix", "https://www.netflix.com"],
    ["Spotify", "https://open.spotify.com"],
    ["Twitter / X", "https://x.com"],
    ["Pinterest", "https://www.pinterest.com"],
    ["Snapchat", "https://web.snapchat.com"],
    ["Gmail", "https://mail.google.com"],
    ["Minecraft", "https://classic.minecraft.net"],
    ["Krunker", "https://krunker.io"],
    ["1v1.LOL", "https://1v1.lol"],
    ["GeoGuessr", "https://www.geoguessr.com"],
    ["Coolmath", "https://www.coolmathgames.com"],
    ["CrazyGames", "https://www.crazygames.com"],
    ["Poki", "https://poki.com"],
    ["Y8", "https://www.y8.com"]
  ];

  /* le sandbox fait le travail que la page hote ne peut pas faire :
     pas de allow-top-navigation -> aucune redirection de l'onglet entier,
     pas de allow-popups-to-escape -> les pubs ne s'echappent pas. */
  var SANDBOX_ON =
    "allow-scripts allow-same-origin allow-forms allow-popups allow-presentation allow-orientation-lock allow-downloads";
  var SANDBOX_OFF = "";

  var CLOAK_TITLE = "Untitled document - Google Docs";
  var CLOAK_ICON =
    "data:image/svg+xml;charset=utf-8," +
    encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><rect width="48" height="48" rx="6" fill="#4285F4"/>' +
      '<path fill="#fff" d="M15 11h13l6 6v20H15z" opacity=".95"/>' +
      '<path fill="#C9DCFB" d="M28 11l6 6h-6z"/>' +
      '<path stroke="#4285F4" stroke-width="2" d="M19 24h12M19 29h12M19 34h8"/></svg>'
    );

  var state = {
    url: "",
    relay: true,
    sandbox: true,
    cloaked: false,
    savedTitle: "",
    savedIcon: null,
    panic: false,
    history: []
  };

  function relayBase() {
    try {
      if (typeof proxyOriginBase === "function") return String(proxyOriginBase()).replace(/\/+$/, "");
    } catch (e) {}
    return "";
  }

  function toUrl(raw) {
    var v = String(raw || "").trim();
    if (!v) return "";
    if (/^https?:\/\//i.test(v)) return v;
    // ressemble a un domaine ? sinon, recherche
    if (/^[a-z0-9-]+(\.[a-z0-9-]+)+(\/|$)/i.test(v) || /^localhost(:\d+)?/.test(v)) return "https://" + v;
    return "https://duckduckgo.com/?q=" + encodeURIComponent(v);
  }

  function resolve(u) {
    if (!state.relay) return u;
    var base = relayBase();
    if (!base) return u;
    try {
      if (typeof proxyUrlFor === "function") return proxyUrlFor(u);
    } catch (e) {}
    return base + "/a/q/" + encodeURIComponent(u);
  }

  function loadHistory() {
    try {
      var raw = localStorage.getItem("kp_bypass_hist");
      state.history = raw ? JSON.parse(raw) : [];
      if (!Array.isArray(state.history)) state.history = [];
    } catch (e) {
      state.history = [];
    }
  }

  function saveHistory() {
    try {
      localStorage.setItem("kp_bypass_hist", JSON.stringify(state.history.slice(0, 40)));
    } catch (e) {}
  }

  function pushHistory(u) {
    state.history = state.history.filter(function (x) { return x !== u; });
    state.history.unshift(u);
    state.history = state.history.slice(0, 40);
    saveHistory();
    paintHistory();
  }

  function paintHistory() {
    var box = $("byHist");
    if (!box) return;
    if (!state.history.length) {
      box.innerHTML = '<div class="font-mono text-[11px] text-steel">aucun historique.</div>';
      return;
    }
    box.innerHTML = state.history.map(function (u, i) {
      return '<button data-hist="' + i + '" class="block w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-white/5 font-mono text-[11px] text-slate-300 truncate">' +
        esc(u.replace(/^https?:\/\//, "")) + "</button>";
    }).join("");
  }

  /* ------------------------------------------------------------- camouflage -- */

  function iconLink() {
    var l = document.querySelector('link[rel~="icon"]');
    if (!l) {
      l = document.createElement("link");
      l.rel = "icon";
      document.head.appendChild(l);
    }
    return l;
  }

  function setMask(on) {
    if (on) {
      if (!state.cloaked) {
        state.savedTitle = document.title;
        var cur = document.querySelector('link[rel~="icon"]');
        state.savedIcon = cur ? cur.href : null;
      }
      document.title = CLOAK_TITLE;
      iconLink().href = CLOAK_ICON;
      state.cloaked = true;
    } else {
      document.title = state.savedTitle || "Kristiyan Playground";
      iconLink().href = state.savedIcon || "";
      state.cloaked = false;
    }
    paintMaskBtn();
  }

  function paintMaskBtn() {
    var b = $("byCloak");
    if (!b) return;
    b.classList.toggle("nav-pill-active", state.cloaked);
    b.textContent = state.cloaked ? "camoufle : Docs" : "camoufler l'onglet";
  }

  /* ---------------------------------------------------------------- panique -- */

  function buildPanic() {
    if ($("byPanic")) return;
    var d = document.createElement("div");
    d.id = "byPanic";
    d.className = "hidden fixed inset-0 z-[200] bg-white text-[#1f1f1f] flex flex-col";
    d.innerHTML =
      '<div class="h-14 shrink-0 flex items-center gap-3 px-4 border-b border-black/10 bg-white">' +
        '<div class="w-8 h-8 rounded bg-[#4285F4] flex items-center justify-center text-white text-sm font-bold">D</div>' +
        '<div class="font-display text-lg">Untitled document</div>' +
        '<div class="ml-auto text-[11px] text-black/50 font-mono">Fichier  Modifier  Affichage</div>' +
      "</div>" +
      '<div class="h-10 shrink-0 flex items-center gap-3 px-4 text-[11px] text-black/60 font-mono border-b border-black/10">' +
        "Normal &middot; Arial &middot; 11 &middot; 100%" +
      "</div>" +
      '<div class="flex-1 overflow-auto bg-[#f9f9f9] p-8">' +
        '<div class="mx-auto max-w-[820px] bg-white shadow-sm p-16 min-h-full">' +
          '<div class="text-[13px] leading-7 text-black/80 space-y-3">' +
            "<p><b>Compte rendu — sortie pedagogique</b></p>" +
            "<p>Introduction : objectifs de la sortie et organisation de la journee.</p>" +
            "<p>Observations :</p>" +
            "<p>1. Le groupe a ete reparti en trois equipes.</p>" +
            "<p>2. Chaque equipe a releve ses mesures sur le terrain.</p>" +
            "<p>3. Les resultats seront mis en commun en classe.</p>" +
            "<p>Conclusion : la sortie a permis d'illustrer le cours et de travailler en equipe.</p>" +
          "</div>" +
        "</div>" +
      "</div>" +
      '<div class="h-8 shrink-0 flex items-center justify-center text-[10px] text-black/40 font-mono">Echap deux fois pour revenir</div>';
    document.body.appendChild(d);
  }

  function panic(on) {
    buildPanic();
    var d = $("byPanic");
    state.panic = on;
    d.classList.toggle("hidden", !on);
    if (on) setMask(true);
  }

  /* ------------------------------------------------------------------ build -- */

  function presetBtn(p) {
    return '<button data-preset="' + esc(p[1]) + '" class="btn-glass px-3 py-2 rounded-xl text-[11px] text-white text-left truncate" title="' +
      esc(p[1]) + '">' + esc(p[0]) + "</button>";
  }

  function buildHub() {
    if ($("hub-bypass")) return;
    var main = document.querySelector("main") || document.body;
    var sec = document.createElement("section");
    sec.id = "hub-bypass";
    sec.className = "hub-view hidden flex-1 max-w-[1360px] w-full mx-auto px-4 sm:px-8 py-8 space-y-6";

    sec.innerHTML =
      '<div class="flex flex-wrap items-end justify-between gap-4">' +
        '<div><div class="font-mono text-[11px] text-sapphire-ice tracking-[0.2em] uppercase">Contournement</div>' +
        '<h1 class="font-display font-extrabold text-3xl sm:text-4xl text-white mt-1">Bypass</h1></div>' +
        '<div id="byStatus" class="font-mono text-xs text-steel glass-card px-3.5 py-2 rounded-xl">relais : test...</div>' +
      "</div>" +

      /* omnibox */
      '<div class="glass-card rounded-2xl p-4 space-y-3">' +
        '<div class="flex flex-wrap gap-2">' +
          '<input id="byUrl" placeholder="adresse, domaine ou recherche" autocomplete="off" spellcheck="false" class="flex-1 min-w-[220px] px-4 py-2.5 rounded-xl bg-obsidian/80 border border-white/10 text-sm text-white font-mono" />' +
          '<button id="byGo" class="px-5 py-2.5 rounded-xl btn-primary text-sm text-white font-semibold">Aller</button>' +
          '<button id="byTab" class="px-4 py-2.5 rounded-xl btn-glass text-xs text-sapphire-ice">Onglet</button>' +
        "</div>" +
        '<div class="flex flex-wrap gap-2 items-center">' +
          '<button id="byRelay" class="px-3 py-1.5 rounded-lg btn-glass text-[11px] text-white">relais</button>' +
          '<button id="bySandbox" class="px-3 py-1.5 rounded-lg btn-glass text-[11px] text-white">sandbox</button>' +
          '<button id="byCloak" class="px-3 py-1.5 rounded-lg btn-glass text-[11px] text-white">camoufler l\'onglet</button>' +
          '<button id="byPanicBtn" class="px-3 py-1.5 rounded-lg btn-glass text-[11px] text-rose-200">panique</button>' +
          '<span class="ml-auto font-mono text-[10px] text-steel">Echap x2 = panique</span>' +
        "</div>" +
      "</div>" +

      /* frame */
      '<div class="glass-card rounded-2xl p-2 relative overflow-hidden">' +
        '<iframe id="byFrame" title="contenu relaye" referrerpolicy="no-referrer" class="w-full h-[68vh] min-h-[380px] rounded-xl border border-white/10 bg-black"' +
          ' allow="autoplay; fullscreen; encrypted-media; picture-in-picture; clipboard-read; clipboard-write"></iframe>' +
        '<div id="byEmpty" class="absolute inset-2 rounded-xl bg-obsidian/95 flex flex-col items-center justify-center gap-3 text-center px-6">' +
          '<div class="font-display font-bold text-white text-lg">Pret</div>' +
          '<div class="font-mono text-[11px] text-steel max-w-md">Tape une adresse, ou choisis un site. Le contenu charge par le relais : le filtre ne voit qu\'une origine, et le sandbox interdit a la page de rediriger cet onglet.</div>' +
        "</div>" +
      "</div>" +

      /* presets */
      '<div class="glass-card rounded-2xl p-4 space-y-2">' +
        '<div class="font-display font-bold text-white text-sm">Sites</div>' +
        '<div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">' +
          PRESETS.map(presetBtn).join("") +
        "</div>" +
      "</div>" +

      /* history */
      '<div class="grid grid-cols-1 lg:grid-cols-2 gap-4">' +
        '<div class="glass-card rounded-2xl p-4 space-y-2">' +
          '<div class="flex items-center justify-between">' +
            '<div class="font-display font-bold text-white text-sm">Historique</div>' +
            '<button id="byHistClear" class="btn-glass px-2.5 py-1 rounded-lg text-[10px] text-steel">vider</button>' +
          "</div>" +
          '<div id="byHist" class="max-h-56 overflow-auto space-y-0.5"></div>' +
        "</div>" +
        '<div class="glass-card rounded-2xl p-4 space-y-2">' +
          '<div class="font-display font-bold text-white text-sm">Pourquoi ca tient</div>' +
          '<div class="font-mono text-[11px] text-steel leading-relaxed space-y-1">' +
            "<div><b class=\"text-white\">relais</b> : le filtre de l'ecole ne voit que l'origine du relais, jamais le site demande.</div>" +
            "<div><b class=\"text-white\">sandbox</b> : sans allow-top-navigation, la page chargee ne peut pas rediriger cet onglet, et ses popups restent enfermees.</div>" +
            "<div><b class=\"text-white\">camouflage</b> : titre et icone passent en Google Docs, la barre d'onglets ne raconte plus rien.</div>" +
            "<div><b class=\"text-white\">panique</b> : Echap deux fois et l'ecran devient un document de cours.</div>" +
          "</div>" +
        "</div>" +
      "</div>";

    main.appendChild(sec);

    /* nav : desktop + dock mobile */
    document.querySelectorAll("nav").forEach(function (nav) {
      if (nav.querySelector('[data-hub="bypass"]')) return;
      if (!nav.querySelector(".hub-tab")) return;
      var isDock = nav.classList.contains("mobile-safe-dock") || /fixed bottom/.test(nav.className);
      var b = document.createElement("button");
      b.dataset.hub = "bypass";
      b.innerHTML =
        '<svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">' +
        '<path d="M12 3 4 6v6c0 5 4 7.5 8 9 4-1.5 8-4 8-9V6z"/><path d="m15 9-6 6"/><path d="M9 9h6v6"/></svg>' +
        "<span>Bypass</span>";
      b.className = isDock
        ? "hub-tab text-steel py-1.5 rounded-xl flex flex-col items-center justify-center gap-0.5 text-[10px] font-mono"
        : "hub-tab text-steel hover:text-white px-3 py-1.5 rounded-lg text-xs font-medium transition-all flex items-center gap-1.5 whitespace-nowrap";
      b.addEventListener("click", function () { switchHub("bypass"); });
      var last = nav.querySelectorAll(".hub-tab");
      var ref = last[last.length - 1];
      if (ref && ref.parentElement) ref.insertAdjacentElement("afterend", b);
      else nav.appendChild(b);
    });

    /* etat */
    function paintToggles() {
      $("byRelay").classList.toggle("nav-pill-active", state.relay);
      $("bySandbox").classList.toggle("nav-pill-active", state.sandbox);
      paintMaskBtn();
    }

    function applySandbox() {
      var f = $("byFrame");
      if (state.sandbox) f.setAttribute("sandbox", SANDBOX_ON);
      else f.removeAttribute("sandbox");
    }

    function go(raw) {
      var u = toUrl(raw);
      if (!u) { toast("adresse vide.", "error"); return; }
      state.url = u;
      $("byUrl").value = u;
      applySandbox();
      var f = $("byFrame");
      f.src = resolve(u);
      $("byEmpty").classList.add("hidden");
      pushHistory(u);
    }

    function probe() {
      var base = relayBase();
      if (!base) { $("byStatus").textContent = "relais : non configure"; return; }
      var t0 = Date.now();
      fetch(base + "/health", { cache: "no-store" })
        .then(function (r) { return r.json(); })
        .then(function (j) {
          var ms = Date.now() - t0;
          $("byStatus").innerHTML = "relais <b class=\"text-emerald-300\">ok</b> &middot; " + ms + " ms" +
            (j && j.bus ? " &middot; bus" : "") + (j && j.ad ? " &middot; ad" : "");
          $("byStatus").classList.remove("text-rose-300");
        })
        .catch(function () {
          $("byStatus").textContent = "relais injoignable";
          $("byStatus").classList.add("text-rose-300");
        });
    }

    /* interactions */
    $("byGo").addEventListener("click", function () { go($("byUrl").value); });
    $("byUrl").addEventListener("keydown", function (e) {
      if (e.key === "Enter") { e.preventDefault(); go(this.value); }
    });
    $("byTab").addEventListener("click", function () {
      var raw = $("byUrl").value || state.url;
      var u = toUrl(raw);
      if (!u) { toast("adresse vide.", "error"); return; }
      window.open(resolve(u), "_blank", "noopener");
    });
    $("byRelay").addEventListener("click", function () {
      state.relay = !state.relay;
      paintToggles();
      if (state.url) go(state.url);
    });
    $("bySandbox").addEventListener("click", function () {
      state.sandbox = !state.sandbox;
      paintToggles();
      applySandbox();
      if (state.url) {
        var f = $("byFrame");
        f.src = "about:blank";
        setTimeout(function () { f.src = resolve(state.url); }, 60);
      }
    });
    $("byCloak").addEventListener("click", function () { setMask(!state.cloaked); });
    $("byPanicBtn").addEventListener("click", function () { panic(true); });
    $("byHistClear").addEventListener("click", function () {
      state.history = [];
      saveHistory();
      paintHistory();
    });

    sec.addEventListener("click", function (e) {
      var p = e.target.closest("[data-preset]");
      if (p) { go(p.dataset.preset); return; }
      var h = e.target.closest("[data-hist]");
      if (h) { go(state.history[Number(h.dataset.hist)]); }
    });

    document.addEventListener("keydown", function (e) {
      if (e.key !== "Escape") return;
      if (state.panic) { panic(false); return; }
      var now = Date.now();
      if (now - (window.__kpEscTs || 0) < 600) panic(true);
      window.__kpEscTs = now;
    });

    loadHistory();
    paintHistory();
    paintToggles();
    applySandbox();
    probe();
    setTimeout(probe, 15000);
  }

  /* raccourci clavier 9 */
  document.addEventListener("keydown", function (e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    var tag = (e.target && e.target.tagName) || "";
    if (/INPUT|TEXTAREA|SELECT/.test(tag)) return;
    if (e.key === "9" && typeof switchHub === "function") switchHub("bypass");
  });

  function boot() {
    try { buildHub(); } catch (err) { console.error("[bypass]", err); }
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
  setTimeout(boot, 1200);
})();
