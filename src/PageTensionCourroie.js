import React, {useState, useEffect, useCallback} from "react";
import {PROFILS, nombre, plage, calculer, designationCourroies, nouvelId, lireCalculs, enregistrerCalcul, supprimerCalcul, ranger, cleDossier} from "./tensionCourroie";
import {genHtmlTensionCourroie} from "./ficheTensionCourroie";
import {lancerImpression} from "./pdfUtils";

// Onglet « Tension courroie » (demande du 22/12/2026) : on saisit la transmission, on lit la fréquence à obtenir (courroie neuve / usagée).
// Calcul et enregistrement : tensionCourroie.js ; fiche imprimable : ficheTensionCourroie.js. Administrateur et technicien.
const BLEU = "#1B4F8A";
const CARTE = {background: "#fff", border: "1px solid #E2E6EA", borderRadius: 12, padding: "14px 16px", minWidth: 0};
const INP = {width: "100%", padding: "10px 12px", borderRadius: 8, border: "1.5px solid #D1D5DB", fontSize: 15, boxSizing: "border-box", background: "#fff", fontFamily: "inherit", minWidth: 0};
const LBL = {display: "block", fontSize: 11, fontWeight: 700, color: "#6B7280", textTransform: "uppercase", letterSpacing: ".04em", margin: "0 0 5px"};
const BTN = {background: BLEU, color: "#fff", border: "1.5px solid " + BLEU, borderRadius: 8, padding: "10px 16px", fontWeight: 700, fontSize: 14, cursor: "pointer"};
const BTN_O = {...BTN, background: "#fff", color: BLEU, fontWeight: 600};
const GRILLE = {display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(min(100%,135px),1fr))", gap: 10, alignItems: "end"};
const VIDE = {client: "", devis: "", lieu: "", profil: "", nb: "", longueur: "", entraxe: "", d1: "", d2: "", ext: false, kw: "", rpm: ""};
const CHAMPS = Object.keys(VIDE);
const txt = (x) => String(x == null ? "" : x).trim();
const norm = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
const jour = (iso) => { const d = new Date(iso); return isNaN(d.getTime()) ? "" : d.toLocaleDateString("fr-FR", {day: "2-digit", month: "2-digit", year: "numeric"}); };
const saisieDe = (c) => CHAMPS.reduce((s, k) => ({...s, [k]: k === "ext" ? !!c.ext : txt(c[k])}), {});
const resume = (c) => {
  const r = calculer(c);
  return r.neuve ? plage(...r.neuve.hz) + " Hz neuve · " + plage(...r.usagee.hz) + " Hz usagée" : "";
};

function Champ({lib, id, valeur, onChange, mode, ...reste}) {
  return (<div style={{minWidth: 0}}>
    <label style={LBL} htmlFor={"tc-" + id}>{lib}</label>
    <input id={"tc-" + id} style={{...INP, ...(reste.readOnly ? {background: "#F3F4F6"} : {})}} value={valeur} inputMode={mode} autoComplete="off" onChange={onChange ? (e) => onChange(e.target.value) : undefined} {...reste}/>
  </div>);
}

function Resultat({titre, etat}) {
  return (<div style={{...CARTE, border: "1.5px solid " + BLEU}}>
    <div style={LBL}>{titre}</div>
    <div style={{fontSize: 34, fontWeight: 800, color: BLEU, lineHeight: 1.15}}>{etat ? plage(...etat.hz) + " Hz" : "— Hz"}</div>
    <div style={{fontSize: 13, color: "#6B7280"}}>{etat ? "Tension par courroie : " + plage(...etat.tension) + " N" : "Complétez la transmission"}</div>
  </div>);
}

