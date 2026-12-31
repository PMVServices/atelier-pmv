// Onglet « ⏱ Heures » (demande du 30/12/2026) : ce qui sert à la page « Heures par chantier » en plus du calcul de l'aide au devis
// (compterTemps dans aideDevisCalcul.js, qui se sert d'autresNumeros pour partager le temps). Testé dans heuresChantier.test.js ; l'écran est PageHeures.js.

// « Graphite » dans Google Agenda, le gris anthracite (n° de couleur d'un événement)
export const COULEUR_GRIS = "8";

// « 7544 », « de 7544 », « dv-0040 » -> « DE7544 » / « DV0040 » ; sans préfixe saisi : DE
export function numeroSaisi(texte) {
  const s = String(texte || "").trim();
  const m = /^(de|dv)?\s*-?\s*(\d+)$/i.exec(s);
  return m ? (m[1] || "DE").toUpperCase() + m[2] : s.toUpperCase();
}

// Les autres N° portés par un événement, titre et description (« DE7544 DE7545 », « DE7544/7545 ») : son temps est partagé entre tous les numéros.
// Comme une erreur fausserait le total, ne sont pas pris pour des numéros : « de 1500 tr/min » (en minuscules il faut que ce soit collé aux chiffres),
// « MOTEUR DE 1500 TR » ou « DE 400 V » (espace puis unité) et, après une virgule, un nombre suivi d'une unité ou qui n'a pas autant de chiffres.
const NUMEROS = /\b(?:(DE|DV)(\s*-?\s*)|(de|dv|De|Dv)-?)(\d{3,6})(?!\d)((?:(?:\s*[/+&,]\s*|\s+et\s+)\d{3,6}(?!\d))*)/g;
const UNITE = /^\s*(?:tr|trs|tpm|rpm|kw|kva|kv|w|v|volts?|hz|mm|cm|kg|bars?|cv|litres?)(?![A-Za-zÀ-ÿ0-9])/i;
export function autresNumeros(evenement, de) {
  const texte = String((evenement && evenement.titre) || "") + "\n" + String((evenement && evenement.description) || "");
  const cherche = numeroSaisi(de), out = [];
  const garder = (x) => { if (x !== cherche && !out.includes(x)) out.push(x); };
  let m;
  NUMEROS.lastIndex = 0;
  while ((m = NUMEROS.exec(texte))) {
    const [tout, maj, separateur, min, premier, suite] = m;
    const prefixe = (maj || min).toUpperCase();
    let fin = m.index + tout.length - suite.length; // juste après le premier nombre
    if (/\s/.test(separateur || "") && UNITE.test(texte.slice(fin))) continue;
    garder(prefixe + premier);
    (suite.match(/\D+\d+/g) || []).forEach((bout) => {
      fin += bout.length;
      const n = bout.replace(/\D/g, "");
      if (n.length === premier.length && !UNITE.test(texte.slice(fin))) garder(prefixe + n);
    });
  }
  return out;
}

// les événements que le bouton « gris anthracite » doit colorer : ceux qui sont passés, d'un agenda coché, pas déjà gris
export function aPasserEnGris(lignes, maintenant = new Date()) {
  return (lignes || []).filter((l) => !l.hors && l.couleur !== COULEUR_GRIS && new Date(l.fin) <= maintenant);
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
