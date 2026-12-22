// Contrôles du calcul de tension : transmissions réelles de l'atelier (chiffres seuls) et fréquences de leurs rapports de référence.
// Tolérance 1 Hz (arrondis). À relancer à chaque changement du calcul : CI=true npx react-scripts test --watchAll=false
import {calculer, plage, designationCourroies, ranger} from "./tensionCourroie";

// profil, nombre, longueur ou numéro de courroie, poulie moteur, poulie réceptrice, kW, tr/min, [neuve min, neuve max, usagée min, usagée max] en Hz
const CAS = [
  ["A", 2, 72, 75, 250, 0.55, 1500, [17, 18, 16, 17]],
  ["A", 2, 48, 100, 140, 15, 1500, [112, 116, 104, 108]],
  ["A", 1, 41, 108, 160, 1.1, 1500, [58, 60, 54, 56]],
  ["A", 1, 50, 99.5, 204.5, 1.1, 1500, [48, 50, 44, 46]],
  ["A", 1, 52, 90, 150, 0.75, 1500, [34, 36, 32, 33]],
  ["B", 1, 69, 90, 250, 1.5, 1500, [30, 31, 27, 28]],
  ["B", 2, 124, 200, 500, 11, 1500, [24, 25, 22, 23]],
  ["B", 1, 71, 150, 280, 2.2, 1500, [31, 32, 29, 30]],
  ["C", 3, 128, 190, 315, 37, 1500, [22, 23, 21, 22]],
  ["C", 6, 211, 280, 1000, 55, 1500, [14, 15, 13, 14]],
  ["SPA", 1, 1357, 100, 250, 0.75, 1500, [39, 40, 36, 38]],
  ["SPA", 5, 2782, 315, 180, 200, 1500, [60, 62, 56, 58]],
  ["SPA", 3, 2682, 140, 315, 11, 1500, [28, 29, 26, 27]],
  ["SPA", 2, 1320, 112, 212, 4, 1000, [69, 71, 64, 66]],
  ["SPB", 1, 1750, 125, 255, 1.5, 1500, [27, 28, 25, 26]],
  ["SPB", 5, 5300, 370, 500, 110, 1500, [18, 18, 17, 17]],
  ["SPB", 3, 2120, 280, 200, 22, 1500, [35, 37, 33, 34]],
  ["SPB", 3, 1450, 200, 170, 15, 1500, [51, 53, 47, 49]],
  ["SPB", 4, 2430, 200, 560, 22, 1500, [44, 45, 40, 42]],
  ["SPC", 3, 2000, 160, 290, 22, 1500, [34, 35, 32, 33]],
  ["SPC", 10, 8000, 630, 1250, 400, 750, [15, 15, 14, 14]],
  ["SPC", 6, 4000, 230, 800, 75, 1500, [23, 23, 21, 22]],
  ["SPC", 3, 2500, 250, 500, 45, 1500, [42, 43, 39, 40]],
  ["SPC", 3, 4250, 475, 300, 110, 1000, [23, 24, 22, 23]],
  ["SPZ", 1, 1347, 118, 160, 0.75, 725, [53, 54, 49, 51]],
  ["SPZ", 3, 2240, 224, 224, 15, 1500, [42, 43, 39, 40]],
  ["SPZ", 3, 1202, 106, 112, 4, 1500, [55, 57, 51, 53]],
  ["SPZ", 1, 1700, 125, 200, 3, 1500, [55, 57, 51, 53]],
  ["SPZ", 1, 1120, 106, 106, 3, 3000, [66, 69, 61, 64]],
  ["XPA", 3, 1600, 224, 132, 7.5, 1500, [45, 46, 41, 43]],
  ["XPA", 4, 1007, 106, 106, 55, 3000, [149, 155, 138, 144]],
  ["XPA", 3, 3350, 280, 200, 22, 1500, [26, 27, 24, 25]],
  ["XPA", 4, 1007, 106, 106, 9, 3000, [65, 68, 60, 63]],
  ["XPA", 4, 1030, 132, 132, 7.5, 3000, [64, 67, 60, 62]],
  ["XPB", 4, 2650, 560, 360, 7.5, 1100, [35, 36, 32, 34]],
  ["XPB", 3, 2360, 315, 335, 45, 1500, [54, 56, 50, 52]],
  ["XPB", 3, 3550, 195, 195, 30, 1500, [24, 25, 23, 24]],
  ["XPB", 2, 2280, 125, 400, 7.5, 1500, [41, 42, 38, 39]],
  ["XPC", 5, 4750, 224, 400, 90, 1500, [18, 18, 16, 17]],
  ["XPC", 3, 3550, 375, 450, 250, 1500, [49, 51, 45, 47]],
  ["XPC", 5, 2800, 400, 265, 110, 1500, [36, 37, 34, 35]],
  ["XPZ", 2, 1250, 75, 106, 0.37, 695, [37, 39, 34, 36]],
  ["XPZ", 2, 1800, 140, 125, 11, 3000, [52, 54, 48, 50]],
  ["XPZ", 2, 1600, 95, 118, 5.5, 3000, [48, 50, 44, 46]],
  ["XPZ", 1, 1030, 80, 85, 2.2, 3000, [76, 79, 71, 73]],
];

