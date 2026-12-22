// Fiche imprimable d'un calcul de tension de courroie (demande du 22/12/2026, mise en page refaite le même jour) : une page A4, à imprimer ou enregistrer en PDF.
// genHtmlTensionCourroie(saisie, resultat, {par, date}) renvoie le document HTML (lancerImpression de pdfUtils.js).
// De haut en bas : affaire, fréquences à obtenir (ce qu'on cherche des yeux), schéma de la transmission avec l'endroit où mesurer, données.
import {LOGO_B64} from "./pdfUtils";
import {nombre, plage, designationCourroies} from "./tensionCourroie";

const BLEU = "#1B4F8A";
const esc = (x) => String(x == null ? "" : x).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const txt = (x) => String(x == null ? "" : x).trim();
// 1059,4 → « 1 059 » ; 24.7 → « 24,7 » (espace insécable entre les milliers)
const fr = (x, decimales) => Number(x).toLocaleString("fr-FR", {maximumFractionDigits: decimales || 0}).replace(/\u202f/g, "\u00a0");

// schéma (non à l'échelle) : poulie moteur à gauche, réceptrice à droite, courroie tangente aux deux, repère de mesure au milieu du brin du haut
function schema(s, r) {
  const x1 = 165, x2 = 515, y = 122, rMax = 66, grand = Math.max(r.d1, r.d2);
  const r1 = Math.max(22, rMax * r.d1 / grand), r2 = Math.max(22, rMax * r.d2 / grand);
  const sin = (r1 - r2) / (x2 - x1), cos = Math.sqrt(1 - sin * sin);
  const n = (v) => Math.round(v * 10) / 10;
  const point = (x, rayon, haut) => n(x + rayon * sin) + " " + n(y + (haut ? -1 : 1) * rayon * cos);
  const courroie = "M" + point(x1, r1, true) + " L" + point(x2, r2, true) +
    " A" + n(r2) + " " + n(r2) + " 0 " + (sin < 0 ? 1 : 0) + " 1 " + point(x2, r2, false) +
    " L" + point(x1, r1, false) + " A" + n(r1) + " " + n(r1) + " 0 " + (sin > 0 ? 1 : 0) + " 1 " + point(x1, r1, true) + " Z";
  const mx = (x1 + x2) / 2 + sin * (r1 + r2) / 2, my = y - cos * (r1 + r2) / 2;
  const t = (x, yy, texte, taille, gras, couleur) => "<text x='" + n(x) + "' y='" + n(yy) + "' text-anchor='middle' font-size='" + taille + "'" + (gras ? " font-weight='700'" : "") + " fill='" + (couleur || "#222") + "'>" + esc(texte) + "</text>";
  const poulie = (x, rayon) => "<circle cx='" + x + "' cy='" + y + "' r='" + n(rayon - 3) + "' fill='#EEF2F7' stroke='#8A9BB0' stroke-width='1.5'/><circle cx='" + x + "' cy='" + y + "' r='7' fill='#fff' stroke='#55657A' stroke-width='2'/>";
  const diam = (v) => "Ø " + fr(nombre(v), 1) + " mm" + (s.ext ? " (extérieur)" : "");
  return "<svg viewBox='0 0 680 236' font-family='Arial,Helvetica,sans-serif' role='img' aria-label='Schéma de la transmission'>" +
    poulie(x1, r1) + poulie(x2, r2) +
    "<path d='" + courroie + "' fill='none' stroke='#2B2B2B' stroke-width='5' stroke-linejoin='round'/>" +
    // entraxe : cote entre les deux axes
    "<path d='M" + (x1 + 9) + " " + y + " H" + (x2 - 9) + "' stroke='#666' stroke-width='1.2' stroke-dasharray='7 5' fill='none'/>" +
    t((x1 + x2) / 2, y - 8, "Entraxe " + fr(r.entraxe) + " mm", 15, false, "#444") +
    // où poser la mesure
    "<path d='M" + n(mx) + " 24 V" + n(my - 7) + " M" + n(mx - 6) + " " + n(my - 17) + " L" + n(mx) + " " + n(my - 6) + " L" + n(mx + 6) + " " + n(my - 17) + "' stroke='" + BLEU + "' stroke-width='3' fill='none'/>" +
    t(mx, 16, "Mesurer la fréquence ici : milieu du brin libre (" + fr(r.portee) + " mm)", 15, true, BLEU) +
    t(x1, 210, "Poulie moteur", 14, false, "#555") + t(x1, 229, diam(s.d1), 17, true) +
    t(x2, 210, "Poulie réceptrice", 14, false, "#555") + t(x2, 229, diam(s.d2), 17, true) +
    "</svg>";
}

