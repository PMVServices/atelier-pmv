// Récupérer une fiche supprimée ou écrasée, depuis les copies quotidiennes (demande du 24/12/2026).
//   node scripts/recuperer.js DE9999                            → montre ce qui serait remis, n'écrit RIEN
//   node scripts/recuperer.js DE9999 --appliquer                → remet ce qui manque, sans rien écraser
//   node scripts/recuperer.js DE9999 --appliquer --remplacer    → remet la fiche comme dans la copie (l'état actuel est d'abord mis de côté)
//   --copie AAAA-MM-JJ_HHMM : choisir une copie (sinon la plus récente qui contient la fiche)
//   --id <identifiant> : si plusieurs fiches portent ce numéro       --dest <dossier des copies>
// Ne touche qu'à la fiche demandée (cases, historique, pièces, photos). Le stock et les réglages ne sont pas concernés.
const fs = require("fs");
const os = require("os");
const path = require("path");
const connexion = require("./connexion");
const {cheminLocal, urlFichier} = require("./copie-photos");

const CONFIG = process.env.PMV_COPIE_CONFIG || path.join(os.homedir(), ".pmv-copie.json");
const TYPES = [
  {nom: "Fiche atelier", fiche: "fiches", valeurs: "fiche_valeurs", photos: "fiche_photos", autres: ["fiche_historique", "suivi_pieces", "rail_stock"]},
  {nom: "Fiche chantier", fiche: "fiches_chantier", valeurs: "fiches_chantier_valeurs", photos: "fiches_chantier_photos", autres: ["suivi_pieces"]},
];
const NOMS = {fiche_historique: "ligne(s) d'historique", suivi_pieces: "pièce(s) demandée(s)", rail_stock: "mouvement(s) du stock RAIL"};
const TYPES_FICHIERS = {".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".webp": "image/webp", ".pdf": "application/pdf"};

const args = process.argv.slice(2);
const option = (nom) => { const i = args.indexOf(nom); return i >= 0 ? args[i + 1] : null; };
const cherche = args.find((a, i) => !a.startsWith("--") && !["--copie", "--id", "--dest"].includes(args[i - 1]));
const appliquer = args.includes("--appliquer"), remplacer = args.includes("--remplacer");

const cle = (s) => String(s || "").toUpperCase().replace(/\s+/g, "");
function correspond(fiche) {
  const c = cle(fiche.de), q = cle(cherche), n = /^(?:DE)?(\d+)$/.exec(q);
  return c === q || (!!n && new RegExp("^DE" + n[1] + "(?!\\d)").test(c));
}
const jourDe = (copie) => copie.slice(8, 10) + "/" + copie.slice(5, 7) + "/" + copie.slice(0, 4) + " à " + copie.slice(11, 13) + "h" + copie.slice(13);

// ── les copies ──
function dossierCopies() {
  if (option("--dest")) return path.resolve(option("--dest"));
  try { return JSON.parse(fs.readFileSync(CONFIG, "utf8")).dest; } catch (e) { return path.join(__dirname, "..", "..", "sauvegardes-pmv"); }
}
const lireCopie = (dest, copie, table) => { try { return JSON.parse(fs.readFileSync(path.join(dest, copie, table + ".json"), "utf8")); } catch (e) { if (e.code === "ENOENT") return []; throw e; } };
const listeCopies = (dest) => fs.readdirSync(dest).filter((n) => /^\d{4}-\d{2}-\d{2}_\d{4}$/.test(n) && fs.existsSync(path.join(dest, n, "_manifeste.json"))).sort().reverse();
const deLaFiche = (table, id) => (r) => (table === "rail_stock" ? r.motif === "fiche" && String(r.fiche_id) === id : r.fiche_id === id);

// ── la base ──
let jeton = null;
async function base(chemin, options = {}) {
  const r = await fetch(connexion.URL_ + "/rest/v1/" + chemin, {...options, headers: {...jeton, ...(options.headers || {})}});
  if (!r.ok && r.status !== 206) throw new Error("Base : erreur " + r.status + " sur " + chemin.split("?")[0] + " " + (await r.text().catch(() => "")).slice(0, 200));
  return options.method ? null : r.json();
}
async function toutLire(table, filtre) {
  const tout = [];
  for (let debut = 0; ; debut += 1000) {
    const page = await base(table + "?select=*&" + filtre + "&order=id", {headers: {Range: debut + "-" + (debut + 999), "Range-Unit": "items"}});
    tout.push(...page);
    if (page.length < 1000) return tout;
  }
}
const filtreDe = (table, id) => (table === "rail_stock" ? "motif=eq.fiche&fiche_id=eq." + id : "fiche_id=eq." + id);
const ecrire = (chemin, method, corps, prefer) => base(chemin, {method, headers: {"Content-Type": "application/json", Prefer: prefer || "return=minimal"}, body: corps ? JSON.stringify(corps) : undefined});
const ajouter = async (table, lignes) => { for (let i = 0; i < lignes.length; i += 200) await ecrire(table, "POST", lignes.slice(i, i + 200)); };

// noms des fichiers présents dans un dossier du stockage
const dossiers = new Map();
async function existe(chemin) {
  const coupe = chemin.lastIndexOf("/"), dossier = coupe < 0 ? "" : chemin.slice(0, coupe), nom = chemin.slice(coupe + 1);
  if (!dossiers.has(dossier)) {
    const noms = new Set();
    for (let offset = 0; ; offset += 1000) {
      const r = await fetch(connexion.URL_ + "/storage/v1/object/list/photos", {method: "POST", headers: {...jeton, "Content-Type": "application/json"}, body: JSON.stringify({prefix: dossier, limit: 1000, offset})});
      if (!r.ok) throw new Error("Liste des photos impossible (HTTP " + r.status + ")");
      const l = await r.json();
      l.forEach((e) => noms.add(e.name));
      if (l.length < 1000) break;
    }
    dossiers.set(dossier, noms);
  }
  return dossiers.get(dossier).has(nom);
}
async function envoyer(chemin, local) {
  const r = await fetch(urlFichier(connexion.URL_, "", chemin), {method: "POST", headers: {...jeton, "Content-Type": TYPES_FICHIERS[path.extname(local).toLowerCase()] || "application/octet-stream", "x-upsert": "false"}, body: fs.readFileSync(local)});
  if (!r.ok) throw new Error("Photo non renvoyée (HTTP " + r.status + ") : " + chemin);
}

// ── comparer la copie et la base ──
async function comparer(dest, copie, t, fiche) {
  const id = fiche.id;
  const actuelle = (await base(t.fiche + "?select=*&id=eq." + id))[0] || null;
  const copieDe = {valeurs: lireCopie(dest, copie, t.valeurs).filter(deLaFiche(t.valeurs, id)), photos: lireCopie(dest, copie, t.photos).filter(deLaFiche(t.photos, id))};
  const actuel = {fiche: actuelle, valeurs: await toutLire(t.valeurs, filtreDe(t.valeurs, id)), photos: await toutLire(t.photos, filtreDe(t.photos, id))};
  const parChamp = new Map(actuel.valeurs.map((v) => [v.champ_id, v]));
  const champsCopie = new Set(copieDe.valeurs.map((v) => v.champ_id));
  const plan = {
    fiche: actuelle ? null : fiche,
    champsFiche: actuelle ? Object.keys(fiche).filter((k) => !["id", "created_at", "updated_at"].includes(k) && JSON.stringify(fiche[k]) !== JSON.stringify(actuelle[k])) : [],
    valeursManquantes: copieDe.valeurs.filter((v) => !parChamp.has(v.champ_id)),
    valeursDifferentes: copieDe.valeurs.filter((v) => parChamp.has(v.champ_id) && parChamp.get(v.champ_id).valeur !== v.valeur),
    valeursEnTrop: actuel.valeurs.filter((v) => !champsCopie.has(v.champ_id)),
    autres: {}, lignesPhotos: [], fichiers: [], introuvables: [], archivees: 0,
  };
  for (const table of t.autres) {
    const voulu = lireCopie(dest, copie, table).filter(deLaFiche(table, id));
    if (!voulu.length) continue;
    const la = await toutLire(table, filtreDe(table, id));
    actuel[table] = la;
    const ids = new Set(la.map((r) => r.id));
    let manque = voulu.filter((r) => !ids.has(r.id));
    // pièces et stock recréés entre-temps par l'appli : ne pas les doubler
    if (table === "suivi_pieces") { const libres = la.filter((r) => !voulu.some((v) => v.id === r.id)); manque = manque.filter((r) => { const i = libres.findIndex((x) => x.designation === r.designation && x.reference === r.reference); if (i < 0) return true; libres.splice(i, 1); return false; }); }
    if (table === "rail_stock" && la.length) manque = [];
    if (manque.length) plan.autres[table] = manque;
  }
  const idsPhotos = new Set(actuel.photos.map((p) => p.id)), cheminsPresents = new Set(actuel.photos.map((p) => p.storage_path));
  for (const p of copieDe.photos) {
    const ligneManque = !idsPhotos.has(p.id) && !cheminsPresents.has(p.storage_path);
    if (/^archive:/.test(p.storage_path || "")) { if (ligneManque) { plan.lignesPhotos.push(p); plan.archivees++; } continue; }
    if (!ligneManque && !idsPhotos.has(p.id)) continue;
    const present = await existe(p.storage_path);
    if (!present) {
      const local = cheminLocal(dest, p.storage_path);
      if (!fs.existsSync(local)) { plan.introuvables.push(p); continue; }
      if (!plan.fichiers.some((f) => f.chemin === p.storage_path)) plan.fichiers.push({chemin: p.storage_path, local});
    }
    if (ligneManque) plan.lignesPhotos.push(p);
  }
  return {plan, actuel};
}

const rienAFaire = (p) => !p.fiche && !p.valeursManquantes.length && !p.lignesPhotos.length && !p.fichiers.length && !Object.keys(p.autres).length
  && !(remplacer && (p.champsFiche.length || p.valeursDifferentes.length || p.valeursEnTrop.length));

function decrire(plan) {
  const liste = [];
  if (plan.fiche) liste.push("la fiche elle-même");
  if (plan.valeursManquantes.length) liste.push(plan.valeursManquantes.length + " case(s)");
  if (plan.lignesPhotos.length) liste.push(plan.lignesPhotos.length + " photo(s)" + (plan.archivees ? " dont " + plan.archivees + " archivée(s) en ZIP, à ramener ensuite avec « Ramener les photos »" : ""));
  if (plan.fichiers.length) liste.push(plan.fichiers.length + " fichier(s) photo à renvoyer");
  Object.entries(plan.autres).forEach(([table, l]) => liste.push(l.length + " " + NOMS[table]));
  return liste.join(" · ") || "rien";
}

async function remettre(dest, t, fiche, plan, actuel) {
  const id = fiche.id;
  if (actuel.fiche) {
    const dossier = path.join(dest, "avant-recuperation");
    fs.mkdirSync(dossier, {recursive: true});
    const f = path.join(dossier, cle(fiche.de).replace(/[^A-Z0-9-]/g, "_") + "_" + new Date().toISOString().replace(/[:.]/g, "-") + ".json");
    fs.writeFileSync(f, JSON.stringify(actuel));
    console.log("État actuel mis de côté : " + f);
  }
  if (plan.fiche) await ajouter(t.fiche, [plan.fiche]);
  else if (remplacer && plan.champsFiche.length) await ecrire(t.fiche + "?id=eq." + id, "PATCH", Object.fromEntries(plan.champsFiche.map((k) => [k, fiche[k]])));
  await ajouter(t.valeurs, plan.valeursManquantes);
  if (remplacer) {
    const diff = plan.valeursDifferentes.map((v) => ({fiche_id: id, champ_id: v.champ_id, valeur: v.valeur}));
    for (let i = 0; i < diff.length; i += 200) await ecrire(t.valeurs + "?on_conflict=fiche_id,champ_id", "POST", diff.slice(i, i + 200), "resolution=merge-duplicates,return=minimal");
    const trop = plan.valeursEnTrop.map((v) => v.id);
    for (let i = 0; i < trop.length; i += 40) await ecrire(t.valeurs + "?id=in.(" + trop.slice(i, i + 40).join(",") + ")", "DELETE");
  }
  for (const [table, lignes] of Object.entries(plan.autres)) await ajouter(table, lignes);
  for (const f of plan.fichiers) await envoyer(f.chemin, f.local);
  await ajouter(t.photos, plan.lignesPhotos);
}

async function principal() {
  if (!cherche) throw new Error("Indique le numéro de la fiche, par exemple : node scripts/recuperer.js DE9999");
  const dest = dossierCopies();
  if (!fs.existsSync(dest)) throw new Error("Dossier des copies introuvable : " + dest);
  const trouvees = [];
  for (const copie of listeCopies(dest)) {
    for (const t of TYPES) {
      lireCopie(dest, copie, t.fiche).filter((f) => correspond(f) && (!option("--id") || f.id === option("--id")))
        .forEach((fiche) => trouvees.push({copie, t, fiche}));
    }
  }
  if (!trouvees.length) throw new Error("« " + cherche + " » n'est dans aucune copie de " + dest);
  const distinctes = [...new Map(trouvees.map((x) => [x.fiche.id, x])).values()];
  if (distinctes.length > 1) {
    console.log("Plusieurs fiches correspondent, relance avec --id :");
    distinctes.forEach((x) => console.log("  " + x.t.nom + " " + x.fiche.de + " — " + (x.fiche.client || "?") + " — créée le " + String(x.fiche.created_at).slice(0, 10) + " — --id " + x.fiche.id));
    return;
  }
  const choix = option("--copie") ? trouvees.find((x) => x.copie === option("--copie")) : trouvees[0];
  if (!choix) throw new Error("La copie " + option("--copie") + " ne contient pas cette fiche.");
  const {copie, t, fiche} = choix;
  jeton = await connexion.entetes();
  const {plan, actuel} = await comparer(dest, copie, t, fiche);

  console.log(t.nom + " " + fiche.de + " — " + (fiche.client || "?") + " (copie du " + jourDe(copie) + ")");
  console.log("Aujourd'hui dans la base : " + (actuel.fiche ? "la fiche existe" : "la fiche n'existe plus"));
  console.log("À remettre : " + decrire(plan));
  const ecarts = [];
  if (plan.champsFiche.length) ecarts.push("en-tête ou avancement : " + plan.champsFiche.join(", "));
  if (plan.valeursDifferentes.length) ecarts.push(plan.valeursDifferentes.length + " case(s) modifiée(s) depuis");
  if (plan.valeursEnTrop.length) ecarts.push(plan.valeursEnTrop.length + " case(s) ajoutée(s) depuis");
  if (ecarts.length) console.log((remplacer ? "Seront remis comme dans la copie : " : "Différent aujourd'hui, gardé tel quel (--remplacer pour revenir à la copie) : ") + ecarts.join(" ; "));
  if (plan.introuvables.length) console.log("ATTENTION : " + plan.introuvables.length + " photo(s) ne sont ni dans l'appli ni dans la copie : elles ne peuvent pas être remises.");
  const autresCopies = [...new Set(trouvees.map((x) => x.copie))].filter((c) => c !== copie);
  if (autresCopies.length) console.log("Autres copies qui contiennent cette fiche : " + autresCopies.slice(0, 10).join(", "));

  if (rienAFaire(plan)) { console.log("Rien à remettre."); return; }
  if (!appliquer) { console.log("Essai : rien n'a été écrit. Ajouter --appliquer pour le faire."); return; }
  if (remplacer && actuel.fiche) console.log("La fiche doit être fermée sur les tablettes pendant la récupération.");
  await remettre(dest, t, fiche, plan, actuel);
  dossiers.clear();
  const apres = (await comparer(dest, copie, t, fiche)).plan;
  if (!rienAFaire(apres)) throw new Error("Il reste des éléments à remettre : " + decrire(apres) + ". Relancer la commande.");
  console.log("Fait et vérifié dans la base.");
}

principal().catch((e) => { console.error("Erreur : " + e.message); process.exit(1); });
