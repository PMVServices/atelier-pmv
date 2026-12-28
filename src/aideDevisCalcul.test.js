import {termesDE, motifDE, compterTemps, texteHeures, preparerAide, htmlAideDevis, valeurLisible} from "./aideDevisCalcul";

const ev = (id, agendaId, debut, fin, titre = "Atelier DE7544 POMPE démontage", plus = {}) => ({id, agendaId, agenda: agendaId.toUpperCase(), titre, description: "", debut, fin, journee: false, ...plus});
const MAINTENANT = new Date("2026-12-28T12:00:00+01:00");

describe("N° de DE", () => {
  test("écritures cherchées", () => {
    expect(termesDE("DE7544")).toEqual(["DE7544", "7544"]);
    expect(termesDE("dv 0040")).toEqual(["DV0040", "0040"]);
    expect(termesDE("")).toEqual([]);
    expect(termesDE("—")).toEqual([]);
  });
  test("reconnu dans un titre, pas confondu avec un autre numéro", () => {
    const m = motifDE("DE7544");
    ["Atelier DE7544 POMPE", "de 7544 démontage", "DE-7544", "(DE7544)"].forEach((t) => expect(m.test(t)).toBe(true));
    ["DE75440", "7544", "CODE7544", "DE754"].forEach((t) => expect(m.test(t)).toBe(false));
  });
});

describe("temps passé", () => {
  const evenements = [
    ev("1", "paul", "2026-12-21T08:00:00+01:00", "2026-12-21T10:00:00+01:00"),
    ev("2", "marc", "2026-12-21T08:00:00+01:00", "2026-12-21T10:00:00+01:00"),
    ev("2", "marc", "2026-12-21T08:00:00+01:00", "2026-12-21T10:00:00+01:00"), // trouvé par les deux recherches
    ev("3", "paul", "2026-12-22T13:30:00+01:00", "2026-12-22T15:00:00+01:00", "DE7544 remontage"),
    ev("4", "paul", "2026-12-30T08:00:00+01:00", "2026-12-30T12:00:00+01:00"),
    ev("5", "marc", "2026-12-23", "2026-12-24", "DE7544", {journee: true}),
    ev("6", "marc", "2026-12-14T08:00:00+01:00", "2026-12-16T17:00:00+01:00"),
    ev("7", "paul", "2026-12-18T08:00:00+01:00", "2026-12-18T09:00:00+01:00", "Atelier DE75440"),
    ev("8", "zoe", "2026-12-18T08:00:00+01:00", "2026-12-18T09:00:00+01:00", "Livraison", {description: "pour DE7544"}),
  ];
  test("deux personnes pendant 2 h font 4 h ; à venir, journée entière et plusieurs jours ne comptent pas", () => {
    const r = compterTemps(evenements, {de: "DE7544", maintenant: MAINTENANT});
    expect(r.total).toBe(6.5);
    expect(r.prevues).toBe(4);
    expect(r.agendas.map((a) => [a.nom, a.heures, a.prevues])).toEqual([["MARC", 2, 0], ["PAUL", 3.5, 4], ["ZOE", 1, 0]]);
    expect(r.lignes.length).toBe(7);
    expect(r.agendas.map((a) => a.nonComptes)).toEqual([2, 0, 0]);
    expect(r.lignes.filter((l) => l.etat !== "compte").map((l) => l.etat)).toEqual(["long", "journee", "prevu"]);
  });
  test("un agenda décoché n'est pas compté", () => {
    const r = compterTemps(evenements, {de: "DE7544", maintenant: MAINTENANT, hors: ["zoe"]});
    expect(r.total).toBe(5.5);
    expect(r.agendas.find((a) => a.id === "zoe").hors).toBe(true);
  });
  test("sans numéro, rien", () => {
    expect(compterTemps(evenements, {de: "", maintenant: MAINTENANT}).lignes).toEqual([]);
  });
  test("écriture des heures", () => {
    expect(texteHeures(0)).toBe("0 h");
    expect(texteHeures(6.5)).toBe("6 h 30");
    expect(texteHeures(1.0833)).toBe("1 h 05");
  });
});

