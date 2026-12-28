// Onglet Matériel (demande du 28/12/2026) : les pièces des fiches atelier et les demandes de matériel, rangées en dossiers par N° DE.
// « Traité » = le bureau s'en est occupé : commandée, pas commandée, renouvelée, ou pas à renouveler. Tout tient dans la case « statut »
// (suivi_pieces et demandes_materiel) : aucune colonne nouvelle. Ce module ne contient que la logique ; l'écran est VueMateriel.js.
import {useState, useEffect} from "react";
import {db} from "./supabase";
import {devisEnAttente, FICHES_CLOSES} from "./suiviPieces";

const CHAMPS_TECH = ["tech_demontage", "tech_demontage_m", "tech_demontage_p", "tech_demontage_r", "tech_demontage_v", "tech_remontage", "tech_entree"];
// cases de la fiche dont l'onglet a besoin : échéance, devis, technicien de l'étape
export const CHAMPS_INFOS = ["date_entree", "delai_valeur", "delai_unite", "delai_date", "delai_echeance", "devis_necessaire", "bon_commande_recu", "echeance_fin", "piece_perron", ...CHAMPS_TECH];

const txt = (x) => String(x == null ? "" : x).trim();

// ── une ligne : famille, position, référence, technicien ──
export const ORDRE_FAMILLES = ["Roulements", "Joints à lèvres", "Joint de corps", "Garnitures mécaniques", "Accouplements", "Poulies et courroies", "Ventilation", "Électrique", "Autres"];
export function famille(designation, categorie) {
  const d = (txt(categorie) + " " + txt(designation)).toLowerCase();
  if (/roulement/.test(d)) return "Roulements";
  if (/joint de corps/.test(d)) return "Joint de corps";
  if (/joint/.test(d)) return "Joints à lèvres";
  if (/(^|\s)g\.?m(\s|$)|garniture/.test(d)) return "Garnitures mécaniques";
  if (/accouplement/.test(d)) return "Accouplements";
  if (/poulie|courroie/.test(d)) return "Poulies et courroies";
  if (/ventilateur|roue|h[ée]lice|silentbloc/.test(d)) return "Ventilation";
  if (/bobinage|rotor|stator|condensateur/.test(d)) return "Électrique";
  return "Autres";
}
// « Roulement avant moteur » → « avant moteur » (la famille est déjà écrite au-dessus)
export function position(designation) {
  const m = txt(designation).match(/^(?:roulement|joint à lèvres|gm|accouplement|poulie)\s+(.+)$/i);
  return m ? m[1] : txt(designation);
}
export function referenceIncomplete(fam, reference) {
  const r = txt(reference);
  if (fam === "Joints à lèvres") return !r || /(^|[x\s])(0|\?)(?=x|\s|$)/i.test(r);
  if (fam === "Garnitures mécaniques") return !/\d/.test(r) || /(^|\s)[0-4]$/.test(r);
  if (fam === "Roulements") return !r;
  return false;
}
const nettoyerTech = (x) => txt(x).split(",").map((t) => t.trim().replace(/^Autre:/, "").trim()).filter(Boolean).join(", ");
// technicien de l'étape de démontage qui correspond à la pièce ; à défaut, les autres étapes
export function technicienDe(designation, valeurs) {
  const d = txt(designation).toLowerCase(), v = valeurs || {};
  const propre = /pompe$|^gm\b|joint de corps/.test(d) ? ["tech_demontage_p"]
    : /r[ée]ducteur/.test(d) ? ["tech_demontage_r"]
    : /ventilateur|^roue|^courroies|^silentblocs|élastique/.test(d) ? ["tech_demontage_v"] : [];
  for (const k of [...propre, ...CHAMPS_TECH]) { const t = nettoyerTech(v[k]); if (t) return t; }
  return "";
}

