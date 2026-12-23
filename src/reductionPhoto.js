// Photos réduites avant l'envoi (demande du 23/12/2026, à l'essai) : une photo JPEG est ramenée à 1800 pixels de grand côté,
// la taille à laquelle le rapport Word les réduisait déjà. Les captures PNG et les PDF partent sans changement.
// Pour revenir aux photos d'origine : REDUCTION_ACTIVE = false (les photos déjà envoyées restent réduites).
export const REDUCTION_ACTIVE = true;
const COTE_MAX = 1800, QUALITE = 0.82;

export async function reduirePhoto(fichier) {
  if (!REDUCTION_ACTIVE || !fichier || !/^image\/p?jpe?g$/i.test(fichier.type)) return fichier;
  let url = null;
  try {
    url = URL.createObjectURL(fichier);
    const img = await new Promise((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = ko; i.src = url; });
    const k = COTE_MAX / Math.max(img.naturalWidth, img.naturalHeight); // le navigateur tient compte du sens de la prise de vue
    if (!(k < 1)) return fichier;
    const c = document.createElement("canvas");
    c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
    const g = c.getContext("2d"); g.imageSmoothingQuality = "high"; g.drawImage(img, 0, 0, c.width, c.height);
    const reduite = await new Promise((ok) => c.toBlob(ok, "image/jpeg", QUALITE));
    return reduite && reduite.size < fichier.size ? reduite : fichier;
  } catch (e) {
    return fichier; // la photo part telle quelle plutôt que d'être perdue
  } finally {
    if (url) URL.revokeObjectURL(url);
  }
}
