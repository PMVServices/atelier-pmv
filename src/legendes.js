// Commentaire (« légende ») de chaque photo d'une fiche (demande du 30/12/2026). La table des photos n'a pas de case pour lui : il est rangé avec
// les valeurs de la fiche, une ligne par photo : champ_id = « __legende:<chemin du fichier> » (préfixe « __ » : jamais effacé par l'enregistrement
// de la fiche). Une photo archivée sur le NAS (chemin marqué « archive:<taille>:… ») garde son commentaire.
export const PREFIXE_LEGENDE = "__legende:";

// chemin du fichier d'une photo, à partir de sa ligne en base ou de son adresse (photos ajoutées depuis la page d'un rapport)
export function cheminPhoto(p) {
  if (!p) return "";
  const chemin = typeof p === "object" ? String(p.storage_path || "") : "";
  if (chemin) return chemin.replace(/^archive:\d+:/, "");
  const url = String((typeof p === "string" ? p : p.url) || "");
  const m = /\/storage\/v1\/object\/(?:public\/)?photos\/([^?#]+)/.exec(url);
  if (!m) return url;
  try { return decodeURIComponent(m[1]); } catch (e) { return m[1]; }
}

export const cleLegende = (p) => PREFIXE_LEGENDE + cheminPhoto(p);

// {chemin : commentaire} d'après les valeurs d'une fiche
export function legendesDe(v) {
  const out = {};
  Object.keys(v || {}).forEach((k) => { if (k.indexOf(PREFIXE_LEGENDE) === 0 && String(v[k] || "").trim()) out[k.slice(PREFIXE_LEGENDE.length)] = String(v[k]).trim(); });
  return out;
}
// les valeurs d'une fiche sans les commentaires des photos (ils s'enregistrent à part, au moment de la saisie)
export function sansLegendes(v) {
  const out = {};
  Object.keys(v || {}).forEach((k) => { if (k.indexOf(PREFIXE_LEGENDE) !== 0) out[k] = v[k]; });
  return out;
}

// écrit le commentaire sous chaque photo du modèle d'un rapport (chapitres → blocs, ou blocs du livret de cheminée).
// Une légende déjà là (« Côté commande ») est gardée devant ; une capture légendée sur la page du rapport garde sa légende.
export function annoterModele(modele, legendes) {
  if (!modele || !legendes || !Object.keys(legendes).length) return modele;
  const de = (url) => String(legendes[cheminPhoto(url)] || "").trim().replace(/\s*\n\s*/g, " · "); // une seule ligne sous la photo
  const completer = (x) => { const l = x.url && de(x.url); if (l) x.legende = x.legende ? x.legende + " — " + l : l; return !!l; };
  const blocs = [...(modele.blocs || []), ...(modele.chapitres || []).flatMap((c) => c.blocs)];
  const page = modele.couverture; // photo de la page de garde
  if (page && page.photo && de(page.photo)) page.legende = de(page.photo);
  blocs.forEach((b) => {
    if (b.statique) return;
    if (b.url) { if (!(b.t === "capture" && b.legende)) completer(b); return; }
    if (b.items) { let ajout = false; b.items.forEach((it) => { if (completer(it)) ajout = true; }); if (ajout && b.t === "rang") b.legendes = true; }
  });
  return modele;
}
