// Suivi des pièces demandées sur les fiches atelier (demande du 24/12/2026) : à commander → en commande → reçue.
// Statuts de la table suivi_pieces : A_recommander (ou vide), Commande (en commande), Deja_commande (déjà commandée, attendue),
// Recu, Pris_stock (décomptée du stock), Ignore (« ne pas demander », gardé pour ne pas reposer la question). Aucune colonne nouvelle.
// Onglet Matériel (demande du 28/12/2026) : « traitée » = le bureau s'en est occupé. Non_commande (à commander → pas commandée),
// Stock_traite (prise du stock → renouvelée), Stock_non_renouvele (prise du stock → pas à renouveler, décidé au bureau),
// Non_renouvele (« Pris, ne pas renouveler » choisi sur la fiche, pas encore vu) puis Non_renouvele_vu (vu par le bureau).
// Le stock n'est touché que par « Pris du stock » : commander ou recevoir une pièce ne le change jamais.
import {db, SUPA_URL, H} from "./supabase";
import {lireStock, trouverArticle, appliquerPrelevements} from "./stockLien";
import {STOCK_FIGE} from "./stockFige";

export const aCommander = (p) => !p.statut || p.statut === "A_recommander";
export const attendue = (p) => p.statut === "Commande" || p.statut === "Deja_commande";
// suivie par l'administrateur (onglet Matériel) : la fiche ne change plus le choix
export const figee = (p) => p.statut === "Commande" || p.statut === "Recu";
const STOCK = ["Pris_stock", "Stock_traite"], NON_RENOUVELE = ["Non_renouvele", "Non_renouvele_vu", "Stock_non_renouvele"];
// décisions prises au bureau : la fiche ne les efface pas quand elle ne signale plus la pièce
export const DECIDEES = ["Non_commande", "Stock_traite", "Stock_non_renouvele", "Non_renouvele_vu"];
export const prisDuStock = (p) => STOCK.includes(p.statut) || NON_RENOUVELE.includes(p.statut);
export const etatDeStatut = (s) => (s === "Deja_commande" ? "deja" : STOCK.includes(s) ? "stock" : NON_RENOUVELE.includes(s) ? "nonrenouv" : s === "Ignore" ? "ignorer" : "commander");
export const statutDeEtat = (e) => (e === "deja" ? "Deja_commande" : e === "stock" ? "Pris_stock" : e === "nonrenouv" ? "Non_renouvele" : e === "ignorer" ? "Ignore" : "A_recommander");
export const devisEnAttente = (v) => !!v && v.devis_necessaire === "Oui" && v.bon_commande_recu !== "Oui";
export const FICHES_CLOSES = ["Termine", "Abandonne"];
// colonnes du planning qu'une commande ne déplace pas (démontage pas fini, fin des travaux, fiche close)
const COLONNES_FIXES = ["A_demonter", "En_commande", "Peinture", "Rapport_a_faire", "Termine", "Abandonne"];
export const peutPasserEnCommande = (statut, valeurs) => !devisEnAttente(valeurs) && !COLONNES_FIXES.includes(statut || "A_demonter");

// deux pièces de même désignation (« Roulement (autre) réducteur ») restent distinctes : clé = désignation + rang
export function avecCles(liste) {
  const rang = {};
  return (liste || []).map((p) => { const d = p.designation || ""; rang[d] = (rang[d] || 0) + 1; return {...p, cle: d + "#" + rang[d]}; });
}

// Pièces repérées sur la fiche face aux pièces enregistrées : ce qui est nouveau, ce dont la référence a changé, ce qui n'est plus signalé.
export function comparerPieces(detectees, enregistrees) {
  const det = avecCles(detectees), enr = avecCles(enregistrees), parCle = new Map(enr.map((r) => [r.cle, r]));
  const libre = (r) => r.source !== "manuel" && !figee(r) && r.statut !== "Deja_commande";
  const nouvelles = det.filter((d) => !parCle.has(d.cle));
  const modifiees = det.filter((d) => { const r = parCle.get(d.cle); return !!r && libre(r) && (r.reference || "") !== (d.reference || ""); })
    .map((d) => ({...d, id: parCle.get(d.cle).id, statut: parCle.get(d.cle).statut}));
  const vues = new Set(det.map((d) => d.cle));
  const obsoletes = enr.filter((r) => libre(r) && !DECIDEES.includes(r.statut) && !vues.has(r.cle));
  return {nouvelles, modifiees, obsoletes};
}