const saisie = (profil, nb, longueur, d1, d2, kw, rpm) => ({profil, nb: String(nb), longueur: String(longueur), entraxe: "", d1: String(d1), d2: String(d2), ext: false, kw: String(kw), rpm: String(rpm)});

test.each(CAS)("%s × %i, longueur %i, poulies %i / %i, %f kW, %i tr/min", (profil, nb, longueur, d1, d2, kw, rpm, attendu) => {
  const r = calculer(saisie(profil, nb, longueur, d1, d2, kw, rpm));
  const hz = [...r.neuve.hz, ...r.usagee.hz].map(Math.round);
  hz.forEach((h, i) => expect(Math.abs(h - attendu[i])).toBeLessThanOrEqual(1));
});

test("saisie incomplète : on dit ce qui manque, aucun résultat", () => {
  const r = calculer({profil: "SPA", nb: "5"});
  expect(r.neuve).toBeUndefined();
  expect(r.manque.length).toBeGreaterThan(0);
});

test("diamètres extérieurs : mêmes résultats que les diamètres primitifs correspondants", () => {
  const p = calculer(saisie("SPA", 5, 2900, 315, 180, 37, 1500));
  const e = calculer({...saisie("SPA", 5, 2900, 320.5, 185.5, 37, 1500), ext: true});
  expect(e.neuve.hz[0]).toBeCloseTo(p.neuve.hz[0], 5);
});

test("entraxe saisi à la place de la longueur, virgules acceptées", () => {
  const p = calculer(saisie("SPA", 5, 2900, 315, 180, 37, 1500));
  const e = calculer({...saisie("SPA", 5, "", 315, 180, "37,0", 1500), entraxe: String(p.entraxe).replace(".", ",")});
  expect(e.usagee.hz[1]).toBeCloseTo(p.usagee.hz[1], 5);
});

test("courroie trop courte ou profil peu vérifié", () => {
  expect(calculer(saisie("SPA", 1, 500, 315, 180, 5, 1500)).erreur).toMatch(/trop courte/);
  expect(calculer(saisie("B", 2, 69, 140, 280, 5.5, 1500)).avertissements.length).toBeGreaterThan(0);
});

test("dossiers : par client puis identification, sans tenir compte des majuscules ni des accents", () => {
  const d = ranger([
    {id: "1", client: "societe essai", lieu: "Ventilateur 10"},
    {id: "2", client: "", lieu: ""},
    {id: "3", client: "Société Essai ", lieu: "ventilateur 10"},
    {id: "4", client: "Société Essai", lieu: "Ventilateur 2"},
    {id: "5", client: "Atelier B", lieu: ""},
  ], ["Société Essai"]);
  expect(d.map((x) => x.nom)).toEqual(["Atelier B", "Société Essai", ""]);
  expect(d[1].nb).toBe(3);
  expect(d[1].lieux.map((l) => l.nom)).toEqual(["Ventilateur 2", "Ventilateur 10"]);
  expect(d[1].lieux[1].calculs.map((c) => c.id)).toEqual(["1", "3"]);
});

test("affichage", () => {
  expect(plage(26.9, 27.9)).toBe("27 à 28");
  expect(plage(21.6, 22.3)).toBe("22");
  expect(designationCourroies({profil: "SPA", nb: "5", longueur: "2900"})).toBe("5 × SPA 2900");
  expect(designationCourroies({profil: "A", nb: "2", longueur: "51"})).toBe("2 × A51");
});
