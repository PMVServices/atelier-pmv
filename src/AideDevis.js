// Fenêtre « 🧾 Aide au devis » (demande du 28/12/2026) : ouverte depuis une carte du Planning ou le bas d'une fiche atelier (administrateur et commercial).
// Le contenu et la mise en page sont dans aideDevisCalcul.js, la recherche dans Google Agenda dans googleAgenda.js. Lecture seule : rien n'est enregistré dans la base ni dans Google.
import React, {useState, useEffect, useRef} from "react";
import {db} from "./supabase";
import {estConnecte, connecter, lireClientId, chercherEvenements} from "./googleAgenda";
import {lirePieces} from "./suiviPieces";
import {lancerImpression, telechargerHtml} from "./pdfUtils";
import {preparerAide, htmlAideDevis, compterTemps, termesDE} from "./aideDevisCalcul";

const BLEU = "#1B4F8A";
const BARRE = {background: "rgba(255,255,255,0.15)", color: "#fff", border: "none", padding: "8px 14px", borderRadius: 6, fontSize: 14, fontWeight: 600, cursor: "pointer", minHeight: 44};
const BTN = {background: BLEU, color: "#fff", border: "none", borderRadius: 8, padding: "8px 14px", fontWeight: 700, fontSize: 13, cursor: "pointer", minHeight: 40};
const CLE_HORS = "pmv_aide_devis_hors"; // agendas décochés, retenus sur l'appareil
const lireHors = () => { try { const l = JSON.parse(localStorage.getItem(CLE_HORS) || "[]"); return Array.isArray(l) ? l : []; } catch (e) { return []; } };