// ── statuts ──
const PIECE = {
  A_recommander: ["commander", null], Non_commande: ["commander", "pasCommande"], Commande: ["commander", "commande"], Recu: ["commander", "recu"], Deja_commande: ["commander", "deja"],
  Pris_stock: ["stock", null], Stock_traite: ["stock", "renouvele"], Stock_non_renouvele: ["nonrenouv", "nonRenouveleBureau"],
  Non_renouvele: ["nonrenouv", null], Non_renouvele_vu: ["nonrenouv", "nonRenouvele"],
};
function etatDemande(d) {
  const sorte = d.type === "renouveler" ? "stock" : "commander";
  if (d.statut === "commande") return [sorte, "commande"];
  if (d.statut === "recu") return [sorte, "recu"];
  if (d.statut === "non_commande") return [sorte, "pasCommande"];
  if (d.statut === "non_renouvele") return ["nonrenouv", "nonRenouveleBureau"];
  return [sorte, null];
}
export const SORTES = {
  commander: {lib: "À commander", coul: "#B45309", fond: "#FFF8E1", bord: "#F3D9A8"},
  stock: {lib: "Pris du stock", coul: "#1E7A34", fond: "#F0FFF4", bord: "#BFE3C8"},
  nonrenouv: {lib: "Ne pas renouveler", coul: "#0F766E", fond: "#F0FDFA", bord: "#99E0D6"},
};
// ce qu'on peut répondre en cochant « Traité »
export const CHOIX = {
  commander: [["commande", "Commandée"], ["pasCommande", "Pas commandée"]],
  stock: [["renouvele", "Renouvelée"], ["nonRenouveleBureau", "Ne pas renouveler"]],
  nonrenouv: [["nonRenouvele", "D'accord"], ["renouvele", "Je la renouvelle"]],
};
export const DECISIONS = {
  commande: "📦 Commandée", deja: "📦 Déjà commandée", recu: "✅ Reçue", pasCommande: "✕ Pas commandée",
  renouvele: "✓ Renouvelée", nonRenouvele: "✓ Pas à renouveler", nonRenouveleBureau: "✓ Pas à renouveler",
};
export const attendueLigne = (l) => l.decision === "commande" || l.decision === "deja";
// « À recevoir » : les pièces commandées pour les travaux, jamais les renouvellements de stock (ceux-là restent dans « Traité »)
export const aRecevoirLigne = (l) => attendueLigne(l) && l.sorte === "commander" && !FICHES_CLOSES.includes(l.statutFiche);
// ce que la réception fera de la fiche (même règle qu'apresReception dans suiviPieces.js) : elle ne passe « À remonter » que depuis « En commande »
export function effetReception(ficheId, lignes, colonne, valeurs) {
  if (colonne !== "En_commande") return {cause: "colonne"};
  if (valeurs && valeurs.piece_perron === "Oui") return {cause: "perron"};
  const reste = lignes.filter((l) => l.origine === "piece" && l.ficheId === ficheId && l.sorte === "commander" && !l.decision).length;
  return reste ? {cause: "reste", reste} : {cause: null};
}

const STATUT_PIECE = {commande: "Commande", pasCommande: "Non_commande", renouvele: "Stock_traite", nonRenouveleBureau: "Stock_non_renouvele", nonRenouvele: "Non_renouvele_vu", recu: "Recu", pasRecue: "Commande"};
const STATUT_DEMANDE = {commande: "commande", pasCommande: "non_commande", renouvele: "commande", nonRenouveleBureau: "non_renouvele", nonRenouvele: "non_renouvele", recu: "recu", pasRecue: "commande"};
// ce qu'il faut écrire en base pour une décision ; « annuler » remet la ligne à traiter
export function ecriture(ligne, decision, maintenant = new Date().toISOString()) {
  if (ligne.origine === "piece") {
    if (decision === "annuler") return {statut: {Stock_traite: "Pris_stock", Stock_non_renouvele: "Pris_stock", Non_renouvele_vu: "Non_renouvele"}[ligne.statut] || "A_recommander"};
    return {statut: STATUT_PIECE[decision]};
  }
  if (decision === "annuler") return {statut: "a_commander", date_commande: null};
  const statut = STATUT_DEMANDE[decision];
  return (decision === "commande" || decision === "renouvele") ? {statut, date_commande: maintenant} : {statut};
}
// rangement en une fois des lignes d'une fiche terminée ou abandonnée, pas encore traitées
export const decisionFicheClose = (ligne) => (ligne.sorte === "commander" ? "pasCommande" : ligne.sorte === "nonrenouv" ? "nonRenouvele" : ligne.statutFiche === "Abandonne" ? "nonRenouveleBureau" : "renouvele");

// Pourquoi une ligne pas encore traitée n'est pas montrée (null = montrée) :
// « close » (fiche terminée ou abandonnée ; une pièce prise du stock d'une fiche terminée reste montrée, sinon elle n'est jamais remplacée),
// « devis » (devis pas encore accepté), « sansreponse » (la question « devis nécessaire ? » n'est pas remplie).
export function raisonMasquee(ligne, fiche, valeurs) {
  if (ligne.decision || ligne.origine !== "piece") return null;
  const statut = fiche && fiche.statut_chantier;
  if (FICHES_CLOSES.includes(statut)) return statut === "Termine" && ligne.sorte !== "commander" ? null : "close";
  if (!valeurs) return null; // pas encore lues : on ne cache rien
  if (devisEnAttente(valeurs)) return "devis";
  if (!valeurs.devis_necessaire && !/chemin/i.test((fiche && fiche.type_materiel) || "")) return "sansreponse";
  return null;
}

