import React, {useState, useEffect, useCallback} from "react";
import {SUPA_URL, H} from "./supabase";
import {attendue, FICHES_CLOSES} from "./suiviPieces";

// Onglet Matériel → « En commande » (demande du 24/12/2026) : ce qui a été commandé et n'est pas encore arrivé, à cocher « Reçu ».
// Recevoir une pièce ne touche jamais au stock. Les pièces des fiches terminées ou abandonnées n'y sont pas.
const BLEU = "#1B4F8A";
const CARTE = {background: "#fff", border: "1px solid #E2E6EA", borderRadius: 12, overflow: "hidden"};
const ENTETE = {background: "#F8F9FA", padding: "10px 14px", display: "flex", flexWrap: "wrap", alignItems: "center", gap: "4px 12px"};
const LIGNE = {display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8, padding: "10px 14px", borderTop: "1px solid #EEF1F5"};
const NOM = {flex: "1 1 170px", minWidth: 0, overflowWrap: "anywhere"};
const BTN = {background: "#22863A", color: "#fff", border: "none", borderRadius: 8, padding: "9px 16px", fontWeight: 700, fontSize: 13, cursor: "pointer"};
const BTN_O = {background: "#fff", color: "#4B5563", border: "1.5px solid #D1D5DB", borderRadius: 8, padding: "7px 12px", fontWeight: 600, fontSize: 12, cursor: "pointer"};
const VIDE = {textAlign: "center", padding: 30, color: "#9CA3AF", background: "#fff", borderRadius: 10, border: "1px dashed #D1D5DB"};
const jourMois = (iso) => { const d = new Date(iso); return isNaN(d.getTime()) ? "" : d.toLocaleDateString("fr-FR", {day: "2-digit", month: "2-digit"}); };
const RECENT = 10 * 86400000;

const fichesCloses = (fiches) => new Set((fiches || []).filter((f) => FICHES_CLOSES.includes(f.statut_chantier)).map((f) => f.id));
export function piecesAttendues(pieces, fiches) {
  const closes = fichesCloses(fiches);
  return (pieces || []).filter((p) => attendue(p) && !closes.has(p.fiche_id));
}

// lignes des demandes de matériel déjà commandées (« commande ») ou reçues (« recu »)
export function useDemandesCommandees() {
  const [rows, setRows] = useState([]);
  const charger = useCallback(async () => {
    try {
      const r = await fetch(SUPA_URL + "/rest/v1/demandes_materiel?statut=in.(commande,recu)&order=date_commande.desc&limit=300", {headers: H});
      const d = await r.json();
      if (Array.isArray(d)) setRows(d);
    } catch (e) { /* hors ligne : la dernière liste reste affichée */ }
  }, []);
  useEffect(() => {
    charger();
    const t = setInterval(charger, 30000);
    window.addEventListener("focus", charger);
    return () => { clearInterval(t); window.removeEventListener("focus", charger); };
  }, [charger]);
  return [rows, charger];
}

// pièces des fiches atelier, en lecture seule (page Matériel du technicien)
export function PiecesDesFiches({pieces, fiches}) {
  const closes = fichesCloses(fiches);
  const liste = (pieces || []).filter((p) => !closes.has(p.fiche_id) && (!p.statut || p.statut === "A_recommander" || attendue(p) || (p.statut === "Recu" && Date.now() - new Date(p.updated_at).getTime() < RECENT)));
  if (!liste.length) return null;
  const etat = (p) => p.statut === "Recu" ? {lib: "✅ Reçue le " + jourMois(p.updated_at), fond: "#E9F6EC", coul: "#22863A"}
    : attendue(p) ? {lib: "📦 En commande", fond: "#EEF4FF", coul: BLEU} : {lib: "⏳ À commander", fond: "#FFF8E1", coul: "#8A4B00"};
  return (<div style={{marginTop: 22}}>
    <h3 style={{fontSize: 16, margin: "0 0 4px"}}>Pièces des fiches atelier</h3>
    <p style={{fontSize: 12, color: "#6B7280", margin: "0 0 10px"}}>Toutes les fiches : ce qui reste à commander, ce qui est attendu et ce qui vient d'arriver.</p>
    <div style={CARTE}>
      {liste.map((p) => { const e = etat(p); return (<div key={p.id} style={LIGNE}>
        <span style={NOM}><b style={{color: BLEU}}>{p.de || "Sans N° DE"}</b> · {p.designation}{p.reference ? " — " + p.reference : ""}</span>
        <span style={{fontSize: 12, fontWeight: 700, padding: "3px 10px", borderRadius: 20, whiteSpace: "nowrap", background: e.fond, color: e.coul}}>{e.lib}</span>
      </div>); })}
    </div>
  </div>);
}

