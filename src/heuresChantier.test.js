import {numeroSaisi, autresNumeros, parJour, horaire, aPasserEnGris} from "./heuresChantier";
import {compterTemps, texteHeures} from "./aideDevisCalcul";

// Événements fictifs : deux techniciens, une préparation puis une journée de chantier saisie dans l'agenda de chacun
const ev = (id, agendaId, agenda, debut, fin, titre = "DE1234 essai") => ({id, agendaId, agenda, titre, description: "", debut, fin, journee: false});
const JOURNEE = (agendaId, agenda) => [
  ev("m-" + agendaId, agendaId, agenda, "2026-03-03T08:00:00+01:00", "2026-03-03T12:30:00+01:00"),
  ev("a-" + agendaId, agendaId, agenda, "2026-03-03T13:30:00+01:00", "2026-03-03T17:00:00+01:00"),
];
const EVENEMENTS = [
  ...JOURNEE("b", "Tech B"),
  ev("p2", "b", "Tech B", "2026-03-02T09:00:00+01:00", "2026-03-02T09:30:00+01:00", "DE1234 préparation (essai)"),
  ...JOURNEE("a", "Tech A"),
  ev("p1", "a", "Tech A", "2026-03-02T08:00:00+01:00", "2026-03-02T08:30:00+01:00", "DE1234 preparation (essai)"),
];

describe("heures d'un chantier", () => {
  test("17 h, 8 h 30 par technicien", () => {
    const r = compterTemps(EVENEMENTS, {de: "DE1234", maintenant: new Date("2026-12-30T12:00:00+01:00")});
    expect(texteHeures(r.total)).toBe("17 h");
    expect(r.agendas.map((a) => [a.nom, texteHeures(a.heures)])).toEqual([["Tech A", "8 h 30"], ["Tech B", "8 h 30"]]);
  });
  test("événements jour par jour, dans l'ordre", () => {
    const r = compterTemps(EVENEMENTS, {de: "DE1234", maintenant: new Date("2026-12-30T12:00:00+01:00")});
    const jours = parJour(r.lignes);
    expect(jours.map((j) => [j.jour, j.lignes.length])).toEqual([["2026-03-02", 2], ["2026-03-03", 4]]);
    expect(jours[0].lignes.map((l) => [horaire(l), l.agenda])).toEqual([["08:00 – 08:30", "Tech A"], ["09:00 – 09:30", "Tech B"]]);
  });
  test("journée entière et plusieurs jours", () => {
    expect(horaire({journee: true, debut: "2026-03-03", fin: "2026-03-04"})).toBe("Journée entière");
    expect(horaire({debut: "2026-03-03T08:00:00+01:00", fin: "2026-03-05T17:00:00+01:00"})).toBe("08:00 – 05/03 17:00");
  });
});

describe("numéro", () => {
  test("saisi avec ou sans préfixe", () => {
    expect(numeroSaisi("1234")).toBe("DE1234");
    expect(numeroSaisi(" de 1234 ")).toBe("DE1234");
    expect(numeroSaisi("dv-0040")).toBe("DV0040");
    expect(numeroSaisi("")).toBe("");
  });
  test("autres numéros du même événement", () => {
    const autres = (titre, description = "") => autresNumeros({titre, description}, "DE1234");
    expect(autres("DE1234 DE1235 contrôle")).toEqual(["DE1235"]);
    expect(autres("DE1234/1235 + 1236")).toEqual(["DE1235", "DE1236"]);
    expect(autres("contrôle", "DE1234 et de7900")).toEqual(["DE7900"]);
    expect(autres("DE1234 essai 2, moteur de 1500 tr/min")).toEqual([]);
  });
});

describe("temps partagé entre plusieurs numéros", () => {
  const MAINTENANT = new Date("2026-12-30T12:00:00+01:00");
  const un = (titre, debut = "2026-03-02T08:00:00+01:00", fin = "2026-03-02T09:30:00+01:00", plus = {}) => ({...ev("x", "a", "Tech A", debut, fin, titre), ...plus});

  test("1 h 30 pour quatre numéros : le quart à chacun", () => {
    const r = compterTemps([un("DE1234/1235/1236/1237 essai")], {de: "DE1234", maintenant: MAINTENANT});
    expect(r.total).toBeCloseTo(0.375);
    expect(r.lignes[0].duree).toBeCloseTo(1.5);
    expect(r.lignes[0].autresDE).toEqual(["DE1235", "DE1236", "DE1237"]);
  });
  test("2 h pour trois numéros, et le même numéro écrit deux fois compte une fois", () => {
    const r = compterTemps([un("DE1234 DE1235 et 1236", undefined, "2026-03-02T10:00:00+01:00", {description: "DE1235"})], {de: "DE1234", maintenant: MAINTENANT});
    expect(texteHeures(r.total)).toBe("0 h 40");
  });
  test("au-delà de 12 h, toujours pas compté même partagé", () => {
    const r = compterTemps([un("DE1234 DE1235", undefined, "2026-03-03T08:00:00+01:00")], {de: "DE1234", maintenant: MAINTENANT});
    expect(r.lignes[0].etat).toBe("long");
    expect(r.total).toBe(0);
  });
  test("une puissance, une tension ou une référence ne divise pas", () => {
    const autres = (titre) => autresNumeros({titre}, "DE1234");
    expect(autres("DE1234 MOTEUR DE 1500 TR/MIN")).toEqual([]);
    expect(autres("DE1234 BOBINAGE DE 400 V DE 315KW")).toEqual([]);
    expect(autres("DE1234, 400V + 1500 tr")).toEqual([]);
    expect(autres("DE1234, 69100 essai")).toEqual([]);
    expect(autres("DE1234 et DE 1235 à voir")).toEqual(["DE1235"]);
    expect(autres("DE1235 A VERIFIER, DE1234")).toEqual(["DE1235"]);
  });
});

describe("bouton gris anthracite", () => {
  const MAINTENANT = new Date("2026-03-05T12:00:00+01:00");
  const l = (id, fin, plus = {}) => ({id, fin, couleur: "", hors: false, ...plus});
  test("les événements passés des agendas cochés, pas ceux déjà gris ni à venir", () => {
    const lignes = [
      l("passe", "2026-03-02T09:00:00+01:00"),
      l("journee", "2026-03-04"),
      l("gris", "2026-03-02T09:00:00+01:00", {couleur: "8"}),
      l("decoche", "2026-03-02T09:00:00+01:00", {hors: true}),
      l("avenir", "2026-03-06T09:00:00+01:00"),
    ];
    expect(aPasserEnGris(lignes, MAINTENANT).map((x) => x.id)).toEqual(["passe", "journee"]);
  });
});
