import {reunirStocks, qteEff, miniEff, estPrincipal, libelleGroupe, estBoite, refSansBoite, familleDeRef} from "./stockGroupes";
import {analyserFeuille, quantiteCase} from "./stockImport";
import {retenirEtatStock, stockEnPause, alerteStock} from "./stockFige";
import {suivieParStock, sousMini} from "./stockLien";
import {assembler, referenceIncomplete} from "./materiel";

const art = (reference, quantite, voulu) => ({id: reference, reference, quantite, stock_mini: voulu, stock_maxi: voulu});

test("boîte et étagère : deux articles, une seule alerte sur le total", () => {
  const [etagere, boite, seul] = reunirStocks([art("NTK 16", 3, 2), art("NTK 16 BOITE", 0, 2), art("NTK 18", 1, 2)]);
  expect([etagere.groupe, etagere.qteEtagere, etagere.qteBoite, qteEff(etagere), miniEff(etagere)]).toEqual(["NTK 16", 3, 0, 3, 4]);
  expect([estPrincipal(etagere), estPrincipal(boite), libelleGroupe(boite)]).toEqual([true, false, "NTK 16"]);
  expect(sousMini(etagere)).toBe(true); // 3 pour 4 voulus
  expect(sousMini(reunirStocks([art("NTK 16", 4, 2), art("NTK 16 BOITE", 0, 2)])[0])).toBe(false); // le surplus de l'étagère remplira la boîte
  expect([seul.groupe, qteEff(seul), miniEff(seul)]).toEqual([undefined, 1, 2]);
  expect([estBoite("NTK 16 Boîte"), estBoite("NTK 16"), refSansBoite("NTK 16 BOITE")]).toEqual([true, false, "NTK 16"]);
});

test("un texte dans une case de quantité n'est pas une quantité", () => {
  expect([quantiteCase(3), quantiteCase("2"), quantiteCase("TG15/16"), quantiteCase(""), quantiteCase(null)]).toEqual([3, 2, null, null, null]);
});

test("feuille à deux stocks : deux lignes par référence, arrêt au titre « Autre »", () => {
  const rows = [
    ["Référence", "Diamètre", "Stock voulu boîte", "Stock voulu étagère", "Stock boite réel", "Stock réel étagère"],
    ["NTK"],
    ["NTK 16", "16 X 28", 2, 2, 2, 7],
    ["CNK 12", "12 X 23", 2, 0],
    ["SPÉCIALE"],
    ["96511844 GRUNDFOS", "CR10", 1, null, 1, "TG15/16"],
    ["Autre"],
    ["3507", "", null, null, null, 1],
  ];
  const XLSX = {utils: {sheet_to_json: () => rows, decode_range: () => ({s: {r: 0}})}};
  const r = analyserFeuille(XLSX, {Sheets: {GM: {"!ref": "A1:F8"}}}, "GM");
  expect([r.deuxStocks, r.arretMot, r.arretLigne]).toEqual([true, "Autre", 7]);
  const l = r.lignes.filter((x) => x.ligne < r.arretLigne).map((x) => [x.reference, x.paire, x.stock_mini, x.stock, x.famille]);
  expect(l).toEqual([
    ["NTK 16", "etagere", 2, 7, "Garniture"], ["NTK 16 BOITE", "boite", 2, 2, "Garniture"],
    ["CNK 12", "etagere", 0, null, "Garniture"], ["CNK 12 BOITE", "boite", 2, null, "Garniture"],
    ["96511844 GRUNDFOS", "etagere", 0, 0, "Garniture"], ["96511844 GRUNDFOS BOITE", "boite", 1, 1, "Garniture"],
  ]);
});

test("pause, service pour les garnitures, service complet", () => {
  retenirEtatStock("n'importe quoi");
  expect([stockEnPause(), alerteStock("Garniture")]).toEqual([true, false]);
  retenirEtatStock("garnitures");
  expect([stockEnPause(), alerteStock("Garniture"), alerteStock("Roulements")]).toEqual([false, true, false]);
  retenirEtatStock("actif");
  expect(alerteStock("Roulements")).toBe(true);
  retenirEtatStock("pause");
});

test("garniture : sans diamètre, la référence est incomplète", () => {
  const manque = (r) => referenceIncomplete("Garnitures mécaniques", r);
  expect([manque("NTK"), manque("NTK 1"), manque("NTK 16"), manque("TG15-16 0")]).toEqual([true, true, false, true]);
});

test("« Pris du stock » d'une garniture suivie : pour information, et plus rien une fois la fiche terminée", () => {
  const suivies = reunirStocks([art("NTK 16", 3, 2), art("NTK 16 BOITE", 1, 2), art("CNK 12", 0, 0)]).map((a) => ({...a, famille: familleDeRef(a.reference)}));
  const estSuivie = (ref) => suivieParStock(suivies.find((a) => a.reference === ref));
  expect([estSuivie("NTK 16"), estSuivie("CNK 12"), estSuivie("6308")]).toEqual([true, false, false]);
  const piece = (id, reference, statut, fiche_id) => ({id, fiche_id, de: "DE1", designation: "GM mobile", reference, statut});
  const fiches = [{id: "a", statut_chantier: "A_remonter"}, {id: "b", statut_chantier: "Termine"}];
  const l = assembler([piece(1, "NTK 16", "Pris_stock", "a"), piece(2, "NTK 16", "Pris_stock", "b"), piece(3, "CNK 12", "Pris_stock", "b")], [], fiches, null, estSuivie);
  expect(l.map((x) => [x.id, x.info, x.masque])).toEqual([[1, true, null], [3, false, null]]);
});
