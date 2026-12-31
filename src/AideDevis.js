// Fenêtre « 🧾 Aide au devis » (demande du 28/12/2026) : ouverte depuis une carte du Planning ou le bas d'une fiche atelier (administrateur et commercial).
// Ce n'est PAS un document à imprimer : un écran en gros, à garder ouvert pendant qu'on tape le devis (tout se lit d'un coup d'œil, en colonnes selon la largeur).
// Le contenu est préparé par aideDevisCalcul.js, la recherche dans Google Agenda est dans googleAgenda.js. Lecture seule : rien n'est enregistré.
import React, {useState, useEffect, useRef} from "react";
import {db} from "./supabase";
import {estConnecte, connecter, lireClientId, chercherEvenements} from "./googleAgenda";
import {lirePieces} from "./suiviPieces";
import {preparerAide, compterTemps, termesDE, texteHeures, quandEvenement, LIB_ETAT} from "./aideDevisCalcul";

const BLEU = "#1B4F8A", GRIS = "#5B6472", ROUGE = "#B42318", ORANGE = "#B45309", VERT = "#166534";
const BARRE = {background: "rgba(255,255,255,0.15)", color: "#fff", border: "none", padding: "8px 14px", borderRadius: 8, fontSize: 16, fontWeight: 700, cursor: "pointer", minHeight: 44};
const BTN = {background: "#fff", color: BLEU, border: "1px solid " + BLEU, borderRadius: 8, padding: "8px 14px", fontWeight: 700, fontSize: 15, cursor: "pointer", minHeight: 44};
const CARTE = {background: "#fff", border: "1px solid #DDE2E8", borderRadius: 10, padding: "12px 14px", marginBottom: 12, breakInside: "avoid"};
const PETIT = {fontSize: 14, color: GRIS};
const SUITE = {borderTop: "1px solid #EDF0F3", paddingTop: 8, marginTop: 8}; // entre deux lignes d'une même carte
export const CLE_HORS = "pmv_aide_devis_hors"; // agendas décochés, retenus sur l'appareil (partagés avec l'onglet « Heures »)
export const lireHors = () => { try { const l = JSON.parse(localStorage.getItem(CLE_HORS) || "[]"); return Array.isArray(l) ? l : []; } catch (e) { return []; } };

