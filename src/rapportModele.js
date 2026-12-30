// Rapport client : le CONTENU est construit ici, une seule fois, puis mis en page par rapportDocx.js (Word)
// et pdfUtils.js (aperçu / PDF). Ainsi les deux versions disent toujours la même chose.
//
// Un rapport = { couverture, societe, entete, identite[], sommaire[], chapitres[], ... }
// Un chapitre = { id, titre, blocs[] } ; un bloc est l'un de :
//   { t:"sous", txt }                           intertitre
//   { t:"para", parts }                         un paragraphe (parts : voir ci-dessous)
//   { t:"lignes", lignes:[parts, parts…] }      plusieurs lignes serrées
//   { t:"img", url, taille, legende }           une photo seule (taille : "grande" | "moyenne")
//   { t:"paire", items:[{url,legende},…] }      deux photos côte à côte
//   { t:"capture", url, legende }               capture d'appareil (grande image, page dédiée si haute)
//   { t:"iso" }                                 tableau de la norme ISO 10816-3
// parts = tableau de morceaux : "texte" | { b:"texte en gras" } | { v:"ok"|"ko"|"libre", txt }

import { configDuType } from "./configRapports";
import { estSansMoteur, valeursSansMoteur } from "./demandesFiche";
import { appliquerChapitres, formaterValeur } from "./rapportPerso";
import { conclusionVibrations, lignesGeMoteur } from "./vibrations";
import { derniereSerie } from "./etuvage";
import { annoterModele, legendesDe } from "./legendes";
import { lignesNotes, demandeClient, idsAffiches } from "./rapportNotes";

export const SOCIETE = {
  nom: "PMV Services",
  adresse: ["7 rue des entrepreneurs", "37390 La Membrolle sur Choisille"],
  tel: "09 67 37 27 24",
  mail: "agence@pmvservices.fr",
  site: "www.pmvservices.fr",
  accroche: "votre spécialiste de l'entretien du moteur électrique et annexe",
};

// Valeurs proposées au départ dans le formulaire du rapport (modifiables avant export)
export const DEPART_ATELIER_DEFAUT = "L'arbre est protégé et le serrage de la boîte à bornes a été vérifié.";
export const MATERIEL_CONTROLE_DEFAUT =
  "Les mesures électriques d'isolement à 5 et 10 kV ont été réalisées avec le MIT 1025 (date de validité : 06/2027)\n" +
  "Les mesures de résistance électrique ont été réalisées avec le MTR 105 (date de validité : 12/2026)\n" +
  "Les clefs dynamométriques E100105/24W530172 (date de validité : 04/2027)\n" +
  "Megger Baker ADX (date de validité : 09/2026)";

// Bande décorative de la page de garde (dessinée en Word par un canvas, en PDF par un SVG)
export const BANDE = {
  w: 1240, h: 560,
  formes: [
    { fill: "rgba(176,219,241,0.60)", pts: [[0, 150], [420, 80], [840, 120], [1240, 50], [1240, 150], [840, 195], [420, 165], [0, 235]] },
    { fill: "rgba(120,120,120,0.30)", pts: [[330, 90], [780, 150], [780, 480], [330, 545]] },
    { fill: "rgba(36,148,214,0.62)", pts: [[0, 235], [330, 165], [330, 545], [0, 560]] },
    { fill: "rgba(70,165,222,0.38)", pts: [[330, 165], [780, 195], [780, 480], [330, 545]] },
    { fill: "rgba(190,224,243,0.72)", pts: [[780, 195], [1240, 130], [1240, 545], [780, 480]] },
    { fill: "rgba(150,150,150,0.22)", pts: [[330, 545], [780, 480], [1240, 545], [1240, 560], [330, 560]] },
  ],
};

export const ANCRES_MOTEUR = [
  { id: "iso", titre: "Norme ISO et identification du matériel", niveau: 1 },
  { id: "iso.plaque", titre: "Photo plaque moteur", niveau: 2 },
  { id: "avant", titre: "Mesures avant entretien", niveau: 1 },
  { id: "avant.arrivee", titre: "Photo à l'arrivée du moteur", niveau: 2 },
  { id: "avant.essai", titre: "Essai mécanique avant démontage", niveau: 2 },
  { id: "demontage", titre: "Photo et observation au démontage", niveau: 1 },
  { id: "mesures", titre: "Mesure des parties mécaniques", niveau: 1 },
  { id: "electrique", titre: "Rapport électrique du bobinage", niveau: 1 },
  { id: "apres", titre: "Mesures après entretien", niveau: 1 },
  { id: "apres.essai", titre: "Essai mécanique après entretien", niveau: 2 },
  { id: "apres.conso", titre: "Mesure électrique lors des essais en rotation à vide et en charge", niveau: 2 },
  { id: "conclusion", titre: "Conclusion", niveau: 1 },
  { id: "conclusion.depart", titre: "Départ de nos ateliers", niveau: 2 },
  { id: "conclusion.materiel", titre: "Liste du matériel utilisé et date de validité", niveau: 2 },
];
// Ventilateur : rapport de travaux (entretien) ou d'expertise (diagnostic), un seul modèle (demande du 28/12/2026). « Ventilateur seul » : aucune partie moteur.
export const ANCRES_VENTILATEUR = [
  { id: "iso", titre: "Norme ISO", niveau: 1 },
  { id: "releve", titre: "Relevé d'information", niveau: 1 },
  { id: "releve.ventilateur", titre: "Ventilateur", niveau: 2 },
  { id: "releve.moteur", titre: "Moteur", niveau: 2 },
  { id: "electrique", titre: "Informations électriques", niveau: 1 },
  { id: "arrivee", titre: "Essai en rotation à l'arrivée", niveau: 1 },
  { id: "arrivee.ventilateur", titre: "Ventilateur à l'arrivée", niveau: 2 },
  { id: "arrivee.moteur", titre: "Moteur à l'arrivée", niveau: 2 },
  { id: "mecanique", titre: "Démontage et partie mécanique", niveau: 1 },
  { id: "mecanique.ventilateur", titre: "Partie ventilation", niveau: 2 },
  { id: "mecanique.moteur", titre: "Partie mécanique du moteur", niveau: 2 },
  { id: "apres", titre: "Relevé après entretien", niveau: 1 },
  { id: "apres.ventilateur", titre: "Ventilateur après entretien", niveau: 2 },
  { id: "apres.moteur", titre: "Moteur après entretien", niveau: 2 },
  { id: "conclusion", titre: "Conclusion", niveau: 1 },
  { id: "conclusion.travaux", titre: "Travaux", niveau: 2 },
  { id: "conclusion.depart", titre: "Départ de nos ateliers", niveau: 2 },
  { id: "conclusion.materiel", titre: "Liste du matériel utilisé et date de validité", niveau: 2 },
];
export const estVentilateurSeul = (v) => !!v && v.recu_ventilateur === "Ventilateur seul";
export const descriptifVentilateurDefaut = (nature, v) => (nature === "expertise" ? "Expertise du ventilateur" : "Entretien " + (estVentilateurSeul(v) ? "du ventilateur" : "du moteur et du ventilateur"));
// notes de la fiche proposées dans un texte à relire (jamais imprimées telles quelles) : travaux effectués (entretien) ou conseillés (expertise)
export function travauxVentilateurDefaut(nature, v) {
  const t = (id) => String((v && v[id]) || "").trim();
  return nature === "expertise" ? [t("travaux_conseille"), t("autres_pieces_v")].filter(Boolean).join("\n") : t("travaux_effectue");
}

// Pompe DIP (rapport de travaux, d'après les rapports DE7748 / DE7790 / DE7791 de Veolia) : trois relevés en photo et une conclusion
export const ANCRES_DIP = [
  { id: "ancien", titre: "Relevé d'information du moteur à l'arrivée", niveau: 1 },
  { id: "electrique", titre: "Informations électriques", niveau: 1 },
  { id: "pompe", titre: "Pompe", niveau: 1 },
  { id: "nouveau", titre: "Relevé d'information du nouveau moteur", niveau: 1 },
  { id: "conclusion", titre: "Conclusion", niveau: 1 },
];
// Pompe autre que DIP : rapport de travaux (entretien) ou d'expertise (diagnostic), un seul modèle (demande du 29/10/2026) ; la nature se choisit dans la page du rapport (data.nature_rapport)
export const ANCRES_POMPE = [
  { id: "iso", titre: "Norme ISO", niveau: 1 },
  { id: "releve", titre: "Relevé d'information", niveau: 1 },
  { id: "releve.moteur", titre: "Moteur", niveau: 2 },
  { id: "releve.pompe", titre: "Pompe", niveau: 2 },
  { id: "electrique", titre: "Informations électriques", niveau: 1 },
  { id: "mecanique", titre: "Rapport mécanique", niveau: 1 },
  { id: "mecanique.rotation", titre: "Essai en rotation à l'arrivée", niveau: 2 },
  { id: "mecanique.moteur", titre: "Partie mécanique du moteur", niveau: 2 },
  { id: "mecanique.hydraulique", titre: "Partie hydraulique", niveau: 2 },
  { id: "apres", titre: "Niveau global de vibration relevé après entretien", niveau: 1 },
  { id: "pression", titre: "Pression relevée après essai en agence", niveau: 1 },
  { id: "demontage", titre: "Photos après démontage de la pompe", niveau: 1 },
  { id: "conclusion", titre: "Conclusion", niveau: 1 },
  { id: "conclusion.materiel", titre: "Liste du matériel utilisé et date de validité", niveau: 2 },
];
export const POMPE_DESCRIPTIF_DEFAUT = { entretien: "Entretien du moteur et de la pompe", expertise: "Expertise de la pompe" };
export const naturePompe = (data) => (data && data.nature_rapport === "expertise" ? "expertise" : "entretien");
export const estPompeDip = (v) => String((v && v.famille_pompe) || "").trim().toUpperCase() === "DIP";
// textes proposés au départ : une pompe « sans moteur » ne parle ni de moteur, ni de boîte à bornes, ni d'appareils de mesure électrique
export const descriptifPompeDefaut = (nature, v) => (nature === "entretien" && estSansMoteur(v) ? "Entretien de la pompe" : POMPE_DESCRIPTIF_DEFAUT[nature]);
export const departAtelierDefaut = (v) => (estSansMoteur(v) || estVentilateurSeul(v) ? "L'arbre est protégé." : DEPART_ATELIER_DEFAUT);
export const materielControleDefaut = (texte, v) => (estSansMoteur(v) || estVentilateurSeul(v) ? String(texte).split("\n").filter((l) => !/isolement|r[ée]sistance [ée]lectrique|megger|\bADX\b/i.test(l)).join("\n") : texte);
// Garniture mécanique (demande du 29/10/2026) : une pompe « Autre » (pas DIP) n'en a pas forcément ; la question « Garniture mécanique présente ? » de la fiche répond. « Non » : rien à lire ni à commander pour les garnitures.
export const garnitureAbsente = (v) => !!v && !estPompeDip(v) && v.garniture_presente === "Non";
export const DIP_DESCRIPTIF_DEFAUT = "Remplacement du moteur et modification de la roue et du flasque pour adapter une garniture mécanique plus fiable et moins onéreuse";
export const DIP_POMPE_TEXTE_DEFAUT = "Rénovation de la pompe DIP : rebaguage de la flasque";
// phrases de conclusion proposées au départ (modifiables) : moteur changé (d'après la fiche), usinage, garniture standard (références prises dans la fiche : type + diamètre), jeu des couteaux
export function dipConclusionDefaut(v) {
  v = v || {};
  const ref = (t, d) => [clean(t), String(d == null ? "" : d).trim()].filter(Boolean).join("");
  const mobile = ref(v.type_gm_mobile, v.diametre_gm_mobile), fixe = ref(v.type_gm_fixe, v.diametre_gm_fixe);
  const l = [];
  if (v.moteur_neuf === "Oui") l.push("Le moteur électrique a été changé.");
  l.push("Usinage de l'ensemble de la roue et du flasque pour la mise en place d'une garniture mécanique standard.");
  l.push("Mise en place d'une garniture standard." + (mobile && fixe ? " Réf. : " + mobile + " et " + fixe : (mobile || fixe) ? " Réf. : " + (mobile || fixe) : ""));
  l.push("Réduction du jeu des couteaux pour éviter le passage de la filasse.");
  return l.join("\n");
}