export default function VueReception({pieces, fiches, demandes, onPiece, onDemande}) {
  const [occupe, setOccupe] = useState(false);
  const [erreur, setErreur] = useState(null);
  const [voirRecus, setVoirRecus] = useState(false);

  async function changer(actions) {
    setOccupe(true); setErreur(null);
    let ok = true;
    for (const a of actions) ok = (await a()) && ok;
    if (!ok) setErreur("L'action n'a pas abouti (connexion ?). Réessayez.");
    setOccupe(false);
  }

  const attendues = piecesAttendues(pieces, fiches);
  const groupes = [];
  attendues.forEach((p) => {
    const k = p.fiche_id || p.de || "";
    let g = groupes.find((x) => x.cle === k);
    if (!g) { g = {cle: k, de: p.de, client: p.client, pieces: []}; groupes.push(g); }
    g.pieces.push(p);
  });
  const commandees = (demandes || []).filter((d) => d.statut === "commande");
  const piecesRecues = (pieces || []).filter((p) => p.statut === "Recu" && Date.now() - new Date(p.updated_at).getTime() < RECENT);
  const demandesRecues = (demandes || []).filter((d) => d.statut === "recu").slice(0, 10);
  const nbRecus = piecesRecues.length + demandesRecues.length;

  const bouton = (libelle, style, action, titre) => <button type="button" disabled={occupe} title={titre} aria-label={titre} onClick={action} style={{...style, opacity: occupe ? 0.6 : 1}}>{libelle}</button>;

  return (<div style={{display: "flex", flexDirection: "column", gap: 12}}>
    <p style={{fontSize: 12, color: "#6B7280", margin: 0}}>Touchez « Reçu » quand la pièce arrive. Quand toutes les pièces d'une fiche sont là, elle repasse « À remonter » sur le planning. Le stock n'est pas touché.</p>
    {erreur && <div role="alert" style={{background: "#FFF1F2", border: "1px solid #F4B4BC", color: "#B42318", borderRadius: 8, padding: "10px 12px", fontSize: 13}}>{erreur}</div>}
    {!groupes.length && !commandees.length && <div style={VIDE}>Rien en attente de réception.</div>}

    {groupes.map((g) => (<div key={g.cle} style={CARTE}>
      <div style={ENTETE}>
        <span style={{fontWeight: 700, color: BLEU}}>{g.de || "Sans N° DE"}</span>
        <span style={{fontSize: 12, color: "#6B7280", flex: "1 1 100px", minWidth: 0, overflowWrap: "anywhere"}}>Fiche atelier · {g.client || "—"}</span>
        {g.pieces.length > 1 && bouton("✓ Tout reçu (" + g.pieces.length + ")", BTN, () => changer(g.pieces.map((p) => () => onPiece(p.id, "Recu"))))}
      </div>
      {g.pieces.map((p) => (<div key={p.id} style={LIGNE}>
        <span style={NOM}><b>{p.designation}</b>{p.reference ? " — " + p.reference : ""}<span style={{display: "block", fontSize: 11, color: "#6B7280"}}>{p.statut === "Commande" ? "commandée le " + jourMois(p.updated_at) : "notée « déjà commandée » sur la fiche"}</span></span>
        {bouton("✓ Reçu", BTN, () => changer([() => onPiece(p.id, "Recu")]))}
        {bouton("↩", BTN_O, () => changer([() => onPiece(p.id, "A_recommander")]), "Remettre « à commander » : " + p.designation)}
      </div>))}
    </div>))}

    {commandees.length > 0 && <div style={CARTE}>
      <div style={ENTETE}><span style={{fontWeight: 700}}>Demandes de matériel</span></div>
      {commandees.map((d) => (<div key={d.id} style={LIGNE}>
        <span style={NOM}><b>{d.designation}</b> × {d.quantite}<span style={{display: "block", fontSize: 11, color: "#6B7280"}}>{[d.categorie, d.demandeur, d.chantier, d.date_commande ? "commandé le " + jourMois(d.date_commande) : ""].filter(Boolean).join(" · ")}</span></span>
        {bouton("✓ Reçu", BTN, () => changer([() => onDemande(d.id, {statut: "recu"})]))}
        {bouton("↩", BTN_O, () => changer([() => onDemande(d.id, {statut: "a_commander", date_commande: null})]), "Remettre « à commander » : " + d.designation)}
      </div>))}
    </div>}

    {nbRecus > 0 && <div>
      <button type="button" onClick={() => setVoirRecus(!voirRecus)} aria-expanded={voirRecus} style={BTN_O}>{voirRecus ? "Masquer" : "Voir"} les derniers reçus ({nbRecus})</button>
      {voirRecus && <div style={{...CARTE, marginTop: 8}}>
        {piecesRecues.map((p) => (<div key={p.id} style={LIGNE}>
          <span style={NOM}><b style={{color: BLEU}}>{p.de || "Sans N° DE"}</b> · {p.designation}{p.reference ? " — " + p.reference : ""}<span style={{display: "block", fontSize: 11, color: "#6B7280"}}>reçue le {jourMois(p.updated_at)}</span></span>
          {bouton("↩ Pas reçue", BTN_O, () => changer([() => onPiece(p.id, "Commande")]))}
        </div>))}
        {demandesRecues.map((d) => (<div key={d.id} style={LIGNE}>
          <span style={NOM}><b>{d.designation}</b> × {d.quantite}<span style={{display: "block", fontSize: 11, color: "#6B7280"}}>{[d.categorie, d.demandeur, d.chantier].filter(Boolean).join(" · ")}</span></span>
          {bouton("↩ Pas reçu", BTN_O, () => changer([() => onDemande(d.id, {statut: "commande"})]))}
        </div>))}
      </div>}
    </div>}
  </div>);
}
