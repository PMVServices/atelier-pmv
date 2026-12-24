// Devis envoyés (demande du 24/12/2026) : une carte du Planning restée dans « Devis à taper » passe dans « Devis envoyé » quand les mails
// envoyés de Thunderbird contiennent, pour son numéro (ex. DE7811), un message dont le sujet dit « Offre de prix … DE7811 » ET une pièce
// jointe dont le nom contient DE7811. À lancer une fois par jour sur le PC où Thunderbird garde les envois.
//   node scripts/devis-envoyes.js               → essai à blanc : montre les cartes qui bougeraient, ne modifie RIEN
//   node scripts/devis-envoyes.js --appliquer   → déplace les cartes
// Lecture seule du côté des mails ; rien n'en sort du PC. Le programme ne garde que les numéros DE et les dates des offres trouvées
// (~/.pmv-devis-envoyes.json) et note ses déplacements dans ~/pmv-devis-envoyes.log. La base demande la connexion de ce PC (connexion.js).
// Autre dossier d'envois : variable d'environnement PMV_DOSSIER_ENVOIS (chemin du fichier).
const fs = require("fs");
const os = require("os");
const path = require("path");

const ETAT = process.env.PMV_DEVIS_ETAT || path.join(os.homedir(), ".pmv-devis-envoyes.json");
const JOURNAL = process.env.PMV_DEVIS_JOURNAL || path.join(os.homedir(), "pmv-devis-envoyes.log");
const COLONNE_A_TAPER = "Devis";
const MARGE_JOURS = 7; // un mail bien plus ancien que la carte concerne un autre travail (numéro repris)
const NOMS_ENVOIS = /^(outbox|sent|sent items|sent messages|envoy[eé]s|[eé]l[eé]ments envoy[eé]s|messages envoy[eé]s)$/i;

// ── le fichier des envois ──
function trouverEnvois() {
  if (process.env.PMV_DOSSIER_ENVOIS) return process.env.PMV_DOSSIER_ENVOIS;
  const racine = path.join(process.env.APPDATA || path.join(os.homedir(), "AppData", "Roaming"), "Thunderbird", "Profiles");
  const trouves = [];
  const parcourir = (d, profondeur) => {
    let entrees = [];
    try { entrees = fs.readdirSync(d, {withFileTypes: true}); } catch (e) { return; }
    for (const e of entrees) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) { if (profondeur < 4) parcourir(p, profondeur + 1); }
      else if (NOMS_ENVOIS.test(e.name)) trouves.push({p, date: fs.statSync(p).mtimeMs});
    }
  };
  let profils = [];
  try { profils = fs.readdirSync(racine); } catch (e) { /* pas de Thunderbird */ }
  profils.forEach((n) => parcourir(path.join(racine, n, "ImapMail"), 0));
  trouves.sort((a, b) => b.date - a.date);
  if (!trouves.length) throw new Error("Dossier des messages envoyés de Thunderbird introuvable sur ce PC.");
  return trouves[0].p;
}