export default function AideDevis({fiche, charger, modele, detecter, onFermer}) {
  const [donnees, setDonnees] = useState(null);       // contenu tiré de la fiche
  const [erreurFiche, setErreurFiche] = useState("");
  const [autres, setAutres] = useState(0);            // autres fiches du même N° de DE
  const [clientId, setClientId] = useState(null);     // null : lecture en cours ; "" : pas réglé
  const [connecte, setConnecte] = useState(estConnecte());
  const [agenda, setAgenda] = useState(null);         // résultat de la recherche Google
  const [recherche, setRecherche] = useState(false);
  const [erreur, setErreur] = useState("");
  const [hors, setHors] = useState(lireHors);
  const vivant = useRef(true);
  const de = String(fiche.de || "").trim();
  const termes = termesDE(de);

  useEffect(() => {
    vivant.current = true;
    const avant = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { vivant.current = false; document.body.style.overflow = avant; };
  }, []);

  useEffect(() => {
    (async () => {
      try {
        const lire = async (table, filtre) => { const r = await db.get(table, filtre); return Array.isArray(r) ? r : []; };
        const [f, pieces, demandes, memes] = await Promise.all([
          charger(),
          fiche.id ? lirePieces(fiche.id) : Promise.resolve([]),
          termes.length ? lire("demandes_materiel", "?chantier=eq." + encodeURIComponent(de)) : Promise.resolve([]),
          termes.length ? lire("fiches", "?de=eq." + encodeURIComponent(de) + "&select=id") : Promise.resolve([]),
        ]);
        const v = f.valeurs || {};
        const m = modele(v);
        const aide = preparerAide({valeurs: v, champs: m.champs, etapes: m.etapes, type: fiche.type, enregistrees: pieces, detectees: detecter(v, fiche.type), demandes, commentaires: f.commentaires});
        if (!vivant.current) return;
        setDonnees({aide, client: v.client || fiche.client || ""});
        setAutres(memes.filter((x) => String(x.id) !== String(fiche.id)).length);
      } catch (e) { if (vivant.current) setErreurFiche("Lecture de la fiche impossible : " + e.message); }
    })();
    lireClientId().then((i) => { if (vivant.current) setClientId(i); });
  }, []);

  async function chercher() {
    if (!termes.length) return;
    setRecherche(true); setErreur("");
    try {
      const r = await chercherEvenements(termes);
      if (vivant.current) setAgenda(r);
    } catch (e) {
      if (!vivant.current) return;
      setErreur(e.message);
      if (e.statut === 401) setConnecte(false);
    }
    if (vivant.current) setRecherche(false);
  }
  // déjà connecté à Google (depuis le Planning ou une fiche précédente) : l'agenda est lu tout de suite
  useEffect(() => { if (connecte) chercher(); }, [connecte]);
  async function seConnecter() {
    setErreur("");
    try { await connecter(clientId); if (vivant.current) setConnecte(true); }
    catch (e) { if (vivant.current) setErreur(e.message); }
  }
  function cocher(id) {
    const l = hors.includes(id) ? hors.filter((x) => x !== id) : [...hors, id];
    setHors(l);
    try { localStorage.setItem(CLE_HORS, JSON.stringify(l)); } catch (e) { /* choix non retenu */ }
  }

  const temps = agenda ? {...compterTemps(agenda.evenements, {de, hors}), agendasNonLus: agenda.agendasNonLus} : null;
  const attente = !termes.length ? "Pas de N° de DE sur cette fiche : le temps ne peut pas être compté."
    : recherche ? "Lecture de Google Agenda en cours…"
      : "Connectez-vous à Google (bouton en haut) pour compter le temps passé.";
  const noteDE = autres ? "Temps de tout le " + de + " : ce numéro a " + (autres + 1) + " fiches." : "";
  const html = donnees ? htmlAideDevis({de, client: donnees.client, aide: donnees.aide, temps, attente, noteDE}) : "";

  return (<div role="dialog" aria-label="Aide au devis" style={{position: "fixed", inset: 0, background: "#fff", zIndex: 460, display: "flex", flexDirection: "column"}}>
    <div style={{background: BLEU, color: "#fff", padding: "8px 12px", display: "flex", alignItems: "center", flexWrap: "wrap", gap: 8, flexShrink: 0}}>
      <b style={{flex: "1 1 160px", minWidth: 0, fontSize: 15, overflowWrap: "anywhere"}}>🧾 Aide au devis {de}</b>
      <button type="button" disabled={!html} onClick={() => lancerImpression(html)} style={{...BARRE, opacity: html ? 1 : .5}}>🖨 Imprimer</button>
      <button type="button" disabled={!html} onClick={() => telechargerHtml(html, "Aide_devis_" + (de || "sans_de"))} style={{...BARRE, opacity: html ? 1 : .5}}>⬇ Télécharger</button>
      <button type="button" onClick={onFermer} style={BARRE}>✕ Fermer</button>
    </div>
    <div style={{background: "#F8F9FA", borderBottom: "1px solid #E2E6EA", padding: "8px 12px", display: "flex", alignItems: "center", flexWrap: "wrap", gap: "6px 14px", flexShrink: 0, maxHeight: "30vh", overflowY: "auto", fontSize: 13}}>
      {clientId === "" && <span>Google Agenda n'est pas encore relié : à régler une fois depuis le Planning (« Programmer »).</span>}
      {!!clientId && !connecte && termes.length > 0 && <button type="button" onClick={seConnecter} style={BTN}>Se connecter à Google (temps passé)</button>}
      {connecte && termes.length > 0 && <button type="button" disabled={recherche} onClick={chercher} style={{...BTN, opacity: recherche ? .6 : 1}}>{recherche ? "⏳ Lecture de l'agenda…" : "🔄 Relire l'agenda"}</button>}
      {temps && temps.agendas.length > 0 && <>
        <span style={{color: "#6B7280"}}>Compter :</span>
        {temps.agendas.map((a) => <label key={a.id} style={{display: "inline-flex", alignItems: "center", gap: 5, cursor: "pointer"}}>
          <input type="checkbox" checked={!a.hors} onChange={() => cocher(a.id)}/>{a.nom}
        </label>)}
      </>}
      {erreur && <span role="alert" style={{color: "#B42318", flex: "1 1 220px", minWidth: 0, overflowWrap: "anywhere"}}>{erreur}</span>}
    </div>
    {erreurFiche ? <div role="alert" style={{padding: 16, color: "#B42318"}}>{erreurFiche}</div>
      : !html ? <div style={{padding: 16, color: "#6B7280"}}>Préparation de la fiche…</div>
        : <iframe title="Fiche d'aide au devis" sandbox="" srcDoc={html} style={{flex: 1, border: "none", width: "100%", background: "#fff", minHeight: 0}}/>}
  </div>);
}
