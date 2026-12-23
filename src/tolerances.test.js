import {controlePortee, genrePortee} from "./tolerances";
import {champsAvecDemandes} from "./demandesFiche";

const hors = (id, x) => { const r = controlePortee(id, x); return r ? r.hors : null; };

test("flasque : bon sous +0,05 mm, hors tolérance à partir de +0,05 mm", () => {
  ["80.00", "80.02", "80.04", "79.99", "100.04"].forEach((x) => expect([x, hors("mesure_flasque_av", x)]).toEqual([x, false]));
  ["80.05", "80.3", "80.5", "100.28", "72.05"].forEach((x) => expect([x, hors("mesure_flasque_ar", x)]).toEqual([x, true]));
});

test("arbre : bon au-dessus de −0,02 mm, hors tolérance à partir de −0,02 mm", () => {
  ["40.00", "40.01", "39.99", "44.99", "45.06", "45"].forEach((x) => expect([x, hors("mesure_arbre_av", x)]).toEqual([x, false]));
  ["39.98", "39.9", "39.8", "39.4"].forEach((x) => expect([x, hors("mesure_arbre_v", x)]).toEqual([x, true]));
});

test("cases non mesurées et autres champs ignorés", () => {
  ["", "000", "0", undefined, "abc"].forEach((x) => expect(controlePortee("mesure_flasque_av", x)).toBeNull());
  ["diametre_gm_fixe", "turbine_arbre", "puissance"].forEach((id) => expect(genrePortee(id)).toBeNull());
  expect(controlePortee("diam_flasque_av", "62.07").message).toBe("Hors tolérance : +0,07 mm sur la cote de 62 mm");
  expect(controlePortee("diam_arbre_av", "29.975").message).toBe("Hors tolérance : −0,025 mm sur la cote de 30 mm");
});

test("usinage sous les mesures, observations à la fin de chaque étape", () => {
  const siAncien = (v) => v.neuf !== "Oui";
  const map = champsAvecDemandes({"Matériel au démontage moteur": [
    {id: "mesure_flasque_av", type: "number", condition: siAncien},
    {id: "mesure_arbre_av", type: "number", condition: siAncien},
    {id: "travaux_conseille", type: "text"},
  ]}, "essai");
  const etape = map["Matériel au démontage moteur"];
  const ids = etape.map((c) => c.id);
  expect(ids.indexOf("usinage_av")).toBe(ids.indexOf("mesure_arbre_av") + 1);
  expect(ids[ids.indexOf("usinage_av") + 1]).toBe("usinage_av_texte");
  expect(ids[ids.length - 1]).toBe("observations_etape_materiel_au_demontage_moteur");
  const usinage = etape.find((c) => c.id === "usinage_av");
  expect(usinage.condition({mesure_flasque_av: "80.02", mesure_arbre_av: "40.00"})).toBe(false);
  expect(usinage.condition({mesure_flasque_av: "80.06", mesure_arbre_av: "40.00"})).toBe(true);
  expect(usinage.condition({mesure_flasque_av: "80.00", mesure_arbre_av: "39.97"})).toBe(true);
  expect(usinage.condition({neuf: "Oui", mesure_flasque_av: "80.06"})).toBe(false);
});