// ── lecture des messages ──
const lireOctets = (fd, debut, longueur) => { const b = Buffer.alloc(longueur); const n = fs.readSync(fd, b, 0, longueur, debut); return b.subarray(0, n); };
// positions des débuts de message : une ligne « From … » suivie d'une ligne d'en-tête (une phrase « From … » dans un texte n'en est pas une)
function debutsDeMessages(fd, depuis, fin, bloc = 8 * 1024 * 1024) {
  const debuts = [], chevauche = 2048;
  for (let pos = depuis; pos < fin; pos += bloc) {
    const a = Math.max(depuis, pos - 1), b = lireOctets(fd, a, Math.min(fin - a, bloc + chevauche));
    let i = a === depuis && b.subarray(0, 5).toString("latin1") === "From " ? 0 : -1;
    if (i < 0) { i = b.indexOf("\nFrom "); if (i >= 0) i++; }
    while (i >= 0 && a + i < pos + bloc) {
      const finLigne = b.indexOf(10, i);
      if (finLigne >= 0 && /^[A-Za-z][A-Za-z0-9-]*:/.test(b.toString("latin1", finLigne + 1, finLigne + 80))) debuts.push(a + i);
      const j = b.indexOf("\nFrom ", i + 1);
      i = j < 0 ? -1 : j + 1;
    }
  }
  return [...new Set(debuts)].sort((x, y) => x - y);
}
const decoder = (octets, jeu) => { try { return new TextDecoder(jeu.toLowerCase()).decode(octets); } catch (e) { return octets.toString("latin1"); } };
const texteBrut = (s) => { const b = Buffer.from(s, "latin1"), u = b.toString("utf8"); return u.includes("\ufffd") ? b.toString("latin1") : u; };
// « =?UTF-8?Q?Offre_de_prix?= » → « Offre de prix »
function decoderEntete(s) {
  return texteBrut(String(s || "")).replace(/\?=\s+=\?/g, "?==?").replace(/=\?([^?*]+)(?:\*[^?]*)?\?([bq])\?([^?]*)\?=/gi, (m, jeu, mode, corps) => {
    const octets = mode.toLowerCase() === "b" ? Buffer.from(corps, "base64")
      : Buffer.from(corps.replace(/_/g, " ").replace(/=([0-9a-f]{2})/gi, (x, h) => String.fromCharCode(parseInt(h, 16))), "latin1");
    return decoder(octets, jeu);
  });
}
const deplier = (s) => s.replace(/\r?\n[ \t]+/g, " ");
const entete = (tetes, nom) => { const m = new RegExp("^" + nom + ":[ \\t]*(.*)$", "im").exec(tetes); return m ? m[1].trim() : ""; };
// noms des pièces jointes (formes simple, encodée et découpée en morceaux)
function piecesJointes(message) {
  const noms = new Set();
  const lignes = deplier(message).match(/^Content-(?:Type|Disposition):.*$/gim) || [];
  for (const l of lignes) {
    const morceaux = {};
    const re = /;\s*(filename|name)(\*(\d+))?(\*)?\s*=\s*("(?:[^"\\]|\\.)*"|[^;\r\n]*)/gi;
    let m;
    while ((m = re.exec(l))) {
      const cle = m[1].toLowerCase();
      (morceaux[cle] = morceaux[cle] || []).push({rang: Number(m[3] || 0), code: !!m[4], v: m[5].trim().replace(/^"|"$/g, "")});
    }
    Object.values(morceaux).forEach((liste) => {
      liste.sort((a, b) => a.rang - b.rang);
      let v = liste.map((x) => x.v).join("");
      if (liste.some((x) => x.code)) v = texteBrut(v.replace(/^[^']*'[^']*'/, "").replace(/%([0-9a-f]{2})/gi, (x, h) => String.fromCharCode(parseInt(h, 16))));
      else v = decoderEntete(v);
      if (v) noms.add(v);
    });
  }
  return [...noms];
}

// ── la règle ──
const sansAccents = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "");
const numeroDE = (de) => { const m = /(?<![a-z])de\s*[-_.°]?\s*(\d{3,6})(?!\d)/i.exec(String(de || "")); return m ? m[1] : null; };
const numerosDans = (s) => { const r = new Set(); const re = /(?<![a-z])de[\s\-_.°]{0,3}(\d{3,6})(?!\d)/gi; let m; while ((m = re.exec(sansAccents(s)))) r.add(m[1]); return r; };
const estOffre = (sujet) => /offre\s+de\s+prix/i.test(sansAccents(sujet));
// numéros pour lesquels le message vaut « devis envoyé » : dans le sujet ET dans le nom d'une pièce jointe
function numerosEnvoyes(sujet, pieces) {
  if (!estOffre(sujet)) return [];
  const dansPieces = new Set(pieces.flatMap((p) => [...numerosDans(p)]));
  return [...numerosDans(sujet)].filter((n) => dansPieces.has(n));
}

