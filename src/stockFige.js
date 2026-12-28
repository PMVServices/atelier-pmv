// Gestion de stock : en pause ou en service, au choix de l'administrateur (bouton sur la page Stock, demande du 28/12/2026).
// Réglage commun à tous les appareils, gardé dans parametres_app (clé « stock_etat ») et lu par stockLien.js :
//   « pause » (par défaut) : on consulte, rien ne s'y modifie et aucune alerte de stock n'est envoyée ;
//   « garnitures » : en service, les alertes et « à renouveler » ne concernent que les garnitures mécaniques ;
//   « actif » : en service, alertes pour toutes les familles.
// L'onglet RAIL n'est pas concerné. Ce module ne lit pas la base : il retient la valeur et prévient les écrans.
export const ETATS_STOCK = ["pause", "garnitures", "actif"];
const CLE_LOCALE = "pmv_stock_etat";
const valable = (v) => (ETATS_STOCK.includes(v) ? v : "pause");

let etat = "pause";
try { etat = valable(localStorage.getItem(CLE_LOCALE)); } catch (e) { /* mémoire du navigateur indisponible : en pause jusqu'à la lecture */ }
const abonnes = new Set();

export const etatStock = () => etat;
export const stockEnPause = () => etat === "pause";
// une référence de cette famille doit-elle apparaître dans les alertes ?
export const alerteStock = (famille) => etat === "actif" || (etat === "garnitures" && famille === "Garniture");

export function retenirEtatStock(valeur) {
  const n = valable(valeur);
  if (n === etat) return;
  etat = n;
  try { localStorage.setItem(CLE_LOCALE, n); } catch (e) { /* facultatif */ }
  abonnes.forEach((f) => f(n));
}
export function suivreEtatStock(f) { abonnes.add(f); return () => { abonnes.delete(f); }; }
