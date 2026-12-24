// Demandes du 21/12/2026 sur les fiches atelier (docs/CAHIER_DES_CHARGES.md) : observations à l'entrée (vérifiées à la fin),
// photos obligatoires, date de fin des travaux, pompe « sans moteur ».
// Les champs sont ajoutés aux définitions du code AVANT la configuration de la Maintenance, qui peut donc les renommer, les masquer ou les déplacer.
import {ETAPE_QUALITE, IDS_QUALITE_MOTEUR} from "./controleQualite";
import {controlePortee} from "./tolerances";
import {cleEtapeNr} from "./etapeNr";

const rempli = (x) => String(x == null ? "" : x).trim() !== "";
const siObs = (v) => rempli(v.observations_entree);
const siMoteurAncien = (v) => v.moteur_neuf !== "Oui";
const siPalierPompe = (cote) => (v) => v.pompe_neuve !== "Oui" && v["roulement_" + cote + "_p_present"] !== "Non";

// « pasSiValidee » : demandé pour valider une étape, mais n'empêche pas d'enregistrer une étape déjà validée avant cette demande
const photo = (id, label, categorie, condition) => ({id, label, type: "photo_requise", categorie, required: true, pasSiValidee: true, ...(condition ? {condition} : {})});
const titre = (id, label, condition) => ({id, label, type: "titre", ...(condition ? {condition} : {})});

// catégories de photos ajoutées par le code (proposées dans « Photos — étape » même sans ligne dans la table categories_photos)
export const CATEGORIES_DEMANDEES = ["Roulement avant", "Roulement arrière", "Roulement avant pompe", "Roulement arrière pompe", "Boîte à bornes", "Matériel fini"];

const OBSERVATIONS = {id: "observations_entree", label: "Observations sur le matériel reçu", type: "text", dictee: true, required: false,
  note: "ce qui arrive avec le matériel et devra être retrouvé à la fin : sangle, presse-étoupe, palette au client, bride, accouplement, câble…"};
const SANS_MOTEUR = {id: "sans_moteur", label: "Pompe sans moteur (seules les informations de la pompe sont demandées)", type: "fait", required: false, vierge: true};

const verification = () => [
  titre("obs_titre", "Éléments notés à l'entrée", siObs),
  {id: "obs_rappel", type: "conseil", condition: siObs, texte: (v) => "Noté à l'entrée : « " + String(v.observations_entree).trim() + " »"},
  {id: "obs_presents", label: "Ces éléments sont-ils toujours présents ?", type: "oui_non", required: true, pasSiValidee: true, condition: siObs},
  {id: "obs_manquant", label: "Que manque-t-il ?", type: "text", dictee: true, required: true, pasSiValidee: true, condition: (v) => siObs(v) && v.obs_presents === "Non"},
];
const photosDemontage = () => [
  titre("ph_titre_demontage", "Photos obligatoires", siMoteurAncien),
  photo("ph_chignon_av", "Chignon avant", "Stator avant", siMoteurAncien),
  photo("ph_chignon_ar", "Chignon arrière", "Stator arrière", siMoteurAncien),
  photo("ph_roulement_av", "Roulement avant", "Roulement avant", siMoteurAncien),
  photo("ph_roulement_ar", "Roulement arrière", "Roulement arrière", siMoteurAncien),
];
const finTravaux = (avecPhoto) => [
  titre("fin_titre", "Fin des travaux"),
  ...(avecPhoto ? [photo("ph_materiel_fini", "Matériel fini", "Matériel fini")] : []),
  {id: "date_fin_travaux", label: "Date de fin des travaux", type: "date", required: false, note: "remplie à la validation de cette étape, modifiable"},
];

// ── Matériel en commande, pièce chez Perron (demande du 22/12/2026) ──
const caseCommande = (id, label, idDate) => [
  {id, label, type: "fait", required: false, imprime: "Oui"},
  {id: idDate, label: "Date de commande — " + label.charAt(0).toLowerCase() + label.slice(1), type: "date", required: true, pasSiValidee: true, condition: {champ: id, valeur: "Oui"}},
];
const commandes = () => [...caseCommande("materiel_en_commande", "Matériel en commande", "materiel_commande_date"), ...caseCommande("piece_perron", "Pièce chez Perron", "piece_perron_date")];
const IDS_COMMANDES = commandes().map((c) => c.id);
const ESSAIS_APRES = ["Information des essais après remontage", "Essais après remontage"];

