// Observations, remarques et demande du client dans les rapports (rapportNotes.js), sur des données inventées.
import { notesFiche, lignesNotes, demandeClient } from "./rapportNotes";
import { construireRapport } from "./rapportModele";
import { construireRapportCheminee } from "./rapportCheminee";
import { cleNr, cleNrJust } from "./etapeNr";
import { cleSousPartie, cleSousPartieJust } from "./sousParties";

const texte = (id, label) => ({ id, label, type: "text", dictee: true });
const ETAPES = [
  { nom: "Entrée", champs: [{ id: "puissance", label: "Puissance", type: "text" }, texte("demande_client", "Demande du client"), texte("observations_entree", "Observations")] },
  { nom: "Infos électriques", champs: [texte("conclusion", "Conclusion")] },
  { nom: "Information rotation avant démontage", champs: [texte("essai_vide_avant_pourquoi", "Pourquoi"), { id: "titre_vib", label: "Vibrations", type: "titre" }, { id: "vib_av", label: "Vibration", type: "number" }] },
  { nom: "Information matériel au démontage", champs: [{ id: "etat_bobinage", label: "Bobinage", type: "text" }, texte("travaux_conseille", "Travaux conseillés"), { ...texte("usinage_av_texte", "Usinage avant — précisions"), condition: { champ: "usinage_av", valeur: "Oui" } }] },
  { nom: "Information des essais après remontage", champs: [texte("travaux_effectue", "Travaux effectué")] },
  { nom: "Suivi devis et commande", champs: [texte("observations_devis", "Observations")] },
  { nom: "Contrôle qualité", champs: [texte("obs_manquant", "Que manque-t-il ?"), texte("observations_etape_controle_qualite", "Observations")] },
];
const meta = { type: "Moteur", fiche: [], champs: {}, config: null, etapesDe: () => ETAPES };
const sousVib = cleSousPartie("Information rotation avant démontage", "Vibrations");
const v = {
  client: "Client Essai", demande_client: "Demande inventée", observations_entree: "Capot fendu\nVis manquante", conclusion: "Isolement bas",
  essai_vide_avant_pourquoi: "Roue bloquée", [sousVib]: "Oui", [cleSousPartieJust(sousVib)]: "moteur grippé",
  etat_bobinage: "Noirci", travaux_conseille: "Rebobiner", usinage_av_texte: "texte d'une case masquée", travaux_effectue: "Rebobinage fait",
  observations_devis: "prix interne", obs_manquant: "note interne", observations_etape_controle_qualite: "RAS au contrôle",
  cases_libres: JSON.stringify([{ id: "a", etape: "Entrée", nom: "Palette", valeur: "cassée" }]), __commentaires: "Commentaire libre",
};

test("chaque remarque va dans la rubrique de son étape ; les notes internes et les cases masquées restent hors du rapport", () => {
  const n = notesFiche(v, meta);
  expect(n.reception).toEqual(["Capot fendu", "Vis manquante", "Palette : cassée"]);
  expect(n.electrique).toEqual(["Conclusion des mesures électriques : Isolement bas"]);
  expect(n.arrivee).toEqual(["Essai à vide impossible : Roue bloquée", "Information rotation avant démontage — Vibrations : non réalisable (moteur grippé)"]);
  expect(n.demontage).toEqual(["Travaux conseillés : Rebobiner"]);
  expect(n.conclusion).toEqual(["Travaux effectué : Rebobinage fait", "RAS au contrôle", "Commentaire libre"]);
  expect(JSON.stringify(n)).not.toMatch(/interne|masquée|Demande inventée/);
});

test("étape « non réalisable » : signalée avec sa justification", () => {
  const nom = "Infos électriques";
  const n = notesFiche({ [cleNr(nom)]: "Oui", [cleNrJust(nom)]: "matériel neuf", conclusion: "ancienne saisie" }, meta);
  expect(n.electrique).toEqual(["Infos électriques : non réalisable (matériel neuf)"]);
});

test("ce qui est retouché sur la page du rapport remplace la fiche, une case vidée n'imprime rien", () => {
  const lignes = lignesNotes(v, { obs_reception: "Texte corrigé", obs_electrique: "" }, meta);
  expect(lignes("reception")).toEqual(["Texte corrigé"]);
  expect(lignes("electrique")).toEqual([]);
  expect(lignes("demontage")).toEqual(["Travaux conseillés : Rebobiner"]);
  expect(demandeClient(v, {})).toBe("Demande inventée");
  expect(demandeClient(v, { demande_client: "" })).toBe("");
});

test("rapport moteur : demande du client, observations et états relevés", () => {
  const m = construireRapport(v, {}, { _meta: meta });
  expect(m.identite).toContainEqual({ k: "Demande du client", v: "Demande inventée" });
  const t = JSON.stringify(m.chapitres);
  ["Capot fendu", "Isolement bas", "Roue bloquée", "Rebobiner", "Rebobinage fait", "Commentaire libre", "État visuel du bobinage : Noirci"].forEach((s) => expect(t).toContain(s));
  expect(t).not.toMatch(/interne|masquée/);
});

test.each([["Pompe", { famille_pompe: "Monobloc" }], ["Pompe", { famille_pompe: "DIP" }], ["Ventilateur", {}]])("rapport %s %j : la demande et les observations sortent", (type, base) => {
  const m = construireRapport({ ...v, ...base }, {}, { _meta: { ...meta, type } });
  expect(m.identite).toContainEqual({ k: "Demande du client", v: "Demande inventée" });
  const t = JSON.stringify(m.chapitres);
  ["Capot fendu", "Vis manquante", "Isolement bas", "Roue bloquée", "Rebobiner", "Commentaire libre"].forEach((s) => expect(t).toContain(s));
});

test("rapport de cheminée : les observations sortent à la suite de leur partie", () => {
  const etapes = [{ nom: "Réception", champs: [texte("palette_obs", "Observation")] }, { nom: "Bloc moteur — contrôle", champs: [texte("isol_obs", "Observation")] }];
  const t = JSON.stringify(construireRapportCheminee({ palette_obs: "Palette humide", isol_obs: "Câble blessé" }, {}, { _meta: { type: "Cheminée de freinage", fiche: [], champs: {}, config: null, etapesDe: () => etapes } }));
  ["Observations :", "Palette humide", "Câble blessé"].forEach((s) => expect(t).toContain(s));
  expect(JSON.stringify(construireRapportCheminee({ demande_client: "Demande inventée" }, {}, { _meta: meta }).identite)).toContain("Demande inventée");
});
