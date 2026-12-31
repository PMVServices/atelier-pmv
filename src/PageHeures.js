// Onglet « ⏱ Heures » (demande du 30/12/2026) : on tape un N° de DE et on lit le total d'heures, les heures par technicien et les événements de Google Agenda, jour par jour.
// Administrateur et commercial. Rien n'est écrit dans la base ; seule écriture dans Google : le bouton « gris anthracite », qui change la couleur des événements (31/12/2026).
// Même recherche et même calcul que l'« Aide au devis » (chercherEvenements, compterTemps), et mêmes agendas décochés : les deux écrans donnent le même total.
import React, {useState, useEffect, useRef} from "react";
import {estConnecte, connecter, lireClientId, chercherEvenements, colorerEvenement} from "./googleAgenda";
import {compterTemps, termesDE, texteHeures, LIB_ETAT} from "./aideDevisCalcul";
import {CLE_HORS, lireHors} from "./AideDevis";
import {numeroSaisi, aPasserEnGris, COULEUR_GRIS, parJour, libJour, horaire} from "./heuresChantier";

const BLEU = "#1B4F8A", GRIS = "#5B6472", ROUGE = "#B42318", ORANGE = "#B45309", ANTHRACITE = "#616161";
const CARTE = {background: "#fff", border: "1px solid #E2E6EA", borderRadius: 12, padding: "14px 16px", marginBottom: 12};
const TITRE = {margin: "0 0 8px", fontSize: 14, fontWeight: 800, color: BLEU, textTransform: "uppercase", letterSpacing: .4};

