import {comparerPieces, choixProposes, apresCommande, apresReception, peutPasserEnCommande, statutDeEtat, etatDeStatut} from "./suiviPieces";

const det = (designation, reference = "") => ({designation, reference});
const ligne = (id, designation, reference, statut, source = "auto") => ({id, designation, reference, statut, source});

test("pièces nouvelles, référence changée, pièce qui n'est plus signalée", () => {
  const r = comparerPieces(
    [det("Roulement avant moteur", "6309"), det("GM fixe", "BT 25"), det("Ventilateur")],
    [ligne("1", "Roulement avant moteur", "6308", "A_recommander"), ligne("2", "Roulement arrière moteur", "6208", "A_recommander"), ligne("3", "GM fixe", "BT 25", "Commande"), ligne("4", "Courroie", "", "A_recommander", "manuel")]
  );
  expect(r.nouvelles.map((p) => p.designation)).toEqual(["Ventilateur"]);
  expect(r.modifiees.map((p) => [p.id, p.reference])).toEqual([["1", "6309"]]);
  expect(r.obsoletes.map((p) => p.id)).toEqual(["2"]);
});

test("une pièce commandée ou reçue n'est jamais modifiée ni retirée ; une pièce ignorée ne revient pas", () => {
  const r = comparerPieces([det("GM fixe", "BT 30"), det("Rotor")], [ligne("1", "GM fixe", "BT 25", "Commande"), ligne("2", "Rotor", "", "Ignore"), ligne("3", "Joint", "", "Recu")]);
  expect(r.nouvelles).toEqual([]);
  expect(r.modifiees).toEqual([]);
  expect(r.obsoletes).toEqual([]);
});

test("deux pièces de même désignation restent distinctes", () => {
  const r = comparerPieces([det("Roulement (autre) réducteur", "6204"), det("Roulement (autre) réducteur", "6205")], [ligne("1", "Roulement (autre) réducteur", "6204", "Pris_stock")]);
  expect(r.nouvelles.map((p) => p.reference)).toEqual(["6205"]);
});

test("pris du stock proposé seulement s'il en reste", () => {
  const articles = [{id: "a", reference: "6308", quantite: 1}];
  const c = choixProposes([{cle: "av", reference: "6308"}, {cle: "ar", reference: "6308"}, {cle: "gm", reference: "BT 25"}], articles);
  expect(c).toEqual({av: "stock", ar: "commander", gm: "commander"});
});

test("états et statuts", () => {
  ["stock", "commander", "deja", "ignorer"].forEach((e) => expect(etatDeStatut(statutDeEtat(e))).toBe(e));
  expect(etatDeStatut(null)).toBe("commander");
});

test("commande : la fiche passe En commande, sauf devis en attente ou travaux déjà finis", () => {
  const r = apresCommande({statut: "A_remonter", valeurs: {}, aujourdhui: "2026-12-24"});
  expect(r).toEqual({statut: "En_commande", valeurs: {materiel_en_commande: "Oui", materiel_commande_date: "2026-12-24"}});
  expect(apresCommande({statut: "Devis", valeurs: {devis_necessaire: "Oui"}, aujourdhui: "x"}).statut).toBeNull();
  expect(apresCommande({statut: "s_devisenvoye", valeurs: {devis_necessaire: "Oui", bon_commande_recu: "Oui"}, aujourdhui: "x"}).statut).toBe("En_commande");
  ["A_demonter", "En_commande", "Peinture", "Termine"].forEach((s) => expect(peutPasserEnCommande(s, {})).toBe(false));
});

test("réception : À remonter seulement quand tout est arrivé", () => {
  const recu = {statut: "Recu"}, attendu = {statut: "Commande"}, pris = {statut: "Pris_stock"};
  expect(apresReception({statut: "En_commande", valeurs: {}, pieces: [recu, attendu]}).statut).toBeNull();
  expect(apresReception({statut: "En_commande", valeurs: {}, pieces: [recu, {statut: "A_recommander"}]}).statut).toBeNull();
  expect(apresReception({statut: "En_commande", valeurs: {}, pieces: [recu, pris, {statut: "Ignore"}]})).toEqual({statut: "A_remonter", valeurs: {materiel_recu: "Oui"}});
  expect(apresReception({statut: "En_commande", valeurs: {piece_perron: "Oui"}, pieces: [recu]}).statut).toBeNull();
  expect(apresReception({statut: "Peinture", valeurs: {}, pieces: [recu]}).statut).toBeNull();
  expect(apresReception({statut: "En_commande", valeurs: {}, pieces: [pris]}).statut).toBeNull();
});
