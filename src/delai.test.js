import {attendDevis} from "./delai";

const statuts = [{id: "Devis", label: "Devis à taper"}, {id: "s_x", label: "Devis envoyé"}, {id: "A_remonter", label: "À remonter"}];

test("le suivi devis complet fait avancer une fiche depuis « Devis à taper » comme depuis « Devis envoyé »", () => {
  expect(attendDevis("Devis", statuts)).toBe(true);
  expect(attendDevis("s_x", statuts)).toBe(true);
  expect(attendDevis("A_remonter", statuts)).toBe(false);
  expect(attendDevis("Termine", statuts)).toBe(false);
  expect(attendDevis(undefined, [])).toBe(false);
});