// lit les offres ajoutées depuis « depuis » ; seuls les sujets sont lus, et le reste du message uniquement pour une offre de prix
function lireOffres(fichier, depuis = 0, bloc) {
  const fd = fs.openSync(fichier, "r");
  try {
    const fin = fs.fstatSync(fd).size, debuts = debutsDeMessages(fd, depuis, fin, bloc), offres = [];
    let messages = 0, sujets = 0;
    debuts.forEach((d, i) => {
      const suivant = i + 1 < debuts.length ? debuts[i + 1] : fin;
      messages++;
      const tete = lireOctets(fd, d, Math.min(suivant - d, 64 * 1024)).toString("latin1");
      const tetes = deplier(tete.split(/\r?\n\r?\n/)[0]);
      const sujet = decoderEntete(entete(tetes, "Subject"));
      if (!estOffre(sujet)) return;
      sujets++;
      const date = new Date(entete(tetes, "Date"));
      const corps = lireOctets(fd, d, Math.min(suivant - d, 80 * 1024 * 1024)).toString("latin1");
      const le = isNaN(date) ? null : date.toISOString().slice(0, 10);
      numerosEnvoyes(sujet, piecesJointes(corps)).forEach((n) => offres.push({n, le}));
    });
    // reprise au début du dernier message : s'il était en cours d'écriture, il sera relu en entier
    return {offres, messages, sujets, reprise: debuts.length ? debuts[debuts.length - 1] : depuis};
  } finally { fs.closeSync(fd); }
}
// les derniers octets lus : s'ils ont changé, Thunderbird a réécrit le fichier (compactage) et il faut tout relire
function empreinte(fichier, position) {
  const fd = fs.openSync(fichier, "r");
  try { return lireOctets(fd, Math.max(0, position - 96), Math.min(96, position)).toString("base64"); } finally { fs.closeSync(fd); }
}

// ── quelles cartes déplacer ──
function aDeplacer(cartes, offres, deplacees) {
  return cartes.map((c) => {
    const n = numeroDE(c.de);
    if (!n) return null;
    const limite = c.cree ? new Date(new Date(c.cree).getTime() - MARGE_JOURS * 86400000).toISOString().slice(0, 10) : "";
    const le = offres.filter((o) => o.n === n && o.le && o.le >= limite).map((o) => o.le).sort().pop();
    // une carte remise à la main dans « Devis à taper » n'est pas redéplacée par le même mail
    return le && !(deplacees[c.id] && deplacees[c.id] >= le) ? {...c, le} : null;
  }).filter(Boolean);
}

async function chercher({fichier, etat, api, appliquer, bloc}) {
  const taille = fs.statSync(fichier).size;
  const suite = etat.fichier === fichier && etat.position > 0 && etat.position <= taille && empreinte(fichier, etat.position) === etat.empreinte;
  const lu = lireOffres(fichier, suite ? etat.position : 0, bloc);
  const connues = new Map((etat.fichier === fichier ? etat.offres || [] : []).concat(lu.offres).map((o) => [o.n + "|" + o.le, o]));
  const offres = [...connues.values()], deplacees = {...(etat.deplacees || {})};
  const cible = await api.colonneEnvoye();
  const cartes = await api.cartesATaper();
  const trouvees = aDeplacer(cartes, offres, deplacees), faites = [];
  if (appliquer) {
    for (const c of trouvees) if (await api.deplacer(c, cible)) { deplacees[c.id] = c.le; faites.push(c); }
  }
  return {cartes, trouvees, faites, lu, suite, etat: {fichier, position: lu.reprise, empreinte: empreinte(fichier, lu.reprise), offres, deplacees}};
}

