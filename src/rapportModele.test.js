// Captures ADX de la fiche reprises d'office dans les rapports client.
import { construireRapport, capturesFiche } from "./rapportModele";

const fiche = [
  { categorie_nom: "Mesure ADX", storage_path: "essai/mesure_adx_1.jpg", url: "adx-1" },
  { categorie_nom: "Stator avant", storage_path: "essai/stator_1.jpg", url: "stator" },
  { categorie_nom: "Capture ADX", storage_path: "essai/capture_adx_1.jpg", url: "adx-2" },
];
const captures = (type, v, data) => construireRapport(v || {}, data || {}, { _meta: { type, fiche, champs: {}, config: null } })
  .chapitres.flatMap((c) => c.blocs).filter((b) => b.t === "capture").map((b) => [b.url, b.legende]);

test.each(["Moteur", "Autre", "Moto-réducteur"])("rapport %s : les photos ADX de la fiche sont dans les captures", (type) => {
  expect(captures(type)).toEqual([["adx-1", ""], ["adx-2", ""]]);
});

test("rapport d'une pompe (hors DIP) : les photos ADX de la fiche sont dans les captures", () => {
  expect(captures("Pompe", { famille_pompe: "Autre" })).toEqual([["adx-1", ""], ["adx-2", ""]]);
});

test("rapport d'une pompe : la valeur ADX s'écrit avec une espace, pas « 200_GΩ »", () => {
  const texte = JSON.stringify(construireRapport({ famille_pompe: "Autre", adx_resultat_novar: "PASS", adx_valeur_novar: "200_GΩ" }, {}, { _meta: { type: "Pompe", fiche: [], champs: {}, config: null } }).chapitres);
  expect(texte).toContain("Mesure ADX sans variateur : PASS (200 GΩ)");
});

const rapport = (type, v) => construireRapport(v, {}, { _meta: { type, fiche: [], champs: {}, config: null } });
const mesures = (type, v) => (JSON.stringify(rapport(type, v).chapitres).match(/Mesure ADX[^"]*/g) || []);

test.each([["Moteur", {}], ["Autre", {}], ["Moto-réducteur", {}], ["Pompe", {}], ["Pompe", { famille_pompe: "DIP" }], ["Ventilateur", {}]])("rapport %s %o : la mesure ADX de la fiche est imprimée", (type, plus) => {
  expect(mesures(type, { ...plus, sur_variateur: "Non", adx_resultat_novar: "PASS", adx_valeur_novar: "200_GΩ" })).toEqual(["Mesure ADX sans variateur : PASS (200 GΩ)"]);
});

test("mesure ADX : une case masquée par le variateur, ou la valeur d'un « Non fait », n'est pas imprimée", () => {
  const v = { sur_variateur: "Oui", adx_resultat_var: "Non fait", adx_valeur_var: "150_GΩ", adx_resultat_novar: "PASS", adx_valeur_novar: "200_GΩ" };
  expect(mesures("Moteur", v)).toEqual(["Mesure ADX avec variateur : Non fait"]);
});

test("pompe DIP sans mesure ni capture ADX : pas de chapitre électrique", () => {
  expect(rapport("Pompe", { famille_pompe: "DIP" }).chapitres.map((c) => c.id)).not.toContain("electrique");
  expect(captures("Pompe", { famille_pompe: "DIP" })).toEqual([["adx-1", ""], ["adx-2", ""]]);
});

test("commentaire, retrait et captures ajoutées à la main", () => {
  const data = {
    adx_fiche: JSON.stringify({ "essai/mesure_adx_1.jpg": { caption: "Avant étuvage" }, "essai/capture_adx_1.jpg": { masque: true } }),
    adx_captures: JSON.stringify([{ url: "main", caption: "Hipot" }]),
  };
  expect(captures("Moteur", {}, data)).toEqual([["adx-1", "Avant étuvage"], ["main", "Hipot"]]);
});

test("section électrique décochée : aucune capture", () => {
  expect(captures("Moteur", {}, { sections: JSON.stringify({ electrique: false }) })).toEqual([]);
});

test("réglages illisibles ou fiche sans photo ADX : rien ne casse", () => {
  expect(capturesFiche({ adx_fiche: "abc" }, fiche).map((c) => c.url)).toEqual(["adx-1", "adx-2"]);
  expect(capturesFiche({}, [fiche[1]])).toEqual([]);
  expect(capturesFiche({}, undefined)).toEqual([]);
});
