// Fiche d'aide au devis (demande du 28/12/2026) : ce qu'il faut avoir sous les yeux pour taper un devis, tiré de la fiche atelier, des pièces et de Google Agenda.
// Contenu et calculs seulement (testés dans aideDevisCalcul.test.js) ; l'écran, en gros pour taper le devis à côté, est AideDevis.js. Rien n'est écrit dans la base ni dans Google.
import {sousParties} from "./sousParties";
import {cleNr, cleNrJust} from "./etapeNr";
import {controlePortee} from "./tolerances";
import {controleVibration} from "./vibrations";
import {messageSeuil} from "./seuils";
import {echeanceDe} from "./delai";
import {valeursSansMoteur} from "./demandesFiche";
import {avecCles} from "./suiviPieces";
import {champVisiblePdf} from "./pdfUtils";
import {autresNumeros} from "./heuresChantier";

const txt = (x) => String(x == null ? "" : x).trim();
const rempli = (x) => txt(x) !== "";
const sansAutre = (x) => (x.indexOf("Autre:") === 0 ? x.slice(6).trim() || "Autre" : x);
const jjmmaaaa = (iso) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(txt(iso)); return m ? m[3] + "/" + m[2] + "/" + m[1] : txt(iso); };

// ── le N° de DE dans un texte libre ──
// « DE7544 » est retrouvé aussi écrit « DE 7544 » ou « de-7544 », mais pas dans « DE75440 » ni dans un « 7544 » tout seul
const DECOUPE_DE = /^([A-Za-z]{2})\s*-?\s*(\d+)$/;
export function termesDE(de) {
  const t = txt(de), m = DECOUPE_DE.exec(t);
  if (!/\d/.test(t)) return [];
  return m ? [m[1].toUpperCase() + m[2], m[2]] : [t];
}
export function motifDE(de) {
  const t = txt(de), m = DECOUPE_DE.exec(t);
  const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp("(^|[^A-Za-z0-9])" + (m ? m[1] + "\\s*-?\\s*" + m[2] : esc(t)) + "(?![0-9])", "i");
}

// ── temps passé ──
export const MAX_HEURES = 12; // au-delà : événement sur plusieurs jours, pas compté
export function texteHeures(h) {
  const m = Math.round((h || 0) * 60), H = Math.floor(m / 60), M = m % 60;
  return H + " h" + (M ? " " + String(M).padStart(2, "0") : "");
}
// evenements : [{id, agendaId, agenda, titre, description, debut, fin, journee}] ; hors : agendas décochés.
// Un agenda = un technicien. Deux personnes pendant 2 h = 4 h. Ne sont pas comptés : à venir, journée entière, plus de 12 h.
// Un événement qui porte plusieurs numéros partage son temps à parts égales entre eux, comme le Google Sheets (demande du 31/12/2026) :
// « duree » est la durée de l'événement, « heures » la part de ce DE.
export function compterTemps(evenements, {de, maintenant = new Date(), hors = []} = {}) {
  const motif = motifDE(de), vus = new Set(), lignes = [];
  if (termesDE(de).length) (evenements || []).forEach((e) => {
    const cle = e.agendaId + "|" + e.id;
    if (vus.has(cle) || !motif.test(txt(e.titre) + "\n" + txt(e.description))) return;
    vus.add(cle);
    const h = e.journee ? 0 : (new Date(e.fin) - new Date(e.debut)) / 3600000;
    const etat = e.journee ? "journee" : h > MAX_HEURES ? "long" : new Date(e.fin) > maintenant ? "prevu" : "compte";
    const autresDE = autresNumeros(e, de), duree = h > 0 ? h : 0;
    lignes.push({...e, duree, autresDE, heures: duree / (1 + autresDE.length), etat});
  });
  lignes.sort((a, b) => txt(a.debut).localeCompare(txt(b.debut)) || txt(a.agenda).localeCompare(txt(b.agenda), "fr"));
  const parId = new Map();
  lignes.forEach((l) => {
    const a = parId.get(l.agendaId) || {id: l.agendaId, nom: l.agenda, heures: 0, prevues: 0, nb: 0, nonComptes: 0, hors: hors.includes(l.agendaId)};
    a.nb++;
    if (l.etat === "compte") a.heures += l.heures;
    if (l.etat === "prevu") a.prevues += l.heures;
    if (l.etat === "journee" || l.etat === "long") a.nonComptes++; // on a été dessus : à dire même si les heures ne sont pas comptées
    parId.set(l.agendaId, a);
  });
  const agendas = [...parId.values()].sort((a, b) => txt(a.nom).localeCompare(txt(b.nom), "fr"));
  const somme = (k) => agendas.filter((a) => !a.hors).reduce((s, a) => s + a[k], 0);
  return {lignes: lignes.map((l) => ({...l, hors: hors.includes(l.agendaId)})), agendas, total: somme("heures"), prevues: somme("prevues")};
}