const memoCommandes = new WeakMap();
// fiche qui a une étape de suivi devis / commande : les cases quittent les essais après remontage pour cette étape, avant « Matériel reçu »
export function placerCommandesDansSuivi(map, suivi) {
  if (memoCommandes.has(map)) return memoCommandes.get(map);
  const deplaces = [];
  const out = {};
  Object.keys(map).forEach((e) => { out[e] = ESSAIS_APRES.includes(e) ? map[e].filter((c) => (IDS_COMMANDES.includes(c.id) ? (deplaces.push(c), false) : true)) : map[e]; });
  const liste = (out[suivi] || []).slice();
  const i = liste.findIndex((c) => c.id === "materiel_recu");
  liste.splice(i < 0 ? liste.length : i, 0, ...deplaces);
  out[suivi] = liste;
  memoCommandes.set(map, out);
  return out;
}

// ── Portées hors tolérance : usinage, et observations à la fin de chaque étape (demande du 23/12/2026) ──
// une question « Usinage » par côté, dès que le flasque ou l'arbre de ce côté est hors tolérance (tolerances.js)
const PORTEES = [
  {cote: "av", lib: " avant", ids: ["mesure_flasque_av", "mesure_arbre_av", "diam_flasque_av", "diam_arbre_av"]},
  {cote: "ar", lib: " arrière", ids: ["mesure_flasque_ar", "mesure_arbre_ar", "diam_flasque_ar", "diam_arbre_ar"]},
  {cote: "v", lib: "", ids: ["mesure_arbre_v"]},
];
const condOk = (cd, v) => (cd.sauf !== undefined ? v[cd.champ] !== cd.sauf : v[cd.champ] === cd.valeur);
const visible = (cd, v) => (!cd ? true : typeof cd === "function" ? cd(v) : Array.isArray(cd) ? cd.every((x) => condOk(x, v)) : condOk(cd, v));
function ajouterUsinage(liste) {
  PORTEES.forEach((p) => {
    let i = -1;
    liste.forEach((c, k) => { if (p.ids.includes(c.id)) i = k; });
    if (i < 0) return;
    const mesure = liste[i].condition;
    const condition = (v) => visible(mesure, v) && p.ids.some((id) => { const r = controlePortee(id, v[id]); return !!r && r.hors; });
    liste.splice(i + 1, 0,
      {id: "usinage_" + p.cote, label: "Usinage" + p.lib, type: "oui_non", required: true, pasSiValidee: true, ligne: true, note: "portée hors tolérance", condition},
      {id: "usinage_" + p.cote + "_texte", label: "Usinage" + p.lib + " — précisions", type: "text", dictee: true, required: false, siRempli: true, condition});
  });
}
// large : toute la largeur sur la fiche imprimée ; horsPartie : ne disparaît pas avec la dernière sous-partie « non réalisable » ; siRempli : imprimé seulement s'il est rempli
const FIN = {siRempli: true, large: true, horsPartie: true};
function finirParObservations(etape, liste) {
  const i = liste.findIndex((c) => c.id === "obs_demontage"); // cheminée : la case « Observations » existe déjà, on la met à la fin
  if (i >= 0) { const [c] = liste.splice(i, 1); liste.push({...c, ...FIN}); return; }
  const derniere = liste[liste.length - 1];
  if (derniere && derniere.id === "deballage_obs") return; // réception cheminée : se termine déjà par « Observation / défauts constatés »
  liste.push({id: "observations_etape_" + cleEtapeNr(etape), label: "Observations", type: "text", dictee: true, required: false, ...FIN});
}
// fiche chantier : même chose (les cases du chantier sont des « textarea »)
export function avecObservationsChantier(map) {
  const out = {};
  Object.keys(map).forEach((e) => { out[e] = map[e].concat([{id: "ch_observations_" + cleEtapeNr(e), label: "Observations", type: "textarea", required: false, siRempli: true}]); });
  return out;
}