// Toutes les lignes, pièces des fiches et demandes. infos : {ficheId: {champ: valeur}} ou null tant qu'elles ne sont pas lues.
// estSuivie(référence) : garniture que le stock surveille. Sa ligne « Pris du stock » est alors pour information (info : true) : rien à
// cocher, le stock dit quoi recommander, et elle disparaît quand la fiche est terminée ou abandonnée.
export function assembler(pieces, demandes, fiches, infos, estSuivie) {
  const parId = new Map((fiches || []).map((f) => [f.id, f]));
  const lignes = [];
  (pieces || []).forEach((p) => {
    const etat = PIECE[p.statut || "A_recommander"];
    if (!etat) return; // « Ignorer » : rien à faire
    const fiche = parId.get(p.fiche_id), valeurs = infos ? infos[p.fiche_id] || {} : null, fam = famille(p.designation);
    const l = {
      cle: "p" + p.id, origine: "piece", id: p.id, ficheId: p.fiche_id, statut: p.statut || "A_recommander", statutFiche: fiche ? fiche.statut_chantier : "",
      de: txt(p.de) || txt(fiche && fiche.de), client: txt(p.client) || txt(fiche && fiche.client), famille: fam,
      titre: txt(p.reference) || txt(p.designation), detail: txt(p.reference) ? position(p.designation) : "", quantite: 1,
      sorte: etat[0], decision: etat[1], quand: p.updated_at || p.created_at || "", technicien: technicienDe(p.designation, valeurs),
      incomplete: referenceIncomplete(fam, p.reference), commentaire: "",
    };
    const info = l.sorte === "stock" && !l.decision && !!estSuivie && estSuivie(p.reference);
    if (info && FICHES_CLOSES.includes(l.statutFiche)) return;
    lignes.push({...l, info, masque: raisonMasquee(l, fiche, valeurs)});
  });
  (demandes || []).forEach((d) => {
    const [sorte, decision] = etatDemande(d), id = String(d.demande_id || "");
    const ficheId = id.startsWith("ch-") ? id.slice(3) : "";
    lignes.push({
      cle: "d" + d.id, origine: "demande", id: d.id, ficheId, statut: d.statut, statutFiche: "", de: txt(d.chantier), client: "",
      famille: famille(d.designation, d.categorie), titre: txt(d.designation), detail: ficheId ? "fiche chantier" : "demande", quantite: d.quantite || 1,
      sorte, decision, quand: (decision ? d.date_commande : "") || d.created_at || "", technicien: nettoyerTech(d.demandeur),
      incomplete: false, commentaire: txt(d.commentaire), masque: null,
    });
  });
  return lignes;
}

// ── dossiers ──
export const cleDe = (de) => txt(de).toUpperCase().replace(/[\s-]/g, "");
const unique = (liste) => [...new Set(liste.filter(Boolean))];
// urgenceDe(ligne) : {jours, …} ou null. Les plus urgents d'abord, puis les numéros les plus récents ; « Sans DE » à la fin.
export function dossiers(lignes, urgenceDe) {
  const m = new Map();
  (lignes || []).forEach((l) => {
    const cle = cleDe(l.de);
    if (!m.has(cle)) m.set(cle, {cle, de: txt(l.de), lignes: []});
    m.get(cle).lignes.push(l);
  });
  return [...m.values()].map((d) => {
    let urgence = null;
    d.lignes.forEach((l) => { const u = urgenceDe ? urgenceDe(l) : null; if (u && (!urgence || u.jours < urgence.jours)) urgence = u; });
    return {...d, urgence, clients: unique(d.lignes.map((l) => l.client)), techniciens: unique(d.lignes.flatMap((l) => l.technicien.split(", ")))};
  }).sort((a, b) => (a.cle === "") - (b.cle === "") || (a.urgence ? a.urgence.jours : 1e9) - (b.urgence ? b.urgence.jours : 1e9) || b.cle.localeCompare(a.cle, "fr", {numeric: true}));
}
export function parFamille(lignes) {
  return ORDRE_FAMILLES.map((f) => [f, lignes.filter((l) => l.famille === f).sort((a, b) => a.detail.localeCompare(b.detail, "fr") || a.titre.localeCompare(b.titre, "fr", {numeric: true}))]).filter((x) => x[1].length);
}

// ── lecture des cases des fiches ──
// {ficheId: {champ: valeur}}, ou null si la base n'a pas répondu (on ne cache alors rien)
export async function lireInfos(ids) {
  if (!ids.length) return {};
  try {
    const rows = await db.get("fiche_valeurs", "?fiche_id=in.(" + ids.join(",") + ")&champ_id=in.(" + CHAMPS_INFOS.join(",") + ")&limit=5000");
    if (!Array.isArray(rows) || !rows.length) return null;
    const m = {};
    ids.forEach((id) => { m[id] = {}; });
    rows.forEach((r) => { (m[r.fiche_id] = m[r.fiche_id] || {})[r.champ_id] = r.valeur; });
    return m;
  } catch (e) { return null; }
}
// relues à chaque fois que la liste des pièces est rechargée (le devis a pu être accepté entre-temps)
export function useInfosFiches(pieces) {
  const [infos, setInfos] = useState(null);
  useEffect(() => {
    let annule = false;
    const ids = unique((pieces || []).map((p) => p.fiche_id)).sort();
    lireInfos(ids).then((m) => { if (!annule && m) setInfos(m); });
    return () => { annule = true; };
  }, [pieces]);
  return infos;
}
// les pièces « à commander » qu'il y a vraiment lieu de commander (pastille, tableau de bord, mail du matin)
export function piecesACommander(pieces, fiches, infos) {
  const garder = new Set(assembler(pieces, [], fiches, infos).filter((l) => l.sorte === "commander" && !l.decision && !l.masque).map((l) => l.id));
  return (pieces || []).filter((p) => garder.has(p.id));
}
