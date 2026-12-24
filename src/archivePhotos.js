// Archivage des photos des fiches atelier terminées (demande du 24/12/2026).
// Une semaine après le passage en « Terminé », un ZIP « Client_DE_Lieu.zip » (photos + fiche HTML) est écrit dans le dossier choisi
// sur le PC de l'atelier (NAS), relu en entier, et seulement ensuite les fichiers des photos sont retirés de Supabase.
// Les lignes des photos restent, marquées « archive:<taille>:<chemin> » : « Ramener les photos » remet chaque fichier à sa place.
// Les fiches, leurs données et les photos des fiches chantier ne sont jamais touchées.
import {SUPA_URL, H, db} from "./supabase";

export const DELAI_JOURS = 7;
export const CHAMP_DATE = "__archive_le"; // « AAAA-MM-JJ » : terminée depuis ; « manuel » : à lancer à la main
export const CHAMP_ZIP = "__archive_zip"; // nom du dernier ZIP écrit (pour le retrouver)
const CHAMP_EXPORTE = "__export_nas"; // « fait » : la fiche a déjà été exportée (même repère qu'avant sur le tableau de bord)
export const CLE_DEPUIS = "archive_photos_depuis"; // date de mise en service : les fiches déjà terminées ce jour-là se lancent à la main
const MARQUE = /^archive:(\d+):(.*)$/;

export const lireMarque = (s) => { const m = MARQUE.exec(String(s || "")); return m ? {taille: Number(m[1]), chemin: m[2]} : null; };
export const marquer = (chemin, taille) => "archive:" + taille + ":" + chemin;
export const estArchivee = (p) => MARQUE.test(String((p && p.storage_path) || ""));
const dernier = (chemin) => String(chemin).split("/").pop();