// ── dossiers des calculs enregistrés : client, puis identification / lieu (même présentation que les dossiers des fiches atelier) ──
const s_ = (n, un, plusieurs) => n + " " + (n > 1 ? plusieurs : un);
function Volet({ouvert, onClick, titre, detail, style, styleTitre}) {
  return (<div role="button" tabIndex={0} aria-expanded={ouvert} onClick={onClick} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onClick(); } }} style={{display: "flex", alignItems: "center", gap: 10, cursor: "pointer", ...style}}>
    <span style={{fontSize: 15}}>{ouvert ? "📂" : "📁"}</span>
    <div style={{flex: 1, minWidth: 0}}>
      <div style={{fontWeight: 700, overflowWrap: "anywhere", ...styleTitre}}>{titre}</div>
      <div style={{fontSize: 11, color: "#6B7280"}}>{detail}</div>
    </div>
    <span style={{fontSize: 13, color: "#9CA3AF"}}>{ouvert ? "▲" : "▼"}</span>
  </div>);
}
// un volet est ouvert quand on cherche, ou quand il contient le calcul affiché ; sinon c'est le dernier geste qui compte
function useVolet(cherche, contient) {
  const [choix, setChoix] = useState(null);
  const ouvert = cherche || (choix === null ? contient : choix);
  return [ouvert, () => setChoix(!ouvert)];
}
function DossierLieu({lieu, cherche, idOuvert, ligne}) {
  const [ouvert, basculer] = useVolet(cherche, lieu.calculs.some((c) => c.id === idOuvert));
  return (<div style={{margin: "0 0 6px 14px", borderLeft: "2px solid #D6E4F7", paddingLeft: 10}}>
    <Volet ouvert={ouvert} onClick={basculer} titre={lieu.nom || "Sans identification"} detail={s_(lieu.calculs.length, "calcul", "calculs")}
      style={{padding: "8px 10px", background: "#EEF4FF", border: "1px solid #D6E4F7", borderRadius: 8}} styleTitre={{fontSize: 13, color: BLEU}}/>
    {ouvert && <div style={{marginTop: 4}}>{lieu.calculs.map(ligne)}</div>}
  </div>);
}
function DossierClient({dossier, cherche, idOuvert, ligne}) {
  const [ouvert, basculer] = useVolet(cherche, dossier.lieux.some((l) => l.calculs.some((c) => c.id === idOuvert)));
  return (<div style={{background: "#fff", border: "1px solid #E2E6EA", borderRadius: 10, marginBottom: 8, overflow: "hidden", minWidth: 0}}>
    <Volet ouvert={ouvert} onClick={basculer} titre={dossier.nom || "Sans client"} detail={s_(dossier.lieux.length, "identification", "identifications") + " · " + s_(dossier.nb, "calcul", "calculs")}
      style={{padding: "11px 14px", background: "#F8F9FA"}} styleTitre={{fontSize: 14, color: "#1A1A2E"}}/>
    {ouvert && <div style={{padding: "8px 8px 2px 0"}}>{dossier.lieux.map((l) => <DossierLieu key={l.cle} lieu={l} cherche={cherche} idOuvert={idOuvert} ligne={ligne}/>)}</div>}
  </div>);
}