// ── lecture d'une case de fiche ──
function joints(val) {
  try {
    const l = JSON.parse(val);
    return (Array.isArray(l) ? l : []).map((x) => (x.type === "VA" || x.type === "VS" ? x.type + (x.int || "?") : (x.int || "?") + "x" + (x.ext || "?") + "x" + (x.ep || "?") + " " + (x.type === "Double" ? "DL" : "SL"))).join(", ");
  } catch (e) { return txt(val); }
}
export function valeurLisible(c, v) {
  let x = txt(v[c.id]);
  if (!x) return "";
  if (c.type === "joints") return joints(x);
  if (c.type === "date") return jjmmaaaa(x);
  if (c.type === "fait") return x === "Oui" ? "Fait" : x;
  if (c.type === "ohm") return x.split("_").filter(Boolean).join(" ");
  x = c.type === "technicien" ? x.split(",").map((t) => sansAutre(t.trim())).join(", ") : sansAutre(x);
  return c.unite ? x + " " + ((c.unitesChoix && v[c.id + "__unite"]) || c.unite) : x;
}

const PAS_AFFICHES = ["info", "conseil", "titre", "illustration", "photo", "photo_skf", "photo_requise", "materiel_liste"];
// champs visibles des étapes, sans les parties « non réalisables » (rendues à part, avec leur justification)
export function lireFiche(v, champs, etapes) {
  const cases = [], nonRealisables = [], vus = new Set();
  (etapes || []).forEach((etape) => {
    const cs = (champs || {})[etape] || [];
    if (v[cleNr(etape)] === "Oui") { nonRealisables.push({titre: etape, justification: txt(v[cleNrJust(etape)])}); return; }
    const sp = sousParties(etape, cs, v, (c) => champVisiblePdf(c, v));
    sp.liste.filter((s) => s.nr).forEach((s) => nonRealisables.push({titre: etape + " — " + s.titre, justification: s.justification}));
    cs.forEach((c) => {
      if (vus.has(c.id) || sp.nrIds.has(c.id) || !champVisiblePdf(c, v)) return;
      vus.add(c.id);
      cases.push({etape, c});
    });
  });
  return {cases, nonRealisables};
}

// ── ce qui est abîmé : les listes d'état dont la réponse n'est ni « RAS » ni « OK » ──
export const estEtat = (c) => (c.type === "select" || c.type === "choix") && (/^etat_|_etat(_|$)/.test(c.id) || (c.options || []).some((o) => o === "HS" || o === "Marqué"));
const BONS = ["", "RAS", "OK"];

// Cases de l'étape « Entrée » qui ne décrivent pas le matériel
const PAS_MATERIEL = /^(date_entree|client|de|depose_.*|enleve_.*|delai_.*|contact|mail|telephone|materiel_lieu|type_materiel_libre|devis_necessaire|rapport_client|tech_.*|demande_client)$/;
const ETAPES_DESCRIPTION = /^(entr[ée]e|r[ée]ception|description)/i;