function clean(val) { return (val || "").replace("Autre:", "").trim(); }
function has(val) { return val !== undefined && val !== null && String(val).trim() !== ""; }

// « Observations : » puis les remarques de la fiche (rapportNotes.js), dans la rubrique où elles ont leur place
function blocNotes(notes, cles, titre) {
  const l = [].concat(...cles.map(notes));
  return l.length ? [{ t: "lignes", lignes: [[{ b: (titre || "Observations") + " :" }], ...l.map((s) => [s])] }] : [];
}
// case affichée sur la fiche (pas masquée, pas « non réalisable ») et remplie
function caseRemplie(v, meta) {
  const ids = idsAffiches(v, meta);
  return (id) => has(clean(v[id])) && (!ids || ids.has(id));
}
const COTES = [["av", "côté commande"], ["ar", "côté opposé commande"]];
// états relevés au démontage du moteur : portées, bobinage, rotor, ventilateur, usinage
function etatsPortees(v, voit) {
  const l = [];
  COTES.forEach(([c, lib]) => {
    if (voit("etat_flasque_" + c)) l.push(["État visuel du flasque " + lib + " : " + clean(v["etat_flasque_" + c])]);
    if (voit("etat_arbre_" + c)) l.push(["État visuel de l'arbre " + lib + " : " + clean(v["etat_arbre_" + c])]);
  });
  COTES.forEach(([c, lib]) => { if (voit("usinage_" + c) && v["usinage_" + c] === "Oui") l.push(["Usinage nécessaire " + lib]); });
  return l;
}
function etatsBobinage(v, voit) {
  const l = [];
  if (voit("etat_bobinage")) l.push(["État visuel du bobinage : " + clean(v.etat_bobinage)]);
  if (voit("etat_rotor")) l.push(["État visuel du rotor : " + clean(v.etat_rotor)]);
  if (voit("etat_ventilateur") && v.ventilateur_present !== "Non") l.push(["État du ventilateur de refroidissement : " + clean(v.etat_ventilateur)]);
  return l;
}
const enBloc = (lignes) => (lignes.length ? [{ t: "lignes", lignes }] : []);

// "CD, DN" -> "CD et DN" ; "AD, CB, DN" -> "AD, CB et DN"
export function listeEt(texte) {
  const l = String(texte || "").split(",").map((s) => s.trim()).filter(Boolean);
  if (l.length <= 1) return l[0] || "";
  return l.slice(0, -1).join(", ") + " et " + l[l.length - 1];
}

// Sections cochées dans le formulaire du rapport (tout est inclus par défaut)
export function sectionsActives(data) {
  try {
    const s = JSON.parse((data && data.sections) || "{}");
    return { electrique: s.electrique !== false, avant: s.avant !== false, mecanique: s.mecanique !== false, apres: s.apres !== false, conclusion: s.conclusion !== false, iso: s.iso !== false, releve: s.releve !== false };
  } catch (e) { return { electrique: true, avant: true, mecanique: true, apres: true, conclusion: true, iso: true, releve: true }; }
}

// Captures ADX prises sur la fiche (case photo dont le nom contient « ADX », ex. « Mesure ADX » ajoutée dans la Maintenance) :
// elles vont d'office avec les captures d'appareil du rapport. data.adx_fiche garde, par photo, le commentaire et le retrait décidés dans la page du rapport.
export const estPhotoAdx = (p) => /\bADX/i.test(String((p && p.categorie_nom) || ""));
export function reglagesAdxFiche(data) {
  try { const o = JSON.parse((data && data.adx_fiche) || "{}"); return o && typeof o === "object" && !Array.isArray(o) ? o : {}; } catch (e) { return {}; }
}
export function capturesFiche(data, fiche) {
  const reglages = reglagesAdxFiche(data);
  return (fiche || []).filter(estPhotoAdx).map((p) => {
    const r = reglages[p.storage_path] || {};
    return { cle: p.storage_path, url: p.url, caption: r.caption || "", masque: !!r.masque };
  });
}
function capturesAppareil(data, fiche) {
  let main = [];
  try { const a = JSON.parse((data && data.adx_captures) || "[]"); if (Array.isArray(a)) main = a; } catch (e) { /* aucune capture ajoutée à la main */ }
  return [...capturesFiche(data, fiche).filter((c) => !c.masque), ...main];
}

// photos._meta (ajouté par les pages de rapport, jamais enregistré) : { type, fiche:[{categorie_nom,url}], champs:{id:{type,label}}, config (brouillon de l'éditeur, sinon la publiée) }
// Mesures ADX de la fiche, imprimées dans tous les rapports (demande du 28/12/2026). Mêmes conditions que la fiche : la case
// que le variateur masque n'est pas imprimée, ni la valeur d'une mesure « Non fait ».
function lignesAdx(v) {
  const sv = v.sur_variateur;
  return [["adx_resultat", "adx_valeur", "", !sv], ["adx_resultat_var", "adx_valeur_var", " avec variateur", sv !== "Non"], ["adx_resultat_novar", "adx_valeur_novar", " sans variateur", sv !== "Oui"]]
    .filter(([r, , , visible]) => visible && has(v[r]))
    .map(([r, val, lib]) => {
      const [nombre, unite] = String(v[r] === "Non fait" ? "" : v[val] || "").split("_"); // "200_GΩ" -> "200 GΩ"
      return ["Mesure ADX" + lib + " : " + clean(v[r]) + (nombre ? " (" + nombre + " " + (unite || "GΩ") + ")" : "")];
    });
}

