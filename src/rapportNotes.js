// Observations et remarques saisies sur la fiche, reprises dans les rapports client (demande du 30/12/2026).
// Chaque texte est rangé dans la rubrique du rapport qui correspond à son étape. La page du rapport propose ces textes, qu'on peut corriger
// ou vider avant l'envoi (data.obs_<rubrique>) ; tant qu'on n'y touche pas, ils suivent la fiche.
// Les champs viennent de meta.etapesDe(v) (App.js : étapes et champs de la fiche, configuration de la Maintenance comprise).
import {sousParties} from "./sousParties";
import {cleNr, cleNrJust} from "./etapeNr";

export const RUBRIQUES_NOTES = [
  ["reception", "À la réception"],
  ["electrique", "Partie électrique"],
  ["arrivee", "Essai à l'arrivée"],
  ["demontage", "Démontage du moteur"],
  ["organe", "Démontage de la pompe, du réducteur ou du ventilateur"],
  ["apres", "Remontage et essais après entretien"],
  ["conclusion", "Conclusion"],
];
export const CLES_NOTES = RUBRIQUES_NOTES.map(([cle]) => "obs_" + cle);

const txt = (x) => String(x === undefined || x === null ? "" : x).trim();
const enLignes = (t) => String(t === undefined || t === null ? "" : t).split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
// condition d'affichage d'un champ, évaluée comme sur la fiche
const condOk = (cd, v) => (cd.sauf !== undefined ? v[cd.champ] !== cd.sauf : v[cd.champ] === cd.valeur);
const affiche = (c, v) => (!c.condition ? true : typeof c.condition === "function" ? c.condition(v) : Array.isArray(c.condition) ? c.condition.every((x) => condOk(x, v)) : condOk(c.condition, v));

function rubriqueDeLEtape(nom) {
  if (/^Suivi devis/.test(nom)) return null; // devis et commandes : interne
  if (/^(Entrée|Réception|Description)/.test(nom)) return "reception";
  if (/^Infos électriques|Bloc moteur — contrôle/.test(nom)) return "electrique";
  if (/rotation avant démontage|Bloc moteur — essais/i.test(nom)) return "arrivee";
  if (/matériel au démontage|Bloc moteur — démontage/i.test(nom)) return "demontage";
  if (/^Mécanique|^Ventilateur au démontage/.test(nom)) return "organe";
  if (/essais après remontage|Bloc moteur — remontage/i.test(nom)) return "apres";
  return "conclusion";
}

// Chaque étape de la fiche, avec les champs réellement affichés (ni condition fausse, ni étape ou sous-partie « non réalisable »)
function lireEtapes(v, etapes) {
  return (etapes || []).map(({nom, champs}, i) => {
    const liste = champs || [];
    if (i > 0 && v[cleNr(nom)] === "Oui") return {nom, nonRealisable: true, justification: txt(v[cleNrJust(nom)]), champs: [], parties: []};
    const sp = sousParties(nom, liste, v, (c) => affiche(c, v));
    const parties = sp.liste.filter((s) => s.nr).filter((s) => {
      // « Photos obligatoires » non réalisable : affaire interne, rien à dire au client
      const membres = s.ids.map((id) => liste.find((c) => c.id === id)).filter(Boolean);
      return !(membres.length && membres.every((c) => /^photo/.test(c.type)));
    });
    return {nom, champs: liste.filter((c) => affiche(c, v) && !sp.nrIds.has(c.id)), parties};
  });
}

// ids affichés sur la fiche ; null sans les champs de la fiche (on ne filtre alors rien)
export function idsAffiches(v, meta) {
  if (!meta || !meta.etapesDe) return null;
  const ids = new Set();
  lireEtapes(v, meta.etapesDe(v)).forEach((e) => e.champs.forEach((c) => ids.add(c.id)));
  return ids;
}

