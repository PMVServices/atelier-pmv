// Copie des fichiers photos du stockage vers <dest>/photos (demande du 24/12/2026), avec la copie quotidienne (sauvegarde.js --photos).
// Seuls les fichiers nouveaux ou modifiés sont téléchargés. Rien n'est jamais effacé de la copie : une photo supprimée dans l'appli y reste,
// et une photo remplacée garde son ancienne version à côté (« nom (avant le …).jpg »). Lecture seule du côté de la base.
const fs = require("fs");
const path = require("path");

const segment = (s) => String(s).replace(/[<>:"\\|?*\x00-\x1f]/g, "_").replace(/[. ]+$/, "") || "_";
const cheminLocal = (dest, chemin) => path.join(dest, "photos", ...String(chemin).split("/").filter(Boolean).map(segment));
const urlFichier = (url, mode, chemin) => url + "/storage/v1/object/" + mode + "photos/" + String(chemin).split("/").map(encodeURIComponent).join("/");

// tous les fichiers du stockage, dossier par dossier
async function listerTout(url, entetes, prefixe = "", sortie = []) {
  for (let offset = 0; ; offset += 1000) {
    const r = await fetch(url + "/storage/v1/object/list/photos", {method: "POST", headers: {...entetes, "Content-Type": "application/json"},
      body: JSON.stringify({prefix: prefixe, limit: 1000, offset, sortBy: {column: "name", order: "asc"}})});
    if (!r.ok) throw new Error("Liste des photos impossible (HTTP " + r.status + ")");
    const liste = await r.json();
    for (const e of liste) {
      const chemin = prefixe ? prefixe + "/" + e.name : e.name;
      if (!e.id) await listerTout(url, entetes, chemin, sortie);
      else if (e.name !== ".emptyFolderPlaceholder") sortie.push({chemin, taille: (e.metadata || {}).size, marque: (e.metadata || {}).eTag || e.updated_at || ""});
    }
    if (liste.length < 1000) return sortie;
  }
}

async function copierPhotos({url, entetes, dest}) {
  const dossier = path.join(dest, "photos"), fichierIndex = path.join(dossier, "_index.json");
  fs.mkdirSync(dossier, {recursive: true});
  let index = {};
  try { index = JSON.parse(fs.readFileSync(fichierIndex, "utf8")); } catch (e) { /* première copie */ }
  const noter = () => fs.writeFileSync(fichierIndex, JSON.stringify(index));
  const fichiers = await listerTout(url, entetes);
  let nouvelles = 0;
  const echecs = [];
  for (const f of fichiers) {
    const local = cheminLocal(dest, f.chemin), connu = index[f.chemin];
    let present = false;
    try { present = !!connu && fs.statSync(local).size === connu.taille; } catch (e) { /* absent de la copie */ }
    if (present && connu.marque === f.marque && connu.taille === f.taille) continue;
    try {
      const r = await fetch(urlFichier(url, "authenticated/", f.chemin), {headers: entetes});
      if (!r.ok) throw new Error("HTTP " + r.status);
      const octets = Buffer.from(await r.arrayBuffer());
      if (f.taille != null && octets.length !== f.taille) throw new Error("fichier reçu incomplet");
      fs.mkdirSync(path.dirname(local), {recursive: true});
      if (fs.existsSync(local) && !fs.readFileSync(local).equals(octets)) {
        const ext = path.extname(local), quand = new Date().toISOString().slice(0, 19).replace("T", " ").replace(/:/g, "h");
        fs.renameSync(local, local.slice(0, local.length - ext.length) + " (avant le " + quand + ")" + ext);
      }
      fs.writeFileSync(local + ".part", octets);
      fs.renameSync(local + ".part", local);
      index[f.chemin] = {taille: octets.length, marque: f.marque};
      if (++nouvelles % 50 === 0) noter();
    } catch (e) { echecs.push(f.chemin + " : " + e.message); }
  }
  noter();
  return {total: fichiers.length, nouvelles, echecs};
}

module.exports = {copierPhotos, cheminLocal, urlFichier};