const memo = new Map();
// map : {étape: [champs]} du code ; cle : « Moteur », « Pompe »… (mêmes tableaux d'un appel à l'autre)
export function champsAvecDemandes(map, cle) {
  if (memo.has(cle)) return memo.get(cle);
  const out = {};
  Object.keys(map).forEach((e) => { out[e] = map[e].slice(); });
  const inserer = (e, id, decalage, champs) => { const l = out[e]; if (!l) return; const i = l.findIndex((c) => c.id === id); l.splice(i < 0 ? l.length : i + decalage, 0, ...champs); };
  const apres = (e, id, ...champs) => inserer(e, id, 1, champs);
  const avant = (e, id, ...champs) => inserer(e, id, 0, champs);
  const fin = (e, ...champs) => { if (out[e]) out[e].push(...champs); };
  if (out["Remontage cheminée"]) {
    // la cheminée a déjà ses photos obligatoires : seulement les observations et la date de fin
    apres("Réception", "livraison_transporteur", OBSERVATIONS);
    avant("Remontage cheminée", "t_depart_atelier", ...verification());
    fin("Remontage cheminée", ...finTravaux(false));
  } else {
    const ancre = (out["Entrée"] || []).some((c) => c.id === "conseil_petit_moteur") ? "conseil_petit_moteur" : "demande_client";
    apres("Entrée", ancre, OBSERVATIONS, photo("ph_vue_generale", "Vue générale", "Vue d'ensemble"));
    if (cle === "Pompe") {
      avant("Entrée", "marque_moteur", SANS_MOTEUR);
      [["av", "avant"], ["ar", "arrière"]].forEach(([c, lib]) => apres("Mécanique pompe au démontage", "roulement_" + c + "_p_change",
        photo("ph_roulement_" + c + "_p", "Roulement " + lib + " pompe", "Roulement " + lib + " pompe", siPalierPompe(c))));
    }
    ["Information matériel au démontage", "Matériel au démontage moteur"].forEach((e) => avant(e, "essais_moteur_seul", ...photosDemontage()));
    ESSAIS_APRES.forEach((e) => { if (out[e]) out[e].unshift(...commandes()); fin(e, ...finTravaux(true)); });
    avant(ETAPE_QUALITE, "cq_t_fin", ...verification());
  }
  Object.keys(out).forEach((e) => { ajouterUsinage(out[e]); finirParObservations(e, out[e]); });
  memo.set(cle, out);
  return out;
}

// ── Pompe sans moteur ──
// les catégories « … pompe » ne sont proposées que sur une fiche Pompe
export const categoriesDuType = (categories, type) => (type === "Pompe" ? categories || [] : (categories || []).filter((c) => !/^Roulement (avant|arrière) pompe$/.test(c.nom)));
export const estSansMoteur = (v) => !!v && v.sans_moteur === "Oui";
export const ETAPES_MOTEUR = ["Infos électriques", "Rotation avant démontage moteur", "Matériel au démontage moteur", "Essais après remontage moteur seul"];
const MECA = "Mécanique pompe au démontage";
const ROTATION_POMPE = "Rotation avant démontage pompe";
const ESSAIS = "Essais après remontage";
// cases du moteur placées dans des étapes qui restent
const ENTREE_MOTEUR = ["sur_variateur", "marque_moteur", "puissance", "vitesse", "type_moteur", "numero_serie", "fixation", "tension"];
const ROTATION_ELEC = ["essai_vide_avant_p", "essai_vide_avant_p_pourquoi", "int_p1_avant_p", "int_p2_avant_p", "int_p3_avant_p", "int_560_p1_avant_p", "int_560_p2_avant_p", "int_560_p3_avant_p"];
const ESSAIS_MOTEUR = ["essai_vide_apres", "essai_vide_apres_pourquoi", "int_p1_apres", "int_p2_apres", "int_p3_apres", "int_560_p1_apres", "int_560_p2_apres", "int_560_p3_apres",
  "vib_av_mms_apres", "vib_av_ge_apres", "vib_ar_mms_apres", "vib_ar_ge_apres", "skf_av_rem", "skf_ar_rem", "resserage_plaque"];
// accouplement et poulie restent demandés (ils sont dans le matériel au démontage du moteur) : ils passent dans la mécanique pompe
const resteDemande = (id) => /^(accoup|poulie)_/.test(id);

