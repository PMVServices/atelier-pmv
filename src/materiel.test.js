import {famille, position, referenceIncomplete, technicienDe, assembler, dossiers, parFamille, ecriture, decisionFicheClose, piecesACommander, aRecevoirLigne, effetReception} from "./materiel";

const piece = (id, designation, reference, statut, fiche_id = "f1", de = "DE0001") => ({id, designation, reference, statut, fiche_id, de, client: "Client " + fiche_id});
const fiche = (id, statut_chantier = "A_remonter") => ({id, statut_chantier, type_materiel: "Moteur"});
const accepte = {devis_necessaire: "Oui", bon_commande_recu: "Oui"};

test("familles et positions", () => {
  expect(["Roulement avant moteur", "Joint à lèvres arrière pompe", "Joint de corps", "GM fixe", "Gm fixe", "Rotor", "PE"].map((d) => famille(d)))
    .toEqual(["Roulements", "Joints à lèvres", "Joint de corps", "Garnitures mécaniques", "Garnitures mécaniques", "Électrique", "Autres"]);
  expect(famille("T25", "Garniture")).toBe("Garnitures mécaniques");
  expect(famille("6205 ZZ", "Roulements")).toBe("Roulements");
  expect(position("Roulement avant moteur")).toBe("avant moteur");
  expect(position("Joint à lèvres arrière pompe")).toBe("arrière pompe");
  expect(position("Joint de corps")).toBe("Joint de corps");
});

test("références incomplètes : cotes à zéro, garniture sans diamètre", () => {
  ["25x0x0 SL", "30x25x0 SL", "0x0x0 SL", "?x40x7 SL", ""].forEach((r) => expect(referenceIncomplete("Joints à lèvres", r)).toBe(true));
  ["25x40x7 SL", "100x120x10 DL", "20x30x10 DL, 25x40x7 SL"].forEach((r) => expect(referenceIncomplete("Joints à lèvres", r)).toBe(false));
  ["", "0", "1", "TG15-16 0"].forEach((r) => expect(referenceIncomplete("Garnitures mécaniques", r)).toBe(true));
  expect(referenceIncomplete("Garnitures mécaniques", "BT-AR 25")).toBe(false);
  expect(referenceIncomplete("Électrique", "")).toBe(false);
});

test("technicien de l'étape correspondante", () => {
  const v = {tech_entree: "AA", tech_demontage_m: "BB", tech_demontage_p: "CC, Autre:Dédé"};
  expect(technicienDe("Roulement avant moteur", v)).toBe("BB");
  expect(technicienDe("Roulement avant pompe", v)).toBe("CC, Dédé");
  expect(technicienDe("GM mobile", v)).toBe("CC, Dédé");
  expect(technicienDe("Joint à lèvres avant réducteur", v)).toBe("BB");
  expect(technicienDe("Rotor", {tech_entree: "AA"})).toBe("AA");
  expect(technicienDe("Rotor", null)).toBe("");
});

test("devis en attente, sans réponse et fiches closes ne sont pas montrés", () => {
  const fiches = [fiche("f1"), fiche("f2"), fiche("f3"), fiche("f4", "Termine"), fiche("f5")];
  const infos = {f1: accepte, f2: {devis_necessaire: "Oui"}, f3: {devis_necessaire: "Non"}, f4: {devis_necessaire: "Oui"}};
  const pieces = [
    piece(1, "Roulement avant moteur", "6308", "A_recommander", "f1"), piece(2, "Rotor", "", "A_recommander", "f2"), piece(3, "Rotor", "", "A_recommander", "f3"),
    piece(4, "Rotor", "", "A_recommander", "f4"), piece(5, "Roulement avant moteur", "6204", "Pris_stock", "f4"), piece(6, "Rotor", "", "A_recommander", "f5"),
    piece(7, "Rotor", "", "Commande", "f2"), piece(8, "Rotor", "", "Ignore", "f1"),
  ];
  const l = assembler(pieces, [], fiches, infos);
  expect(l.map((x) => [x.id, x.masque])).toEqual([[1, null], [2, "devis"], [3, null], [4, "close"], [5, null], [6, "sansreponse"], [7, null]]);
  expect(piecesACommander(pieces, fiches, infos).map((p) => p.id)).toEqual([1, 3]);
  // tant que les cases des fiches ne sont pas lues, rien n'est caché pour le devis
  expect(assembler(pieces, [], fiches, null).find((x) => x.id === 2).masque).toBeNull();
});

