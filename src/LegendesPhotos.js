// Fenêtre « Commentaire de la photo », ouverte après chaque photo ajoutée à une fiche (demande du 30/12/2026), et mémoire des commentaires
// d'une fiche. Voir legendes.js pour le rangement. Chaque page qui ajoute ou montre des photos appelle useLegendes puis pose :
//   <LegendesCtx.Provider value={legendes}> … <FenetreLegende L={legendes}/> </LegendesCtx.Provider>
import React, {createContext, useCallback, useEffect, useRef, useState} from "react";
import {createPortal} from "react-dom";
import {db} from "./supabase";
import {PREFIXE_LEGENDE, cheminPhoto, legendesDe} from "./legendes";

export const LegendesCtx = createContext(null);

async function ecrire(table, ficheId, chemin, texte) {
  const cle = PREFIXE_LEGENDE + chemin;
  if (texte) await db.upsert(table, {fiche_id: ficheId, champ_id: cle, valeur: texte}, "fiche_id,champ_id");
  else await db.del(table, "?fiche_id=eq." + ficheId + "&champ_id=eq." + encodeURIComponent(cle));
}

// table : « fiche_valeurs » (atelier) ou « fiches_chantier_valeurs » ; ficheId vide = fiche pas encore créée (les commentaires attendent)
export function useLegendes(table, ficheId) {
  const [textes, setTextes] = useState({});
  const [file, setFile] = useState([]); // photos en attente d'un commentaire : {photo, modifier}
  const attente = useRef({});
  // écrit les commentaires saisis avant la création de la fiche (appelé aussi à l'enregistrement, au cas où la page se ferme aussitôt)
  const rattacher = useCallback((fid) => {
    const aEcrire = attente.current; attente.current = {};
    Object.keys(aEcrire).forEach((c) => ecrire(table, fid, c, aEcrire[c]).catch(() => window.alert("Le commentaire d'une photo n'a pas pu être enregistré : retouchez la photo pour le ressaisir.")));
  }, [table]);
  useEffect(() => {
    if (!ficheId) return undefined;
    let vivant = true;
    rattacher(ficheId);
    Promise.resolve(db.get(table, "?fiche_id=eq." + ficheId + "&champ_id=like." + PREFIXE_LEGENDE + "*")).then((rows) => {
      if (!vivant || !Array.isArray(rows)) return;
      const v = {}; rows.forEach((r) => { v[r.champ_id] = r.valeur; });
      setTextes((p) => ({...legendesDe(v), ...p})); // ce qui vient d'être saisi l'emporte sur la lecture
    }).catch(() => {});
    return () => { vivant = false; };
  }, [table, ficheId, rattacher]);
  const de = useCallback((p) => textes[cheminPhoto(p)] || "", [textes]);
  const poser = useCallback(async (p, texte) => {
    const chemin = cheminPhoto(p), t = String(texte || "").trim();
    if (ficheId) await ecrire(table, ficheId, chemin, t);
    else if (t) attente.current[chemin] = t;
    else delete attente.current[chemin];
    setTextes((avant) => ({...avant, [chemin]: t}));
  }, [table, ficheId]);
  const demander = useCallback((photo, modifier) => setFile((f) => [...f, {photo, modifier: !!modifier}]), []);
  const suivante = useCallback(() => setFile((f) => f.slice(1)), []);
  return {textes, de, poser, demander, suivante, file, rattacher};
}

// Dictee : bouton micro de l'application (facultatif, le clavier de la tablette a le sien)
export function FenetreLegende({L, Dictee}) {
  const entree = L.file[0];
  const [texte, setTexte] = useState("");
  const [occupe, setOccupe] = useState(false);
  const [erreur, setErreur] = useState("");
  useEffect(() => { setTexte(entree && entree.modifier ? L.de(entree.photo) : ""); setErreur(""); }, [entree]);
  if (!entree) return null;
  const p = entree.photo;
  async function valider(t) {
    if (occupe) return;
    setOccupe(true); setErreur("");
    try {
      if (t.trim() !== L.de(p)) await L.poser(p, t);
      L.suivante();
    } catch (e) { setErreur("Le commentaire n'a pas pu être enregistré (connexion ?). La photo, elle, est bien sur la fiche."); }
    setOccupe(false);
  }
  const passer = () => (entree.modifier || erreur ? L.suivante() : valider(""));
  const bouton = {borderRadius: 8, padding: "11px 16px", minHeight: 44, fontSize: 14, fontWeight: 700, cursor: "pointer", flex: "1 1 140px"};
  // les clics ne remontent pas à la zone de photos qui a ouvert la fenêtre
  const arret = (e) => e.stopPropagation();
  return createPortal(
    <div role="dialog" aria-modal="true" aria-label="Commentaire de la photo" onClick={arret} onDrop={(e) => { e.preventDefault(); e.stopPropagation(); }} onDragOver={(e) => e.preventDefault()}
      onKeyDown={(e) => { if (e.key === "Escape") passer(); }}
      style={{position: "fixed", inset: 0, background: "rgba(0,0,0,0.75)", zIndex: 1100, display: "flex", overflowY: "auto", padding: 12, boxSizing: "border-box"}}>
      <div style={{background: "#fff", borderRadius: 12, padding: 14, width: "100%", maxWidth: 460, margin: "auto", boxSizing: "border-box"}}>
        <p style={{margin: "0 0 8px", fontSize: 15, fontWeight: 800, color: "#1F2937"}}>💬 Commentaire de la photo{L.file.length > 1 ? " (encore " + (L.file.length - 1) + " après)" : ""}</p>
        <img src={p.url} alt="" style={{display: "block", maxWidth: "100%", maxHeight: "34vh", margin: "0 auto 8px", borderRadius: 8, objectFit: "contain"}}/>
        <p style={{margin: "0 0 6px", fontSize: 12, color: "#6B7280"}}>{p.categorie_nom ? p.categorie_nom + " · " : ""}imprimé en légende sous la photo dans le rapport</p>
        <div style={{display: "flex", gap: 6, alignItems: "flex-start"}}>
          <textarea value={texte} onChange={(e) => setTexte(e.target.value)} aria-label="Commentaire de la photo" placeholder="Ex. : roulement grippé, traces de chauffe…" rows={3}
            style={{flex: 1, minWidth: 0, boxSizing: "border-box", border: "1.5px solid #D1D5DB", borderRadius: 8, padding: 10, fontSize: 16, fontFamily: "inherit", resize: "vertical"}}/>
          {Dictee && <Dictee onTexte={(t) => setTexte((avant) => (avant ? avant + " " + t : t))}/>}
        </div>
        {erreur && <p style={{fontSize: 12, color: "#D73A49", margin: "6px 0 0"}}>{erreur}</p>}
        <div style={{display: "flex", gap: 8, flexWrap: "wrap", marginTop: 10}}>
          <button type="button" disabled={occupe} onClick={() => valider(texte)} style={{...bouton, border: "none", background: "#1B4F8A", color: "#fff"}}>{occupe ? "…" : "✅ Enregistrer"}</button>
          <button type="button" disabled={occupe} onClick={passer} style={{...bouton, border: "1.5px solid #D1D5DB", background: "#fff", color: "#374151"}}>{entree.modifier ? "Annuler" : erreur ? "Fermer" : "Sans commentaire"}</button>
        </div>
      </div>
    </div>, document.body);
}
