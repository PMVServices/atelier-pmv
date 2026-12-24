import JSZip from "jszip";
import {telechargerZip} from "./pdfUtils";
import {nomArchive, nomLibre, nomsUniques, planDates, datePrevue, estDue, marquer, lireMarque, estArchivee, CHAMP_DATE} from "./archivePhotos";

test("nom du ZIP : client_DE_lieu, sans caractères interdits", () => {
  expect(nomArchive({client: "Société A/B", de: "DE9999", lieu: "Pompe : relevage n°2 ?"})).toBe("Société A B_DE9999_Pompe relevage n°2");
  expect(nomArchive({client: "", de: "DE9999", lieu: ""})).toBe("DE9999");
});

test("un ZIP existant n'est jamais écrasé", async () => {
  const pris = new Set(["a.zip", "a (2).zip"]);
  expect(await nomLibre("a.zip", async (n) => pris.has(n))).toBe("a (3).zip");
});

test("deux photos de même nom restent deux fichiers", () => {
  const n = nomsUniques(["x/a/vue_1.jpg", "x/b/vue_1.jpg", "x/a/vue_2.jpg"]);
  expect([...n.values()]).toEqual(["vue_1.jpg", "vue_1_2.jpg", "vue_2.jpg"]);
});

test("marque d'une photo archivée : taille et chemin d'origine", () => {
  const m = marquer("client/DE1/vue_1.jpg", 1234);
  expect(lireMarque(m)).toEqual({taille: 1234, chemin: "client/DE1/vue_1.jpg"});
  expect(estArchivee({storage_path: m})).toBe(true);
  expect(estArchivee({storage_path: "client/DE1/vue_1.jpg"})).toBe(false);
});

test("archivage une semaine après", () => {
  expect(datePrevue("2026-12-28")).toBe("2027-01-04");
  expect(estDue("2026-12-24", "2026-12-30")).toBe(false);
  expect(estDue("2026-12-24", "2026-12-31")).toBe(true);
  expect(estDue("manuel", "2026-12-31")).toBe(false);
});

const fiches = [{id: "a", statut_chantier: "Termine"}, {id: "b", statut_chantier: "Termine"}, {id: "c", statut_chantier: "A_remonter"}, {id: "d", statut_chantier: "Termine"}];
const photos = [{fiche_id: "a", storage_path: "p/a.jpg"}, {fiche_id: "c", storage_path: "p/c.jpg"}, {fiche_id: "d", storage_path: marquer("p/d.jpg", 10)}];

test("mise en service : les fiches déjà terminées se lancent à la main", () => {
  const r = planDates({fiches, photos, valeurs: [{fiche_id: "d", champ_id: "__export_nas", valeur: "fait"}], premiereFois: true, aujourdHui: "2026-12-24"});
  expect(r.noter.map((x) => [x.fiche_id, x.valeur])).toEqual([["a", "manuel"], ["b", "manuel"]]);
  expect(r.attente).toEqual({a: {depuis: "manuel", photos: 1}, b: {depuis: "manuel", photos: 0}});
});

test("ensuite : la date du jour est notée, et oubliée si la fiche quitte « Terminé »", () => {
  const valeurs = [{fiche_id: "c", champ_id: CHAMP_DATE, valeur: "2026-12-01"}, {fiche_id: "d", champ_id: "__export_nas", valeur: "fait"}];
  const r = planDates({fiches, photos, valeurs, premiereFois: false, aujourdHui: "2026-12-24"});
  expect(r.noter.map((x) => [x.fiche_id, x.valeur])).toEqual([["a", "2026-12-24"], ["b", "2026-12-24"]]);
  expect(r.oublier).toEqual(["c"]);
});

test("ZIP téléchargé à la main : deux photos de même nom sont gardées, les archivées ignorées", async () => {
  let zip;
  window.JSZip = function () { zip = new JSZip(); zip.generateAsync = async () => new Blob(["z"]); return zip; };
  global.fetch = jest.fn(async (u) => ({ok: true, blob: async () => u}));
  URL.createObjectURL = () => "blob:x";
  const clic = jest.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
  await telechargerZip([
    {nom_fichier: "vue_1.jpg", storage_path: "a/vue_1.jpg", url: "1"},
    {nom_fichier: "vue_1.jpg", storage_path: "b/vue_1.jpg", url: "2"},
    {nom_fichier: "vue_2.jpg", storage_path: marquer("a/vue_2.jpg", 9), url: "3"},
  ], null, "essai");
  expect(Object.keys(zip.files).sort()).toEqual(["vue_1.jpg", "vue_1_2.jpg"]);
  expect(clic).toHaveBeenCalledTimes(1);
  clic.mockRestore();
  delete window.JSZip;
});