test("demandes de matériel : sorte et décision", () => {
  const d = (id, type, statut) => ({id, type, statut, designation: "6205", categorie: "Roulements", quantite: 2, demandeur: "AA", chantier: "DV1", demande_id: "ch-x"});
  const l = assembler([], [d(1, "commander", "a_commander"), d(2, "renouveler", "a_commander"), d(3, "commander", "non_commande"), d(4, "renouveler", "non_renouvele")], [], {});
  expect(l.map((x) => [x.sorte, x.decision, x.masque])).toEqual([["commander", null, null], ["stock", null, null], ["commander", "pasCommande", null], ["nonrenouv", "nonRenouveleBureau", null]]);
});

test("dossiers par DE, les plus urgents d'abord, « Sans DE » à la fin", () => {
  const l = assembler([piece(1, "Rotor", "", "A_recommander", "f1", "DE0002"), piece(2, "Rotor", "", "A_recommander", "f2", "DE0009"), piece(3, "Rotor", "", "A_recommander", "f3", "")],
    [{id: 4, type: "commander", statut: "a_commander", designation: "Colle", chantier: "de 0002", demandeur: "BB"}], [], null);
  const d = dossiers(l, (x) => (x.ficheId === "f1" ? {jours: 2} : null));
  expect(d.map((x) => [x.cle, x.lignes.length])).toEqual([["DE0002", 2], ["DE0009", 1], ["", 1]]);
  expect(d[0].urgence).toEqual({jours: 2});
  expect(d[0].techniciens).toEqual(["BB"]);
  expect(parFamille(d[0].lignes).map((x) => x[0])).toEqual(["Électrique", "Autres"]);
});

test("cocher Traité puis annuler", () => {
  const p = (statut) => ({origine: "piece", statut});
  expect(ecriture(p("A_recommander"), "commande").statut).toBe("Commande");
  expect(ecriture(p("A_recommander"), "pasCommande").statut).toBe("Non_commande");
  expect(ecriture(p("Pris_stock"), "renouvele").statut).toBe("Stock_traite");
  expect(ecriture(p("Non_renouvele"), "nonRenouvele").statut).toBe("Non_renouvele_vu");
  [["Stock_traite", "Pris_stock"], ["Stock_non_renouvele", "Pris_stock"], ["Non_renouvele_vu", "Non_renouvele"], ["Commande", "A_recommander"], ["Recu", "A_recommander"], ["Non_commande", "A_recommander"]]
    .forEach(([avant, apres]) => expect(ecriture(p(avant), "annuler").statut).toBe(apres));
  const d = {origine: "demande", statut: "a_commander"};
  expect(ecriture(d, "commande", "M")).toEqual({statut: "commande", date_commande: "M"});
  expect(ecriture(d, "pasCommande")).toEqual({statut: "non_commande"});
  expect(ecriture(d, "annuler")).toEqual({statut: "a_commander", date_commande: null});
  expect(["commander", "stock", "nonrenouv"].map((sorte) => decisionFicheClose({sorte, statutFiche: "Termine"}))).toEqual(["pasCommande", "renouvele", "nonRenouvele"]);
  expect(decisionFicheClose({sorte: "stock", statutFiche: "Abandonne"})).toBe("nonRenouveleBureau");
});

test("« À recevoir » : les pièces des travaux seulement, et ce que la réception fera de la fiche", () => {
  const fiches = [fiche("f1", "En_commande"), fiche("f2", "Termine")];
  const d = (id, type) => ({id, type, statut: "commande", designation: "6205", categorie: "Roulements", quantite: 1});
  const l = assembler([
    piece(1, "Roulement avant moteur", "6308", "Commande"), piece(2, "Rotor", "", "Deja_commande"), piece(3, "Rotor", "", "Recu"),
    piece(4, "Rotor", "", "Stock_traite"), piece(5, "Rotor", "", "Commande", "f2"), piece(6, "Joint de corps", "papier", "A_recommander"),
  ], [d(7, "commander"), d(8, "renouveler")], fiches, {});
  expect(l.filter(aRecevoirLigne).map((x) => x.id)).toEqual([1, 2, 7]);
  expect(effetReception("f1", l, "En_commande", {})).toEqual({cause: "reste", reste: 1});
  const sansReste = l.filter((x) => x.id !== 6);
  expect(effetReception("f1", sansReste, "En_commande", {})).toEqual({cause: null});
  expect(effetReception("f1", sansReste, "En_commande", {piece_perron: "Oui"})).toEqual({cause: "perron"});
  expect(effetReception("f1", sansReste, "A_demonter", {})).toEqual({cause: "colonne"});
});
