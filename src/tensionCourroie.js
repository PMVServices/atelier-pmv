// Tension de courroie (demande du 22/12/2026) : calcul et accès à la base, sans écran (l'écran est dans PageTensionCourroie.js).
// À partir de la transmission, on donne la fréquence (Hz) à obtenir sur une courroie neuve et sur une courroie usagée.
// La formule a été réglée sur les rapports « Drive Design » de l'atelier et contrôlée sur 245 transmissions différentes (à 1 Hz près).
// Aucun fabricant ne la publie : ne pas toucher aux constantes ni aux masses sans relancer les contrôles (tensionCourroie.test.js).
import {SUPA_URL, H, db} from "./supabase";

// masse : kg par mètre et par courroie ; talon : diamètre extérieur − diamètre primitif (mm) ; peu : profil vu sur 2 ou 3 rapports seulement
// classique : courroies A, B, C, repérées par leur numéro en pouces (A51) : longueur primitive ≈ numéro × 25,4 + classique
export const PROFILS = {
  SPZ: {masse: 0.07206, talon: 4},
  SPA: {masse: 0.11599, talon: 5.5},
  SPB: {masse: 0.18605, talon: 7},
  SPC: {masse: 0.33923, talon: 9.6},
  XPZ: {masse: 0.05154, talon: 4},
  XPA: {masse: 0.08019, talon: 5.5},
  XPB: {masse: 0.12705, talon: 7},
  XPC: {masse: 0.24462, talon: 9.6, peu: true},
  A: {masse: 0.09688, talon: 5.5, classique: 33},
  B: {masse: 0.16778, talon: 7, classique: 43, peu: true},
  C: {masse: 0.27779, talon: 9.6, classique: 69, peu: true},
};
const C_PUISSANCE = 568, C_VITESSE = 1.0456; // tension de base = puissance transmise + effet de la vitesse
const NEUVE = [1.12, 1.20], USAGEE = [0.96, 1.04]; // fourchettes par rapport à la tension de base
const DOMAINE = {kw: [0.37, 400], rpm: [690, 3000]}; // ce que couvraient les rapports de contrôle

export const nombre = (x) => { const s = String(x == null ? "" : x).replace(/\s/g, "").replace(",", "."); return /^\d+(\.\d+)?$/.test(s) ? Number(s) : null; };
export const plage = (a, b) => { const x = Math.round(a), y = Math.round(b); return x === y ? String(x) : x + " à " + y; };

// s : {profil, nb, longueur, entraxe, d1 (moteur), d2 (réceptrice), ext (diamètres extérieurs), kw, rpm}
// → {manque: [...]} tant que la saisie est incomplète, {erreur} si elle est impossible, sinon le résultat
export function calculer(s) {
  const p = PROFILS[s.profil];
  const nb = nombre(s.nb), kw = nombre(s.kw), rpm = nombre(s.rpm), saisieLongueur = nombre(s.longueur), saisieEntraxe = nombre(s.entraxe);
  let d1 = nombre(s.d1), d2 = nombre(s.d2);
  const manque = [];
  if (!p) manque.push("le profil");
  if (!nb) manque.push("le nombre de courroies");
  if (!saisieLongueur && !saisieEntraxe) manque.push("la longueur de courroie (ou l'entraxe)");
  if (!d1) manque.push("le diamètre de la poulie moteur");
  if (!d2) manque.push("le diamètre de la poulie réceptrice");
  if (!kw) manque.push("la puissance du moteur");
  if (!rpm) manque.push("la vitesse du moteur");
  if (manque.length) return {manque};
  if (!Number.isInteger(nb) || nb > 30) return {erreur: "Le nombre de courroies doit être un nombre entier (30 au plus)."};
  if (s.ext) { d1 -= p.talon; d2 -= p.talon; }
  if (d1 < 20 || d2 < 20) return {erreur: "Un diamètre de poulie est trop petit."};

  let longueur = saisieLongueur, E = saisieEntraxe;
  if (longueur) {
    if (p.classique && longueur < 300) longueur = Math.round(longueur * 25.4 + p.classique);
    const reste = longueur - Math.PI * (d1 + d2) / 2, delta = reste * reste - 2 * (d2 - d1) * (d2 - d1);
    if (reste <= 0 || delta < 0) return {erreur: "Cette courroie est trop courte pour ces poulies."};
    E = (reste + Math.sqrt(delta)) / 4;
  }
  if (!(E > (d1 + d2) / 2)) return {erreur: longueur ? "Cette courroie est trop courte pour ces poulies." : "Cet entraxe est trop court pour ces poulies (elles se toucheraient)."};

  const portee = Math.sqrt(E * E - (d2 - d1) * (d2 - d1) / 4) / 1000; // longueur libre d'un brin, en mètres
  const arc = 180 - 2 * Math.asin(Math.abs(d2 - d1) / (2 * E)) * 180 / Math.PI; // arc de contact sur la petite poulie
  const k = 1.25 * (1 - Math.pow(5, -arc / 180));
  const vitesse = Math.PI * d1 * rpm / 60000; // m/s
  const base = C_PUISSANCE * (2.5 - k) / k * kw / (nb * vitesse) + C_VITESSE * p.masse * vitesse * vitesse; // newtons, par courroie
  const hz = (t) => Math.sqrt(t / p.masse) / (2 * portee);
  const etat = (f) => { const tension = f.map((x) => x * base); return {tension, hz: tension.map(hz)}; };

  const avertissements = [];
  if (p.peu) avertissements.push("Profil " + s.profil + " peu vérifié (2 ou 3 rapports de référence) : à recouper.");
  if (kw < DOMAINE.kw[0] || kw > DOMAINE.kw[1] || rpm < DOMAINE.rpm[0] || rpm > DOMAINE.rpm[1]) avertissements.push("Puissance ou vitesse hors des cas vérifiés : à recouper.");
  return {entraxe: E, longueur: longueur || null, portee: portee * 1000, vitesse, d1, d2, rpm2: rpm * d1 / d2, neuve: etat(NEUVE), usagee: etat(USAGEE), avertissements};
}

