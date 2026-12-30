// Rapport client d'un ventilateur (construireRapportVentilateur), sur des données inventées.
import { construireRapport, descriptifVentilateurDefaut, travauxVentilateurDefaut, departAtelierDefaut, materielControleDefaut, MATERIEL_CONTROLE_DEFAUT } from "./rapportModele";

const v = {
  client: "Client Essai", de: "DE9003", materiel_lieu: "Extracteur essai", date_entree: "2026-12-01",
  type_ventilateur: "Centrifuge (turbine / roue à aubes)", recu_ventilateur: "Moteur + ventilateur", entrainement: "Poulies et courroies",
  marque_moteur: "Autre:MarqueM", puissance: "7.5", vitesse: "1500", tension: "400/690", sur_variateur: "Oui",
  marque_ventilateur: "Helios", vitesse_ventilateur: "1200", debit_ventilateur: "5000", turbine_diametre: "400", nb_aubes: "12",
  // cases d'une hélice restées remplies après un changement de type : ne doivent pas sortir
  nb_pales: "5", caisson: "Non", grille: "Oui",
  couplage: "Étoile", isol_masse: "500_GΩ", nettoyage_hp_m: "Oui", isol_masse_hp_m: "900_GΩ", adx_resultat_var: "PASS", adx_valeur_var: "200_GΩ",
  essai_vide_avant_v: "Oui", sens_constate_avant: "Correct", balourd_constate: "Important", vib_v_av_mms_avant: "7.2",
  vib_av_mms_avant_m: "2.1", type_roulement_av: "6309 ZZ C3",
  ventilateur_neuf: "Non", etat_roue: "Encrassée", nettoyage_roue: "Oui", paliers_propres: "Non",
  diam_poulie_vent: "200", etat_courroies: "Usées", courroies_changees: "Oui", mesure_arbre_v: "40",
  sens_rotation_apres: "Correct", vib_v_av_mms_apres: "1.4", vib_av_mms_apres: "1.1", equilibrage_realise: "Oui",
  travaux_conseille: "note interne conseil", travaux_effectue: "note interne effectué",
};
const fiche = [{ categorie_nom: "Mesure ADX", storage_path: "essai/adx.jpg", url: "adx" }];
const photos = { vent_vue: "vue", vent_plaque: "plaque-v", plaque_moteur: "plaque-m", skf_av_dem: "skf", stator_av: "stator", vent_dem1: "dem1", vent_fini: "fini" };

const modele = (vv, data, config) => construireRapport({ ...v, ...vv }, data || {}, { ...photos, _meta: { type: "Ventilateur", fiche, champs: {}, config: config || null } });
const texte = (m) => JSON.stringify(m);
const ids = (m) => m.chapitres.map((c) => c.id);
const urls = (m) => m.chapitres.flatMap((c) => c.blocs).flatMap((b) => (b.url ? [b.url] : (b.items || []).map((i) => i.url)));

test("la fiche remplit le rapport : chapitres, photos et capture ADX", () => {
  const m = modele();
  expect(ids(m)).toEqual(["iso", "releve", "electrique", "arrivee", "mecanique", "apres"]);
  expect(m.couverture).toMatchObject({ titre: "Rapport de travaux DE9003", photo: "vue" });
  expect(urls(m)).toEqual(expect.arrayContaining(["plaque-v", "plaque-m", "adx", "skf", "stator", "dem1", "fini"]));
  const t = texte(m);
  ["Moteur : MarqueM 7.5 kW 1500 tr/mn", "Turbine : diamètre 400 mm, 12 aubes", "Balourd constaté : important", "Après nettoyage, isolement à la masse : 900 GΩ", "Mesure ADX avec variateur : PASS (200 GΩ)",
    "Poulie ventilateur : diamètre 200 mm", "Courroies : état Usées, changées", "La portée de l'arbre du ventilateur est de 40 mm", "Équilibrage de la roue réalisé"].forEach((s) => expect(t).toContain(s));
  expect(t).not.toContain("Hélice");
  // sans les champs de la fiche (_meta.etapesDe, voir rapportNotes.test.js), aucune note n'est reprise d'office
  expect(t).not.toContain("note interne");
});

test("vibrations avant entretien non conformes : le ventilateur est nommé", () => {
  const t = texte(modele());
  expect(t).toContain("non conformes");
  expect(t).toContain("ventilateur côté entraînement : 7.2 mm/s");
});

