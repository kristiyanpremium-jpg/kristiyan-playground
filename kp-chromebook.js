/* KRISTIYAN - ChromeOS / Chrome (module autonome)
   Hub #hub-chromebook : audit de politique, deprovisionnement Chrome (PC),
   verite sur un Chromebook scolaire, contournements navigateur, fiche.
   100% client : le JSON de chrome://policy ne quitte jamais la page. */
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

  /* ------------------------------------------------------------- scripts --- */

  var PS_LINES = [
    "# unenroll-chrome.ps1 - retire la gestion d'entreprise de Chrome sur Windows",
    "# A lancer dans PowerShell (admin conseille). Sauvegarde avant suppression.",
    "$ErrorActionPreference = 'SilentlyContinue'",
    "",
    "$stamp = Get-Date -Format 'yyyyMMdd-HHmm'",
    "$out = Join-Path ([Environment]::GetFolderPath('Desktop')) \"chrome-policy-$stamp.reg\"",
    "reg export 'HKLM\\SOFTWARE\\Policies\\Google\\Chrome' $out /y | Out-Null",
    "reg export 'HKCU\\SOFTWARE\\Policies\\Google\\Chrome' $out.user /y | Out-Null",
    "",
    "Write-Host '--- politiques avant ---'",
    "Get-ChildItem 'HKLM:\\SOFTWARE\\Policies\\Google' -Recurse | Select-Object -ExpandProperty Name",
    "",
    "# 1. Chrome ferme, sinon il reecrit son cache en partant",
    "Get-Process chrome -ErrorAction SilentlyContinue | Stop-Process -Force",
    "Start-Sleep -Seconds 2",
    "",
    "# 2. politiques machine + utilisateur",
    "Remove-Item 'HKLM:\\SOFTWARE\\Policies\\Google\\Chrome' -Recurse -Force",
    "Remove-Item 'HKCU:\\SOFTWARE\\Policies\\Google\\Chrome' -Recurse -Force",
    "",
    "# 3. jetons d'enrolement (sinon Chrome se re-enrole au demarrage)",
    "Remove-Item 'HKLM:\\SOFTWARE\\Google\\Chrome\\Enrollment' -Recurse -Force",
    "Remove-Item 'HKLM:\\SOFTWARE\\Google\\Chrome\\DMToken' -Recurse -Force",
    "Remove-Item 'HKLM:\\SOFTWARE\\Google\\Chrome\\CloudManagement' -Recurse -Force",
    "Remove-Item 'HKLM:\\SOFTWARE\\Google\\Update\\ClientState\\{8A69D345-D564-463c-AFF1-A69D9E530F96}\\Enrollment' -Recurse -Force",
    "",
    "# 4. caches de politique cloud dans le profil",
    "$paths = @(",
    "  \"$env:ProgramData\\Google\\Chrome\\Policy\",",
    "  \"$env:LOCALAPPDATA\\Google\\Chrome\\User Data\\Policy\",",
    "  \"$env:LOCALAPPDATA\\Google\\Chrome\\User Data\\Device Policy\",",
    "  \"$env:LOCALAPPDATA\\Google\\Chrome\\User Data\\Snapshots\"",
    ")",
    "foreach ($p in $paths) { if (Test-Path $p) { Remove-Item $p -Recurse -Force } }",
    "",
    "# 5. si la machine est dans un domaine, un GPO peut tout remettre",
    "Write-Host '--- GPO liees a Chrome ---'",
    "gpresult /r /scope:computer | Select-String -Pattern 'Chrome|Google' -Context 0,1",
    "",
    "Write-Host '--- politiques apres ---'",
    "$left = Get-ChildItem 'HKLM:\\SOFTWARE\\Policies\\Google' -Recurse | Select-Object -ExpandProperty Name",
    "if ($left) { $left } else { Write-Host 'aucune politique Google restante' }",
    "",
    "Write-Host 'Ouvre chrome://policy et clique Recharger les politiques.'",
    "Write-Host 'Bandeau \"Geré par\" encore la ? -> gpupdate /force, puis relance ce script.'"
  ];

  var SH_LINES = [
    "#!/usr/bin/env bash",
    "# unenroll-chrome.sh - retire la gestion d'entreprise de Chrome (macOS / Linux)",
    "set -u",
    "",
    "case \"$(uname -s)\" in",
    "  Darwin)",
    "    echo '--- profils de configuration contenant chrome ---'",
    "    sudo profiles list 2>/dev/null | grep -i -B2 -A4 chrome || true",
    "    # supprime le profil qui pousse com.google.Chrome (remplace l'identifiant)",
    "    # sudo profiles remove -identifier <identifiant>",
    "",
    "    sudo defaults delete /Library/Managed Preferences/com.google.Chrome 2>/dev/null || true",
    "    sudo rm -f '/Library/Managed Preferences/com.google.Chrome.plist'",
    "    sudo rm -rf '/Library/Application Support/Google/Chrome/policy'",
    "    sudo rm -rf '/Library/Application Support/Google/Chrome/Policy'",
    "    rm -rf \"$HOME/Library/Application Support/Google/Chrome/Policy\"",
    "    rm -f  \"$HOME/Library/Preferences/com.google.Chrome.plist\"",
    "    ;;",
    "  Linux)",
    "    sudo rm -f /etc/opt/chrome/policies/managed/*.json",
    "    sudo rm -f /etc/opt/chrome/policies/recommended/*.json",
    "    sudo rm -f /etc/chromium/policies/managed/*.json",
    "    sudo rm -f /etc/chromium-browser/policies/managed/*.json",
    "    rm -rf \"$HOME/.config/google-chrome/Policy\"",
    "    rm -rf \"$HOME/.config/chromium/Policy\"",
    "    ;;",
    "esac",
    "",
    "echo '--- reste-t-il quelque chose ? ---'",
    "ls -la /etc/opt/chrome/policies/managed 2>/dev/null || true",
    "ls -la \"$HOME/.config/google-chrome/Policy\" 2>/dev/null || true",
    "echo 'Ouvre chrome://policy, clique Recharger les politiques.'"
  ];

  /* --------------------------------------------------------------- audit --- */

  var KNOWN = {
    URLBlocklist: {
      fr: "liste noire d'URL : le filtre de l'ecole",
      win: "bloquee au niveau navigateur, pas au niveau reseau. Passe par le relais UV du site (le filtre voit une seule origine), ou par un profil jetable sur un PC perso."
    },
    URLAllowlist: {
      fr: "liste blanche : si non vide, tout le reste est ferme",
      win: "meme chemin que URLBlocklist. Une liste blanche complete se contourne par le relais, pas par un flag."
    },
    ExtensionInstallForcelist: {
      fr: "extensions installees de force (GoGuardian, Securly, Lightspeed...)",
      win: "desactivables seulement si ExtensionSettings l'autorise. Sinon : coupe leur reseau (relais) plutot que l'extension."
    },
    ExtensionSettings: {
      fr: "regles par extension : blocage de la desinstallation",
      win: "verifie *: {installation_mode: force_installed} - c'est ce qui rend le bouton Retirer gris."
    },
    ProxySettings: {
      fr: "proxy impose au navigateur",
      win: "un proxy impose gagne sur le proxy systeme. Le relais du site est un Bare server, pas un CONNECT : passe par /a/ (UV), pas par le champ proxy de Chrome."
    },
    ProxyMode: {
      fr: "mode proxy (souvent pac_script ou fixed_servers)",
      win: "idem : relais UV, ou profil jetable hors politique."
    },
    DeveloperToolsAvailability: {
      fr: "DevTools bloque (1 = desactive, 2 = extensions seulement)",
      win: "si 1, F12 ne s'ouvre pas : utilise le relais et le Lab du site, pas la console."
    },
    IncognitoModeAvailability: {
      fr: "navigation privee bloquee",
      win: "contourne par un second profil Chrome sur PC (--user-data-dir), pas sur ChromeOS."
    },
    BrowserSignin: {
      fr: "connexion au compte imposee ou interdite",
      win: "sur un Chromebook, le compte est le device : rien a faire cote navigateur."
    },
    SyncDisabled: {
      fr: "synchronisation coupee",
      win: "profil local seulement, aucune importance pour l'acces au web."
    },
    ForceSafeSearch: {
      fr: "SafeSearch force sur Google",
      win: "change de moteur (DuckDuckGo, Brave) ou passe par le relais."
    },
    SafeSitesFilterBehavior: {
      fr: "filtre de contenu Google sur les resultats",
      win: "moteur alternatif, ou recherche via le relais."
    },
    DownloadRestrictions: {
      fr: "telechargements limites (1 = bloques, 2 = dangereux seulement)",
      win: "colle le fichier depuis le relais, ou copie le source dans un editeur en ligne."
    },
    DnsOverHttpsMode: {
      fr: "DoH impose (off/automatic/secure)",
      win: "si 'off', la resolution reste en clair : le DNS de l'ecole voit tout. Le relais contourne."
    },
    HomepageLocation: {
      fr: "page d'accueil imposee",
      win: "cosmetique, aucune incidence."
    },
    NewTabPageLocation: {
      fr: "nouvel onglet impose",
      win: "cosmetique."
    },
    ManagedBookmarks: {
      fr: "favoris pousses par l'etablissement",
      win: "cosmetique."
    },
    BlockThirdPartyCookies: {
      fr: "cookies tiers bloques",
      win: "peut casser des logins federes, aucun rapport avec le filtrage."
    },
    AllowDeletingBrowserHistory: {
      fr: "historique non effacable",
      win: "navigation privee ou profil jetable sur PC."
    },
    CloudManagementEnrollmentToken: {
      fr: "jeton qui re-enrole le navigateur au demarrage",
      win: "supprime la cle registre / le plist, sinon Chrome revient gere apres chaque redemarrage."
    },
    MachineLevelUserCloudPolicyEnrollmentToken: {
      fr: "enrolement machine : la politique revient meme sur un autre profil",
      win: "meme chose, et c'est ce qui explique un bandeau qui reapparait apres nettoyage du profil."
    },
    TaskManagerEndProcessEnabled: {
      fr: "gestionnaire de taches navigateur verrouille",
      win: "Shift+Esc peut etre bloque : ferme l'onglet, pas le processus."
    }
  };

  function parsePolicy(text) {
    var data = JSON.parse(text);
    var list = [];
    if (Array.isArray(data.policyValues)) list = data.policyValues;
    else if (Array.isArray(data.policy)) list = data.policy;
    else if (data.policies && typeof data.policies === "object") {
      Object.keys(data.policies).forEach(function (k) {
        var v = data.policies[k];
        if (v && typeof v === "object" && !Array.isArray(v) && (v.value !== undefined || v.level)) {
          list.push({ name: k, value: v.value, level: v.level, source: v.source, scope: v.scope });
        } else {
          list.push({ name: k, value: v, level: "mandatory", source: "inconnue", scope: "" });
        }
      });
    }
    return list;
  }

  function summarize(list) {
    var chips = [];
    function find(n) {
      return list.find(function (p) { return String(p.name).toLowerCase() === n.toLowerCase(); });
    }
    function size(v) {
      if (Array.isArray(v)) return v.length;
      if (v && typeof v === "object") return Object.keys(v).length;
      return v == null ? 0 : 1;
    }
    var bl = find("URLBlocklist");
    if (bl) chips.push({ t: "liste noire : " + size(bl.value) + " entree(s)", cls: "text-rose-300" });
    var wl = find("URLAllowlist");
    if (wl && size(wl.value)) chips.push({ t: "liste blanche : " + size(wl.value) + " entree(s)", cls: "text-amber-300" });
    var ext = find("ExtensionInstallForcelist");
    if (ext) chips.push({ t: "extensions forcees : " + size(ext.value), cls: "text-amber-300" });
    var px = find("ProxySettings") || find("ProxyMode");
    if (px) chips.push({ t: "proxy impose", cls: "text-amber-300" });
    var dt = find("DeveloperToolsAvailability");
    if (dt) chips.push({ t: "DevTools : " + JSON.stringify(dt.value), cls: "text-rose-300" });
    var inc = find("IncognitoModeAvailability");
    if (inc && String(inc.value) !== "0") chips.push({ t: "prive bloque", cls: "text-rose-300" });
    if (!chips.length) chips.push({ t: "aucune politique de filtrage evidente", cls: "text-emerald-300" });
    return chips;
  }

  var SRC_HELP = [
    ["Platform", "politique poussee par la machine (GPO Windows, profil macOS, JSON Linux)"],
    ["Cloud", "enrolement navigateur aupres d'un admin console : un jeton, pas un fichier local"],
    ["Enterprise", "regle d'entreprise lue par Chrome depuis le systeme"],
    ["Merged", "fusion de plusieurs sources : la valeur la plus restrictive gagne"],
    ["Recommended", "suggestion, desactivable par l'utilisateur"]
  ];

  /* ---------------------------------------------------------------- build --- */

  function tab(id, label) {
    return '<button data-ctab="' + id + '" class="ctab btn-glass px-3.5 py-2 rounded-xl text-xs text-white">' + label + "</button>";
  }

  function panel(id, inner) {
    return '<div data-cpanel="' + id + '" class="hidden space-y-4">' + inner + "</div>";
  }

  function codeBox(id, lines, label) {
    return '<div class="space-y-1.5">' +
      '<div class="flex items-center justify-between gap-2">' +
        '<div class="font-mono text-[10px] text-sapphire-ice">' + esc(label) + "</div>" +
        '<button data-script="' + id + '" class="px-2.5 py-1 rounded-lg btn-glass text-[10px] text-white">copier</button>' +
      "</div>" +
      '<pre id="' + id + '" class="max-h-72 overflow-auto rounded-xl bg-obsidian/80 border border-white/10 p-3 font-mono text-[10px] text-slate-300 whitespace-pre">' +
        esc(lines.join("\n")) +
      "</pre></div>";
  }

  function buildHub() {
    if ($("hub-chromebook")) return;
    var main = document.querySelector("main") || document.body;
    var sec = document.createElement("section");
    sec.id = "hub-chromebook";
    sec.className = "hub-view hidden flex-1 max-w-[1360px] w-full mx-auto px-4 sm:px-8 py-8 space-y-6";

    sec.innerHTML =
      '<div class="flex flex-wrap items-end justify-between gap-4">' +
        '<div><div class="font-mono text-[11px] text-sapphire-ice tracking-[0.2em] uppercase">ChromeOS &middot; Chrome</div>' +
        '<h1 class="font-display font-extrabold text-3xl sm:text-4xl text-white mt-1">Politique</h1></div>' +
        '<div class="font-mono text-xs text-steel glass-card px-3.5 py-2 rounded-xl">audit local &middot; zero envoi</div>' +
      "</div>" +

      '<div class="glass-card rounded-2xl p-4 font-mono text-[11px] text-steel leading-relaxed">' +
        "Deux situations differentes, et un seul mot pour les deux : <b class=\"text-white\">gere</b>.<br/>" +
        "Sur un <b class=\"text-white\">PC</b>, Chrome est gere par un fichier ou une cle registre : tu peux l'enlever, et c'est l'onglet <b class=\"text-white\">PC</b>.<br/>" +
        "Sur un <b class=\"text-white\">Chromebook scolaire</b>, la politique vient du firmware et du serveur de l'etablissement : elle revient a chaque connexion. Le navigateur ne s'en detache pas seul - on contourne, on ne desenrole pas." +
      "</div>" +

      '<div class="flex flex-wrap gap-2" id="crosTabs">' +
        tab("policy", "Politique") + tab("pc", "PC / Chrome") + tab("cros", "Chromebook") +
        tab("bypass", "Contournement") + tab("sheet", "Fiche") +
      "</div>" +

      /* ------------------------------------------------------------ policy -- */
      panel("policy",
        '<div class="grid grid-cols-1 lg:grid-cols-2 gap-4">' +
          '<div class="glass-card rounded-2xl p-5 space-y-3">' +
            '<div class="font-display font-bold text-white">1. Exporter la politique</div>' +
            '<ol class="font-mono text-[11px] text-steel space-y-1 list-decimal list-inside">' +
              "<li>ouvre <b class=\"text-white\">chrome://policy</b></li>" +
              "<li>clique <b class=\"text-white\">Exporter au format JSON</b></li>" +
              "<li>ouvre le fichier, Ctrl+A, Ctrl+C</li>" +
              "<li>colle dans la case ci-contre</li>" +
            "</ol>" +
            '<div class="font-mono text-[10px] text-amber-300">Colle le JSON brut, pas une capture. Rien ne sort de cette page.</div>' +
          "</div>" +
          '<div class="glass-card rounded-2xl p-5 space-y-3">' +
            '<div class="font-display font-bold text-white">2. Coller le JSON</div>' +
            '<textarea id="crosJson" rows="6" placeholder="{ &quot;policyValues&quot;: [ ... ] }" class="w-full px-3 py-2 rounded-xl bg-obsidian/80 border border-white/10 text-[11px] text-white font-mono"></textarea>' +
            '<div class="flex gap-2">' +
              '<button id="crosAudit" class="flex-1 btn-primary py-2 rounded-xl text-xs text-white font-semibold">Analyser</button>' +
              '<button id="crosDemo" class="px-3 py-2 rounded-xl btn-glass text-xs text-sapphire-ice">exemple</button>' +
            "</div>" +
          "</div>" +
        "</div>" +
        '<div id="crosChips" class="flex flex-wrap gap-2"></div>' +
        '<div id="crosOut" class="glass-card rounded-2xl p-4 space-y-2 font-mono text-[11px] text-steel">en attente d\'un export.</div>' +
        '<div class="glass-card rounded-2xl p-4 space-y-2">' +
          '<div class="font-display font-bold text-white text-sm">Sources affichees par chrome://policy</div>' +
          '<div id="crosSources" class="space-y-1 font-mono text-[11px]"></div>' +
        "</div>"
      ) +

      /* ---------------------------------------------------------------- pc -- */
      panel("pc",
        '<div class="glass-card rounded-2xl p-4 font-mono text-[11px] text-steel">' +
          "Ordre qui marche : <b class=\"text-white\">fermer Chrome</b> -> <b class=\"text-white\">sauvegarder</b> -> supprimer politiques + jetons -> vider le cache de politique -> <b class=\"text-white\">chrome://policy</b> -> Recharger." +
        "</div>" +
        '<div class="grid grid-cols-1 xl:grid-cols-3 gap-4">' +
          '<div class="glass-card rounded-2xl p-5 space-y-3"><div class="font-display font-bold text-white">Windows</div>' +
            '<div class="font-mono text-[10px] text-steel">HKLM/HKCU\\SOFTWARE\\Policies\\Google\\Chrome, jetons d\'enrolement, cache du profil.</div>' +
            codeBox("pcWin", PS_LINES, "PowerShell") +
            '<a href="tools/unenroll-chrome.ps1" download class="block text-center btn-glass py-1.5 rounded-lg text-[11px] text-sapphire-ice">fichier .ps1</a>' +
          "</div>" +
          '<div class="glass-card rounded-2xl p-5 space-y-3"><div class="font-display font-bold text-white">macOS / Linux</div>' +
            '<div class="font-mono text-[10px] text-steel">Profils de configuration, plists managed, JSON de politique.</div>' +
            codeBox("pcSh", SH_LINES, "bash") +
            '<a href="tools/unenroll-chrome.sh" download class="block text-center btn-glass py-1.5 rounded-lg text-[11px] text-sapphire-ice">fichier .sh</a>' +
          "</div>" +
          '<div class="glass-card rounded-2xl p-5 space-y-3"><div class="font-display font-bold text-white">Verifier</div>' +
            '<div id="pcChecks" class="space-y-1.5 font-mono text-[11px] text-slate-300"></div>' +
            '<div class="font-mono text-[10px] text-amber-300">S\'il reste un bandeau apres nettoyage : la machine est dans un domaine et un GPO le remet. <b class="text-white">gpresult /h rapport.html</b> dit lequel.</div>' +
          "</div>" +
        "</div>"
      ) +

      /* -------------------------------------------------------------- cros -- */
      panel("cros",
        '<div class="glass-card rounded-2xl p-5 space-y-3">' +
          '<div class="font-display font-bold text-white">Ce qu\'un Chromebook scolaire fait vraiment</div>' +
          '<div id="crosTruth" class="space-y-2"></div>' +
        "</div>" +
        '<div class="grid grid-cols-1 lg:grid-cols-2 gap-4">' +
          '<div class="glass-card rounded-2xl p-5 space-y-3">' +
            '<div class="font-display font-bold text-white text-sm">Depuis le navigateur, sans rien casser</div>' +
            '<div id="crosCanDo" class="space-y-1.5 font-mono text-[11px] text-slate-300"></div>' +
          "</div>" +
          '<div class="glass-card rounded-2xl p-5 space-y-3">' +
            '<div class="font-display font-bold text-white text-sm">Ce qui exige le device</div>' +
            '<div id="crosCantDo" class="space-y-1.5 font-mono text-[11px] text-slate-300"></div>' +
          "</div>" +
        "</div>" +
        '<div class="glass-card rounded-2xl p-4 font-mono text-[11px] text-amber-300">' +
          "Pourquoi un powerwash ne desenrole pas : la politique de device vit dans le firmware signe et le serveur de gestion, pas dans le profil utilisateur. Le re-enrolement force est actif par defaut chez les revendeurs EDU." +
        "</div>"
      ) +

      /* ------------------------------------------------------------ bypass -- */
      panel("bypass",
        '<div class="grid grid-cols-1 lg:grid-cols-2 gap-4">' +
          '<div class="glass-card rounded-2xl p-5 space-y-3">' +
            '<div class="font-display font-bold text-white">Relais du site</div>' +
            '<div class="font-mono text-[11px] text-steel">Le filtre voit une seule origine, le contenu sort par le relais. C\'est le contournement qui ne demande aucun droit.</div>' +
            '<input id="crosUrl" placeholder="https://exemple.com" class="w-full px-3 py-2 rounded-xl bg-obsidian/80 border border-white/10 text-xs text-white font-mono" />' +
            '<div class="flex gap-2">' +
              '<button id="crosOpen" class="flex-1 btn-primary py-2 rounded-xl text-xs text-white font-semibold">Ouvrir via le relais</button>' +
              '<button id="crosHub" class="px-3 py-2 rounded-xl btn-glass text-xs text-sapphire-ice">hub Proxy</button>' +
            "</div>" +
            '<div id="crosRelay" class="font-mono text-[10px] text-steel break-all">relais : -</div>' +
          "</div>" +
          '<div class="glass-card rounded-2xl p-5 space-y-3">' +
            '<div class="font-display font-bold text-white">Profil jetable (PC perso)</div>' +
            '<div class="font-mono text-[11px] text-steel">Un profil neuf ne lit pas la politique machine si le jeton d\'enrolement est deja retire. Utile pour comparer.</div>' +
            codeBox("crosProfile", [
              "chrome --user-data-dir=\"%TEMP%\\kp-profil\" --no-first-run --disable-sync",
              "",
              "macOS / Linux",
              "google-chrome --user-data-dir=/tmp/kp-profil --no-first-run --disable-sync"
            ], "commande") +
          "</div>" +
        "</div>" +
        '<div class="grid grid-cols-1 lg:grid-cols-2 gap-4">' +
          '<div class="glass-card rounded-2xl p-5 space-y-3">' +
            '<div class="font-display font-bold text-white">DNS over HTTPS</div>' +
            '<div class="font-mono text-[11px] text-steel">Si le DNS de l\'ecole bloque, DoH chiffre la resolution. Verifie d\'abord que <b class="text-white">DnsOverHttpsMode</b> n\'est pas force a off dans la politique.</div>' +
            codeBox("crosDoh", [
              "chrome://settings/security",
              "-> Utiliser DNS securise -> Avec un fournisseur personnalise",
              "",
              "https://dns.google/dns-query",
              "https://cloudflare-dns.com/dns-query",
              "https://dns.quad9.net/dns-query"
            ], "chemin") +
          "</div>" +
          '<div class="glass-card rounded-2xl p-5 space-y-3">' +
            '<div class="font-display font-bold text-white">Extensions de filtrage</div>' +
            '<div id="crosExt" class="space-y-1.5 font-mono text-[11px] text-slate-300"></div>' +
          "</div>" +
        "</div>"
      ) +

      /* -------------------------------------------------------------- sheet -- */
      panel("sheet",
        '<div class="glass-card rounded-2xl p-5 space-y-3">' +
          '<div class="font-display font-bold text-white">Fiche a copier</div>' +
          '<pre id="crosSheet" class="max-h-[520px] overflow-auto rounded-xl bg-obsidian/80 border border-white/10 p-4 font-mono text-[10px] text-slate-300 whitespace-pre"></pre>' +
          '<button data-script="crosSheet" class="w-full btn-glass py-2 rounded-xl text-xs text-white">Copier la fiche</button>' +
        "</div>"
      );

    main.appendChild(sec);

    /* nav */
    document.querySelectorAll("nav").forEach(function (nav) {
      if (nav.querySelector('[data-hub="chromebook"]')) return;
      if (!nav.querySelector(".hub-tab")) return;
      var isDock = nav.classList.contains("mobile-safe-dock") || /fixed bottom/.test(nav.className);
      var b = document.createElement("button");
      b.dataset.hub = "chromebook";
      b.textContent = "ChromeOS";
      b.className = isDock
        ? "hub-tab text-steel py-1.5 rounded-xl flex flex-col items-center justify-center gap-0.5 text-[10px] font-mono"
        : "hub-tab text-steel hover:text-white px-3 py-1.5 rounded-lg text-xs font-mono";
      b.addEventListener("click", function () { switchHub("chromebook"); });
      nav.appendChild(b);
    });

    /* sources */
    $("crosSources").innerHTML = SRC_HELP.map(function (r) {
      return '<div><span class="text-sapphire-ice">' + esc(r[0]) + "</span> - " + esc(r[1]) + "</div>";
    }).join("");

    /* checks PC */
    $("pcChecks").innerHTML = [
      "<b class=\"text-white\">chrome://policy</b> - source Platform vide = propre",
      "<b class=\"text-white\">chrome://management</b> - doit dire non gere",
      "<b class=\"text-white\">reg query HKLM\\SOFTWARE\\Policies\\Google\\Chrome</b>",
      "<b class=\"text-white\">reg query HKLM\\SOFTWARE\\Google\\Chrome\\Enrollment</b>",
      "<b class=\"text-white\">defaults read com.google.Chrome</b> (macOS)",
      "<b class=\"text-white\">ls /etc/opt/chrome/policies/managed</b> (Linux)"
    ].map(function (l) { return '<div class="whitespace-pre-wrap">' + l + "</div>"; }).join("");

    /* verite Chromebook */
    $("crosTruth").innerHTML = [
      ["Politique de device", "livree par le serveur de l'etablissement, signee, stockee hors profil. Elle revient a chaque connexion et a chaque retour reseau.", "text-rose-300"],
      ["Compte scolaire", "le compte est un compte gere : la politique utilisateur suit le compte, pas la machine. Changer de profil ne l'enleve pas.", "text-rose-300"],
      ["Extension de filtrage", "force-installee par ExtensionInstallForcelist : le bouton Retirer est grise tant que la politique est la.", "text-amber-300"],
      ["Filtre reseau", "le Wi-Fi de l'ecole peut aussi filtrer en amont (DNS, proxy, pare-feu). Le navigateur n'y change rien.", "text-amber-300"],
      ["Mode invite", "evite la politique utilisateur, pas celle du device. Utile pour un onglet propre, pas pour desenroller.", "text-sapphire-ice"],
      ["Ce que tu peux gagner", "un acces web complet via le relais, sans toucher a la politique. C'est le contournement qui tient.", "text-emerald-300"]
    ].map(function (r) {
      return '<div class="flex flex-wrap gap-2 text-[11px] font-mono"><span class="' + r[2] + ' w-40 shrink-0">' + esc(r[0]) + "</span><span class=\"text-slate-300 flex-1 min-w-[220px]\">" + esc(r[1]) + "</span></div>";
    }).join("");

    $("crosCanDo").innerHTML = [
      "relais UV du site        → tout le web, filtre contourne",
      "DoH custom               → si DnsOverHttpsMode le permet",
      "mode invite              → session propre, device toujours gere",
      "chrome://policy          → voir exactement ce qui bloque",
      "chrome://network         → reseaux connus, export",
      "chrome://sys-internals   → radio, canal, signal",
      "network_diag (crosh)     → diagnostic Wi-Fi",
      "Ctrl+Alt+T               → crosh"
    ].map(function (l) { return '<div class="whitespace-pre-wrap">' + esc(l) + "</div>"; }).join("");

    $("crosCantDo").innerHTML = [
      "desenroller le navigateur seul → la politique est liee au device",
      "retirer l'extension forcee     → grise tant que la politique est la",
      "powerwash pour repartir propre → re-enrolement force actif",
      "mode dev sur device gere       → ne coupe pas le re-enrolement",
      "monitor mode / trames 802.11   → ChromeOS ne les expose pas",
      "changer la MAC globalement     → randomisation par reseau seulement",
      "",
      "Ces lignes-la demandent le firmware : c'est le device, pas le navigateur."
    ].map(function (l) { return '<div class="whitespace-pre-wrap">' + esc(l) + "</div>"; }).join("");

    $("crosExt").innerHTML = [
      "GoGuardian        → extension + filtrage reseau cote admin",
      "Securly           → idem, souvent avec un certificat racine installe",
      "Lightspeed        → idem, agent + extension",
      "",
      "Verifier : chrome://policy -> ExtensionInstallForcelist",
      "Si l'id y est : pas de retrait possible cote UI.",
      "Si l'id n'y est pas : chrome://extensions -> Retirer.",
      "",
      "Ordre qui marche : couper leur reseau (relais) avant",
      "d'essayer de les desinstaller - l'extension ne filtre",
      "plus si elle ne joint plus son serveur."
    ].map(function (l) { return '<div class="whitespace-pre-wrap">' + esc(l) + "</div>"; }).join("");

    /* fiche */
    $("crosSheet").textContent = [
      "CHROMEOS / CHROME - FICHE",
      "",
      "[ A] PC gere - desenroller le navigateur",
      "  1. chrome://policy -> Exporter JSON -> garder une copie",
      "  2. fermer Chrome completement",
      "  3. Windows : PowerShell en admin",
      "       HKLM\\SOFTWARE\\Policies\\Google\\Chrome   (supprimer)",
      "       HKCU\\SOFTWARE\\Policies\\Google\\Chrome   (supprimer)",
      "       HKLM\\SOFTWARE\\Google\\Chrome\\Enrollment (supprimer)",
      "       %LOCALAPPDATA%\\Google\\Chrome\\User Data\\Policy (supprimer)",
      "     macOS : sudo defaults delete /Library/Managed Preferences/com.google.Chrome",
      "     Linux : rm /etc/opt/chrome/policies/managed/*.json",
      "  4. rouvrir Chrome -> chrome://policy -> Recharger",
      "  5. chrome://management doit dire non gere",
      "",
      "[ B] Chromebook scolaire - ce qui est vrai",
      "  - politique de device : revient a chaque connexion",
      "  - powerwash : ne desenrolle pas (re-enrolement force)",
      "  - extension forcee : non retirable tant que la politique est la",
      "  - navigateur seul : pas de desenrolement possible",
      "  - ce qui marche : relais UV, DoH, invite, audit chrome://policy",
      "",
      "[ C] Verification",
      "  chrome://policy        sources + valeurs",
      "  chrome://management    etat de gestion",
      "  chrome://network       reseaux connus",
      "  chrome://sys-internals radio",
      "  crosh: network_diag --wifi",
      "",
      "[ D] Refs",
      "  chromeenterprise.google/policies/  (liste officielle)",
      "  chrome://policy  (la verite locale, toujours)"
    ].join("\n");

    /* interactions */
    function activate(id) {
      sec.querySelectorAll("[data-ctab]").forEach(function (b) {
        b.classList.toggle("nav-pill-active", b.dataset.ctab === id);
      });
      sec.querySelectorAll("[data-cpanel]").forEach(function (p) {
        p.classList.toggle("hidden", p.dataset.cpanel !== id);
      });
    }

    $("crosTabs").addEventListener("click", function (e) {
      var b = e.target.closest("[data-ctab]");
      if (b) activate(b.dataset.ctab);
    });

    sec.addEventListener("click", function (e) {
      var b = e.target.closest("[data-script]");
      if (!b) return;
      var id = b.dataset.script;
      var src = id === "pcWin" ? PS_LINES : id === "pcSh" ? SH_LINES : $("crosSheet").textContent.split("\n");
      copy(id === "crosSheet" ? $("crosSheet").textContent : src.join("\n"));
      toast("Copie.", "info");
    });

    /* audit */
    function renderAudit(list) {
      var chips = summarize(list);
      $("crosChips").innerHTML = chips.map(function (c) {
        return '<span class="glass-card px-3 py-1.5 rounded-xl font-mono text-[11px] ' + c.cls + '">' + esc(c.t) + "</span>";
      }).join("");

      if (!list.length) {
        $("crosOut").innerHTML = '<div class="text-amber-300">Aucune entree lue. Le JSON colle n\'a pas la forme attendue (policyValues / policies).</div>';
        return;
      }

      var rows = list.map(function (p) {
        var name = String(p.name || "?");
        var known = KNOWN[name];
        var val = JSON.stringify(p.value);
        if (val && val.length > 180) val = val.slice(0, 180) + "...";
        return '<div class="rounded-xl border border-white/10 p-3 space-y-1">' +
          '<div class="flex flex-wrap items-center gap-2">' +
            '<code class="text-white text-[12px] font-mono">' + esc(name) + "</code>" +
            '<span class="font-mono text-[10px] text-steel">' + esc(p.source || "?") + " / " + esc(p.scope || "-") + " / " + esc(p.level || "-") + "</span>" +
            (known ? '<span class="ml-auto font-mono text-[10px] text-sapphire-ice">repere</span>' : "") +
          "</div>" +
          '<div class="font-mono text-[10px] text-steel break-all">' + esc(val || "null") + "</div>" +
          (known ? '<div class="font-mono text-[10px] text-emerald-300">' + esc(known.fr) + "</div>" +
                   '<div class="font-mono text-[10px] text-slate-400">' + esc(known.win) + "</div>" : "") +
          "</div>";
      }).join("");

      $("crosOut").innerHTML =
        '<div class="font-mono text-[11px] text-white">' + list.length + " entree(s) - " +
          list.filter(function (p) { return KNOWN[p.name]; }).length + " reconnue(s)</div>" + rows;
    }

    $("crosAudit").addEventListener("click", function () {
      try {
        renderAudit(parsePolicy($("crosJson").value || "{}"));
      } catch (err) {
        $("crosOut").innerHTML = '<div class="text-rose-300">JSON invalide : ' + esc(err.message) + "</div>";
        $("crosChips").innerHTML = "";
      }
    });

    $("crosDemo").addEventListener("click", function () {
      $("crosJson").value = JSON.stringify({
        chromeMetadata: { channel: "stable", version: "131.0.6778.86" },
        policyValues: [
          { name: "URLBlocklist", scope: "machine", level: "mandatory", source: "platform", value: ["*"] },
          { name: "URLAllowlist", scope: "machine", level: "mandatory", source: "platform", value: ["*.school.example"] },
          { name: "ExtensionInstallForcelist", scope: "machine", level: "mandatory", source: "platform", value: ["haldlgldplgnggkjaafhelgiaglafanh"] },
          { name: "DeveloperToolsAvailability", scope: "machine", level: "mandatory", source: "platform", value: 1 },
          { name: "IncognitoModeAvailability", scope: "machine", level: "mandatory", source: "platform", value: 1 }
        ]
      }, null, 2);
      renderAudit(parsePolicy($("crosJson").value));
    });

    /* bypass */
    function relayBase() {
      try {
        if (typeof proxyOriginBase === "function") return String(proxyOriginBase()).replace(/\/+$/, "");
      } catch (e) {}
      return "";
    }

    $("crosRelay").textContent = "relais : " + (relayBase() || "non configure");
    $("crosHub").addEventListener("click", function () {
      if (typeof switchHub === "function") switchHub("browser");
    });
    $("crosOpen").addEventListener("click", function () {
      var raw = ($("crosUrl").value || "").trim();
      if (!raw) { toast("URL vide.", "error"); return; }
      if (!/^https?:\/\//i.test(raw)) raw = "https://" + raw;
      var target = raw;
      try {
        if (typeof proxyUrlFor === "function") target = proxyUrlFor(raw);
      } catch (e) {}
      if (target === raw) toast("Relais indisponible - ouverture directe.", "error");
      window.open(target, "_blank", "noopener");
    });

    activate("policy");
  }

  /* raccourci clavier 9 */
  document.addEventListener("keydown", function (e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    var tag = (e.target && e.target.tagName) || "";
    if (/INPUT|TEXTAREA|SELECT/.test(tag)) return;
    if (e.key === "9" && typeof switchHub === "function") switchHub("chromebook");
  });

  function boot() {
    try { buildHub(); } catch (err) { console.error("[chromebook]", err); }
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
  setTimeout(boot, 1200);
})();
