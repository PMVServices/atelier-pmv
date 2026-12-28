import React, {useState, useEffect, useCallback} from "react";
import {SUPA_URL, H} from "./supabase";
import {FICHES_CLOSES} from "./suiviPieces";
import {assembler, dossiers, parFamille, ecriture, decisionFicheClose, attendueLigne, aRecevoirLigne, effetReception, SORTES, CHOIX, DECISIONS} from "./materiel";

// Onglet Matériel de l'administrateur (demande du 28/12/2026) : Général / À commander / À recevoir / Pris du stock / Ne pas renouveler / Traité,
// un dossier par N° DE, le matériel rangé par famille, une case « Traité » par pièce. Les règles (ce qui est montré) sont dans materiel.js.
const BLEU = "#1B4F8A";
const CARTE = {background: "#fff", border: "1px solid #E2E6EA", borderRadius: 12, overflow: "hidden"};
const BTN = {background: "#22863A", color: "#fff", border: "none", borderRadius: 8, padding: "9px 14px", minHeight: 40, fontWeight: 700, fontSize: 13, cursor: "pointer"};
const BTN_O = {background: "#fff", color: "#374151", border: "1.5px solid #D1D5DB", borderRadius: 8, padding: "8px 12px", minHeight: 40, fontWeight: 600, fontSize: 13, cursor: "pointer"};
const MONO = "ui-monospace,SFMono-Regular,Menlo,Consolas,monospace";
const VIDE = {textAlign: "center", padding: 34, color: "#9CA3AF", background: "#fff", borderRadius: 10, border: "1px dashed #D1D5DB"};
const ONGLETS = [["general", "Général"], ["commander", "À commander"], ["recevoir", "À recevoir"], ["stock", "Pris du stock"], ["nonrenouv", "Ne pas renouveler"], ["traite", "Traité"], ["fournisseurs", "📁 Fournisseurs"]];
const ANCIEN = 30 * 86400000;
const jourMois = (iso) => { const d = new Date(iso); return isNaN(d.getTime()) ? "" : d.toLocaleDateString("fr-FR", {day: "2-digit", month: "2-digit"}); };
const sans = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
const RAISONS = {devis: "en attente de devis", sansreponse: "sans réponse à « devis nécessaire ? »", close: "sur des fiches terminées ou abandonnées"};
const pluriel = (n, mot) => n + " " + mot + (n > 1 ? "s" : "");

