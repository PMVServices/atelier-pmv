// Gestion de stock en pause tant qu'elle n'est pas prête (demande du 24/12/2026) : on la consulte, rien ne s'y modifie
// (ni à la main, ni à la douchette, ni depuis les fiches) et elle n'envoie plus d'alerte. L'onglet RAIL n'est pas concerné.
// Pour la remettre en service : passer à false.
export const STOCK_FIGE = true;
