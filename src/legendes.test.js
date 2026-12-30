// Commentaire de chaque photo (legendes.js) : rangement et légendes dans les rapports, sur des données inventées.
import { PREFIXE_LEGENDE, cheminPhoto, cleLegende, legendesDe, sansLegendes } from "./legendes";
import { construireRapport } from "./rapportModele";
import { construireRapportCheminee } from "./rapportCheminee";

const URL_ = "https://exemple.invalid/storage/v1/object/public/photos/";
const photo = (chemin, categorie_nom) => ({ storage_path: chemin, categorie_nom, url: URL_ + chemin });

test("une photo garde son commentaire : archivée sur le NAS ou retrouvée par son adresse", () => {
  expect(cheminPhoto(photo("Essai/DE1/M/divers_1.jpg"))).toBe("Essai/DE1/M/divers_1.jpg");
  expect(cheminPhoto({ storage_path: "archive:1234:Essai/DE1/M/divers_1.jpg" })).toBe("Essai/DE1/M/divers_1.jpg");
  expect(cheminPhoto(URL_ + "Essai/DE1/M/divers_1.jpg")).toBe("Essai/DE1/M/divers_1.jpg");
  const v = { puissance: "7.5", [cleLegende("Essai/a.jpg")]: " Portée marquée ", [PREFIXE_LEGENDE + "Essai/b.jpg"]: "" };
  expect(legendesDe(v)).toEqual({ "Essai/a.jpg": "Portée marquée" });
  expect(sansLegendes(v)).toEqual({ puissance: "7.5" });
  expect(cleLegende("x.jpg").startsWith("__")).toBe(true); // jamais effacé par l'enregistrement de la fiche
});

test("rapport : le commentaire est écrit sous la photo, après la légende déjà là", () => {
  const vue = photo("Essai/vue.jpg", "Vue d'ensemble"), stator = photo("Essai/stator.jpg", "Stator avant");
  const v = { client: "Client Essai", [cleLegende(vue)]: "Capot fendu\nà gauche", [cleLegende(stator)]: "Traces de chauffe" };
  const photos = { vue_ensemble: vue.url, stator_av: stator.url, _meta: { type: "Moteur", fiche: [vue, stator], champs: {}, config: null } };
  const t = JSON.stringify(construireRapport(v, {}, photos).chapitres);
  expect(t).toContain("Capot fendu · à gauche");
  expect(t).toMatch(/"legende":"[^"]+ — Traces de chauffe"/);
});

test("un commentaire saisi sur la page du rapport l'emporte sur la valeur lue ; vidé, rien n'est écrit", () => {
  const vue = photo("Essai/vue.jpg", "Vue d'ensemble");
  const m = (legendes) => JSON.stringify(construireRapport({ [cleLegende(vue)]: "Ancien" }, {}, { vue_ensemble: vue.url, _meta: { type: "Moteur", fiche: [vue], champs: {}, config: null, legendes } }).chapitres);
  expect(m({ "Essai/vue.jpg": "Nouveau" })).toContain("Nouveau");
  expect(m({ "Essai/vue.jpg": "" })).not.toContain("Ancien");
});

test("rapport de cheminée : commentaire sous la photo", () => {
  const p = photo("Essai/palette.jpg", "Palettisation");
  const M = construireRapportCheminee({ [cleLegende(p)]: "Palette humide" }, {}, { palette: p.url });
  expect(M.blocs.find((b) => b.url === p.url).legende).toBe("Palette humide");
});

test("page de garde : le commentaire suit la photo de couverture", () => {
  const vue = photo("Essai/pompe.jpg", "Vue d'ensemble");
  const M = construireRapport({ famille_pompe: "Monobloc", [cleLegende(vue)]: "Fuite au presse-étoupe" }, {}, { pompe_vue: vue.url, _meta: { type: "Pompe", fiche: [vue], champs: {}, config: null } });
  expect(M.couverture.photo).toBe(vue.url);
  expect(M.couverture.legende).toBe("Fuite au presse-étoupe");
});