test("« Ventilateur seul » : aucune partie moteur, même avec des cases moteur restées remplies", () => {
  const m = modele({ recu_ventilateur: "Ventilateur seul" }, { verdict_meca: "Conforme", verdict_elec: "Conforme", verdict_ventilation: "Conforme", ensemble_libre: "conforme" });
  expect(ids(m)).not.toContain("electrique");
  const t = texte(m);
  expect(t).not.toMatch(/releve\.moteur|arrivee\.moteur|mecanique\.moteur|apres\.moteur/);
  expect(t).not.toContain("MarqueM");
  expect(t).not.toContain("adx");
  expect(t).not.toContain("côté commande : 2.1");
  expect(t).not.toContain("La partie mécanique du moteur");
  expect(t).not.toContain("La partie bobinage");
  expect(t).toContain("La partie ventilation est ");
});

test("conclusion : textes du formulaire, travaux relus, signatures", () => {
  const data = { verdict_ventilation: "Conforme", conclusion_ventilateur: "Phrase une\nPhrase deux", travaux_rapport: "Nettoyage de la turbine", preconisation: "Entretien préconisé", certifie_par: "CD", realise_par: "DN, AD", materiel_controle: "Appareil A" };
  const m = modele({}, data);
  const t = texte(m.chapitres.find((c) => c.id === "conclusion"));
  ["Phrase deux", "Travaux réalisés", "Nettoyage de la turbine", "Nous préconisons un entretien du ventilateur.", "Certifié conforme le", "DN et AD", "Appareil A"].forEach((s) => expect(t).toContain(s));
});

test("expertise : titre, travaux préconisés, pas de certification ni de départ", () => {
  const m = modele({}, { nature_rapport: "expertise", travaux_rapport: "Changer la roue", certifie_par: "CD", commentaire_apres: "Départ" });
  expect(m.couverture.titre).toBe("Rapport d'expertise DE9003");
  const t = texte(m.chapitres.find((c) => c.id === "conclusion"));
  expect(t).toContain("Travaux préconisés");
  expect(t).not.toContain("Certifié conforme");
  expect(t).not.toContain("Départ");
});

test("ventilateur neuf : remplacement, sans les états de l'ancien", () => {
  const t = texte(modele({ ventilateur_neuf: "Oui", modele_ventilateur_neuf: "XYZ-1" }));
  expect(t).toContain("remplacé par un ventilateur neuf");
  expect(t).toContain("Modèle : XYZ-1");
  expect(t).not.toContain("Encrassée");
});

test("sections décochées et rubriques masquées par la Maintenance", () => {
  expect(ids(modele({}, { sections: JSON.stringify({ iso: false, releve: false, apres: false }) }))).toEqual(["electrique", "arrivee", "mecanique"]);
  const m = modele({}, {}, { v: 1, rapports: { Ventilateur: { masques: ["releve.moteur", "iso"], textes: { arrivee: "À son arrivée" }, ajouts: [] } } });
  expect(ids(m)).not.toContain("iso");
  expect(texte(m)).not.toContain("plaque-m");
  expect(m.sommaire).toContain("3. À son arrivée");
});

test("une fiche presque vide donne un rapport sans erreur", () => {
  const m = construireRapport({ client: "Client Essai" }, {}, { _meta: { type: "Ventilateur", fiche: [], champs: {}, config: null } });
  expect(ids(m)).toEqual(["iso"]);
});

test("textes proposés", () => {
  expect(descriptifVentilateurDefaut("entretien", v)).toBe("Entretien du moteur et du ventilateur");
  expect(descriptifVentilateurDefaut("entretien", { recu_ventilateur: "Ventilateur seul" })).toBe("Entretien du ventilateur");
  expect(travauxVentilateurDefaut("entretien", v)).toBe("note interne effectué");
  expect(travauxVentilateurDefaut("expertise", { ...v, autres_pieces_v: "Une grille" })).toBe("note interne conseil\nUne grille");
  expect(departAtelierDefaut({ recu_ventilateur: "Ventilateur seul" })).toBe("L'arbre est protégé.");
  expect(materielControleDefaut(MATERIEL_CONTROLE_DEFAUT, { recu_ventilateur: "Ventilateur seul" })).not.toMatch(/isolement|ADX/);
});