// ── noms des fichiers ──
export function nettoyerNom(s) {
  return String(s == null ? "" : s).replace(/[\u0000-\u001f<>:"/\\|?*]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 60).replace(/[. ]+$/, "");
}
export const nomArchive = ({client, de, lieu}) => [client, de, lieu].map(nettoyerNom).filter(Boolean).join("_") || "fiche";
// « base.zip », puis « base (2).zip »… : un ZIP déjà présent n'est jamais écrasé
export async function nomLibre(nom, existe) {
  const i = nom.lastIndexOf("."), tete = nom.slice(0, i), ext = nom.slice(i);
  let n = nom, k = 2;
  while (await existe(n)) n = tete + " (" + k++ + ")" + ext;
  return n;
}
// un nom différent pour chaque chemin, même quand deux photos d'une fiche portent le même nom
export function nomsUniques(chemins) {
  const pris = new Set(), res = new Map();
  chemins.forEach((c) => {
    const base = dernier(c), i = base.lastIndexOf("."), tete = i > 0 ? base.slice(0, i) : base, ext = i > 0 ? base.slice(i) : "";
    let n = base, k = 2;
    while (pris.has(n.toLowerCase())) n = tete + "_" + k++ + ext;
    pris.add(n.toLowerCase());
    res.set(c, n);
  });
  return res;
}

// ── dates ──
export const jourLocal = (d) => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
const estDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(String(s || ""));
export function datePrevue(depuis) {
  if (!estDate(depuis)) return null;
  const [a, m, j] = depuis.split("-").map(Number);
  return jourLocal(new Date(a, m - 1, j + DELAI_JOURS));
}
export const estDue = (depuis, aujourdHui) => estDate(depuis) && datePrevue(depuis) <= aujourdHui;

// Ce qu'il faut noter ou oublier. Une fiche attend l'archivage si elle est « Terminé » et qu'elle a des photos encore en ligne,
// ou qu'elle n'a jamais été exportée. Renvoie {noter, oublier, attente:{id:{depuis, photos}}}.
export function planDates({fiches, photos, valeurs, premiereFois, aujourdHui}) {
  const enLigne = {}, date = {}, exportees = new Set();
  photos.forEach((p) => { if (p.storage_path && !estArchivee(p)) enLigne[p.fiche_id] = (enLigne[p.fiche_id] || 0) + 1; });
  valeurs.forEach((v) => {
    if (v.champ_id === CHAMP_DATE) date[v.fiche_id] = v.valeur;
    if (v.champ_id === CHAMP_EXPORTE && v.valeur === "fait") exportees.add(v.fiche_id);
  });
  const noter = [], oublier = [], attente = {};
  fiches.forEach((f) => {
    const attend = f.statut_chantier === "Termine" && (!!enLigne[f.id] || !exportees.has(f.id));
    if (!attend) { if (date[f.id]) oublier.push(f.id); return; }
    const depuis = date[f.id] || (premiereFois ? "manuel" : aujourdHui);
    if (!date[f.id]) noter.push({fiche_id: f.id, champ_id: CHAMP_DATE, valeur: depuis});
    attente[f.id] = {depuis, photos: enLigne[f.id] || 0};
  });
  return {noter, oublier, attente};
}

// ── base ──
async function lire(chemin) {
  const r = await fetch(SUPA_URL + "/rest/v1/" + chemin, {headers: H});
  const d = await r.json();
  if (!r.ok || !Array.isArray(d)) throw new Error("Lecture impossible (connexion ?).");
  return d;
}
async function lireTout(chemin) {
  let tout = [];
  for (let debut = 0; ; debut += 1000) {
    const d = await lire(chemin + "&limit=1000&offset=" + debut);
    tout = tout.concat(d);
    if (d.length < 1000) return tout;
  }
}
async function ecrire(methode, chemin, corps) {
  const r = await fetch(SUPA_URL + "/rest/v1/" + chemin, {method: methode, headers: {...H, Prefer: "return=representation"}, body: corps ? JSON.stringify(corps) : undefined});
  if (!r.ok) throw new Error("Enregistrement impossible (connexion ?).");
  const d = await r.json().catch(() => []);
  return Array.isArray(d) ? d : [];
}
const noterValeurs = (lignes) => db.upsert("fiche_valeurs", lignes, "fiche_id,champ_id");

// Note la date des fiches passées « Terminé » (depuis n'importe quel appareil) et renvoie celles qui attendent l'archivage.
export async function noterDates(aujourdHui = jourLocal(new Date())) {
  const [fiches, photos, valeurs, depuis] = await Promise.all([
    lireTout("fiches?select=id,statut_chantier&order=id"),
    lireTout("fiche_photos?select=fiche_id,storage_path&order=id"),
    lireTout("fiche_valeurs?select=fiche_id,champ_id,valeur&champ_id=in.(" + CHAMP_DATE + "," + CHAMP_EXPORTE + ")&order=fiche_id"),
    lire("parametres_app?select=cle,valeur&cle=eq." + CLE_DEPUIS),
  ]);
  const premiereFois = !depuis.length;
  const plan = planDates({fiches, photos, valeurs, premiereFois, aujourdHui});
  for (let i = 0; i < plan.noter.length; i += 50) await noterValeurs(plan.noter.slice(i, i + 50));
  for (let i = 0; i < plan.oublier.length; i += 40)
    await ecrire("DELETE", "fiche_valeurs?champ_id=eq." + CHAMP_DATE + "&fiche_id=in.(" + plan.oublier.slice(i, i + 40).join(",") + ")");
  if (premiereFois) await db.upsert("parametres_app", [{cle: CLE_DEPUIS, valeur: aujourdHui}], "cle");
  return plan.attente;
}

// ── archiver une fiche ──
const enDataUrl = (blob) => new Promise((ok, ko) => { const l = new FileReader(); l.onload = () => ok(l.result); l.onerror = () => ko(l.error); l.readAsDataURL(blob); });
const octets = async (blob) => new Uint8Array(await blob.arrayBuffer());
async function existeDans(dossier, nom) {
  try { await dossier.getFileHandle(nom); return true; } catch (e) { if (e && e.name === "NotFoundError") return false; throw e; }
}

// Écrit le ZIP d'une fiche dans « dossier », le relit, puis retire les fichiers des photos.
// Toute erreur avant la fin de la relecture laisse Supabase tel quel. « preparer(fiche, photos) » renvoie {de, client, lieu, html}.
export async function archiverFiche(fiche, {dossier, JSZip, preparer}) {
  const lignes = await lireTout("fiche_photos?select=*&fiche_id=eq." + fiche.id + "&order=created_at");
  const chemins = [...new Set(lignes.filter((l) => l.storage_path && !estArchivee(l)).map((l) => l.storage_path))];
  const noms = nomsUniques(chemins), fichiers = new Map(), manquantes = [];
  for (const chemin of chemins) {
    const r = await fetch(db.photoUrl(chemin), {cache: "no-store"});
    if (r.status === 404 || r.status === 400) { manquantes.push(chemin); continue; } // fichier déjà absent : on le signale, on ne le marque pas
    if (!r.ok) throw new Error("Une photo n'a pas pu être téléchargée : rien n'a été supprimé.");
    const blob = await r.blob();
    if (!blob.size) throw new Error("Une photo téléchargée est vide : rien n'a été supprimé.");
    fichiers.set(chemin, {blob, nom: noms.get(chemin), taille: blob.size, data: await octets(blob), ligne: lignes.find((l) => l.storage_path === chemin)});
  }
  const urls = new Map();
  for (const [chemin, f] of fichiers) urls.set(chemin, await enDataUrl(f.blob));
  const infos = await preparer(fiche, lignes.map((l) => ({...l, url: urls.get(l.storage_path) || db.photoUrl(l.storage_path)})));
  const base = nomArchive(infos);

  const zip = new JSZip();
  fichiers.forEach((f) => zip.file("photos/" + f.nom, f.data));
  zip.file("photos.json", JSON.stringify({fiche_id: fiche.id, de: infos.de, client: infos.client, lieu: infos.lieu, date: jourLocal(new Date()),
    photos: [...fichiers].map(([chemin, f]) => ({nom: f.nom, storage_path: chemin, categorie: f.ligne.categorie_nom || "", etape: f.ligne.etape || ""}))}, null, 1));
  zip.file(base + ".html", infos.html, {compression: "DEFLATE"});
  const contenu = await zip.generateAsync({type: "uint8array"});

  const nom = await nomLibre(base + ".zip", (n) => existeDans(dossier, n));
  const poignee = await dossier.getFileHandle(nom, {create: true});
  try {
    const flux = await poignee.createWritable();
    await flux.write(contenu);
    await flux.close();
    // relecture complète de ce qui est réellement sur le disque avant de toucher à quoi que ce soit
    const relu = await octets(await poignee.getFile());
    if (relu.length !== contenu.length) throw new Error("taille");
    const z = await JSZip.loadAsync(relu, {checkCRC32: true});
    for (const f of fichiers.values()) {
      const e = z.file("photos/" + f.nom), d = e && (await e.async("uint8array"));
      if (!d || d.length !== f.taille) throw new Error("photo");
    }
    if (!z.file(base + ".html")) throw new Error("fiche");
  } catch (e) {
    try { await dossier.removeEntry(nom); } catch (e2) { /* le fichier incomplet reste : sans effet sur les photos */ }
    throw new Error("Le ZIP écrit dans le dossier n'est pas complet : rien n'a été supprimé.");
  }

  let retirees = 0;
  for (const [chemin, f] of fichiers) {
    const c = encodeURIComponent(chemin);
    // seules les lignes lues au départ sont marquées : une photo ajoutée entre-temps au même chemin garde le fichier
    const ids = lignes.filter((l) => l.storage_path === chemin).map((l) => l.id);
    const maj = await ecrire("PATCH", "fiche_photos?id=in.(" + ids.join(",") + ")&storage_path=eq." + c, {storage_path: marquer(chemin, f.taille)});
    if (!maj.length) continue;
    retirees++;
    // le fichier n'est effacé que si aucune autre ligne ne s'en sert (au moindre doute, on le garde)
    const autres = await Promise.all(["fiche_photos", "fiches_chantier_photos"].map((t) => lire(t + "?select=id&storage_path=eq." + c + "&limit=1").catch(() => [null])));
    if (autres.every((a) => !a.length)) await db.deleteFile(chemin);
  }
  await noterValeurs([{fiche_id: fiche.id, champ_id: CHAMP_ZIP, valeur: nom}, {fiche_id: fiche.id, champ_id: CHAMP_EXPORTE, valeur: "fait"}]);
  // une photo déjà absente reste signalée sur la fiche : pas de nouvel essai automatique chaque semaine
  if (manquantes.length) await noterValeurs([{fiche_id: fiche.id, champ_id: CHAMP_DATE, valeur: "manuel"}]);
  else await ecrire("DELETE", "fiche_valeurs?fiche_id=eq." + fiche.id + "&champ_id=eq." + CHAMP_DATE);
  return {nom, photos: retirees, manquantes: manquantes.length};
}

// ── ramener les photos ──
const TYPES = {jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp", gif: "image/gif", heic: "image/heic", heif: "image/heif", pdf: "application/pdf"};
const typeDe = (chemin) => TYPES[String(chemin).split(".").pop().toLowerCase()] || "application/octet-stream";

// Le chemin d'origine a pu être repris depuis par une nouvelle photo : on ne l'écrase jamais, l'ancienne prend alors un nom voisin.
async function cheminLibre(chemin) {
  const utilise = async (c) => {
    const q = "?select=id&storage_path=eq." + encodeURIComponent(c) + "&limit=1";
    return (await Promise.all(["fiche_photos", "fiches_chantier_photos"].map((t) => lire(t + q)))).some((r) => r.length);
  };
  const i = chemin.lastIndexOf("."), tete = i > 0 ? chemin.slice(0, i) : chemin, ext = i > 0 ? chemin.slice(i) : "";
  let c = chemin, k = 2;
  while (await utilise(c)) c = tete + "-" + k++ + ext;
  return c;
}

// « choisis » : le ZIP de la fiche, ou les photos elles-mêmes (reconnues par leur nom et leur taille d'origine).
export async function ramenerPhotos(ficheId, choisis, {JSZip}) {
  const lignes = await lireTout("fiche_photos?select=*&fiche_id=eq." + ficheId + "&order=created_at");
  const attendues = new Map();
  lignes.forEach((l) => { const m = lireMarque(l.storage_path); if (m) attendues.set(m.chemin, {...m, marque: l.storage_path, nomFichier: l.nom_fichier}); });
  const parChemin = new Map(), libres = [];
  let autreFiche = null;
  for (const f of choisis) {
    if (!/\.zip$/i.test(f.name)) { libres.push({nom: f.name, lire: () => octets(f)}); continue; }
    const z = await JSZip.loadAsync(await octets(f));
    let liste = null;
    try { liste = JSON.parse(await z.file("photos.json").async("string")); } catch (e) { /* ZIP refait à la main : on reconnaît par le nom */ }
    if (liste && Array.isArray(liste.photos)) {
      if (liste.fiche_id !== ficheId) autreFiche = liste.de || "une autre fiche";
      liste.photos.forEach((p) => { const e = z.file("photos/" + p.nom); if (e) parChemin.set(p.storage_path, () => e.async("uint8array")); });
    } else {
      z.forEach((chemin, e) => { if (!e.dir) libres.push({nom: dernier(chemin), lire: () => e.async("uint8array")}); });
    }
  }
  const nomsZip = nomsUniques([...attendues.keys()]);
  let remises = 0;
  const restantes = [];
  for (const [chemin, a] of attendues) {
    let data = parChemin.has(chemin) ? await parChemin.get(chemin)() : null;
    if (!data) {
      const noms = [dernier(chemin), nomsZip.get(chemin), a.nomFichier].filter(Boolean).map((n) => n.toLowerCase());
      for (const s of libres.filter((x) => noms.includes(x.nom.toLowerCase()))) {
        const d = await s.lire();
        if (d.length === a.taille) { data = d; break; } // même nom et même taille : c'est bien la photo d'origine
      }
    }
    if (!data) { restantes.push(dernier(chemin)); continue; }
    const cible = await cheminLibre(chemin);
    await db.uploadPhoto(cible, new File([data], dernier(cible), {type: typeDe(cible)}), true);
    await ecrire("PATCH", "fiche_photos?fiche_id=eq." + ficheId + "&storage_path=eq." + encodeURIComponent(a.marque), {storage_path: cible});
    remises++;
  }
  // elles repartiront dans une semaine (si la fiche est toujours « Terminé »)
  if (remises) await noterValeurs([{fiche_id: ficheId, champ_id: CHAMP_DATE, valeur: jourLocal(new Date())}]);
  return {remises, restantes, autreFiche: remises ? null : autreFiche};
}

// ── le dossier choisi sur cet ordinateur (Chrome ou Edge) ──
export const dossierPossible = () => typeof window !== "undefined" && "showDirectoryPicker" in window && !!window.indexedDB;
function baseLocale(mode, action) {
  return new Promise((ok, ko) => {
    const o = indexedDB.open("pmv_archive_photos", 1);
    o.onupgradeneeded = () => o.result.createObjectStore("dossier");
    o.onerror = () => ko(o.error);
    o.onsuccess = () => {
      const tx = o.result.transaction("dossier", mode), req = action(tx.objectStore("dossier"));
      tx.oncomplete = () => { o.result.close(); ok(req.result); };
      tx.onerror = () => { o.result.close(); ko(tx.error); };
    };
  });
}
// {etat : "impossible" (tablette…), "aucun", "a_autoriser" ou "pret", handle, nom}
export async function etatDossier() {
  if (!dossierPossible()) return {etat: "impossible"};
  try {
    const handle = await baseLocale("readonly", (s) => s.get("photos"));
    if (!handle) return {etat: "aucun"};
    const droit = handle.queryPermission ? await handle.queryPermission({mode: "readwrite"}) : "granted";
    return {etat: droit === "granted" ? "pret" : "a_autoriser", handle, nom: handle.name};
  } catch (e) { return {etat: "aucun"}; }
}
export async function choisirDossier() {
  const handle = await window.showDirectoryPicker({id: "pmv-photos", mode: "readwrite"});
  await baseLocale("readwrite", (s) => s.put(handle, "photos"));
  return etatDossier();
}
export async function autoriserDossier(handle) {
  if (handle.requestPermission) await handle.requestPermission({mode: "readwrite"});
  return etatDossier();
}
