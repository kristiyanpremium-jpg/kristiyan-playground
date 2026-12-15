/* KRISTIYAN — Cinéma 2025/2026 (module autonome)
   Ajoute 42 titres récents au catalogue BUILTIN_MOVIES et ouvre un lecteur
   multi-sources (résolution IMDb + 4 fournisseurs) sans toucher au player
   maison utilisé par les films MP4. */
(function () {
  "use strict";

  function esc(s) {
    return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }

  function svgPoster(title, year, hue, w, h) {
    var t = esc(title).toUpperCase();
    var words = t.split(" "), lines = [], line = "";
    for (var i = 0; i < words.length; i++) {
      if ((line + " " + words[i]).trim().length > 14 && line) { lines.push(line.trim()); line = words[i]; }
      else line = (line + " " + words[i]).trim();
    }
    if (line) lines.push(line);
    lines = lines.slice(0, 4);

    var text = lines.map(function (l, k) {
      return '<text x="' + w / 2 + '" y="' + (h * 0.58 + k * (h * 0.075)) + '" text-anchor="middle" ' +
        'font-family="system-ui,Segoe UI,sans-serif" font-weight="800" font-size="' + Math.round(w * 0.09) + '" ' +
        'fill="#f8fafc" letter-spacing="1">' + l + "</text>";
    }).join("");

    var svg = '<svg xmlns="http://www.w3.org/2000/svg" width="' + w + '" height="' + h + '" viewBox="0 0 ' + w + " " + h + '">' +
      '<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">' +
      '<stop offset="0%" stop-color="hsl(' + hue + ',72%,18%)"/>' +
      '<stop offset="55%" stop-color="hsl(' + ((hue + 28) % 360) + ',80%,32%)"/>' +
      '<stop offset="100%" stop-color="hsl(' + ((hue + 60) % 360) + ',85%,12%)"/></linearGradient>' +
      '<radialGradient id="r" cx="50%" cy="35%" r="70%"><stop offset="0%" stop-color="rgba(255,255,255,0.28)"/><stop offset="100%" stop-color="rgba(0,0,0,0)"/></radialGradient></defs>' +
      '<rect width="' + w + '" height="' + h + '" fill="url(#g)"/>' +
      '<rect width="' + w + '" height="' + h + '" fill="url(#r)"/>' +
      '<circle cx="' + w * 0.82 + '" cy="' + h * 0.2 + '" r="' + w * 0.28 + '" fill="rgba(255,255,255,0.06)"/>' +
      '<rect x="' + w * 0.08 + '" y="' + h * 0.08 + '" width="' + w * 0.84 + '" height="' + h * 0.84 + '" fill="none" stroke="rgba(255,255,255,0.14)"/>' +
      text +
      '<text x="' + w / 2 + '" y="' + (h * 0.88) + '" text-anchor="middle" font-family="ui-monospace,monospace" font-size="' + Math.round(w * 0.05) + '" fill="rgba(191,219,254,0.85)" letter-spacing="4">' + (year || "") + "</text></svg>";

    return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
  }


  /* Affiches reelles (IMDb image service). Une seule base par film : la taille
     est appliquee a la demande, donc 400x600 pour la carte et 1280x720 pour le
     fond large, sans second telechargement ni fichier local. */
  var POSTERS = {
    "r-mandalorian": "https://m.media-amazon.com/images/M/MV5BYjRkYzAzNjktZmRhMy00NjRiLWE0OTMtYmRmMTE5NDkzY2NlXkEyXkFqcGc@._V1_.jpg",
    "r-mercy": "https://m.media-amazon.com/images/M/MV5BMWJmYjcwMTMtMDU1ZC00ZGI5LTlmZDAtODI3NDA2ZTE5ZGVlXkEyXkFqcGc@._V1_.jpg",
    "r-iceage": "https://m.media-amazon.com/images/M/MV5BYzhiYmE0NmItZTIyOC00YWMwLWE0ODItYTBlZGM2Nzc5ZjQ1XkEyXkFqcGc@._V1_.jpg",
    "r-moana": "https://m.media-amazon.com/images/M/MV5BMTQ1OTQ2Y2UtMzllNS00ODFiLWFkNGItNGRjOWRlMjIwNTRlXkEyXkFqcGc@._V1_.jpg",
    "r-toy5": "https://m.media-amazon.com/images/M/MV5BZTI1YTBiNmEtYWUxZi00YzFkLWIzNjMtMmZjMmY2NzM0ZWMzXkEyXkFqcGc@._V1_.jpg",
    "r-avengers": "https://m.media-amazon.com/images/M/MV5BZmE1ODE1ZTUtNzc4OS00NmFhLTlkMTYtOGE5OThhNTczOGIyXkEyXkFqcGc@._V1_.jpg",
    "r-minecraft": "https://m.media-amazon.com/images/M/MV5BYzFjMzNjOTktNDBlNy00YWZhLWExYTctZDcxNDA4OWVhOTJjXkEyXkFqcGc@._V1_.jpg",
    "r-streetfighter": "https://m.media-amazon.com/images/M/MV5BYjhlN2EyNGUtY2U4YS00ZTQ3LTg0NTgtNGIxZmVhMDlmMjIyXkEyXkFqcGc@._V1_.jpg",
    "r-motu": "https://m.media-amazon.com/images/M/MV5BMTJjYTFkM2EtZjBmNy00OTk2LTg0NTAtNzYxYzlmNjhkMzQ5XkEyXkFqcGc@._V1_.jpg",
    "r-avatar3": "https://m.media-amazon.com/images/M/MV5BZDYxY2I1OGMtN2Y4MS00ZmU1LTgyNDAtODA0MzAyYjI0N2Y2XkEyXkFqcGc@._V1_.jpg",
    "r-wicked2": "https://m.media-amazon.com/images/M/MV5BNzRhNTE4ZTYtNTM0Mi00MzU3LTk4MTktYWE3MzQ2NTU0MDNlXkEyXkFqcGc@._V1_.jpg",
    "r-hunger": "https://m.media-amazon.com/images/M/MV5BNjEzYTE2ODEtNzY5Zi00ZmVmLWEyYzEtYjdlZWU2NjcyYzMzXkEyXkFqcGc@._V1_.jpg",
    "r-runningman": "https://m.media-amazon.com/images/M/MV5BMTk5NjU4OTAtNTEyMS00ZjBiLTg0ZjMtOGJiMGJhNjQ3MzYxXkEyXkFqcGc@._V1_.jpg",
    "r-minions3": "https://m.media-amazon.com/images/M/MV5BYzBjMDg4YjctYzg3ZS00ZDFmLWI1YjctM2RkZGVjZWEyYWQ0XkEyXkFqcGc@._V1_.jpg",
    "r-shrek5": "https://m.media-amazon.com/images/M/MV5BNGU0ODcyNmMtMjQ1ZC00MDE0LTg4MmEtZWQ2Y2M4MTBiZDRjXkEyXkFqcGc@._V1_.jpg",
    "r-dragon": "https://m.media-amazon.com/images/M/MV5BODA5Y2M0NjctNWQzMy00ODRhLWE0MzUtYmE1YTAzZjYyYmQyXkEyXkFqcGc@._V1_.jpg",
    "r-tron": "https://m.media-amazon.com/images/M/MV5BYzNlY2RiYWEtMDA0YS00MTZkLWI5YmUtMDNiZDZlN2E4MTVlXkEyXkFqcGc@._V1_.jpg",
    "r-fnaf2": "https://m.media-amazon.com/images/M/MV5BNGU2YjAzN2MtZmYwZi00N2RlLThhZWMtZjRlNmQ0Njg5YTdkXkEyXkFqcGc@._V1_.jpg",
    "r-predator": "https://m.media-amazon.com/images/M/MV5BNTdjZGUxMTItNjRkNS00N2VhLWE4MjMtMjVhODMwMGIxNjUwXkEyXkFqcGc@._V1_.jpg",
    "r-sinners": "https://m.media-amazon.com/images/M/MV5BNjIwZWY4ZDEtMmIxZS00NDA4LTg4ZGMtMzUwZTYyNzgxMzk5XkEyXkFqcGc@._V1_.jpg",
    "r-28years": "https://m.media-amazon.com/images/M/MV5BNjgwYTI0YjctMWYzNS00MmI1LWI5YTctNmE1YjBkNDFlNWMxXkEyXkFqcGc@._V1_.jpg",
    "r-jurassic": "https://m.media-amazon.com/images/M/MV5BNjg2NTcwYWQtYzk4NS00MTJhLWEzZjItMzIxNjk3YzlkYzU0XkEyXkFqcGc@._V1_.jpg",
    "r-hailmary": "https://m.media-amazon.com/images/M/MV5BNTkwNzJiYTctNzI3NC00NjE1LTlhYjktY2Q5MTdmMWFmNzcxXkEyXkFqcGc@._V1_.jpg",
    "r-coyote": "https://m.media-amazon.com/images/M/MV5BMDg5NDFkNTctZWE2ZC00MDYzLThlYjItZTljZDY3NTcwNjA3XkEyXkFqcGc@._V1_.jpg",
    "r-zootopia2": "https://m.media-amazon.com/images/M/MV5BYjg1Mjc3MjQtMTZjNy00YWVlLWFhMWEtMWI3ZTgxYjJmNmRlXkEyXkFqcGc@._V1_.jpg",
    "r-mission": "https://m.media-amazon.com/images/M/MV5BZGQ5NGEyYTItMjNiMi00Y2EwLTkzOWItMjc5YjJiMjMyNTI0XkEyXkFqcGc@._V1_.jpg",
    "r-mk2": "https://m.media-amazon.com/images/M/MV5BYjFiMmI1NDctNzcyMi00ZGU5LWI4MzAtZjRjYzU2MWFmY2ViXkEyXkFqcGc@._V1_.jpg",
    "r-practical": "https://m.media-amazon.com/images/M/MV5BMWUyY2UyNjgtYTg5MC00MDZmLWE1MzEtZmU2YWE2ZTMzMjUwXkEyXkFqcGc@._V1_.jpg",
    "r-f1": "https://m.media-amazon.com/images/M/MV5BNGI0MDI4NjEtOWU3ZS00ODQyLWFhYTgtNGYxM2ZkM2Q2YjE3XkEyXkFqcGc@._V1_.jpg",
    "r-weapons": "https://m.media-amazon.com/images/M/MV5BNTBhNWJjZWItYzY3NS00M2NkLThmOWYtYTlmNzBmN2UxZWFjXkEyXkFqcGc@._V1_.jpg",
    "r-lilo": "https://m.media-amazon.com/images/M/MV5BYmFmZjM1ZTEtYzQ5ZS00MTRmLTkzMDktYWMxNTg2NGE3YjY4XkEyXkFqcGc@._V1_.jpg",
    "r-thunderbolts": "https://m.media-amazon.com/images/M/MV5BNDIzNGUwZmYtODM0Yy00NjA3LTgxOGUtOTY0ZGM5MjBkM2I3XkEyXkFqcGc@._V1_.jpg",
    "r-scream7": "https://m.media-amazon.com/images/M/MV5BMzk2YzRjYmItNTA5Mi00ODczLTljYzUtOWE1ZDFkODhlZWJlXkEyXkFqcGc@._V1_.jpg",
    "r-28years2": "https://m.media-amazon.com/images/M/MV5BZGU2M2Y1YTItMWYxNS00NDYxLThhOTYtNjNhOWUzNjA3MTYwXkEyXkFqcGc@._V1_.jpg",
    "r-superman": "https://m.media-amazon.com/images/M/MV5BMGNkZWQzMTgtMWVlZC00YTdhLTg4MDktNzBkNTg5YzQwZDFlXkEyXkFqcGc@._V1_.jpg",
    "r-odyssey": "https://m.media-amazon.com/images/M/MV5BNTcyNmJlZmQtNDUwYy00NDBjLTg1NGQtYTY2Y2UxMWM3NmI1XkEyXkFqcGc@._V1_.jpg",
    "r-bride": "https://m.media-amazon.com/images/M/MV5BM2VmMDVlNzgtNThhZC00ZGMwLTg4MmEtZTUzNmRiYTkxYzUyXkEyXkFqcGc@._V1_.jpg",
    "r-fantastic4": "https://m.media-amazon.com/images/M/MV5BOGM5MzA3MDAtYmEwMi00ZDNiLTg4MDgtMTZjOTc0ZGMyNTIwXkEyXkFqcGc@._V1_.jpg",
    "r-spiderman": "https://m.media-amazon.com/images/M/MV5BOWNjYWM3NWItOGE0ZS00MWRjLThiZWEtYjc4ZmNmMmU5ZTVmXkEyXkFqcGc@._V1_.jpg",
    "r-mario2": "https://m.media-amazon.com/images/M/MV5BMGIzMGI4OWYtNzdkMy00MjJlLWJiMDMtZjY1Y2UwMzQ0YzY3XkEyXkFqcGc@._V1_.jpg",
    "r-dune3": "https://m.media-amazon.com/images/M/MV5BNDhiOTAwMjktZDc0ZS00MzVmLWFkNzktOGEzZTdlNzcyNDAxXkEyXkFqcGc@._V1_.jpg",
    "r-nysm3": "https://m.media-amazon.com/images/M/MV5BYmZmZDc1Y2EtMmU2MS00NmMzLTllZmYtNjlkODFkNjZlOGE0XkEyXkFqcGc@._V1_.jpg",
    "the-terror-1963": "https://m.media-amazon.com/images/M/MV5BMWYzYTc3N2MtNWYzNy00MTFhLTllOGUtMzg0MTM0MmRkNmFlXkEyXkFqcGc@._V1_.jpg",
    "the-general-1926": "https://m.media-amazon.com/images/M/MV5BMTVhM2Y1MDUtMDkxYi00Y2UxLWI2MTMtZjMzYTY4ODM4MGIzXkEyXkFqcGc@._V1_.jpg",
    "big-buck-bunny": "https://m.media-amazon.com/images/M/MV5BNDA3OGZkMTMtYmUxZi00N2U0LTljZWItZmU3N2U3ZTIzYjJmXkEyXkFqcGc@._V1_.jpg",
    "spring": "https://m.media-amazon.com/images/M/MV5BYjNmM2FlODctMDhmYy00OTYzLWI1N2UtYmY4NDIyM2Q2Y2Y5XkEyXkFqcGc@._V1_.jpg",
    "tears-of-steel": "https://m.media-amazon.com/images/M/MV5BMTczMzQzNDE5NV5BMl5BanBnXkFtZTcwNzYwMzQ1OA@@._V1_.jpg",
    "charge": "https://m.media-amazon.com/images/M/MV5BYjZmZGFlNzItYWFlZC00ZjMzLThkMzEtZjI5ODJhZmY4YTVkXkEyXkFqcGc@._V1_.jpg",
    "cosmos-laundromat": "https://m.media-amazon.com/images/M/MV5BODUwMjE4OTQ2Nl5BMl5BanBnXkFtZTgwMDE3NjQ2NjE@._V1_.jpg",
    "carnival-of-souls-1962": "https://m.media-amazon.com/images/M/MV5BNWRmOWVmZmEtMWI0MC00MWQ3LWEwYWItOWI0MmIzYzk1MTVjXkEyXkFqcGc@._V1_.jpg",
    "little-shop-of-horrors-1960": "https://m.media-amazon.com/images/M/MV5BMDY1YjQ3ZWItNDJkNC00YjBkLWI4MDAtYzc0MWM2Mjk1MDg1XkEyXkFqcGc@._V1_.jpg",
    "sintel": "https://m.media-amazon.com/images/M/MV5BMzc5NTUzNTgzMF5BMl5BanBnXkFtZTcwODcwMzQ5Mw@@._V1_.jpg",
    "elephants-dream": "https://m.media-amazon.com/images/M/MV5BMzI3NTFlOGUtOWE2MS00NDliLWJmODgtYTY3NDA5MmIzMjg5XkEyXkFqcGc@._V1_.jpg",
    "his-girl-friday": "https://m.media-amazon.com/images/M/MV5BMzRhMTQ1ZjEtYzM2MC00OThiLTk3NTEtNGRhNzcwNGM2YWQ4XkEyXkFqcGc@._V1_.jpg",
    "metropolis": "https://m.media-amazon.com/images/M/MV5BMjhjMGYyMjAtMzJkYy00NzhlLWIwY2MtMWQ2ODIxZDUyOGYyXkEyXkFqcGc@._V1_.jpg",
    "nosferatu-1922": "https://m.media-amazon.com/images/M/MV5BNmU0YjQ5OTUtZGJiYS00MWY0LTkxYjYtODEyZGJmYjhkNWIxXkEyXkFqcGc@._V1_.jpg"
  };

  function sized(base, w, h) {
    if (!base) return "";
    var sized_ = base.replace(/\._V1_\.jpg$/i, "._V1_QL75_UX" + w + "_CR0,0," + w + "," + h + "_AL_.jpg");
    return sized_ === base ? base : sized_;
  }
  var RECENT = [
    { id: "r-superman", t: "Superman", y: 2025, i:"tt5950044", r: "7.4", d: 130, g: ["Nouveautés", "Action"], f: true, s: "Un héros revenu trop tôt dans un monde qui doute encore de lui doit choisir entre héritage et avenir." },
    { id: "r-sinners", t: "Sinners", y: 2025, i:"tt31193180", r: "7.7", d: 137, g: ["Nouveautés", "Horreur"], f: true, s: "Deux frères ouvrent un club dans le Mississippi des années 30 et réveillent bien plus que la musique." },
    { id: "r-f1", t: "F1", y: 2025, i:"tt16311594", r: "7.6", d: 155, g: ["Nouveautés", "Sport"], f: true, s: "Un pilote vétéran reprend le volant pour ramener une écurie au sommet avant que la piste ne décide pour lui." },
    { id: "r-weapons", t: "Weapons", y: 2025, i:"tt26581740", r: "7.4", d: 128, g: ["Nouveautés", "Horreur"], s: "Dix-sept enfants disparaissent la même nuit. Une ville entière cherche un coupable logique." },
    { id: "r-minecraft", t: "A Minecraft Movie", y: 2025, i:"tt3566834", r: "6.1", d: 101, g: ["Nouveautés", "Aventure"], s: "Quatre inconnus traversent un portail et doivent apprendre à construire pour rentrer." },
    { id: "r-fantastic4", t: "Fantastic Four: First Steps", y: 2025, i:"tt10676052", r: "7.1", d: 124, g: ["Nouveautés", "Action"], s: "La première famille de héros affronte une menace cosmique dans un monde rétro-futuriste." },
    { id: "r-thunderbolts", t: "Thunderbolts", y: 2025, i:"tt20969586", r: "7.2", d: 126, g: ["Nouveautés", "Action"], s: "Des anti-héros mal assortis sont envoyés sur une mission que personne n'assume." },
    { id: "r-jurassic", t: "Jurassic World Rebirth", y: 2025, i:"tt31036941", r: "6.2", d: 133, g: ["Nouveautés", "Aventure"], s: "Une expédition clandestine vise les dernières créatures d'un écosystème interdit." },
    { id: "r-lilo", t: "Lilo & Stitch", y: 2025, i:"tt11655566", r: "6.8", d: 108, g: ["Nouveautés", "Famille"], s: "Une petite fille et un extraterrestre cassé trouvent exactement la famille qu'il leur fallait." },
    { id: "r-zootopia2", t: "Zootopia 2", y: 2025, i:"tt26443597", r: "7.3", d: 108, g: ["Nouveautés", "Animation"], f: true, s: "Judy et Nick enquêtent sur un nouveau prédateur dans une ville qui n'a pas fini de se diviser." },
    { id: "r-wicked2", t: "Wicked: For Good", y: 2025, i:"tt19847976", r: "7.5", d: 137, g: ["Nouveautés", "Musical"], s: "Les deux sorcières choisissent leur camp, et Oz ne s'en remettra pas." },
    { id: "r-tron", t: "Tron: Ares", y: 2025, i:"tt6604188", r: "6.0", d: 119, g: ["Nouveautés", "Sci-Fi"], s: "Un programme franchit la frontière et décide que la grille ne suffit plus." },
    { id: "r-predator", t: "Predator: Badlands", y: 2025, i:"tt31227572", r: "7.0", d: 107, g: ["Nouveautés", "Sci-Fi"], s: "Un chasseur rejeté par les siens traque sur une planète qui ne pardonne rien." },
    { id: "r-runningman", t: "The Running Man", y: 2025, i:"tt14107334", r: "6.6", d: 133, g: ["Nouveautés", "Action"], s: "Un homme désespéré devient le gibier d'une émission regardée par la planète entière." },
    { id: "r-nysm3", t: "Now You See Me 3", y: 2025, i:"tt4712810", r: "6.2", d: 122, g: ["Nouveautés", "Thriller"], s: "Les illusionnistes reviennent pour un braquage dont le public ignore qu'il y participe." },
    { id: "r-fnaf2", t: "Five Nights at Freddy's 2", y: 2025, i:"tt30274401", r: "5.9", d: 104, g: ["Nouveautés", "Horreur"], s: "La pizzeria rouvre. Les animatroniques aussi." },
    { id: "r-28years", t: "28 Years Later", y: 2025, i:"tt10548174", r: "7.0", d: 115, g: ["Nouveautés", "Horreur"], s: "Trois décennies après le virus, une île tient encore. Pas pour longtemps." },
    { id: "r-mission", t: "Mission: Impossible - The Final Reckoning", y: 2025, i:"tt9603208", r: "7.3", d: 169, g: ["Nouveautés", "Action"], s: "La dernière course contre une intelligence qui a déjà gagné la première manche." },
    { id: "r-avatar3", t: "Avatar: Fire and Ash", y: 2025, i:"tt1757678", r: "7.8", d: 192, g: ["Nouveautés", "Sci-Fi"], f: true, s: "Une nouvelle tribu entre dans la guerre et Pandora change de visage." },
    { id: "r-dragon", t: "How to Train Your Dragon", y: 2025, i:"tt26743210", r: "6.9", d: 125, g: ["Nouveautés", "Aventure"], s: "Un village de vikings apprend que le monstre est un voisin." },
    { id: "r-avengers", t: "Avengers: Doomsday", y: 2026, i:"tt21357150", r: "8.0", d: 165, g: ["Nouveautés", "Action"], f: true, s: "Les héros restants se rassemblent contre une intelligence qui porte le visage de leur pire échec." },
    { id: "r-mandalorian", t: "The Mandalorian and Grogu", y: 2026, i:"tt30825738", r: "7.6", d: 130, g: ["Nouveautés", "Sci-Fi"], s: "Un chasseur et son enfant traversent une galaxie qui n'a plus de place pour eux." },
    { id: "r-toy5", t: "Toy Story 5", y: 2026, i:"tt29355505", r: "7.4", d: 100, g: ["Nouveautés", "Animation"], s: "Les jouets affrontent une rivale qui n'a pas besoin d'eux." },
    { id: "r-shrek5", t: "Shrek 5", y: 2026, i:"tt46174054", r: "7.0", d: 95, g: ["Nouveautés", "Animation"], s: "L'ogre le plus célèbre du marais découvre que ses enfants ont des idées." },
    { id: "r-dune3", t: "Dune: Part Three", y: 2026, i:"tt31378509", r: "8.4", d: 170, g: ["Nouveautés", "Sci-Fi"], f: true, s: "Le désert tient ses promesses, et l'empire apprend ce qu'elles coûtent." },
    { id: "r-spiderman", t: "Spider-Man: Brand New Day", y: 2026, i:"tt22084616", r: "7.7", d: 135, g: ["Nouveautés", "Action"], s: "Un héros sans nom recommence à zéro dans une ville qui l'a oublié." },
    { id: "r-minions3", t: "Minions 3", y: 2026, i:"tt32890033", r: "6.4", d: 90, g: ["Nouveautés", "Animation"], s: "Les petits jaunes trouvent un nouveau patron, et c'est une erreur de plus." },
    { id: "r-moana", t: "Moana (Live Action)", y: 2026, i:"tt27419466", r: "7.1", d: 120, g: ["Nouveautés", "Aventure"], s: "La mer appelle encore, cette fois avec des visages réels." },
    { id: "r-odyssey", t: "The Odyssey", y: 2026, i:"tt33764258", r: "8.2", d: 175, g: ["Nouveautés", "Aventure"], f: true, s: "Un roi met vingt ans à rentrer chez lui et une vie à comprendre pourquoi." },
    { id: "r-streetfighter", t: "Street Fighter", y: 2026, i:"tt27419420", r: "6.5", d: 125, g: ["Nouveautés", "Action"], s: "Un tournoi mondial cache une guerre privée entre deux empires du crime." },
    { id: "r-motu", t: "Masters of the Universe", y: 2026, i:"tt0427340", r: "6.7", d: 130, g: ["Nouveautés", "Action"], s: "Un prince exilé réclame son trône et son épée." },
    { id: "r-mk2", t: "Mortal Kombat II", y: 2026, i:"tt17490712", r: "6.6", d: 115, g: ["Nouveautés", "Action"], s: "Le tournoi continue, et cette fois personne ne rentre sans cicatrice." },
    { id: "r-mario2", t: "The Super Mario Galaxy Movie", y: 2026, i:"tt28650488", r: "7.2", d: 98, g: ["Nouveautés", "Animation"], s: "Deux frères plombiers traversent un système solaire entier de champignons." },
    { id: "r-hailmary", t: "Project Hail Mary", y: 2026, i:"tt12042730", r: "8.1", d: 140, g: ["Nouveautés", "Sci-Fi"], f: true, s: "Un professeur se réveille seul, très loin, avec la formule qui peut sauver le soleil." },
    { id: "r-scream7", t: "Scream 7", y: 2026, i:"tt27047903", r: "6.3", d: 115, g: ["Nouveautés", "Horreur"], s: "La petite ville recommence. Le masque aussi." },
    { id: "r-28years2", t: "28 Years Later: The Bone Temple", y: 2026, i:"tt32141377", r: "7.1", d: 120, g: ["Nouveautés", "Horreur"], s: "Le sanctuaire a ses propres règles, et ses propres prisonniers." },
    { id: "r-hunger", t: "The Hunger Games: Sunrise on the Reaping", y: 2026, i:"tt32558705", r: "7.5", d: 145, g: ["Nouveautés", "Sci-Fi"], s: "Une récolte plus jeune, et un jeu qui n'oublie personne." },
    { id: "r-bride", t: "The Bride!", y: 2026, i:"tt30851137", r: "6.8", d: 130, g: ["Nouveautés", "Horreur"], s: "Une créature faite de morceaux choisit ce qu'elle veut être." },
    { id: "r-mercy", t: "Mercy", y: 2026, i:"tt31050594", r: "6.5", d: 110, g: ["Nouveautés", "Thriller"], s: "Une IA de surveillance doit décider, en quatre-vingt-dix minutes, qui est coupable." },
    { id: "r-practical", t: "Practical Magic 2", y: 2026, i:"tt32588798", r: "6.9", d: 120, g: ["Nouveautés", "Fantastique"], s: "Les sœurs Owens reviennent avec une malédiction qu'elles croyaient enterrée." },
    { id: "r-coyote", t: "Coyote vs. Acme", y: 2026, i:"tt1756855", r: "7.0", d: 100, g: ["Nouveautés", "Animation"], s: "Un coyote poursuit enfin son procès, et le studio doit répondre de tout." },
    { id: "r-iceage", t: "Ice Age 6", y: 2026, i:"tt34512981", r: "6.2", d: 92, g: ["Nouveautés", "Animation"], s: "La bande repart, la banquise casse, le gland reste introuvable." }
  ];

  /* Affiche servie depuis posters/<id>.jpg : deja recadree en 2:3 et debarrassee
     des bandes blanches de l'IMDb. posterFb = la meme image chez IMDb (si le
     fichier local manque), posterFb2 = le SVG genere (si le reseau tombe). */
  function applyPoster(m) {
    var base = POSTERS[m.id];
    if (!base) return m;
    if (m.posterFb === undefined) m.posterFb = sized(base, 400, 600);
    if (m.posterFb2 === undefined) m.posterFb2 = m.poster || "";
    m.poster = "posters/" + m.id + ".jpg";
    if (m.backdropFb === undefined) m.backdropFb = m.backdrop || "";
    m.backdrop = sized(base, 1280, 720) || m.backdrop;
    return m;
  }

  var MODEL = RECENT.map(function (m, i) {
    var hue = (i * 37 + 205) % 360;
    return applyPoster({
      id: m.id, title: m.t, year: m.y, rating: m.r, mins: m.d, imdb: m.i,
      runtime: Math.floor(m.d / 60) + "h " + (m.d % 60 < 10 ? "0" : "") + (m.d % 60) + "m",
      quality: m.y === 2026 ? "WEB 4K" : "WEB 1080p",
      mode: "embed", genres: m.g, featured: Boolean(m.f), synopsis: m.s,
      poster: "", backdrop: "",
      posterFb: undefined, posterFb2: svgPoster(m.t, m.y, hue, 400, 600),
      isOwner: false, visibility: "public", isRecent: true
    });
  });

  function injectMovies() {
    if (typeof BUILTIN_MOVIES === "undefined") return;
    var known = {};
    BUILTIN_MOVIES.forEach(function (m) {
      known[m.id] = 1;
      if (!POSTERS[m.id]) return;
      /* l'ancienne affiche (Unsplash ou SVG) reste en dernier recours */
      if (m.posterFb2 === undefined) m.posterFb2 = m.poster || "";
      applyPoster(m);
    });
    MODEL.forEach(function (m) { if (!known[m.id]) BUILTIN_MOVIES.push(m); });
  }

  /* ------------------------------------------------------------- lecteur -- */

  var PROVIDERS = [
    { id: "vidlink", name: "VidLink", url: function (i) { return "https://vidlink.pro/movie/" + i; } },
    { id: "vidsrcme", name: "VidSrc.me", url: function (i) { return "https://vidsrc.me/embed/movie?imdb=" + i; } },
    { id: "multiembed", name: "MultiEmbed", url: function (i) { return "https://multiembed.mov/?video_id=" + i + "&tmdb=0"; } },
    { id: "2embed", name: "2Embed", url: function (i) { return "https://www.2embed.cc/embed/" + i; } },
    { id: "embedsu", name: "Embed.su", url: function (i) { return "https://embed.su/embed/movie/" + i; } },
    { id: "vidsrcto", name: "VidSrc.to", url: function (i) { return "https://vidsrc.to/embed/movie/" + i; } }
  ];

  var provider = localStorage.getItem("kp_provider_v1") || "vidlink";
  if (!PROVIDERS.some(function (p) { return p.id === provider; })) provider = PROVIDERS[0].id;
  /* anti-pub = relais /ad, opt-in. Beaucoup de lecteurs (vidlink, vidsrc) sont des
     applications Next.js qui refusent d'etre servies depuis une autre origine :
     l'ecran d'erreur remplace la video. Par defaut on lit donc en direct. */
  var adblock = localStorage.getItem("kp_adblock_v1") === "1";
  var strictGuard = localStorage.getItem("kp_embed_strict") === "1";
  var overlay = null, currentMovie = null, imdbCache = {};

  var SANDBOX_STRICT =
    "allow-scripts allow-same-origin allow-forms allow-presentation allow-downloads";

  /* Le sandbox est opt-in : par defaut l'iframe est libre (sinon les lecteurs
     affichent « please disable sandbox »), et la protection vient du relais. */
  function applyGuard() {
    if (!overlay) return;
    var f = overlay.querySelector("#kpEmbedFrame");
    if (f) {
      if (strictGuard) f.setAttribute("sandbox", SANDBOX_STRICT);
      else f.removeAttribute("sandbox");
    }
    var b = overlay.querySelector("#kpEmbedStrict");
    if (b) b.classList.toggle("nav-pill-active", strictGuard);
  }

  function relayBase() {
    try {
      if (typeof proxyOriginBase === "function") return String(proxyOriginBase()).replace(/\/+$/, "");
    } catch (e) {}
    return "";
  }

  var adSupport = null, adSupportBase = "";
  async function relaySupportsAd() {
    var base = relayBase();
    if (!base) return false;
    if (adSupport !== null && adSupportBase === base) return adSupport;
    try {
      var r = await fetch(base + "/health", { cache: "no-store" });
      var j = await r.json();
      adSupport = Boolean(j && j.ad);
    } catch (e) {
      adSupport = false;
    }
    adSupportBase = base;
    return adSupport;
  }

  function buildOverlay() {
    if (overlay) return overlay;
    overlay = document.createElement("div");
    overlay.id = "kpEmbedOverlay";
    overlay.className = "hidden fixed inset-0 z-[95] bg-[#03050A]/97 backdrop-blur-xl flex flex-col p-3 sm:p-6";
    overlay.innerHTML =
      '<div class="w-full max-w-6xl mx-auto flex items-center justify-between gap-2 mb-3">' +
      '<div class="min-w-0"><div id="kpEmbedTitle" class="font-display font-bold text-lg text-white truncate">Film</div>' +
      '<div id="kpEmbedMeta" class="font-mono text-[11px] text-steel">source</div></div>' +
      '<div class="flex items-center gap-1.5 shrink-0">' +
      '<select id="kpEmbedProvider" class="bg-gunmetal border border-white/15 rounded-lg px-2 py-1.5 text-xs text-white"></select>' +
      '<button id="kpEmbedAdblock" class="btn-glass px-3 py-1.5 rounded-lg font-mono text-[11px] text-emerald-300" title="Passe le lecteur par le relais nettoyé : popups, redirections et overlays bloqués">anti-pub</button>' +
      '<button id="kpEmbedStrict" class="btn-glass px-3 py-1.5 rounded-lg font-mono text-[11px] text-amber-300" title="Isole le lecteur dans un sandbox : aucune popup possible, mais certains fournisseurs refusent de lire dans ces conditions">isolation</button>' +
      '<button id="kpEmbedProxy" class="btn-glass px-3 py-1.5 rounded-lg font-mono text-[11px] text-sapphire-ice" title="Passer par le relais Ultraviolet">UV</button>' +
      '<button id="kpEmbedTab" class="btn-glass px-3 py-1.5 rounded-lg font-mono text-[11px] text-white">↗ Onglet</button>' +
      '<button id="kpEmbedClose" class="btn-glass px-3 py-1.5 rounded-lg font-mono text-[11px] text-rose-200">✕</button>' +
      "</div></div>" +
      '<div class="w-full max-w-6xl mx-auto flex-1 min-h-0 rounded-2xl overflow-hidden border border-white/15 bg-black relative">' +
      /* pas de sandbox ici : plusieurs fournisseurs (vidlink, vidsrc) refusent
         de lire et affichent « please disable sandbox ». Les popups sont tués
         autrement : le relais /ad injecte un garde dans la page du lecteur,
         et le mode isolation (bouton) remet le sandbox pour qui le veut. */
      '<iframe id="kpEmbedFrame" allow="autoplay; fullscreen; encrypted-media; picture-in-picture" allowfullscreen referrerpolicy="no-referrer" class="w-full h-full border-0"></iframe>' +
      '<div id="kpEmbedStatus" class="absolute inset-0 hidden flex-col items-center justify-center gap-3 bg-black/85 text-center px-6"></div>' +
      "</div>" +
      '<div class="w-full max-w-6xl mx-auto mt-2 flex flex-wrap items-center gap-3 font-mono text-[11px] text-steel">' +
      '<span>Écran noir ?</span>' +
      '<a id="kpEmbedDdg" target="_blank" rel="noopener" class="text-sapphire-ice hover:underline">DuckDuckGo ↗</a>' +
      '<a id="kpEmbedBrave" target="_blank" rel="noopener" class="text-sapphire-ice hover:underline">Brave ↗</a>' +
      '<a id="kpEmbedGoogle" target="_blank" rel="noopener" class="text-sapphire-ice hover:underline">Google ↗</a>' +
      '<button id="kpEmbedNext" class="px-2.5 py-1 rounded-lg btn-glass text-white">source suivante</button>' +
      '<input id="kpEmbedManual" placeholder="tt0000000" class="w-28 px-2 py-1 rounded-lg bg-obsidian/80 border border-white/10 text-white" />' +
      '<button id="kpEmbedManualGo" class="px-2.5 py-1 rounded-lg btn-glass text-sapphire-ice">charger</button>' +
      '<span class="ml-auto">Bascule de source si le fournisseur est down.</span></div>';
    document.body.appendChild(overlay);

    var sel = overlay.querySelector("#kpEmbedProvider");
    sel.innerHTML = PROVIDERS.map(function (p) {
      return '<option value="' + p.id + '"' + (p.id === provider ? " selected" : "") + ">" + p.name + "</option>";
    }).join("");
    sel.addEventListener("change", function () {
      provider = sel.value;
      localStorage.setItem("kp_provider_v1", provider);
      if (currentMovie) load(currentMovie);
    });

    overlay.querySelector("#kpEmbedClose").addEventListener("click", closeEmbed);
    overlay.querySelector("#kpEmbedTab").addEventListener("click", function () {
      var src = overlay.querySelector("#kpEmbedFrame").src;
      if (src && src !== "about:blank") window.open(src, "_blank", "noopener");
    });
    overlay.querySelector("#kpEmbedProxy").addEventListener("click", function () {
      useUv = !useUv;
      overlay.querySelector("#kpEmbedProxy").classList.toggle("nav-pill-active", useUv);
      if (currentMovie) load(currentMovie);
    });

    var abBtn = overlay.querySelector("#kpEmbedAdblock");
    function paintAdblock() {
      abBtn.classList.toggle("nav-pill-active", adblock);
      abBtn.title = adblock
        ? "Anti-pub actif : relais /ad (peut casser les lecteurs Next.js comme vidlink)"
        : "Anti-pub desactive : lecture directe chez le fournisseur";
    }
    paintAdblock();
    abBtn.addEventListener("click", function () {
      adblock = !adblock;
      localStorage.setItem("kp_adblock_v1", adblock ? "1" : "0");
      paintAdblock();
      if (currentMovie) load(currentMovie);
    });

    overlay.querySelector("#kpEmbedStrict").addEventListener("click", function () {
      strictGuard = !strictGuard;
      localStorage.setItem("kp_embed_strict", strictGuard ? "1" : "0");
      applyGuard();
      if (currentMovie) load(currentMovie);
    });
    applyGuard();

    overlay.querySelector("#kpEmbedNext").addEventListener("click", function () {
      var idx = PROVIDERS.findIndex(function (x) { return x.id === provider; });
      provider = PROVIDERS[(idx + 1) % PROVIDERS.length].id;
      localStorage.setItem("kp_provider_v1", provider);
      sel.value = provider;
      if (currentMovie) load(currentMovie);
    });

    overlay.querySelector("#kpEmbedManualGo").addEventListener("click", function () {
      var v = (overlay.querySelector("#kpEmbedManual").value || "").trim();
      if (!/^tt\d{5,}$/.test(v)) {
        status('<div class="font-mono text-xs text-amber-300">Format attendu : tt1234567</div>');
        setTimeout(clearStatus, 2200);
        return;
      }
      if (!currentMovie) return;
      currentMovie.imdb = v;
      try { localStorage.setItem("kp_imdb_" + currentMovie.id, v); } catch (e) {}
      load(currentMovie);
    });

    return overlay;
  }

  var useUv = false;
  var embedWatch = null;

  function status(html) {
    var s = overlay.querySelector("#kpEmbedStatus");
    s.innerHTML = html;
    s.classList.remove("hidden");
    s.classList.add("flex");
  }
  function clearStatus() {
    var s = overlay.querySelector("#kpEmbedStatus");
    s.classList.add("hidden");
    s.classList.remove("flex");
  }

  async function resolveImdb(m) {
    if (m.imdb) return m.imdb;
    if (imdbCache[m.id]) return imdbCache[m.id];
    var key = "kp_imdb_" + m.id;
    try {
      var hit = localStorage.getItem(key);
      if (hit) { imdbCache[m.id] = hit; return hit; }
    } catch (e) {}
    try {
      var q = encodeURIComponent(m.title + " " + (m.year || ""));
      var res = await fetch("https://v2.sg.media-imdb.com/suggestion/x/" + q + ".json", { cache: "no-store" });
      var data = await res.json();
      var list = (data && data.d) || [];
      var best = list.find(function (x) {
        return x.id && x.id.indexOf("tt") === 0 && (!x.y || Math.abs((x.y || 0) - (m.year || 0)) <= 1);
      }) || list.find(function (x) { return x.id && x.id.indexOf("tt") === 0; });
      if (best) {
        try { localStorage.setItem(key, best.id); } catch (e) {}
        imdbCache[m.id] = best.id;
        return best.id;
      }
    } catch (e) {}
    return null;
  }

  async function load(m) {
    currentMovie = m;
    overlay.querySelector("#kpEmbedTitle").textContent = m.title + " (" + (m.year || "") + ")";
    overlay.querySelector("#kpEmbedMeta").textContent = "résolution…";
    status('<div class="font-mono text-xs text-sapphire-ice">Résolution IMDb…</div>');

    var imdb = await resolveImdb(m);
    if (!imdb) {
      overlay.querySelector("#kpEmbedMeta").textContent = "aucune correspondance";
      status('<div class="font-display font-bold text-lg text-white">Source introuvable</div>' +
        '<div class="font-mono text-xs text-steel">Titre non résolu sur IMDb. Les moteurs de recherche ci-dessous restent ouverts.</div>');
      return;
    }

    var p = PROVIDERS.find(function (x) { return x.id === provider; }) || PROVIDERS[0];
    var url = p.url(imdb);
    var final = url;

    if (useUv && typeof proxyUrlFor === "function") {
      try {
        final = proxyUrlFor(url);
      } catch (e) {
        status('<div class="font-mono text-xs text-amber-300">Relais indisponible : ' + esc(e.message) + "</div>");
      }
    } else if (adblock && relayBase() && await relaySupportsAd()) {
      final = relayBase() + "/ad?u=" + encodeURIComponent(url);
    }

    overlay.querySelector("#kpEmbedMeta").textContent = p.name + " • " + imdb + (useUv ? " • UV" : "");
    applyGuard();
    overlay.querySelector("#kpEmbedFrame").src = final;
    if (embedWatch) clearTimeout(embedWatch);
    embedWatch = setTimeout(function () {
      if (!overlay.classList.contains("hidden")) {
        status('<div class="font-display font-bold text-base text-white">Toujours noir ?</div>' +
          '<div class="font-mono text-xs text-steel">Ce fournisseur bloque parfois certains titres.<br/>Si anti-pub est actif, coupe-le : /ad casse les lecteurs Next.js.<br/>Sinon : <b class="text-white">source suivante</b> en bas, ou colle l\'ID IMDb exact.</div>');
      }
    }, 14000);

    var q = encodeURIComponent(m.title + " " + (m.year || "") + " streaming");
    overlay.querySelector("#kpEmbedDdg").href = "https://duckduckgo.com/?q=" + q;
    overlay.querySelector("#kpEmbedBrave").href = "https://search.brave.com/search?q=" + q;
    overlay.querySelector("#kpEmbedGoogle").href = "https://www.google.com/search?q=" + q;

    setTimeout(clearStatus, 1500);
  }

  function openEmbed(id) {
    var list = getVisibleMovies();
    var m = list.find(function (x) { return x.id === id; });
    if (!m) return;
    var ov = buildOverlay();
    ov.classList.remove("hidden");
    load(m);
  }

  function closeEmbed() {
    if (!overlay) return;
    if (embedWatch) { clearTimeout(embedWatch); embedWatch = null; }
    overlay.querySelector("#kpEmbedFrame").src = "about:blank";
    overlay.classList.add("hidden");
    currentMovie = null;
  }

  window.kpOpenEmbed = openEmbed;
  window.kpCloseEmbed = closeEmbed;

  /* ------------------------------------------------------ player override -- */

  var original = window.openCinemaPlayer;
  window.openCinemaPlayer = function (id, resumeSec) {
    var list = (typeof getVisibleMovies === "function") ? getVisibleMovies() : [];
    var m = list.find(function (x) { return x.id === id; });
    if (!m) return;
    if (m.mode === "embed" || m.isRecent) return openEmbed(id);
    if (typeof original === "function") return original.call(window, id, resumeSec || 0);
  };

  /* ------------------------------------------------------------ catalogue -- */

  function posterCardHTML(m) {
    var meta = [m.year, m.quality || (m.mins ? m.mins + " min" : "")].filter(Boolean).join(" · ");
    return '<div class="poster-card" onclick=\'openCinemaPlayer(' + JSON.stringify(m.id) + ')\'>' +
      '<img src="' + esc(m.poster) + '" alt="" loading="lazy" data-fb="' + esc(m.posterFb || "") + '" data-fb2="' + esc(m.posterFb2 || "") + '" onerror="var f=this.dataset.fb;if(f){this.dataset.fb=this.dataset.fb2||\'\';this.src=f;}else{this.onerror=null;}" />' +
      '<div class="absolute inset-0 bg-gradient-to-t from-obsidian via-obsidian/10 to-transparent"></div>' +
      '<div class="absolute top-2 right-2 px-1.5 py-0.5 rounded-md bg-obsidian/80 border border-white/15 font-mono text-[10px] text-sapphire-ice">' +
        esc(m.rating || "HD") + "</div>" +
      '<div class="absolute inset-x-0 bottom-0 p-2.5 space-y-0.5">' +
        '<div class="font-display font-bold text-xs text-white leading-tight line-clamp-2">' + esc(m.title) + "</div>" +
        '<div class="font-mono text-[10px] text-steel truncate">' + esc(meta) + "</div>" +
      "</div></div>";
  }

  window.renderCinemaFilters = function () {
    var pills = ["Tous", "Nouveautés", "Tendances", "Sci-Fi", "Animation", "Action", "Horreur", "Classiques", "Ma Liste"];
    if (typeof isDevAccess === "function" && isDevAccess()) pills.push("🔒 Coffre Privé");
    var el = document.getElementById("cinemaFilterPills");
    if (!el) return;
    el.innerHTML = pills.map(function (p) {
      return '<button onclick="cinemaFilter=' + JSON.stringify(p) + '; renderCinemaFilters(); renderCinemaCatalog()" class="shrink-0 px-3.5 py-1.5 rounded-full text-xs font-medium transition-all ' +
        (cinemaFilter === p ? "nav-pill-active text-white" : "btn-glass text-steel hover:text-white") + '">' + p + "</button>";
    }).join("");
  };

  window.renderCinemaCatalog = function () {
    var container = document.getElementById("cinemaCatalog");
    if (!container) return;
    var all = getVisibleMovies();

    if (cinemaFilter !== "Tous") {
      var playlist = null;
      try {
        if (cinemaFilter.indexOf("Playlist : ") === 0) {
          playlist = (customPlaylists || []).find(function (p) { return "Playlist : " + p.name === cinemaFilter; });
        }
      } catch (e) {}
      var filtered = all.filter(function (m) {
        if (playlist) return playlist.ids.indexOf(m.id) !== -1;
        if (cinemaFilter === "Ma Liste") return watchlist.indexOf(m.id) !== -1;
        if (cinemaFilter === "🔒 Coffre Privé") return m.isOwner;
        return (m.genres || []).indexOf(cinemaFilter) !== -1;
      });
      container.innerHTML =
        '<div class="space-y-4"><h2 class="font-display font-bold text-2xl text-white">' + cinemaFilter +
        ' <span class="font-mono text-xs text-steel ml-2">(' + filtered.length + ")</span></h2>" +
        '<div class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 lg:grid-cols-6 gap-4">' +
        (filtered.length ? filtered.map(posterCardHTML).join("") : '<div class="col-span-full py-10 text-center text-steel text-sm">Aucun film dans cette catégorie.</div>') +
        "</div></div>";
      return;
    }

    var recent = all.filter(function (m) { return (m.genres || []).indexOf("Nouveautés") !== -1; })
      .sort(function (a, b) { return (b.year || 0) - (a.year || 0); });

    var resume = [];
    try {
      resume = (continueWatching || []).map(function (c) {
        var m = all.find(function (x) { return x.id === c.id; });
        return m ? { m: m, t: c.t, d: c.d } : null;
      }).filter(Boolean);
    } catch (e) {}

    var rowHTML = function (title, items, wide) {
      if (!items.length) return "";
      return '<div class="space-y-3"><h2 class="font-display font-bold text-xl text-white">' + title + "</h2>" +
        '<div class="flex gap-4 overflow-x-auto no-scrollbar pb-2">' +
        items.map(function (m) {
          return '<div class="shrink-0 ' + (wide ? "w-[240px]" : "w-[150px] sm:w-[176px]") + '">' + posterCardHTML(m) + "</div>";
        }).join("") + "</div></div>";
    };

    container.innerHTML =
      (resume.length
        ? '<div class="space-y-3"><h2 class="font-display font-bold text-xl text-white">Reprendre</h2><div class="flex gap-4 overflow-x-auto no-scrollbar pb-2">' +
          resume.map(function (x) {
            var pct = Math.min(98, Math.max(5, Math.round((x.t / (x.d || 600)) * 100)));
            return '<div onclick="openCinemaPlayer(' + JSON.stringify(x.m.id) + "," + Math.floor(x.t) + ')" class="poster-card shrink-0 w-64 aspect-video cursor-pointer">' +
              '<img src="' + (x.m.backdrop || x.m.poster) + '" class="absolute inset-0 w-full h-full object-cover opacity-75" />' +
              '<div class="absolute inset-0 bg-gradient-to-t from-obsidian via-obsidian/30 to-transparent"></div>' +
              '<div class="absolute inset-x-0 bottom-0 p-3"><div class="font-display font-bold text-xs text-white truncate mb-1">' + esc(x.m.title) + "</div>" +
              '<div class="h-1 bg-white/20 rounded-full overflow-hidden"><div class="h-full bg-sapphire-glow" style="width:' + pct + '%"></div></div></div></div>';
          }).join("") + "</div></div>"
        : "") +
      rowHTML("🔥 Nouveautés 2025 – 2026", recent) +
      rowHTML("Sci-Fi & Cyber Noir", all.filter(function (m) { return (m.genres || []).indexOf("Sci-Fi") !== -1; })) +
      rowHTML("Animation 4K", all.filter(function (m) { return (m.genres || []).indexOf("Animation") !== -1; })) +
      rowHTML("Classiques restaurés", all.filter(function (m) { return (m.genres || []).indexOf("Classiques") !== -1; }));
  };

  document.addEventListener("keydown", function (e) {
    if (e.key !== "Escape") return;
    if (overlay && !overlay.classList.contains("hidden")) {
      e.stopPropagation();
      closeEmbed();
    }
  }, true);

  /* ------------------------------------------------------------------ boot -- */

  function refresh() {
    injectMovies();
    try {
      if (typeof renderCinemaFilters === "function") renderCinemaFilters();
      if (typeof renderCinemaCatalog === "function") renderCinemaCatalog();
      if (typeof renderHero === "function") renderHero();
    } catch (e) {}
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", refresh);
  else refresh();
})();
