// Fiche imprimable d'un calcul de tension de courroie (demande du 22/12/2026) : une page A4, à imprimer ou enregistrer en PDF.
// genHtmlTensionCourroie(saisie, resultat, {par, date}) renvoie le document HTML (lancerImpression de pdfUtils.js).
import {LOGO_B64} from "./pdfUtils";
import {nombre, plage, designationCourroies} from "./tensionCourroie";

const esc = (x) => String(x == null ? "" : x).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const txt = (x) => String(x == null ? "" : x).trim();
const virgule = (x) => String(x).replace(".", ",");

export function genHtmlTensionCourroie(s, r, infos) {
  const {par, date} = infos || {};
  const jour = (date ? new Date(date) : new Date()).toLocaleDateString("fr-FR", {day: "2-digit", month: "2-digit", year: "numeric"});
  const diam = (x) => "Ø " + virgule(nombre(x)) + " mm" + (s.ext ? " (extérieur)" : "");
  const case_ = (cle, valeur, large) => "<div class='c" + (large ? " large" : "") + "'><div class='k'>" + esc(cle) + "</div><div class='v'>" + esc(valeur || "—") + "</div></div>";
  const reglage = (titre, etat) => "<div class='r'><div class='k'>" + titre + "</div><div class='hz'>" + plage(...etat.hz) + " Hz</div><div class='n'>Tension par courroie : " + plage(...etat.tension) + " N</div></div>";
  const css = "@page{size:A4;margin:0}*{box-sizing:border-box}html,body{margin:0;padding:0;background:#fff}" +
    "body{font-family:Arial,Helvetica,sans-serif;color:#111;-webkit-print-color-adjust:exact;print-color-adjust:exact}" +
    ".page{width:210mm;height:296mm;padding:15mm 16mm 12mm;display:flex;flex-direction:column;overflow:hidden}" +
    ".haut{display:flex;align-items:center;justify-content:space-between;border-bottom:3px solid #1B4F8A;padding-bottom:5mm}.haut img{height:22mm}" +
    ".doc{text-align:right;font-size:15pt;font-weight:700;color:#1B4F8A;text-transform:uppercase;letter-spacing:.06em}.doc small{display:block;margin-top:1.5mm;font-size:9.5pt;font-weight:400;color:#666;letter-spacing:0;text-transform:none}" +
    "h2{margin:9mm 0 3mm;font-size:12pt;text-transform:uppercase;letter-spacing:.1em;color:#1B4F8A;border-bottom:1px solid #bbb;padding-bottom:1.5mm}" +
    ".g{display:flex;flex-wrap:wrap}.c{width:50%;padding:2mm 4mm 2mm 0;min-width:0}.c.large{width:100%}" +
    ".k{font-size:9.5pt;text-transform:uppercase;letter-spacing:.06em;color:#666;font-weight:700}.v{margin-top:1mm;font-size:14pt;overflow-wrap:anywhere}" +
    ".rs{display:flex;gap:6mm}.r{flex:1;border:.8mm solid #1B4F8A;border-radius:4mm;padding:6mm 4mm;text-align:center}.hz{font-size:34pt;font-weight:700;color:#1B4F8A;margin:3mm 0 2mm}.n{font-size:11pt;color:#444}" +
    ".note{margin-top:6mm;font-size:10pt;color:#444}.pied{margin-top:auto;padding-top:3mm;border-top:1px solid #bbb;text-align:center;font-size:9pt;color:#666}";
  return "<!DOCTYPE html><html lang='fr'><head><meta charset='UTF-8'><title>" + esc(["Tension courroie", txt(s.client), txt(s.devis), txt(s.lieu)].filter(Boolean).join(" - ")) + "</title><style>" + css + "</style></head><body><div class='page'>" +
    "<div class='haut'><img src='" + LOGO_B64 + "' alt='PMV Services'/><div class='doc'>Tension de courroie<small>Le " + jour + (txt(par) ? " — " + esc(txt(par)) : "") + "</small></div></div>" +
    "<h2>Affaire</h2><div class='g'>" + case_("Client", txt(s.client)) + case_("N° de devis", txt(s.devis)) + case_("Identification / lieu", txt(s.lieu), true) + "</div>" +
    "<h2>Transmission</h2><div class='g'>" +
    case_("Courroies", designationCourroies(s)) + case_("Entraxe", Math.round(r.entraxe) + " mm") +
    case_("Poulie moteur", diam(s.d1)) + case_("Poulie réceptrice", diam(s.d2)) +
    case_("Puissance moteur", virgule(nombre(s.kw)) + " kW") + case_("Vitesse moteur", virgule(nombre(s.rpm)) + " tr/min") +
    case_("Vitesse de la courroie", virgule(r.vitesse.toFixed(1)) + " m/s") + "</div>" +
    "<h2>Fréquence à obtenir</h2><div class='rs'>" + reglage("Courroie neuve", r.neuve) + reglage("Courroie usagée", r.usagee) + "</div>" +
    "<div class='note'>Valeurs pour courroies Texrope : une autre marque peut différer un peu.</div>" +
    r.avertissements.map((a) => "<div class='note'>⚠ " + esc(a) + "</div>").join("") +
    "<div class='pied'>PMV Services — 7 rue des entrepreneurs, 37390 La Membrolle sur Choisille — 09 67 37 27 24 — agence@pmvservices.fr</div>" +
    "</div></body></html>";
}