// jamais repris : la demande client a sa propre ligne ; « à recommander » et « que manque-t-il » sont internes ;
// champ magnétique et défauts au déballage sont déjà imprimés par le rapport de cheminée
const JAMAIS = ["demande_client", "a_recommander", "obs_manquant", "champ_magnetique", "deballage_obs"];
function exclus(type, nature) {
  const s = new Set(JAMAIS);
  // ventilateur : ces textes remplissent déjà une case du formulaire du rapport
  if (type === "Ventilateur") ["description_libre", "essai_vide_avant_v_pourquoi", ...(nature === "expertise" ? ["travaux_conseille", "autres_pieces_v"] : ["travaux_effectue"])].forEach((id) => s.add(id));
  return s;
}
const estRemarque = (c) => c.type === "text" && !!c.dictee;
function libelle(c) {
  const id = c.id;
  if (/^observations_|^obs_demontage$|^palette_obs$|^isol_obs$/.test(id)) return "";
  if (/^essai_vide_.*_pourquoi/.test(id)) return "Essai à vide impossible" + (/_p_pourquoi/.test(id) ? " (pompe)" : /_r_pourquoi/.test(id) ? " (réducteur)" : "");
  if (/^essai_vide_.*_etape_effectuee/.test(id)) return "Fait à la place";
  if (/^conclusion(_2)?$/.test(id)) return "Conclusion des mesures électriques";
  if (id === "plaques_gravees_texte") return "Plaques déjà gravées";
  return c.label || "";
}
function casesLibres(v) {
  try { const a = JSON.parse(v.cases_libres || "[]"); return Array.isArray(a) ? a : []; } catch (e) { return []; }
}

// {reception:[lignes…], electrique:[…], …} d'après la fiche
export function notesFiche(v, meta, nature) {
  v = v || {};
  const out = {};
  RUBRIQUES_NOTES.forEach(([cle]) => { out[cle] = []; });
  const poser = (cle, texte, lib) => {
    enLignes(texte).forEach((l, i) => {
      const ligne = i === 0 && lib ? lib + " : " + l : l;
      if (!out[cle].includes(ligne)) out[cle].push(ligne);
    });
  };
  const pas = exclus(meta && meta.type, nature);
  const libres = casesLibres(v);
  lireEtapes(v, meta && meta.etapesDe ? meta.etapesDe(v) : []).forEach((e) => {
    const r = rubriqueDeLEtape(e.nom);
    if (!r) return;
    if (e.nonRealisable) { poser(r, e.nom + " : non réalisable" + (e.justification ? " (" + e.justification + ")" : "")); return; }
    e.champs.forEach((c) => {
      if (pas.has(c.id) || !estRemarque(c)) return;
      // « Travaux effectué » est saisi aux essais, mais se lit en conclusion
      poser(c.id === "travaux_effectue" ? "conclusion" : r, v[c.id], libelle(c));
    });
    libres.filter((c) => c.etape === e.nom && txt(c.valeur)).forEach((c) => poser(r, c.valeur, c.nom));
    // sous-parties non réalisables : une ligne par justification
    const parMotif = new Map();
    e.parties.forEach((s) => {
      const k = s.justification.toLowerCase();
      if (!parMotif.has(k)) parMotif.set(k, {motif: s.justification, titres: []});
      parMotif.get(k).titres.push(s.titre);
    });
    parMotif.forEach(({motif, titres}) => poser(r, e.nom + " — " + titres.join(" ; ") + " : non réalisable" + (motif ? " (" + motif + ")" : "")));
  });
  poser("conclusion", v.__commentaires);
  return out;
}

// texte d'une rubrique : ce qui a été retouché dans la page du rapport, sinon ce que dit la fiche
export function lignesNotes(v, data, meta, nature) {
  const auto = notesFiche(v, meta, nature);
  return (cle) => {
    const retouche = data ? data["obs_" + cle] : undefined;
    return retouche !== undefined && retouche !== null ? enLignes(retouche) : auto[cle];
  };
}
export const demandeClient = (v, data) => txt(data && data.demande_client !== undefined && data.demande_client !== null ? data.demande_client : v && v.demande_client);