export default function PageHeures() {
  const [saisie, setSaisie] = useState("");
  const [resultat, setResultat] = useState(null);   // {de, evenements, agendasNonLus}
  const [clientId, setClientId] = useState(null);   // null : lecture en cours ; "" : pas réglé
  const [connecte, setConnecte] = useState(estConnecte());
  const [recherche, setRecherche] = useState(false);
  const [erreur, setErreur] = useState("");
  const [hors, setHors] = useState(lireHors);
  const [coloration, setColoration] = useState(false);
  const [bilan, setBilan] = useState(null);         // après le passage en gris : {faits, rates, erreur}
  const vivant = useRef(true);

  useEffect(() => {
    vivant.current = true;
    lireClientId().then((i) => { if (vivant.current) setClientId(i); });
    return () => { vivant.current = false; };
  }, []);

  async function chercher(e) {
    e.preventDefault();
    if (recherche) return;
    const de = numeroSaisi(saisie);
    if (!termesDE(de).length) { setErreur("Tapez un numéro de DE (ex. DE7544)."); return; }
    setSaisie(de); setErreur(""); setRecherche(true); setResultat(null); setBilan(null);
    try {
      // la fenêtre de connexion Google ne s'ouvre que depuis un clic : elle est demandée avant toute autre chose
      if (!estConnecte()) { await connecter(clientId); if (vivant.current) setConnecte(true); }
      const r = await chercherEvenements(termesDE(de));
      if (vivant.current) setResultat({de, ...r});
    } catch (err) {
      if (vivant.current) { setErreur(err.message); setConnecte(estConnecte()); }
    }
    if (vivant.current) setRecherche(false);
  }
  function cocher(id) {
    const l = hors.includes(id) ? hors.filter((x) => x !== id) : [...hors, id];
    setHors(l);
    try { localStorage.setItem(CLE_HORS, JSON.stringify(l)); } catch (e) { /* choix non retenu */ }
  }

  const temps = resultat ? compterTemps(resultat.evenements, {de: resultat.de, hors}) : null;
  const partages = temps ? temps.lignes.filter((l) => l.autresDE.length).length : 0;
  const aColorer = temps ? aPasserEnGris(temps.lignes) : [];
  const colorables = aColorer.filter((l) => l.modifiable);
  const bloques = aColorer.length - colorables.length;
  const dejaGris = !!temps && !aColorer.length && temps.lignes.some((l) => !l.hors && l.couleur === COULEUR_GRIS);
  const pret = !!clientId && !recherche && !coloration;

  // seule écriture dans Google Agenda : la couleur des événements passés de la liste, après confirmation
  async function passerEnGris() {
    if (coloration || !colorables.length) return;
    setColoration(true); setBilan(null);
    const faits = new Set();
    let rates = 0, message = "";
    try {
      if (!estConnecte()) { await connecter(clientId); if (vivant.current) setConnecte(true); }
      const n = colorables.length;
      if (!window.confirm("Passer " + n + (n > 1 ? " événements" : " événement") + " de " + resultat.de + " en gris anthracite dans Google Agenda ?\n\nLa couleur actuelle sera remplacée.")) {
        setColoration(false);
        return;
      }
      for (const l of colorables) {
        try { await colorerEvenement(l.agendaId, l.id, COULEUR_GRIS); faits.add(l.agendaId + "|" + l.id); }
        catch (err) { if (err.statut === 401) throw err; rates++; }
      }
    } catch (err) { message = err.message; }
    if (!vivant.current) return;
    setResultat((r) => r && {...r, evenements: r.evenements.map((x) => (faits.has(x.agendaId + "|" + x.id) ? {...x, couleur: COULEUR_GRIS} : x))});
    setBilan({faits: faits.size, rates, erreur: message});
    setConnecte(estConnecte()); setColoration(false);
  }

  return (<div style={{maxWidth: "var(--lp,900px)", margin: "0 auto", padding: "20px 16px", overflowWrap: "anywhere"}}>
    <h2 style={{fontSize: 20, fontWeight: 700, margin: "0 0 12px"}}>⏱ Heures par chantier</h2>
    <form onSubmit={chercher} style={{display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 12}}>
      <input type="text" value={saisie} onChange={(e) => setSaisie(e.target.value)} placeholder="N° de DE (ex. 7544)" aria-label="N° de DE" autoComplete="off"
        style={{flex: "1 1 180px", maxWidth: 320, minWidth: 0, minHeight: 44, padding: "8px 12px", borderRadius: 8, border: "1.5px solid #D1D5DB", fontSize: 18, boxSizing: "border-box"}}/>
      <button type="submit" disabled={!pret} style={{background: BLEU, color: "#fff", border: "none", borderRadius: 8, padding: "8px 18px", minHeight: 44, fontSize: 15, fontWeight: 700, cursor: pret ? "pointer" : "default", opacity: pret ? 1 : .6}}>
        {recherche ? "⏳ Lecture de l'agenda…" : connecte ? "🔎 Chercher" : "🔎 Se connecter à Google et chercher"}
      </button>
    </form>
    {clientId === "" && <div style={{...CARTE, color: GRIS}}>Google Agenda n'est pas encore relié : à régler une fois depuis le Planning (« Programmer dans l'agenda »).</div>}
    {erreur && <div role="alert" style={{color: ROUGE, fontSize: 15, marginBottom: 12}}>{erreur}</div>}
    {!temps && !recherche && !erreur && clientId !== "" && <div style={{fontSize: 14, color: GRIS}}>Tapez le numéro d'un devis : ses événements sont lus dans les agendas Google, un agenda par technicien.</div>}

    {temps && <>
      {resultat.agendasNonLus > 0 && <div style={{fontSize: 15, color: ORANGE, marginBottom: 12}}>⚠ {resultat.agendasNonLus} agenda(s) n'ont pas pu être lus : le total peut être incomplet.</div>}
      {!temps.lignes.length ? <div style={{...CARTE, fontSize: 17}}>Aucun événement avec le numéro {resultat.de}.</div>
        : <div style={{display: "flex", flexWrap: "wrap", gap: 12, alignItems: "flex-start"}}>
          <section style={{...CARTE, flex: "1 1 260px", maxWidth: "100%", minWidth: 0, boxSizing: "border-box"}}>
            <h3 style={TITRE}>{resultat.de}</h3>
            <div style={{fontSize: 40, fontWeight: 800, color: BLEU, lineHeight: 1.1}}>{texteHeures(temps.total)}</div>
            {temps.prevues > 0 && <div style={{fontSize: 14, color: GRIS}}>+ {texteHeures(temps.prevues)} prévu</div>}
            <div style={{marginTop: 10}}>
              {temps.agendas.map((a) => <label key={a.id} style={{display: "flex", alignItems: "center", gap: 10, minHeight: 44, cursor: "pointer", borderTop: "1px solid #EDF0F3", opacity: a.hors ? .5 : 1}}>
                <input type="checkbox" checked={!a.hors} onChange={() => cocher(a.id)} style={{width: 20, height: 20, flexShrink: 0}}/>
                <span style={{flex: 1, minWidth: 0, fontSize: 17}}>{a.nom}
                  {a.prevues > 0 && <span style={{fontSize: 13, color: GRIS, display: "block"}}>+ {texteHeures(a.prevues)} prévu</span>}
                  {a.nonComptes > 0 && <span style={{fontSize: 13, color: GRIS, display: "block"}}>{a.nonComptes} événement(s) non compté(s)</span>}
                </span>
                <b style={{fontSize: 19, whiteSpace: "nowrap"}}>{texteHeures(a.heures)}</b>
              </label>)}
            </div>
          </section>
          <section style={{...CARTE, flex: "3 1 420px", maxWidth: "100%", minWidth: 0, boxSizing: "border-box"}}>
            <h3 style={TITRE}>Événements ({temps.lignes.length})</h3>
            {colorables.length > 0 && <button type="button" onClick={passerEnGris} disabled={coloration}
              style={{background: ANTHRACITE, color: "#fff", border: "none", borderRadius: 8, padding: "8px 16px", minHeight: 44, maxWidth: "100%", marginBottom: 8, fontSize: 15, fontWeight: 700, cursor: coloration ? "default" : "pointer", opacity: coloration ? .6 : 1}}>
              {coloration ? "⏳ Changement de couleur…" : "🎨 Passer en gris anthracite (" + colorables.length + ")"}
            </button>}
            {dejaGris && <div style={{fontSize: 14, color: ANTHRACITE, fontWeight: 700, marginBottom: 6}}>✓ Événements passés déjà en gris anthracite.</div>}
            {bloques > 0 && <div style={{fontSize: 14, color: GRIS, marginBottom: 6}}>{bloques} événement(s) dans un agenda en lecture seule : couleur non modifiable avec ce compte Google.</div>}
            {bilan && <div role="status" style={{fontSize: 14, marginBottom: 6, color: bilan.rates || bilan.erreur ? ROUGE : ANTHRACITE}}>
              {(bilan.faits > 0 || !bilan.erreur) && bilan.faits + " événement(s) passé(s) en gris."}{bilan.rates > 0 && " " + bilan.rates + " refusé(s) par Google."}{bilan.erreur && " " + bilan.erreur}
            </div>}
            {partages > 0 && <div style={{fontSize: 14, color: ORANGE, marginBottom: 6}}>⚠ {partages > 1 ? partages + " événements portent aussi un autre numéro : leur temps est divisé" : "1 événement porte aussi un autre numéro : son temps est divisé"} entre les numéros.</div>}
            {parJour(temps.lignes).map((j) => <div key={j.jour} style={{borderTop: "1px solid #DDE2E8", paddingTop: 8, marginTop: 8}}>
              <div style={{fontSize: 15, fontWeight: 800, marginBottom: 2}}>{libJour(j.jour)}</div>
              {j.lignes.map((l) => {
                const autres = l.autresDE;
                const compte = l.etat === "compte" && !l.hors;
                const gris = l.couleur === COULEUR_GRIS;
                return (<div key={l.agendaId + l.id} style={{display: "flex", flexWrap: "wrap", alignItems: "baseline", gap: "0 12px", padding: "5px 0 5px 8px", borderLeft: "4px solid " + (gris ? ANTHRACITE : "transparent"), fontSize: 15, color: compte ? "inherit" : GRIS}} title={gris ? "En gris anthracite dans Google Agenda" : undefined}>
                  <span style={{minWidth: 105, whiteSpace: "nowrap", fontWeight: 600}}>{horaire(l)}</span>
                  <span style={{flex: "1 1 200px", minWidth: 0}}>{l.titre || "(sans titre)"}
                    {autres.length > 0 && <span style={{display: "block", fontSize: 13, color: ORANGE}}>{l.journee ? "porte aussi " : texteHeures(l.duree) + " partagées avec "}{autres.join(", ")}</span>}
                  </span>
                  <span style={{fontWeight: 700, color: compte ? BLEU : GRIS}}>{l.agenda}</span>
                  <span style={{minWidth: 62, textAlign: "right", whiteSpace: "nowrap"}}>{l.journee ? "—" : texteHeures(l.heures)}</span>
                  {(l.hors || LIB_ETAT[l.etat]) && <span style={{flexBasis: "100%", fontSize: 13, color: GRIS}}>{l.hors ? "agenda décoché, non compté" : LIB_ETAT[l.etat]}</span>}
                </div>);
              })}
            </div>)}
          </section>
        </div>}
    </>}
  </div>);
}