// ── la base ──
function apiBase() {
  const connexion = require("./connexion");
  let jeton = null;
  const rest = async (chemin, options = {}) => {
    jeton = jeton || (await connexion.entetes());
    const r = await fetch(connexion.URL_ + "/rest/v1/" + chemin, {...options, headers: {...jeton, ...(options.headers || {})}});
    if (!r.ok) throw new Error("Base : " + r.status + " sur " + chemin.split("?")[0]);
    return r.status === 204 ? [] : r.json().catch(() => []);
  };
  const reglage = async (cle) => { const d = await rest("parametres_app?select=valeur&cle=eq." + cle); return d[0] && d[0].valeur ? JSON.parse(d[0].valeur) : null; };
  return {
    async colonneEnvoye() {
      const cfg = await reglage("config_fiches");
      const c = ((cfg && cfg.statuts) || []).find((s) => /devis\s+envoy/i.test(sansAccents(s.label)));
      if (!c) throw new Error("Colonne « Devis envoyé » introuvable dans le Planning.");
      return c.id;
    },
    async cartesATaper() {
      const fiches = await rest("fiches?select=id,de,client,created_at&statut_chantier=eq." + COLONNE_A_TAPER);
      const libres = (await reglage("planning_libre")) || [];
      return fiches.map((f) => ({id: f.id, de: f.de, client: f.client, cree: f.created_at, libre: false}))
        .concat(libres.filter((e) => e.statut === COLONNE_A_TAPER).map((e) => ({id: e.id, de: e.de, client: e.client, cree: e.cree, libre: true})));
    },
    async deplacer(carte, cible) {
      const ecrire = (chemin, methode, corps, prefer) => rest(chemin, {method: methode, headers: {"Content-Type": "application/json", Prefer: prefer}, body: JSON.stringify(corps)});
      if (carte.libre) {
        const liste = (await reglage("planning_libre")) || [];
        const e = liste.find((x) => x.id === carte.id && x.statut === COLONNE_A_TAPER);
        if (!e) return false;
        e.statut = cible;
        await ecrire("parametres_app?on_conflict=cle", "POST", [{cle: "planning_libre", valeur: JSON.stringify(liste)}], "resolution=merge-duplicates,return=representation");
        return true;
      }
      // seulement si la carte est toujours dans « Devis à taper »
      const d = await ecrire("fiches?id=eq." + carte.id + "&statut_chantier=eq." + COLONNE_A_TAPER, "PATCH", {statut_chantier: cible}, "return=representation");
      return Array.isArray(d) && d.length > 0;
    },
  };
}

module.exports = {trouverEnvois, debutsDeMessages, lireOffres, piecesJointes, decoderEntete, numerosEnvoyes, numeroDE, aDeplacer, chercher};

if (require.main === module) {
  (async () => {
    const appliquer = process.argv.includes("--appliquer");
    const fichier = trouverEnvois();
    let etat = {};
    try { etat = JSON.parse(fs.readFileSync(ETAT, "utf8")); } catch (e) { /* premier passage */ }
    const r = await chercher({fichier, etat, api: apiBase(), appliquer});
    const lignes = (appliquer ? r.faites : r.trouvees).map((c) => c.de + " — " + (c.client || "?") + " (offre envoyée le " + c.le.split("-").reverse().join("/") + ")");
    console.log((r.suite ? "Nouveaux envois lus : " : "Envois lus : ") + r.lu.messages + " messages, dont " + r.lu.sujets + " « Offre de prix ».");
    console.log("Cartes dans « Devis à taper » : " + r.cartes.length + ". " + (appliquer ? "Déplacées" : "À déplacer (essai, rien n'est modifié)") + " : " + lignes.length + ".");
    lignes.forEach((l) => console.log("  - " + l));
    if (appliquer) {
      fs.writeFileSync(ETAT, JSON.stringify(r.etat));
      if (lignes.length) fs.appendFileSync(JOURNAL, lignes.map((l) => new Date().toISOString().slice(0, 10) + " « Devis envoyé » : " + l + "\n").join(""));
    }
  })().catch((e) => {
    console.error("Erreur : " + e.message);
    // passage automatique : personne ne regarde l'écran, la panne est notée dans le journal
    if (process.argv.includes("--appliquer")) { try { fs.appendFileSync(JOURNAL, new Date().toISOString().slice(0, 10) + " Erreur : " + e.message + "\n"); } catch (x) { /* journal inaccessible */ } }
    process.exit(1);
  });
}