// Choix proposé pour une pièce pas encore enregistrée : « Pris du stock » si elle est en rayon (une de moins à chaque pièce identique), sinon « À commander ».
export function choixProposes(pieces, articles) {
  const rayon = new Map(), choix = {};
  (pieces || []).forEach((p) => {
    const a = articles ? trouverArticle(articles, p.reference) : null;
    const q = a ? (rayon.has(a.id) ? rayon.get(a.id) : a.quantite || 0) : 0;
    if (q >= 1) { rayon.set(a.id, q - 1); choix[p.cle] = "stock"; } else choix[p.cle] = "commander";
  });
  return choix;
}

// Une pièce est commandée (ou déjà commandée) : case « Matériel en commande » de la fiche, et colonne « En commande » du planning.
export function apresCommande({statut, valeurs, aujourdhui}) {
  const out = {statut: null, valeurs: {}};
  if (valeurs.materiel_en_commande !== "Oui") out.valeurs.materiel_en_commande = "Oui";
  if (!valeurs.materiel_commande_date) out.valeurs.materiel_commande_date = aujourdhui;
  if (valeurs.materiel_recu === "Oui") out.valeurs.materiel_recu = "Non";
  if (peutPasserEnCommande(statut, valeurs)) out.statut = "En_commande";
  return out;
}

// Plus rien à commander ni attendu, et au moins une pièce arrivée : « Matériel reçu » et, depuis « En commande », retour en « À remonter »
// (sauf « Pièce chez Perron » : rien ne dit qu'elle est revenue, la fiche se déplace alors à la main).
export function apresReception({statut, valeurs, pieces}) {
  const out = {statut: null, valeurs: {}};
  if ((pieces || []).some((p) => aCommander(p) || attendue(p)) || !(pieces || []).some((p) => p.statut === "Recu")) return out;
  if (valeurs.materiel_recu !== "Oui") out.valeurs.materiel_recu = "Oui";
  if (statut === "En_commande" && valeurs.piece_perron !== "Oui") out.statut = "A_remonter";
  return out;
}

// ── lecture et écriture en base ──
async function appel(methode, chemin, corps) {
  const r = await fetch(SUPA_URL + "/rest/v1/" + chemin, {method: methode, headers: {...H, "Prefer": "return=representation"}, ...(corps ? {body: JSON.stringify(corps)} : {})});
  const d = await r.json().catch(() => null);
  if (!r.ok) throw new Error((d && d.message) || "base " + r.status);
  return Array.isArray(d) ? d : [];
}
export const lirePieces = (ficheId) => appel("GET", "suivi_pieces?fiche_id=eq." + ficheId + "&order=created_at");

