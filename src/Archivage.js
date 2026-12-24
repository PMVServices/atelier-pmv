// Écrans de l'archivage des photos (voir archivePhotos.js) : déclenchement, section du tableau de bord, carte de la page « Gérer »,
// et bandeau « Ramener les photos » sur la fiche.
import React, {useState, useEffect, useRef, useCallback} from "react";
import {db} from "./supabase";
import {noterDates, archiverFiche, ramenerPhotos, etatDossier, choisirDossier, autoriserDossier, estDue, estArchivee, datePrevue, jourLocal} from "./archivePhotos";

const chargerZip = async () => (await import("jszip")).default;
const BTN = {border: "1.5px solid #0D9488", background: "#fff", color: "#0F766E", borderRadius: 6, fontWeight: 600, cursor: "pointer", fontSize: 12, padding: "6px 12px"};
const BTN_PLEIN = {...BTN, background: "#0D9488", color: "#fff"};
const jjmm = (iso) => iso ? iso.slice(8, 10) + "/" + iso.slice(5, 7) : "";
const pluriel = (n, mot) => n + " " + mot + (n > 1 ? "s" : "");

// Sur chaque appareil : note les fiches passées « Terminé ». Sur celui où le dossier est choisi : archive celles qui ont une semaine.
// « preparer(fiche, photos) » fabrique la fiche HTML ; « estPrise(id) » dit si quelqu'un est en train de modifier la fiche.
export function useArchivage({actif, clefTerminees, preparer, estPrise}) {
  const [dossier, setDossier] = useState({etat: "aucun"});
  const [attente, setAttente] = useState({});
  const [progres, setProgres] = useState("");
  const [bilan, setBilan] = useState(null);
  const occupe = useRef(false);
  const lecture = useRef(false);
  const outils = useRef({}); outils.current = {preparer, estPrise};

  const archiver = useCallback(async (ids, poignee) => {
    if (occupe.current || !ids.length || !poignee) return;
    occupe.current = true; setBilan(null);
    const faire = async () => {
      let faites = 0; const erreurs = [];
      try {
        const JSZip = await chargerZip();
        // liste relue au dernier moment : une fiche déjà archivée par un autre onglet n'est pas refaite
        const encore = await noterDates();
        ids = ids.filter((id) => encore[id]);
        for (let i = 0; i < ids.length; i++) {
          let nom = "une fiche";
          try {
            const lu = await db.get("fiches", "?id=eq." + ids[i]);
            const f = Array.isArray(lu) ? lu[0] : null;
            if (!f || f.statut_chantier !== "Termine") continue;
            nom = f.de || nom;
            if (await outils.current.estPrise(f.id)) { erreurs.push(nom + " : en cours de modification, à refaire plus tard."); continue; }
            setProgres("Archivage de " + nom + (ids.length > 1 ? " (" + (i + 1) + "/" + ids.length + ")" : "") + "…");
            const r = await archiverFiche(f, {dossier: poignee, JSZip, preparer: outils.current.preparer});
            faites++;
            if (r.manquantes) erreurs.push(nom + " : " + pluriel(r.manquantes, "photo") + " déjà introuvable(s), le reste est dans le ZIP.");
          } catch (e) { erreurs.push(nom + " : " + ((e && e.message) || "erreur")); }
        }
      } catch (e) { erreurs.push("L'archivage n'a pas pu démarrer (connexion ?)."); }
      setBilan({faites, erreurs});
    };
    try {
      // deux onglets ouverts sur le même PC ne doivent pas archiver en même temps
      if (navigator.locks) await navigator.locks.request("pmv-archivage", {ifAvailable: true}, async (verrou) => { if (verrou) await faire(); });
      else await faire();
    } finally {
      setProgres(""); occupe.current = false;
      try { setAttente(await noterDates()); } catch (e) { /* relu au prochain passage */ }
    }
  }, []);

  const rafraichir = useCallback(async () => {
    if (occupe.current || lecture.current) return;
    lecture.current = true;
    try {
      const d = await etatDossier(); setDossier(d);
      const a = await noterDates(); setAttente(a);
      if (d.etat === "pret") {
        const aujourdHui = jourLocal(new Date());
        await archiver(Object.keys(a).filter((id) => estDue(a[id].depuis, aujourdHui)), d.handle);
      }
    } catch (e) { /* hors ligne : on réessaiera */ }
    finally { lecture.current = false; }
  }, [archiver]);

  useEffect(() => {
    if (!actif) return undefined;
    rafraichir();
    const t = setInterval(rafraichir, 60 * 60 * 1000);
    return () => clearInterval(t);
  }, [actif, clefTerminees, rafraichir]);

  const avecDossier = async (action) => {
    try { setDossier(await action()); rafraichir(); }
    catch (e) { if (!e || e.name !== "AbortError") setBilan({faites: 0, erreurs: ["Le dossier n'a pas pu être ouvert."]}); }
  };
  return {
    dossier, attente, progres, bilan, rafraichir,
    choisir: () => avecDossier(choisirDossier),
    autoriser: () => avecDossier(() => autoriserDossier(dossier.handle)),
    archiver: (ids) => archiver(ids, dossier.handle),
  };
}

