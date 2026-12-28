import React from "react";
import {attendue, FICHES_CLOSES} from "./suiviPieces";

// Pièces des fiches atelier en lecture seule, sur la page Matériel du technicien (« Mes demandes »).
// La réception se note côté bureau : Matériel → À recevoir (VueMateriel.js).
const BLEU = "#1B4F8A";
const CARTE = {background: "#fff", border: "1px solid #E2E6EA", borderRadius: 12, overflow: "hidden"};
const LIGNE = {display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8, padding: "10px 14px", borderTop: "1px solid #EEF1F5"};
const NOM = {flex: "1 1 170px", minWidth: 0, overflowWrap: "anywhere"};
const jourMois = (iso) => { const d = new Date(iso); return isNaN(d.getTime()) ? "" : d.toLocaleDateString("fr-FR", {day: "2-digit", month: "2-digit"}); };
const RECENT = 10 * 86400000;
const fichesCloses = (fiches) => new Set((fiches || []).filter((f) => FICHES_CLOSES.includes(f.statut_chantier)).map((f) => f.id));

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