// Matériel à changer : pièces de la fiche (enregistrées, puis repérées), listes « matériel » de la fiche et demandes de matériel du même N° de DE
const ETAT_PIECE = {
  Commande: "en commande", Deja_commande: "déjà commandée", Recu: "reçue", Pris_stock: "prise du stock", Stock_traite: "prise du stock",
  Non_renouvele: "prise du stock", Non_renouvele_vu: "prise du stock", Stock_non_renouvele: "prise du stock", Non_commande: "non commandée",
};
const ETAT_DEMANDE = {commande: "en commande", recu: "reçue", non_commande: "non commandée"};
export function listerPieces({enregistrees = [], detectees = [], demandes = [], listes = []}) {
  const out = [];
  const enr = avecCles(enregistrees), cles = new Set(enr.map((r) => r.cle));
  enr.filter((r) => r.statut !== "Ignore").forEach((r) => out.push({designation: txt(r.designation), reference: txt(r.reference), etat: ETAT_PIECE[r.statut] || "à commander", quantite: 1}));
  avecCles(detectees).filter((d) => !cles.has(d.cle)).forEach((d) => out.push({designation: txt(d.designation), reference: txt(d.reference), etat: "repérée sur la fiche", quantite: 1}));
  listes.forEach((x) => out.push({designation: txt(x.designation), reference: txt(x.reference), etat: x.statut === "commander" ? "à commander" : x.statut === "renouveler" ? "à renouveler" : "utilisée", quantite: Number(x.quantite) || 1}));
  demandes.forEach((d) => out.push({designation: txt(d.designation), reference: txt(d.commentaire), etat: (ETAT_DEMANDE[d.statut] || "à commander") + " (demande)", quantite: Number(d.quantite) || 1}));
  return out;
}