function EtatDossier({archivage, admin}) {
  const {etat, nom} = archivage.dossier;
  const texte = {fontSize: 12, color: "#4B5563", marginBottom: 8};
  if (etat === "impossible") return <div style={texte}>L'archivage automatique se fait sur le PC de l'atelier (Chrome ou Edge).</div>;
  if (etat === "a_autoriser") return <div style={texte}>Le navigateur demande à nouveau l'accès au dossier « {nom} ».<br/><button type="button" style={{...BTN_PLEIN, marginTop: 6}} onClick={archivage.autoriser}>🔓 Autoriser le dossier</button></div>;
  if (etat === "aucun") return admin
    ? <div style={texte}>Sur le PC de l'atelier, choisissez une seule fois le dossier « Photos appli » du NAS.<br/><button type="button" style={{...BTN_PLEIN, marginTop: 6}} onClick={archivage.choisir}>📁 Choisir le dossier</button></div>
    : <div style={texte}>Le dossier d'archivage n'est pas encore choisi sur cet ordinateur (administrateur).</div>;
  return <div style={texte}>Une semaine après « Terminé », la fiche part en ZIP dans « <strong>{nom}</strong> » et ses photos sont retirées de l'appli. La fiche reste.</div>;
}

function Bilan({archivage}) {
  const {progres, bilan} = archivage;
  return <>
    {progres && <div role="status" style={{fontSize: 12, fontWeight: 700, color: "#0F766E", marginBottom: 8}}>⏳ {progres}</div>}
    {!progres && bilan && (bilan.faites > 0 || bilan.erreurs.length > 0) && <div role="status" style={{fontSize: 12, marginBottom: 8}}>
      {bilan.faites > 0 && <div style={{color: "#22863A", fontWeight: 700}}>✓ {pluriel(bilan.faites, "fiche")} archivée{bilan.faites > 1 ? "s" : ""}.</div>}
      {bilan.erreurs.map((e, i) => <div key={i} style={{color: "#B42318", overflowWrap: "anywhere"}}>⚠ {e}</div>)}
    </div>}
  </>;
}

// Tableau de bord : les fiches terminées qui attendent leur archivage.
export function SectionArchivage({archivage, admin, fiches, section, onExporter, onDejaExporte, occupeExport}) {
  const [tout, setTout] = useState(false);
  const {rafraichir} = archivage;
  useEffect(() => { rafraichir(); }, [rafraichir]); // liste à jour à chaque ouverture du tableau de bord
  const liste = fiches.filter((f) => f.statut_chantier === "Termine" && archivage.attente[f.id]);
  if (!liste.length && !archivage.progres && !archivage.bilan) return null;
  const pret = archivage.dossier.etat === "pret", enCours = !!archivage.progres;
  const aLancer = liste.filter((f) => archivage.attente[f.id].depuis === "manuel");
  const quand = (id) => { const d = archivage.attente[id].depuis; return d === "manuel" ? "à lancer à la main" : "automatique le " + jjmm(datePrevue(d)); };
  const confirmer = (ids, quoi) => {
    if (window.confirm("Archiver " + quoi + " ?\n\nPour chaque fiche, un ZIP est écrit dans « " + archivage.dossier.nom + " » puis vérifié, et ses photos sont retirées de l'appli. La fiche reste.")) archivage.archiver(ids);
  };
  return section("📦 Photos à archiver" + (liste.length ? " (" + liste.length + ")" : ""), "#0D9488", "#F0FDFA", <>
    <EtatDossier archivage={archivage} admin={admin}/>
    <Bilan archivage={archivage}/>
    {pret && admin && aLancer.length > 1 && <button type="button" disabled={enCours} style={{...BTN_PLEIN, marginBottom: 8, opacity: enCours ? 0.6 : 1}} onClick={() => confirmer(aLancer.map((f) => f.id), "les " + aLancer.length + " fiches déjà terminées")}>📦 Archiver les {aLancer.length} fiches déjà terminées</button>}
    {(tout ? liste : liste.slice(0, 5)).map((f) => (
      <div key={f.id} style={{display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 8, background: "#fff", border: "1px solid #99F6E4", borderRadius: 6, padding: "8px 10px", marginBottom: 6}}>
        <div style={{fontSize: 12, minWidth: 0, flex: "1 1 150px", overflowWrap: "anywhere"}}>
          <strong>{f.de}</strong> — {f.client || "—"}
          <div style={{fontSize: 11, color: "#6B7280"}}>📷 {pluriel(archivage.attente[f.id].photos, "photo")} · {quand(f.id)}</div>
        </div>
        <div style={{display: "flex", gap: 6, flexWrap: "wrap"}}>
          {pret && admin && <button type="button" disabled={enCours} style={{...BTN, opacity: enCours ? 0.6 : 1}} onClick={() => confirmer([f.id], f.de || "cette fiche")}>Archiver</button>}
          {!pret && !archivage.attente[f.id].photos && <button type="button" style={BTN} disabled={occupeExport === f.id} onClick={() => onDejaExporte(f)}>✓ Déjà fait</button>}
          {!pret && <button type="button" style={BTN} disabled={occupeExport === f.id} onClick={() => onExporter(f)}>{occupeExport === f.id ? "⏳ …" : "📥 Exporter en ZIP"}</button>}
        </div>
      </div>
    ))}
    {liste.length > 5 && <button type="button" style={BTN} onClick={() => setTout(!tout)}>{tout ? "Réduire la liste" : "Voir les " + liste.length + " fiches"}</button>}
  </>);
}

