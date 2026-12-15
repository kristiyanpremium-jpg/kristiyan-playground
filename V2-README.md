# Kristiyan Playground — modules v2

Ajouts au site existant. `index.html` garde tout son code d'origine ; seuls quatre
`<script>` ont été ajoutés avant `</body>`, plus un service worker partagé sous `Games/`.

```
deploy/
  index.html              site (4 balises <script> ajoutées)
  kp-cinema-2026.js       catalogue 2025/2026 + lecteur multi-sources
  kp-lab.js               hub Lab (réseau, crypto, payloads) — touche 6
  kp-games-fix.js         relais des jeux bloqués + diagnostic + bouton COI
  kp-monitor.js           console de surveillance — touche 7 / bouton 🛡️
  admin.html              tableau de bord (iframe de la console)
  agent.html              agent à ouvrir sur l'appareil suivi
  _headers                COOP/COEP pour /Games/*, cache, durcissement
  Games/coi-serviceworker.js   isolation cross-origin pour les builds Unity
proxy-service/
  index.js                relais UV + bus /_kp/bus/*
```

## 1. Proxy

Le relais existant (Ultraviolet + bare-server) est inchangé côté transport. Ce qui a
été ajouté :

- **Bus de télémétrie** `/_kp/bus/*` dans le même process : `report`, `sessions`,
  `events`, `cmd`, `cmds`, `clear`. Mémoire du process, TTL 1 h, 300 événements par
  session. `BUS_KEY` en variable d'environnement pour verrouiller.
- Monté **avant** l'auth basic : les agents n'ont pas besoin des identifiants du proxy.
- `CORS` ouvert sur ce seul préfixe, `express.json({limit:'256kb'})`.

Lancement :

```bash
cd proxy-service
npm i
npm start                 # PORT=8080, BUS_KEY optionnel
```

Déploiement Railway : le service lit déjà `PORT`. Le site bascule tout seul sur
`DEFAULT_PROXY_ORIGIN` quand il est servi statiquement ; sinon règle l'origine dans
le panneau Proxy.

### Bouton COI

Les cabinets Unity/WASM multithread échouent sans `crossOriginIsolated`. Trois options,
par ordre de simplicité :

1. **Bouton ⚡ COI** dans l'onglet Arcade : enregistre `Games/coi-serviceworker.js`
   et recharge une fois. ISO sur `/Games/` seulement.
2. **`_headers`** (déjà fourni) sur Cloudflare Pages / Netlify.
3. Serveur Node du proxy : ajouter les deux en-têtes sur le chemin `/Games/`.

Les 14 jeux Unity ont reçu `<script src="../coi-serviceworker.js">` dans leur `head`.

## 2. Jeux

- **Sources bloquées** (playkovo, poki, crazygames, now.gg, y8, miniclip…) : leur
  `X-Frame-Options` interdit l'iframe. `kp-games-fix.js` intercepte
  `resolveGameLaunchUrl` et renvoie l'URL passée dans Ultraviolet. Plus d'écran noir.
- **Diagnostic** 🩺 : `HEAD` sur chaque jeu intégré, rapport par état —
  `ok`, `relais`, `externe`, `cloud`, `cassé`, `suspect`, `url-invalide`, `réseau`.
  Un scan de 45 entrées prend ~2 s sur un hébergement statique.
- **Catalogue** : 45 entrées intégrées, tous les chemins locaux vérifiés présents
  (`Games/<dossier>/index.html`). Les trois wrappers playkovo sont les seuls non
  locaux, et ils passent maintenant par le relais.

## 3. Cinéma

- 42 titres 2025–2026 (`isRecent: true`), affiches SVG générées localement — zéro
  requête image.
- Nouveau mode `embed` : `openCinemaPlayer` route les entrées `embed`/`isRecent`
  vers le lecteur multi-sources, et laisse les films MP4 au lecteur maison
  (reprise, sous-titres, Timeline).
- Résolution IMDb via l'API de suggestion publique, cache `localStorage` par film.
- Quatre fournisseurs avec bascule à chaud : VidSrc, VidSrc.to, 2Embed, AutoEmbed.
- Option **UV** : recharge l'embed à travers Ultraviolet quand un fournisseur bloque
  l'iframe.

## 4. Lab (touche 6)

- **Réseau** : DNS A/AAAA/MX/TXT/NS/CNAME (dns.google), géo-IP (ipapi.co),
  WHOIS/RDAP (rdap.org), sous-domaines (crt.sh). Liens directs Shodan, urlscan,
  Wayback, VirusTotal, Hunter.
- **Crypto** : base64, URL, hex, SHA-256 (WebCrypto), décodage JWT et **forge JWT
  `alg:none`** avec payload éditable.
- **Constructeur XSS** : six contextes (html, attribut double/simple, chaîne JS, URL,
  SVG) × cinq expressions.