// « État visuel arbre avant » → « Arbre avant » : on lit la pièce tout de suite
const courtEtat = (l) => { const s = l.replace(/^État\s+(visuel\s+)?(du\s+|de la\s+|de l['’]\s*|des\s+)?/i, ""); return s.charAt(0).toUpperCase() + s.slice(1); };
const couleurPiece = (etat) => (/^à /.test(etat) ? ORANGE : /^(prise|reçue)/.test(etat) ? VERT : GRIS);

function Carte({titre, children}) {
  return (<section style={CARTE}>
    <h2 style={{margin: "0 0 8px", fontSize: 14, fontWeight: 800, color: BLEU, textTransform: "uppercase", letterSpacing: .4}}>{titre}</h2>
    {children}
  </section>);
}
const Rien = ({children}) => <div style={{fontSize: 17, color: GRIS}}>{children}</div>;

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
  const [detail, setDetail] = useState(false);        // liste des événements dépliée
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
  const aConnecter = !!clientId && !connecte && termes.length > 0;
  const aide = donnees && donnees.aide;

  // le temps total, toujours visible en haut
  const totalHaut = temps ? (temps.lignes.length ? "⏱ " + texteHeures(temps.total) : "⏱ aucun événement")
    : recherche ? "⏳ agenda…" : "";

  return (<div role="dialog" aria-label="Aide au devis" style={{position: "fixed", inset: 0, background: "#EEF1F5", zIndex: 460, display: "flex", flexDirection: "column", color: "#1A1A2E"}}>
    <div style={{background: BLEU, color: "#fff", padding: "8px 12px", display: "flex", alignItems: "center", flexWrap: "wrap", gap: "6px 14px", flexShrink: 0}}>
      <b style={{fontSize: 26, overflowWrap: "anywhere", minWidth: 0}}>{de || "Sans N° de DE"}</b>
      <span style={{flex: "1 1 auto", display: "flex", alignItems: "center", gap: 10, minWidth: 0}}>
        {totalHaut && <b style={{fontSize: 22}}>{totalHaut}</b>}
        {aConnecter && <button type="button" onClick={seConnecter} style={BARRE}>⏱ Se connecter à Google</button>}
      </span>
      <button type="button" onClick={onFermer} style={BARRE}>✕ Fermer</button>
    </div>
    <div style={{flex: 1, minHeight: 0, overflowY: "auto", overflowX: "hidden", padding: 12}}>
      {erreur && <div role="alert" style={{color: ROUGE, fontSize: 15, marginBottom: 10, overflowWrap: "anywhere"}}>{erreur}</div>}
      {erreurFiche ? <div role="alert" style={{color: ROUGE, fontSize: 17}}>{erreurFiche}</div>
        : !aide ? <Rien>Chargement…</Rien>
          : <div style={{overflowWrap: "anywhere", lineHeight: 1.3}}>
            <div style={{marginBottom: 12}}>
              <div style={{fontSize: 24, fontWeight: 800}}>{donnees.client || "Client non renseigné"}</div>
              <div style={{fontSize: 22, fontWeight: 700, color: BLEU}}>{aide.titre}</div>
              <div style={{fontSize: 16, color: GRIS}}>{[aide.lieu, aide.entree && "entré le " + aide.entree, aide.echeance && "échéance le " + aide.echeance].filter(Boolean).join(" · ")}</div>
            </div>
            <div style={{columnWidth: 380, columnGap: 12}}>
              <Carte titre="Demande du client">
                {aide.demande ? <div style={{fontSize: 21, whiteSpace: "pre-wrap"}}>{aide.demande}</div> : <Rien>Non renseignée.</Rien>}
                {aide.contact && <div style={{...PETIT, marginTop: 6}}>{aide.contact}</div>}
              </Carte>

              {aide.remarques.length > 0 && <Carte titre="Travaux conseillés et remarques">
                {aide.remarques.map((r, i) => <div key={i} style={i ? SUITE : null}>
                  <div style={PETIT}>{r.label}</div>
                  <div style={{fontSize: 20, whiteSpace: "pre-wrap"}}>{r.valeur}</div>
                </div>)}
              </Carte>}

              <Carte titre={"À changer" + (aide.pieces.length ? " (" + aide.pieces.length + ")" : "")}>
                {aide.neufs.length > 0 && <div style={{fontSize: 20, fontWeight: 800, color: ROUGE, marginBottom: 6}}>En neuf : {aide.neufs.join(", ")}</div>}
                {!aide.pieces.length && <Rien>Aucune pièce signalée.</Rien>}
                {aide.pieces.map((p, i) => <div key={i} style={i ? SUITE : null}>
                  <div style={{fontSize: 20, fontWeight: 700}}>{p.designation}{p.quantite > 1 ? " ×" + p.quantite : ""}</div>
                  {p.reference && <div style={{fontSize: 20, color: BLEU}}>{p.reference}</div>}
                  <div style={{fontSize: 14, color: couleurPiece(p.etat)}}>{p.etat}</div>
                </div>)}
              </Carte>

              <Carte titre={"Abîmé ou HS" + (aide.abimes.length ? " (" + aide.abimes.length + ")" : "")}>
                {!aide.abimes.length && <Rien>Rien de signalé.</Rien>}
                {aide.abimes.map((a, i) => <div key={i} style={{display: "flex", justifyContent: "space-between", alignItems: "baseline", flexWrap: "wrap", gap: "0 12px", fontSize: 20, ...(i ? SUITE : null)}}>
                  <span>{courtEtat(a.label)}</span><b style={{color: ROUGE}}>{a.valeur}</b>
                </div>)}
              </Carte>

              <Carte titre="Temps passé (Google Agenda)">
                {autres > 0 && <div style={{...PETIT, marginBottom: 6}}>Temps de tout le {de} : ce numéro a {autres + 1} fiches.</div>}
                {!termes.length ? <Rien>Pas de N° de DE sur cette fiche : le temps ne peut pas être compté.</Rien>
                  : clientId === "" ? <Rien>Google Agenda n'est pas encore relié : à régler une fois depuis le Planning (« Programmer »).</Rien>
                    : !temps ? <Rien>{recherche ? "Lecture de Google Agenda en cours…" : "Connectez-vous à Google (bouton en haut)."}</Rien>
                      : !temps.lignes.length ? <Rien>Aucun événement avec ce numéro.</Rien>
                        : <>
                          <div style={{fontSize: 36, fontWeight: 800, color: BLEU}}>{texteHeures(temps.total)}{temps.prevues ? <span style={{fontSize: 16, fontWeight: 600, color: GRIS}}> + {texteHeures(temps.prevues)} prévu</span> : null}</div>
                          {temps.agendas.map((a) => <label key={a.id} style={{display: "flex", alignItems: "center", gap: 10, minHeight: 44, cursor: "pointer", borderTop: "1px solid #EDF0F3", opacity: a.hors ? .5 : 1}}>
                            <input type="checkbox" checked={!a.hors} onChange={() => cocher(a.id)} style={{width: 20, height: 20, flexShrink: 0}}/>
                            <span style={{flex: 1, minWidth: 0, fontSize: 19}}>{a.nom}
                              {a.prevues > 0 && <span style={{...PETIT, display: "block"}}>+ {texteHeures(a.prevues)} prévu</span>}
                              {a.nonComptes > 0 && <span style={{...PETIT, display: "block"}}>{a.nonComptes} événement(s) non compté(s)</span>}
                            </span>
                            <b style={{fontSize: 20, whiteSpace: "nowrap"}}>{texteHeures(a.heures)}</b>
                          </label>)}
                          <button type="button" aria-expanded={detail} onClick={() => setDetail(!detail)} style={{...BTN, marginTop: 8}}>{detail ? "▾ Masquer" : "▸ Voir"} les événements ({temps.lignes.length})</button>
                          {detail && temps.lignes.map((l) => <div key={l.agendaId + l.id} style={{...SUITE, fontSize: 15, color: l.etat !== "compte" || l.hors ? GRIS : "inherit"}}>
                            <b>{quandEvenement(l)}</b> · {l.agenda}
                            <div>{l.titre}</div>
                            <div style={PETIT}>{[l.journee ? "" : texteHeures(l.heures), l.autresDE.length ? (l.journee ? "aussi " : texteHeures(l.duree) + " partagées avec ") + l.autresDE.join(", ") : "", LIB_ETAT[l.etat]].filter(Boolean).join(" · ")}</div>
                          </div>)}
                        </>}
                {temps && temps.agendasNonLus > 0 && <div style={{fontSize: 15, color: ORANGE, marginTop: 8}}>⚠ {temps.agendasNonLus} agenda(s) n'ont pas pu être lus : le total peut être incomplet.</div>}
                {connecte && termes.length > 0 && <button type="button" disabled={recherche} onClick={chercher} style={{...BTN, marginTop: 8, marginLeft: temps && temps.lignes.length ? 8 : 0, opacity: recherche ? .6 : 1}}>{recherche ? "⏳ Lecture…" : "🔄 Relire"}</button>}
              </Carte>

              {aide.materiel.length > 0 && <Carte titre="Matériel">
                {aide.materiel.map((l, i) => <div key={i} style={{display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 12, ...(i ? {...SUITE, paddingTop: 5, marginTop: 5} : null)}}>
                  <span style={{...PETIT, flex: "0 1 45%"}}>{l.label}</span><b style={{fontSize: 18, textAlign: "right", minWidth: 0}}>{l.valeur}</b>
                </div>)}
              </Carte>}

              {(aide.presents.length > 0 || aide.horsNorme.length > 0 || aide.pasFait.length > 0 || aide.etapesFaites.length > 0) && <Carte titre="À savoir">
                {aide.horsNorme.map((x, i) => <div key={"h" + i} style={{fontSize: 17, color: ROUGE, marginBottom: 5}}>⚠ {x}</div>)}
                {aide.pasFait.map((x, i) => <div key={"n" + i} style={{fontSize: 17, color: ORANGE, marginBottom: 5}}>✖ {x}</div>)}
                {aide.presents.length > 0 && <div style={{fontSize: 17, marginBottom: 5}}>Présent : {aide.presents.join(", ")}</div>}
                {aide.etapesFaites.length > 0 && <div style={PETIT}>Étapes validées : {aide.etapesFaites.join(", ")}</div>}
              </Carte>}
            </div>
          </div>}
    </div>
  </div>);
}