export function genHtmlTensionCourroie(s, r, infos) {
  const {par, date} = infos || {};
  const jour = (date ? new Date(date) : new Date()).toLocaleDateString("fr-FR", {day: "2-digit", month: "2-digit", year: "numeric"});
  const bloc = (cle, valeur, classe) => "<div class='k'>" + cle + "</div><div class='" + classe + "'>" + esc(valeur || "—") + "</div>";
  const reglage = (titre, quand, etat, classe) => "<div class='r " + classe + "'><div class='t'>" + titre + "<small>" + quand + "</small></div>" +
    "<div class='hz'>" + plage(...etat.hz) + "<span> Hz</span></div><div class='n'>Tension par courroie : <b>" + plage(...etat.tension) + " N</b></div></div>";
  const ligne = (a, va, b, vb) => "<tr><th>" + a + "</th><td>" + esc(va) + "</td><th>" + b + "</th><td>" + esc(vb) + "</td></tr>";
  const css = "@page{size:A4;margin:0}*{box-sizing:border-box}html,body{margin:0;padding:0;background:#fff}" +
    "body{font-family:Arial,Helvetica,sans-serif;color:#141414;-webkit-print-color-adjust:exact;print-color-adjust:exact}" +
    ".page{width:210mm;height:296mm;padding:13mm 15mm 10mm;display:flex;flex-direction:column;overflow:hidden}" +
    ".haut{display:flex;align-items:center;justify-content:space-between;gap:6mm;border-bottom:1mm solid " + BLEU + ";padding-bottom:4mm}.haut img{height:21mm}" +
    ".doc{text-align:right;font-size:19pt;font-weight:700;color:" + BLEU + ";line-height:1.2}.doc small{display:block;margin-top:1.5mm;font-size:10.5pt;font-weight:400;color:#555}" +
    ".affaire{display:flex;margin-top:6mm;border:.3mm solid #B9C4D2;border-radius:3mm;overflow:hidden}" +
    ".qui{flex:1;min-width:0;padding:4mm 5mm}.ref{width:52mm;padding:4mm 5mm;background:#F1F4F8;border-left:.3mm solid #B9C4D2}" +
    ".k{font-size:8.5pt;text-transform:uppercase;letter-spacing:.07em;color:#5E6B7A;font-weight:700}" +
    ".client{margin:1mm 0 3.5mm;font-size:18pt;font-weight:700;overflow-wrap:anywhere}.lieu{margin-top:1mm;font-size:13.5pt;overflow-wrap:anywhere}" +
    ".client.long{font-size:13.5pt}.lieu.long{font-size:10.5pt}" +
    // rien ne se tasse, sauf le schéma : c'est lui qui rétrécit quand le reste prend de la place (noms longs, avertissements)
    ".page>*{flex:0 0 auto}.page>.schema{flex:0 1 62mm;min-height:30mm}.schema svg{display:block;width:100%;height:100%}" +
    ".v{margin:.8mm 0 2.5mm;font-size:12pt;font-weight:700;overflow-wrap:anywhere}.v:last-child{margin-bottom:0}" +
    "h2{margin:7mm 0 3mm;font-size:11pt;text-transform:uppercase;letter-spacing:.11em;color:" + BLEU + "}" +
    ".rs{display:flex;gap:6mm}.r{flex:1;border:.6mm solid " + BLEU + ";border-radius:3mm;overflow:hidden;text-align:center}" +
    ".t{background:" + BLEU + ";color:#fff;padding:2.5mm 2mm;font-size:13pt;font-weight:700;text-transform:uppercase;letter-spacing:.05em}" +
    ".t small{display:block;margin-top:.8mm;font-size:8.5pt;font-weight:400;text-transform:none;letter-spacing:0}" +
    ".usagee{border-color:#4F6378}.usagee .t{background:#4F6378}" +
    ".hz{font-size:36pt;font-weight:700;padding:4mm 2mm 1mm;white-space:nowrap}.hz span{font-size:19pt}.n{font-size:10.5pt;color:#333;padding-bottom:4mm}" +
    "table{width:100%;margin-top:4mm;border-collapse:collapse;font-size:10.5pt}th,td{padding:2.3mm 3mm;border-bottom:.2mm solid #D3DAE3;text-align:left;vertical-align:top}" +
    "th{width:23%;font-weight:400;color:#5E6B7A}td{width:27%;font-weight:700;overflow-wrap:anywhere}tr:nth-child(odd){background:#F6F8FA}" +
    ".notes{margin-top:5mm;font-size:9.5pt;line-height:1.45;color:#333}.alerte{margin-top:2mm;padding:2mm 3mm;border:.3mm solid #C98A00;border-radius:2mm;background:#FFF6DC}" +
    ".pied{margin-top:auto;padding-top:2.5mm;border-top:.3mm solid #B9C4D2;text-align:center;font-size:8.5pt;color:#666}";
  return "<!DOCTYPE html><html lang='fr'><head><meta charset='UTF-8'><title>" + esc(["Tension courroie", txt(s.client), txt(s.devis), txt(s.lieu)].filter(Boolean).join(" - ")) + "</title><style>" + css + "</style></head><body><div class='page'>" +
    "<div class='haut'><img src='" + LOGO_B64 + "' alt='PMV Services'/><div class='doc'>Tension de courroie<small>Réglage à la fréquence</small></div></div>" +
    "<div class='affaire'><div class='qui'>" + bloc("Client", txt(s.client), txt(s.client).length > 40 ? "client long" : "client") + bloc("Identification / lieu", txt(s.lieu), txt(s.lieu).length > 60 ? "lieu long" : "lieu") + "</div>" +
    "<div class='ref'>" + bloc("N° de devis", txt(s.devis), "v") + bloc("Date", jour, "v") + bloc("Établi par", txt(par), "v") + "</div></div>" +
    "<h2>Fréquence à obtenir</h2><div class='rs'>" + reglage("Courroie neuve", "à la pose d'une courroie neuve", r.neuve, "neuve") + reglage("Courroie usagée", "au contrôle d'une courroie en service", r.usagee, "usagee") + "</div>" +
    "<h2>Transmission</h2><div class='schema'>" + schema(s, r) + "</div>" +
    "<table>" +
    ligne("Courroies", designationCourroies(s), "Longueur", r.longueur ? fr(r.longueur) + " mm" : "non précisée") +
    ligne("Puissance moteur", fr(nombre(s.kw), 2) + " kW", "Vitesse moteur", fr(nombre(s.rpm)) + " tr/min") +
    ligne("Vitesse courroie", fr(r.vitesse, 1) + " m/s", "Vitesse réceptrice", "≈ " + fr(r.rpm2) + " tr/min") +
    "</table>" +
    "<div class='notes'>Mesure à faire machine à l'arrêt et consignée. Valeurs pour courroies Texrope : une autre marque peut différer un peu." +
    r.avertissements.map((a) => "<div class='alerte'>⚠ " + esc(a) + "</div>").join("") + "</div>" +
    "<div class='pied'>PMV Services — 7 rue des entrepreneurs, 37390 La Membrolle sur Choisille — 09 67 37 27 24 — agence@pmvservices.fr</div>" +
    "</div></body></html>";
}