// cases de la fiche que le suivi coche : la fiche les reprend de la base avant d'enregistrer, pour ne pas les effacer
export const CHAMPS_ECRITS_PAR_SUIVI = ["materiel_en_commande", "materiel_commande_date", "materiel_recu"];
const VALEURS_UTILES = ["devis_necessaire", "bon_commande_recu", "piece_perron", ...CHAMPS_ECRITS_PAR_SUIVI];
// Met la fiche d'accord avec ses pièces après une commande ou une réception. Renvoie la nouvelle colonne (ou null) et les cases cochées.
export async function appliquerSuite(ficheId, evenement) {
  const rien = {statut: null, valeurs: {}};
  if (!ficheId) return rien;
  const [fiches, lignes, pieces] = await Promise.all([
    appel("GET", "fiches?id=eq." + ficheId + "&select=statut_chantier"),
    appel("GET", "fiche_valeurs?fiche_id=eq." + ficheId + "&champ_id=in.(" + VALEURS_UTILES.join(",") + ")"),
    lirePieces(ficheId),
  ]);
  if (!fiches[0]) return rien;
  const valeurs = {};
  lignes.forEach((l) => { valeurs[l.champ_id] = l.valeur; });
  const statut = fiches[0].statut_chantier;
  if (FICHES_CLOSES.includes(statut)) return rien;
  const d = new Date(), aujourdhui = d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  const suite = evenement === "commande" ? apresCommande({statut, valeurs, aujourdhui}) : apresReception({statut, valeurs, pieces});
  const rows = Object.keys(suite.valeurs).map((k) => ({fiche_id: ficheId, champ_id: k, valeur: suite.valeurs[k]}));
  if (rows.length) await db.upsert("fiche_valeurs", rows, "fiche_id,champ_id");
  if (suite.statut) await appel("PATCH", "fiches?id=eq." + ficheId, {statut_chantier: suite.statut});
  return suite;
}

// Enregistre des choix faits sur une fiche : ajouts, changements et retraits de pièces, puis le stock des pièces « prises du stock ».
// Renvoie les pièces de la fiche, celles qui viennent de passer « à commander », la nouvelle colonne du planning, les cases cochées et un éventuel avertissement.
export async function enregistrerPieces({ficheId, de, client, qui, ajouts = [], majs = [], retraits = []}) {
  const maintenant = new Date().toISOString(), demandees = [];
  if (retraits.length) await appel("DELETE", "suivi_pieces?id=in.(" + retraits.join(",") + ")");
  for (const m of majs) {
    await appel("PATCH", "suivi_pieces?id=eq." + m.id, {statut: m.statut, reference: m.reference || "", updated_at: maintenant});
    if (m.statut === "A_recommander" && m.avant !== "A_recommander") demandees.push({designation: m.designation, reference: m.reference});
  }
  if (ajouts.length) {
    const rows = ajouts.map((a) => ({fiche_id: ficheId, de, client, designation: a.designation, reference: a.reference || "", statut: a.statut, source: a.source || "auto", updated_at: maintenant}));
    await appel("POST", "suivi_pieces", rows);
    rows.filter((r) => r.statut === "A_recommander").forEach((r) => demandees.push({designation: r.designation, reference: r.reference}));
  }
  const pieces = await lirePieces(ficheId);
  let avertissement = null;
  const prises = pieces.some(prisDuStock);
  if (STOCK_FIGE) { /* stock en pause : « Pris du stock » est un simple choix, rien n'est décompté */ }
  else if (!de) { if (prises) avertissement = "Pièces enregistrées. Renseignez le N° DE de la fiche pour décompter le stock."; }
  else {
    const stock = await lireStock();
    if (stock.ok) {
      try { await appliquerPrelevements({de, qui, pieces: pieces.map((p) => ({designation: p.designation, reference: p.reference, etat: prisDuStock(p) ? "stock" : "autre"})), articles: stock.articles}); }
      catch (e) { avertissement = "Pièces enregistrées, mais le stock n'a pas pu être mis à jour (connexion ?)."; }
    } else if (prises) avertissement = "Pièces enregistrées. Le stock n'est pas disponible pour l'instant : rien n'a été décompté.";
  }
  let statut = null, valeurs = {};
  const suivre = async (evenement) => { const s = await appliquerSuite(ficheId, evenement); statut = s.statut || statut; valeurs = {...valeurs, ...s.valeurs}; };
  try {
    if ([...ajouts, ...majs].some((x) => x.statut === "Deja_commande")) await suivre("commande");
    if (pieces.some((p) => p.statut === "Recu")) await suivre("reception");
  } catch (e) { /* les pièces sont enregistrées ; la colonne du planning se règle à la main */ }
  return {pieces, demandees, statut, valeurs, avertissement};
}