let idsMoteur = new Set();
let idsPompe = new Set();
// appelé une fois par App.js avec la fiche pompe du code
export function declarerFichePompe(base) {
  idsPompe = new Set();
  Object.keys(base).filter((e) => !ETAPES_MOTEUR.includes(e)).forEach((e) => base[e].forEach((c) => idsPompe.add(c.id)));
  idsMoteur = new Set([...ENTREE_MOTEUR, ...ROTATION_ELEC, ...ESSAIS_MOTEUR, ...IDS_QUALITE_MOTEUR]);
  ETAPES_MOTEUR.forEach((e) => (base[e] || []).forEach((c) => { if (!resteDemande(c.id)) idsMoteur.add(c.id); }));
}

const memoSansMoteur = new WeakMap();
// champs d'une fiche pompe « sans moteur », à partir des champs configurés (renommages et masquages de la Maintenance conservés)
export function adapterSansMoteur(map) {
  if (memoSansMoteur.has(map)) return memoSansMoteur.get(map);
  const deplaces = [];
  ETAPES_MOTEUR.forEach((e) => (map[e] || []).forEach((c) => { if (!idsMoteur.has(c.id) && (resteDemande(c.id) || idsPompe.has(c.id))) deplaces.push(c); }));
  const out = {};
  Object.keys(map).forEach((e) => { if (!ETAPES_MOTEUR.includes(e)) out[e] = map[e].filter((c) => !idsMoteur.has(c.id)); });
  if (out[MECA]) { const i = out[MECA].findIndex((c) => c.id === "travaux_conseille"); out[MECA].splice(i < 0 ? out[MECA].length : i, 0, ...deplaces); }
  // essais de la pompe (eau / air, pressions, vibrations) : proposés, plus obligatoires
  const facultatif = (c) => ({...c, required: false});
  if (out[ROTATION_POMPE]) out[ROTATION_POMPE] = out[ROTATION_POMPE].map((c) => (c.type === "technicien" ? c : facultatif(c)));
  if (out[ESSAIS]) out[ESSAIS] = out[ESSAIS].map((c) => (/^(pression_|delta_p_etat_apres|vib_p_)/.test(c.id) ? facultatif(c) : c));
  // contrôle qualité : « Accouplement » et « Peinture générale » restent, à la suite des points de la pompe
  const q = out[ETAPE_QUALITE];
  if (q) {
    const gardes = q.filter((c) => c.id === "cq_accouplement" || c.id === "cq_peinture");
    const reste = q.filter((c) => !gardes.includes(c));
    const i = reste.findIndex((c) => c.id === "obs_titre" || c.id === "cq_t_fin");
    reste.splice(i < 0 ? reste.length : i, 0, ...gardes);
    out[ETAPE_QUALITE] = reste;
  }
  memoSansMoteur.set(map, out);
  return out;
}

// valeurs d'une pompe sans moteur, sans ce qui concerne le moteur (rapport, impression, page de garde) : la fiche, elle, ne perd rien
export function valeursSansMoteur(v) {
  if (!estSansMoteur(v)) return v;
  const out = {};
  Object.keys(v).forEach((k) => { if (!idsMoteur.has(k.replace(/__(unite|just)$/, ""))) out[k] = v[k]; });
  return out;
}

// ── Date de fin des travaux ──
export const ETAPES_REMONTAGE = ["Information des essais après remontage", "Essais après remontage", "Remontage cheminée"];
// étape dont la validation fixe la date de fin ; sans remontage (moteur neuf changé directement) : le contrôle qualité
export const etapeDeFin = (etapes) => etapes.find((e) => ETAPES_REMONTAGE.includes(e)) || (etapes.includes(ETAPE_QUALITE) ? ETAPE_QUALITE : "");
// fiche validée avant cette demande : date de la 1re validation du remontage dans l'historique (rows triées par « moment ») ; rien n'est écrit en base
export function dateFinHistorique(rows, v) {
  const valides = (Array.isArray(rows) ? rows : []).filter((r) => r.action === "Étape validée");
  let r = valides.find((x) => ETAPES_REMONTAGE.includes(x.etape));
  if (!r && v && v.moteur_neuf_debut === "Oui" && v.essais_moteur_neuf !== "Oui") r = valides.find((x) => x.etape === ETAPE_QUALITE);
  const d = r && r.moment ? new Date(r.moment) : null;
  if (!d || isNaN(d.getTime())) return "";
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
}