// toutes les demandes de matériel, commandées et reçues comprises (la liste « à commander » seule ne suffit pas à « Traité »)
export function useToutesDemandes() {
  const [rows, setRows] = useState([]);
  const charger = useCallback(async () => {
    try {
      const r = await fetch(SUPA_URL + "/rest/v1/demandes_materiel?order=created_at.desc&limit=1000", {headers: H});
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

export default function VueMateriel({pieces, fiches, infos, demandes, estSuivie, urgenceDe, colonneDe, onPiece, onDemande, onSupprimerDemande, fournisseurs, pied}) {
  const [onglet, setOnglet] = useState(() => { try { const m = localStorage.getItem("pmv_materiel_vue"); return ONGLETS.some((o) => o[0] === m) ? m : "general"; } catch (e) { return "general"; } });
  const [rech, setRech] = useState("");
  const [ouverts, setOuverts] = useState(() => new Set());
  const [choix, setChoix] = useState(null);       // ligne dont on a coché « Traité » : on demande ce qui a été fait
  const [aSupprimer, setASupprimer] = useState(null);
  const [voirMasquees, setVoirMasquees] = useState(false);
  const [voirAnciennes, setVoirAnciennes] = useState(false);
  const [rangement, setRangement] = useState(false);
  const [occupe, setOccupe] = useState(false);
  const [erreur, setErreur] = useState(null);
  const choisirOnglet = (v) => { setOnglet(v); setChoix(null); setASupprimer(null); try { localStorage.setItem("pmv_materiel_vue", v); } catch (e) { /* mémorisation facultative */ } };

  const lignes = assembler(pieces, demandes, fiches, infos, estSuivie);
  const aTraiter = lignes.filter((l) => !l.decision && !l.masque);
  const masquees = lignes.filter((l) => l.masque);
  const traitees = lignes.filter((l) => l.decision);
  const nonRenouv = lignes.filter((l) => l.sorte === "nonrenouv" && !l.masque);
  const aRecevoir = traitees.filter(aRecevoirLigne);
  const finies = traitees.filter((l) => !aRecevoirLigne(l));
  const stockAttendu = finies.filter((l) => attendueLigne(l) && !FICHES_CLOSES.includes(l.statutFiche));
  const fermees = lignes.filter((l) => l.origine === "piece" && !l.decision && FICHES_CLOSES.includes(l.statutFiche));
  const nombre = {general: aTraiter.filter((l) => !l.info).length,commander: aTraiter.filter((l) => l.sorte === "commander").length, recevoir: aRecevoir.length, stock: aTraiter.filter((l) => l.sorte === "stock").length, nonrenouv: aTraiter.filter((l) => l.sorte === "nonrenouv").length, traite: stockAttendu.length};

  const recente = (l) => attendueLigne(l) || Date.now() - new Date(l.quand).getTime() < ANCIEN;
  const q = sans(rech).trim();
  const correspond = (l) => !q || [l.de, l.client, l.titre, l.detail, l.famille, l.technicien, l.commentaire].some((x) => sans(x).includes(q));
  let montrees = onglet === "traite" ? finies : onglet === "recevoir" ? aRecevoir : onglet === "nonrenouv" ? nonRenouv : onglet === "general" ? aTraiter : aTraiter.filter((l) => l.sorte === onglet);
  const nbAnciennes = onglet === "traite" && !q ? montrees.filter((l) => !recente(l)).length : 0;
  if (nbAnciennes && !voirAnciennes) montrees = montrees.filter(recente);
  montrees = montrees.filter(correspond);
  let liste = dossiers(montrees, urgenceDe);
  if (onglet === "traite") {
    const poids = (d) => (d.lignes.some(attendueLigne) ? 1 : 0), dernier = (d) => d.lignes.reduce((m, l) => (l.quand > m ? l.quand : m), "");
    liste = liste.sort((a, b) => poids(b) - poids(a) || dernier(b).localeCompare(dernier(a)));
  }

  async function agir(actions) {
    setOccupe(true); setErreur(null);
    let rates = 0;
    for (const a of actions) if (!(await a())) rates++;
    if (rates) setErreur(actions.length > 1 ? rates + " ligne(s) n'ont pas pu être enregistrées (connexion ?). Réessayez." : "L'action n'a pas abouti (connexion ?). Rien n'a été modifié : réessayez.");
    setChoix(null); setOccupe(false);
  }
  const ecrire = (l, decision, options) => () => {
    const corps = ecriture(l, decision);
    return l.origine === "piece" ? onPiece(l.id, corps.statut, options) : onDemande(l.id, corps);
  };
  const basculer = (cle) => setOuverts((s) => { const n = new Set(s); if (n.has(cle)) n.delete(cle); else n.add(cle); return n; });

  const bouton = (libelle, style, action, titre) => <button type="button" disabled={occupe} title={titre} onClick={action} style={{...style, opacity: occupe ? 0.6 : 1}}>{libelle}</button>;
  const pastille = (texte, coul, fond, bord) => <span style={{fontSize: 11, fontWeight: 700, color: coul, background: fond, border: "1px solid " + bord, borderRadius: 20, padding: "2px 9px", whiteSpace: "nowrap"}}>{texte}</span>;

  function ligneUI(l) {
    const s = SORTES[l.sorte], ouvert = choix === l.cle, traitee = !!l.decision;
    return (<div key={l.cle} style={{borderTop: "1px solid #EEF1F5", padding: "9px 14px"}}>
      <div style={{display: "flex", flexWrap: "wrap", alignItems: "center", gap: "6px 12px"}}>
        <div style={{flex: "1 1 170px", minWidth: 0}}>
          <div style={{overflowWrap: "anywhere"}}><b style={{fontFamily: MONO, fontSize: 15}}>{l.titre}</b>{l.quantite > 1 && <b> × {l.quantite}</b>}{l.detail && <span style={{fontSize: 12, color: "#6B7280"}}> {l.detail}</span>}</div>
          <div style={{display: "flex", flexWrap: "wrap", alignItems: "center", gap: "4px 8px", marginTop: 3, fontSize: 12, color: "#6B7280"}}>
            {(onglet === "general" || (onglet === "traite" && l.sorte !== "commander")) && pastille(s.lib, s.coul, s.fond, s.bord)}
            {l.technicien && <span>👷 {l.technicien}</span>}
            {l.incomplete && pastille("⚠ référence incomplète", "#B42318", "#FFF1F2", "#F4B4BC")}
            {traitee && <span style={{fontWeight: 700, color: "#374151"}}>{DECISIONS[l.decision]} {jourMois(l.quand)}</span>}
            {l.commentaire && <span style={{fontStyle: "italic", overflowWrap: "anywhere"}}>{l.commentaire}</span>}
          </div>
        </div>
        <div style={{display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8, marginLeft: "auto"}}>
          {attendueLigne(l) && bouton("✓ Reçu", BTN, () => agir([ecrire(l, "recu")]))}
          {l.decision === "recu" && bouton("↩ Pas reçue", BTN_O, () => agir([ecrire(l, "pasRecue")]))}
          {l.info ? <span style={{fontSize: 12, color: "#6B7280", minHeight: 40, display: "flex", alignItems: "center"}} title="Le stock dit quoi recommander : rien à cocher">ℹ️ Pour info</span>
            : <label style={{display: "flex", alignItems: "center", gap: 6, minHeight: 40, fontSize: 13, fontWeight: 600, cursor: "pointer"}}>
              <input type="checkbox" checked={traitee || ouvert} disabled={occupe} onChange={() => { if (traitee) agir([ecrire(l, "annuler")]); else setChoix(ouvert ? null : l.cle); }} aria-label={"Traité : " + l.titre + " " + l.detail} style={{width: 22, height: 22, margin: 0}}/>
              Traité
            </label>}
          {l.origine === "demande" && !traitee && <button type="button" disabled={occupe} onClick={() => setASupprimer(aSupprimer === l.cle ? null : l.cle)} aria-label={"Supprimer la demande " + l.titre} style={{...BTN_O, color: "#6B7280", padding: "8px 11px"}}>✕</button>}
        </div>
      </div>
      {ouvert && !traitee && <div role="group" aria-label="Qu'avez-vous fait ?" style={{display: "flex", flexWrap: "wrap", gap: 8, justifyContent: "flex-end", marginTop: 8}}>
        {CHOIX[l.sorte].map(([code, lib], i) => <React.Fragment key={code}>{bouton(lib, i ? BTN_O : {...BTN, background: BLEU}, () => agir([ecrire(l, code)]))}</React.Fragment>)}
      </div>}
      {aSupprimer === l.cle && <div style={{display: "flex", flexWrap: "wrap", gap: 8, justifyContent: "flex-end", alignItems: "center", marginTop: 8, fontSize: 13}}>
        <span>Supprimer cette demande ?</span>
        {bouton("Supprimer", {...BTN, background: "#D73A49"}, () => { setASupprimer(null); agir([() => onSupprimerDemande(l.id)]); })}
        {bouton("Annuler", BTN_O, () => setASupprimer(null))}
      </div>}
    </div>);
  }

  function dossierUI(d) {
    const cle = onglet + ":" + d.cle, ouvert = !!q || ouverts.has(cle) || liste.length === 1;
    const u = d.urgence, forte = u && (u.id === "urgent" || u.id === "rapide");
    const attendues = d.lignes.filter(attendueLigne);
    // « À recevoir » : où en est la fiche sur le planning, et ce qui l'empêchera de passer « À remonter »
    const suites = onglet !== "recevoir" ? [] : [...new Set(d.lignes.filter((l) => l.origine === "piece").map((l) => l.ficheId))].map((id) => {
      const colonne = colonneDe(id);
      return colonne && {id, lib: colonne.lib, ...effetReception(id, lignes, colonne.id, infos && infos[id])};
    }).filter(Boolean);
    const compte = onglet === "traite"
      ? [attendues.length ? "📦 " + attendues.length + " à recevoir" : "", pluriel(d.lignes.length, "traitée")].filter(Boolean)
      : onglet === "recevoir" ? ["📦 " + attendues.length + " à recevoir", ...suites.map((s) => "Planning : " + s.lib)]
      : Object.keys(SORTES).map((k) => { const n = d.lignes.filter((l) => l.sorte === k && !l.decision).length; return n ? n + " " + SORTES[k].lib.toLowerCase() : ""; }).filter(Boolean);
    if (onglet === "nonrenouv") { const n = d.lignes.filter((l) => l.decision).length; if (n) compte.push(pluriel(n, "traitée")); }
    return (<div key={cle} data-dossier={d.cle || "sans"} style={{...CARTE, borderColor: forte ? u.color : "#E2E6EA", borderLeft: "6px solid " + (u ? u.color : "#D1D5DB")}}>
      <button type="button" onClick={() => basculer(cle)} aria-expanded={ouvert} style={{display: "block", width: "100%", textAlign: "left", background: forte ? u.bg : "#F8F9FA", border: 0, padding: "10px 14px", cursor: "pointer", fontFamily: "inherit"}}>
        <span style={{display: "flex", alignItems: "baseline", gap: 10}}>
          <span style={{fontWeight: 800, fontSize: 16, color: BLEU, whiteSpace: "nowrap"}}>{ouvert ? "📂" : "📁"} {d.de || "Sans N° DE"}</span>
          <span style={{flex: 1, fontSize: 13, color: "#4B5563", overflowWrap: "anywhere", minWidth: 0}}>{d.clients.join(", ")}</span>
          <span style={{color: "#9CA3AF"}}>{ouvert ? "▾" : "▸"}</span>
        </span>
        <span style={{display: "flex", flexWrap: "wrap", gap: "2px 12px", marginTop: 3, fontSize: 12, color: "#4B5563"}}>
          {u && <span style={{fontWeight: 700, color: u.color}}>{forte ? u.label + " · " : ""}{u.texte}</span>}
          {d.techniciens.length > 0 && <span>👷 {d.techniciens.join(", ")}</span>}
          <span style={{color: "#6B7280"}}>{compte.join(" · ")}</span>
        </span>
      </button>
      {ouvert && <div>
        {suites.filter((s) => s.cause).map((s) => <div key={s.id} style={{margin: "8px 14px 0", background: "#FFF8E1", border: "1px solid #F3D9A8", borderRadius: 8, padding: "7px 10px", fontSize: 12, color: "#8A4B00"}}>
          {s.cause === "reste" ? "Encore " + pluriel(s.reste, "pièce") + " à commander sur cette fiche : elle reste « En commande » tant que ce n'est pas réglé."
            : s.cause === "perron" ? "Pièce chez Perron : la fiche se déplace à la main sur le planning."
            : "La fiche est dans « " + s.lib + " » : la réception ne la déplace pas (seulement depuis « En commande »)."}
        </div>)}
        {(onglet === "traite" || onglet === "recevoir") && attendues.length > 1 && <div style={{display: "flex", justifyContent: "flex-end", padding: "8px 14px 0"}}>{bouton("✓ Tout reçu (" + attendues.length + ")", BTN, () => agir(attendues.map((l) => ecrire(l, "recu"))))}</div>}
        {parFamille(d.lignes).map(([fam, ls]) => (<div key={fam}>
          <div style={{padding: "7px 14px 3px", fontSize: 11, fontWeight: 800, color: "#6B7280", textTransform: "uppercase", letterSpacing: ".05em", borderTop: "1px solid #E2E6EA"}}>{fam}</div>
          {ls.map(ligneUI)}
        </div>))}
      </div>}
    </div>);
  }

  const comptesMasquees = Object.keys(RAISONS).map((r) => [r, masquees.filter((l) => l.masque === r).length]).filter((x) => x[1]);
  const avecInfoMasquees = onglet !== "traite" && onglet !== "recevoir" && onglet !== "fournisseurs" &&(comptesMasquees.length > 0 || fermees.length > 0);

  return (<div>
    <div role="tablist" aria-label="Vue du matériel" style={{display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(130px,1fr))", gap: 8, marginBottom: 12}}>
      {ONGLETS.map(([id, lib]) => <button key={id} type="button" role="tab" aria-selected={onglet === id} onClick={() => choisirOnglet(id)} style={{padding: "6px 8px", minHeight: 44, borderRadius: 22, border: "1.5px solid " + (onglet === id ? BLEU : "#D1D5DB"), background: onglet === id ? BLEU : "#fff", color: onglet === id ? "#fff" : "#374151", fontSize: 14, fontWeight: 700, cursor: "pointer"}}>{lib}{nombre[id] ? (id === "traite" ? " · 📦 " + nombre[id] : " (" + nombre[id] + ")") : ""}</button>)}
    </div>
    {erreur && <div role="alert" style={{background: "#FFF1F2", border: "1px solid #F4B4BC", color: "#B42318", borderRadius: 8, padding: "10px 12px", fontSize: 13, marginBottom: 12}}>{erreur}</div>}

    {onglet === "fournisseurs" ? fournisseurs : <>
      <input type="search" value={rech} onChange={(e) => setRech(e.target.value)} placeholder="🔍 DE, client, référence, technicien…" aria-label="Chercher dans le matériel" style={{width: "100%", boxSizing: "border-box", padding: "10px 12px", borderRadius: 8, border: "1.5px solid #D1D5DB", fontSize: 15, marginBottom: 12, fontFamily: "inherit"}}/>
      {onglet === "recevoir" && aRecevoir.length > 0 && <p style={{fontSize: 12, color: "#6B7280", margin: "0 0 10px"}}>Les pièces commandées pour les travaux (pas le stock). Touchez « Reçu » quand elles arrivent : quand tout est là, la fiche passe de « En commande » à « À remonter ». Décocher « Traité » annule la commande.</p>}
      {onglet === "stock" && montrees.some((l) => l.info) && <p style={{fontSize: 12, color: "#6B7280", margin: "0 0 10px"}}>ℹ️ Les garnitures suivies par le stock sont là pour information : rien à cocher, c'est le stock (la douchette) qui dit quoi recommander.</p>}
      {onglet === "traite" && stockAttendu.length > 0 && <p style={{fontSize: 12, color: "#6B7280", margin: "0 0 10px"}}>📦 Renouvellements de stock commandés : touchez « Reçu » à l'arrivée. Ils ne déplacent aucune fiche.</p>}

      {avecInfoMasquees && <div style={{...CARTE, padding: "8px 14px", marginBottom: 12, fontSize: 13, color: "#4B5563"}}>
        <div style={{display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8}}>
          <span style={{flex: "1 1 200px", minWidth: 0}}>{comptesMasquees.length ? "Non affichées : " + comptesMasquees.map(([r, n]) => n + " " + RAISONS[r]).join(" · ") : "Des pièces de fiches terminées restent à traiter."}</span>
          {masquees.length > 0 && <button type="button" aria-expanded={voirMasquees} onClick={() => setVoirMasquees(!voirMasquees)} style={BTN_O}>{voirMasquees ? "Masquer" : "Voir"}</button>}
          {fermees.length > 0 && !rangement && bouton("🧹 Ranger les fiches terminées (" + fermees.length + ")", BTN_O, () => setRangement(true))}
        </div>
        {rangement && <div style={{marginTop: 8, background: "#FFF8E1", border: "1px solid #F3D9A8", borderRadius: 8, padding: "10px 12px"}}>
          <div>{fermees.length > 1 ? "Ces " + fermees.length + " pièces de fiches terminées ou abandonnées passent" : "Cette pièce d'une fiche terminée ou abandonnée passe"} dans « Traité » : à commander → « Pas commandée » ; prise du stock → « Renouvelée » (« Pas à renouveler » si la fiche est abandonnée). Vous pourrez décocher ensuite.</div>
          <div style={{display: "flex", gap: 8, marginTop: 8, flexWrap: "wrap"}}>
            {bouton(occupe ? "Enregistrement…" : "Oui, ranger", {...BTN, background: BLEU}, async () => { await agir(fermees.map((l) => ecrire(l, decisionFicheClose(l), {sansSuite: true}))); setRangement(false); })}
            {bouton("Annuler", BTN_O, () => setRangement(false))}
          </div>
        </div>}
        {voirMasquees && <div style={{marginTop: 8, maxHeight: 300, overflowY: "auto", borderTop: "1px solid #EEF1F5"}}>
          {masquees.map((l) => <div key={l.cle} style={{padding: "6px 0", borderBottom: "1px solid #EEF1F5", overflowWrap: "anywhere"}}><b style={{color: BLEU}}>{l.de || "Sans N° DE"}</b> · <span style={{fontFamily: MONO}}>{l.titre}</span> {l.detail} <span style={{fontSize: 12, color: "#9CA3AF"}}>— {RAISONS[l.masque]}</span></div>)}
        </div>}
      </div>}

      {liste.length === 0
        ? <div style={VIDE}>{q ? "Aucune ligne ne correspond." : onglet === "traite" ? "Rien de traité pour le moment." : onglet === "recevoir" ? "Rien à recevoir." : "Rien à traiter."}</div>
        : <div style={{display: "flex", flexDirection: "column", gap: 10}}>{liste.map(dossierUI)}</div>}
      {nbAnciennes > 0 && <button type="button" onClick={() => setVoirAnciennes(!voirAnciennes)} style={{...BTN_O, marginTop: 10}}>{voirAnciennes ? "Masquer" : "Voir"} les plus anciennes ({nbAnciennes})</button>}
      {onglet === "general" && pied && <div style={{marginTop: 18}}>{pied}</div>}
    </>}
  </div>);
}