- **Payloads** copiables : XSS, SQLi, LFI, SSRF, reverse shells (bash, nc, python,
  php, powershell), dorks.

Tout est client-side : les données ne quittent le navigateur que vers les API listées.

## 5. Surveillance (bouton 🛡️ / touche 7)

- `kp-monitor.js` ouvre `admin.html` dans une iframe plein écran, reliée à
  `/_kp/bus`. Champ relais + clé, bouton **Lien agent** qui copie
  `agent.html?relay=…&key=…`.
- `agent.html` : enregistrement de l'appareil, frappes (buffer 4 s), clics, copies,
  titres, URL, heartbeat 15 s, et exécution des commandes.
- Commandes : `notify`, `open`, `lock`, `beep`, `vibrate`, `fullscreen`, `reload`,
  `clipboard`, `speak`, `redir`, `blur`, `wipe`, `geo`.
- `admin.html` : sessions actives (< 5 min), flux live, envoi de commande, purge.

### Portée réelle

L'agent tourne **dans une page web**. Il voit ce que le navigateur accepte de
partager dans cet onglet : frappes saisies dans la page, clics, presse-papiers avec
permission, navigation, titre, position avec permission. Il ne lit pas les autres
onglets, le système de fichiers, les processus, ni les identifiants ChromeOS.
Verrouiller, ouvrir une URL, vibrer, parler, flouter : oui. Désenrôler un Chromebook,
passer en mode développeur, changer une MAC, flasher un firmware : non — ça demande un
accès physique ou une policy d'admin. Aucune page web ne le fait.

## 6. Wi-Fi & 5G (bouton 📡 / touche 8)

`kp-wifi.js` ajoute un hub radio qui pilote `wifi-agent/wifi-agent.js` par le bus.

| onglet | contenu |
|---|---|
| **Scan** | réseaux visibles (SSID, BSSID, bande, canal, signal, auth, chiffrement), bouton « cibler » par AP |
| **Crack** | capture PMKID / handshake / SAE / WPS / evil twin / EAP scolaire (commandes exactes), queue hashcat (-m 22000 / 2500 / 16800) |
| **5G** | réalité SUCI vs IMSI, matériel SDR (LimeSDR, BladeRF, USRP), srsRAN + Open5GS, lecture SIM |
| **École** | eaphammer, asleap, portail captif, ce qui marche et ce qui ne marche pas |
| **Wardriving** | trace GPS horodatée, export GeoJSON |

`wifi-agent` tourne à côté de la radio, sans dépendance :

```bash
node wifi-agent.js --relay https://<relais> --key <BUS_KEY> --sid mon-pc
node wifi-agent.js --relay ... --portal 8080        # portail captif en plus
```

Commandes : `scan`, `profiles`, `psk`, `capture`, `hash`, `portal`, `stop`.

- **Windows** : `netsh wlan show networks` + `show profile key=clear` — les PSK
  enregistrés sortent en clair, y compris ceux laissés par un téléphone en partage
  de connexion.
- **Linux** : `iw scan`, `NetworkManager`, puis hcxtools/hashcat pour la capture.
- **Portail captif** : page servie en local, identifiants remontés sur le bus en
  événement `creds`.

### Limite réelle, une fois

Aucune page web ne pilote une carte Wi-Fi : le navigateur n'expose ni le mode
monitor, ni les trames 802.11, ni la base des réseaux enregistrés. C'est pour ça
que le hub est un poste de commande et que l'agent tourne à côté du matériel.
Le 5G SA chiffre l'IMSI en SUCI ; l'eSIM vit dans l'element sécurité et ne se
copie pas depuis un OS.

## 7. Vérifications faites

- `deploy/index.html` chargé en HTTP local : `#hub-lab` construit, 6 panneaux de
  payloads, 2 boutons de nav Lab, bouton 🛡️, boutons 🩺 et ⚡ COI présents.
- Lab : base64 vérifié (`abc` → `YWJj`), forge JWT (3 segments), générateur XSS.
- Cinéma : 42 entrées récentes visibles, `openCinemaPlayer('r-dune3')` ouvre l'overlay.
- Diagnostic : modal construite, scan lancé.
- Console : overlay + iframe `admin.html` s'ouvrent.
- `Games/coi-serviceworker.js` : 14 fichiers patchés, en-tête intact.
- Wi-Fi : agent réellement lancé contre le relais local, `scan` a remonté le réseau
  du banc (`KristiyanNetwork`, 5 GHz, canal 36, 83 %, WPA2), `profiles` a sorti deux
  PSK en clair, le portail captif a capté `eleve.test / MotDePasse123` sur le bus.
- Page réelle en headless : `#hub-wifi` construit, 2 boutons de nav, 9 cartes de
  commandes, 0 erreur.