export default function PageTensionCourroie({admin, par, clients, champClient}) {
  const [saisie, setSaisie] = useState(VIDE);
  const [ouvert, setOuvert] = useState(null); // calcul enregistré en cours de consultation (null = nouveau)
  const [liste, setListe] = useState(null);
  const [erreurListe, setErreurListe] = useState("");
  const [message, setMessage] = useState(null); // {ok, texte}
  const [occupe, setOccupe] = useState(false);
  const [recherche, setRecherche] = useState("");

  const charger = useCallback(async () => {
    try { setListe(await lireCalculs()); setErreurListe(""); }
    catch (e) { setErreurListe(e.message || "Lecture impossible."); }
  }, []);
  useEffect(() => { charger(); }, [charger]);

  const maj = (k) => (v) => { setSaisie((s) => ({...s, [k]: v})); setMessage(null); };
  const r = calculer(saisie);
  const pret = !!r.neuve;
  const parLongueur = !!nombre(saisie.longueur);
  const classique = PROFILS[saisie.profil] && PROFILS[saisie.profil].classique;
  const modifie = CHAMPS.some((k) => saisie[k] !== (ouvert ? saisieDe(ouvert) : VIDE)[k]);
  const abandonner = () => !modifie || window.confirm("Abandonner la saisie en cours (non enregistrée) ?");

  const nouveau = () => { if (!abandonner()) return; setSaisie(VIDE); setOuvert(null); setMessage(null); };
  const ouvrir = (c) => { if (!abandonner()) return; setSaisie(saisieDe(c)); setOuvert(c); setMessage(null); window.scrollTo(0, 0); };
  const incomplet = () => setMessage({ok: false, texte: r.erreur || "Il manque : " + (r.manque || []).join(", ") + "."});

  const enregistrer = async (commeNouveau) => {
    if (!pret) { incomplet(); return; }
    if (!txt(saisie.client) && !txt(saisie.devis) && !txt(saisie.lieu)) { setMessage({ok: false, texte: "Indiquez le client, le n° de devis ou l'identification pour pouvoir retrouver ce calcul."}); return; }
    const base = ouvert && !commeNouveau ? ouvert : null, maintenant = new Date().toISOString();
    // le nom du client est repris tel qu'il est écrit dans la liste des clients
    const client = (clients || []).find((n) => cleDossier(n) === cleDossier(saisie.client)) || txt(saisie.client);
    const calcul = {...saisie, client, id: base ? base.id : nouvelId(), cree: base ? base.cree : maintenant, maj: maintenant, par: par || ""};
    setOccupe(true);
    try { setListe(await enregistrerCalcul(calcul)); setOuvert(calcul); setSaisie(saisieDe(calcul)); setErreurListe(""); setMessage({ok: true, texte: "✓ Calcul enregistré."}); }
    catch (e) { setMessage({ok: false, texte: "L'enregistrement n'a pas abouti : vérifiez la connexion et réessayez."}); }
    setOccupe(false);
  };
  const supprimer = async (c) => {
    if (!window.confirm("Supprimer définitivement ce calcul (" + (txt(c.client) || txt(c.lieu) || txt(c.devis)) + ") ?")) return;
    setOccupe(true);
    try { setListe(await supprimerCalcul(c.id)); if (ouvert && ouvert.id === c.id) setOuvert(null); setMessage({ok: true, texte: "✓ Calcul supprimé."}); }
    catch (e) { setMessage({ok: false, texte: "La suppression n'a pas abouti."}); }
    setOccupe(false);
  };
  const imprimer = () => { if (!pret) { incomplet(); return; } lancerImpression(genHtmlTensionCourroie(saisie, r, {par, date: ouvert && !modifie ? ouvert.maj : null})); };

  const mots = norm(recherche).split(/\s+/).filter(Boolean);
  const visibles = (liste || []).filter((c) => { const t = norm([c.client, c.devis, c.lieu, designationCourroies(c), c.par].join(" ")); return mots.every((m) => t.includes(m)); });
  const bouton = (diam, lib) => <button type="button" onClick={() => maj("ext")(diam)} aria-pressed={saisie.ext === diam} style={{...BTN_O, flex: "1 1 90px", fontSize: 13, padding: "8px 10px", ...(saisie.ext === diam ? {background: BLEU, color: "#fff"} : {})}}>{lib}</button>;
  const dossiers = ranger(visibles, clients);
  const ligne = (c) => (<div key={c.id} style={{display: "flex", gap: 8, alignItems: "center", borderTop: "1px solid #EEF0F2"}}>
    <button type="button" onClick={() => ouvrir(c)} style={{flex: 1, minWidth: 0, textAlign: "left", background: ouvert && ouvert.id === c.id ? "#EEF4FB" : "transparent", border: 0, padding: "9px 6px", cursor: "pointer", fontFamily: "inherit", overflowWrap: "anywhere"}}>
      <span style={{display: "block", fontSize: 13, fontWeight: 700, color: "#111827"}}>{[designationCourroies(c), txt(c.devis) && "Devis " + txt(c.devis)].filter(Boolean).join(" · ")}</span>
      <span style={{display: "block", fontSize: 12, color: "#6B7280"}}>{[resume(c), jour(c.maj), txt(c.par)].filter(Boolean).join(" · ")}</span>
    </button>
    {admin && <button type="button" onClick={() => supprimer(c)} disabled={occupe} aria-label="Supprimer ce calcul" style={{flex: "none", background: "#fff", border: "1px solid #E2E6EA", borderRadius: 8, width: 40, height: 40, cursor: "pointer"}}>🗑</button>}
  </div>);

  return (<div style={{maxWidth: "var(--lp,900px)", margin: "0 auto", padding: "20px 16px"}}>
    <h2 style={{fontSize: 20, fontWeight: 700, margin: "0 0 14px"}}>➰ Tension de courroie</h2>
    <div style={{display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(min(100%,360px),1fr))", gap: 14, alignItems: "start"}}>
      <div style={CARTE}>
        {/* même choix de client que sur les fiches atelier (liste des clients, « nouveau client ») */}
        <style>{"@media (pointer:fine){.tc-client input{font-size:15px !important;padding:10px 12px !important;border-radius:8px !important}}"}</style>
        <div className="tc-client"><span style={LBL}>Client</span>{champClient(saisie.client, maj("client"))}</div>
        <div style={{...GRILLE, marginTop: 10}}>
          <Champ lib="N° de devis" id="devis" valeur={saisie.devis} onChange={maj("devis")}/>
          <Champ lib="Identification / lieu" id="lieu" valeur={saisie.lieu} onChange={maj("lieu")}/>
        </div>
        <hr style={{border: 0, borderTop: "1px solid #E2E6EA", margin: "14px 0"}}/>
        <div style={GRILLE}>
          <div style={{minWidth: 0}}>
            <label style={LBL} htmlFor="tc-profil">Profil</label>
            <select id="tc-profil" style={INP} value={saisie.profil} onChange={(e) => maj("profil")(e.target.value)}>
              <option value="">Choisir…</option>
              {Object.keys(PROFILS).map((p) => <option key={p} value={p}>{p}{PROFILS[p].peu ? " (peu vérifié)" : ""}</option>)}
            </select>
          </div>
          <Champ lib="Nombre de courroies" id="nb" mode="numeric" valeur={saisie.nb} onChange={maj("nb")}/>
          <Champ lib={classique ? "Longueur (mm) ou numéro" : "Longueur courroie (mm)"} id="longueur" mode="decimal" valeur={saisie.longueur} onChange={maj("longueur")} placeholder={classique ? "51 pour A51" : "ex. 2900"}/>
          {parLongueur
            ? <Champ lib="Entraxe (mm), calculé" id="entraxe" valeur={r.entraxe ? String(Math.round(r.entraxe)) : ""} readOnly/>
            : <Champ lib="Entraxe (mm)" id="entraxe" mode="decimal" valeur={saisie.entraxe} onChange={maj("entraxe")} placeholder="si longueur inconnue"/>}
          <Champ lib="Poulie moteur Ø (mm)" id="d1" mode="decimal" valeur={saisie.d1} onChange={maj("d1")}/>
          <Champ lib="Poulie réceptrice Ø (mm)" id="d2" mode="decimal" valeur={saisie.d2} onChange={maj("d2")}/>
        </div>
        <div style={{display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", margin: "8px 0 12px"}}>
          <span style={{...LBL, flex: "1 1 100%", margin: 0}}>Diamètres saisis</span>
          {bouton(false, "Primitifs")}{bouton(true, "Extérieurs")}
        </div>
        <div style={GRILLE}>
          <Champ lib="Puissance moteur (kW)" id="kw" mode="decimal" valeur={saisie.kw} onChange={maj("kw")}/>
          <Champ lib="Vitesse moteur (tr/min)" id="rpm" mode="numeric" valeur={saisie.rpm} onChange={maj("rpm")} list="tc-vitesses" placeholder="ex. 1500"/>
          <datalist id="tc-vitesses"><option value="750"/><option value="1000"/><option value="1500"/><option value="3000"/></datalist>
        </div>
      </div>

      <div style={{display: "flex", flexDirection: "column", gap: 10, minWidth: 0}}>
        <Resultat titre="Courroie neuve" etat={r.neuve}/>
        <Resultat titre="Courroie usagée" etat={r.usagee}/>
        {r.erreur && <div role="alert" style={{background: "#FFF5F5", border: "1px solid #D73A49", borderRadius: 8, padding: "8px 12px", fontSize: 13, color: "#D73A49"}}>⚠ {r.erreur}</div>}
        {pret && <div style={{fontSize: 13, color: "#6B7280"}}>{designationCourroies(saisie)} · entraxe {Math.round(r.entraxe)} mm · vitesse courroie {r.vitesse.toFixed(1).replace(".", ",")} m/s</div>}
        {pret && r.avertissements.map((a) => <div key={a} style={{background: "#FFF8E1", border: "1px solid #F5A623", borderRadius: 8, padding: "8px 12px", fontSize: 13, color: "#8A5A00"}}>⚠ {a}</div>)}
        <div style={{fontSize: 12, color: "#6B7280"}}>Valeurs pour courroies Texrope : une autre marque peut différer un peu.</div>
        <div style={{display: "flex", gap: 8, flexWrap: "wrap"}}>
          <button type="button" onClick={() => enregistrer(false)} disabled={occupe} style={{...BTN, flex: "1 1 130px"}}>💾 {ouvert ? "Mettre à jour" : "Enregistrer"}</button>
          {ouvert && <button type="button" onClick={() => enregistrer(true)} disabled={occupe} style={{...BTN_O, flex: "1 1 130px"}}>Enregistrer en nouveau</button>}
          <button type="button" onClick={imprimer} style={{...BTN_O, flex: "1 1 130px"}}>🖨 Fiche PDF</button>
          <button type="button" onClick={nouveau} style={{...BTN_O, flex: "1 1 130px"}}>➕ Nouveau calcul</button>
        </div>
        {message && <div role="status" style={{background: message.ok ? "#F0FFF4" : "#FFF5F5", border: "1px solid " + (message.ok ? "#22863A" : "#D73A49"), color: message.ok ? "#22863A" : "#D73A49", borderRadius: 8, padding: "8px 12px", fontSize: 13}}>{message.texte}</div>}
      </div>
    </div>

    <div style={{...CARTE, marginTop: 14}}>
      <div style={{display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap", alignItems: "center", marginBottom: 8}}>
        <h3 style={{fontSize: 16, margin: 0}}>📁 Dossiers{liste ? " — " + s_(liste.length, "calcul", "calculs") : ""}</h3>
        <input aria-label="Rechercher un calcul" style={{...INP, width: "auto", flex: "1 1 200px", maxWidth: 420}} value={recherche} onChange={(e) => setRecherche(e.target.value)} placeholder="Client, identification, devis…"/>
      </div>
      {erreurListe && <div role="alert" style={{fontSize: 13, color: "#D73A49", marginBottom: 8}}>⚠ {erreurListe} <button type="button" onClick={charger} style={{...BTN_O, padding: "4px 10px", fontSize: 12}}>Réessayer</button></div>}
      {!liste && !erreurListe && <div style={{fontSize: 13, color: "#6B7280"}}>Chargement…</div>}
      {liste && !visibles.length && <div style={{fontSize: 13, color: "#6B7280"}}>{liste.length ? "Aucun calcul ne correspond." : "Aucun calcul enregistré pour l'instant."}</div>}
      <div className="grille-large">{dossiers.map((d) => <DossierClient key={d.cle} dossier={d} cherche={mots.length > 0} idOuvert={ouvert ? ouvert.id : null} ligne={ligne}/>)}</div>
    </div>
  </div>);
}