const libPresent = (label) => txt(label).replace(/^Présence d['’](un|une)\s+/i, "").replace(/\s*(—\s*)?(présence|présente?)\s*\??$/i, "").replace(/\s*\?$/, "");
const majuscule = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);

// Tout le contenu de l'aide au devis (sauf le temps passé)
export function preparerAide({valeurs, champs, etapes, type, enregistrees, detectees, demandes, commentaires}) {
  const v = valeursSansMoteur(valeurs || {});
  const {cases, nonRealisables} = lireFiche(v, champs, etapes);
  const lib = (c) => txt(c.label) || c.id;
  const ligne = (c) => ({label: lib(c), valeur: valeurLisible(c, v)});
  const lisible = (c) => !PAS_AFFICHES.includes(c.type) && c.type !== "verdict" && rempli(v[c.id]);

  const typeLib = txt(v.type_materiel_libre) || (type === "Autre" ? "Autre matériel" : type || "Moteur");
  const materiel = [];
  cases.filter(({etape, c}) => ETAPES_DESCRIPTION.test(etape) && !PAS_MATERIEL.test(c.id) && c.type !== "technicien" && c.type !== "contact" && c.type !== "client" && lisible(c))
    .forEach(({c}) => materiel.push(ligne(c)));

  // ce qu'il y a sur le matériel, ce qui est neuf, ce qui n'a pas pu être fait, ce qui est hors norme
  const presents = [], neufs = [], impossibles = [], mesures = [], abimes = [], remarques = [];
  const valeurDe = (id) => { const x = cases.find((k) => k.c.id === id); return x ? valeurLisible(x.c, v) : ""; };
  cases.forEach(({etape, c}) => {
    const val = txt(v[c.id]);
    if (c.type === "verdict") { const r = c.verdict(v); if (r && r.ok === false) mesures.push(lib(c) + " : " + r.texte); return; }
    if (!val) return;
    const p = /^(.*?)_?(presence|presente|present)(_[a-z]+)?$/.exec(c.id);
    if (p && (val === "Oui" || val === "Présente")) {
      const sfx = p[3] || "";
      const detail = [valeurDe(p[1] + "_type" + sfx), valeurDe(p[1] + "_dim" + sfx)].filter(Boolean).join(", ");
      presents.push(libPresent(lib(c)) + (detail ? " (" + detail + ")" : ""));
    }
    if (/(neuf|neuve)(_debut)?$/.test(c.id) && val === "Oui") neufs.push(lib(c));
    if (/^essai_(vide|marche)_(avant|apres)(_[a-z]+)?$/.test(c.id) && val === "Non") {
      const pourquoi = valeurDe(c.id + "_pourquoi");
      impossibles.push(lib(c).replace(/ possible$/i, "") + " impossible" + (pourquoi ? " : " + pourquoi : "") + " (" + etape + ")");
    }
    const portee = controlePortee(c.id, val);
    if (portee && portee.hors) mesures.push(lib(c) + " : " + val + " mm — " + portee.message);
    const vib = controleVibration(c.id, val, v);
    if (vib && vib.ok === false) mesures.push(lib(c) + " : " + vib.message);
    const seuil = messageSeuil(c, val);
    if (seuil) mesures.push(lib(c) + " : " + seuil);
    if (/^adx_resultat/.test(c.id) && /douteux|hors tol/i.test(val)) mesures.push(lib(c) + " : " + val);
    if (estEtat(c) && !BONS.includes(val)) abimes.push({label: lib(c), valeur: sansAutre(val)});
    if ((c.type === "textarea" || c.dictee) && c.id !== "demande_client" && !/_pourquoi$/.test(c.id)) remarques.push({label: etape + " · " + lib(c), valeur: val});
  });
  let libres = [];
  try { libres = JSON.parse(v.cases_libres || "[]"); } catch (e) { libres = []; }
  (Array.isArray(libres) ? libres : []).filter((x) => x && rempli(x.valeur)).forEach((x) => remarques.push({label: (x.etape ? x.etape + " · " : "") + txt(x.nom), valeur: txt(x.valeur)}));
  if (rempli(commentaires)) remarques.push({label: "Commentaires de la fiche", valeur: txt(commentaires)});

  const listes = [];
  cases.filter(({c}) => c.type === "materiel_liste").forEach(({c}) => { try { const l = JSON.parse(v[c.id] || "[]"); if (Array.isArray(l)) listes.push(...l); } catch (e) { /* case illisible : ignorée */ } });
  const pieces = listerPieces({enregistrees, detectees, demandes, listes});

  const marque = [valeurDe("marque_moteur"), valeurDe("puissance"), valeurDe("vitesse")].filter(Boolean).join(" ");
  const pasFait = impossibles.concat(nonRealisables.map((x) => x.titre + " : non réalisable" + (x.justification ? " (" + x.justification + ")" : "")));
  let faites = [];
  try { faites = JSON.parse(v.__etapes_ok || "[]"); } catch (e) { faites = []; }
  const etapesFaites = Array.isArray(faites) ? (etapes || []).filter((e) => faites.includes(e)) : [];

  const ech = echeanceDe(v);
  return {
    type: typeLib, titre: typeLib + (marque ? " — " + marque : ""), lieu: txt(v.materiel_lieu),
    entree: jjmmaaaa(v.date_entree), echeance: ech ? ech.toLocaleDateString("fr-FR") : "",
    demande: txt(v.demande_client), contact: ["contact", "telephone", "mail"].map((k) => txt(v[k])).filter(Boolean).join(" · "),
    materiel, presents: presents.map(majuscule), neufs, horsNorme: mesures, pasFait, etapesFaites, pieces, abimes, remarques,
  };
}

// ── affichage d'un événement ──
export const LIB_ETAT = {journee: "journée entière, non compté", long: "sur plusieurs jours, non compté", prevu: "prévu, non compté", compte: ""};
export const quandEvenement = (e) => {
  const jour = jjmmaaaa(e.debut);
  if (e.journee) return jour;
  const h = (s) => new Date(s).toLocaleTimeString("fr-FR", {hour: "2-digit", minute: "2-digit"});
  return jour + " " + h(e.debut) + "–" + h(e.fin);
};
