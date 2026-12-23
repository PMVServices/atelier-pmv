// Portées de flasque et d'arbre hors tolérance (demande du 23/12/2026) : flasque à partir de +0,05 mm, arbre à partir de −0,02 mm.
// La cote de référence est le millimètre entier du roulement (roulements métriques) : pour un flasque, celui sous la mesure (avec 0,2 mm de marge
// en dessous) ; pour un arbre, celui au-dessus (avec 0,2 mm de marge au-dessus). Les calculs sont faits en microns pour éviter les erreurs d'arrondi.
export const LIMITE_FLASQUE = 50, LIMITE_ARBRE = -20; // en microns

export function genrePortee(id) {
  if (/^(mesure|diam)_flasque_(av|ar)$/.test(id)) return "flasque";
  if (/^(mesure|diam)_arbre_(av|ar|v)$/.test(id)) return "arbre";
  return null;
}

// null = pas une mesure de portée, ou case non mesurée (vide, « 000 »)
export function controlePortee(id, valeur) {
  const genre = genrePortee(id);
  if (!genre) return null;
  const m = parseFloat(String(valeur == null ? "" : valeur).replace(",", "."));
  if (!(m >= 1)) return null;
  const um = Math.round(m * 1000);
  const cote = genre === "flasque" ? Math.floor((um + 200) / 1000) : Math.ceil((um - 200) / 1000);
  const ecart = um - cote * 1000;
  const hors = genre === "flasque" ? ecart >= LIMITE_FLASQUE : ecart <= LIMITE_ARBRE;
  const mm = (Math.abs(ecart) / 1000).toFixed(3).replace(/0$/, "").replace(".", ",");
  return {genre, cote, ecart: ecart / 1000, hors, message: "Hors tolérance : " + (ecart > 0 ? "+" : "−") + mm + " mm sur la cote de " + cote + " mm"};
}
