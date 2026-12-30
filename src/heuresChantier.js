// Onglet « ⏱ Heures » (demande du 30/12/2026) : ce qui sert à la page « Heures par chantier » en plus du calcul de l'aide au devis
// (compterTemps dans aideDevisCalcul.js, inchangé). Testé dans heuresChantier.test.js ; l'écran est PageHeures.js.

// « 7544 », « de 7544 », « dv-0040 » -> « DE7544 » / « DV0040 » ; sans préfixe saisi : DE
export function numeroSaisi(texte) {
  const s = String(texte || "").trim();
  const m = /^(de|dv)?\s*-?\s*(\d+)$/i.exec(s);
  return m ? (m[1] || "DE").toUpperCase() + m[2] : s.toUpperCase();
}

// Les autres N° portés par un événement (« DE7544 DE7545 », « DE7544/7545 ») : son temps est compté en entier à chacun, il faut le voir.
// « de 1500 tr/min » n'est pas un numéro : en minuscules, il faut qu'il soit collé aux chiffres.
const NUMEROS = /\b(?:(DE|DV)\s*-?\s*|(de|dv|De|Dv)-?)(\d{3,6})((?:\s*[/+&,]\s*\d{3,6}(?!\d))*)/g;
export function autresNumeros(evenement, de) {
  const texte = String((evenement && evenement.titre) || "") + "\n" + String((evenement && evenement.description) || "");
  const cherche = numeroSaisi(de), out = [];
  let m;
  NUMEROS.lastIndex = 0;
  while ((m = NUMEROS.exec(texte))) {
    const prefixe = (m[1] || m[2]).toUpperCase();
    [m[3], ...(m[4].match(/\d+/g) || [])].forEach((n) => { const x = prefixe + n; if (x !== cherche && !out.includes(x)) out.push(x); });
  }
  return out;
}

// événements déjà triés (compterTemps) regroupés par jour, comme dans Google Agenda ; les dates arrivent en heure de Paris
export function parJour(lignes) {
  const jours = [];
  (lignes || []).forEach((l) => {
    const jour = String(l.debut || "").slice(0, 10);
    let j = jours[jours.length - 1];
    if (!j || j.jour !== jour) jours.push((j = {jour, lignes: []}));
    j.lignes.push(l);
  });
  return jours;
}
export function libJour(jour) {
  const d = new Date(jour + "T12:00:00");
  return isNaN(d.getTime()) ? jour : d.toLocaleDateString("fr-FR", {weekday: "short", day: "numeric", month: "short", year: "numeric"});
}
export function horaire(e) {
  if (e.journee) return "Journée entière";
  const heure = (s) => String(s || "").slice(11, 16);
  const autreJour = String(e.fin || "").slice(0, 10) !== String(e.debut || "").slice(0, 10);
  const fin = autreJour ? String(e.fin || "").slice(8, 10) + "/" + String(e.fin || "").slice(5, 7) + " " + heure(e.fin) : heure(e.fin);
  return heure(e.debut) + " – " + fin;
}