describe("contenu de la fiche", () => {
  const champs = {
    "Entrée": [
      {id: "date_entree", label: "Date d'entrée", type: "date"},
      {id: "client", label: "Client", type: "client"},
      {id: "materiel_lieu", label: "Matériel / Identification lieux", type: "text"},
      {id: "marque_moteur", label: "Marque moteur", type: "select", options: ["WEG", "Autre"]},
      {id: "puissance", label: "Puissance", type: "text", unite: "kW"},
      {id: "demande_client", label: "Demande client", type: "text", dictee: true},
    ],
    "Matériel au démontage": [
      {id: "accoup_present", label: "Présence d'un accouplement", type: "oui_non"},
      {id: "accoup_type", label: "Accouplement — type", type: "text"},
      {id: "moteur_neuf", label: "Moteur neuf", type: "choix"},
      {id: "etat_roulement_av", label: "État roulement avant", type: "select", options: ["RAS", "Usé", "HS"]},
      {id: "etat_arbre_av", label: "État visuel arbre avant", type: "select", options: ["OK", "Marqué"]},
      {id: "etat_roulement_ar", label: "État roulement arrière", type: "select", options: ["RAS", "Usé", "HS"]},
      {id: "mesure_arbre_av", label: "Mesure arbre avant", type: "number", unite: "mm"},
      {id: "cache", label: "Caché", type: "text", dictee: true, condition: {champ: "moteur_neuf", valeur: "Oui"}},
      {id: "travaux_conseille", label: "Travaux conseillés", type: "text", dictee: true},
    ],
    "Essais": [{id: "essai_vide_apres", label: "Essai à vide possible", type: "select", options: ["Oui", "Non"]}],
  };
  const valeurs = {
    date_entree: "2026-12-14", client: "Client <b>test</b>", materiel_lieu: "Station 2", marque_moteur: "Autre:Marque rare", puissance: "5,5",
    demande_client: "Fait du bruit", accoup_present: "Oui", accoup_type: "à doigts", moteur_neuf: "Non", etat_roulement_av: "HS", etat_arbre_av: "Marqué",
    etat_roulement_ar: "RAS", mesure_arbre_av: "24,95", cache: "ne doit pas sortir", travaux_conseille: "Changer les roulements",
    nr_essais: "Oui", nrj_essais: "Pas d'alimentation", __etapes_ok: JSON.stringify(["Entrée"]),
  };
  const aide = preparerAide({
    valeurs, champs, etapes: ["Entrée", "Matériel au démontage", "Essais"], type: "Moteur",
    enregistrees: [{designation: "Roulement avant moteur", reference: "6205", statut: "Pris_stock"}, {designation: "Rotor", statut: "Ignore"}],
    detectees: [{designation: "Roulement avant moteur", reference: "6205"}, {designation: "Ventilateur", reference: "D120"}],
    demandes: [{designation: "Clavette", quantite: 2, statut: "a_commander"}], commentaires: "Urgent",
  });

  test("matériel, demande, pièces et éléments abîmés", () => {
    expect(aide.materiel.map((l) => l.label + "=" + l.valeur)).toEqual(["Type de matériel=Moteur", "Identification / lieu=Station 2", "Marque moteur=Marque rare", "Puissance=5,5 kW"]);
    expect(aide.demande[0].valeur).toBe("Fait du bruit");
    expect(aide.pieces.map((p) => [p.designation, p.etat, p.quantite])).toEqual([["Roulement avant moteur", "prise du stock", 1], ["Ventilateur", "repérée sur la fiche", 1], ["Clavette", "à commander (demande)", 2]]);
    expect(aide.abimes).toEqual([{label: "État roulement avant", valeur: "HS"}, {label: "État visuel arbre avant", valeur: "Marqué"}]);
  });
  test("résumé et remarques", () => {
    const r = Object.fromEntries(aide.resume.map((l) => [l.label, l.valeur]));
    expect(r["Présent"]).toBe("Accouplement (à doigts)");
    expect(r["Hors norme"]).toMatch(/Mesure arbre avant : 24,95 mm — Hors tolérance/);
    expect(r["Pas pu être fait"]).toBe("Essais : non réalisable (Pas d'alimentation)");
    expect(r["Étapes validées"]).toBe("Entrée");
    expect(aide.remarques.map((l) => l.valeur)).toEqual(["Changer les roulements", "Urgent"]);
  });
  test("la page ne laisse pas passer de balise venue d'une case ou d'un événement", () => {
    const temps = compterTemps([ev("1", "paul", "2026-12-21T08:00:00+01:00", "2026-12-21T10:00:00+01:00", "DE7544 <img src=x>")], {de: "DE7544", maintenant: MAINTENANT});
    const h = htmlAideDevis({de: "DE7544", client: valeurs.client, aide, temps, maintenant: MAINTENANT});
    expect(h).toContain("Client &lt;b&gt;test&lt;/b&gt;");
    expect(h).toContain("DE7544 &lt;img src=x&gt;");
    expect(h).not.toContain("<img");
    expect(h).toContain("Temps total passé</td><td>2 h");
  });
  test("lecture d'une case", () => {
    expect(valeurLisible({id: "j", type: "joints"}, {j: JSON.stringify([{int: "20", ext: "35", ep: "7", type: "Double"}])})).toBe("20x35x7 DL");
    expect(valeurLisible({id: "r", type: "ohm"}, {r: "1,2_GΩ"})).toBe("1,2 GΩ");
  });
});