// le rapport, avec sous chaque photo le commentaire saisi à la prise de vue (legendes.js)
export function construireRapport(v, data, photos) {
  const meta = (photos && photos._meta) || {};
  return annoterModele(construireSansLegendes(v, data, photos), { ...legendesDe(v), ...meta.legendes });
}
function construireSansLegendes(v, data, photos) {
  v = valeursSansMoteur(v || {}); data = data || {}; photos = photos || {};
  const meta = photos._meta || null;
  const ctxPerso = { v, champs: (meta && meta.champs) || {}, fiche: (meta && meta.fiche) || [] };
  if (meta && meta.type === "Pompe") return estPompeDip(v) ? construireRapportDip(v, data, photos, meta, ctxPerso) : construireRapportPompe(v, data, photos, meta, ctxPerso);
  if (meta && meta.type === "Ventilateur") return construireRapportVentilateur(v, data, photos, meta, ctxPerso);
  const txt = (id) => clean(v[id]);
  const num = (id, unite) => (has(v[id]) ? String(v[id]).trim() + (unite ? " " + unite : "") : "");
  // valeur d'isolement "346_GΩ" -> "346 GΩ"
  const isol = (id) => { const p = String(v[id] || "").split("_"); return p[0] ? p[0] + " " + (p[1] || "GΩ") : ""; };
  const dar = (id) => (has(v[id]) ? " avec un DAR de " + String(v[id]).trim() : "");
  const sec = sectionsActives(data);
  const notes = lignesNotes(v, data, meta), voit = caseRemplie(v, meta);
  const fr = (d) => { try { const x = new Date(d); return isNaN(x.getTime()) ? "" : x.toLocaleDateString("fr-FR"); } catch (e) { return ""; } };
  const maintenant = new Date();
  const moisAnnee = has(data.mois_annee) ? String(data.mois_annee).trim() : String(maintenant.getMonth() + 1).padStart(2, "0") + "/" + maintenant.getFullYear();
  const dateRapport = data.date ? fr(data.date) : fr(maintenant);

  // verdict "Conforme" / "Non conforme" / texte libre -> morceau de phrase
  const verdict = (cle) => {
    const val = data[cle] || "";
    if (val === "Conforme") return { v: "ok", txt: "conforme" };
    if (val === "Non conforme") return { v: "ko", txt: "non conforme" };
    if (val.indexOf("Autre:") === 0 && has(clean(val))) return { v: "libre", txt: clean(val) };
    return null;
  };

  // ── identification du matériel ────────────────────────────────────
  const typeLibre = txt("type_materiel_libre");
  const unitePuiss = v.puissance__unite || "kW";
  const puissance = num("puissance", unitePuiss);
  const marque = txt("marque_moteur");
  const serie = txt("numero_serie");
  const objet = typeLibre || "Moteur";
  const couverture = {
    titre: "Rapport d'entretien",
    objet: [typeLibre ? typeLibre + " — moteur" : "Moteur", marque, puissance].filter(Boolean).join(" "),
    serie: serie ? "N° de série " + serie : "",
    cible: [txt("client"), txt("de")].filter(Boolean).join(" — "),
    date: moisAnnee,
  };
  const descriptionPlaque = [
    typeLibre ? typeLibre + " — moteur" : "Moteur", marque, puissance,
    txt("vitesse") ? txt("vitesse") + " tr/mn" : "",
    txt("type_moteur") ? "type : " + txt("type_moteur") : "",
    serie ? "N° " + serie : "",
  ].filter(Boolean).join(" ");

  // ── page d'identification ─────────────────────────────────────────
  const identite = [
    ["Client", txt("client")],
    ["Référence chantier", txt("de")],
    ["Adresse du chantier", data.adresse_chantier],
    ["Contact sur place", data.contact],
    ["Référence ou localisation", txt("materiel_lieu")],
    ["N° / date commande achat", data.commande_achat],
    ["Bordereau d'expédition", data.bordereau],
    ["Date de réception", v.date_entree ? fr(v.date_entree) : ""],
    ["Date de fin des travaux", v.date_fin_travaux ? fr(v.date_fin_travaux) : ""],
    ["Départ de nos ateliers", data.date_depart ? fr(data.date_depart) : ""],
    ["Demande du client", demandeClient(v, data)],
    ["Descriptif des travaux réalisés par " + SOCIETE.nom, data.descriptif_travaux],
  ].filter((f) => has(f[1])).map((f) => ({ k: f[0], v: String(f[1]).trim() }));

  const chapitres = [];
  const ajouter = (id, titre, blocs) => { if (blocs.length) chapitres.push({ id, titre, blocs }); };

  // ── 1. Norme ISO + plaque signalétique ────────────────────────────
  {
    const b = [{ t: "iso" }];
    if (sec.electrique && (photos.plaque_moteur || descriptionPlaque)) {
      b.push({ t: "sous", id: "iso.plaque", txt: "Photo plaque moteur" });
      if (descriptionPlaque) b.push({ t: "para", parts: [descriptionPlaque] });
      if (photos.plaque_moteur) b.push({ t: "img", url: photos.plaque_moteur, taille: "moyenne" });
    }
    ajouter("iso", "Norme ISO et identification du matériel", b);
  }

  // ── 2. Mesures avant entretien ────────────────────────────────────
  {
    const b = [];
    if (sec.electrique && photos.vue_ensemble) {
      b.push({ t: "sous", id: "avant.arrivee", txt: "Photo à l'arrivée du " + (typeLibre ? "matériel" : "moteur") });
      b.push({ t: "img", url: photos.vue_ensemble, taille: "grande" });
    }
    const essai = [];
    if (sec.avant) {
      const lignes = [];
      if (num("vib_av_mms_avant")) lignes.push(["Mesure de vibration et de Ge CC : " + num("vib_av_mms_avant", "mm/s") + (num("vib_av_ge_avant") ? " " + num("vib_av_ge_avant", "Ge") : "")]);
      if (num("vib_ar_mms_avant")) lignes.push(["Mesure de vibration et de Ge COC : " + num("vib_ar_mms_avant", "mm/s") + (num("vib_ar_ge_avant") ? " " + num("vib_ar_ge_avant", "Ge") : "")]);
      const intAvant = [num("int_p1_avant", "A"), num("int_p2_avant", "A"), num("int_p3_avant", "A")].filter(Boolean);
      if (intAvant.length) lignes.push(["Le moteur consomme à vide sous 400 V " + intAvant.join(", ") + " par phase."]);
      const pair = [photos.skf_av_dem && { url: photos.skf_av_dem, legende: "Côté commande" }, photos.skf_ar_dem && { url: photos.skf_ar_dem, legende: "Côté opposé commande" }].filter(Boolean);
      const cVibAvant = conclusionVibrations(v, "avant", "avant entretien"); // petite conclusion : vitesse ≤ 3 mm/s, Ge ≤ 1 (2 pour un roulement NU)
      if (pair.length || lignes.length || has(data.commentaire_vibration_avant) || cVibAvant) {
        essai.push({ t: "sous", id: "avant.essai", txt: "Essai mécanique avant démontage" });
        if (pair.length) essai.push({ t: "paire", items: pair });
        if (lignes.length) essai.push({ t: "lignes", lignes });
        if (has(data.commentaire_vibration_avant)) essai.push({ t: "para", parts: [String(data.commentaire_vibration_avant).trim()] });
        if (cVibAvant) essai.push({ t: "para", parts: cVibAvant.parts });
      }
      if (essai.length) b.push(...blocNotes(notes, ["reception"], "Observations à la réception"), ...essai, ...blocNotes(notes, ["arrivee"]));
      else b.push(...blocNotes(notes, ["reception", "arrivee"], "Observations à la réception"));
    }
    ajouter("avant", "Mesures avant entretien", b);
  }

  // ── 3. Photo et observation au démontage ──────────────────────────
  if (sec.mecanique) {
    const b = [];
    const pair = [photos.stator_av && { url: photos.stator_av, legende: "Côté commande" }, photos.stator_ar && { url: photos.stator_ar, legende: "Côté opposé commande" }].filter(Boolean);
    if (pair.length) b.push({ t: "paire", items: pair });
    if (has(data.commentaire_demontage)) b.push({ t: "para", parts: [String(data.commentaire_demontage).trim()] });
    b.push(...enBloc(etatsBobinage(v, voit)), ...blocNotes(notes, ["demontage", "organe"]));
    ajouter("demontage", "Photo et observation au démontage", b);
  }

  // ── 4. Mesure des parties mécaniques ──────────────────────────────
  if (sec.mecanique) {
    const b = [];
    const lignes = [];
    const portee = (libelle, valId, verdictKey) => {
      const val = num(valId, "mm"); if (!val) return;
      const vd = verdict(verdictKey);
      lignes.push([libelle + " est de " + val + (vd ? ", cette valeur est " : "."), ...(vd ? [vd, "."] : [])]);
    };
    portee("La portée interne côté commande", "mesure_arbre_av", "verdict_arbre_av");
    portee("La portée extérieure côté commande", "mesure_flasque_av", "verdict_flasque_av");
    portee("La portée interne côté opposé commande", "mesure_arbre_ar", "verdict_arbre_ar");
    portee("La portée extérieure côté opposé commande", "mesure_flasque_ar", "verdict_flasque_ar");
    lignes.push(...etatsPortees(v, voit));
    COTES.forEach(([c, lib]) => { if (voit("etat_roulement_" + c)) lignes.push(["État du roulement déposé " + lib + " : " + clean(v["etat_roulement_" + c]) + (v["roulement_" + c + "_change"] === "Oui" ? " — roulement changé" : "")]); });
    if (lignes.length) b.push({ t: "lignes", lignes });
    if (has(data.commentaire_roulements)) b.push({ t: "para", parts: [String(data.commentaire_roulements).trim()] });
    const roul = [];
    if (txt("type_roulement_av")) roul.push(["Roulement installé : " + txt("type_roulement_av") + " côté commande"]);
    if (txt("type_roulement_ar")) roul.push(["Roulement installé : " + txt("type_roulement_ar") + " côté opposé commande"]);
    if (roul.length) b.push({ t: "lignes", lignes: roul });
    ajouter("mesures", "Mesure des parties mécaniques", b);
  }

  // ── 5. Rapport électrique du bobinage ─────────────────────────────
  if (sec.electrique) {
    const b = [];
    const lignes = [];
    if (isol("isol_uv")) lignes.push(["U / V = " + isol("isol_uv") + " / 1000 V" + dar("isol_uv_dar")]);
    if (isol("isol_vw")) lignes.push(["V / W = " + isol("isol_vw") + " / 1000 V" + dar("isol_vw_dar")]);
    if (isol("isol_wu")) lignes.push(["W / U = " + isol("isol_wu") + " / 1000 V" + dar("isol_wu_dar")]);
    const vBob = verdict("verdict_bobinage");
    if (vBob) lignes.unshift(["Les valeurs d'isolement entre enroulements sont ", vBob, lignes.length ? " :" : "."]);
    const serieEt = derniereSerie(v, ""); // dernière série de mesures de l'étuvage (etuvage.js) : ce sont les valeurs finales
    if (isol("isol_enroul_min" + serieEt)) lignes.push(["Isolement entre enroulements, plus petite valeur : " + isol("isol_enroul_min" + serieEt) + dar("isol_enroul_min" + serieEt + "_dar")]);
    const vMasse = verdict("verdict_masse");
    if (isol("isol_masse")) lignes.push(vMasse ? ["L'isolement à la masse est ", vMasse, " : " + isol("isol_masse") + dar("isol_masse_dar")] : ["Isolement à la masse : " + isol("isol_masse") + dar("isol_masse_dar")]);
    else if (vMasse) lignes.push(["L'isolement à la masse est ", vMasse, "."]);
    lignes.push(...lignesAdx(v));
    if (lignes.length) b.push({ t: "lignes", lignes });
    b.push(...blocNotes(notes, ["electrique"]));
    capturesAppareil(data, ctxPerso.fiche).forEach((c) => { if (c && c.url) b.push({ t: "capture", url: c.url, legende: has(c.caption) ? String(c.caption).trim() : "" }); });
    const nettoyage = v.nettoyage_hp === "Oui", etuvage = v.etuvage_stator === "Oui";
    const apres = nettoyage && etuvage ? " après nettoyage et étuvage" : nettoyage ? " après nettoyage" : etuvage ? " après étuvage" : "";
    ajouter("electrique", "Rapport électrique du bobinage" + apres, b);
  }

  // ── 6. Mesures après entretien ────────────────────────────────────
  if (sec.apres) {
    const b = [];
    const vib = [];
    if (num("vib_av_mms_apres")) vib.push(num("vib_av_mms_apres", "mm/s") + " CC");
    if (num("vib_ar_mms_apres")) vib.push(num("vib_ar_mms_apres", "mm/s") + " COC");
    const pair = [photos.skf_av_rem && { url: photos.skf_av_rem, legende: "CC — côté commande" }, photos.skf_ar_rem && { url: photos.skf_ar_rem, legende: "COC — côté opposé commande" }].filter(Boolean);
    const cVibApres = conclusionVibrations(v, "apres", "après entretien");
    const geApres = lignesGeMoteur(v, "apres");
    if (vib.length || pair.length || cVibApres || geApres.length) {
      b.push({ t: "sous", id: "apres.essai", txt: "Essai mécanique après entretien et remplacement des roulements" });
      if (vib.length) b.push({ t: "para", parts: ["Le moteur vibre à " + vib.join(" et ") + " pour une norme à 3 mm/s."] });
      if (geApres.length) b.push({ t: "lignes", lignes: geApres });
      if (cVibApres) b.push({ t: "para", parts: cVibApres.parts });
      if (pair.length) b.push({ t: "paire", items: pair });
    }
    const int400 = [num("int_p1_apres", "A"), num("int_p2_apres", "A"), num("int_p3_apres", "A")].filter(Boolean);
    const int560 = [num("int_560_p1_apres", "A"), num("int_560_p2_apres", "A"), num("int_560_p3_apres", "A")].filter(Boolean);
    const conso = [];
    if (int400.length) conso.push(["Le moteur consomme à vide sous 400 V " + int400.join(", ") + " par phase."]);
    if (int560.length) conso.push(["Le moteur consomme sous 560 V " + int560.join(", ") + " par phase."]);
    if (has(data.ensemble_libre)) {
      const e = String(data.ensemble_libre).trim();
      conso.push([/^l['’]ensemble/i.test(e) ? e : "L'ensemble est " + e + (/[.!]$/.test(e) ? "" : ".")]);
    }
    if (conso.length) {
      b.push({ t: "sous", id: "apres.conso", txt: "Mesure électrique lors des essais en rotation à vide et en charge" });
      b.push({ t: "lignes", lignes: conso });
    }
    b.push(...blocNotes(notes, ["apres"]));
    ajouter("apres", "Mesures après entretien", b);
  }

  // ── 7. Conclusion ─────────────────────────────────────────────────
  if (sec.conclusion) {
    const b = [];
    const vm = verdict("verdict_meca"), ve = verdict("verdict_elec");
    const lignes = [];
    if (vm) lignes.push(["Le moteur est ", vm, " mécaniquement"]);
    if (ve) lignes.push(["Le moteur est ", ve, " électriquement"]);
    if (lignes.length) b.push({ t: "lignes", lignes });
    b.push(...blocNotes(notes, ["conclusion"]));
    if (data.photo_apres_url) b.push({ t: "img", url: data.photo_apres_url, taille: "petite", legende: "Le " + (typeLibre ? "matériel" : "moteur") + " après entretien" });
    if (has(data.commentaire_apres)) { b.push({ t: "sous", id: "conclusion.depart", txt: "Départ de nos ateliers" }); b.push({ t: "para", parts: [String(data.commentaire_apres).trim()] }); }
    const sign = [];
    if (has(data.certifie_par)) sign.push(["Entretien certifié conforme par " + listeEt(data.certifie_par) + " le " + dateRapport]);
    if (has(data.realise_par)) sign.push(["Rapport réalisé par " + listeEt(data.realise_par) + " le " + dateRapport]);
    if (sign.length) b.push({ t: "lignes", lignes: sign, espace: true });
    if (has(data.materiel_controle)) {
      b.push({ t: "sous", id: "conclusion.materiel", txt: "Liste du matériel utilisé et date de validité pour effectuer ce rapport" });
      b.push({ t: "lignes", lignes: String(data.materiel_controle).split(/\r?\n/).map((s) => s.trim()).filter(Boolean).map((s) => [s]), petit: true });
    }
    ajouter("conclusion", "Conclusion", b);
  }

  const modele = {
    objet,
    de: txt("de"),
    client: txt("client"),
    entete: "Rapport d'entretien — " + [txt("de"), txt("client")].filter(Boolean).join(" — "),
    couverture,
    societe: SOCIETE,
    identite,
    chapitres,
    sommaire: chapitres.map((c, i) => (i + 1) + ". " + c.titre),
  };
  return meta && meta.type ? appliquerChapitres(modele, configDuType(meta.type, meta.config), ctxPerso, ANCRES_MOTEUR) : modele;
}

// Rapport d'une pompe DIP : page de garde avec la photo de l'ensemble, identification, puis relevé du moteur à l'arrivée, pompe, relevé du nouveau moteur et conclusion.
// photos : dip_vue (couverture), dip_ancien, dip_pompe, dip_nouveau ; textes : data.dip_pompe_texte, data.dip_conclusion (une phrase par ligne)
function construireRapportDip(v, data, photos, meta, ctxPerso) {
  const txt = (id) => clean(v[id]);
  const maintenant = new Date();
  const moisAnnee = has(data.mois_annee) ? String(data.mois_annee).trim() : String(maintenant.getMonth() + 1).padStart(2, "0") + "/" + maintenant.getFullYear();
  const fr = (d) => { try { const x = new Date(d); return isNaN(x.getTime()) ? "" : x.toLocaleDateString("fr-FR"); } catch (e) { return ""; } };
  const dateRapport = data.date ? fr(data.date) : fr(maintenant);
  const de = txt("de");
  const notes = lignesNotes(v, data, meta);
  const couverture = { titre: "Rapport de travaux" + (de ? " " + de : ""), objet: "", serie: "", cible: "", date: moisAnnee, photo: (photos && photos.dip_vue) || null };
  const identite = [
    ["Client", txt("client")],
    ["Référence", txt("materiel_lieu")],
    ["N° de chantier", de],
    ["N° de commande", data.commande_achat],
    ["Date de réception", v.date_entree ? fr(v.date_entree) : ""],
    ["Date de fin des travaux", v.date_fin_travaux ? fr(v.date_fin_travaux) : ""],
    ["Date d'intervention", moisAnnee],
    ["Demande du client", demandeClient(v, data)],
    ["Descriptif des travaux réalisés", data.descriptif_travaux],
  ].filter((f) => has(f[1])).map((f) => ({ k: f[0], v: String(f[1]).trim() }));
  const chapitres = [];
  const ajouter = (id, titre, blocs) => { if (blocs.length) chapitres.push({ id, titre, blocs }); };
  const photo = (cle) => (photos && photos[cle] ? [{ t: "img", url: photos[cle], taille: "mini" }] : []);
  ajouter("ancien", "Relevé d'information du moteur à l'arrivée", [...photo("dip_ancien"), ...blocNotes(notes, ["reception", "arrivee"])]);
  {
    const mesures = lignesAdx(v);
    const b = [...enBloc(mesures), ...blocNotes(notes, ["electrique"])];
    capturesAppareil(data, meta && meta.fiche).forEach((c) => { if (c && c.url) b.push({ t: "capture", url: c.url, legende: has(c.caption) ? String(c.caption).trim() : "" }); });
    ajouter("electrique", "Informations électriques", b);
  }
  {
    const b = [];
    const t = has(data.dip_pompe_texte) ? String(data.dip_pompe_texte).trim() : (photos && photos.dip_pompe ? DIP_POMPE_TEXTE_DEFAUT : "");
    if (t) b.push({ t: "para", parts: [t] });
    photo("dip_pompe").forEach((x) => b.push(x));
    b.push(...blocNotes(notes, ["demontage", "organe"]));
    ajouter("pompe", "Pompe", b);
  }
  ajouter("nouveau", "Relevé d'information du nouveau moteur", photo("dip_nouveau"));
  {
    const b = [];
    const lignes = String(has(data.dip_conclusion) ? data.dip_conclusion : "").split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
    if (lignes.length) b.push({ t: "lignes", lignes: lignes.map((s) => [s]) });
    b.push(...blocNotes(notes, ["apres", "conclusion"]));
    const sign = [];
    if (has(data.certifie_par)) sign.push(["Entretien certifié conforme par " + listeEt(data.certifie_par) + " le " + dateRapport]);
    if (has(data.realise_par)) sign.push(["Rapport réalisé par " + listeEt(data.realise_par) + " le " + dateRapport]);
    if (sign.length) b.push({ t: "lignes", lignes: sign, espace: true });
    ajouter("conclusion", "Conclusion", b);
  }
  const modele = {
    objet: "Pompe DIP",
    de,
    client: txt("client"),
    entete: "Rapport de travaux — " + [de, txt("client")].filter(Boolean).join(" — "),
    titreIdentite: "Rapport de travaux",
    couverture,
    societe: SOCIETE,
    identite,
    chapitres,
    sommaire: chapitres.map((c, i) => (i + 1) + ". " + c.titre),
  };
  return appliquerChapitres(modele, configDuType(meta.type, meta.config), ctxPerso, ANCRES_DIP);
}

// Rapport d'une pompe autre que DIP : « Rapport de travaux » (entretien) ou « Rapport d'expertise » (diagnostic), UN SEUL modèle pour tous (demande du 29/10/2026), d'après les rapports
// Delpharm DE7334 / DE7183 (entretien) et Palm DE7224 / DE7372 (expertise). Tout ce que la fiche sait est repris ; le reste se saisit dans la page du rapport (data.*). Mieux vaut trop que pas assez :
// on supprime dans le formulaire (sections décochées, textes vidés) ou dans la page Maintenance → Rapports.
// photos : pompe_vue (page de garde), plaque_moteur, plaque_pompe, skf_av_dem / skf_ar_dem (moteur, à l'arrivée), skf_av_p / skf_ar_p (pompe), stator_av / stator_ar, skf_av_ms / skf_ar_ms (moteur seul),
// skf_av_rem / skf_ar_rem (ensemble après entretien), pompe_courbe, pompe_banc, pompe_dem1…4 (après démontage), apres.
function aidePompe(v, data) {
  const txt = (id) => clean(v[id]);
  const num = (id, unite) => (has(v[id]) ? String(v[id]).trim() + (unite ? " " + unite : "") : "");
  // valeur d'une case du moteur : « _m » (moteur d'une pompe) d'abord, sinon la case de la fiche moteur
  const nm = (id, unite) => (has(v[id + "_m"]) ? num(id + "_m", unite) : num(id, unite));
  const isol = (id) => { const p = String(v[id] || "").split("_"); return p[0] ? p[0] + " " + (p[1] || "GΩ") : ""; };
  const dar = (id) => (has(v[id]) ? " avec un DAR de " + String(v[id]).trim() : "");
  const fr = (d) => { try { const x = new Date(d); return isNaN(x.getTime()) ? "" : x.toLocaleDateString("fr-FR"); } catch (e) { return ""; } };
  const maintenant = new Date();
  const moisAnnee = has(data.mois_annee) ? String(data.mois_annee).trim() : String(maintenant.getMonth() + 1).padStart(2, "0") + "/" + maintenant.getFullYear();
  const dateRapport = data.date ? fr(data.date) : fr(maintenant);
  const verdict = (cle) => {
    const val = data[cle] || "";
    if (val === "Conforme") return { v: "ok", txt: "conforme" };
    if (val === "Non conforme") return { v: "ko", txt: "non conforme" };
    if (val.indexOf("Autre:") === 0 && has(clean(val))) return { v: "libre", txt: clean(val) };
    return null;
  };
  const nombre = (x) => { const n = parseFloat(String(x == null ? "" : x).replace(",", ".")); return isNaN(n) ? null : n; };
  const virgule = (n) => String(Math.round(n * 100) / 100).replace(".", ",");
  return { txt, num, nm, isol, dar, fr, moisAnnee, dateRapport, verdict, nombre, virgule };
}

function construireRapportPompe(v, data, photos, meta, ctxPerso) {
  photos = photos || {};
  const nature = naturePompe(data), expertise = nature === "expertise";
  const { txt, num, nm, isol, dar, fr, moisAnnee, dateRapport, verdict, nombre, virgule } = aidePompe(v, data);
  const sec = sectionsActives(data);
  const de = txt("de");
  const notes = lignesNotes(v, data, meta, nature), voit = caseRemplie(v, meta);
  const chapitres = [];
  const ajouter = (id, titre, blocs) => { if (blocs.length) chapitres.push({ id, titre, blocs }); };
  const ligne = (lib, val) => (has(val) ? [lib + " : " + String(val).trim()] : null);
  const lignes = (...l) => l.filter(Boolean);
  const img = (cle, taille) => (photos[cle] ? [{ t: "img", url: photos[cle], taille: taille || "moyenne" }] : []);
  const paire = (a, b) => { const it = [photos[a[0]] && { url: photos[a[0]], legende: a[1] }, photos[b[0]] && { url: photos[b[0]], legende: b[1] }].filter(Boolean); return it.length ? [{ t: "paire", items: it }] : []; };
  const para = (t) => (has(t) ? [{ t: "para", parts: [String(t).trim()] }] : []);

  // ── page de garde et identification ────────────────────────────────
  const couverture = { titre: (expertise ? "Rapport d'expertise" : "Rapport de travaux") + (de ? " " + de : ""), objet: "", serie: "", cible: "", date: moisAnnee, photo: photos.pompe_vue || null };
  const dateLib = expertise ? "Date d'intervention" : "Date de mise à disposition en agence";
  const identite = [
    ["Client", txt("client")],
    ["Référence ou localisation", txt("materiel_lieu")],
    ["N° de chantier", de],
    ["Adresse du chantier", data.adresse_chantier],
    ["Contact sur place", data.contact],
    ["N° de commande client", data.commande_achat],
    ["Bordereau d'expédition", data.bordereau],
    ["Date de réception", v.date_entree ? fr(v.date_entree) : ""],
    ["Date de fin des travaux", v.date_fin_travaux ? fr(v.date_fin_travaux) : ""],
    [dateLib, data.date_depart ? fr(data.date_depart) : ""],
    ["Demande du client", demandeClient(v, data)],
    ["Descriptif des travaux réalisés par " + SOCIETE.nom, data.descriptif_travaux],
  ].filter((f) => has(f[1])).map((f) => ({ k: f[0], v: String(f[1]).trim() }));

  // ── 1. Norme ISO (toujours, comme pour les moteurs) ────────────────
  ajouter("iso", "Norme ISO", [{ t: "iso" }]);

  // ── 2. Relevé d'information : moteur et pompe ──────────────────────
  {
    const b = [...para(data.remarque_releve), ...blocNotes(notes, ["reception"], "Observations à la réception")];
    const unitePuiss = v.puissance__unite || "kW";
    const moteur = lignes(
      has(txt("marque_moteur")) || has(v.puissance) || has(v.vitesse) ? ["Moteur : " + [txt("marque_moteur"), num("puissance", unitePuiss), has(v.vitesse) ? txt("vitesse") + " tr/mn" : ""].filter(Boolean).join(" ")] : null,
      ligne("Type", txt("type_moteur")), ligne("N° de série", txt("numero_serie")), ligne("Tension", num("tension", "V")), ligne("Fixation", txt("fixation")));
    if (moteur.length || photos.plaque_moteur) {
      b.push({ t: "sous", id: "releve.moteur", txt: "Moteur" });
      if (moteur.length) b.push({ t: "lignes", lignes: moteur });
      b.push(...img("plaque_moteur"));
    }
    // « Type de pompe : Autre » avec le modèle écrit à côté (famille_pompe = « Autre:… »)
    const precision = String(v.famille_pompe || "").startsWith("Autre:") ? txt("famille_pompe") : "";
    const pompe = lignes(
      has(txt("marque_pompe")) ? ["Pompe : " + txt("marque_pompe")] : null,
      ligne("Type", txt("modele_pompe")), ligne(has(v.modele_pompe) ? "Modèle" : "Type", precision), ligne("N° de série", txt("numero_serie_pompe")), ligne("Débit nominal", txt("debit_nominal")), ligne("Pression nominale", txt("pression_nominale")),
      ligne("Fluide pompé", txt("type_fluide")), ligne("Température du fluide", txt("temperature_fluide")));
    if (pompe.length || photos.plaque_pompe) {
      b.push({ t: "sous", id: "releve.pompe", txt: "Pompe" });
      if (pompe.length) b.push({ t: "lignes", lignes: pompe });
      b.push(...img("plaque_pompe"));
    }
    ajouter("releve", "Relevé d'information", b);
  }

  // ── 3. Informations électriques ────────────────────────────────────
  if (sec.electrique) {
    const b = [];
    const l = [];
    if (has(txt("couplage"))) l.push(["Couplage : " + txt("couplage")]);
    const vBob = verdict("verdict_bobinage"), vMasse = verdict("verdict_masse");
    if (isol("isol_masse")) l.push(vMasse ? ["L'isolement entre enroulements et la masse est ", vMasse, " : " + isol("isol_masse") + dar("isol_masse_dar")] : ["Isolement entre enroulements et la masse : " + isol("isol_masse") + dar("isol_masse_dar")]);
    else if (vMasse) l.push(["L'isolement à la masse est ", vMasse, "."]);
    const ph = [];
    if (isol("isol_uv")) ph.push(["Isolement entre U et V : " + isol("isol_uv") + dar("isol_uv_dar")]);
    if (isol("isol_vw")) ph.push(["Isolement entre V et W : " + isol("isol_vw") + dar("isol_vw_dar")]);
    if (isol("isol_wu")) ph.push(["Isolement entre W et U : " + isol("isol_wu") + dar("isol_wu_dar")]);
    if (vBob) l.push(["Les valeurs d'isolement entre enroulements sont ", vBob, ph.length ? " :" : "."]);
    l.push(...ph);
    const serieEt = derniereSerie(v, "");
    if (isol("isol_enroul_min" + serieEt)) l.push(["Isolement entre enroulements, plus petite valeur : " + isol("isol_enroul_min" + serieEt) + dar("isol_enroul_min" + serieEt + "_dar")]);
    l.push(...lignesAdx(v));
    if (l.length) b.push({ t: "lignes", lignes: l });
    b.push(...blocNotes(notes, ["electrique"]));
    capturesAppareil(data, meta && meta.fiche).forEach((c) => { if (c && c.url) b.push({ t: "capture", url: c.url, legende: has(c.caption) ? String(c.caption).trim() : "" }); });
    const nettoyage = v.nettoyage_hp === "Oui" || v.nettoyage_hp_m === "Oui", etuvage = v.etuvage_stator === "Oui" || v.etuvage_stator_m === "Oui";
    const apres = nettoyage && etuvage ? " après nettoyage et étuvage" : nettoyage ? " après nettoyage" : etuvage ? " après étuvage" : "";
    ajouter("electrique", "Informations électriques" + apres, b);
  }

  // ── 4. Rapport mécanique : rotation à l'arrivée, moteur, partie hydraulique ──
  if (sec.avant || sec.mecanique) {
    const b = [];
    if (sec.avant) {
      const l = [];
      const cvm = [nm("vib_av_mms_avant", "mm/s") && "avant (côté commande) " + nm("vib_av_mms_avant", "mm/s"), nm("vib_ar_mms_avant", "mm/s") && "arrière (côté opposé) " + nm("vib_ar_mms_avant", "mm/s")].filter(Boolean);
      const cge = [nm("vib_av_ge_avant", "Ge") && "avant " + nm("vib_av_ge_avant", "Ge"), nm("vib_ar_ge_avant", "Ge") && "arrière " + nm("vib_ar_ge_avant", "Ge")].filter(Boolean);
      if (cvm.length) l.push(["Moteur — mesure de vibration : " + cvm.join(", ")]);
      if (cge.length) l.push(["Moteur — mesure d'accélération (Ge) : " + cge.join(", ")]);
      const pvm = [num("vib_p_av_mms_avant", "mm/s") && "avant " + num("vib_p_av_mms_avant", "mm/s"), num("vib_p_ar_mms_avant", "mm/s") && "arrière " + num("vib_p_ar_mms_avant", "mm/s")].filter(Boolean);
      const pge = [num("vib_p_av_ge_avant", "Ge") && "avant " + num("vib_p_av_ge_avant", "Ge"), num("vib_p_ar_ge_avant", "Ge") && "arrière " + num("vib_p_ar_ge_avant", "Ge")].filter(Boolean);
      if (pvm.length) l.push(["Pompe — mesure de vibration : " + pvm.join(", ")]);
      if (pge.length) l.push(["Pompe — mesure d'accélération (Ge) : " + pge.join(", ")]);
      const intAvant = [nm("int_p1_avant", "A"), nm("int_p2_avant", "A"), nm("int_p3_avant", "A")].filter(Boolean);
      if (intAvant.length) l.push(["Le moteur consomme à vide sous 400 V " + intAvant.join(", ") + " par phase."]);
      const intPompe = [num("int_p1_avant_p", "A"), num("int_p2_avant_p", "A"), num("int_p3_avant_p", "A")].filter(Boolean);
      if (intPompe.length) l.push(["L'ensemble consomme " + intPompe.join(", ") + " par phase (essai de la pompe)."]);
      const c = conclusionVibrations(v, "avant", expertise ? "à l'arrivée" : "avant entretien");
      if (l.length || photos.skf_av_dem || photos.skf_ar_dem || photos.skf_av_p || photos.skf_ar_p || c || has(data.commentaire_vibration_avant)) {
        b.push({ t: "sous", id: "mecanique.rotation", txt: expertise ? "Essai en rotation à l'arrivée (en charge et en eau)" : "Essai en rotation à l'arrivée : mesure électrique, vibratoire et spectrale avant démontage" });
        if (l.length) b.push({ t: "lignes", lignes: l });
        b.push(...paire(["skf_av_dem", "Moteur — côté commande"], ["skf_ar_dem", "Moteur — côté opposé commande"]));
        b.push(...paire(["skf_av_p", "Pompe — avant"], ["skf_ar_p", "Pompe — arrière"]));
        b.push(...para(data.commentaire_vibration_avant));
        if (c) b.push({ t: "para", parts: c.parts });
      }
      b.push(...blocNotes(notes, ["arrivee"]));
    }
    if (sec.mecanique) {
      // moteur : portées, roulements, état des roulements déposés
      const m = [];
      const portee = (lib, valId, cle) => { const val = num(valId, "mm"); if (!val) return; const vd = verdict(cle); m.push([lib + " est de " + val + (vd ? ", cette valeur est " : "."), ...(vd ? [vd, "."] : [])]); };
      portee("La portée interne (portée d'arbre) côté commande", "mesure_arbre_av", "verdict_arbre_av");
      portee("La portée extérieure (portée de flasque) côté commande", "mesure_flasque_av", "verdict_flasque_av");
      portee("La portée interne (portée d'arbre) côté opposé commande", "mesure_arbre_ar", "verdict_arbre_ar");
      portee("La portée extérieure (portée de flasque) côté opposé commande", "mesure_flasque_ar", "verdict_flasque_ar");
      if (txt("type_roulement_av")) m.push(["Roulement installé côté commande : " + txt("type_roulement_av")]);
      if (txt("type_roulement_ar")) m.push(["Roulement installé côté opposé commande : " + txt("type_roulement_ar")]);
      const etat = (id, chg, lib) => { if (!has(v[id])) return; m.push(["État du roulement déposé " + lib + " : " + clean(v[id]) + (v[chg] === "Oui" ? " — roulement changé" : "")]); };
      etat("etat_roulement_av", "roulement_av_change", "côté commande");
      etat("etat_roulement_ar", "roulement_ar_change", "côté opposé commande");
      if (!estSansMoteur(v)) m.push(...etatsPortees(v, voit), ...etatsBobinage(v, voit));
      const nm2 = blocNotes(notes, ["demontage"]);
      if (m.length || nm2.length || has(data.commentaire_roulements) || has(data.commentaire_demontage) || photos.stator_av || photos.stator_ar) {
        b.push({ t: "sous", id: "mecanique.moteur", txt: "Partie mécanique du moteur" });
        if (m.length) b.push({ t: "lignes", lignes: m });
        b.push(...para(data.commentaire_roulements));
        b.push(...paire(["stator_av", "Côté commande"], ["stator_ar", "Côté opposé commande"]));
        b.push(...para(data.commentaire_demontage));
        b.push(...nm2);
      }
      // pompe : partie hydraulique
      const h = [];
      if (has(v.type_gm_fixe) && !garnitureAbsente(v)) h.push(["Garniture mécanique fixe : " + [clean(v.type_gm_fixe), has(v.diametre_gm_fixe) ? "Ø arbre " + String(v.diametre_gm_fixe).trim() : "", has(v.etat_gm_fixe) ? "état " + clean(v.etat_gm_fixe) : ""].filter(Boolean).join(" — ")]);
      if (has(v.type_gm_mobile) && !garnitureAbsente(v)) h.push(["Garniture mécanique mobile : " + [clean(v.type_gm_mobile), has(v.diametre_gm_mobile) ? "Ø arbre " + String(v.diametre_gm_mobile).trim() : "", has(v.etat_gm_mobile) ? "état " + clean(v.etat_gm_mobile) : ""].filter(Boolean).join(" — ")]);
      if (has(v.diametre_nez_roue)) h.push(["Diamètre du nez de roue : " + num("diametre_nez_roue", "mm")]);
      if (has(v.diametre_volute)) h.push(["Diamètre de la volute intérieur : " + num("diametre_volute", "mm")]);
      if (has(v.etat_jc)) h.push(["Joint de corps : " + clean(v.etat_jc) + (v.remplacement_jc === "Oui" ? " — remplacé" + (has(v.matiere_taille_jc) ? " (" + clean(v.matiere_taille_jc) + ")" : "") : "")]);
      [["av", "avant"], ["ar", "arrière"]].forEach(([c, lib]) => {
        if (v["roulement_" + c + "_p_present"] === "Non" || !has(v["type_roulement_" + c + "_p"])) return;
        h.push(["Roulement " + lib + " de la pompe : " + clean(v["type_roulement_" + c + "_p"]) + (has(v["etat_roulement_" + c + "_p"]) ? " — état " + clean(v["etat_roulement_" + c + "_p"]) : "") + (v["roulement_" + c + "_p_change"] === "Oui" ? " — changé" : "")]);
      });
      [["av", "avant"], ["ar", "arrière"]].forEach(([c, lib]) => {
        if (voit("etat_flasque_" + c + "_p")) h.push(["État visuel du flasque " + lib + " de la pompe : " + clean(v["etat_flasque_" + c + "_p"])]);
        if (voit("etat_arbre_" + c + "_p")) h.push(["État visuel de l'arbre " + lib + " de la pompe : " + clean(v["etat_arbre_" + c + "_p"])]);
      });
      const no = blocNotes(notes, ["organe"]);
      if (h.length || no.length) b.push({ t: "sous", id: "mecanique.hydraulique", txt: "Partie hydraulique" }, ...enBloc(h), ...no);
    }
    ajouter("mecanique", "Rapport mécanique", b);
  }

  // ── 5. Niveau global de vibration après entretien : moteur seul, puis moteur + pompe ──
  if (sec.apres) {
    const b = [];
    const vib = (suf, pre) => {
      const l = [];
      const vm = [num("vib_av_mms_apres" + suf, "mm/s") && "avant " + num("vib_av_mms_apres" + suf, "mm/s"), num("vib_ar_mms_apres" + suf, "mm/s") && "arrière " + num("vib_ar_mms_apres" + suf, "mm/s")].filter(Boolean);
      const ge = [num("vib_av_ge_apres" + suf, "Ge") && "avant " + num("vib_av_ge_apres" + suf, "Ge"), num("vib_ar_ge_apres" + suf, "Ge") && "arrière " + num("vib_ar_ge_apres" + suf, "Ge")].filter(Boolean);
      if (vm.length) l.push([pre + "Mesure de vibration " + vm.join(", ")]);
      if (ge.length) l.push([pre + "Mesure d'accélération " + ge.join(", ")]);
      const i400 = [num("int_p1_apres" + suf, "A"), num("int_p2_apres" + suf, "A"), num("int_p3_apres" + suf, "A")].filter(Boolean);
      const i560 = [num("int_560_p1_apres" + suf, "A"), num("int_560_p2_apres" + suf, "A"), num("int_560_p3_apres" + suf, "A")].filter(Boolean);
      if (i400.length) l.push([pre + "Consommation à vide sous 400 V : " + i400.join(", ") + " par phase"]);
      if (i560.length) l.push([pre + "Consommation sous 560 V : " + i560.join(", ") + " par phase"]);
      return l;
    };
    const seul = vib("_ms", "");
    const cSeul = conclusionVibrations(v, "apres", "moteur seul", true);
    if (seul.length || photos.skf_av_ms || photos.skf_ar_ms || cSeul) {
      b.push({ t: "sous", id: "apres.seul", txt: "Essai en rotation — moteur seul" });
      if (seul.length) b.push({ t: "lignes", lignes: seul });
      b.push(...paire(["skf_av_ms", "Moteur seul — côté commande"], ["skf_ar_ms", "Moteur seul — côté opposé commande"]));
      if (cSeul) b.push({ t: "para", parts: cSeul.parts });
    }
    const ens = vib("", "");
    const pp = [num("vib_p_av_mms_apres", "mm/s") && "avant " + num("vib_p_av_mms_apres", "mm/s"), num("vib_p_ar_mms_apres", "mm/s") && "arrière " + num("vib_p_ar_mms_apres", "mm/s")].filter(Boolean);
    const ppg = [num("vib_p_av_ge_apres", "Ge") && "avant " + num("vib_p_av_ge_apres", "Ge"), num("vib_p_ar_ge_apres", "Ge") && "arrière " + num("vib_p_ar_ge_apres", "Ge")].filter(Boolean);
    if (pp.length) ens.push(["Pompe — mesure de vibration " + pp.join(", ")]);
    if (ppg.length) ens.push(["Pompe — mesure d'accélération " + ppg.join(", ")]);
    const sm = estSansMoteur(v), ensemble = sm ? "pompe" : "moteur + pompe", legende = sm ? "Pompe" : "Moteur + pompe";
    const cEns = conclusionVibrations(v, "apres", "après entretien (" + ensemble + ")");
    const na = blocNotes(notes, ["apres"]);
    if (has(data.ensemble_libre)) { const e = String(data.ensemble_libre).trim(); ens.push([/^l['’]ensemble/i.test(e) ? e : "L'ensemble est " + e + (/[.!]$/.test(e) ? "" : ".")]); }
    if (ens.length || photos.skf_av_rem || photos.skf_ar_rem || cEns) {
      b.push({ t: "sous", id: "apres.ensemble", txt: "Essai en rotation — " + ensemble });
      if (ens.length) b.push({ t: "lignes", lignes: ens });
      b.push(...paire(["skf_av_rem", legende + " — côté commande"], ["skf_ar_rem", legende + " — côté opposé commande"]));
      if (cEns) b.push({ t: "para", parts: cEns.parts });
    }
    b.push(...na);
    ajouter("apres", "Niveau global de vibration relevé après entretien", b);
  }

  // ── 6. Pression relevée lors des essais en eau ─────────────────────
  if (sec.mecanique) {
    const b = [];
    let deltaRef = null;
    const jeu = (suf, titre) => {
      const l = [];
      const essai = clean(v["pression_essai_" + (suf === "_apres" ? "apres" : "avant")]);
      const nomMax = suf === "_apres" ? "pression_nom_max_apres" : "pression_nom_max", c0 = suf === "_apres" ? "pression_courbe_0_apres" : "pression_courbe_0";
      const ville = suf === "_apres" ? "pression_ville_apres" : "pression_ville", pompe = suf === "_apres" ? "pression_pompe_apres" : "pression_pompe";
      const etat = suf === "_apres" ? "delta_p_etat_apres" : "delta_p_etat";
      if (essai) l.push(["Essai en : " + essai.toLowerCase()]);
      if (num(nomMax)) l.push(["Pression nominale maximum : " + num(nomMax, "bar")]);
      if (num(c0)) l.push(["Pression maximum de la courbe à débit nul : " + num(c0, "bar")]);
      if (num(ville)) l.push(["Pression de ville : " + num(ville, "bar")]);
      if (num(pompe)) l.push(["Pression de pompe : " + num(pompe, "bar")]);
      const nv = nombre(v[ville]), np = nombre(v[pompe]);
      const delta = nv != null && np != null ? Math.round((np - nv) * 100) / 100 : null;
      if (delta != null) l.push(["Delta pression relevé : " + virgule(delta) + " bar" + (has(v[etat]) ? " — " + clean(v[etat]) : "")]);
      if (l.length) { b.push({ t: "sous", id: "pression." + (suf === "_apres" ? "apres" : "avant"), txt: titre }); b.push({ t: "lignes", lignes: l }); }
      return delta;
    };
    const dAvant = jeu("", expertise ? "Essai en eau à l'arrivée" : "Essai en eau à l'arrivée");
    const dApres = jeu("_apres", "Essai en agence après entretien");
    deltaRef = expertise ? (dAvant != null ? dAvant : dApres) : (dApres != null ? dApres : dAvant);
    const attendue = nombre(data.pression_attendue);
    if (attendue != null) {
      const bas = attendue * 0.9, haut = attendue * 1.1;
      const l = [["Pression attendue (courbe constructeur) : " + virgule(attendue) + " bar, tolérance ± 10 % soit de " + virgule(bas) + " à " + virgule(haut) + " bar"]];
      if (deltaRef != null) { const ok = deltaRef >= bas - 1e-9 && deltaRef <= haut + 1e-9; l.push(["Le delta pression relevé (" + virgule(deltaRef) + " bar) est ", ok ? { v: "ok", txt: "dans la tolérance" } : { v: "ko", txt: "hors tolérance" }, "."]); }
      b.push({ t: "lignes", lignes: l });
    }
    b.push(...para(data.commentaire_pression));
    b.push(...img("pompe_banc"), ...img("pompe_courbe"));
    ajouter("pression", expertise ? "Courbe de pression" : "Pression relevée après essai en agence", b);
  }

  // ── 7. Photos après démontage de la pompe ──────────────────────────
  {
    const cles = ["pompe_dem1", "pompe_dem2", "pompe_dem3", "pompe_dem4"].filter((k) => photos[k]);
    const b = [];
    for (let i = 0; i < cles.length; i += 2) {
      const it = cles.slice(i, i + 2).map((k) => ({ url: photos[k], legende: "" }));
      b.push(it.length === 2 ? { t: "paire", items: it } : { t: "img", url: it[0].url, taille: "moyenne" });
    }
    ajouter("demontage", "Photos après démontage de la pompe", b);
  }

  // ── 8. Conclusion ──────────────────────────────────────────────────
  if (sec.conclusion) {
    const b = [];
    const l = [];
    const ligneVerdict = (avant, cle, apres) => { const vd = verdict(cle); if (vd) l.push([avant, vd, apres || ""]); };
    ligneVerdict("La partie mécanique est ", "verdict_meca");
    ligneVerdict("La partie bobinage ADX est ", "verdict_elec");
    ligneVerdict("La partie hydraulique" + (expertise ? "" : " après entretien") + " est ", "verdict_hydraulique");
    { const vd = verdict("verdict_cq"); if (vd) l.push(["Peinture et contrôle qualité ", vd, data.bouchon_stockage === "Oui" ? " (bouchon de stockage mis en place)" : ""]); else if (data.bouchon_stockage === "Oui") l.push(["Bouchon de stockage mis en place."]); }
    if (l.length) b.push({ t: "lignes", lignes: l });
    const libres = String(has(data.conclusion_pompe) ? data.conclusion_pompe : "").split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
    if (libres.length) b.push({ t: "lignes", lignes: libres.map((s) => [s]), espace: true });
    b.push(...blocNotes(notes, ["conclusion"]));
    const preco = String(data.preconisation || "");
    const phrasePreco = { "Entretien préconisé": "Nous préconisons un entretien de la pompe.", "Entretien non préconisé": "En raison des problèmes et non-conformités observés, nous ne préconisons pas d'entretien.", "Remplacement préconisé": "Nous préconisons le remplacement de la pompe." }[preco] || (preco.indexOf("Autre:") === 0 ? clean(preco) : "");
    if (phrasePreco) b.push({ t: "para", parts: [{ b: phrasePreco }] });
    if (data.photo_apres_url) b.push({ t: "img", url: data.photo_apres_url, taille: "petite", legende: "La pompe après entretien" });
    if (has(data.commentaire_apres) && !expertise) { b.push({ t: "sous", id: "conclusion.depart", txt: "Départ de nos ateliers" }); b.push({ t: "para", parts: [String(data.commentaire_apres).trim()] }); }
    const sign = [];
    if (!expertise && has(data.certifie_par)) sign.push(["Certifié conforme le " + dateRapport + " par " + listeEt(data.certifie_par)]);
    if (has(data.realise_par)) sign.push([(expertise ? "Expertise réalisée par " : "Rapport réalisé par ") + listeEt(data.realise_par) + " le " + dateRapport]);
    if (has(data.verifie_par)) sign.push(["Vérifié par " + listeEt(data.verifie_par)]);
    if (sign.length) b.push({ t: "lignes", lignes: sign, espace: true });
    if (has(data.materiel_controle)) {
      b.push({ t: "sous", id: "conclusion.materiel", txt: "Liste du matériel utilisé et date de validité pour effectuer ce rapport" });
      b.push({ t: "lignes", lignes: String(data.materiel_controle).split(/\r?\n/).map((s) => s.trim()).filter(Boolean).map((s) => [s]), petit: true });
    }
    ajouter("conclusion", "Conclusion", b);
  }

  const modele = {
    objet: "Pompe",
    de,
    client: txt("client"),
    entete: (expertise ? "Rapport d'expertise — " : "Rapport de travaux — ") + [de, txt("client")].filter(Boolean).join(" — "),
    titreIdentite: expertise ? "Rapport d'expertise" : "Rapport de travaux",
    couverture,
    societe: SOCIETE,
    identite,
    chapitres,
    sommaire: chapitres.map((c, i) => (i + 1) + ". " + c.titre),
  };
  return appliquerChapitres(modele, configDuType(meta.type, meta.config), ctxPerso, ANCRES_POMPE);
}

// Rapport d'un ventilateur : même présentation que les pompes (entretien ou expertise), d'après la fiche Ventilateur. Le reste se saisit dans la page du rapport (data.*).
// photos : vent_vue (page de garde), vent_plaque, plaque_moteur, vent_skf_av / vent_skf_ar (paliers du ventilateur), skf_av_dem / skf_ar_dem (moteur à l'arrivée),
// stator_av / stator_ar, vent_roul_av / vent_roul_ar (roulements du moteur), vent_dem1…4 (après démontage), skf_av_rem / skf_ar_rem (moteur après entretien), vent_fini.
function construireRapportVentilateur(v, data, photos, meta, ctxPerso) {
  photos = photos || {};
  const expertise = naturePompe(data) === "expertise";
  const seul = estVentilateurSeul(v);
  const moteurNeuf = !seul && (v.moteur_neuf === "Oui" || v.moteur_neuf_debut === "Oui");
  const { txt, num, nm, isol, dar, fr, moisAnnee, dateRapport, verdict } = aidePompe(v, data);
  const notes = lignesNotes(v, data, meta, expertise ? "expertise" : "entretien"), voit = caseRemplie(v, meta);
  const sec = sectionsActives(data);
  const de = txt("de");
  const chapitres = [];
  const ajouter = (id, titre, blocs) => { if (blocs.length) chapitres.push({ id, titre, blocs }); };
  const ligne = (lib, val) => (has(val) ? [lib + " : " + String(val).trim()] : null);
  const lignes = (...l) => l.filter(Boolean);
  const img = (cle, taille) => (photos[cle] ? [{ t: "img", url: photos[cle], taille: taille || "moyenne" }] : []);
  const paire = (a, b) => { const it = [photos[a[0]] && { url: photos[a[0]], legende: a[1] }, photos[b[0]] && { url: photos[b[0]], legende: b[1] }].filter(Boolean); return it.length ? [{ t: "paire", items: it }] : []; };
  const para = (t) => (has(t) ? [{ t: "para", parts: [String(t).trim()] }] : []);
  const rubrique = (b, id, titre, contenu) => { if (contenu.length) b.push({ t: "sous", id, txt: titre }, ...contenu); };
  const enLignes = (l) => (l.length ? [{ t: "lignes", lignes: l }] : []);
  const unite = (id, u) => (has(txt(id)) ? txt(id) + " " + u : "");
  // « diamètre 400 mm, hauteur 150 mm… » sur une seule ligne
  const detail = (lib, morceaux) => { const m = morceaux.filter(Boolean); return m.length ? [lib + " : " + m.join(", ")] : null; };
  const cote = (id, lib) => (has(v[id]) ? lib + " " + num(id, "mm") : "");
  // « côté … X mm/s, côté … Y mm/s »
  const deux = (idA, libA, idB, libB, u) => [num(idA, u) && libA + " " + num(idA, u), num(idB, u) && libB + " " + num(idB, u)].filter(Boolean).join(", ");

  // ── page de garde et identification ────────────────────────────────
  const couverture = { titre: (expertise ? "Rapport d'expertise" : "Rapport de travaux") + (de ? " " + de : ""), objet: "", serie: "", cible: "", date: moisAnnee, photo: photos.vent_vue || null };
  const identite = [
    ["Client", txt("client")],
    ["Référence ou localisation", txt("materiel_lieu")],
    ["N° de chantier", de],
    ["Adresse du chantier", data.adresse_chantier],
    ["Contact sur place", data.contact],
    ["N° de commande client", data.commande_achat],
    ["Bordereau d'expédition", data.bordereau],
    ["Date de réception", v.date_entree ? fr(v.date_entree) : ""],
    ["Date de fin des travaux", v.date_fin_travaux ? fr(v.date_fin_travaux) : ""],
    [expertise ? "Date d'intervention" : "Date de mise à disposition en agence", data.date_depart ? fr(data.date_depart) : ""],
    ["Demande du client", demandeClient(v, data)],
    ["Descriptif des travaux réalisés par " + SOCIETE.nom, data.descriptif_travaux],
  ].filter((f) => has(f[1])).map((f) => ({ k: f[0], v: String(f[1]).trim() }));

  if (sec.iso) ajouter("iso", "Norme ISO", [{ t: "iso" }]);

  // ── Relevé d'information : ventilateur, puis moteur ────────────────
  const typeChoisi = String(v.type_ventilateur || "");
  const helice = typeChoisi === "Hélicoïde", tangentiel = typeChoisi === "Tangentiel", turbine = !helice && !tangentiel;
  if (sec.releve) {
    const b = [...para(data.remarque_releve), ...blocNotes(notes, ["reception"], "Observations à la réception")];
    const fiche = lignes(
      ligne("Type", txt("type_ventilateur")),
      ligne("Entraînement", txt("entrainement")),
      ligne("Marque", txt("marque_ventilateur")),
      ligne("Modèle", txt("type_ventilateur_plaque")),
      ligne("N° de série", txt("numero_serie_ventilateur")),
      ligne("Vitesse", unite("vitesse_ventilateur", "tr/mn")),
      ligne("Puissance", unite("puissance_ventilateur", v.puissance_ventilateur__unite || "kW")),
      ligne("Débit", unite("debit_ventilateur", "m³/h")),
      ligne("Pression", unite("pression_ventilateur", "Pa")),
      ligne("Sens de rotation", txt("sens_rotation")),
      turbine ? ligne("Orientation du refoulement", txt("orientation_refoulement")) : null,
      turbine ? detail("Turbine", [cote("turbine_diametre", "diamètre"), cote("turbine_hauteur", "hauteur"), cote("turbine_arbre", "alésage"), txt("turbine_matiere") && "matière " + txt("turbine_matiere"), num("nb_aubes") && num("nb_aubes") + " aubes", txt("type_aubes") && "aubes " + txt("type_aubes").toLowerCase()]) : null,
      helice ? detail("Hélice", [num("nb_pales") && num("nb_pales") + " pales", cote("longueur_pale", "longueur des pales"), cote("helice_diametre", "diamètre hors tout"), num("pas_pales") && "inclinaison " + num("pas_pales") + "°", cote("helice_alesage", "alésage du moyeu"), txt("helice_matiere") && "matière " + txt("helice_matiere")]) : null,
      tangentiel ? detail("Rotor", [cote("rotor_longueur", "longueur"), cote("rotor_diametre", "diamètre"), num("rotor_pales") && num("rotor_pales") + " pales", cote("rotor_arbre", "axe"), txt("rotor_matiere") && "matière " + txt("rotor_matiere")]) : null,
      ligne("Montage", txt("montage_ventilateur")),
      v.grille === "Oui" ? ["Grille de protection : " + (has(v.grille_diametre) ? "diamètre " + num("grille_diametre", "mm") : "oui")] : null,
      ligne("Entraxe de fixation", unite("entraxe_fixation", "mm")),
      v.caisson === "Oui" ? detail("Caisson", [cote("caisson_longueur", "longueur"), cote("caisson_largeur", "largeur"), cote("caisson_hauteur", "hauteur")]) || ["Caisson : oui"] : null);
    rubrique(b, "releve.ventilateur", "Ventilateur", [...enLignes(fiche), ...img("vent_plaque")]);
    if (!seul) {
      const moteur = lignes(
        has(txt("marque_moteur")) || has(v.puissance) || has(v.vitesse) ? ["Moteur : " + [txt("marque_moteur"), num("puissance", v.puissance__unite || "kW"), unite("vitesse", "tr/mn")].filter(Boolean).join(" ")] : null,
        ligne("Type", txt("type_moteur")), ligne("N° de série", txt("numero_serie")), ligne("Tension", unite("tension", "V")), ligne("Fixation", txt("fixation")),
        v.sur_variateur === "Oui" ? ["Moteur alimenté par un variateur"] : null);
      rubrique(b, "releve.moteur", "Moteur", [...enLignes(moteur), ...img("plaque_moteur")]);
    }
    ajouter("releve", "Relevé d'information", b);
  }

  // ── Informations électriques (moteur) ──────────────────────────────
  if (!seul && sec.electrique) {
    const l = [];
    if (has(txt("couplage"))) l.push(["Couplage : " + txt("couplage")]);
    const vBob = verdict("verdict_bobinage"), vMasse = verdict("verdict_masse");
    if (isol("isol_masse")) l.push(vMasse ? ["L'isolement entre enroulements et la masse est ", vMasse, " : " + isol("isol_masse") + dar("isol_masse_dar")] : ["Isolement entre enroulements et la masse : " + isol("isol_masse") + dar("isol_masse_dar")]);
    else if (vMasse) l.push(["L'isolement à la masse est ", vMasse, "."]);
    const ph = [["isol_uv", "U et V"], ["isol_vw", "V et W"], ["isol_wu", "W et U"]].filter(([id]) => isol(id)).map(([id, lib]) => ["Isolement entre " + lib + " : " + isol(id) + dar(id + "_dar")]);
    if (vBob) l.push(["Les valeurs d'isolement entre enroulements sont ", vBob, ph.length ? " :" : "."]);
    l.push(...ph);
    // mesures refaites après le nettoyage, ou après le dernier étuvage
    if (v.nettoyage_hp_m === "Oui") {
      const s = derniereSerie(v, "_m"), lib = s ? "Après étuvage" : "Après nettoyage";
      if (isol("isol_masse_hp_m" + s)) l.push([lib + ", isolement à la masse : " + isol("isol_masse_hp_m" + s)]);
      if (s && isol("isol_enroul_min_m" + s)) l.push([lib + ", isolement entre enroulements, plus petite valeur : " + isol("isol_enroul_min_m" + s) + dar("isol_enroul_min_m" + s + "_dar")]);
    }
    l.push(...lignesAdx(v));
    const b = [...enLignes(l), ...blocNotes(notes, ["electrique"])];
    capturesAppareil(data, meta.fiche).forEach((c) => { if (c && c.url) b.push({ t: "capture", url: c.url, legende: has(c.caption) ? String(c.caption).trim() : "" }); });
    ajouter("electrique", "Informations électriques", b);
  }

  // ── Essai en rotation à l'arrivée ──────────────────────────────────
  if (sec.avant) {
    const b = [];
    const possible = v.essai_vide_avant_v !== "Non";
    if (!possible) b.push(...para("Essai en marche du ventilateur impossible à l'arrivée."));
    const vent = [];
    if (possible) {
      const balourd = { Non: "aucun", "Léger": "léger", Important: "important" }[v.balourd_constate] || "";
      vent.push(...lignes(ligne("Sens de rotation constaté", txt("sens_constate_avant").toLowerCase()), ligne("Bruit constaté", txt("bruit_avant_v")), ligne("Balourd constaté", balourd)));
      const vm = deux("vib_v_av_mms_avant", "côté entraînement", "vib_v_ar_mms_avant", "côté opposé", "mm/s");
      const ge = deux("vib_v_av_ge_avant", "côté entraînement", "vib_v_ar_ge_avant", "côté opposé", "Ge");
      const i = [num("int_p1_avant_v", "A"), num("int_p2_avant_v", "A"), num("int_p3_avant_v", "A")].filter(Boolean);
      if (vm) vent.push(["Vibration des paliers : " + vm]);
      if (ge) vent.push(["Accélération des paliers (Ge) : " + ge]);
      if (has(v.debit_avant_v)) vent.push(["Débit mesuré : " + num("debit_avant_v", "m³/h")]);
      if (!seul && i.length) vent.push(["Le ventilateur consomme " + i.join(", ") + " par phase."]);
    }
    rubrique(b, "arrivee.ventilateur", "Ventilateur à l'arrivée", [...enLignes(vent), ...paire(["vent_skf_av", "Ventilateur — côté entraînement"], ["vent_skf_ar", "Ventilateur — côté opposé"])]);
    if (!seul) {
      const m = [];
      const vm = [nm("vib_av_mms_avant", "mm/s") && "côté commande " + nm("vib_av_mms_avant", "mm/s"), nm("vib_ar_mms_avant", "mm/s") && "côté opposé commande " + nm("vib_ar_mms_avant", "mm/s")].filter(Boolean);
      const ge = [nm("vib_av_ge_avant", "Ge") && "côté commande " + nm("vib_av_ge_avant", "Ge"), nm("vib_ar_ge_avant", "Ge") && "côté opposé commande " + nm("vib_ar_ge_avant", "Ge")].filter(Boolean);
      const i = [nm("int_p1_avant", "A"), nm("int_p2_avant", "A"), nm("int_p3_avant", "A")].filter(Boolean);
      if (vm.length) m.push(["Mesure de vibration : " + vm.join(", ")]);
      if (ge.length) m.push(["Mesure d'accélération (Ge) : " + ge.join(", ")]);
      if (i.length) m.push(["Le moteur consomme à vide sous 400 V " + i.join(", ") + " par phase."]);
      rubrique(b, "arrivee.moteur", "Moteur à l'arrivée", [...enLignes(m), ...paire(["skf_av_dem", "Moteur — côté commande"], ["skf_ar_dem", "Moteur — côté opposé commande"])]);
    }
    b.push(...para(data.commentaire_vibration_avant));
    b.push(...blocNotes(notes, ["arrivee"]));
    // ventilateur seul : des mesures de moteur restées dans la fiche ne comptent pas
    const mesures = seul ? Object.fromEntries(Object.entries(v).filter(([k]) => !/^vib_(av|ar)_/.test(k))) : v;
    const c = conclusionVibrations(mesures, "avant", expertise ? "à l'arrivée" : "avant entretien");
    if (c) b.push({ t: "para", parts: c.parts });
    ajouter("arrivee", "Essai en rotation à l'arrivée", b);
  }

  // ── Démontage et partie mécanique ──────────────────────────────────
  if (sec.mecanique) {
    const b = [];
    const portee = (l, lib, valId, cle) => { const val = num(valId, "mm"); if (!val) return; const vd = verdict(cle); l.push([lib + " est de " + val + (vd ? ", cette valeur est " : "."), ...(vd ? [vd, "."] : [])]); };
    const f = [];
    if (v.ventilateur_neuf === "Oui") {
      f.push([expertise ? "Le ventilateur est à remplacer." : "Le ventilateur a été remplacé par un ventilateur neuf."],
        ...lignes(ligne("Marque", txt("marque_ventilateur_neuf")), ligne("Modèle", txt("modele_ventilateur_neuf")), ligne("N° de série", txt("numero_serie_ventilateur_neuf")), ligne("Caractéristiques", txt("dimensions_ventilateur_neuf"))));
    } else {
      f.push(...lignes(
        ligne("État de la roue / hélice / rotor", txt("etat_roue")),
        v.nettoyage_roue === "Oui" ? ["Nettoyage de la roue effectué"] : null,
        v.equilibrage_necessaire === "Oui" ? ["Équilibrage nécessaire"] : null,
        v.roue_remplacement === "Oui" ? ["Remplacement de la roue / hélice nécessaire" + (has(v.roue_ref_neuve) ? " (référence : " + txt("roue_ref_neuve") + ")" : "")] : null,
        helice ? ligne("Jeu entre l'hélice et la virole", num("jeu_helice", "mm")) : null,
        ligne("Fixation de la roue sur l'arbre", txt("fixation_roue")),
        ligne("État de l'arbre", txt("etat_arbre_v"))));
      portee(f, "La portée de l'arbre du ventilateur", "mesure_arbre_v", "verdict_arbre_v");
      f.push(...lignes(ligne("Clavette", txt("etat_clavette"))));
      if (v.paliers_propres === "Oui") {
        [["av", "côté entraînement"], ["ar", "côté opposé"]].forEach(([c, lib]) => {
          const ref = txt("type_roulement_" + c + "_v"), etat = txt("etat_roulement_" + c + "_v");
          if (ref || etat) f.push(["Roulement " + lib + " : " + [ref, etat && "état " + etat, v["roulement_" + c + "_v_change"] === "Oui" && "changé"].filter(Boolean).join(" — ")]);
          const joints = formaterValeur({ type: "joints" }, v["joint_" + c + "_v"]);
          if (joints) f.push(["Joints " + lib + " : " + joints]);
        });
      }
      const transmission = String(v.entrainement || "");
      if (transmission.startsWith("Poulies")) {
        f.push(...lignes(
          detail("Poulie moteur", [cote("diam_poulie_moteur", "diamètre"), txt("etat_poulie_moteur") && "état " + txt("etat_poulie_moteur")]),
          detail("Poulie ventilateur", [cote("diam_poulie_vent", "diamètre"), txt("etat_poulie_vent") && "état " + txt("etat_poulie_vent")]),
          detail("Courroies", [txt("profil_courroie") && "profil " + txt("profil_courroie"), num("nb_courroies") && "nombre " + num("nb_courroies"), txt("etat_courroies") && "état " + txt("etat_courroies"), v.courroies_changees === "Oui" && "changées"]),
          ligne("Entraxe des poulies", num("entraxe_poulies", "mm"))));
      }
      if (transmission.startsWith("Accouplement")) {
        f.push(...lignes(detail("Accouplement", [txt("type_accouplement"), txt("etat_accouplement") && "état " + txt("etat_accouplement"), v.accouplement_change === "Oui" && "changé"])));
      }
      f.push(...lignes(
        ligne("État du carter / de la volute", txt("etat_carter")),
        detail("Silentblocs", [txt("etat_silentblocs") && "état " + txt("etat_silentblocs"), v.silentblocs_changes === "Oui" && "changés"]),
        v.grille === "Oui" ? ligne("État de la grille", txt("etat_grille")) : null,
        v.caisson === "Oui" ? ligne("État du caisson", txt("etat_caisson")) : null));
    }
    const demontage = [];
    const cles = ["vent_dem1", "vent_dem2", "vent_dem3", "vent_dem4"].filter((k) => photos[k]);
    for (let i = 0; i < cles.length; i += 2) {
      const it = cles.slice(i, i + 2).map((k) => ({ url: photos[k], legende: "" }));
      demontage.push(it.length === 2 ? { t: "paire", items: it } : { t: "img", url: it[0].url, taille: "moyenne" });
    }
    rubrique(b, "mecanique.ventilateur", "Partie ventilation", [...enLignes(f), ...demontage, ...blocNotes(notes, seul ? ["demontage", "organe"] : ["organe"])]);
    if (!seul) {
      const m = [];
      if (moteurNeuf) {
        m.push([expertise ? "Le moteur est à remplacer." : "Le moteur a été remplacé par un moteur neuf."],
          ...lignes(ligne("Marque", txt("marque_moteur_neuf")), ligne("Puissance", unite("puissance_moteur_neuf", v.puissance_moteur_neuf__unite || "kW")), ligne("Vitesse", unite("vitesse_moteur_neuf", "tr/mn")),
            ligne("Type", txt("type_moteur_neuf")), ligne("N° de série", txt("numero_serie_moteur_neuf"))));
      } else {
        portee(m, "La portée interne (portée d'arbre) côté commande", "mesure_arbre_av", "verdict_arbre_av");
        portee(m, "La portée extérieure (portée de flasque) côté commande", "mesure_flasque_av", "verdict_flasque_av");
        portee(m, "La portée interne (portée d'arbre) côté opposé commande", "mesure_arbre_ar", "verdict_arbre_ar");
        portee(m, "La portée extérieure (portée de flasque) côté opposé commande", "mesure_flasque_ar", "verdict_flasque_ar");
        if (txt("type_roulement_av")) m.push(["Roulement installé côté commande : " + txt("type_roulement_av")]);
        if (txt("type_roulement_ar")) m.push(["Roulement installé côté opposé commande : " + txt("type_roulement_ar")]);
        [["av", "côté commande"], ["ar", "côté opposé commande"]].forEach(([c, lib]) => {
          if (has(v["etat_roulement_" + c])) m.push(["État du roulement déposé " + lib + " : " + txt("etat_roulement_" + c) + (v["roulement_" + c + "_change"] === "Oui" ? " — roulement changé" : "")]);
        });
        m.push(...etatsPortees(v, voit), ...etatsBobinage(v, voit));
      }
      rubrique(b, "mecanique.moteur", "Partie mécanique du moteur", [...enLignes(m), ...para(data.commentaire_roulements),
        ...paire(["stator_av", "Côté commande"], ["stator_ar", "Côté opposé commande"]),
        ...paire(["vent_roul_av", "Roulement côté commande"], ["vent_roul_ar", "Roulement côté opposé commande"]),
        ...blocNotes(notes, ["demontage"])]);
    }
    b.push(...para(data.commentaire_demontage));
    ajouter("mecanique", "Démontage et partie mécanique", b);
  }

  // ── Relevé après entretien ─────────────────────────────────────────
  if (sec.apres) {
    const b = [];
    const vm = deux("vib_v_av_mms_apres", "côté entraînement", "vib_v_ar_mms_apres", "côté opposé", "mm/s");
    const ge = deux("vib_v_av_ge_apres", "côté entraînement", "vib_v_ar_ge_apres", "côté opposé", "Ge");
    const vent = lignes(
      ligne("Sens de rotation après remontage", txt("sens_rotation_apres").toLowerCase()),
      ligne("Bruit après remontage", txt("bruit_apres_v")),
      ligne("Vibration des paliers", vm), ligne("Accélération des paliers (Ge)", ge),
      v.equilibrage_realise === "Oui" ? ["Équilibrage de la roue réalisé"] : null,
      ligne("Débit mesuré", num("debit_apres_v", "m³/h")));
    rubrique(b, "apres.ventilateur", "Ventilateur après entretien", enLignes(vent));
    const m = [];
    if (!seul) {
      const mms = deux("vib_av_mms_apres", "côté commande", "vib_ar_mms_apres", "côté opposé commande", "mm/s");
      const mge = deux("vib_av_ge_apres", "côté commande", "vib_ar_ge_apres", "côté opposé commande", "Ge");
      const i400 = [num("int_p1_apres", "A"), num("int_p2_apres", "A"), num("int_p3_apres", "A")].filter(Boolean);
      const i560 = [num("int_560_p1_apres", "A"), num("int_560_p2_apres", "A"), num("int_560_p3_apres", "A")].filter(Boolean);
      if (mms) m.push(["Mesure de vibration : " + mms]);
      if (mge) m.push(["Mesure d'accélération (Ge) : " + mge]);
      if (i400.length) m.push(["Consommation sous 400 V : " + i400.join(", ") + " par phase"]);
      if (i560.length) m.push(["Consommation sous 560 V : " + i560.join(", ") + " par phase"]);
      if (has(data.ensemble_libre)) { const e = String(data.ensemble_libre).trim(); m.push([/^l['’]ensemble/i.test(e) ? e : "L'ensemble est " + e + (/[.!]$/.test(e) ? "" : ".")]); }
      rubrique(b, "apres.moteur", "Moteur après entretien", [...enLignes(m), ...paire(["skf_av_rem", "Moteur — côté commande"], ["skf_ar_rem", "Moteur — côté opposé commande"])]);
    }
    const mesures = seul ? Object.fromEntries(Object.entries(v).filter(([k]) => !/^vib_(av|ar)_/.test(k))) : v;
    const c = conclusionVibrations(mesures, "apres", "après entretien");
    if (c) b.push({ t: "para", parts: c.parts });
    b.push(...blocNotes(notes, ["apres"]));
    b.push(...img("vent_fini"));
    ajouter("apres", "Relevé après entretien", b);
  }

  // ── Conclusion ─────────────────────────────────────────────────────
  if (sec.conclusion) {
    const b = [];
    const l = [];
    const ligneVerdict = (avant, cle) => { const vd = verdict(cle); if (vd) l.push([avant, vd, ""]); };
    ligneVerdict("La partie ventilation est ", "verdict_ventilation");
    if (!seul) {
      ligneVerdict("La partie mécanique du moteur est ", "verdict_meca");
      ligneVerdict("La partie bobinage ADX est ", "verdict_elec");
    }
    ligneVerdict("Peinture et contrôle qualité ", "verdict_cq");
    b.push(...enLignes(l));
    const parLigne = (t) => String(has(t) ? t : "").split(/\r?\n/).map((s) => s.trim()).filter(Boolean).map((s) => [s]);
    const libres = parLigne(data.conclusion_ventilateur);
    if (libres.length) b.push({ t: "lignes", lignes: libres, espace: true });
    b.push(...blocNotes(notes, ["conclusion"]));
    rubrique(b, "conclusion.travaux", expertise ? "Travaux préconisés" : "Travaux réalisés", enLignes(parLigne(data.travaux_rapport)));
    const preco = String(data.preconisation || "");
    const phrasePreco = { "Entretien préconisé": "Nous préconisons un entretien du ventilateur.", "Entretien non préconisé": "En raison des problèmes et non-conformités observés, nous ne préconisons pas d'entretien.", "Remplacement préconisé": "Nous préconisons le remplacement du ventilateur." }[preco] || (preco.indexOf("Autre:") === 0 ? clean(preco) : "");
    if (phrasePreco) b.push({ t: "para", parts: [{ b: phrasePreco }] });
    if (!expertise) rubrique(b, "conclusion.depart", "Départ de nos ateliers", para(data.commentaire_apres));
    const sign = [];
    if (!expertise && has(data.certifie_par)) sign.push(["Certifié conforme le " + dateRapport + " par " + listeEt(data.certifie_par)]);
    if (has(data.realise_par)) sign.push([(expertise ? "Expertise réalisée par " : "Rapport réalisé par ") + listeEt(data.realise_par) + " le " + dateRapport]);
    if (has(data.verifie_par)) sign.push(["Vérifié par " + listeEt(data.verifie_par)]);
    if (sign.length) b.push({ t: "lignes", lignes: sign, espace: true });
    if (has(data.materiel_controle)) {
      b.push({ t: "sous", id: "conclusion.materiel", txt: "Liste du matériel utilisé et date de validité pour effectuer ce rapport" });
      b.push({ t: "lignes", lignes: parLigne(data.materiel_controle), petit: true });
    }
    ajouter("conclusion", "Conclusion", b);
  }

  const modele = {
    objet: "Ventilateur",
    de,
    client: txt("client"),
    entete: (expertise ? "Rapport d'expertise — " : "Rapport de travaux — ") + [de, txt("client")].filter(Boolean).join(" — "),
    titreIdentite: expertise ? "Rapport d'expertise" : "Rapport de travaux",
    couverture,
    societe: SOCIETE,
    identite,
    chapitres,
    sommaire: chapitres.map((c, i) => (i + 1) + ". " + c.titre),
  };
  return appliquerChapitres(modele, configDuType(meta.type, meta.config), ctxPerso, ANCRES_VENTILATEUR);
}