// Page « Gérer » : le dossier choisi sur cet ordinateur.
export function CarteArchivage({archivage, admin}) {
  const {rafraichir} = archivage;
  useEffect(() => { rafraichir(); }, [rafraichir]);
  return <div style={{background: "#F0FDFA", borderRadius: 10, border: "1px solid #99F6E4", padding: "12px 16px", marginBottom: 16}}>
    <p style={{fontSize: 14, fontWeight: 700, margin: "0 0 6px", color: "#0F766E"}}>📁 Archivage automatique des photos</p>
    <EtatDossier archivage={archivage} admin={admin}/>
    <Bilan archivage={archivage}/>
    {admin && (archivage.dossier.etat === "pret" || archivage.dossier.etat === "a_autoriser") && <button type="button" style={BTN} onClick={archivage.choisir}>Changer de dossier</button>}
  </div>;
}

// Fiche atelier : photos parties dans un ZIP, avec le bouton pour les ramener.
export function BandeauArchive({photos, ficheId, zip, onRamene}) {
  const champ = useRef(null);
  const [occupe, setOccupe] = useState(false);
  const [msg, setMsg] = useState(null);
  const n = photos.filter(estArchivee).length;
  if (!n && !msg) return null;
  async function choisi(e) {
    const fichiers = Array.from(e.target.files || []);
    e.target.value = "";
    if (!fichiers.length) return;
    setOccupe(true); setMsg(null);
    try {
      const r = await ramenerPhotos(ficheId, fichiers, {JSZip: await chargerZip()});
      if (r.remises) await onRamene();
      setMsg(r.autreFiche ? {ok: false, texte: "Ce ZIP est celui de " + r.autreFiche + ", pas de cette fiche."}
        : !r.remises ? {ok: false, texte: "Aucune photo de cette fiche n'a été reconnue dans ce choix."}
        : {ok: !r.restantes.length, texte: "✓ " + pluriel(r.remises, "photo") + (r.remises > 1 ? " remises à leur place." : " remise à sa place.") + (r.restantes.length ? " Non retrouvées : " + r.restantes.join(", ") : "")});
    } catch (err) { setMsg({ok: false, texte: "Le retour des photos n'a pas abouti (" + ((err && err.message) || "connexion ?") + ")."}); }
    setOccupe(false);
  }
  return <div style={{background: "#F0FDFA", border: "1.5px solid #0D9488", borderRadius: 8, padding: "10px 14px", marginBottom: 14}}>
    {n > 0 && <>
      <div style={{fontSize: 13, fontWeight: 700, color: "#0F766E", overflowWrap: "anywhere"}}>📦 {pluriel(n, "photo")} archivée{n > 1 ? "s" : ""}{zip ? " dans « " + zip + " »" : ""}</div>
      <div style={{fontSize: 12, color: "#4B5563", margin: "4px 0 8px"}}>Choisissez le ZIP de cette fiche, où que vous l'ayez rangé : chaque photo revient à sa place.</div>
      <button type="button" disabled={occupe} style={{...BTN_PLEIN, opacity: occupe ? 0.6 : 1}} onClick={() => champ.current && champ.current.click()}>{occupe ? "⏳ Retour des photos…" : "⬆ Ramener les photos"}</button>
      <input ref={champ} type="file" accept=".zip,application/zip,image/*" multiple onChange={choisi} style={{display: "none"}}/>
    </>}
    {msg && <div role="status" style={{fontSize: 12, marginTop: n ? 8 : 0, color: msg.ok ? "#22863A" : "#B42318", overflowWrap: "anywhere"}}>{msg.texte}</div>}
  </div>;
}