// ── dossiers des calculs enregistrés : client, puis identification / lieu (demande du 22/12/2026) ──
export const cleDossier = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
// liste : du plus récent au plus ancien ; clients : la liste des clients de l'appli (son écriture du nom est reprise)
export function ranger(liste, clients) {
  const officiels = new Map((clients || []).map((n) => [cleDossier(n), n]));
  const dossiers = new Map();
  (liste || []).forEach((c) => {
    const kc = cleDossier(c.client), kl = cleDossier(c.lieu);
    if (!dossiers.has(kc)) dossiers.set(kc, {cle: kc, nom: officiels.get(kc) || String(c.client || "").trim(), nb: 0, lieux: new Map()});
    const d = dossiers.get(kc);
    d.nb++;
    if (!d.lieux.has(kl)) d.lieux.set(kl, {cle: kl, nom: String(c.lieu || "").trim(), calculs: []});
    d.lieux.get(kl).calculs.push(c);
  });
  // ordre alphabétique ; « sans client » et « sans identification » à la fin
  const parNom = (a, b) => (a.cle === "") - (b.cle === "") || a.nom.localeCompare(b.nom, "fr", {numeric: true});
  return Array.from(dossiers.values()).sort(parNom).map((d) => ({...d, lieux: Array.from(d.lieux.values()).sort(parNom)}));
}

// désignation courte : « 5 × SPA 2900 »
export const designationCourroies = (s) => {
  const p = PROFILS[s.profil], l = nombre(s.longueur);
  const ref = !l ? s.profil : p && p.classique && l < 300 ? s.profil + l : s.profil + " " + l;
  return (nombre(s.nb) || "?") + " × " + (ref || "?");
};

// ── calculs enregistrés : une liste JSON dans « parametres_app » (clé « tensions_courroie », aucune table à créer), du plus récent au plus ancien ──
const CLE = "tensions_courroie";
export const nouvelId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

// lève une erreur si la base ne répond pas ou si la liste est illisible : jamais « aucun calcul » à la place, sinon l'enregistrement suivant écraserait tout
export async function lireCalculs() {
  const r = await fetch(SUPA_URL + "/rest/v1/parametres_app?select=valeur&cle=eq." + CLE, {headers: H});
  if (!r.ok) throw new Error("Lecture des calculs impossible (" + r.status + ").");
  const lignes = await r.json();
  if (!Array.isArray(lignes)) throw new Error("Lecture des calculs impossible.");
  if (!lignes[0] || !lignes[0].valeur) return [];
  const liste = JSON.parse(lignes[0].valeur);
  if (!Array.isArray(liste)) throw new Error("La liste des calculs est illisible.");
  return liste.filter((c) => c && c.id);
}
// relit la liste juste avant d'écrire : on n'efface pas le calcul qu'une autre personne vient d'enregistrer
async function modifierListe(modifier) {
  const liste = modifier(await lireCalculs());
  await db.upsert("parametres_app", [{cle: CLE, valeur: JSON.stringify(liste)}], "cle");
  return liste;
}
export const enregistrerCalcul = (calcul) => modifierListe((l) => [calcul, ...l.filter((c) => c.id !== calcul.id)]);
export const supprimerCalcul = (id) => modifierListe((l) => l.filter((c) => c.id !== id));
