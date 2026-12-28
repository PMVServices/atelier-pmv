import React, {useState, useEffect, useCallback, useRef, useContext} from "react";
import {PersonneCtx} from "./Acces";
import {SUPA_URL, H, db} from "./supabase";
import {NoticeActivation} from "./Activation";
import {lancerImpression, telechargerHtml} from "./pdfUtils";
import {reunirStocks, qteEff, miniEff, maxiEff, estPrincipal, libelleGroupe, estBoite, refSansBoite, SUFFIXE_BOITE} from "./stockGroupes";
import {normEnt, analyserFeuille, profilFamille} from "./stockImport";
import {stockEnPause, alerteStock} from "./stockFige";
import {useEtatStock, ecrireEtatStock} from "./stockLien";

// ─── GESTION DE STOCK (démarrage : roulements 6XXX) ──────────────────────────────────────────────
// Principe : Excel garde le catalogue (références, dimensions, emplacements, mini/maxi, prix…), l'appli
// garde les quantités (entrées, sorties, inventaires, historique). L'import Excel met le catalogue à jour
// sans jamais écraser les quantités ; chaque mouvement est une ligne de stock_mouvements et un déclencheur
// de la base tient la quantité de stock_articles à jour (pas de calcul côté tablette, donc pas d'écart).

export const SQL_STOCK=`create table if not exists stock_articles (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz default now(),
  reference text not null unique,
  dimensions text,
  emplacement text,
  stock_mini integer,
  stock_maxi integer,
  prix_unitaire numeric,
  fournisseur1 text,
  fournisseur2 text,
  fournisseur3 text,
  quantite integer not null default 0
);

create table if not exists stock_mouvements (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz default now(),
  article_id uuid not null references stock_articles(id) on delete cascade,
  type text not null,
  delta integer not null,
  chantier text,
  utilisateur text,
  commentaire text
);
create index if not exists stock_mouvements_article_idx on stock_mouvements (article_id, created_at desc);

create table if not exists stock_codes (
  code text primary key,
  article_id uuid not null references stock_articles(id) on delete cascade,
  created_at timestamptz default now()
);

create or replace function stock_appliquer_mouvement()
returns trigger
language plpgsql
as $$
begin
  update stock_articles set quantite = quantite + new.delta where id = new.article_id;
  return new;
end;
$$;

do $$
begin
  if not exists (select 1 from pg_trigger where tgname = 'stock_mouvement_applique') then
    create trigger stock_mouvement_applique
    after insert on stock_mouvements
    for each row execute function stock_appliquer_mouvement();
  end if;
end;
$$;

do $$
declare t text;
begin
  foreach t in array array['stock_articles','stock_mouvements','stock_codes'] loop
    execute format('alter table %I enable row level security', t);
    if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = t and policyname = 'allow anon all') then
      execute format('create policy "allow anon all" on %I for all using (true) with check (true)', t);
    end if;
  end loop;
end;
$$;

notify pgrst, 'reload schema';`;

const MONO="ui-monospace,'SF Mono','Cascadia Mono',Menlo,Consolas,monospace";

// ─── Petits outils ───────────────────────────────────────────────────────────────────────────────
const cle=s=>String(s==null?"":s).normalize("NFD").replace(/[̀-ͯ]/g,"").replace(/×/g,"X").replace(/\s+/g," ").trim().toUpperCase();
const serieDe=ref=>{
  const t=String(ref||"").trim();
  { const f=familleDe(ref); if(f!=="Roulements"&&f!=="Garniture")return "Autre"; } // familles GV2, circlips, boîtes à bornes… : pas de séries
  const m=/^(\d{2})/.exec(t);
  if(m)return m[1]+"XX";
  const l=/^([A-Za-zÀ-ÿ]+)/.exec(t);
  return l?l[1].toUpperCase():"Autre";
};
// Famille d'une référence : roulements et garnitures se reconnaissent à la référence (chiffre en tête = roulement) ; les autres familles (GV2, circlips, boîtes à bornes,
// plaques à bornes, presse-étoupes, condensateurs, divers) sont rangées à l'import dans parametres_app (clé « stock_familles » : {référence: famille}), lue avec les articles.
let MAP_FAMILLES={};
const familleParDefaut=ref=>/^\d/.test(String(ref||"").trim())?"Roulements":"Garniture";
const familleDe=ref=>MAP_FAMILLES[ref]||familleParDefaut(ref);
// nombre de références : une garniture « boîte + étagère » compte une fois
const nbRefs=liste=>liste.filter(a=>!estBoite(a.reference)).length;
// Libellé utilisé dans Matériel à commander (même style que l'assistant : "GM CNK 12")
// « GM CNK 12 » pour la garniture ; « Circlips E45 », « Plaque à bornes PABO.2011 »… pour les autres familles (une référence nue comme « E45 » ne dirait rien)
const PREFIXE_DEMANDE={Circlips:"Circlips ",PAB:"Plaque à bornes ",BAB:"Boîte à bornes ",PE:"Presse-étoupe "};
const designationDemande=a=>{
  if(a.deuxStocks)return "GM "+a.groupe;
  if(a.groupe)return libelleGroupe(a," ou ");
  const f=familleDe(a.reference);
  if(f==="Garniture")return "GM "+a.reference;
  const p=PREFIXE_DEMANDE[f];
  if(!p||(f==="PE"&&/^PE\b/i.test(a.reference))||cle(a.reference).startsWith(cle(p).split(" ")[0]))return a.reference;
  return p+a.reference;
};
// catégorie de « Matériel à commander » qui correspond à la famille du stock
const categorieDemande=f=>f==="Roulements"?"Roulements":f==="Garniture"?"Garniture":f==="Condos"?"Condensateur":"Autre";
// Seuils lisibles : "stock voulu 4" quand mini = maxi (garniture), sinon "mini 2 · maxi 4"
const libSeuils=a=>{
  if(a.deuxStocks)return a.miniGroupe?"stock voulu "+a.miniGroupe+" (boîte "+(a.voulueBoite||0)+" + étagère "+(a.voulueEtagere||0)+")":"";
  const mi=miniEff(a),ma=maxiEff(a);
  const t=mi==null?(ma!=null?"maxi "+ma:""):(mi===ma?"stock voulu "+mi:"mini "+mi+(ma!=null?" · maxi "+ma:""));
  return a.groupe&&t?t+" (les 2 réunis)":t;
};
const FAMILLES=["Roulements","Garniture","GV2","Circlips","BAB","PAB","PE","Condos","Divers"];
const LIB_FAMILLE={Roulements:"Roulements",Garniture:"Garniture mécanique",GV2:"GV2",Circlips:"Circlips",BAB:"Boîtes à bornes",PAB:"Plaques à bornes (PAB)",PE:"Presse-étoupes (PE)",Condos:"Condensateurs",Divers:"Divers"};
// [[famille, articles], …] dans l'ordre des familles, sans les familles vides
const grouperParFamille=liste=>FAMILLES.map(f=>[f,liste.filter(a=>familleDe(a.reference)===f)]).filter(([,l])=>l.length);
function triRef(a,b){
  const na=parseInt(a.reference,10),nb=parseInt(b.reference,10);
  const va=isNaN(na)?Infinity:na,vb=isNaN(nb)?Infinity:nb;
  if(va!==vb)return va<vb?-1:1;
  return String(a.reference).localeCompare(String(b.reference),"fr",{numeric:true});
}
// Règle reprise de la colonne "A recommander ?" du fichier Excel : stock <= mini et stock < maxi.
const aRecommander=a=>{
  const q=qteEff(a),mi=miniEff(a),ma=maxiEff(a);
  if(mi==null)return false;
  return q<=mi&&(ma==null||q<ma);
};
const qteARecommander=a=>Math.max(0,(maxiEff(a)!=null?maxiEff(a):(miniEff(a)||0))-qteEff(a));
const fmtEuro=n=>(n==null||isNaN(n))?"":Number(n).toLocaleString("fr-FR",{style:"currency",currency:"EUR"});
const fmtDate=iso=>{
  const d=new Date(iso);if(isNaN(d.getTime()))return "";
  return d.toLocaleDateString("fr-FR",{day:"2-digit",month:"2-digit"})+" "+d.toLocaleTimeString("fr-FR",{hour:"2-digit",minute:"2-digit"});
};
const normChantier=v=>{const m=String(v||"").trim().match(/^(?:de)?(\d+)$/i);return m?"DE"+m[1]:String(v||"").trim();};
const esc=s=>String(s==null?"":s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;"}[c]));
const TYPES_MVT={initial:"Stock initial",entree:"Entrée",sortie:"Sortie",inventaire:"Inventaire",annulation:"Annulation"};

async function appel(methode,chemin,corps,prefer){
  try{
    const r=await fetch(SUPA_URL+"/rest/v1/"+chemin,{method:methode,headers:prefer?{...H,"Prefer":prefer}:H,body:corps!==undefined?JSON.stringify(corps):undefined});
    const data=await r.json().catch(()=>null);
    return {ok:r.ok,data,status:r.status};
  }catch(e){return {ok:false,data:null,status:0};}
}
async function enregistrerMouvement(m){
  const r=await appel("POST","stock_mouvements",m,"return=representation");
  return r.ok&&Array.isArray(r.data)&&r.data.length===1;
}
// Met à jour la table des familles (parametres_app « stock_familles » : {référence: famille}) : modifs = {référence: famille, ou null pour l'effacer}.
// Relit la table juste avant d'écrire pour ne pas écraser un changement fait entre-temps ; renvoie false si la lecture ou l'écriture échoue.
async function majFamilles(modifs){
  const r0=await appel("GET","parametres_app?select=valeur&cle=eq.stock_familles");
  if(!r0.ok||!Array.isArray(r0.data))return false;
  let carte={};
  if(r0.data[0]&&r0.data[0].valeur){try{carte=JSON.parse(r0.data[0].valeur)||{};}catch(e){carte={};}}
  Object.keys(modifs).forEach(k=>{if(modifs[k])carte[k]=modifs[k];else delete carte[k];});
  const r1=await appel("POST","parametres_app?on_conflict=cle",[{cle:"stock_familles",valeur:JSON.stringify(carte)}],"resolution=merge-duplicates,return=minimal");
  if(!r1.ok)return false;
  MAP_FAMILLES=carte;
  return true;
}
// ── Commandes en cours (demande du 28/10/2026) ──────────────────────────────────────────────────────────────────────────────────
// Après l'alerte « à renouveler », l'administrateur marque l'article « Commandé » (quantité, date, opérateur) : on voit alors « en commande · stock prévu N », le lendemain aussi.
// Rien à cliquer à la réception : la quantité reçue se calcule à partir des ENTRÉES enregistrées depuis la date de commande (poste douchette, session d'entrée ou saisie à la main) ;
// la commande se solde toute seule (réception partielle : « il en reste N »). Rangée dans parametres_app « stock_commandes » : {id de l'article principal : {ids, ref, qte, le, par}}.
const CLE_COMMANDES="stock_commandes";
const JOURS_RETARD_COMMANDE=7; // sans réception complète au bout de 7 jours, la commande est signalée en retard
async function lireCommandes(){
  const r=await appel("GET","parametres_app?select=valeur&cle=eq."+CLE_COMMANDES);
  if(!r.ok||!Array.isArray(r.data))return {ok:false,carte:{}};
  let carte={};
  if(r.data[0]&&r.data[0].valeur){try{carte=JSON.parse(r.data[0].valeur)||{};}catch(e){carte={};}}
  return {ok:true,carte};
}
// relit la table juste avant d'écrire (comme majFamilles) pour ne pas écraser un changement fait entre-temps ; modif(carte) renvoie la nouvelle table
async function majCommandes(modif){
  const l=await lireCommandes();
  if(!l.ok)return {ok:false,carte:{}};
  const carte=modif({...l.carte})||{};
  const r=await appel("POST","parametres_app?on_conflict=cle",[{cle:CLE_COMMANDES,valeur:JSON.stringify(carte)}],"resolution=merge-duplicates,return=minimal");
  return {ok:r.ok,carte:r.ok?carte:l.carte};
}
// entrées et annulations enregistrées depuis la plus ancienne commande ; null si la lecture échoue
async function lireEntreesDepuis(carte){
  const dates=Object.values(carte).map(o=>o.le).filter(Boolean).sort();
  if(!dates.length)return [];
  const r=await appel("GET","stock_mouvements?select=article_id,type,delta,created_at,commentaire&type=in.(entree,annulation)&created_at=gte."+encodeURIComponent(dates[0])+"&limit=5000");
  return r.ok&&Array.isArray(r.data)?r.data:null;
}
// quantité reçue : entrées sur les articles de la commande depuis sa date, moins les annulations d'entrées (une annulation négative ; celle d'une sortie est positive et ne compte pas)
// un remplissage de boîte déplace une pièce de l'étagère à la boîte : ce n'est pas une livraison
const recuCommande=(o,mouvements)=>Math.max(0,(mouvements||[]).filter(m=>(o.ids||[]).includes(m.article_id)&&new Date(m.created_at)>=new Date(o.le)&&!/remplissage/i.test(m.commentaire||"")).reduce((n,m)=>n+(m.type==="entree"?m.delta:m.type==="annulation"?Math.min(0,m.delta):0),0));
const dateCourte=iso=>{const d=new Date(iso);return isNaN(d.getTime())?"":d.toLocaleDateString("fr-FR",{day:"2-digit",month:"2-digit"});};
// Enregistre des changements d'articles faits dans la liste : un remplacement par article ; puis, pour les articles renommés, une seule écriture de la table des familles
// (le nom change, la catégorie suit) et l'ancien nom gardé comme code associé (les étiquettes déjà collées restent reconnues).
// changes : [{article, corps:{reference,dimensions,emplacement,stock_mini,stock_maxi}}] -> {faits, echecs:[{article,motif}], familleOk}
async function majArticles(changes){
  const faits=[],echecs=[];
  for(const c of changes){
    const r=await appel("PATCH","stock_articles?id=eq."+c.article.id,c.corps,"return=representation");
    if(r.ok&&Array.isArray(r.data)&&r.data.length===1)faits.push(c);
    else echecs.push({article:c.article,motif:(r.status===409||(r.data&&r.data.code==="23505"))?"un article porte déjà ce nom":"enregistrement refusé (connexion ?)"});
  }
  const renommes=faits.filter(c=>c.article.reference!==c.corps.reference);
  let familleOk=true;
  if(renommes.length){
    const modifs={};
    renommes.forEach(c=>{modifs[c.article.reference]=null;});
    renommes.forEach(c=>{const f=familleDe(c.article.reference);modifs[c.corps.reference]=f===familleParDefaut(c.corps.reference)?null:f;});
    familleOk=await majFamilles(modifs);
    for(const c of renommes){
      if(cle(c.article.reference)!==cle(c.corps.reference))await appel("POST","stock_codes?on_conflict=code",{code:c.article.reference,article_id:c.article.id},"resolution=merge-duplicates,return=minimal");
    }
  }
  return {faits,echecs,familleOk};
}
function telechargerFichier(blob,nom){
  const a=document.createElement("a");
  a.href=URL.createObjectURL(blob);a.download=nom;
  document.body.appendChild(a);a.click();document.body.removeChild(a);
  setTimeout(()=>URL.revokeObjectURL(a.href),10000);
}

// Articles du stock (partagés par la page et ses fenêtres). disponible=false tant que les tables n'existent pas.
function useStock(){
  const [etat,setEtat]=useState({articles:[],disponible:null});
  const recharger=useCallback(async()=>{
    try{
      // fetch direct (et non db.get) : db.get renvoie [] en cas de coupure réseau, ce qui viderait la liste à tort.
      const r=await fetch(SUPA_URL+"/rest/v1/stock_articles?select=*&order=reference&limit=5000",{headers:H});
      const rows=await r.json();
      if(Array.isArray(rows)){
        // familles des références hors roulements / garnitures (si la lecture échoue, on garde la table déjà connue)
        try{const rf=await fetch(SUPA_URL+"/rest/v1/parametres_app?select=valeur&cle=eq.stock_familles",{headers:H});const lf=await rf.json();if(rf.ok&&Array.isArray(lf)){let m={};if(lf[0]&&lf[0].valeur){try{m=JSON.parse(lf[0].valeur)||{};}catch(e){m={};}}MAP_FAMILLES=m;}}catch(e){/* table des familles conservée */}
        setEtat({articles:reunirStocks(rows.slice().sort(triRef)),disponible:true});return true;
      }
      if(rows&&rows.code==="PGRST205"){setEtat({articles:[],disponible:false});return false;}
    }catch(e){/* hors ligne : on garde l'état précédent */}
    return null;
  },[]);
  useEffect(()=>{
    recharger();
    const t=setInterval(recharger,60000);
    const auRetour=()=>{if(!document.hidden)recharger();};
    window.addEventListener("focus",recharger);
    document.addEventListener("visibilitychange",auRetour);
    return()=>{clearInterval(t);window.removeEventListener("focus",recharger);document.removeEventListener("visibilitychange",auRetour);};
  },[recharger]);
  return {articles:etat.articles,disponible:etat.disponible,recharger};
}

const CSS_STOCK=`
.stk{max-width:var(--lp,900px);margin:0 auto;padding:18px 16px 70px;color:#1A1A2E;font-size:15px;line-height:1.4}
.stk *{box-sizing:border-box}
.stk-tete h2{font-size:20px;margin:0}
.stk-sous{font-size:12.5px;color:#9CA3AF;margin:3px 0 0}
.stk-actions{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;margin:14px 0 12px}
.stk-big{min-height:60px;border-radius:14px;border:2px solid #BFC8D4;background:#fff;font-weight:700;font-size:16px;cursor:pointer;padding:8px 14px !important;display:flex;align-items:center;justify-content:center;gap:8px;color:#1A1A2E;text-align:center;font-family:inherit}
.stk-big--p{background:#1B4F8A;border-color:#1B4F8A;color:#fff}
.stk-big[disabled]{opacity:.5;cursor:not-allowed}
.stk-resume{display:flex;flex-wrap:wrap;gap:6px 16px;font-size:13.5px;color:#4B5563;margin:0 0 12px}
.stk-resume b{color:#1A1A2E}
.stk-champ{width:100%;min-height:52px;border:1.5px solid #BFC8D4;border-radius:12px;padding:10px 14px !important;font-size:16px;background:#fff;font-family:inherit;color:#1A1A2E}
.stk-chips{display:flex;flex-wrap:wrap;gap:8px;margin:10px 0 0}
.stk-chip{min-height:44px;border-radius:999px;border:1.5px solid #D1D5DB;background:#fff;font-weight:600;font-size:14px;cursor:pointer;padding:0 16px !important;color:#4B5563;font-family:inherit}
.stk-chip.on{border-color:#1B4F8A;background:#EEF4FF;color:#1B4F8A}
.stk-liste{display:flex;flex-direction:column;gap:8px;margin-top:14px}
.stk-carte{display:grid;grid-template-columns:1fr auto;align-items:center;gap:4px 14px;background:#fff;border:1px solid #E2E6EA;border-radius:12px;padding:12px 14px !important;min-height:72px;cursor:pointer;text-align:left;width:100%;color:#1A1A2E;font-family:inherit}
.stk-carte.bas{border-color:#F3D9A8;background:#FFFCF5}
.stk-carte.vide{border-color:#F4B4BC;background:#FFF7F8}
.stk-ref{font-family:${MONO};font-weight:700;font-size:17px;overflow-wrap:anywhere}
.stk-sub{font-size:12.5px;color:#6B7280;margin-top:2px}
.stk-qte{font-size:30px;font-weight:700;font-variant-numeric:tabular-nums;text-align:right;line-height:1}
.stk-qte small{display:block;font-size:11px;font-weight:600;color:#6B7280;margin-top:3px}
.stk-qte.bas{color:#B45309}
.stk-qte.vide{color:#D73A49}
.stk-badge{display:inline-flex;align-items:center;border-radius:999px;padding:2px 9px;font-size:11.5px;font-weight:700;background:#FFF3DC;color:#8A4B00;border:1px solid #F3D19A;margin-left:8px;vertical-align:middle}
.stk-badge--r{background:#FFF1F2;color:#B42318;border-color:#F4B4BC}
.stk-badge--boite{background:#1B4F8A;color:#fff;border-color:#1B4F8A}
.stk-badge--etag{background:#EEF4FF;color:#1B4F8A;border-color:#AFC6E6}
.stk-vide{text-align:center;padding:36px 16px;color:#6B7280;background:#fff;border:1px dashed #D1D5DB;border-radius:12px;display:flex;flex-direction:column;align-items:center;gap:14px}
.stk-voile{position:fixed;inset:0;background:rgba(15,23,42,.55);z-index:300;display:flex;align-items:center;justify-content:center;padding:12px}
.stk-feuille{background:#fff;border-radius:16px;width:100%;max-width:560px;max-height:94vh;display:flex;flex-direction:column;box-shadow:0 12px 40px rgba(0,0,0,.3);color:#1A1A2E}
.stk-large{max-width:800px}
.stk-xl{max-width:1180px}
.stk-feuille-tete{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:12px 16px;border-bottom:1px solid #EEF1F5}
.stk-feuille-tete h2{font-size:18px;margin:0;overflow-wrap:anywhere}
.stk-x{flex:none;width:44px;height:44px;border-radius:10px;border:0;background:#F3F4F6;font-size:18px;cursor:pointer;padding:0 !important;display:flex;align-items:center;justify-content:center;color:#4B5563}
.stk-corps{padding:14px 16px 18px;overflow-y:auto;display:flex;flex-direction:column;gap:14px}
.stk-stock{display:flex;align-items:flex-end;justify-content:space-between;gap:12px;flex-wrap:wrap}
.stk-stock-n{font-size:46px;font-weight:700;line-height:1;font-variant-numeric:tabular-nums}
.stk-stock-n.bas{color:#B45309}
.stk-stock-n.vide{color:#D73A49}
.stk-infos{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:8px 14px;font-size:13.5px;color:#4B5563}
.stk-infos b{display:block;font-size:11px;letter-spacing:.06em;text-transform:uppercase;color:#6B7280;font-weight:700}
.stk-seg{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}
.stk-seg button{min-height:52px;border-radius:12px;border:1.5px solid #BFC8D4;background:#fff;font-weight:700;font-size:16px;cursor:pointer;padding:0 8px !important;color:#1A1A2E;font-family:inherit}
.stk-seg button.on{border-color:#1B4F8A;background:#EEF4FF;color:#1B4F8A;box-shadow:inset 0 0 0 1px #1B4F8A}
.stk-seg button.on.sortie{border-color:#D73A49;background:#FFF1F2;color:#B42318;box-shadow:inset 0 0 0 1px #D73A49}
.stk-seg button.on.entree{border-color:#22863A;background:#E9F6EC;color:#1B6B2E;box-shadow:inset 0 0 0 1px #22863A}
.stk-lib{font-size:12px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:#667085;display:block;margin-bottom:6px}
.stk-qs{display:inline-flex;align-items:center;border:1.5px solid #BFC8D4;border-radius:12px;overflow:hidden;background:#fff}
.stk-qs button{width:60px;height:56px;border:0;background:#F5F6F8;font-size:26px;font-weight:700;cursor:pointer;padding:0 !important;display:flex;align-items:center;justify-content:center;color:#1A1A2E}
.stk-qs input{width:84px;height:56px;border:0;text-align:center;font-size:22px !important;font-weight:700;padding:0 !important;background:#fff;font-variant-numeric:tabular-nums;font-family:inherit}
.stk-rang{display:flex;flex-wrap:wrap;gap:8px}
.stk-tech{min-height:46px;border-radius:12px;border:1.5px solid #BFC8D4;background:#fff;font-weight:700;font-size:15px;cursor:pointer;padding:0 14px !important;color:#1A1A2E;font-family:inherit}
.stk-tech.on{border-color:#1B4F8A;background:#EEF4FF;color:#1B4F8A;box-shadow:inset 0 0 0 1px #1B4F8A}
.stk-btn{min-height:54px;border-radius:12px;border:1.5px solid #BFC8D4;background:#fff;font-weight:700;font-size:16px;cursor:pointer;padding:0 18px !important;color:#1A1A2E;font-family:inherit}
.stk-btn--p{background:#1B4F8A;border-color:#1B4F8A;color:#fff}
.stk-btn--r{background:#D73A49;border-color:#D73A49;color:#fff}
.stk-btn--v{background:#22863A;border-color:#22863A;color:#fff}
.stk-btn--s{min-height:46px;font-size:14px;padding:0 14px !important}
.stk-btn[disabled]{opacity:.45;cursor:not-allowed}
.stk-aide{font-size:13px;color:#667085;margin:0}
.stk-alerte{background:#FFF1F2;border:1px solid #D73A49;color:#8A1F2B;border-radius:10px;padding:9px 12px;font-size:13.5px}
.stk-ok{background:#E9F6EC;border:1px solid #22863A;color:#1B6B2E;border-radius:10px;padding:9px 12px;font-size:13.5px}
.stk-info{background:#EEF4FF;border:1px solid #AFC6E6;color:#1B4F8A;border-radius:10px;padding:9px 12px;font-size:13.5px}
.stk-histo{display:flex;flex-direction:column;font-size:13.5px}
.stk-histo>div{display:flex;gap:4px 12px;align-items:baseline;padding:7px 0;border-bottom:1px solid #EEF1F5;flex-wrap:wrap}
.stk-histo .d{color:#6B7280;min-width:92px}
.stk-histo .q{font-weight:700;font-variant-numeric:tabular-nums;min-width:44px}
.stk-histo .q.neg{color:#B42318}
.stk-histo .q.pos{color:#1B6B2E}
.stk-code{display:flex;align-items:center;gap:14px;flex-wrap:wrap}
.stk-code .qr{width:78px;height:78px;flex:none;background:#fff;border:1px solid #E2E6EA;border-radius:8px;padding:6px}
.stk-code .qr svg{width:100%;height:100%;display:block}
.stk-toast{position:fixed;left:50%;bottom:22px;transform:translateX(-50%);background:#1A1A2E;color:#fff;border-radius:12px;padding:12px 18px;font-weight:600;z-index:500;max-width:90vw;box-shadow:0 6px 24px rgba(0,0,0,.35);text-align:center}
.stk-scan{position:fixed;inset:0;background:#000;z-index:400;display:flex;flex-direction:column;color:#fff}
.stk-scan video{flex:1;min-height:0;width:100%;object-fit:cover;background:#000}
.stk-viseur{position:absolute;left:50%;top:42%;width:min(62vw,320px);aspect-ratio:1;transform:translate(-50%,-50%);border:3px solid rgba(255,255,255,.92);border-radius:18px;box-shadow:0 0 0 9999px rgba(0,0,0,.42);pointer-events:none}
.stk-scan-haut{position:absolute;top:0;left:0;right:0;padding:12px 16px;display:flex;justify-content:space-between;align-items:center;gap:10px;background:linear-gradient(#000b,#0000);z-index:2}
.stk-scan-bas{padding:14px 16px calc(14px + env(safe-area-inset-bottom,0px));background:#0B1220;display:flex;flex-direction:column;gap:10px}
.stk-scan-bas .stk-champ{background:#fff}
.stk-voile.haut{z-index:500}
.stk-cam{position:relative;height:26vh;min-height:150px;max-height:260px;background:#000;border-radius:14px;overflow:hidden;flex:none}
.stk-cam video{width:100%;height:100%;object-fit:cover;display:block}
.stk-viseur-c{position:absolute;inset:12% 24%;border:3px solid rgba(255,255,255,.92);border-radius:14px;pointer-events:none;box-shadow:0 0 0 9999px rgba(0,0,0,.28)}
.stk-cam-msg{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;text-align:center;padding:12px;color:#fff;font-size:14px;background:#111}
.stk-session{position:fixed;inset:0;z-index:400;background:#F5F6F8;display:flex;flex-direction:column;color:#1A1A2E}
.stk-session-tete{display:flex;align-items:center;gap:10px;padding:10px 14px;background:#fff;border-bottom:1px solid #E2E6EA}
.stk-session-tete .stk-mode{flex:1}
.stk-mode{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.stk-mode button{min-height:52px;border-radius:12px;border:2px solid #BFC8D4;background:#fff;font-weight:700;font-size:17px;cursor:pointer;padding:0 8px !important;color:#4B5563;font-family:inherit}
.stk-mode button.on.sortie{border-color:#D73A49;background:#FFF1F2;color:#B42318}
.stk-mode button.on.entree{border-color:#22863A;background:#E9F6EC;color:#1B6B2E}
.stk-session-corps{flex:1;min-height:0;overflow-y:auto;padding:12px 14px;display:flex;flex-direction:column;gap:10px}
.stk-session-pied{padding:10px 14px calc(10px + env(safe-area-inset-bottom,0px));background:#fff;border-top:1px solid #E2E6EA;display:flex;flex-direction:column;gap:8px}
.stk-msg{border-radius:10px;padding:8px 12px;font-size:14px;font-weight:600}
.stk-msg.ok{background:#E9F6EC;color:#1B6B2E}
.stk-msg.err{background:#FFF1F2;color:#B42318;display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap}
.stk-lignes{display:flex;flex-direction:column;gap:8px}
.stk-ligne{display:grid;grid-template-columns:1fr auto auto;gap:6px 10px;align-items:center;background:#fff;border:1px solid #E2E6EA;border-radius:12px;padding:10px 12px}
.stk-ligne.flash{animation:stkflash 1s}
@keyframes stkflash{0%{background:#C9EED3}100%{background:#fff}}
.stk-ligne .stk-ref{font-size:17px}
.stk-ligne.alerte{border-color:#F4B4BC;background:#FFF7F8}
.stk-qs--s button{width:48px;height:48px;font-size:22px}
.stk-qs--s input{width:56px;height:48px;font-size:20px !important}
.stk-rm{width:40px;height:40px;border:0;background:transparent;color:#6B7280;font-size:18px;cursor:pointer;border-radius:10px;padding:0 !important}
.stk-sugg{display:flex;flex-direction:column;gap:6px}
.stk-select{min-height:46px;border:1.5px solid #BFC8D4;border-radius:10px;padding:6px 10px !important;font-size:15px !important;font-weight:700;background:#fff;font-family:inherit;color:#1A1A2E}
.stk-duo{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:14px 0 10px}
.stk-grand{min-height:96px;border-radius:16px;border:2px solid;font-weight:700;font-size:20px;cursor:pointer;padding:10px 14px !important;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;font-family:inherit}
.stk-grand small{font-size:12.5px;font-weight:600;opacity:.85}
.stk-grand--s{border-color:#D73A49;background:#D73A49;color:#fff}
.stk-grand--e{border-color:#22863A;background:#22863A;color:#fff}
.stk-grand[disabled]{opacity:.45;cursor:not-allowed}
.stk-barre{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:6px}
.stk-outils{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:8px;margin:12px 0 4px}
.stk-outils button{min-height:46px;border-radius:12px;border:1.5px solid #BFC8D4;background:#fff;font-weight:600;font-size:14px;cursor:pointer;padding:0 10px !important;color:#1A1A2E;font-family:inherit}
.stk-outils button[disabled]{opacity:.5;cursor:not-allowed}
.stk-titre{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin:20px 0 8px}
.stk-titre h3{font-size:16px;margin:0}
.stk-reno{display:grid;grid-template-columns:1fr auto;gap:6px 12px;align-items:center;background:#fff;border:1px solid #F3D9A8;border-radius:12px;padding:10px 12px}
.stk-reno.vide{border-color:#F4B4BC;background:#FFF7F8}
.stk-reno .act{display:flex;flex-direction:column;align-items:flex-end;gap:4px}
.stk-ok-pill{display:inline-flex;align-items:center;border-radius:999px;padding:4px 10px;font-size:12.5px;font-weight:700;background:#E9F6EC;color:#1B6B2E}
.stk-ecart{display:inline-flex;align-items:center;justify-content:center;min-width:48px;border-radius:999px;padding:4px 10px;font-size:14px;font-weight:700}
.stk-ecart.ok{background:#E9F6EC;color:#1B6B2E}
.stk-ecart.pos{background:#FFF3DC;color:#8A4B00}
.stk-ecart.neg{background:#FFF1F2;color:#B42318}
.stk-gros-input{width:100%;max-width:260px;min-height:84px;border:2px solid #1B4F8A;border-radius:16px;text-align:center;font-size:44px !important;font-weight:700;padding:0 !important;font-variant-numeric:tabular-nums;font-family:inherit;background:#fff;color:#1A1A2E}
.stk-grand--i{border-color:#1B4F8A;background:#1B4F8A;color:#fff;min-height:72px;flex-direction:row;gap:10px;margin-bottom:10px;width:100%}
.stk-rien{background:#E9F6EC;border:1px solid #22863A;color:#1B6B2E;border-radius:12px;padding:14px;font-weight:600;text-align:center}
.stk-liste-sel{border:1px solid #E2E6EA;border-radius:12px;max-height:260px;overflow-y:auto;padding:6px 10px;display:grid;grid-template-columns:repeat(auto-fill,minmax(170px,1fr));gap:2px 12px}
.stk-liste-sel label{display:flex;align-items:center;gap:8px;min-height:40px;font-size:14px;font-family:${MONO}}
.stk-liste-titre{grid-column:1/-1;font-size:11.5px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:#667085;padding:8px 0 2px}
/* catégories : des boutons qui retournent à la ligne (9 catégories ne tiennent pas sur une ligne de téléphone) */
.stk-fams{display:flex;flex-wrap:wrap;gap:8px}
.stk-fams button{flex:1 1 auto;min-width:0;font-size:14px;min-height:46px;padding:0 12px !important}
.stk-mode button.on.fam{border-color:#1B4F8A;background:#EEF4FF;color:#1B4F8A}
.stk-liste-sel input{width:22px;height:22px;min-height:0 !important;padding:0 !important}
.stk-champs{display:grid;grid-template-columns:repeat(auto-fit,minmax(120px,1fr));gap:10px}
.stk-champs label span{display:block;font-size:11.5px;font-weight:700;color:#667085;margin-bottom:4px;text-transform:uppercase;letter-spacing:.04em}
.stk-champs input,.stk-champs select{width:100%;min-height:46px;border:1.5px solid #BFC8D4;border-radius:10px;padding:8px 10px !important;font-size:15px !important;background:#fff;font-family:inherit}
.stk-table{width:100%;border-collapse:collapse;font-size:13px}
.stk-table th{text-align:left;font-size:11px;letter-spacing:.05em;text-transform:uppercase;color:#6B7280;padding:6px 8px;border-bottom:1px solid #E2E6EA}
.stk-table td{padding:6px 8px;border-bottom:1px solid #F1F3F5;font-variant-numeric:tabular-nums}
.stk-table td:first-child{font-family:${MONO};font-weight:600}
.stk-apercu{border:1px solid #E2E6EA;border-radius:10px;background:#E5E7EB;overflow:hidden;position:relative}
.stk-apercu iframe{border:0;background:#fff;position:absolute;left:0;top:0;transform-origin:0 0}
/* boutons d'action : Sortie / Entrée côte à côte sur téléphone, les quatre (ou trois) sur une ligne sur ordinateur */
.stk-acts{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:14px 0 12px}
.stk-acts .stk-grand{margin:0;width:100%;min-height:84px}
.stk-acts .stk-grand--w{grid-column:1/-1;border-color:#1B4F8A;background:#1B4F8A;color:#fff}
.stk-acts .stk-grand--i{grid-column:1/-1;min-height:64px}
@media (min-width:900px){
  .stk-acts{grid-template-columns:repeat(auto-fit,minmax(200px,1fr));max-width:1000px}
  .stk-acts .stk-grand,.stk-acts .stk-grand--w,.stk-acts .stk-grand--i{grid-column:auto;min-height:76px;flex-direction:column;font-size:17px;margin:0}
}
/* Liste des articles (administrateur) : une ligne par article, modifiable sur place */
.stk-barre-liste{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
.stk-barre-liste .stk-champ{flex:1 1 240px;width:auto}
.stk-lt{display:flex;flex-direction:column;gap:6px;margin-top:10px}
.stk-lh{display:none}
.stk-lg{font-size:12px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:#667085;padding:12px 2px 0}
.stk-lr{display:grid;grid-template-columns:minmax(0,1fr) auto;grid-template-areas:"ref qte" "dim qte" "meta qte";gap:2px 12px;align-items:center;background:#fff;border:1px solid #E2E6EA;border-radius:12px;padding:10px 14px !important;text-align:left;width:100%;color:#1A1A2E;font-family:inherit}
button.stk-lr{cursor:pointer;min-height:64px}
.stk-lr.bas{border-color:#F3D9A8;background:#FFFCF5}
.stk-lr.vide{border-color:#F4B4BC;background:#FFF7F8}
.stk-lr.chg{border-color:#E8720C;background:#FFFBF2}
.stk-lr.err{border-color:#D73A49;background:#FFF5F5}
.stk-lr .c-ref{grid-area:ref;min-width:0}
.stk-lr .c-dim{grid-area:dim;font-size:12.5px;color:#6B7280;overflow-wrap:anywhere}
.stk-lr .c-meta{grid-area:meta;font-size:12px;color:#6B7280}
.stk-lr .c-qte{grid-area:qte}
.stk-lr .c-emp,.stk-lr .c-mini,.stk-lr .c-maxi{display:none}
.stk-lr.stk-le{grid-template-columns:repeat(3,minmax(0,1fr));grid-template-areas:"ref ref ref" "dim dim dim" "emp mini maxi" "qte qte qte";gap:8px 10px}
.stk-lr.stk-le .c-emp{display:block;grid-area:emp}
.stk-lr.stk-le .c-mini{display:block;grid-area:mini}
.stk-lr.stk-le .c-maxi{display:block;grid-area:maxi}
.stk-lr.stk-le .c-qte{text-align:left;font-size:14px;font-weight:600;color:#4B5563}
.stk-pre{display:inline}
.stk-lien{background:none;border:0;color:#1B4F8A;text-decoration:underline;cursor:pointer;padding:0 6px !important;font-size:13px !important;font-family:inherit;font-weight:600}
.stk-lr.stk-le .c-qte small{display:inline;margin-left:6px;font-size:12px;font-weight:600;color:#6B7280}
.stk-lab{display:block;font-size:11px;font-weight:700;letter-spacing:.05em;text-transform:uppercase;color:#667085;margin-bottom:3px}
.stk-li{width:100%;min-height:42px;border:1.5px solid #BFC8D4;border-radius:8px;padding:6px 9px !important;font-size:15px !important;background:#fff;font-family:inherit;color:#1A1A2E}
.stk-li.chg{border-color:#E8720C;background:#FFF8E1}
.stk-li:disabled{background:#F3F4F6}
.stk-erreur-ligne{grid-column:1/-1;font-size:12px;color:#B42318;font-weight:600}
.stk-barre-edit{position:sticky;bottom:calc(8px + env(safe-area-inset-bottom,0px));z-index:30;display:flex;flex-wrap:wrap;gap:8px 12px;align-items:center;justify-content:space-between;margin-top:12px;background:#fff;border:1.5px solid #1B4F8A;border-radius:12px;padding:10px 12px;box-shadow:0 6px 22px rgba(0,0,0,.18)}
@media (min-width:900px){
  .stk-lh,.stk-lr,.stk-lr.stk-le{grid-template-columns:minmax(170px,1.6fr) minmax(130px,1.5fr) minmax(90px,.7fr) 96px 70px 70px;grid-template-areas:none;gap:0 12px}
  .stk-lh{display:grid;font-size:11px;font-weight:700;letter-spacing:.05em;text-transform:uppercase;color:#667085;padding:0 14px}
  .stk-lh span:nth-child(n+4){text-align:right}
  .stk-lr .c-ref,.stk-lr .c-dim,.stk-lr .c-emp,.stk-lr .c-qte,.stk-lr .c-mini,.stk-lr .c-maxi,.stk-lr.stk-le .c-emp,.stk-lr.stk-le .c-mini,.stk-lr.stk-le .c-maxi{grid-area:auto}
  .stk-lr .c-meta{display:none}
  .stk-lr .c-emp,.stk-lr .c-mini,.stk-lr .c-maxi{display:block;font-size:13.5px;color:#4B5563}
  .stk-lr .c-qte,.stk-lr .c-mini,.stk-lr .c-maxi,.stk-lr.stk-le .c-qte{text-align:right}
  .stk-lr .c-qte{font-size:20px;font-weight:700}
  .stk-lr .c-dim{font-size:13.5px}
  .stk-lab,.stk-pre{display:none}
  .stk-lr.stk-le .c-qte small{display:block;margin:0}
  .stk-lr.stk-le .c-qte{line-height:1.25}
  button.stk-lr{min-height:0;padding:8px 14px !important}
  .stk-lr.stk-le .c-qte{font-size:16px}
}
/* Ordinateur (≥ 1000 px) : la page prend toute la largeur ; listes sur plusieurs colonnes, gros boutons plafonnés */
@media (min-width:1000px){
  .stk-liste{display:grid;grid-template-columns:repeat(auto-fill,minmax(440px,1fr));gap:10px;align-items:start}
  .stk-duo{grid-template-columns:repeat(2,minmax(0,440px))}
  .stk-grand--i{width:min(100%,560px)}
  .stk-mode.stk-fams button{flex:0 0 auto;min-width:130px}
}
/* Feuille « Fournisseurs et prix » : une carte par référence sur téléphone / tablette, une ligne de tableau dès 900 px */
.stk-fp-l{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px 10px;align-items:end;background:#fff;border:1px solid #E2E6EA;border-radius:12px;padding:10px 12px}
.stk-fp-l.chg{border-color:#E8720C;background:#FFFBF2}
.stk-fp-l.err{border-color:#D73A49;background:#FFF5F5}
.stk-fp-ref{grid-column:1/-1;min-width:0}
.stk-fp-dim{display:block;font-size:12.5px;color:#6B7280;overflow-wrap:anywhere}
.stk-fp-c{display:block;min-width:0}
.stk-fp-lab{display:block;font-size:11px;font-weight:700;letter-spacing:.05em;text-transform:uppercase;color:#667085;margin-bottom:3px}
.stk-fp-tete{display:none}
.stk-fp-manque{color:#B42318}
@media (min-width:900px){
  .stk-fp-tete,.stk-fp-l{grid-template-columns:minmax(170px,1.3fr) repeat(3,minmax(110px,1fr)) 110px;gap:0 10px;align-items:center}
  .stk-fp-tete{display:grid;font-size:11px;font-weight:700;letter-spacing:.05em;text-transform:uppercase;color:#667085;padding:0 12px 4px}
  .stk-fp-ref{grid-column:auto}
  .stk-fp-lab{display:none}
}
`;

// ─── Fenêtre (feuille) ───────────────────────────────────────────────────────────────────────────
function Feuille({titre,onFermer,large,xl,haut,children}){
  useEffect(()=>{
    const prec=document.body.style.overflow;
    document.body.style.overflow="hidden";
    return()=>{document.body.style.overflow=prec;};
  },[]);
  return(<div className={"stk-voile"+(haut?" haut":"")} onClick={e=>{if(e.target===e.currentTarget)onFermer();}}>
    <div className={"stk-feuille"+(large?" stk-large":"")+(xl?" stk-xl":"")} role="dialog" aria-label={titre}>
      <div className="stk-feuille-tete"><h2>{titre}</h2><button type="button" className="stk-x" onClick={onFermer} aria-label="Fermer">✕</button></div>
      <div className="stk-corps">{children}</div>
    </div>
  </div>);
}

// ─── Scanner caméra ──────────────────────────────────────────────────────────────────────────────
// Détecteur natif du navigateur (BarcodeDetector : tous formats, Chrome Android) ; à défaut jsQR (QR codes seulement).
// Une douchette Bluetooth/USB "clavier" passe par le champ de saisie : elle tape le code puis Entrée.
function ScanneurCode({titre,aide,onCode,onFermer,continu,integre}){
  const videoRef=useRef(null);
  const codeRef=useRef(onCode);codeRef.current=onCode;
  const [etat,setEtat]=useState("demarrage"); // demarrage | actif | erreur
  const [erreur,setErreur]=useState("");
  const [saisie,setSaisie]=useState(false);
  const [texte,setTexte]=useState("");
  const [moteur,setMoteur]=useState("");
  useEffect(()=>{
    let arrete=false,flux=null,minuterie=null,trouve=false,dernier="",dernierT=0;
    async function demarrer(){
      if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia){
        setErreur("La caméra n'est pas disponible ici (navigateur ou connexion non sécurisée).");setEtat("erreur");return;
      }
      try{
        flux=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:"environment"},width:{ideal:1280},height:{ideal:720}},audio:false});
      }catch(e){
        setErreur(e&&e.name==="NotAllowedError"?"Autorisez l'accès à la caméra dans le navigateur, puis rouvrez le scanner.":"Impossible d'ouvrir la caméra ("+((e&&e.name)||"erreur")+").");
        setEtat("erreur");return;
      }
      if(arrete){flux.getTracks().forEach(t=>t.stop());return;}
      const v=videoRef.current;
      v.srcObject=flux;v.setAttribute("playsinline","true");v.muted=true;
      try{await v.play();}catch(e){}
      setEtat("actif");
      let detecter=null;
      if(typeof window.BarcodeDetector==="function"){
        try{
          const formats=await window.BarcodeDetector.getSupportedFormats();
          const det=new window.BarcodeDetector({formats});
          detecter=async()=>{const r=await det.detect(v);return r&&r[0]?r[0].rawValue:null;};
          setMoteur("natif");
        }catch(e){detecter=null;}
      }
      if(!detecter){
        const jsQR=(await import("jsqr")).default;
        const c=document.createElement("canvas");
        const ctx=c.getContext("2d",{willReadFrequently:true});
        detecter=async()=>{
          const w=v.videoWidth,h=v.videoHeight;
          if(!w||!h)return null;
          const k=Math.min(1,1024/w);
          c.width=Math.round(w*k);c.height=Math.round(h*k);
          ctx.drawImage(v,0,0,c.width,c.height);
          const img=ctx.getImageData(0,0,c.width,c.height);
          const r=jsQR(img.data,img.width,img.height,{inversionAttempts:"dontInvert"});
          return r?r.data:null;
        };
        setMoteur("qr");
      }
      const boucle=async()=>{
        if(arrete)return;
        try{
          const code=await detecter();
          if(code&&continu){
            // scans à la chaîne : le même code n'est pas repris avant 1,5 s
            if(code!==dernier||Date.now()-dernierT>1500){
              dernier=code;dernierT=Date.now();
              if(navigator.vibrate)navigator.vibrate(60);
              codeRef.current(code);
            }
          }else if(code&&!trouve){
            trouve=true;
            if(navigator.vibrate)navigator.vibrate(60);
            codeRef.current(code);
            return;
          }
        }catch(e){}
        minuterie=setTimeout(boucle,140);
      };
      boucle();
    }
    demarrer();
    return()=>{arrete=true;clearTimeout(minuterie);if(flux)flux.getTracks().forEach(t=>t.stop());};
  },[]);
  function validerSaisie(){const t=texte.trim();if(t)codeRef.current(t);}
  if(integre){
    return(<div className="stk-cam">
      <video ref={videoRef} autoPlay playsInline muted/>
      {etat==="actif"&&<div className="stk-viseur-c" aria-hidden="true"/>}
      {etat!=="actif"&&<div className="stk-cam-msg">{etat==="erreur"?erreur:"Ouverture de la caméra…"}</div>}
    </div>);
  }
  return(<div className="stk-scan">
    <div className="stk-scan-haut">
      <strong style={{fontSize:16}}>{titre}</strong>
      <button type="button" className="stk-x" onClick={onFermer} aria-label="Fermer le scanner" style={{background:"rgba(255,255,255,.18)",color:"#fff"}}>✕</button>
    </div>
    <video ref={videoRef} autoPlay playsInline muted/>
    {etat==="actif"&&<div className="stk-viseur" aria-hidden="true"/>}
    <div className="stk-scan-bas">
      {etat==="demarrage"&&<div style={{textAlign:"center"}}>Ouverture de la caméra…</div>}
      {etat==="erreur"&&<div className="stk-alerte">{erreur}</div>}
      {etat==="actif"&&<div style={{textAlign:"center",fontSize:14}}>{aide||"Cadrez l'étiquette dans le carré."}{moteur==="qr"&&<span style={{display:"block",fontSize:12,opacity:.75}}>Ce navigateur ne lit que les QR codes.</span>}</div>}
      {saisie
        ?<div style={{display:"flex",gap:8}}>
          <input className="stk-champ" value={texte} onChange={e=>setTexte(e.target.value)} onKeyDown={e=>{if(e.key==="Enter")validerSaisie();}} placeholder="Code ou référence" autoComplete="off" autoFocus/>
          <button type="button" className="stk-btn stk-btn--p" onClick={validerSaisie}>OK</button>
        </div>
        :<button type="button" className="stk-btn" onClick={()=>setSaisie(true)} style={{background:"transparent",color:"#fff",borderColor:"rgba(255,255,255,.5)"}}>⌨ Saisir ou scanner avec une douchette</button>}
    </div>
  </div>);
}

// ─── Code-barres / QR : génération ───────────────────────────────────────────────────────────────
async function codeSvg(type,texte){
  if(type==="qr"){
    const mod=await import("qrcode");const QR=mod.default||mod;
    return await QR.toString(texte,{type:"svg",margin:2,errorCorrectionLevel:"M"});
  }
  const mod=await import("jsbarcode");const JsBarcode=mod.default||mod;
  const svg=document.createElementNS("http://www.w3.org/2000/svg","svg");
  JsBarcode(svg,texte,{format:"CODE128",displayValue:false,margin:0,width:2,height:60});
  const w=parseFloat(svg.getAttribute("width")),h=parseFloat(svg.getAttribute("height"));
  svg.setAttribute("viewBox","0 0 "+w+" "+h);
  svg.removeAttribute("width");svg.removeAttribute("height");
  svg.setAttribute("preserveAspectRatio","none");
  return svg.outerHTML;
}

const PRESETS=[
  {id:"papier",nom:"Papier simple, à découper (50 × 25 mm, 4 × 10)",w:50,h:25,cols:4,rows:10,mTop:15,mLeft:5,gapX:0,gapY:0,bordure:true},
  {id:"l7160",nom:"Planche adhésive 63,5 × 38,1 mm (21 par page, type Avery L7160)",w:63.5,h:38.1,cols:3,rows:7,mTop:15.1,mLeft:7.2,gapX:2.5,gapY:0,bordure:false},
  {id:"perso",nom:"Autre taille (réglages ci-dessous)",w:50,h:25,cols:4,rows:10,mTop:15,mLeft:5,gapX:0,gapY:0,bordure:true},
];

// lenMax : longueur de la plus longue référence de la planche, pour une taille de police identique partout.
// Taille de police (pt) d'un nom long qui passe à la ligne dans un cadre largeur × hauteur (mm) : la plus grande qui tient, entre 11 et 5,5 pt
const taillePourTexte=(n,largeur,hauteur)=>{
  for(let f=11;f>=5.5;f-=0.5){
    const parLigne=Math.max(1,Math.floor(largeur/(0.58*f*0.3528)));
    if(Math.ceil(n/parLigne)*1.12*f*0.3528<=hauteur)return f;
  }
  return 5.5;
};
// référence écrite sur l'étiquette : sans « BOITE » pour une garniture à deux stocks, où la mention BOÎTE ou ÉTAGÈRE est à part
const refImprimee=a=>a.deuxStocks?refSansBoite(a.reference):String(a.reference);
function etiquetteInterieur(a,svg,w,h,type,lenMax){
  const tag=a.deuxStocks?(estBoite(a.reference)?'<em class="tag boite">BOÎTE</em>':'<em class="tag">ÉTAGÈRE</em>'):"";
  const ref=esc(refImprimee(a)),dim=esc(a.dimensions||""),emp=a.emplacement?esc("Empl. "+a.emplacement):"";
  const n=refImprimee(a).length;
  // planche de désignations longues (plus de 18 caractères) : chaque étiquette adapte sa taille et passe à la ligne ; sinon taille identique partout
  const longue=(lenMax||n)>18;
  const len=Math.max(8,lenMax||n);
  if(type==="qr"){
    const q=Math.min(h-3,w*0.46);
    const tw=Math.max(8,w-q-5);
    if(longue){
      const fsL=taillePourTexte(n,tw,h-3-(dim?3.2:0)-(emp?3.2:0)-(tag?3.8:0));
      return '<div class="code" style="width:'+q.toFixed(1)+'mm;height:'+q.toFixed(1)+'mm">'+svg+'</div>'
        +'<div class="txt" style="width:'+tw.toFixed(1)+'mm"><b style="font-size:'+fsL.toFixed(1)+'pt;white-space:normal;overflow-wrap:anywhere">'+ref+'</b>'+tag+'<span>'+dim+'</span><span>'+emp+'</span></div>';
    }
    const fs=Math.max(6,Math.min(15,(tw/(len*0.6))/0.3528));
    return '<div class="code" style="width:'+q.toFixed(1)+'mm;height:'+q.toFixed(1)+'mm">'+svg+'</div>'
      +'<div class="txt" style="width:'+tw.toFixed(1)+'mm"><b style="font-size:'+fs.toFixed(1)+'pt">'+ref+'</b>'+tag+'<span>'+dim+'</span><span>'+emp+'</span></div>';
  }
  if(longue){
    const fsL=taillePourTexte(n,w-6,h-3-5-3.2-(tag?3.8:0));
    return '<div class="l1"><b style="font-size:'+fsL.toFixed(1)+'pt;white-space:normal;overflow-wrap:anywhere">'+ref+'</b> '+tag+'</div>'
      +'<div class="barres">'+svg+'</div>'
      +'<div class="l3">'+dim+(dim&&emp?" · ":"")+emp+'</div>';
  }
  const fs=Math.max(7,Math.min(14,((w-6-(tag?16:0))/(len*0.62))/0.3528));
  return '<div class="l1"><b style="font-size:'+fs.toFixed(1)+'pt">'+ref+'</b> '+tag+'</div>'
    +'<div class="barres">'+svg+'</div>'
    +'<div class="l3">'+dim+(dim&&emp?" · ":"")+emp+'</div>';
}

// Planche d'étiquettes (A4) : chaque étiquette est placée au millimètre (position absolue), donc réglable
// pour une planche adhésive du commerce ou pour du papier simple à découper. "depart" saute les cases déjà utilisées.
async function genererPlanche({articles,type,P,exemplaires,depart,bordure}){
  const liste=[];
  articles.forEach(a=>{for(let k=0;k<exemplaires;k++)liste.push(a);});
  const svgs={};
  for(const a of articles){if(!svgs[a.id])svgs[a.id]=await codeSvg(type,a.reference);}
  const lenMax=Math.max(8,...articles.map(a=>refImprimee(a).length));
  const parPage=P.cols*P.rows;
  const pages=[];
  // chaque famille commence sur une nouvelle feuille ; "depart" ne s'applique qu'à la première
  grouperParFamille(liste).forEach(([f,items],gi)=>{
    const slots=(gi===0?Array(Math.max(0,depart-1)).fill(null):[]).concat(items);
    for(let i=0;i<slots.length;i+=parPage)pages.push(slots.slice(i,i+parPage));
  });
  if(!pages.length)pages.push([]);
  let corps="";
  pages.forEach(page=>{
    corps+='<div class="page">';
    page.forEach((a,i)=>{
      if(!a)return;
      const col=i%P.cols,lig=Math.floor(i/P.cols);
      const x=P.mLeft+col*(P.w+P.gapX),y=P.mTop+lig*(P.h+P.gapY);
      corps+='<div class="et '+(type==="qr"?"qr":"c128")+'" style="left:'+x.toFixed(2)+'mm;top:'+y.toFixed(2)+'mm;width:'+P.w+'mm;height:'+P.h+'mm">'+etiquetteInterieur(a,svgs[a.id],P.w,P.h,type,lenMax)+'</div>';
    });
    corps+='</div>';
  });
  return '<!doctype html><html><head><meta charset="utf-8"><title>Étiquettes</title><style>'
    +'@page{size:A4;margin:0}html,body{margin:0;padding:0;background:#fff;font-family:Arial,Helvetica,sans-serif;-webkit-print-color-adjust:exact;print-color-adjust:exact}'
    +'.page{position:relative;width:210mm;height:297mm;overflow:hidden;page-break-after:always;break-after:page}.page:last-child{page-break-after:auto;break-after:auto}'
    +'.et{position:absolute;box-sizing:border-box;overflow:hidden;background:#fff;color:#000;display:flex;align-items:center;gap:1.5mm;padding:1.5mm'+(bordure?';border:.2mm dashed #888':'')+'}'
    +'.et.c128{flex-direction:column;align-items:stretch;justify-content:center;gap:.6mm;padding:1.5mm 3mm}'
    +'.code svg,.barres svg{display:block;width:100%;height:100%}'
    +'.barres{flex:1;min-height:5mm}'
    +'.txt{display:flex;flex-direction:column;justify-content:center;gap:.6mm;overflow:hidden}'
    +'.txt b,.l1 b{line-height:1.05;white-space:nowrap}'
    +'.txt span{font-size:7.5pt;color:#222;white-space:nowrap}'
    +'.tag{font-style:normal;font-weight:700;font-size:8.5pt;white-space:nowrap;border:.3mm solid #000;border-radius:1mm;padding:0 1.2mm;align-self:flex-start}.tag.boite{background:#000;color:#fff}'
    +'.l1{text-align:center;overflow:hidden}'
    +'.l3{font-size:7pt;color:#222;text-align:center;white-space:nowrap;overflow:hidden}'
    +'</style></head><body>'+corps+'</body></html>';
}

function Etiquettes({articles,idsInitiaux,onFermer}){
  const [ids,setIds]=useState(()=>new Set(idsInitiaux&&idsInitiaux.length?idsInitiaux:articles.map(a=>a.id)));
  const [type,setType]=useState("qr");
  const [presetId,setPresetId]=useState("papier");
  const [perso,setPerso]=useState({w:50,h:25,cols:4,rows:10,mTop:15,mLeft:5,gapX:0,gapY:0});
  const [exemplaires,setExemplaires]=useState(1);
  const [depart,setDepart]=useState(1);
  const [bordure,setBordure]=useState(true);
  const [html,setHtml]=useState(null);
  const [erreur,setErreur]=useState(null);
  const preset=PRESETS.find(p=>p.id===presetId);
  const P=presetId==="perso"?{...perso}:preset;
  const choisis=articles.filter(a=>ids.has(a.id));
  const series=[...new Set(articles.map(a=>serieDe(a.reference)))].sort();
  const larg=Math.min(typeof window!=="undefined"?window.innerWidth:800,720)-64;
  const k=Math.max(0.3,Math.min(1,larg/794));
  useEffect(()=>{
    let annule=false;
    setErreur(null);
    if(!choisis.length){setHtml(null);return;}
    const t=setTimeout(async()=>{
      try{
        const h=await genererPlanche({articles:choisis,type,P:{...P,w:+P.w,h:+P.h,cols:Math.max(1,+P.cols|0),rows:Math.max(1,+P.rows|0),mTop:+P.mTop,mLeft:+P.mLeft,gapX:+P.gapX,gapY:+P.gapY},exemplaires:Math.max(1,exemplaires|0),depart:Math.max(1,depart|0),bordure});
        if(!annule)setHtml(h);
      }catch(e){if(!annule)setErreur("Impossible de générer les étiquettes ("+((e&&e.message)||"erreur")+").");}
    },150);
    return()=>{annule=true;clearTimeout(t);};
  },[ids,type,presetId,perso,exemplaires,depart,bordure]);
  function choisirPreset(id){
    setPresetId(id);
    const p=PRESETS.find(x=>x.id===id);
    if(p)setBordure(!!p.bordure);
  }
  const basculer=id=>setIds(prev=>{const n=new Set(prev);if(n.has(id))n.delete(id);else n.add(id);return n;});
  const majPerso=(c,v)=>setPerso(p=>({...p,[c]:v}));
  const nbEt=choisis.length*Math.max(1,exemplaires|0);
  const parPage=Math.max(1,(+P.cols|0)*(+P.rows|0));
  const famillesPresentes=grouperParFamille(articles);
  const nbPages=Math.max(1,grouperParFamille(choisis.flatMap(a=>Array(Math.max(1,exemplaires|0)).fill(a))).reduce((n,[,l],gi)=>n+Math.ceil((l.length+(gi===0?Math.max(0,(depart|0)-1):0))/parPage),0));
  return(<Feuille titre="🏷 Étiquettes code-barres" large onFermer={onFermer}>
    <p className="stk-aide">L'étiquette contient la référence de l'article : en la scannant, l'appli ouvre directement la fiche. À coller sur le casier ou la boîte.</p>
    <div>
      <span className="stk-lib">Articles ({choisis.length} sur {articles.length})</span>
      <div className="stk-chips" style={{marginTop:0,marginBottom:8}}>
        <button type="button" className="stk-chip" onClick={()=>setIds(new Set(articles.map(a=>a.id)))}>Tout</button>
        <button type="button" className="stk-chip" onClick={()=>setIds(new Set())}>Aucun</button>
        {famillesPresentes.length>1&&famillesPresentes.map(([f,l])=><button type="button" key={f} className="stk-chip" style={{fontWeight:700}} onClick={()=>setIds(new Set(l.map(a=>a.id)))}>Seulement : {LIB_FAMILLE[f]} ({l.length})</button>)}
        {articles.some(a=>a.deuxStocks)&&[["boîtes",true],["étagère",false]].map(([lib,boite])=>{const l=articles.filter(a=>a.deuxStocks&&estBoite(a.reference)===boite);return <button type="button" key={lib} className="stk-chip" style={{fontWeight:700}} onClick={()=>setIds(new Set(l.map(a=>a.id)))}>Seulement : {lib} ({l.length})</button>;})}
        {series.map(s=><button type="button" key={s} className="stk-chip" onClick={()=>setIds(new Set(articles.filter(a=>serieDe(a.reference)===s).map(a=>a.id)))}>{s}</button>)}
      </div>
      <div className="stk-liste-sel">{famillesPresentes.map(([f,l])=><React.Fragment key={f}>{famillesPresentes.length>1&&<div className="stk-liste-titre">{LIB_FAMILLE[f]} ({l.length})</div>}{l.map(a=><label key={a.id}><input type="checkbox" checked={ids.has(a.id)} onChange={()=>basculer(a.id)}/>{a.reference}</label>)}</React.Fragment>)}</div>
      {famillesPresentes.length>1&&<p className="stk-aide" style={{marginTop:6}}>Roulements et garnitures ne sont jamais mélangés sur une même feuille : chaque famille commence sur une nouvelle feuille.</p>}
    </div>
    <div className="stk-champs">
      <label><span>Type de code</span><select value={type} onChange={e=>setType(e.target.value)}><option value="qr">QR code (caméra de la tablette)</option><option value="code128">Code 128 (douchette classique)</option></select></label>
      <label><span>Exemplaires par article</span><input type="text" inputMode="numeric" value={exemplaires} onChange={e=>setExemplaires(parseInt(e.target.value.replace(/\D/g,""),10)||0)}/></label>
      <label><span>Commencer à l'étiquette n°</span><input type="text" inputMode="numeric" value={depart} onChange={e=>setDepart(parseInt(e.target.value.replace(/\D/g,""),10)||0)}/></label>
    </div>
    <div className="stk-champs" style={{gridTemplateColumns:"1fr"}}>
      <label><span>Format de la feuille</span><select value={presetId} onChange={e=>choisirPreset(e.target.value)}>{PRESETS.map(p=><option key={p.id} value={p.id}>{p.nom}</option>)}</select></label>
    </div>
    {presetId==="perso"&&<div className="stk-champs">
      {[["w","Largeur (mm)"],["h","Hauteur (mm)"],["cols","Colonnes"],["rows","Lignes"],["mTop","Marge haut (mm)"],["mLeft","Marge gauche (mm)"],["gapX","Écart horizontal (mm)"],["gapY","Écart vertical (mm)"]].map(([c,l])=><label key={c}><span>{l}</span><input type="text" inputMode="decimal" value={perso[c]} onChange={e=>majPerso(c,e.target.value.replace(",","."))}/></label>)}
    </div>}
    <label style={{display:"flex",alignItems:"center",gap:10,fontSize:14}}><input type="checkbox" checked={bordure} onChange={e=>setBordure(e.target.checked)} style={{width:22,height:22,minHeight:0,padding:0}}/>Tracer des traits de découpe (papier simple)</label>
    {erreur&&<div className="stk-alerte">{erreur}</div>}
    {html&&<div>
      <span className="stk-lib">Aperçu — {nbEt} étiquette{nbEt>1?"s":""}, {nbPages} page{nbPages>1?"s":""} A4</span>
      <div className="stk-apercu" style={{width:794*k,height:Math.min(1123*k,520)}}>
        <iframe title="Aperçu des étiquettes" srcDoc={html} style={{width:794,height:1123*nbPages,transform:"scale("+k+")"}} scrolling="no"/>
      </div>
      {nbPages>1&&<p className="stk-aide" style={{marginTop:6}}>Seule la première page est montrée ici ; toutes sont imprimées.</p>}
    </div>}
    <div style={{display:"flex",gap:10,flexWrap:"wrap"}}>
      <button type="button" className="stk-btn stk-btn--p" disabled={!html} onClick={()=>lancerImpression(html)} style={{flex:"1 1 200px"}}>🖨 Imprimer</button>
      <button type="button" className="stk-btn" disabled={!html} onClick={()=>telechargerHtml(html,"etiquettes-stock")} style={{flex:"1 1 200px"}}>⬇ Télécharger (à imprimer depuis le PC)</button>
    </div>
    <p className="stk-aide">Faites d'abord un essai sur papier simple : si les cadres ne tombent pas exactement sur les étiquettes de la planche, ajustez les marges avec « Autre taille ».</p>
  </Feuille>);
}

// ─── Import du catalogue depuis Excel ────────────────────────────────────────────────────────────
// Références déjà dans l'appli qui passent pour la première fois en deux stocks : leur quantité comptait boîte + étagère, il faut
// donc la remettre à celle de l'étagère dans Excel, sinon les pièces de la boîte seraient comptées deux fois.
const premieresSeparations=(lignes,existants)=>new Set(lignes.filter(l=>l.paire==="etagere"&&existants.has(cle(l.reference))&&!existants.has(cle(l.reference+SUFFIXE_BOITE))).map(l=>cle(l.reference)));
async function executerImport({lignes,existants,majQte,partirMax,onEtat}){
  const parRef={};lignes.forEach(l=>{parRef[cle(l.reference)]=l;});
  // familles (GV2, circlips, boîtes à bornes, PAB, PE, condensateurs, divers) : rangées d'abord, pour qu'aucun article ne reste sans famille
  const avecFamille=lignes.filter(l=>l.famille);
  if(avecFamille.length){
    onEtat("Familles…");
    const r0=await appel("GET","parametres_app?select=valeur&cle=eq.stock_familles");
    if(!r0.ok||!Array.isArray(r0.data))throw new Error("La table des familles n'a pas pu être lue.");
    let carte={};
    if(r0.data[0]&&r0.data[0].valeur){try{carte=JSON.parse(r0.data[0].valeur)||{};}catch(e){carte={};}}
    avecFamille.forEach(l=>{carte[l.reference]=l.famille;});
    const r1=await appel("POST","parametres_app?on_conflict=cle",[{cle:"stock_familles",valeur:JSON.stringify(carte)}],"resolution=merge-duplicates,return=minimal");
    if(!r1.ok)throw new Error("Les familles n'ont pas pu être enregistrées.");
  }
  const catalogue=lignes.map(l=>({reference:l.reference,dimensions:l.dimensions,emplacement:l.emplacement,stock_mini:l.stock_mini,stock_maxi:l.stock_maxi,prix_unitaire:l.prix_unitaire,fournisseur1:l.fournisseur1,fournisseur2:l.fournisseur2,fournisseur3:l.fournisseur3}));
  let rows=[];
  for(let i=0;i<catalogue.length;i+=200){
    onEtat("Catalogue : "+Math.min(i+200,catalogue.length)+" / "+catalogue.length);
    const r=await appel("POST","stock_articles?on_conflict=reference",catalogue.slice(i,i+200),"resolution=merge-duplicates,return=representation");
    if(!r.ok||!Array.isArray(r.data))throw new Error((r.data&&r.data.message)||"Le catalogue n'a pas pu être enregistré.");
    rows=rows.concat(r.data);
  }
  // Les articles sans aucun mouvement reçoivent leur stock initial (celui d'Excel) ; les autres gardent leur quantité.
  onEtat("Quantités…");
  const avec=new Set();
  for(let i=0;i<rows.length;i+=80){
    const ids=rows.slice(i,i+80).map(a=>a.id).join(",");
    const r=await appel("GET","stock_mouvements?select=article_id&article_id=in.("+ids+")");
    if(!r.ok||!Array.isArray(r.data))throw new Error("Lecture des mouvements impossible.");
    r.data.forEach(d=>avec.add(d.article_id));
  }
  const mouvements=[];let initiaux=0,corriges=0;
  const separees=premieresSeparations(lignes,existants);
  rows.forEach(a=>{
    const l=parRef[cle(a.reference)];
    // partirMax : le stock de départ est le stock maximum (aucune alerte "à renouveler" au début), sinon celui d'Excel
    const cible=l?(partirMax&&l.stock_maxi!=null?l.stock_maxi:(l.stock!=null?l.stock:0)):0;
    const courant=a.quantite||0;
    if(!avec.has(a.id)){
      if(cible!==courant){mouvements.push({article_id:a.id,type:"initial",delta:cible-courant,commentaire:"Import Excel"});initiaux++;}
    }else if((majQte||separees.has(cle(a.reference)))&&cible!==courant){
      mouvements.push({article_id:a.id,type:"inventaire",delta:cible-courant,commentaire:separees.has(cle(a.reference))?"Séparation boîte / étagère":"Mise à jour depuis Excel"});corriges++;
    }
  });
  for(let i=0;i<mouvements.length;i+=200){
    const r=await appel("POST","stock_mouvements",mouvements.slice(i,i+200),"return=minimal");
    if(!r.ok)throw new Error("Les quantités n'ont pas pu être enregistrées.");
  }
  const nouveaux=rows.filter(a=>!existants.has(cle(a.reference))).length;
  return {total:rows.length,nouveaux,misAJour:rows.length-nouveaux,initiaux,corriges};
}

function ImportExcel({articles,onFermer,onTermine}){
  const [etape,setEtape]=useState("fichier"); // fichier | apercu | import | fini
  const [erreur,setErreur]=useState(null);
  const [occupe,setOccupe]=useState(false);
  const [fichier,setFichier]=useState(null); // {nom,buf,feuilles}
  const [feuille,setFeuille]=useState(null);
  const [prefixe,setPrefixe]=useState("6");
  const [ligneMax,setLigneMax]=useState("");
  // Roulements : références en 6XXX seulement ; autres feuilles (ex. GM) : tout. Si "SPÉCIALE" est repérée, on s'arrête juste avant.
  // Feuilles des familles (GV2, circlips, boîtes à bornes, PAB, PE, condos, divers) : toutes les lignes complètes, stock de départ = stock d'Excel.
  const reglagesPour=(nom,lect)=>{
    const fam=profilFamille(nom);
    setPrefixe(fam?"":(/^rlmt$|roulement/.test(normEnt(nom))?"6":""));
    setLigneMax(lect&&lect.arretLigne?String(lect.arretLigne-1):"");
    setPartirMax(fam||(lect&&lect.deuxStocks)?false:!/^rlmt$|roulement/.test(normEnt(nom))); // hors roulements, familles et feuille à deux stocks (comptée) : on démarre au stock maximum
  };
  const [majQte,setMajQte]=useState(false);
  const [partirMax,setPartirMax]=useState(false);
  const [lecture,setLecture]=useState(null);
  const [etat,setEtat]=useState("");
  const [bilan,setBilan]=useState(null);
  const inputRef=useRef(null);
  const existants=new Set(articles.map(a=>cle(a.reference)));
  async function lireFeuille(buf,nom){
    const XLSX=await import("xlsx");
    const wb=XLSX.read(buf,{type:"array",sheets:nom});
    return analyserFeuille(XLSX,wb,nom);
  }
  async function choisirFichier(e){
    const f=e.target.files&&e.target.files[0];
    if(!f)return;
    setErreur(null);setOccupe(true);
    try{
      const XLSX=await import("xlsx");
      const buf=await f.arrayBuffer();
      const meta=XLSX.read(buf,{type:"array",bookSheets:true});
      const noms=meta.SheetNames||[];
      if(!noms.length)throw new Error("Aucune feuille dans ce fichier.");
      const defaut=noms.find(n=>normEnt(n)==="rlmt")||noms.find(n=>normEnt(n).includes("roulement"))||noms[0];
      const lect=await lireFeuille(buf,defaut);
      setFichier({nom:f.name,buf,feuilles:noms});setFeuille(defaut);setLecture(lect);reglagesPour(defaut,lect);setEtape("apercu");
    }catch(err){setErreur("Ce fichier n'a pas pu être lu ("+((err&&err.message)||"erreur")+"). Utilisez un fichier Excel .xlsx ou .xlsm.");}
    setOccupe(false);
    if(inputRef.current)inputRef.current.value="";
  }
  async function changerFeuille(nom){
    setFeuille(nom);setOccupe(true);setErreur(null);
    try{const lect=await lireFeuille(fichier.buf,nom);setLecture(lect);reglagesPour(nom,lect);}catch(err){setErreur("Feuille illisible ("+((err&&err.message)||"erreur")+").");}
    setOccupe(false);
  }
  const pre=cle(prefixe);
  const max=parseInt(ligneMax,10);
  const candidates=((lecture&&lecture.lignes)||[]).filter(l=>(!pre||cle(l.reference).startsWith(pre))&&(isNaN(max)||l.ligne<=max));
  const vues=new Map();
  candidates.forEach(l=>{vues.set(cle(l.reference),l);});
  const lignes=[...vues.values()];
  const nbDoublons=candidates.length-lignes.length;
  const nbNouveaux=lignes.filter(l=>!existants.has(cle(l.reference))).length;
  const nbSeparees=premieresSeparations(lignes,existants).size;
  async function importer(){
    setEtape("import");setErreur(null);
    try{
      const b=await executerImport({lignes,existants,majQte,partirMax,onEtat:setEtat});
      setBilan(b);setEtape("fini");
      onTermine();
    }catch(err){setErreur((err&&err.message)||"Import interrompu.");setEtape("apercu");}
  }
  return(<Feuille titre="⬆ Importer le catalogue depuis Excel" large onFermer={onFermer}>
    {etape==="fichier"&&<>
      <p className="stk-aide">Choisissez votre fichier de stock (.xlsx ou .xlsm). L'appli lit la feuille choisie (roulements, garniture mécanique…), ajoute les nouvelles références et met à jour dimensions, emplacements, mini/maxi, prix et fournisseurs. <strong>Elle ne modifie jamais les quantités déjà suivies dans l'appli.</strong></p>
      <input ref={inputRef} type="file" accept=".xlsx,.xlsm,.xls" onChange={choisirFichier} style={{display:"none"}}/>
      <button type="button" className="stk-btn stk-btn--p" disabled={occupe} onClick={()=>inputRef.current&&inputRef.current.click()}>{occupe?"Lecture du fichier…":"📂 Choisir le fichier Excel"}</button>
    </>}
    {etape==="apercu"&&fichier&&<>
      <div className="stk-info">Fichier : <strong>{fichier.nom}</strong></div>
      <div className="stk-champs">
        <label><span>Feuille à importer (✓ = prise en charge)</span><select value={feuille} onChange={e=>changerFeuille(e.target.value)} disabled={occupe}>{fichier.feuilles.map(n=><option key={n} value={n}>{n}{(profilFamille(n)||/^(rlmt|gm)$/.test(normEnt(n)))?"  ✓":""}</option>)}</select></label>
        <label><span>Références commençant par</span><input type="text" value={prefixe} onChange={e=>setPrefixe(e.target.value)} placeholder="vide = toutes (6 = roulements 6XXX)"/></label>
        <label><span>S'arrêter à la ligne n°</span><input type="text" inputMode="numeric" value={ligneMax} onChange={e=>setLigneMax(e.target.value.replace(/\D/g,""))} placeholder="vide = jusqu'au bout"/></label>
      </div>
      {lecture&&lecture.arretLigne&&<div className="stk-info">« {lecture.arretMot} » repérée à la ligne {lecture.arretLigne} : par défaut, tout ce qui est en dessous n'est pas importé (la dernière ligne importée est la {lecture.arretLigne-1}). Vous pouvez changer la ligne ci-dessus.</div>}
      {lecture&&lecture.erreur&&<div className="stk-alerte">{lecture.erreur}</div>}
      {lecture&&!lecture.erreur&&<>
        <div className="stk-info"><strong>{lignes.length}</strong> référence{lignes.length>1?"s":""} à importer : <strong>{nbNouveaux}</strong> nouvelle{nbNouveaux>1?"s":""}, <strong>{lignes.length-nbNouveaux}</strong> déjà dans l'appli (catalogue mis à jour, quantités conservées).{lecture.ignorees>0&&<> {lecture.ignorees} ligne{lecture.ignorees>1?"s":""} de titre ignorée{lecture.ignorees>1?"s":""}.</>}{nbDoublons>0&&<> {nbDoublons} doublon{nbDoublons>1?"s":""} ignoré{nbDoublons>1?"s":""}.</>}</div>
        {lecture.vides&&lecture.vides.length>0&&<div className="stk-alerte" style={{marginBottom:8}}><strong>{lecture.vides.length} ligne{lecture.vides.length>1?"s":""} non importée{lecture.vides.length>1?"s":""}</strong> : stock, stock mini ou stock maxi vide dans Excel. {lecture.vides.slice(0,8).map(x=>"ligne "+x.ligne+" « "+x.reference+" » ("+x.manque.join(", ")+")").join(" ; ")}{lecture.vides.length>8?" … et "+(lecture.vides.length-8)+" autre"+(lecture.vides.length-8>1?"s":"")+".":"."}</div>}
        {lecture.famille&&<div className="stk-info">Famille : <strong>{LIB_FAMILLE[lecture.famille]}</strong> (rangée avec le catalogue, visible dans la page Stock et sur les planches d'étiquettes).</div>}
        {lignes.length>0&&<div style={{overflowX:"auto"}}><table className="stk-table"><thead><tr><th>Référence</th><th>Dimensions</th><th>Empl.</th><th>Mini</th><th>Maxi</th><th>Stock Excel</th><th>Prix</th></tr></thead><tbody>
          {lignes.slice(0,6).map(l=><tr key={l.reference}><td>{l.reference}</td><td>{l.dimensions||""}</td><td>{l.emplacement||""}</td><td>{l.stock_mini==null?"":l.stock_mini}</td><td>{l.stock_maxi==null?"":l.stock_maxi}</td><td>{l.stock==null?"":l.stock}</td><td>{fmtEuro(l.prix_unitaire)}</td></tr>)}
        </tbody></table>{lignes.length>6&&<p className="stk-aide" style={{marginTop:6}}>… et {lignes.length-6} autre{lignes.length-6>1?"s":""}.</p>}</div>}
        {lecture.deuxStocks&&<p className="stk-aide">Feuille à deux stocks : chaque référence donne <strong>deux articles</strong>, « NTK 16 » (étagère) et « NTK 16{SUFFIXE_BOITE} » (boîte), chacun avec son stock, son stock voulu et son étiquette. « À renouveler » se calcule sur le total des deux.</p>}
        {nbSeparees>0&&<div className="stk-alerte"><strong>Première séparation boîte / étagère</strong> : {nbSeparees} référence{nbSeparees>1?"s":""} déjà dans l'appli {nbSeparees>1?"passent":"passe"} en deux stocks. {nbSeparees>1?"Leurs quantités sont remises":"Sa quantité est remise"} à celles de votre feuille.</div>}
        <label style={{display:"flex",alignItems:"flex-start",gap:10,fontSize:14}}><input type="checkbox" checked={partirMax} onChange={e=>setPartirMax(e.target.checked)} style={{width:22,height:22,minHeight:0,padding:0,flex:"none",marginTop:2}}/><span><strong>Démarrer au stock maximum</strong> : le stock de départ des nouvelles références est leur maximum (aucune alerte « à renouveler » au début) au lieu du « Stock » d'Excel.</span></label>
        <p className="stk-aide">Sinon, au premier import, le « Stock » d'Excel devient le stock de départ de chaque nouvelle référence.</p>
        <label style={{display:"flex",alignItems:"flex-start",gap:10,fontSize:14}}><input type="checkbox" checked={majQte} onChange={e=>setMajQte(e.target.checked)} style={{width:22,height:22,minHeight:0,padding:0,flex:"none",marginTop:2}}/><span>Remettre aussi les quantités des références déjà suivies au « Stock » d'Excel (enregistré comme un inventaire dans l'historique). À éviter une fois l'appli utilisée.</span></label>
      </>}
      {erreur&&<div className="stk-alerte">{erreur}</div>}
      <button type="button" className="stk-btn stk-btn--p" disabled={occupe||!lignes.length||(lecture&&!!lecture.erreur)} onClick={importer}>Importer {lignes.length} référence{lignes.length>1?"s":""}</button>
    </>}
    {etape==="import"&&<div className="stk-info">Import en cours… {etat}</div>}
    {etape==="fini"&&bilan&&<>
      <div className="stk-ok"><strong>Import terminé.</strong> {bilan.total} référence{bilan.total>1?"s":""} : {bilan.nouveaux} ajoutée{bilan.nouveaux>1?"s":""}, {bilan.misAJour} mise{bilan.misAJour>1?"s":""} à jour. {bilan.initiaux>0&&<>Stock de départ enregistré pour {bilan.initiaux} référence{bilan.initiaux>1?"s":""}. </>}{bilan.corriges>0&&<>{bilan.corriges} quantité{bilan.corriges>1?"s":""} remise{bilan.corriges>1?"s":""} à jour.</>}</div>
      <button type="button" className="stk-btn stk-btn--p" onClick={onFermer}>Terminer</button>
    </>}
    {erreur&&etape==="fichier"&&<div className="stk-alerte">{erreur}</div>}
  </Feuille>);
}

// ─── Créer ou modifier un article (administrateur) ───────────────────────────────────────────────
// Modifier : nom (référence), catégorie, dimensions, emplacement, mini, maxi — la quantité en stock ne se change que par un mouvement (entrée, sortie, inventaire).
// Renommer : l'ancien nom est gardé comme code associé, pour que les étiquettes déjà collées soient encore reconnues par la douchette.
function FormArticle({article,familleInit,articles,qui,onFermer,onFait}){
  const nouveau=!article;
  const [nom,setNom]=useState(article?article.reference:"");
  const [fam,setFam]=useState(article?familleDe(article.reference):(familleInit||""));
  const [dim,setDim]=useState(article&&article.dimensions||"");
  const [emp,setEmp]=useState(article&&article.emplacement||"");
  const [mini,setMini]=useState(article&&article.stock_mini!=null?String(article.stock_mini):"");
  const [maxi,setMaxi]=useState(article&&article.stock_maxi!=null?String(article.stock_maxi):"");
  const [qte,setQte]=useState("0");
  const [envoi,setEnvoi]=useState({enCours:false,erreur:null});
  const nomNet=nom.trim();
  const doublon=!!nomNet&&articles.some(a=>(!article||a.id!==article.id)&&cle(a.reference)===cle(nomNet));
  const miniN=mini===""?null:parseInt(mini,10),maxiN=maxi===""?null:parseInt(maxi,10);
  const incoherent=miniN!=null&&maxiN!=null&&miniN>maxiN;
  const valide=!!nomNet&&!!fam&&!doublon&&!incoherent;
  const renomme=!nouveau&&nomNet!==article.reference;
  const saisieEntier=set=>e=>{setEnvoi(v=>v.erreur?{enCours:false,erreur:null}:v);set(e.target.value.replace(/\D/g,""));};
  async function enregistrer(){
    if(!valide||envoi.enCours)return;
    setEnvoi({enCours:true,erreur:null});
    const corps={reference:nomNet,dimensions:dim.trim()||null,emplacement:emp.trim()||null,stock_mini:miniN,stock_maxi:maxiN};
    const r=nouveau?await appel("POST","stock_articles",corps,"return=representation"):await appel("PATCH","stock_articles?id=eq."+article.id,corps,"return=representation");
    if(!r.ok||!Array.isArray(r.data)||r.data.length!==1){
      const dup=r.status===409||(r.data&&r.data.code==="23505");
      setEnvoi({enCours:false,erreur:dup?"Un article porte déjà ce nom.":"L'enregistrement n'a pas abouti (connexion ?). Rien n'a été modifié : réessayez."});
      return;
    }
    const a=r.data[0];
    const avert=[];
    // catégorie : rangée dans la table des familles seulement si elle diffère de celle que la référence donne d'elle-même
    const modifs={};
    if(renomme)modifs[article.reference]=null;
    modifs[nomNet]=fam===familleParDefaut(nomNet)?null:fam;
    if(Object.keys(modifs).some(k=>(MAP_FAMILLES[k]||null)!==modifs[k])&&!(await majFamilles(modifs)))avert.push("la catégorie n'a pas pu être enregistrée (modifiez l'article pour réessayer)");
    // ancien nom gardé comme code associé : les étiquettes déjà collées restent reconnues
    if(renomme&&cle(article.reference)!==cle(nomNet))await appel("POST","stock_codes?on_conflict=code",{code:article.reference,article_id:article.id},"resolution=merge-duplicates,return=minimal");
    if(nouveau){
      const q=parseInt(qte,10);
      if(!isNaN(q)&&q>0&&!(await enregistrerMouvement({article_id:a.id,type:"initial",delta:q,utilisateur:qui||null,commentaire:"Création de l'article"})))avert.push("le stock de départ n'a pas pu être enregistré (faites une entrée)");
    }
    onFait(a,{nouveau,avert});
  }
  return(<Feuille titre={nouveau?"Nouvel article":"Modifier l'article"} haut onFermer={onFermer}>
    <label><span className="stk-lib">Catégorie</span>
      <select className="stk-select" style={{width:"100%"}} value={fam} onChange={e=>setFam(e.target.value)}>
        {!fam&&<option value="">Choisir la catégorie…</option>}
        {FAMILLES.map(f=><option key={f} value={f}>{LIB_FAMILLE[f]}</option>)}
      </select>
    </label>
    <label><span className="stk-lib">Nom (référence)</span><input className="stk-champ" value={nom} onChange={e=>{setEnvoi(v=>v.erreur?{enCours:false,erreur:null}:v);setNom(e.target.value);}} autoComplete="off" autoFocus={nouveau}/></label>
    {doublon&&<div className="stk-alerte">Un article porte déjà ce nom.</div>}
    {renomme&&!doublon&&<div className="stk-info">L'ancien nom « {article.reference} » reste reconnu par la douchette (les étiquettes déjà collées fonctionnent encore). Pensez à réimprimer l'étiquette.</div>}
    {renomme&&!doublon&&(fam==="Roulements"||fam==="Garniture")&&<div className="stk-alerte">Les fiches atelier retrouvent les roulements et les garnitures par leur référence : ne renommez que pour corriger une faute ou un format.</div>}
    <label><span className="stk-lib">Dimensions ou description — facultatif</span><input className="stk-champ" value={dim} onChange={e=>setDim(e.target.value)} autoComplete="off"/></label>
    <div className="stk-champs">
      <label><span>Emplacement</span><input value={emp} onChange={e=>setEmp(e.target.value)} autoComplete="off"/></label>
      <label><span>Stock mini</span><input inputMode="numeric" value={mini} onChange={saisieEntier(setMini)} autoComplete="off"/></label>
      <label><span>Stock maxi</span><input inputMode="numeric" value={maxi} onChange={saisieEntier(setMaxi)} autoComplete="off"/></label>
      {nouveau&&<label><span>Stock de départ</span><input inputMode="numeric" value={qte} onChange={saisieEntier(setQte)} autoComplete="off"/></label>}
    </div>
    {incoherent&&<div className="stk-alerte">Le stock mini ne peut pas dépasser le stock maxi.</div>}
    {!nouveau&&<p className="stk-aide">Quantité en stock : <strong>{article.quantite||0}</strong>. Pour la changer, utilisez Entrée, Sortie ou Inventaire dans la fiche de l'article.</p>}
    {envoi.erreur&&<div className="stk-alerte">{envoi.erreur}</div>}
    <button type="button" className="stk-btn stk-btn--p" disabled={!valide||envoi.enCours} onClick={enregistrer}>{envoi.enCours?"Enregistrement…":nouveau?"Créer l'article":"Enregistrer"}</button>
  </Feuille>);
}

// ─── Fiche d'un article : mouvements, historique, codes ──────────────────────────────────────────
function FicheArticle({article,techs,sessionTech,depuisScan,onFermer,onChange,onEtiquette,onAssocier,onTermineScan,onModifier,onSupprimer}){
  const liste=(techs||[]).filter(t=>t!=="Autre");
  const stock=article.quantite||0;
  const [mode,setMode]=useState("sortie"); // sortie | entree | inventaire
  const [qte,setQte]=useState("1");
  const [chantier,setChantier]=useState("");
  const [qui,setQui]=useState(liste.includes(sessionTech)?sessionTech:null);
  const [commentaire,setCommentaire]=useState("");
  const [envoi,setEnvoi]=useState({enCours:false,erreur:null});
  const [fait,setFait]=useState(null);
  const [histo,setHisto]=useState(null);
  const [codes,setCodes]=useState(null);
  const [qr,setQr]=useState("");
  const [suppr,setSuppr]=useState(null); // null | {nb: nombre de mouvements (null = en cours de lecture), enCours, erreur}
  const n=parseInt(qte,10);
  const valide=!isNaN(n)&&(mode==="inventaire"?n>=0:n>=1);
  const delta=!valide?0:mode==="sortie"?-n:mode==="entree"?n:n-stock;
  const apres=stock+delta;
  const chargerHisto=useCallback(async()=>{
    const r=await appel("GET","stock_mouvements?article_id=eq."+article.id+"&order=created_at.desc&limit=12");
    setHisto(r.ok&&Array.isArray(r.data)?r.data:[]);
  },[article.id]);
  const chargerCodes=useCallback(async()=>{
    const r=await appel("GET","stock_codes?article_id=eq."+article.id+"&select=code,created_at&order=created_at");
    setCodes(r.ok&&Array.isArray(r.data)?r.data:[]);
  },[article.id]);
  useEffect(()=>{chargerHisto();chargerCodes();},[chargerHisto,chargerCodes]);
  useEffect(()=>{let a=false;codeSvg("qr",article.reference).then(s=>{if(!a)setQr(s);}).catch(()=>{});return()=>{a=true;};},[article.reference]);
  async function demanderSuppression(){
    setSuppr({nb:null,enCours:false,erreur:null});
    const r=await appel("GET","stock_mouvements?article_id=eq."+article.id+"&select=id&limit=5000");
    setSuppr({nb:r.ok&&Array.isArray(r.data)?r.data.length:0,enCours:false,erreur:null});
  }
  async function confirmerSuppression(){
    setSuppr(s=>({...s,enCours:true,erreur:null}));
    const ok=await onSupprimer(article);
    if(!ok)setSuppr(s=>({...s,enCours:false,erreur:"La suppression n'a pas abouti (connexion ?). Rien n'a été supprimé : réessayez."}));
  }
  function changerMode(m){setMode(m);setFait(null);setEnvoi({enCours:false,erreur:null});setQte(m==="inventaire"?String(stock):"1");}
  const ajuster=d=>{setFait(null);setQte(String(Math.max(mode==="inventaire"?0:1,(isNaN(n)?0:n)+d)));};
  async function valider(){
    if(!valide||!qui||delta===0||envoi.enCours)return;
    setEnvoi({enCours:true,erreur:null});
    const ok=await enregistrerMouvement({article_id:article.id,type:mode,delta,chantier:mode==="sortie"?(normChantier(chantier)||null):null,utilisateur:qui,commentaire:commentaire.trim()||null});
    if(!ok){setEnvoi({enCours:false,erreur:"L'enregistrement n'a pas abouti (connexion ?). Rien n'a été modifié : réessayez."});return;}
    setEnvoi({enCours:false,erreur:null});
    const resume=mode==="sortie"?"Sortie de "+n+" × "+article.reference+" enregistrée":mode==="entree"?"Entrée de "+n+" × "+article.reference+" enregistrée":"Inventaire de "+article.reference+" : "+n+" enregistré";
    await onChange();
    if(depuisScan){onTermineScan("✓ "+resume+" — stock : "+apres);return;}
    setFait("✓ "+resume+" — stock : "+apres);
    setQte(mode==="inventaire"?String(apres):"1");setChantier("");setCommentaire("");
    chargerHisto();
  }
  const reco=aRecommander(article);
  const etatStock=stock<=0?"vide":reco?"bas":"";
  return(<Feuille titre={article.reference} onFermer={onFermer}>
    <div className="stk-stock">
      <div><span className="stk-lib" style={{marginBottom:2}}>En stock</span><span className={"stk-stock-n "+etatStock}>{stock}</span>{!stockEnPause()&&reco&&alerteStock(familleDe(article.reference))&&<span className="stk-badge">À recommander : {qteARecommander(article)}</span>}{stock<=0&&<span className="stk-badge stk-badge--r">Rupture</span>}</div>
      <div style={{fontSize:13,color:"#6B7280",textAlign:"right"}}>{article.groupe&&<div style={{color:"#1B4F8A",fontWeight:700}}>{article.deuxStocks?"Boîte "+article.qteBoite+" · Étagère "+article.qteEtagere:libelleGroupe(article," + ")} : {qteEff(article)} en tout</div>}{libSeuils(article)&&<div>{libSeuils(article)}</div>}{article.prix_unitaire!=null&&<div>{fmtEuro(article.prix_unitaire)} / pièce · valeur {fmtEuro(stock*article.prix_unitaire)}</div>}</div>
    </div>
    <div className="stk-infos">
      {article.dimensions&&<div><b>Dimensions</b>{article.dimensions}</div>}
      {article.emplacement&&<div><b>Emplacement</b>{article.emplacement}</div>}
      {(article.fournisseur1||article.fournisseur2||article.fournisseur3)&&<div><b>Fournisseurs</b>{[article.fournisseur1,article.fournisseur2,article.fournisseur3].filter(Boolean).join(" · ")}</div>}
      {article.prix_unitaire!=null&&Number(article.prix_unitaire)>0&&<div><b>Prix unitaire</b>{fmtEuro(article.prix_unitaire)}</div>}
    </div>
    {!stockEnPause()&&onModifier&&<div><button type="button" className="stk-btn stk-btn--s" onClick={()=>onModifier(article)}>✏️ Modifier le nom et les infos</button></div>}
    {!stockEnPause()&&<>
    <div className="stk-seg" role="group" aria-label="Type de mouvement">
      {[["sortie","Sortie"],["entree","Entrée"],["inventaire","Inventaire"]].map(([m,l])=><button type="button" key={m} className={mode===m?"on "+m:""} aria-pressed={mode===m} onClick={()=>changerMode(m)}>{l}</button>)}
    </div>
    <div>
      <span className="stk-lib">{mode==="inventaire"?"Quantité comptée en rayon":"Quantité"}</span>
      <div className="stk-qs"><button type="button" onClick={()=>ajuster(-1)} aria-label="Diminuer">−</button><input type="text" inputMode="numeric" value={qte} onChange={e=>{setFait(null);setQte(e.target.value.replace(/\D/g,""));}} aria-label="Quantité"/><button type="button" onClick={()=>ajuster(1)} aria-label="Augmenter">+</button></div>
      {valide&&<span style={{marginLeft:14,fontSize:14,color:apres<0?"#B42318":"#4B5563"}}>Stock après : <strong>{apres}</strong>{mode==="inventaire"&&delta!==0&&<> (écart {delta>0?"+":""}{delta})</>}</span>}
    </div>
    {mode==="sortie"&&valide&&n>stock&&<div className="stk-alerte">Attention : il n'y a que {stock} en stock. La sortie sera enregistrée quand même (stock négatif : à vérifier lors d'un inventaire).</div>}
    {mode==="sortie"&&<label><span className="stk-lib">N° de chantier — facultatif</span><input className="stk-champ" value={chantier} onChange={e=>setChantier(e.target.value)} onBlur={()=>setChantier(c=>normChantier(c))} placeholder="7945 devient DE7945" autoComplete="off"/></label>}
    <div>
      <span className="stk-lib">Qui ?</span>
      <div className="stk-rang">{liste.map(t=><button type="button" key={t} className={"stk-tech"+(qui===t?" on":"")} aria-pressed={qui===t} onClick={()=>setQui(qui===t?null:t)}>{t}</button>)}</div>
    </div>
    <label><span className="stk-lib">Commentaire — facultatif</span><input className="stk-champ" value={commentaire} onChange={e=>setCommentaire(e.target.value)} autoComplete="off"/></label>
    {envoi.erreur&&<div className="stk-alerte">{envoi.erreur}</div>}
    {fait&&<div className="stk-ok">{fait}</div>}
    <button type="button" className={"stk-btn "+(mode==="sortie"?"stk-btn--r":mode==="entree"?"stk-btn--v":"stk-btn--p")} disabled={!valide||!qui||delta===0||envoi.enCours} onClick={valider}>
      {envoi.enCours?"Enregistrement…":mode==="sortie"?"Enregistrer la sortie de "+(valide?n:"…"):mode==="entree"?"Enregistrer l'entrée de "+(valide?n:"…"):"Enregistrer l'inventaire"}
    </button>
    {!qui&&<p className="stk-aide">Choisissez qui fait le mouvement pour pouvoir l'enregistrer.</p>}
    {mode==="inventaire"&&valide&&delta===0&&<p className="stk-aide">Le comptage est identique au stock : rien à enregistrer.</p>}
    </>}
    <div>
      <span className="stk-lib">Historique</span>
      {histo===null?<p className="stk-aide">Chargement…</p>:histo.length===0?<p className="stk-aide">Aucun mouvement pour le moment.</p>
        :<div className="stk-histo">{histo.map(m=><div key={m.id}><span className="d">{fmtDate(m.created_at)}</span><span className={"q "+(m.delta<0?"neg":"pos")}>{m.delta>0?"+":""}{m.delta}</span><span>{TYPES_MVT[m.type]||m.type}{m.chantier?" · "+m.chantier:""}{m.utilisateur?" · "+m.utilisateur:""}{m.commentaire?" — "+m.commentaire:""}</span></div>)}</div>}
    </div>
    <div>
      <span className="stk-lib">Étiquette et codes</span>
      <div className="stk-code">
        {qr&&<div className="qr" dangerouslySetInnerHTML={{__html:qr}}/>}
        <div style={{flex:"1 1 200px",fontSize:13.5,color:"#4B5563"}}>
          Code de l'étiquette : <strong style={{fontFamily:MONO}}>{article.reference}</strong>
          {codes&&codes.length>0&&<div style={{marginTop:4}}>Codes associés : {codes.map(c=>c.code).join(", ")}</div>}
        </div>
      </div>
      <div style={{display:"flex",gap:8,flexWrap:"wrap",marginTop:10}}>
        <button type="button" className="stk-btn stk-btn--s" onClick={()=>onEtiquette(article)}>🏷 Imprimer l'étiquette</button>
        {!stockEnPause()&&<button type="button" className="stk-btn stk-btn--s" onClick={()=>onAssocier(article)}>📷 Associer un code fabricant</button>}
      </div>
    </div>
    {!stockEnPause()&&onSupprimer&&(suppr
      ?<div className="stk-alerte" style={{display:"flex",flexDirection:"column",gap:10}}>
        <div><strong>Supprimer « {article.reference} » ?</strong> Son historique ({suppr.nb==null?"…":suppr.nb+" mouvement"+(suppr.nb>1?"s":"")}) et ses codes associés sont effacés aussi, et le stock actuel ({stock}) disparaît. C'est définitif.</div>
        {suppr.erreur&&<div><strong>{suppr.erreur}</strong></div>}
        <div style={{display:"flex",gap:8,flexWrap:"wrap"}}>
          <button type="button" className="stk-btn stk-btn--s" disabled={suppr.enCours} onClick={()=>setSuppr(null)}>Annuler</button>
          <button type="button" className="stk-btn stk-btn--s stk-btn--r" disabled={suppr.enCours||suppr.nb==null} onClick={confirmerSuppression}>{suppr.enCours?"Suppression…":"Oui, supprimer l'article"}</button>
        </div>
      </div>
      :<div><button type="button" className="stk-btn stk-btn--s" style={{borderColor:"#D73A49",color:"#B42318"}} onClick={demanderSuppression}>🗑 Supprimer l'article</button></div>)}
  </Feuille>);
}

function CodeInconnu({code,articles,onFermer,onAssocie,haut}){
  const [q,setQ]=useState("");
  const [erreur,setErreur]=useState(null);
  const [occupe,setOccupe]=useState(false);
  const qc=cle(q);
  const res=qc?articles.filter(a=>cle(a.reference).includes(qc)||cle(a.dimensions).includes(qc)).slice(0,8):[];
  async function lier(a){
    setOccupe(true);setErreur(null);
    const r=await appel("POST","stock_codes?on_conflict=code",{code,article_id:a.id},"resolution=merge-duplicates,return=representation");
    setOccupe(false);
    if(!r.ok){setErreur("L'association n'a pas abouti. Réessayez.");return;}
    onAssocie(a);
  }
  return(<Feuille titre="Code inconnu" haut={haut} onFermer={onFermer}>
    <div className="stk-info">Le code <strong style={{fontFamily:MONO}}>{code}</strong> n'est associé à aucun article.</div>
    <p className="stk-aide">Si c'est le code imprimé par le fabricant sur la boîte, associez-le à un article : la prochaine fois, il sera reconnu tout seul.</p>
    <input className="stk-champ" value={q} onChange={e=>setQ(e.target.value)} placeholder="Rechercher l'article (ex. 6205)" autoComplete="off"/>
    {res.length>0&&<div className="stk-liste" style={{marginTop:0}}>{res.map(a=><button type="button" key={a.id} className="stk-carte" disabled={occupe} onClick={()=>lier(a)}><div><div className="stk-ref">{a.reference}</div><div className="stk-sub">{a.dimensions||""}</div></div><div className="stk-sub">Associer</div></button>)}</div>}
    {erreur&&<div className="stk-alerte">{erreur}</div>}
  </Feuille>);
}

// ─── Session de scan : sortie ou entrée de plusieurs articles d'un coup ──────────────────────────
function bip(){
  try{
    const C=window.AudioContext||window.webkitAudioContext;if(!C)return;
    const c=bip.c||(bip.c=new C());
    const o=c.createOscillator(),g=c.createGain();
    o.frequency.value=1040;g.gain.value=0.08;o.connect(g);g.connect(c.destination);
    o.start();o.stop(c.currentTime+0.09);
  }catch(e){/* son facultatif */}
}

// Un scan = une ligne (ou +1 si l'article est déjà dans la liste). Opérateur, mode et chantier sont réglés
// une seule fois ; un seul bouton valide tous les mouvements d'un coup.
function SessionScan({mode:modeInit,articles,techs,qui,setQui,onFermer,onChange,afficherToast}){
  const liste=(techs||[]).filter(t=>t!=="Autre");
  const [mode,setMode]=useState(modeInit);
  const [lignes,setLignes]=useState([]); // [{article_id,qte,t}]
  const [chantier,setChantier]=useState("");
  const [saisie,setSaisie]=useState("");
  const [inconnu,setInconnu]=useState(null);
  const [message,setMessage]=useState(null);
  const [envoi,setEnvoi]=useState({enCours:false,erreur:null});
  const [quitter,setQuitter]=useState(false);
  const articlesRef=useRef(articles);articlesRef.current=articles;
  const ajouter=useCallback(a=>{
    setLignes(ls=>{
      const i=ls.findIndex(l=>l.article_id===a.id);
      if(i>=0)return [{...ls[i],qte:ls[i].qte+1,t:Date.now()}].concat(ls.filter((_,k)=>k!==i));
      return [{article_id:a.id,qte:1,t:Date.now()}].concat(ls);
    });
    setMessage({texte:"✓ "+a.reference,type:"ok"});
    setEnvoi(e=>e.erreur?{enCours:false,erreur:null}:e);
    bip();
  },[]);
  const traiter=useCallback(async brut=>{
    const code=String(brut||"").trim();
    if(!code)return;
    let a=articlesRef.current.find(x=>cle(x.reference)===cle(code));
    if(!a){
      const r=await appel("GET","stock_codes?code=eq."+encodeURIComponent(code)+"&select=article_id");
      if(r.ok&&Array.isArray(r.data)&&r.data[0])a=articlesRef.current.find(x=>x.id===r.data[0].article_id);
    }
    if(a)ajouter(a);
    else{setInconnu(code);setMessage({texte:"Code inconnu : "+code,type:"err",code});}
  },[ajouter]);
  const qc=cle(saisie);
  const sugg=qc?articles.filter(a=>cle(a.reference).includes(qc)||cle(a.dimensions).includes(qc)).slice(0,5):[];
  function entrerSaisie(){
    const exact=articles.find(a=>cle(a.reference)===qc);
    if(exact){ajouter(exact);setSaisie("");}
    else if(sugg.length===1){ajouter(sugg[0]);setSaisie("");}
    else if(qc)traiter(saisie);
  }
  const majQte=(id,d)=>setLignes(ls=>ls.map(l=>l.article_id===id?{...l,qte:Math.max(1,l.qte+d)}:l));
  const retirer=id=>setLignes(ls=>ls.filter(l=>l.article_id!==id));
  const nbPieces=lignes.reduce((s,l)=>s+l.qte,0);
  const parId=id=>articles.find(a=>a.id===id);
  async function valider(){
    if(!lignes.length||!qui||envoi.enCours)return;
    setEnvoi({enCours:true,erreur:null});
    const ch=mode==="sortie"?(normChantier(chantier)||null):null;
    const corps=lignes.map(l=>({article_id:l.article_id,type:mode,delta:mode==="sortie"?-l.qte:l.qte,chantier:ch,utilisateur:qui}));
    const r=await appel("POST","stock_mouvements",corps,"return=minimal");
    if(!r.ok){setEnvoi({enCours:false,erreur:"L'enregistrement n'a pas abouti (connexion ?). Rien n'a été modifié : réessayez."});return;}
    await onChange();
    afficherToast("✓ "+(mode==="sortie"?"Sortie":"Entrée")+" enregistrée : "+lignes.length+" référence"+(lignes.length>1?"s":"")+", "+nbPieces+" pièce"+(nbPieces>1?"s":""));
    setLignes([]);setChantier("");setMessage(null);setEnvoi({enCours:false,erreur:null});
  }
  function fermer(){if(lignes.length&&!quitter){setQuitter(true);return;}onFermer();}
  return(<div className="stk-session">
    <div className="stk-session-tete">
      <div className="stk-mode" role="group" aria-label="Type de mouvement">
        {[["sortie","📤 Sortie"],["entree","📥 Entrée"]].map(([m,l])=><button type="button" key={m} className={mode===m?"on "+m:""} aria-pressed={mode===m} onClick={()=>setMode(m)}>{l}</button>)}
      </div>
      <button type="button" className="stk-x" onClick={fermer} aria-label="Fermer">✕</button>
    </div>
    <div className="stk-session-corps">
      {quitter&&<div className="stk-alerte" style={{display:"flex",gap:10,alignItems:"center",justifyContent:"space-between",flexWrap:"wrap"}}><span>{lignes.length} ligne{lignes.length>1?"s":""} pas encore validée{lignes.length>1?"s":""} seront perdues.</span><span style={{display:"flex",gap:8}}><button type="button" className="stk-btn stk-btn--s" onClick={()=>setQuitter(false)}>Continuer</button><button type="button" className="stk-btn stk-btn--s stk-btn--r" onClick={onFermer}>Abandonner</button></span></div>}
      <ScanneurCode integre continu onCode={traiter}/>
      {message&&<div className={"stk-msg "+message.type}><span>{message.texte}</span>{message.type==="err"&&<button type="button" className="stk-btn stk-btn--s" onClick={()=>setInconnu(message.code)}>Associer ce code</button>}</div>}
      <div>
        <input className="stk-champ" value={saisie} onChange={e=>setSaisie(e.target.value)} onKeyDown={e=>{if(e.key==="Enter")entrerSaisie();}} placeholder="⌨ Ajouter à la main : référence (ou douchette)" autoComplete="off"/>
        {sugg.length>0&&<div className="stk-sugg" style={{marginTop:6}}>{sugg.map(a=><button type="button" key={a.id} className="stk-carte" onClick={()=>{ajouter(a);setSaisie("");}}><div><div className="stk-ref">{a.reference}</div><div className="stk-sub">{[a.dimensions,a.emplacement&&"Empl. "+a.emplacement].filter(Boolean).join(" · ")}</div></div><div className="stk-sub">Ajouter</div></button>)}</div>}
      </div>
      {mode==="sortie"&&<input className="stk-champ" value={chantier} onChange={e=>setChantier(e.target.value)} onBlur={()=>setChantier(c=>normChantier(c))} placeholder="N° de chantier — facultatif (7945 devient DE7945)" autoComplete="off"/>}
      {lignes.length===0
        ?<p className="stk-aide" style={{textAlign:"center",padding:"14px 0"}}>Scannez une étiquette : chaque scan ajoute l'article à la liste (un 2e scan ajoute 1 pièce). Réglez les quantités puis validez.</p>
        :<div className="stk-lignes">{lignes.map(l=>{
          const a=parId(l.article_id);if(!a)return null;
          const st=a.quantite||0,apres=mode==="sortie"?st-l.qte:st+l.qte;
          return(<div key={l.article_id+"_"+l.t} className={"stk-ligne flash"+(mode==="sortie"&&apres<0?" alerte":"")}>
            <div style={{minWidth:0}}>
              <div className="stk-ref">{a.reference}</div>
              <div className="stk-sub">{[a.dimensions,a.emplacement&&"Empl. "+a.emplacement].filter(Boolean).join(" · ")}</div>
              <div className="stk-sub" style={apres<0?{color:"#B42318",fontWeight:700}:undefined}>Stock {st} → <b>{apres}</b>{apres<0?" (insuffisant)":""}</div>
            </div>
            <div className="stk-qs stk-qs--s"><button type="button" onClick={()=>majQte(a.id,-1)} aria-label="Diminuer">−</button><input type="text" inputMode="numeric" value={l.qte} onChange={e=>{const n=parseInt(e.target.value.replace(/\D/g,""),10);setLignes(ls=>ls.map(x=>x.article_id===a.id?{...x,qte:isNaN(n)||n<1?1:n}:x));}} aria-label={"Quantité "+a.reference}/><button type="button" onClick={()=>majQte(a.id,1)} aria-label="Augmenter">+</button></div>
            <button type="button" className="stk-rm" onClick={()=>retirer(a.id)} aria-label={"Retirer "+a.reference}>✕</button>
          </div>);
        })}</div>}
    </div>
    <div className="stk-session-pied">
      {envoi.erreur&&<div className="stk-alerte">{envoi.erreur}</div>}
      <div style={{display:"flex",gap:10,alignItems:"center"}}>
        <select className="stk-select" value={qui||""} onChange={e=>setQui(e.target.value||null)} aria-label="Opérateur"><option value="">Qui ?</option>{liste.map(t=><option key={t} value={t}>{t}</option>)}</select>
        <button type="button" className={"stk-btn "+(mode==="sortie"?"stk-btn--r":"stk-btn--v")} style={{flex:1}} disabled={!lignes.length||!qui||envoi.enCours} onClick={valider}>
          {envoi.enCours?"Enregistrement…":lignes.length?"Valider la "+(mode==="sortie"?"sortie":"entrée")+" — "+nbPieces+" pièce"+(nbPieces>1?"s":""):"Rien à valider"}
        </button>
      </div>
      {lignes.length>0&&!qui&&<p className="stk-aide">Choisissez l'opérateur pour pouvoir valider.</p>}
    </div>
    {inconnu&&<CodeInconnu haut code={inconnu} articles={articles} onFermer={()=>setInconnu(null)} onAssocie={a=>{setInconnu(null);ajouter(a);}}/>}
  </div>);
}

// ─── Demande de matériel : identifier le matériel voulu en scannant son étiquette (QR code) ───────────────────────
// Rend à l'assistant "Matériel à commander" les lignes scannées : [{cat, designation, qty, type}]. Même reconnaissance
// que les sorties de stock : référence imprimée sur l'étiquette, ou code fabricant associé à un article.
const ETATS_DEMANDE=[{id:"commander",label:"À commander"},{id:"renouveler",label:"À renouveler"}];
export function ScanDemande({typeDefaut,etats,onTermine,onRetour}){
  const liste=etats||ETATS_DEMANDE;
  const [articles,setArticles]=useState(null); // null = chargement, false = stock indisponible
  const [lignes,setLignes]=useState([]); // [{designation,cat,detail,qty,type}]
  const [message,setMessage]=useState(null);
  const [saisie,setSaisie]=useState("");
  const articlesRef=useRef([]);articlesRef.current=articles||[];
  useEffect(()=>{
    let a=false;
    appel("GET","stock_articles?select=id,reference,dimensions&order=reference&limit=2000").then(r=>{if(!a)setArticles(r.ok&&Array.isArray(r.data)?r.data:false);});
    return()=>{a=true;};
  },[]);
  const ajouter=useCallback((designation,cat,detail)=>{
    setLignes(ls=>{
      const i=ls.findIndex(l=>l.designation===designation);
      if(i>=0)return ls.map((l,k)=>k===i?{...l,qty:l.qty+1}:l);
      return [{designation,cat,detail:detail||"",qty:1,type:typeDefaut}].concat(ls);
    });
    setMessage({texte:"✓ "+designation,type:"ok"});
    bip();
  },[typeDefaut]);
  const ajouterArticle=useCallback(a=>ajouter(designationDemande(a),familleDe(a.reference),a.dimensions),[ajouter]);
  const traiter=useCallback(async brut=>{
    const code=String(brut||"").trim();
    if(!code)return;
    let a=articlesRef.current.find(x=>cle(x.reference)===cle(code));
    if(!a){
      const r=await appel("GET","stock_codes?code=eq."+encodeURIComponent(code)+"&select=article_id");
      if(r.ok&&Array.isArray(r.data)&&r.data[0])a=articlesRef.current.find(x=>x.id===r.data[0].article_id);
    }
    if(a)ajouterArticle(a);
    else setMessage({texte:"Étiquette inconnue : "+code,type:"err",code});
  },[ajouterArticle]);
  const vuRef=useRef({code:"",t:0});
  const codeCamera=useCallback(code=>{
    const c=String(code||"").trim();
    if(articles===null)return; // liste du stock pas encore chargée : l'étiquette sera relue dès qu'elle l'est
    const v=vuRef.current;
    const memePresentation=c===v.code&&Date.now()-v.t<2500;
    vuRef.current={code:c,t:Date.now()};
    if(!memePresentation)traiter(c);
  },[traiter,articles]);
  const qc=cle(saisie);
  const sugg=qc?(articles||[]).filter(a=>cle(a.reference).includes(qc)||cle(a.dimensions).includes(qc)).slice(0,5):[];
  function entrerSaisie(){
    const exact=(articles||[]).find(a=>cle(a.reference)===qc);
    if(exact){ajouterArticle(exact);setSaisie("");}
    else if(sugg.length===1){ajouterArticle(sugg[0]);setSaisie("");}
    else if(qc){traiter(saisie);setSaisie("");}
  }
  const majQte=(d,delta)=>setLignes(ls=>ls.map(l=>l.designation===d?{...l,qty:Math.max(1,l.qty+delta)}:l));
  const basculerType=d=>setLignes(ls=>ls.map(l=>{if(l.designation!==d)return l;const i=liste.findIndex(e=>e.id===l.type);return {...l,type:liste[(i+1)%liste.length].id};}));
  const retirer=d=>setLignes(ls=>ls.filter(l=>l.designation!==d));
  const nb=lignes.reduce((s,l)=>s+l.qty,0);
  return(<div className="stk" style={{padding:0,maxWidth:"none"}}><style>{CSS_STOCK}</style>
    <div style={{display:"flex",alignItems:"center",gap:10,marginBottom:12,flexWrap:"wrap"}}>
      <button type="button" className="stk-btn stk-btn--s" onClick={onRetour}>‹ Catégories</button>
      <h2 style={{margin:0,fontSize:19}}>📷 Scanner une étiquette</h2>
    </div>
    {articles===false&&<div className="stk-alerte">Le stock n'est pas encore activé, donc les étiquettes ne peuvent pas être reconnues. Revenez aux catégories pour choisir le matériel.</div>}
    {articles!==false&&<div style={{display:"flex",flexDirection:"column",gap:10}}>
      <ScanneurCode integre continu onCode={codeCamera}/>
      {message&&<div className={"stk-msg "+message.type}><span>{message.texte}</span>{message.type==="err"&&<button type="button" className="stk-btn stk-btn--s" onClick={()=>{ajouter(message.code,"Autre","");}}>Ajouter comme texte libre</button>}</div>}
      <div>
        <input className="stk-champ" value={saisie} onChange={e=>setSaisie(e.target.value)} onKeyDown={e=>{if(e.key==="Enter")entrerSaisie();}} placeholder="⌨ Ou taper une référence (ou douchette)" autoComplete="off"/>
        {sugg.length>0&&<div className="stk-sugg" style={{marginTop:6}}>{sugg.map(a=><button type="button" key={a.id} className="stk-carte" onClick={()=>{ajouterArticle(a);setSaisie("");}}><div><div className="stk-ref">{a.reference}</div><div className="stk-sub">{a.dimensions||""}</div></div><div className="stk-sub">Ajouter</div></button>)}</div>}
      </div>
      {lignes.length===0
        ?<p className="stk-aide" style={{textAlign:"center",padding:"10px 0"}}>Cadrez l'étiquette du matériel : elle s'ajoute à la liste. Présentez-la de nouveau pour ajouter une 2e pièce, ou touchez + . Touchez l'état d'une ligne pour le changer.</p>
        :<div className="stk-lignes">{lignes.map(l=>(<div key={l.designation} className="stk-ligne flash">
          <div style={{minWidth:0}}>
            <div className="stk-ref">{l.designation}</div>
            <div className="stk-sub">{[l.cat,l.detail].filter(Boolean).join(" · ")}</div>
            <button type="button" className="stk-btn stk-btn--s" style={{marginTop:6}} onClick={()=>basculerType(l.designation)} aria-label={"Changer le type de "+l.designation}>{(liste.find(e=>e.id===l.type)||liste[0]).label} ⇄</button>
          </div>
          <div className="stk-qs stk-qs--s"><button type="button" onClick={()=>majQte(l.designation,-1)} aria-label="Diminuer">−</button><input type="text" inputMode="numeric" value={l.qty} onChange={e=>{const n=parseInt(e.target.value.replace(/\D/g,""),10);setLignes(ls=>ls.map(x=>x.designation===l.designation?{...x,qty:isNaN(n)||n<1?1:n}:x));}} aria-label={"Quantité "+l.designation}/><button type="button" onClick={()=>majQte(l.designation,1)} aria-label="Augmenter">+</button></div>
          <button type="button" className="stk-rm" onClick={()=>retirer(l.designation)} aria-label={"Retirer "+l.designation}>✕</button>
        </div>))}</div>}
      <button type="button" className="stk-btn stk-btn--p" disabled={!lignes.length} onClick={()=>onTermine(lignes.map(l=>({cat:l.cat,designation:l.designation,qty:l.qty,type:l.type})))}>{lignes.length?"Ajouter à la demande — "+nb+" pièce"+(nb>1?"s":""):"Rien à ajouter"}</button>
    </div>}
  </div>);
}

// ─── Remise au stock maximum (démarrage : évite une longue liste "à renouveler" tant que les quantités ne sont pas fiables) ──
function RemiseMax({liste,libelle,qui,onFermer,onFait}){
  const aRemonter=liste.filter(a=>estPrincipal(a)&&maxiEff(a)!=null&&qteEff(a)<maxiEff(a));
  const [envoi,setEnvoi]=useState({enCours:false,erreur:null});
  async function valider(){
    if(!qui||envoi.enCours||!aRemonter.length)return;
    setEnvoi({enCours:true,erreur:null});
    const corps=aRemonter.map(a=>({article_id:a.id,type:"inventaire",delta:maxiEff(a)-qteEff(a),utilisateur:qui,commentaire:"Remise au stock maximum"}));
    for(let i=0;i<corps.length;i+=200){
      const r=await appel("POST","stock_mouvements",corps.slice(i,i+200),"return=minimal");
      if(!r.ok){setEnvoi({enCours:false,erreur:"L'enregistrement n'a pas abouti (connexion ?). Réessayez : les références déjà remises au maximum ne seront pas touchées une seconde fois."});await onFait();return;}
    }
    await onFait();
    onFermer(corps.length);
  }
  return(<Feuille titre="📦 Remettre au stock maximum" onFermer={()=>onFermer(0)}>
    <div className="stk-info">Périmètre : <strong>{libelle}</strong>. <strong>{aRemonter.length}</strong> référence{aRemonter.length>1?"s":""} sur {liste.length} {aRemonter.length>1?"sont":"est"} sous leur stock maximum.</div>
    <p className="stk-aide">Leur stock est remonté jusqu'au maximum (aucune alerte « à renouveler » ensuite). Chaque remise est enregistrée dans l'historique comme un inventaire « Remise au stock maximum ». Les références déjà au maximum, ou au-dessus, ne changent pas.</p>
    {!qui&&<div className="stk-alerte">Choisissez d'abord l'opérateur (en haut de la page Stock).</div>}
    {envoi.erreur&&<div className="stk-alerte">{envoi.erreur}</div>}
    <button type="button" className="stk-btn stk-btn--v" disabled={!qui||envoi.enCours||!aRemonter.length} onClick={valider}>{envoi.enCours?"Enregistrement…":"Remettre "+aRemonter.length+" référence"+(aRemonter.length>1?"s":"")+" au maximum"}</button>
    <button type="button" className="stk-btn" onClick={()=>onFermer(0)}>Annuler</button>
  </Feuille>);
}

// ─── Stock sur téléphone : lien du mode "Stock seul", QR code à scanner avec le téléphone ───────────
function LienTelephone({onFermer}){
  const lien=window.location.origin+"/stock/";
  const [qr,setQr]=useState("");
  const [copie,setCopie]=useState(false);
  useEffect(()=>{let a=false;codeSvg("qr",lien).then(x=>{if(!a)setQr(x);}).catch(()=>{});return()=>{a=true;};},[lien]);
  async function copier(){try{await navigator.clipboard.writeText(lien);setCopie(true);setTimeout(()=>setCopie(false),2500);}catch(e){}}
  async function partager(){try{await navigator.share({title:"PMV Stock",url:lien});}catch(e){}}
  return(<Feuille titre="📱 Stock sur téléphone" onFermer={onFermer}>
    <p className="stk-aide">Ce lien ouvre l'appli directement sur la gestion de stock, sans les autres onglets (fiches, planning…). Le code PIN est demandé une fois sur le téléphone.</p>
    <div className="stk-code">
      {qr&&<div className="qr" style={{width:170,height:170}} dangerouslySetInnerHTML={{__html:qr}}/>}
      <div style={{flex:"1 1 200px",fontSize:13.5,color:"#4B5563",overflowWrap:"anywhere"}}>
        <strong style={{fontFamily:MONO}}>{lien}</strong>
        <div style={{display:"flex",gap:8,flexWrap:"wrap",marginTop:10}}>
          <button type="button" className="stk-btn stk-btn--s" onClick={copier}>{copie?"✓ Copié":"📋 Copier le lien"}</button>
          {typeof navigator!=="undefined"&&navigator.share&&<button type="button" className="stk-btn stk-btn--s" onClick={partager}>📤 Envoyer</button>}
        </div>
      </div>
    </div>
    <ol style={{margin:0,paddingLeft:20,fontSize:14,lineHeight:1.6,color:"#1A1A2E"}}>
      <li>Sur le téléphone, scannez ce QR code avec l'appareil photo (ou ouvrez le lien reçu).</li>
      <li>Dans Chrome : menu <strong>⋮</strong> puis <strong>« Ajouter à l'écran d'accueil »</strong> (ou « Installer l'application »).</li>
      <li>L'icône <strong>PMV Stock</strong> ouvre ensuite directement la gestion de stock.</li>
    </ol>
  </Feuille>);
}

// ─── Inventaire : on choisit une catégorie, la liste s'affiche dans l'ordre des références avec la quantité en stock ──
// On corrige seulement les lignes qui ne correspondent pas à ce qu'on compte en rayon, puis « Terminer l'inventaire » enregistre les écarts.
// Le brouillon (lignes corrigées) est gardé sur la tablette : si l'appli se ferme en cours de route, on reprend où on en était.
// Avec une douchette : scanner l'étiquette dans le champ de recherche (Entrée) place le curseur sur la quantité de la référence ;
// taper la quantité puis Entrée revient à la recherche pour la référence suivante.
const CLE_INV="pmv_stock_inventaire";
const lireBrouillonInv=()=>{try{const v=JSON.parse(localStorage.getItem(CLE_INV)||"null");return v&&v.comptes&&Object.keys(v.comptes).length?v:null;}catch(e){return null;}};
const ecrireBrouillonInv=c=>{try{if(c&&Object.keys(c).length)localStorage.setItem(CLE_INV,JSON.stringify({comptes:c,maj:Date.now()}));else localStorage.removeItem(CLE_INV);}catch(e){/* brouillon facultatif */}};

function SessionInventaire({articles,techs,qui,setQui,onFermer,onFini,recharger,afficherToast}){
  const liste=(techs||[]).filter(t=>t!=="Autre");
  const [comptes,setComptes]=useState(()=>{const b=lireBrouillonInv();return b?b.comptes:{};}); // {id:{n,t}} : seulement les lignes dont la quantité a été corrigée
  const [famille,setFamille]=useState(null);
  const [serie,setSerie]=useState("toutes");
  const [recherche,setRecherche]=useState("");
  const [edition,setEdition]=useState(null); // {id,texte} : ligne dont la quantité est en cours de saisie
  const [fin,setFin]=useState(false);
  const [quitter,setQuitter]=useState(false);
  const [envoi,setEnvoi]=useState({enCours:false,erreur:null});
  const rechercheRef=useRef(null);
  useEffect(()=>{ecrireBrouillonInv(comptes);},[comptes]);
  const parId=id=>articles.find(a=>a.id===id);
  const stock=a=>a.quantite||0;
  const valeur=a=>comptes[a.id]?comptes[a.id].n:stock(a);
  function fixer(a,n){
    setComptes(c=>{const x={...c};if(n===stock(a))delete x[a.id];else x[a.id]={n,t:Date.now()};return x;});
  }
  const familles=FAMILLES.filter(f=>articles.some(a=>familleDe(a.reference)===f));
  const base=famille?articles.filter(a=>familleDe(a.reference)===famille).slice().sort(triRef):[];
  const series=[...new Set(base.map(a=>serieDe(a.reference)))].sort();
  const q=cle(recherche);
  const visibles=base.filter(a=>(serie==="toutes"||serieDe(a.reference)===serie)&&(!q||cle(a.reference).includes(q)||cle(a.dimensions).includes(q)));
  const lignes=Object.keys(comptes).filter(id=>parId(id)).sort((a,b)=>triRef(parId(a),parId(b)));
  const infoArt=a=>[a.dimensions,a.emplacement&&"Empl. "+a.emplacement].filter(Boolean).join(" · ");
  const choisirSerie=s=>{setSerie(s);setRecherche("");};
  function allerAQuantite(){
    const exact=visibles.find(a=>cle(a.reference)===q)||(visibles.length===1?visibles[0]:null);
    if(!exact)return;
    const el=document.getElementById("inv-"+exact.id);
    if(el){el.scrollIntoView({block:"center"});el.focus();el.select();}
  }
  function quantiteSuivante(e){
    e.preventDefault();e.target.blur();setRecherche("");
    setTimeout(()=>{if(rechercheRef.current)rechercheRef.current.focus();},0);
  }
  async function enregistrer(){
    if(!qui||envoi.enCours||!lignes.length)return;
    setEnvoi({enCours:true,erreur:null});
    // quantités fraîches au moment d'enregistrer (des mouvements ont pu avoir lieu pendant le comptage)
    const r=await appel("GET","stock_articles?select=id,quantite&limit=5000");
    if(!r.ok||!Array.isArray(r.data)){setEnvoi({enCours:false,erreur:"Impossible de lire le stock actuel (connexion ?). Rien n'a été modifié : réessayez."});return;}
    const frais={};r.data.forEach(x=>{frais[x.id]=x.quantite||0;});
    const date=new Date().toLocaleDateString("fr-FR");
    const corps=lignes.filter(id=>frais[id]!==undefined&&comptes[id].n!==frais[id]).map(id=>({article_id:id,type:"inventaire",delta:comptes[id].n-frais[id],utilisateur:qui,commentaire:"Inventaire du "+date+" : compté "+comptes[id].n}));
    if(corps.length){
      const w=await appel("POST","stock_mouvements",corps,"return=minimal");
      if(!w.ok){setEnvoi({enCours:false,erreur:"L'enregistrement n'a pas abouti (connexion ?). Rien n'a été modifié : réessayez."});return;}
    }
    ecrireBrouillonInv(null);
    await onFini();
    afficherToast(corps.length?"✓ Inventaire enregistré : "+corps.length+" référence"+(corps.length>1?"s":"")+" corrigée"+(corps.length>1?"s":""):"Inventaire terminé : aucune quantité à corriger");
    onFermer(true);
  }
  function fermer(){if(lignes.length&&!quitter){setQuitter(true);return;}onFermer(false);}
  return(<div className="stk-session">
    <div className="stk-session-tete">
      {famille&&<button type="button" className="stk-x" onClick={()=>{setFamille(null);setSerie("toutes");setRecherche("");}} aria-label="Changer de catégorie">‹</button>}
      <div style={{flex:1}}><div style={{fontWeight:700,fontSize:17}}>📋 Inventaire{famille?" — "+LIB_FAMILLE[famille]:""}</div><div className="stk-sub">{famille?visibles.length+" référence"+(visibles.length>1?"s":"")+" affichée"+(visibles.length>1?"s":"")+" · ":""}{lignes.length} corrigée{lignes.length>1?"s":""}</div></div>
      <button type="button" className="stk-x" onClick={fermer} aria-label="Fermer">✕</button>
    </div>
    <div className="stk-session-corps">
      {quitter&&<div className="stk-alerte" style={{display:"flex",gap:10,alignItems:"center",justifyContent:"space-between",flexWrap:"wrap"}}><span>Vos corrections ({lignes.length} référence{lignes.length>1?"s":""}) sont gardées sur cette tablette : vous pourrez les reprendre.</span><span style={{display:"flex",gap:8}}><button type="button" className="stk-btn stk-btn--s" onClick={()=>setQuitter(false)}>Continuer</button><button type="button" className="stk-btn stk-btn--s" onClick={()=>onFermer(false)}>Quitter</button><button type="button" className="stk-btn stk-btn--s stk-btn--r" onClick={()=>{ecrireBrouillonInv(null);onFermer(true);}}>Tout effacer</button></span></div>}
      {!famille&&<>
        <p className="stk-aide">Quelle catégorie voulez-vous inventorier ? La liste s'affiche dans l'ordre des références avec la quantité en stock : corrigez seulement les lignes qui ne correspondent pas à ce que vous comptez en rayon.</p>
        {familles.map(f=><button type="button" key={f} className="stk-grand stk-grand--i" onClick={()=>setFamille(f)}>{LIB_FAMILLE[f]}<small>{articles.filter(a=>familleDe(a.reference)===f).length} références</small></button>)}
        {lignes.length>0&&<div className="stk-info">{lignes.length} correction{lignes.length>1?"s":""} en cours, gardée{lignes.length>1?"s":""} sur cette tablette. Choisissez la catégorie pour les retrouver, ou terminez l'inventaire ci-dessous.</div>}
      </>}
      {famille&&<>
        <input ref={rechercheRef} className="stk-champ" value={recherche} onChange={e=>setRecherche(e.target.value)} onKeyDown={e=>{if(e.key==="Enter"){e.preventDefault();allerAQuantite();}}} placeholder="🔍 Référence ou dimensions (ou scanner l'étiquette)" autoComplete="off"/>
        {series.length>1&&<div className="stk-chips" style={{margin:0}}>
          <button type="button" className={"stk-chip"+(serie==="toutes"?" on":"")} onClick={()=>choisirSerie("toutes")}>Toutes</button>
          {series.map(sr=><button type="button" key={sr} className={"stk-chip"+(serie===sr?" on":"")} onClick={()=>choisirSerie(sr)}>{sr}</button>)}
        </div>}
        <div className="stk-lignes">{visibles.map(a=>{
          const v=valeur(a),ec=v-stock(a),change=ec!==0;
          const edit=edition&&edition.id===a.id;
          return(<div key={a.id} className="stk-ligne" style={{display:"flex",flexWrap:"wrap",alignItems:"center",justifyContent:"space-between",background:change?"#FFFCF5":"#fff",borderColor:change?"#F3D9A8":"#E2E6EA"}}>
            <div style={{minWidth:0,flex:"1 1 150px"}}>
              <div className="stk-ref">{a.reference}</div>
              <div className="stk-sub">{infoArt(a)}{a.groupe?(infoArt(a)?" · ":"")+"comptée avec "+a.membres.filter(m=>m!==a.reference).join(", "):""}</div>
              <div className="stk-sub">En stock : <b>{stock(a)}</b></div>
            </div>
            <div style={{display:"flex",alignItems:"center",gap:6,flex:"0 0 auto"}}>
              <button type="button" className="stk-x" aria-label={"Une de moins pour "+a.reference} onClick={()=>fixer(a,Math.max(0,v-1))}>−</button>
              <input id={"inv-"+a.id} className="stk-champ" inputMode="numeric" autoComplete="off" aria-label={"Quantité comptée pour "+a.reference}
                style={{width:78,minHeight:48,textAlign:"center",fontWeight:700,fontSize:18,borderColor:change?"#E8720C":"#BFC8D4"}}
                value={edit?edition.texte:String(v)}
                onFocus={e=>{setEdition({id:a.id,texte:String(v)});e.target.select();}}
                onChange={e=>{const t=e.target.value.replace(/\D/g,"");setEdition({id:a.id,texte:t});if(t!==""){fixer(a,parseInt(t,10));}}}
                onBlur={()=>{setEdition(ed=>ed&&ed.id===a.id?null:ed);}}
                onKeyDown={e=>{if(e.key==="Enter")quantiteSuivante(e);}}/>
              <button type="button" className="stk-x" aria-label={"Une de plus pour "+a.reference} onClick={()=>fixer(a,v+1)}>+</button>
              <span className={"stk-ecart "+(ec===0?"ok":ec>0?"pos":"neg")} style={{minWidth:44}}>{ec===0?"OK":(ec>0?"+":"")+ec}</span>
            </div>
          </div>);
        })}</div>
        {visibles.length===0&&<p className="stk-aide" style={{textAlign:"center",padding:"14px 0"}}>Aucune référence ne correspond.</p>}
      </>}
    </div>
    <div className="stk-session-pied">
      <div style={{display:"flex",gap:10,alignItems:"center"}}>
        <select className="stk-select" value={qui||""} onChange={e=>setQui(e.target.value||null)} aria-label="Opérateur"><option value="">Qui ?</option>{liste.map(t=><option key={t} value={t}>{t}</option>)}</select>
        <button type="button" className="stk-btn stk-btn--p" style={{flex:1}} disabled={!lignes.length} onClick={()=>{setEnvoi({enCours:false,erreur:null});setFin(true);recharger();}}>Terminer l'inventaire ({lignes.length})</button>
      </div>
    </div>

    {fin&&<Feuille titre="Terminer l'inventaire" haut onFermer={()=>setFin(false)}>
      <div className="stk-info"><strong>{lignes.length}</strong> référence{lignes.length>1?"s":""} corrigée{lignes.length>1?"s":""}. Les autres gardent leur stock actuel.</div>
      <div className="stk-histo">{lignes.map(id=>{const a=parId(id),th=stock(a),ec=comptes[id].n-th;return(<div key={id}><span className="q" style={{minWidth:90}}><b style={{fontFamily:MONO}}>{a.reference}</b></span><span>{th} → <b>{comptes[id].n}</b></span><span className={"stk-ecart "+(ec>0?"pos":"neg")}>{ec>0?"+":""}{ec}</span></div>);})}</div>
      {!qui&&<div className="stk-alerte">Choisissez l'opérateur (« Qui ? » en bas de l'écran d'inventaire) pour enregistrer.</div>}
      {envoi.erreur&&<div className="stk-alerte">{envoi.erreur}</div>}
      <button type="button" className="stk-btn stk-btn--v" disabled={!qui||envoi.enCours} onClick={enregistrer}>{envoi.enCours?"Enregistrement…":"Enregistrer dans la base"}</button>
      <button type="button" className="stk-btn" onClick={()=>setFin(false)}>Continuer à compter</button>
    </Feuille>}
  </div>);
}

// ─── Poste douchette : tout se fait avec la douchette, sans toucher la tablette ─────────────────────
// La douchette Bluetooth/USB « clavier » tape le code puis Entrée. Ici l'écran écoute tout le clavier (aucun champ à sélectionner) :
// une rafale rapide de caractères = un scan. Un scan enregistre tout de suite 1 pièce (sortie par défaut) ; deux étiquettes de commande
// (QR « ENTRÉE » et « SORTIE », plus « ANNULER » pour défaire le dernier scan) changent de mode. L'auteur est la personne qui a ouvert l'appli.
const CMD_POSTE={entree:"PMV ENTREE",sortie:"PMV SORTIE",annuler:"PMV ANNULER",remplir:"PMV REMPLIR"};
const REMPLISSAGE="Remplissage boîte"; // commentaire des deux mouvements d'un remplissage (étagère -1, boîte +1)
const CLE_POSTE_AUTO="pmv_stock_poste_auto"; // ouverture automatique du poste sur cet appareil
const DELAI_RETOUR_SORTIE=120000;            // sans scan pendant 2 min, retour au mode SORTIE (évite d'oublier le mode ENTRÉE)
function son(freq,duree,fois){
  try{
    const C=window.AudioContext||window.webkitAudioContext;if(!C)return;
    const c=son.c||(son.c=new C());
    if(c.state==="suspended"&&c.resume)c.resume();
    for(let i=0;i<(fois||1);i++){
      const o=c.createOscillator(),g=c.createGain();
      o.frequency.value=freq;g.gain.value=0.1;o.connect(g);g.connect(c.destination);
      const t=c.currentTime+i*(duree+0.06);o.start(t);o.stop(t+duree);
    }
  }catch(e){/* son facultatif */}
}
// Codes de réglage de la douchette Inateck BCST-23 (« Hyper 160 »), relevés dans son manuel : contenu exact de chaque code (QR, ou Code 128 pour « Entrer / Enregistrer »).
const CMD_DOUCHETTE={
  memoire:"/*SetFun81*/",normal:"/*SetFun82*/",vider:"/*SetFun83*/",envoyer:"/*SetFun84*/",statistiques:"/*SetFun85*/",
  entrerReglage:"/*EnterSet*/",enregistrer:"/*ExitSave*/",usine:"/*SetFun00*/",jumelage:"/*SetFun23*/",
  windows:"/*windowsD*/",mac:"/*mac_osxD*/",anglaisUS:"/*SetFun86*/",anglaisUK:"/*UK_Input*/",gachette:"/*SetFun17*/",continu:"/*SetFun15*/",detection:"/*handfree*/"
};
// Feuille A4 de codes à imprimer : groupes = [{titre, intro, codes:[{titre, contenu, format, couleur, texte}]}]
async function htmlFeuilleCodes(titreDoc,groupes){
  const tout=groupes.reduce((a,g)=>a.concat(g.codes),[]);
  const svgs=await Promise.all(tout.map(c=>codeSvg(c.format||"qr",c.contenu)));
  let i=0;
  const corps=groupes.map(g=>"<h2>"+g.titre+"</h2>"+(g.intro?"<p class='intro'>"+g.intro+"</p>":"")+"<div class='grille'>"+g.codes.map(c=>{const svg=svgs[i++];return "<div class='f"+(c.format==="code128"?" lin":"")+"' style='border-color:"+c.couleur+"'><h1 style='color:"+c.couleur+"'>"+c.titre+"</h1>"+svg+"<p>"+c.texte+"</p></div>";}).join("")+"</div>").join("");
  return "<!DOCTYPE html><html><head><meta charset='utf-8'><title>"+titreDoc+"</title><style>@page{size:A4;margin:10mm}*{box-sizing:border-box}body{font-family:Arial,sans-serif;margin:0}h2{font-size:13pt;margin:0 0 2mm;color:#1B4F8A}.intro{font-size:9pt;color:#444;margin:0 0 3mm}.grille{display:grid;grid-template-columns:1fr 1fr;gap:4mm;margin-bottom:5mm}.f{display:flex;flex-direction:column;align-items:center;border:2.5px solid;border-radius:5mm;padding:3mm;page-break-inside:avoid}.f h1{font-size:15pt;margin:0 0 2mm;text-align:center}.f svg{width:32mm;height:32mm}.f.lin svg{width:70mm;height:16mm}.f p{font-size:8.5pt;color:#444;margin:2mm 0 0;text-align:center}@media print{body{-webkit-print-color-adjust:exact;print-color-adjust:exact}}</style></head><body>"+corps+"</body></html>";
}
async function htmlCommandesPoste(){
  return htmlFeuilleCodes("Étiquettes de commande — poste douchette",[
    {titre:"Au poste (pour tout le monde)",codes:[
      {titre:"ENTRÉE",contenu:CMD_POSTE.entree,couleur:"#22863A",texte:"Passer en mode ENTRÉE (arrivée de pièces)"},
      {titre:"SORTIE",contenu:CMD_POSTE.sortie,couleur:"#D73A49",texte:"Revenir en mode SORTIE (pièces prises)"},
      {titre:"ANNULER",contenu:CMD_POSTE.annuler,couleur:"#4B5563",texte:"Annuler le dernier scan"},
      {titre:"REMPLIR LA BOÎTE",contenu:CMD_POSTE.remplir,couleur:"#6D28D9",texte:"Le scan suivant passe 1 pièce de l'étagère à la boîte"}]},
    {titre:"Mode mémoire (scanner sans que le poste soit ouvert)",intro:"La douchette garde les scans (LED bleue) ; le soir, fenêtre « Gestion de stock » au premier plan : ENVOYER LES SCANS, vérifier le résumé, puis VIDER LA MÉMOIRE.",codes:[
      {titre:"MODE MÉMOIRE",contenu:CMD_DOUCHETTE.memoire,couleur:"#1B4F8A",texte:"La douchette mémorise les scans. À scanner une fois, la mémoire étant vide."},
      {titre:"ENVOYER LES SCANS",contenu:CMD_DOUCHETTE.envoyer,couleur:"#1B4F8A",texte:"Envoie d'un coup les scans mémorisés (fenêtre au premier plan)."},
      {titre:"VIDER LA MÉMOIRE",contenu:CMD_DOUCHETTE.vider,couleur:"#B45309",texte:"À scanner seulement après avoir vérifié le résumé de l'envoi."}]}
  ]);
}
async function htmlReglagesDouchette(){
  const bleu="#1B4F8A",gris="#4B5563";
  return htmlFeuilleCodes("Réglages de la douchette — administrateur",[
    {titre:"Entrer et sortir du réglage",intro:"Pour les réglages du bas de la feuille : scannez ENTRER DANS LE RÉGLAGE (LED bleue fixe), puis le code voulu, puis ENREGISTRER ET QUITTER. Les codes « Mode mémoire » se scannent seuls.",codes:[
      {titre:"ENTRER DANS LE RÉGLAGE",contenu:CMD_DOUCHETTE.entrerReglage,format:"code128",couleur:bleu,texte:"Enter Setup"},
      {titre:"ENREGISTRER ET QUITTER",contenu:CMD_DOUCHETTE.enregistrer,format:"code128",couleur:bleu,texte:"Save and Exit"}]},
    {titre:"Mode mémoire (se scannent seuls)",codes:[
      {titre:"MODE NORMAL",contenu:CMD_DOUCHETTE.normal,couleur:gris,texte:"Revenir à l'envoi direct des scans au PC. Envoyer d'abord les scans mémorisés."},
      {titre:"STATISTIQUES",contenu:CMD_DOUCHETTE.statistiques,couleur:gris,texte:"Envoie le récapitulatif des scans mémorisés (mode mémoire seulement)."}]},
    {titre:"Réglages (entre ENTRER DANS LE RÉGLAGE et ENREGISTRER ET QUITTER)",codes:[
      {titre:"WINDOWS / ANDROID",contenu:CMD_DOUCHETTE.windows,couleur:bleu,texte:"Système de l'appareil (réglage d'usine)"},
      {titre:"MAC OS / iOS",contenu:CMD_DOUCHETTE.mac,couleur:bleu,texte:"Système de l'appareil Apple"},
      {titre:"CLAVIER ANGLAIS US",contenu:CMD_DOUCHETTE.anglaisUS,couleur:bleu,texte:"Langue du clavier (réglage d'usine)"},
      {titre:"CLAVIER ANGLAIS UK",contenu:CMD_DOUCHETTE.anglaisUK,couleur:bleu,texte:"Langue du clavier (le français se règle dans l'appli Inateck)"},
      {titre:"MODE GÂCHETTE",contenu:CMD_DOUCHETTE.gachette,couleur:bleu,texte:"Un scan par appui (réglage d'usine)"},
      {titre:"MODE CONTINU",contenu:CMD_DOUCHETTE.continu,couleur:bleu,texte:"Scans à la suite sans relâcher"},
      {titre:"DÉTECTION AUTO",contenu:CMD_DOUCHETTE.detection,couleur:bleu,texte:"La douchette scanne dès qu'elle voit un code"},
      {titre:"JUMELAGE 1 POUR 1",contenu:CMD_DOUCHETTE.jumelage,couleur:bleu,texte:"Refaire la connexion avec la clé ou le Bluetooth"},
      {titre:"RÉGLAGES D'USINE",contenu:CMD_DOUCHETTE.usine,couleur:"#B42318",texte:"Remet tous les réglages à zéro (après ENTRER DANS LE RÉGLAGE)"}]}
  ]);
}

// ─── Administration : codes de réglage de la douchette ───────────────────────────────────────────
function ReglagesDouchette({onFermer}){
  const [html,setHtml]=useState(null);
  const [erreur,setErreur]=useState(null);
  useEffect(()=>{let a=false;htmlReglagesDouchette().then(h=>{if(!a)setHtml(h);}).catch(()=>{if(!a)setErreur("Impossible de générer les codes.");});return()=>{a=true;};},[]);
  const larg=Math.min(typeof window!=="undefined"?window.innerWidth:800,720)-64;
  const k=Math.max(0.3,Math.min(1,larg/794));
  return(<Feuille titre="🎛 Codes de réglage de la douchette" onFermer={onFermer} large>
    <p className="stk-aide">Codes relevés dans le manuel de l'Inateck BCST-23 (« Hyper 160 »). À réserver à l'administration : un mauvais réglage change le comportement de la douchette (« Réglages d'usine » remet tout à zéro). Les codes « mode mémoire » pour tout le monde sont sur la feuille du poste douchette.</p>
    {erreur&&<div className="stk-alerte">{erreur}</div>}
    {html&&<div className="stk-apercu" style={{width:794*k,height:Math.min(1123*k,520)}}><iframe title="Codes de réglage" srcDoc={html} style={{width:794,height:1123*2,transform:"scale("+k+")"}} scrolling="no"/></div>}
    <div style={{display:"flex",gap:8,flexWrap:"wrap",marginTop:10}}>
      <button type="button" className="stk-btn stk-btn--p" disabled={!html} onClick={()=>lancerImpression(html)} style={{flex:"1 1 200px"}}>🖨 Imprimer</button>
      <button type="button" className="stk-btn" disabled={!html} onClick={()=>telechargerHtml(html,"codes-reglage-douchette")} style={{flex:"1 1 200px"}}>⬇ Télécharger (à imprimer depuis le PC)</button>
    </div>
  </Feuille>);
}


function PosteDouchette({articles,techs,quiInit,setQui,modePoste,onFermer,onChange}){
  const liste=(techs||[]).filter(t=>t!=="Autre");
  const [mode,setMode]=useState("sortie");
  const [op,setOp]=useState(quiInit||"");
  const [dernier,setDernier]=useState(null); // dernier événement affiché en grand
  const [histo,setHisto]=useState([]);       // scans de cette ouverture, du plus récent au plus ancien
  const [inconnu,setInconnu]=useState(null);
  const [auto,setAuto]=useState(()=>{try{return localStorage.getItem(CLE_POSTE_AUTO)==="1";}catch(e){return false;}});
  const [imprEnCours,setImprEnCours]=useState(false);
  const articlesRef=useRef(articles);articlesRef.current=articles;
  const modeRef=useRef("sortie");
  const opRef=useRef(op);opRef.current=op;
  const histoRef=useRef([]);
  const chaine=useRef(Promise.resolve());
  const inactif=useRef(null);
  const rechargement=useRef(null);
  const serie=useRef({n:0,t:0,ok:0,annul:0,inconnus:[]}); // scans reçus à la suite (envoi groupé de la mémoire de la douchette)
  const attenteRef=useRef(0);
  const minuteBilan=useRef(null);
  const [attente,setAttente]=useState(0);
  const [bilan,setBilan]=useState(null);
  const changerMode=m=>{modeRef.current=m;setMode(m);};
  const [remplir,setRemplir]=useState(false);const remplirRef=useRef(false); // « Remplir la boîte » : vaut pour le seul scan suivant
  const armerRemplissage=v=>{remplirRef.current=v;setRemplir(v);};
  const majHisto=fn=>{const n=fn(histoRef.current);histoRef.current=n;setHisto(n);};
  const planifierRechargement=()=>{clearTimeout(rechargement.current);rechargement.current=setTimeout(()=>{onChange();},1500);};
  const armerInactivite=()=>{
    clearTimeout(inactif.current);
    inactif.current=setTimeout(()=>{
      if(remplirRef.current){armerRemplissage(false);setDernier({genre:"cmd",titre:"Remplissage abandonné",detail:"Aucun scan depuis 2 minutes."});}
      if(modeRef.current==="entree"){changerMode("sortie");setDernier({genre:"cmd",titre:"Retour en mode SORTIE",detail:"Aucun scan depuis 2 minutes."});}
    },DELAI_RETOUR_SORTIE);
  };
  async function quantiteDe(id){
    const r=await appel("GET","stock_articles?id=eq."+id+"&select=quantite");
    return r.ok&&Array.isArray(r.data)&&r.data[0]?(r.data[0].quantite||0):null;
  }
  async function mouvement(a,type,delta,commentaire){
    const r=await appel("POST","stock_mouvements",[{article_id:a.id,type,delta,chantier:null,utilisateur:opRef.current||"Poste",commentaire:commentaire||null}],"return=representation");
    if(!r.ok||!Array.isArray(r.data)||!r.data[0])return null;
    const apres=await quantiteDe(a.id);
    return {id:r.data[0].id,apres:apres===null?null:apres};
  }
  async function enregistrer(a){
    if(!opRef.current&&!modePoste){setDernier({genre:"err",titre:"Opérateur ?",detail:"Choisissez l'opérateur en haut de l'écran, puis rescannez."});son(300,0.25,2);return;}
    const type=modeRef.current,delta=type==="sortie"?-1:1;
    const m=await mouvement(a,type,delta);
    if(!m){setDernier({genre:"err",titre:"Non enregistré",detail:a.reference+" : connexion ? Rescannez l'étiquette."});son(300,0.25,2);return;}
    const apres=m.apres,avant=apres===null?null:apres-delta;
    majHisto(h=>[{cle:m.id,article_id:a.id,ref:a.reference,type,delta,t:Date.now(),annule:false}].concat(h).slice(0,15));
    setDernier({genre:"ok",type,delta,article:a,avant,apres});
    serie.current.ok++;
    if(type==="sortie"&&apres!==null&&apres<0)son(300,0.25,2);else if(type==="entree")son(1320,0.09,2);else son(1040,0.09,1);
    planifierRechargement();
  }
  // deux mouvements enregistrés ensemble (ou aucun) : remplissage d'une boîte, ou son annulation
  async function mouvementsLies(lignes){
    const r=await appel("POST","stock_mouvements",lignes.map(l=>({...l,chantier:null,utilisateur:opRef.current||"Poste"})),"return=representation");
    return r.ok&&Array.isArray(r.data)&&r.data.length===lignes.length?r.data:null;
  }
  async function transferer(a){
    if(!opRef.current&&!modePoste){setDernier({genre:"err",titre:"Opérateur ?",detail:"Choisissez l'opérateur en haut de l'écran, puis rescannez « REMPLIR LA BOÎTE » et l'étiquette."});son(300,0.25,2);return;}
    const paire=a.deuxStocks?articlesRef.current.filter(x=>x.groupe===a.groupe):[];
    const etagere=paire.find(x=>!estBoite(x.reference)),boite=paire.find(x=>estBoite(x.reference));
    if(!etagere||!boite){setDernier({genre:"err",titre:"Pas de boîte",detail:a.reference+" n'a qu'un seul stock : rien n'a été déplacé."});son(300,0.25,2);return;}
    const data=await mouvementsLies([{article_id:etagere.id,type:"sortie",delta:-1,commentaire:REMPLISSAGE},{article_id:boite.id,type:"entree",delta:1,commentaire:REMPLISSAGE}]);
    if(!data){setDernier({genre:"err",titre:"Non enregistré",detail:etagere.reference+" : connexion ? Rescannez « REMPLIR LA BOÎTE » et l'étiquette."});son(300,0.25,2);return;}
    const resteEtagere=await quantiteDe(etagere.id),dansBoite=await quantiteDe(boite.id);
    majHisto(h=>[{cle:data[0].id,ref:etagere.reference,delta:1,paire:[{article_id:etagere.id,delta:-1},{article_id:boite.id,delta:1}],t:Date.now(),annule:false}].concat(h).slice(0,15));
    setDernier({genre:"remplir",ref:etagere.reference,etagere:resteEtagere,boite:dansBoite});
    serie.current.ok++;
    if(resteEtagere!==null&&resteEtagere<0)son(300,0.25,2);else son(1320,0.09,3);
    planifierRechargement();
  }
  async function annulerLigne(h){
    if(!h||h.annule)return;
    let detail;
    if(h.paire){
      const data=await mouvementsLies(h.paire.map(p=>({article_id:p.article_id,type:"annulation",delta:-p.delta,commentaire:"Annulation remplissage boîte"})));
      if(!data){setDernier({genre:"err",titre:"Annulation non enregistrée",detail:"Connexion ? Réessayez."});son(300,0.25,2);return;}
      detail=h.ref+" : la pièce est revenue sur l'étagère";
    }else{
      const a=articlesRef.current.find(x=>x.id===h.article_id);
      if(!a)return;
      const m=await mouvement(a,"annulation",-h.delta,"Annulation d'un scan");
      if(!m){setDernier({genre:"err",titre:"Annulation non enregistrée",detail:"Connexion ? Réessayez."});son(300,0.25,2);return;}
      detail=h.ref+" : "+(m.apres!==null?"stock remis à "+m.apres:"mouvement annulé");
    }
    majHisto(l=>l.map(x=>x.cle===h.cle?{...x,annule:true}:x));
    setDernier({genre:"cmd",titre:"↩ Annulé",detail});
    son(700,0.12,1);
    serie.current.annul++;
    planifierRechargement();
  }
  async function traiter(brut){
    const code=String(brut||"").trim();if(!code)return;
    armerInactivite();
    const maintenant=Date.now();
    if(maintenant-serie.current.t>5000){serie.current={n:0,t:maintenant,ok:0,annul:0,inconnus:[]};setBilan(null);}
    serie.current.n++;serie.current.t=maintenant;
    const c=cle(code);
    if(c===CMD_POSTE.remplir){armerRemplissage(true);setDernier({genre:"cmd",titre:"Remplir la boîte",detail:"Scannez la référence : 1 pièce passe de l'étagère à la boîte."});son(880,0.09,2);return;}
    if(c===CMD_POSTE.entree){armerRemplissage(false);changerMode("entree");setDernier({genre:"cmd",titre:"Mode ENTRÉE",detail:"Les scans suivants ajoutent des pièces au stock."});son(1320,0.09,2);return;}
    if(c===CMD_POSTE.sortie){armerRemplissage(false);changerMode("sortie");setDernier({genre:"cmd",titre:"Mode SORTIE",detail:"Les scans suivants retirent des pièces du stock."});son(880,0.09,1);return;}
    if(c===CMD_POSTE.annuler){
      if(remplirRef.current){armerRemplissage(false);setDernier({genre:"cmd",titre:"Remplissage abandonné",detail:"Rien n'a été déplacé."});son(700,0.12,1);return;}
      const h=histoRef.current.find(x=>!x.annule);
      if(!h){setDernier({genre:"err",titre:"Rien à annuler",detail:"Aucun scan enregistré depuis l'ouverture du poste."});son(300,0.25,2);return;}
      await annulerLigne(h);return;
    }
    let a=articlesRef.current.find(x=>cle(x.reference)===c);
    if(!a){
      const r=await appel("GET","stock_codes?code=eq."+encodeURIComponent(code)+"&select=article_id");
      if(r.ok&&Array.isArray(r.data)&&r.data[0])a=articlesRef.current.find(x=>x.id===r.data[0].article_id);
    }
    const remplissage=remplirRef.current;armerRemplissage(false);
    if(!a){serie.current.inconnus.push(code);setDernier({genre:"err",titre:"Code inconnu",detail:code,code});son(300,0.25,2);return;}
    if(remplissage)await transferer(a);else await enregistrer(a);
  }
  const traiterRef=useRef(traiter);traiterRef.current=traiter;
  // fin de chaque scan traité : compteur d'attente et, 4 s après le dernier d'une série d'au moins 3 scans, résumé de l'envoi groupé
  function finScan(){
    attenteRef.current=Math.max(0,attenteRef.current-1);setAttente(attenteRef.current);
    clearTimeout(minuteBilan.current);
    minuteBilan.current=setTimeout(()=>{
      const sr=serie.current;
      if(attenteRef.current===0&&sr.n>=3)setBilan({n:sr.n,ok:sr.ok,annul:sr.annul,inconnus:sr.inconnus.slice()});
    },4000);
  }
  const finScanRef=useRef(finScan);finScanRef.current=finScan;
  // écoute du clavier : une rafale rapide de caractères terminée par Entrée (ou suivie d'un silence) = un scan ; une frappe lente est ignorée
  useEffect(()=>{
    let tampon="",dernierT=0,minut=null;
    const soumettre=()=>{
      const t=tampon;tampon="";clearTimeout(minut);
      if(t.length>=3){attenteRef.current++;setAttente(attenteRef.current);chaine.current=chaine.current.then(()=>traiterRef.current(t)).catch(()=>{}).then(()=>finScanRef.current());}
    };
    const champTexte=el=>{if(!el)return false;const t=el.tagName;if(t==="TEXTAREA"||t==="SELECT")return true;if(t==="INPUT")return !["checkbox","radio","button","submit"].includes(el.type);return !!el.isContentEditable;};
    const touche=e=>{
      if(champTexte(e.target)||e.ctrlKey||e.metaKey||e.altKey)return;
      // un bouton ou une case resté sélectionné après un toucher ne doit pas réagir aux caractères de la douchette (Entrée, espace)
      const ae=document.activeElement;if(ae&&ae!==document.body&&ae.blur&&(e.key==="Enter"||(e.key&&e.key.length===1)))ae.blur();
      if(e.key==="Enter"){e.preventDefault();soumettre();return;}
      if(e.key&&e.key.length===1){
        const now=Date.now();
        if(now-dernierT>250)tampon="";
        tampon+=e.key;dernierT=now;
        e.preventDefault();
        clearTimeout(minut);minut=setTimeout(soumettre,200);
      }
    };
    const relache=e=>{if(!champTexte(e.target)&&(e.key===" "||e.key==="Enter"))e.preventDefault();};
    window.addEventListener("keydown",touche,true);
    window.addEventListener("keyup",relache,true);
    return()=>{window.removeEventListener("keydown",touche,true);window.removeEventListener("keyup",relache,true);clearTimeout(minut);};
  },[]);
  // écran allumé tant que le poste est ouvert ; le son demande un premier contact avec l'écran pour se réveiller
  useEffect(()=>{
    let verrou=null;
    const demander=async()=>{
      if(modePoste)return; // ordinateur du stock : la veille reste gérée par Windows
      try{if(navigator.wakeLock&&document.visibilityState==="visible")verrou=await navigator.wakeLock.request("screen");}catch(e){/* facultatif */}};
    const visible=()=>{if(document.visibilityState==="visible")demander();};
    const reveil=()=>son(0,0);
    demander();
    document.addEventListener("visibilitychange",visible);
    document.addEventListener("pointerdown",reveil);
    return()=>{document.removeEventListener("visibilitychange",visible);document.removeEventListener("pointerdown",reveil);try{if(verrou)verrou.release();}catch(e){/* facultatif */}};
  },[]);
  useEffect(()=>()=>{clearTimeout(inactif.current);clearTimeout(rechargement.current);clearTimeout(minuteBilan.current);},[]);
  function fermer(){clearTimeout(rechargement.current);onChange();onFermer();}
  function basculerAuto(v){setAuto(v);try{if(v)localStorage.setItem(CLE_POSTE_AUTO,"1");else localStorage.removeItem(CLE_POSTE_AUTO);}catch(e){/* facultatif */}}
  async function imprimerCommandes(telecharger){
    setImprEnCours(true);
    try{const html=await htmlCommandesPoste();if(telecharger)telechargerHtml(html,"etiquettes-commandes-douchette");else lancerImpression(html);}catch(e){/* rien */}
    setImprEnCours(false);
  }
  const sortie=mode==="sortie";
  const couleur=sortie?"#D73A49":"#22863A";
  const heure=t=>{const d=new Date(t);const p=n=>String(n).padStart(2,"0");return p(d.getHours())+":"+p(d.getMinutes())+":"+p(d.getSeconds());};
  const grand="clamp(26px,7vw,44px)";
  return(<div className="stk-session" role="dialog" aria-label="Poste douchette">
    <div className="stk-session-tete">
      <strong style={{fontSize:17}}>🎯 Poste douchette</strong>
      <select className="stk-select" value={op} onChange={e=>{setOp(e.target.value);if(setQui)setQui(e.target.value||null);e.target.blur();}} aria-label="Opérateur" style={{marginLeft:"auto",minWidth:0,maxWidth:"45%"}}><option value="">{modePoste?"Poste (sans nom)":"Opérateur ?"}</option>{liste.map(t=><option key={t} value={t}>{t}</option>)}</select>
      <button type="button" className="stk-x" onClick={fermer} aria-label="Fermer le poste douchette">✕</button>
    </div>
    <div className="stk-session-corps">
      <div style={{borderRadius:16,background:couleur,color:"#fff",padding:"14px 16px",textAlign:"center"}}>
        <div style={{fontSize:grand,fontWeight:800,letterSpacing:".02em"}}>{sortie?"📤 SORTIE":"📥 ENTRÉE"}</div>
        <div style={{fontSize:13,opacity:.92}}>{sortie?"Chaque scan retire 1 pièce. Scannez l'étiquette « ENTRÉE » pour recevoir des pièces.":"Chaque scan ajoute 1 pièce. Scannez l'étiquette « SORTIE » pour revenir (retour automatique après 2 min sans scan)."}</div>
      </div>
      {remplir&&<div role="status" style={{borderRadius:14,background:"#6D28D9",color:"#fff",padding:"12px 16px",textAlign:"center",fontWeight:800,fontSize:"clamp(18px,5vw,26px)"}}>🔁 REMPLIR LA BOÎTE : scannez la référence</div>}
      {attente>1&&<div className="stk-msg ok">⏳ {attente} scans en cours de traitement…</div>}
      {bilan&&<div style={{background:"#EEF4FF",border:"2px solid #1B4F8A",borderRadius:14,padding:"14px 16px"}}>
        <div style={{fontSize:"clamp(20px,5vw,28px)",fontWeight:800,color:"#1B4F8A"}}>📥 Envoi groupé terminé</div>
        <div style={{fontSize:15,marginTop:4}}><b>{bilan.n}</b> scans lus · <b>{bilan.ok}</b> enregistrés{bilan.annul>0?" · "+bilan.annul+" annulé"+(bilan.annul>1?"s":""):""}{bilan.inconnus.length>0?" · "+bilan.inconnus.length+" non reconnu"+(bilan.inconnus.length>1?"s":""):""}</div>
        {bilan.inconnus.map((c,i)=><div key={c+i} style={{display:"flex",alignItems:"center",gap:8,flexWrap:"wrap",marginTop:6}}><b style={{fontFamily:MONO,wordBreak:"break-word"}}>{c}</b><button type="button" className="stk-btn stk-btn--s" onClick={()=>setInconnu(c)}>Associer à un article</button></div>)}
        <div className="stk-sub" style={{marginTop:6,fontSize:13}}>Si le compte est bon, scannez « VIDER LA MÉMOIRE ». Sinon, ne la videz pas.</div>
      </div>}
      {!dernier&&<div style={{background:"#fff",border:"1px dashed #BFC8D4",borderRadius:14,padding:"28px 16px",textAlign:"center",color:"#6B7280",fontSize:16}}>
        Scannez une étiquette avec la douchette.<br/><span style={{fontSize:13}}>Rien à toucher : le scan enregistre tout de suite.</span>
        {!op&&!modePoste&&<div className="stk-alerte" style={{marginTop:12}}>Choisissez l'opérateur en haut de l'écran.</div>}
      </div>}
      {dernier&&dernier.genre==="ok"&&<div className="flash" style={{background:dernier.apres!==null&&dernier.apres<0&&dernier.type==="sortie"?"#FFF8E1":"#E9F6EC",border:"2px solid "+(dernier.apres!==null&&dernier.apres<0&&dernier.type==="sortie"?"#E8720C":"#22863A"),borderRadius:14,padding:"14px 16px"}}>
        <div style={{fontSize:13,fontWeight:700,color:dernier.type==="sortie"?"#B42318":"#1B6B2E"}}>✓ {dernier.type==="sortie"?"Sortie −1":"Entrée +1"} enregistrée</div>
        <div style={{fontFamily:MONO,fontSize:grand,fontWeight:800,wordBreak:"break-word"}}>{dernier.article.deuxStocks?refSansBoite(dernier.article.reference):dernier.article.reference}</div>
        {dernier.article.deuxStocks&&<div style={{fontSize:"clamp(18px,5vw,26px)",fontWeight:800,color:"#1B4F8A"}}>{estBoite(dernier.article.reference)?"BOÎTE":"ÉTAGÈRE"}</div>}
        <div className="stk-sub">{[dernier.article.dimensions,dernier.article.emplacement&&"Empl. "+dernier.article.emplacement].filter(Boolean).join(" · ")}</div>
        {dernier.apres!==null&&<div style={{fontSize:"clamp(20px,5vw,30px)",fontWeight:700,marginTop:6}}>Stock {dernier.avant} → <b>{dernier.apres}</b></div>}
        {dernier.apres!==null&&dernier.apres<0&&dernier.type==="sortie"&&<div style={{color:"#B42318",fontWeight:700,marginTop:4}}>Stock insuffisant dans la base : à vérifier lors d'un inventaire.</div>}
      </div>}
      {dernier&&dernier.genre==="remplir"&&<div className="flash" style={{background:"#F5F3FF",border:"2px solid #6D28D9",borderRadius:14,padding:"14px 16px"}}>
        <div style={{fontSize:13,fontWeight:700,color:"#5B21B6"}}>✓ 1 pièce passée de l'étagère à la boîte</div>
        <div style={{fontFamily:MONO,fontSize:grand,fontWeight:800,wordBreak:"break-word"}}>{dernier.ref}</div>
        {dernier.boite!==null&&dernier.etagere!==null&&<div style={{fontSize:"clamp(20px,5vw,30px)",fontWeight:700,marginTop:6}}>Boîte <b>{dernier.boite}</b> · Étagère <b>{dernier.etagere}</b></div>}
        {dernier.etagere!==null&&dernier.etagere<0&&<div style={{color:"#B42318",fontWeight:700,marginTop:4}}>Plus rien sur l'étagère d'après la base : à vérifier lors d'un inventaire.</div>}
      </div>}
      {dernier&&dernier.genre==="cmd"&&<div style={{background:"#EEF4FF",border:"2px solid #1B4F8A",borderRadius:14,padding:"14px 16px"}}>
        <div style={{fontSize:"clamp(22px,6vw,34px)",fontWeight:800,color:"#1B4F8A"}}>{dernier.titre}</div>
        <div className="stk-sub" style={{fontSize:14}}>{dernier.detail}</div>
      </div>}
      {dernier&&dernier.genre==="err"&&<div style={{background:"#FFF1F2",border:"2px solid #D73A49",borderRadius:14,padding:"14px 16px"}}>
        <div style={{fontSize:"clamp(22px,6vw,34px)",fontWeight:800,color:"#B42318"}}>{dernier.titre}</div>
        <div className="stk-sub" style={{fontSize:15,fontFamily:dernier.code?MONO:undefined,wordBreak:"break-word"}}>{dernier.detail}</div>
        {dernier.code&&<button type="button" className="stk-btn stk-btn--s" style={{marginTop:8}} onClick={()=>setInconnu(dernier.code)}>Associer ce code à un article</button>}
      </div>}
      {histo.length>0&&<div>
        <span className="stk-lib">Scans depuis l'ouverture</span>
        <div className="stk-histo" style={{background:"#fff",border:"1px solid #E2E6EA",borderRadius:12,padding:"2px 12px",marginTop:4}}>{histo.map(h=><div key={h.cle} style={{opacity:h.annule?.5:1,alignItems:"center"}}>
          <span className="d" style={{minWidth:70}}>{heure(h.t)}</span>
          <span className={"q "+(h.delta<0?"neg":"pos")}>{h.paire?"⇄":(h.delta>0?"+":"")+h.delta}</span>
          <span style={{flex:1,minWidth:0,textDecoration:h.annule?"line-through":"none"}}><b style={{fontFamily:MONO}}>{h.ref}</b>{h.paire?" · vers la boîte":""}{h.annule?" · annulé":""}</span>
          {!h.annule&&<button type="button" className="stk-btn stk-btn--s" style={{minHeight:40}} onClick={()=>{chaine.current=chaine.current.then(()=>annulerLigne(h)).catch(()=>{});}} aria-label={"Annuler "+h.ref}>↩</button>}
        </div>)}</div>
      </div>}
    </div>
    <div className="stk-session-pied">
      {!modePoste&&<label style={{display:"flex",alignItems:"center",gap:10,fontSize:14}}><input type="checkbox" checked={auto} onChange={e=>basculerAuto(e.target.checked)} style={{width:22,height:22,minHeight:0,padding:0}}/>Ouvrir ce poste automatiquement quand le Stock s'ouvre sur cette tablette</label>}
      <details style={{fontSize:13,color:"#374151"}}><summary style={{cursor:"pointer",fontWeight:700}}>Mode mémoire : scanner sans que cette fenêtre soit ouverte</summary>
        <ol style={{margin:"6px 0 0",paddingLeft:20,lineHeight:1.5}}>
          <li>Scannez « MODE MÉMOIRE » (une fois) : la douchette garde les scans, LED bleue à chaque scan.</li>
          <li>Scannez normalement toute la journée (ENTRÉE, SORTIE, ANNULER, REMPLIR LA BOÎTE comme d'habitude).</li>
          <li><strong>Après ENTRÉE, rescannez toujours SORTIE</strong> : en mode mémoire, le retour automatique après 2 minutes ne joue pas.</li>
          <li>Le soir, mettez cette fenêtre au premier plan, puis scannez « ENVOYER LES SCANS ».</li>
          <li>Vérifiez le résumé « Envoi groupé terminé », puis scannez « VIDER LA MÉMOIRE » (et « MODE MÉMOIRE » si la LED redevient verte).</li>
        </ol>
      </details>
      <div style={{display:"flex",gap:8,flexWrap:"wrap"}}>
        <button type="button" className="stk-btn stk-btn--s" disabled={imprEnCours} onClick={()=>imprimerCommandes(false)} style={{flex:"1 1 200px"}}>🖨 Imprimer les étiquettes (ENTRÉE, SORTIE, ANNULER, REMPLIR, mode mémoire)</button>
        <button type="button" className="stk-btn stk-btn--s" disabled={imprEnCours} onClick={()=>imprimerCommandes(true)} style={{flex:"1 1 200px"}}>⬇ Télécharger (à imprimer depuis le PC)</button>
      </div>
    </div>
    {inconnu&&<CodeInconnu haut code={inconnu} articles={articles} onFermer={()=>setInconnu(null)} onAssocie={a=>{const c=inconnu;setInconnu(null);setBilan(b=>b?{...b,inconnus:b.inconnus.filter(x=>x!==c),ok:b.ok+1}:b);chaine.current=chaine.current.then(()=>enregistrer(a)).catch(()=>{});}}/>}
  </div>);
}

// ─── Page Stock : tout part du scan ; l'écran d'accueil montre ce qui est à renouveler ───────────
// ─── Liste des articles (administrateur) ─────────────────────────────────────────────────────────
// Une ligne par article. Lecture : toucher la ligne ouvre la fiche de l'article (mouvements, étiquette, suppression…). Modification : chaque ligne devient des cases
// (nom, dimensions, emplacement, mini, maxi) ; la quantité se change par Entrée, Sortie ou Inventaire, jamais ici.
function LigneLecture({a,onOuvrir,cmd}){
  const tot=qteEff(a),r=aRecommander(a),etat=tot<=0?"vide":r?"bas":"";
  return(<button type="button" className={"stk-lr "+etat} onClick={()=>onOuvrir(a.id)}>
    <div className="c-ref"><span className="stk-ref">{a.deuxStocks?refSansBoite(a.reference):a.reference}</span>{a.deuxStocks&&<span className={"stk-badge "+(estBoite(a.reference)?"stk-badge--boite":"stk-badge--etag")}>{estBoite(a.reference)?"Boîte":"Étagère"}</span>}{!stockEnPause()&&a.deuxStocks&&estBoite(a.reference)&&(a.quantite||0)<(a.voulueBoite||0)&&a.qteEtagere>0&&<span className="stk-badge">À remplir</span>}{!stockEnPause()&&alerteStock(familleDe(a.reference))&&r&&tot>0&&!cmd&&<span className="stk-badge">À renouveler</span>}{cmd&&<span className="stk-badge" style={cmd.retard?{background:"#FFF1F2",color:"#B42318",borderColor:"#F4B4BC"}:{background:"#EEF4FF",color:"#1B4F8A",borderColor:"#AFC6E6"}}>📦 En commande : {cmd.reste} · prévu {tot+cmd.reste}{cmd.retard?" · ⏰ "+cmd.jours+" j":""}</span>}{tot<=0&&<span className="stk-badge stk-badge--r">Rupture</span>}</div>
    <div className="c-dim">{a.dimensions||""}</div>
    <div className="c-emp">{a.emplacement||""}</div>
    <div className={"c-qte stk-qte "+etat}>{a.quantite||0}{a.groupe&&<small>{a.deuxStocks?"total":"les 2"} : {tot}</small>}</div>
    <div className="c-mini">{a.stock_mini==null?"":a.stock_mini}</div>
    <div className="c-maxi">{a.stock_maxi==null?"":a.stock_maxi}</div>
    <div className="c-meta">{[a.emplacement&&"Empl. "+a.emplacement,libSeuils(a).replace(" (les 2 réunis)","")].filter(Boolean).join(" · ")}</div>
  </button>);
}
function LigneEdition({a,b,chg,erreur,onChamp,onOuvrir}){
  return(<div className={"stk-lr stk-le"+(erreur?" err":chg?" chg":"")}>
    <div className="c-ref"><span className="stk-lab">Nom</span><input className={"stk-li"+(b.reference.trim()!==a.reference?" chg":"")} value={b.reference} onChange={e=>onChamp(a.id,"reference",e.target.value)} aria-label={"Nom de "+a.reference} autoComplete="off"/></div>
    <div className="c-dim"><span className="stk-lab">Dimensions ou description</span><input className={"stk-li"+((b.dimensions.trim()||null)!==(a.dimensions||null)?" chg":"")} value={b.dimensions} onChange={e=>onChamp(a.id,"dimensions",e.target.value)} aria-label={"Dimensions de "+a.reference} autoComplete="off"/></div>
    <div className="c-emp"><span className="stk-lab">Emplacement</span><input className={"stk-li"+((b.emplacement.trim()||null)!==(a.emplacement||null)?" chg":"")} value={b.emplacement} onChange={e=>onChamp(a.id,"emplacement",e.target.value)} aria-label={"Emplacement de "+a.reference} autoComplete="off"/></div>
    <div className="c-qte"><span className="stk-pre">Stock : </span>{a.quantite||0}{a.groupe&&<small>les 2 : {qteEff(a)}</small>}<button type="button" className="stk-lien" title="Ouvrir la fiche de l'article (mouvements, étiquette, suppression…)" onClick={()=>onOuvrir(a.id)}>fiche</button></div>
    <div className="c-mini"><span className="stk-lab">Mini</span><input className={"stk-li"+(b.stock_mini!==(a.stock_mini==null?"":String(a.stock_mini))?" chg":"")} inputMode="numeric" value={b.stock_mini} onChange={e=>onChamp(a.id,"stock_mini",e.target.value.replace(/\D/g,""))} aria-label={"Stock mini de "+a.reference} autoComplete="off"/></div>
    <div className="c-maxi"><span className="stk-lab">Maxi</span><input className={"stk-li"+(b.stock_maxi!==(a.stock_maxi==null?"":String(a.stock_maxi))?" chg":"")} inputMode="numeric" value={b.stock_maxi} onChange={e=>onChamp(a.id,"stock_maxi",e.target.value.replace(/\D/g,""))} aria-label={"Stock maxi de "+a.reference} autoComplete="off"/></div>
    {erreur&&<div className="stk-erreur-ligne" role="alert">{erreur}</div>}
  </div>);
}
function ListeArticles({lignes,parFamille,edition,brouillonDe,modifie,erreurs,onChamp,onOuvrir,commandeDe}){
  const groupes=parFamille?grouperParFamille(lignes):[[null,lignes]];
  return(<div className="stk-lt">
    <div className="stk-lh" aria-hidden="true"><span>Référence</span><span>Dimensions ou description</span><span>Emplacement</span><span>Stock</span><span>Mini</span><span>Maxi</span></div>
    {groupes.map(([f,l])=><React.Fragment key={f||"liste"}>
      {f&&<div className="stk-lg">{LIB_FAMILLE[f]} ({nbRefs(l)})</div>}
      {l.map(a=>edition
        ?<LigneEdition key={a.id} a={a} b={brouillonDe(a)} chg={modifie(a)} erreur={erreurs[a.id]} onChamp={onChamp} onOuvrir={onOuvrir}/>
        :<LigneLecture key={a.id} a={a} onOuvrir={onOuvrir} cmd={commandeDe?commandeDe(a):null}/>)}
    </React.Fragment>)}
  </div>);
}

// ─── Fournisseurs et prix des articles du stock (administrateur) ─────────────────────────────────────
// Les fournisseurs 1 à 3 et le prix unitaire de chaque référence viennent de l'import Excel ; ici on les voit tous ensemble, on repère ce qui manque (sans prix, sans fournisseur)
// et on corrige à la main. Un nom de fournisseur déjà utilisé ailleurs est repris tel quel (pas de « Sefi » / « SEFI » en double). Une écriture par article modifié, comme la liste.
const prixTexte=n=>n==null||n===""?"":String(Number(n)).replace(".",",");
const prixLu=t=>{const x=String(t==null?"":t).trim().replace(/\s/g,"").replace("€","").replace(",",".");if(x==="")return {ok:true,v:null};const n=Number(x);return isFinite(n)&&n>=0?{ok:true,v:Math.round(n*100)/100}:{ok:false,v:null};};
function FournisseursPrix({articles,familleInit,recharger,afficherToast,onFermer}){
  const [fam,setFam]=useState(familleInit||"toutes");
  const [filtre,setFiltre]=useState("tous"); // tous | sansPrix | sansFourn | un
  const [rech,setRech]=useState("");
  const [saisies,setSaisies]=useState({});
  const [erreurs,setErreurs]=useState({});
  const [enr,setEnr]=useState(false);
  // noms de fournisseurs déjà utilisés (une seule orthographe par nom : la plus fréquente)
  const orthos={};
  articles.forEach(a=>[a.fournisseur1,a.fournisseur2,a.fournisseur3].forEach(x=>{const t=String(x||"").trim();if(t){const k=cle(t);(orthos[k]=orthos[k]||{})[t]=(orthos[k][t]||0)+1;}}));
  const canon={};Object.keys(orthos).forEach(k=>{canon[k]=Object.entries(orthos[k]).sort((p,q)=>q[1]-p[1])[0][0];});
  const connus=Object.values(canon).sort((p,q)=>p.localeCompare(q,"fr"));
  const brouillon=a=>{const d=saisies[a.id]||{};return {f1:d.f1!==undefined?d.f1:(a.fournisseur1||""),f2:d.f2!==undefined?d.f2:(a.fournisseur2||""),f3:d.f3!==undefined?d.f3:(a.fournisseur3||""),prix:d.prix!==undefined?d.prix:prixTexte(a.prix_unitaire)};};
  const modifie=a=>{
    if(!saisies[a.id])return false;
    const b=brouillon(a),p=prixLu(b.prix);
    return (b.f1.trim()||null)!==(a.fournisseur1||null)||(b.f2.trim()||null)!==(a.fournisseur2||null)||(b.f3.trim()||null)!==(a.fournisseur3||null)||(p.ok?p.v:"?")!==(a.prix_unitaire==null?null:Number(a.prix_unitaire));
  };
  const changer=(id,champ,v)=>{setSaisies(p=>({...p,[id]:{...(p[id]||{}),[champ]:v}}));setErreurs(p=>{if(!p[id])return p;const n={...p};delete n[id];return n;});};
  const canoniser=(id,champ,v)=>{const t=String(v||"").trim();const c=t?canon[cle(t)]:null;if(c&&c!==v)changer(id,champ,c);else if(t!==v)changer(id,champ,t);};
  // la boîte d'une garniture a les mêmes fournisseurs et prix que l'étagère : une seule ligne ici
  const dansFamille=articles.filter(a=>!estBoite(a.reference)&&(fam==="toutes"||familleDe(a.reference)===fam));
  const sansPrix=a=>!(Number(a.prix_unitaire)>0),sansFourn=a=>!String(a.fournisseur1||"").trim(),un=a=>!!String(a.fournisseur1||"").trim()&&!String(a.fournisseur2||"").trim();
  const q=cle(rech);
  const liste=dansFamille.filter(a=>(filtre==="tous"||(filtre==="sansPrix"&&sansPrix(a))||(filtre==="sansFourn"&&sansFourn(a))||(filtre==="un"&&un(a)))
    &&(!q||cle(a.reference).includes(q)||cle(a.dimensions).includes(q)||cle(a.fournisseur1).includes(q)||cle(a.fournisseur2).includes(q)||cle(a.fournisseur3).includes(q)));
  const nbModifs=articles.filter(modifie).length;
  const valeurPrix=dansFamille.filter(a=>!sansPrix(a)).length;
  async function enregistrer(){
    if(enr)return;
    const mods=articles.filter(modifie);
    if(!mods.length)return;
    const err={};
    mods.forEach(a=>{
      const b=brouillon(a),p=prixLu(b.prix),fs=[b.f1,b.f2,b.f3].map(x=>x.trim()).filter(Boolean),m=[];
      if(!p.ok)m.push("Le prix doit être un nombre (exemple : 12,50).");
      if(new Set(fs.map(cle)).size<fs.length)m.push("Le même fournisseur est indiqué deux fois.");
      if(m.length)err[a.id]=m.join(" ");
    });
    setErreurs(err);
    if(Object.keys(err).length){afficherToast("Corrigez les lignes en rouge avant d'enregistrer");return;}
    setEnr(true);
    const echecs={};let n=0;
    for(const a of mods){
      const b=brouillon(a);
      const corps={fournisseur1:b.f1.trim()||null,fournisseur2:b.f2.trim()||null,fournisseur3:b.f3.trim()||null,prix_unitaire:prixLu(b.prix).v};
      const r=await appel("PATCH","stock_articles?id=eq."+a.id,corps,"return=representation");
      if(r.ok&&Array.isArray(r.data)&&r.data.length===1)n++;else echecs[a.id]="Non enregistré (connexion ?). Réessayez.";
    }
    await recharger();
    setSaisies(p=>{const o={};Object.keys(echecs).forEach(id=>{if(p[id])o[id]=p[id];});return o;});
    setErreurs(echecs);setEnr(false);
    const e=Object.keys(echecs).length;
    afficherToast(n?"✓ "+n+" article"+(n>1?"s":"")+" enregistré"+(n>1?"s":"")+(e?" — "+e+" non enregistré"+(e>1?"s":""):""):"Aucun article n'a pu être enregistré");
  }
  const fams=grouperParFamille(articles);
  const groupes=fam==="toutes"?grouperParFamille(liste):[[null,liste]];
  const chip=(id,lib,n)=><button type="button" key={id} className={"stk-chip"+(filtre===id?" on":"")} aria-pressed={filtre===id} onClick={()=>setFiltre(id)}>{lib}{n!=null?" ("+n+")":""}</button>;
  return(<Feuille titre="Fournisseurs et prix" xl haut onFermer={()=>{if(nbModifs>0&&!window.confirm("Des modifications ne sont pas enregistrées. Fermer quand même ?"))return;onFermer();}}>
    <p className="stk-aide" style={{marginTop:0}}>Fournisseurs 1 à 3 et prix unitaire de chaque référence du stock. Corrigez ici ce qui est faux ou manquant : le nom d'un fournisseur déjà connu est repris tel quel.</p>
    <div className="stk-champs" style={{gridTemplateColumns:"repeat(auto-fit,minmax(200px,1fr))"}}>
      <label><span>Famille</span><select className="stk-select" style={{width:"100%"}} value={fam} onChange={e=>setFam(e.target.value)} aria-label="Famille"><option value="toutes">Toutes ({articles.length})</option>{fams.map(([f,l])=><option key={f} value={f}>{LIB_FAMILLE[f]} ({l.length})</option>)}</select></label>
      <label><span>Chercher</span><input className="stk-champ" value={rech} onChange={e=>setRech(e.target.value)} placeholder="🔍 Référence, fournisseur…" autoComplete="off"/></label>
    </div>
    <div className="stk-chips" style={{marginBottom:6}}>
      {chip("tous","Tout",dansFamille.length)}{chip("sansPrix","Sans prix",dansFamille.filter(sansPrix).length)}{chip("sansFourn","Sans fournisseur",dansFamille.filter(sansFourn).length)}{chip("un","Un seul fournisseur",dansFamille.filter(un).length)}
    </div>
    <p className="stk-resume" style={{marginTop:8}}><span><b>{dansFamille.length}</b> références</span><span><b>{valeurPrix}</b> avec un prix</span><span className={dansFamille.length-valeurPrix?"stk-fp-manque":""}><b>{dansFamille.length-valeurPrix}</b> sans prix</span>{liste.length!==dansFamille.length&&<span><b>{liste.length}</b> affichée{liste.length>1?"s":""}</span>}</p>
    <datalist id="stk-fp-noms">{connus.map(x=><option key={x} value={x}/>)}</datalist>
    {liste.length===0?<div className="stk-vide">Aucune référence ne correspond.</div>
      :<div className="stk-lt">
        <div className="stk-fp-tete" aria-hidden="true"><span>Référence</span><span>Fournisseur 1</span><span>Fournisseur 2</span><span>Fournisseur 3</span><span>Prix unitaire (€)</span></div>
        {groupes.map(([g,l])=><React.Fragment key={g||"liste"}>
          {g&&<div className="stk-lg">{LIB_FAMILLE[g]} ({l.length})</div>}
          {l.map(a=>{
            const b=brouillon(a),chg=modifie(a),er=erreurs[a.id];
            const champ=(n,lib,v)=><label className="stk-fp-c"><span className="stk-fp-lab">{lib}</span><input className={"stk-li"+((b["f"+n].trim()||null)!==(a["fournisseur"+n]||null)?" chg":"")} list="stk-fp-noms" value={v} onChange={e=>changer(a.id,"f"+n,e.target.value)} onBlur={e=>canoniser(a.id,"f"+n,e.target.value)} aria-label={lib+" de "+a.reference} autoComplete="off"/></label>;
            const p=prixLu(b.prix);
            return(<div key={a.id} className={"stk-fp-l"+(er?" err":chg?" chg":"")}>
              <div className="stk-fp-ref"><span className="stk-ref">{a.reference}</span>{a.dimensions&&<span className="stk-fp-dim">{a.dimensions}</span>}</div>
              {champ(1,"Fournisseur 1",b.f1)}{champ(2,"Fournisseur 2",b.f2)}{champ(3,"Fournisseur 3",b.f3)}
              <label className="stk-fp-c"><span className="stk-fp-lab">Prix unitaire (€)</span><input className={"stk-li"+(!p.ok?" err":(p.v!==(a.prix_unitaire==null?null:Number(a.prix_unitaire))?" chg":""))} inputMode="decimal" value={b.prix} onChange={e=>changer(a.id,"prix",e.target.value.replace(/[^0-9.,\s€]/g,""))} aria-label={"Prix unitaire de "+a.reference} placeholder={sansPrix(a)?"à renseigner":""} autoComplete="off"/></label>
              {er&&<div className="stk-erreur-ligne" role="alert">{er}</div>}
            </div>);
          })}
        </React.Fragment>)}
      </div>}
    <div className="stk-barre-edit" role="region" aria-label="Enregistrement des fournisseurs et prix">
      <span style={{fontSize:13.5,color:"#374151"}}>✏️ <b>{nbModifs}</b> article{nbModifs>1?"s":""} modifié{nbModifs>1?"s":""}</span>
      <span style={{display:"flex",gap:8}}>
        <button type="button" className="stk-btn stk-btn--s" disabled={enr||nbModifs===0} onClick={()=>{setSaisies({});setErreurs({});}}>Annuler les modifications</button>
        <button type="button" className="stk-btn stk-btn--s stk-btn--p" disabled={enr||nbModifs===0} onClick={enregistrer}>{enr?"Enregistrement…":"💾 Enregistrer"+(nbModifs>0?" ("+nbModifs+")":"")}</button>
      </span>
    </div>
  </Feuille>);
}

// Mettre le stock en pause ou le remettre en service (administrateur, demande du 28/12/2026) : un seul réglage pour tous les appareils.
const CHOIX_ETAT=[
  ["garnitures","▶ En service, alertes garnitures seulement","Conseillé pour démarrer : seules les garnitures mécaniques arrivent dans « À renouveler », le tableau de bord et le mail du matin."],
  ["actif","▶ En service, alertes de tout le stock","Roulements et autres familles compris : leurs quantités doivent être à jour."],
  ["pause","⏸ En pause","Aucune quantité ne change (ni scan, ni saisie, ni import) et aucune alerte de stock n'est envoyée."],
];
function ChoixEtatStock({etat,onFermer,onFait}){
  const [enCours,setEnCours]=useState(false);
  const [erreur,setErreur]=useState(null);
  async function choisir(v){
    if(v===etat){onFermer();return;}
    setEnCours(true);setErreur(null);
    if(await ecrireEtatStock(v))onFait(v);
    else{setEnCours(false);setErreur("Le réglage n'a pas pu être enregistré (connexion ?). Rien n'a changé.");}
  }
  return(<Feuille titre="Gestion de stock : pause ou service" onFermer={onFermer}>
    <p className="stk-aide">Le choix vaut pour tous les appareils. La liste et les étiquettes restent consultables dans tous les cas.</p>
    {etat==="pause"&&<div className="stk-alerte">Les quantités datent d'avant la pause : après la remise en service, importez votre feuille (bouton « Importer Excel ») ou faites un inventaire avant de compter dessus.</div>}
    {CHOIX_ETAT.map(([v,titre,aide])=><button type="button" key={v} className={"stk-btn"+(v===etat?" stk-btn--p":"")} disabled={enCours} aria-pressed={v===etat} onClick={()=>choisir(v)} style={{textAlign:"left",height:"auto",padding:"10px 14px"}}>
      <span style={{display:"block",fontWeight:800}}>{titre}{v===etat?" (actuel)":""}</span>
      <span style={{display:"block",fontWeight:400,fontSize:13,marginTop:3}}>{aide}</span>
    </button>)}
    {erreur&&<div className="stk-alerte">{erreur}</div>}
  </Feuille>);
}

export default function PageStock({techs,sessionTech,admin,modePoste}){
  const etatGestion=useEtatStock();
  const fige=etatGestion==="pause"; // stock en pause : consultation seulement
  const [choixEtat,setChoixEtat]=useState(false);
  const {articles,disponible,recharger}=useStock();
  const liste=(techs||[]).filter(t=>t!=="Autre");
  const [qui,setQuiEtat]=useState(()=>{
    let v=null;try{v=localStorage.getItem("pmv_stock_qui");}catch(e){}
    return v&&liste.includes(v)?v:(liste.includes(sessionTech)?sessionTech:null);
  });
  const setQui=v=>{setQuiEtat(v);try{if(v)localStorage.setItem("pmv_stock_qui",v);else localStorage.removeItem("pmv_stock_qui");}catch(e){}};
  const [recherche,setRecherche]=useState("");
  const [edition,setEdition]=useState(false);   // liste en cours de modification
  const [saisies,setSaisies]=useState({});          // modifications non enregistrées : {id article: {reference, dimensions, emplacement, stock_mini, stock_maxi}}
  const [erreursListe,setErreursListe]=useState({});
  const [enrListe,setEnrListe]=useState(false);
  const renoRef=useRef(null);
  const [serie,setSerie]=useState("toutes");
  const [familleChoisie,setFamilleEtat]=useState(()=>{try{const v=localStorage.getItem("pmv_stock_famille");return FAMILLES.includes(v)?v:"toutes";}catch(e){return "toutes";}});
  const setFamille=f=>{setFamilleEtat(f);setSerie("toutes");try{localStorage.setItem("pmv_stock_famille",f);}catch(e){/* mémorisation facultative */}};
  const [ficheId,setFicheId]=useState(null);
  const [session,setSession]=useState(null); // null | "sortie" | "entree"
  const [poste,setPoste]=useState(false);
  const [reglages,setReglages]=useState(false);
  const posteAutoFait=useRef(false);
  const ctxPersonne=useContext(PersonneCtx);
  const iniMoi=ctxPersonne&&ctxPersonne.moi&&ctxPersonne.moi.initiales?String(ctxPersonne.moi.initiales):"";
  const [inv,setInv]=useState(false);
  const [tel,setTel]=useState(false);
  const [remiseMax,setRemiseMax]=useState(false);
  const [brouillon,setBrouillon]=useState(()=>lireBrouillonInv());
  const [assoc,setAssoc]=useState(null); // article dont on associe un code fabricant
  const [importOuvert,setImportOuvert]=useState(false);
  const [fournPrix,setFournPrix]=useState(false); // feuille « Fournisseurs et prix »
  const [etiquettes,setEtiquettes]=useState(null);
  const [formArticle,setFormArticle]=useState(null); // null | {article} (modifier) | {nouveau:true}
  const [recents,setRecents]=useState([]);
  const [demandes,setDemandes]=useState(()=>new Set());
  const [cmdEnCours,setCmdEnCours]=useState(false);
  const [commandes,setCommandes]=useState({});const [mouvEntrees,setMouvEntrees]=useState([]);
  const [cmdForm,setCmdForm]=useState(null); // {id, qte} : formulaire « Commandé » ouvert sur une ligne de « À renouveler »
  const [toast,setToast]=useState(null);
  const toastRef=useRef(null);
  const afficherToast=useCallback(t=>{setToast(t);clearTimeout(toastRef.current);toastRef.current=setTimeout(()=>setToast(null),4200);},[]);
  useEffect(()=>()=>clearTimeout(toastRef.current),[]);
  const chargerRecents=useCallback(async()=>{
    const r=await appel("GET","stock_mouvements?select=*&order=created_at.desc&limit=40");
    if(r.ok&&Array.isArray(r.data))setRecents(r.data.filter(m=>!(m.type==="inventaire"&&m.delta===0)).slice(0,12));
  },[]);
  const chargerDemandes=useCallback(async()=>{
    const r=await appel("GET","demandes_materiel?statut=eq.a_commander&select=designation&limit=1000");
    if(r.ok&&Array.isArray(r.data))setDemandes(new Set(r.data.map(d=>cle(d.designation))));
  },[]);
  const chargerCommandes=useCallback(async()=>{
    const l=await lireCommandes();if(!l.ok)return;
    setCommandes(l.carte);
    const m=await lireEntreesDepuis(l.carte);if(m)setMouvEntrees(m);
  },[]);
  useEffect(()=>{if(disponible){chargerRecents();chargerDemandes();chargerCommandes();}},[disponible,chargerRecents,chargerDemandes,chargerCommandes]);
  // le poste douchette s'ouvre tout seul si la tablette l'a demandé (une seule fois à l'ouverture du Stock, quand le stock est en service)
  useEffect(()=>{
    if(posteAutoFait.current||fige||disponible!==true||!articles.length)return;
    posteAutoFait.current=true;
    let auto=false;try{auto=localStorage.getItem(CLE_POSTE_AUTO)==="1";}catch(e){/* facultatif */}
    if(auto||modePoste)setPoste(true);
  },[disponible,articles.length,fige]);
  const apresMouvement=useCallback(async()=>{await recharger();chargerRecents();chargerCommandes();},[recharger,chargerRecents,chargerCommandes]); // chaque entrée (douchette comprise) fait avancer les commandes en cours

  const article=ficheId?articles.find(a=>a.id===ficheId):null;
  const parId=id=>articles.find(a=>a.id===id);
  const fams=grouperParFamille(articles);
  const famille=familleChoisie==="toutes"||fams.some(([f])=>f===familleChoisie)?familleChoisie:"toutes"; // une catégorie devenue vide (tous ses articles supprimés) retombe sur « Tout »
  const base=articles.filter(a=>famille==="toutes"||familleDe(a.reference)===famille); // ce qui est affiché selon la famille choisie
  const series=[...new Set(base.map(a=>serieDe(a.reference)))].sort();
  const q=cle(recherche);
  const catalogue=base.filter(a=>serie==="toutes"||serieDe(a.reference)===serie);
  const listeAffichee=q?catalogue.filter(a=>cle(a.reference).includes(q)||cle(a.dimensions).includes(q)||cle(a.emplacement).includes(q)):catalogue; // la recherche filtre la liste elle-même
  const reco=base.filter(a=>aRecommander(a)&&estPrincipal(a)&&alerteStock(familleDe(a.reference))).sort((a,b)=>{
    const va=qteEff(a)<=0?0:1,vb=qteEff(b)<=0?0:1;
    return va-vb||(qteEff(a)/(miniEff(a)||1))-(qteEff(b)/(miniEff(b)||1))||triRef(a,b);
  });
  // commande en cours d'un article (ou des deux références réunies) : null si aucune ou si les entrées l'ont soldée
  const commandeDe=a=>{
    const o=Object.values(commandes).find(x=>(x.ids||[]).includes(a.id));
    if(!o)return null;
    const recu=recuCommande(o,mouvEntrees),reste=Math.max(0,(o.qte||0)-recu);
    if(reste<=0)return null;
    const jours=Math.floor((Date.now()-new Date(o.le).getTime())/86400000);
    return {...o,recu,reste,jours,retard:jours>=JOURS_RETARD_COMMANDE};
  };
  const idsCommande=a=>a.groupe?articles.filter(x=>x.groupe===a.groupe).map(x=>x.id):[a.id];
  async function marquerCommande(a,qte){
    if(!admin||cmdEnCours)return;
    if(!qui){afficherToast("Choisissez d'abord l'opérateur (en haut de la page)");return;}
    const n=parseInt(qte,10);
    if(!(n>0)){afficherToast("Indiquez la quantité commandée");return;}
    setCmdEnCours(true);
    const ids=idsCommande(a);
    const r=await majCommandes(c=>{Object.keys(c).forEach(k=>{if((c[k].ids||[]).some(i=>ids.includes(i)))delete c[k];});c[a.id]={ids,ref:libelleGroupe(a," + "),qte:n,le:new Date().toISOString(),par:qui};return c;});
    setCmdEnCours(false);setCmdForm(null);
    if(!r.ok){afficherToast("La commande n'a pas pu être enregistrée (connexion ?)");return;}
    setCommandes(r.carte);
    afficherToast("✓ « "+libelleGroupe(a," + ")+" » : "+n+" en commande");
  }
  // « Reçue » (livraison pas scannée) ou « Annuler » (erreur) : la commande disparaît
  async function retirerCommande(a,recue){
    if(!admin||cmdEnCours)return;
    setCmdEnCours(true);
    const ids=idsCommande(a);
    const r=await majCommandes(c=>{Object.keys(c).forEach(k=>{if((c[k].ids||[]).some(i=>ids.includes(i)))delete c[k];});return c;});
    setCmdEnCours(false);
    if(!r.ok){afficherToast("La commande n'a pas pu être modifiée (connexion ?)");return;}
    setCommandes(r.carte);
    afficherToast(recue?"✓ Commande marquée reçue":"Commande annulée");
  }
  const recoAFaire=reco.filter(a=>!commandeDe(a)); // alertes pas encore commandées (une commande passée sort de cette liste et va dans « En commande »)
  const enCommande=base.filter(estPrincipal).map(a=>[a,commandeDe(a)]).filter(([,c])=>c).sort((x,y)=>(y[1].retard-x[1].retard)||String(x[1].le).localeCompare(String(y[1].le)));
  const aDemander=recoAFaire.filter(a=>!demandes.has(cle(designationDemande(a))));
  const nbRupture=base.filter(a=>estPrincipal(a)&&qteEff(a)<=0).length;

  async function envoyerDemandes(arts){
    if(!arts.length||cmdEnCours)return;
    if(!qui){afficherToast("Choisissez d'abord l'opérateur (en haut de la page)");return;}
    setCmdEnCours(true);
    const id="stock-"+Date.now().toString(36)+Math.random().toString(36).slice(2,6);
    const base=Date.now();
    const rows=arts.map((a,i)=>({demande_id:id,type:"renouveler",categorie:categorieDemande(familleDe(a.reference)),designation:designationDemande(a),quantite:Math.max(1,qteARecommander(a)),demandeur:qui,chantier:null,commentaire:"Stock bas ("+qteEff(a)+" / "+(libSeuils(a)||"seuil ?")+")",statut:"a_commander",created_at:new Date(base+i).toISOString()}));
    const r=await appel("POST","demandes_materiel",rows,"return=minimal");
    setCmdEnCours(false);
    if(!r.ok){afficherToast("La demande n'a pas abouti (connexion, ou « Matériel à commander » pas encore activé)");return;}
    setDemandes(prev=>{const n=new Set(prev);arts.forEach(a=>n.add(cle(designationDemande(a))));return n;});
    afficherToast("✓ "+arts.length+" référence"+(arts.length>1?"s":"")+" ajoutée"+(arts.length>1?"s":"")+" au Matériel (à renouveler)");
  }
  async function supprimerArticle(a){
    const r=await appel("DELETE","stock_articles?id=eq."+a.id,undefined,"return=representation");
    if(!r.ok||!Array.isArray(r.data)||r.data.length!==1)return false;
    if(MAP_FAMILLES[a.reference]!==undefined)await majFamilles({[a.reference]:null});
    setFicheId(null);
    await apresMouvement();
    afficherToast("✓ « "+a.reference+" » supprimé");
    return true;
  }
  async function articleEnregistre(a,{nouveau,avert}){
    setFormArticle(null);
    await apresMouvement();
    if(nouveau)setFicheId(a.id);
    afficherToast((nouveau?"✓ « "+a.reference+" » créé":"✓ « "+a.reference+" » enregistré")+(avert.length?" — mais "+avert.join(" ; "):""));
  }
  async function traiterAssociation(brut){
    const code=String(brut||"").trim();
    const cible=assoc;
    setAssoc(null);
    if(!code||!cible)return;
    const r=await appel("POST","stock_codes?on_conflict=code",{code,article_id:cible.id},"resolution=merge-duplicates,return=representation");
    afficherToast(r.ok?"✓ Code "+code+" associé à "+cible.reference:"L'association n'a pas abouti");
    setFicheId(cible.id);
  }
  async function exporter(){
    try{
      const XLSX=await import("xlsx");
      const lignes=base.map(a=>({"Famille":LIB_FAMILLE[familleDe(a.reference)],"Référence":a.reference,"Dimensions":a.dimensions||"","Emplacement":a.emplacement||"","Stock minimum":miniEff(a),"Stock maximum":maxiEff(a),"Stock":a.quantite||0,"Stock des 2 réunis":a.groupe?qteEff(a):"","Prix unitaire":a.prix_unitaire,"Valeur du stock":(a.quantite||0)*(a.prix_unitaire||0),"À recommander":aRecommander(a)?(estPrincipal(a)?"Oui":"Oui (voir "+a.membres[0]+")"):"Non","Quantité à recommander":aRecommander(a)&&estPrincipal(a)?qteARecommander(a):0,"Fournisseur 1":a.fournisseur1||"","Fournisseur 2":a.fournisseur2||"","Fournisseur 3":a.fournisseur3||""}));
      const ws=XLSX.utils.json_to_sheet(lignes);
      ws["!cols"]=[{wch:18},{wch:16},{wch:14},{wch:12},{wch:8},{wch:8},{wch:8},{wch:12},{wch:10},{wch:12},{wch:12},{wch:10},{wch:14},{wch:14},{wch:14}];
      const wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,ws,"Stock");
      const buf=XLSX.write(wb,{type:"array",bookType:"xlsx"});
      const d=new Date();const p=n=>String(n).padStart(2,"0");
      telechargerFichier(new Blob([buf],{type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"}),"stock"+(famille==="toutes"?"":"_"+famille.toLowerCase())+"_"+d.getFullYear()+p(d.getMonth()+1)+p(d.getDate())+".xlsx");
    }catch(e){afficherToast("Export impossible");}
  }
  // ── modification de la liste ──
  const intOuNul=t=>{const x=String(t==null?"":t).trim();return x===""?null:parseInt(x,10);};
  const brouillonDe=a=>{
    const d=saisies[a.id]||{};
    return {reference:d.reference!==undefined?d.reference:a.reference,dimensions:d.dimensions!==undefined?d.dimensions:(a.dimensions||""),emplacement:d.emplacement!==undefined?d.emplacement:(a.emplacement||""),
      stock_mini:d.stock_mini!==undefined?d.stock_mini:(a.stock_mini==null?"":String(a.stock_mini)),stock_maxi:d.stock_maxi!==undefined?d.stock_maxi:(a.stock_maxi==null?"":String(a.stock_maxi))};
  };
  const modifie=a=>{
    if(!saisies[a.id])return false;
    const b=brouillonDe(a);
    return b.reference.trim()!==a.reference||(b.dimensions.trim()||null)!==(a.dimensions||null)||(b.emplacement.trim()||null)!==(a.emplacement||null)||intOuNul(b.stock_mini)!==(a.stock_mini==null?null:a.stock_mini)||intOuNul(b.stock_maxi)!==(a.stock_maxi==null?null:a.stock_maxi);
  };
  const nbModifs=edition?articles.filter(modifie).length:0;
  const changerChamp=(id,champ,valeur)=>{
    setSaisies(p=>({...p,[id]:{...(p[id]||{}),[champ]:valeur}}));
    setErreursListe(p=>{if(!p[id])return p;const n={...p};delete n[id];return n;});
  };
  function quitterEdition(){setEdition(false);setSaisies({});setErreursListe({});}
  async function enregistrerListe(){
    if(enrListe)return;
    const aEnregistrer=articles.filter(modifie);
    if(!aEnregistrer.length){quitterEdition();return;}
    // contrôle avant d'écrire quoi que ce soit : nom présent et unique, mini ≤ maxi
    const compte={};
    articles.forEach(a=>{const k=cle(saisies[a.id]&&saisies[a.id].reference!==undefined?saisies[a.id].reference.trim():a.reference);compte[k]=(compte[k]||0)+1;});
    const err={};
    aEnregistrer.forEach(a=>{
      const b=brouillonDe(a),nom=b.reference.trim(),mi=intOuNul(b.stock_mini),ma=intOuNul(b.stock_maxi);
      const m=[];
      if(!nom)m.push("Le nom ne peut pas être vide.");else if(compte[cle(nom)]>1)m.push("Un autre article porte déjà ce nom.");
      if(mi!=null&&ma!=null&&mi>ma)m.push("Le stock mini ne peut pas dépasser le stock maxi.");
      if(m.length)err[a.id]=m.join(" ");
    });
    setErreursListe(err);
    if(Object.keys(err).length){afficherToast("Corrigez les lignes en rouge avant d'enregistrer");return;}
    setEnrListe(true);
    const res=await majArticles(aEnregistrer.map(a=>{const b=brouillonDe(a);return {article:a,corps:{reference:b.reference.trim(),dimensions:b.dimensions.trim()||null,emplacement:b.emplacement.trim()||null,stock_mini:intOuNul(b.stock_mini),stock_maxi:intOuNul(b.stock_maxi)}};}));
    await recharger();
    const restes={},nouvErr={};
    res.echecs.forEach(e=>{restes[e.article.id]=saisies[e.article.id];nouvErr[e.article.id]="Non enregistré : "+e.motif+".";});
    setSaisies(restes);setErreursListe(nouvErr);setEnrListe(false);
    if(!res.echecs.length)setEdition(false);
    const n=res.faits.length,e=res.echecs.length;
    afficherToast(n?"✓ "+n+" article"+(n>1?"s":"")+" modifié"+(n>1?"s":"")+(e?" — "+e+" non enregistré"+(e>1?"s":""):"")+(res.familleOk?"":" — la catégorie d'un article renommé n'a pas pu être mise à jour"):"Aucun article n'a pu être enregistré");
  }

  const ligneReno=a=>{
    const st=qteEff(a),dem=demandes.has(cle(designationDemande(a))),form=cmdForm&&cmdForm.id===a.id;
    return(<div key={a.id} className={"stk-reno"+(st<=0?" vide":"")}>
      <div style={{minWidth:0,cursor:"pointer"}} onClick={()=>setFicheId(a.id)}>
        <div><span className="stk-ref">{libelleGroupe(a," + ")}</span>{st<=0&&<span className="stk-badge stk-badge--r">Rupture</span>}</div>
        <div className="stk-sub">{[a.dimensions,a.emplacement&&"Empl. "+a.emplacement].filter(Boolean).join(" · ")}</div>
        <div className="stk-sub">Stock{a.groupe?" des 2":""} <b>{st}</b> · {libSeuils(a)||"seuil ?"} · à commander <b>{qteARecommander(a)}</b></div>
      </div>
      <div className="act" style={{display:"flex",flexDirection:"column",gap:6,alignItems:"stretch"}}>
        {form
          ?<span style={{display:"flex",gap:6,alignItems:"center",flexWrap:"wrap"}}>
            <input className="stk-champ" style={{width:76}} type="number" inputMode="numeric" min="1" autoFocus value={cmdForm.qte} aria-label={"Quantité commandée de "+libelleGroupe(a," + ")} onChange={e=>setCmdForm({id:a.id,qte:e.target.value.replace(/\D/g,"")})} onKeyDown={e=>{if(e.key==="Enter")marquerCommande(a,cmdForm.qte);}}/>
            <button type="button" className="stk-btn stk-btn--s stk-btn--p" disabled={cmdEnCours} onClick={()=>marquerCommande(a,cmdForm.qte)}>OK</button>
            <button type="button" className="stk-btn stk-btn--s" onClick={()=>setCmdForm(null)}>✕</button></span>
          :<>{dem?<span className="stk-ok-pill">✓ Demandé</span>:<button type="button" className="stk-btn stk-btn--s" disabled={cmdEnCours} onClick={()=>envoyerDemandes([a])}>Demander</button>}
            <button type="button" className="stk-btn stk-btn--s" disabled={cmdEnCours} onClick={()=>setCmdForm({id:a.id,qte:String(Math.max(1,qteARecommander(a)))})}>🛒 Commandé</button></>}
      </div>
    </div>);
  };
  // commande passée, pas encore soldée par les entrées : « Reçue » (livraison non scannée) et « Annuler » (erreur) la retirent
  const ligneCommande=([a,cmd])=>{
    const st=qteEff(a);
    return(<div key={a.id} className={"stk-reno"+(cmd.retard?" vide":"")}>
      <div style={{minWidth:0,cursor:"pointer"}} onClick={()=>setFicheId(a.id)}>
        <div><span className="stk-ref">{libelleGroupe(a," + ")}</span>{cmd.retard&&<span className="stk-badge stk-badge--r">⏰ En retard : {cmd.jours} jours</span>}</div>
        <div className="stk-sub">{[a.dimensions,a.emplacement&&"Empl. "+a.emplacement].filter(Boolean).join(" · ")}</div>
        <div className="stk-sub" style={{color:cmd.retard?"#B42318":"#1B4F8A",fontWeight:700}}>📦 Il en reste <b>{cmd.reste}</b> à recevoir{cmd.recu>0?" (reçu "+cmd.recu+" sur "+cmd.qte+")":" sur "+cmd.qte} · stock {st} → prévu <b>{st+cmd.reste}</b></div>
        <div className="stk-sub">Commande passée le {dateCourte(cmd.le)}{cmd.par?" par "+cmd.par:""} · {libSeuils(a)||"seuil ?"}</div>
      </div>
      <div className="act" style={{display:"flex",flexDirection:"column",gap:6,alignItems:"stretch"}}>
        <button type="button" className="stk-btn stk-btn--s" disabled={cmdEnCours} title="La livraison n'a pas été scannée : la commande est soldée" onClick={()=>retirerCommande(a,true)}>✓ Reçue</button>
        <button type="button" className="stk-btn stk-btn--s" disabled={cmdEnCours} onClick={()=>retirerCommande(a,false)}>Annuler</button>
      </div>
    </div>);
  };
  const boutonToutDemander=liste=>{const a=liste.filter(x=>!demandes.has(cle(designationDemande(x)))&&!commandeDe(x));return a.length>0&&<button type="button" className="stk-btn stk-btn--s stk-btn--p" disabled={cmdEnCours} onClick={()=>envoyerDemandes(a)}>{cmdEnCours?"Envoi…":"Tout demander ("+a.length+")"}</button>;};
  const sousTitre=(f,l,bouton)=><div className="stk-titre" style={{margin:"16px 0 6px"}}><h3 style={{fontSize:15}}>{LIB_FAMILLE[f]} ({l.length})</h3>{bouton}</div>;

  if(disponible===false){
    return(<div className="stk"><style>{CSS_STOCK}</style>
      <div className="stk-tete"><h2>🗃 Stock</h2></div>
      <div style={{marginTop:14}}>{!admin?<p className="stk-aide">Le stock n'est pas encore activé : prévenez l'administration.</p>:<NoticeActivation titre="Une étape reste à faire pour activer le stock" intro="La base de données doit recevoir trois petites tables (articles, mouvements, codes). C'est à faire une seule fois, par le responsable (compte Supabase)." sql={SQL_STOCK} onVerifier={recharger}/>}</div>
    </div>);
  }
  return(<div className="stk"><style>{CSS_STOCK}</style>
    <div className="stk-barre">
      <div className="stk-tete"><h2>🗃 Stock</h2><p className="stk-sous">{fige?"Consultation seulement.":"Scannez, le reste suit. Le catalogue vient d'Excel."}</p></div>
      {!fige&&<select className="stk-select" value={qui||""} onChange={e=>setQui(e.target.value||null)} aria-label="Opérateur"><option value="">Opérateur ?</option>{liste.map(t=><option key={t} value={t}>{t}</option>)}</select>}
      {admin&&disponible===true&&<button type="button" className="stk-btn stk-btn--s" onClick={()=>setChoixEtat(true)}>{fige?"▶ Remettre en service":"⏸ Pause / service"}</button>}
    </div>
    {disponible===null&&<p className="stk-aide">Chargement…</p>}
    {fige&&<div className="stk-vide" role="status" style={{marginTop:12,marginBottom:12,borderColor:"#E8720C",background:"#FFF8E1",color:"#8A4B00"}}><div><strong>⏸ La gestion de stock est en pause.</strong><br/>Aucune quantité ne change : ni entrée, sortie, inventaire ou douchette. Aucune alerte de stock n'est envoyée.</div></div>}
    {etatGestion==="garnitures"&&<p className="stk-aide" role="status">En service. Alertes et « À renouveler » : garnitures mécaniques seulement.</p>}
    {choixEtat&&<ChoixEtatStock etat={etatGestion} onFermer={()=>setChoixEtat(false)} onFait={v=>{setChoixEtat(false);afficherToast(v==="pause"?"⏸ Stock en pause":"▶ Stock en service");}}/>}
    {!fige&&<div className="stk-acts">
      <button type="button" className="stk-grand stk-grand--s" disabled={!articles.length} onClick={()=>setSession("sortie")}>📤 Sortie<small>scanner ce qu'on prend</small></button>
      <button type="button" className="stk-grand stk-grand--e" disabled={!articles.length} onClick={()=>setSession("entree")}>📥 Entrée<small>scanner ce qui arrive</small></button>
      <button type="button" className="stk-grand stk-grand--w" disabled={!articles.length} onClick={()=>{son(0,0);setPoste(true);}}>🎯 Poste douchette<small>mains libres : scanner suffit</small></button>
      {admin&&articles.length>0&&<button type="button" className="stk-grand stk-grand--i" onClick={()=>setInv(true)}>📋 {brouillon?"Reprendre l'inventaire ("+Object.keys(brouillon.comptes).length+")":"Inventaire"}<small>{brouillon?"comptage en cours sur cette tablette":"scanner, compter, terminer"}</small></button>}
    </div>}
    {admin&&disponible===true&&articles.length===0&&<div className="stk-vide">
      <div><strong>Aucun article pour le moment.</strong><br/>Importez une feuille de votre fichier Excel (roulements, garniture mécanique…) pour démarrer.</div>
      {!fige&&<button type="button" className="stk-btn stk-btn--p" onClick={()=>setImportOuvert(true)}>⬆ Importer depuis Excel</button>}
    </div>}
    {admin&&articles.length>0&&<>
      {fams.length>1&&<div className="stk-mode stk-fams" style={{marginBottom:10}} role="group" aria-label="Famille">
        {[["toutes","Tout ("+nbRefs(articles)+")"]].concat(fams.map(([f,l])=>[f,LIB_FAMILLE[f]+" ("+nbRefs(l)+")"])).map(([f,l])=><button type="button" key={f} className={famille===f?"on fam":""} aria-pressed={famille===f} onClick={()=>setFamille(f)}>{l}</button>)}
      </div>}
      <div className="stk-barre-liste">
        <input className="stk-champ" value={recherche} onChange={e=>setRecherche(e.target.value)} onKeyDown={e=>{if(e.key==="Enter"&&!edition){const a=articles.find(x=>cle(x.reference)===cle(recherche))||(listeAffichee.length===1?listeAffichee[0]:null);if(a){setRecherche("");setFicheId(a.id);}}}} placeholder="🔍 Chercher une référence, des dimensions…" autoComplete="off"/>
        {!fige&&!edition&&<button type="button" className="stk-btn stk-btn--s" onClick={()=>setEdition(true)}>✏️ Modifier la liste</button>}
        {!fige&&<button type="button" className="stk-btn stk-btn--s" onClick={()=>setFormArticle({nouveau:true})}>➕ Nouvel article</button>}
        {!fige&&<button type="button" className="stk-btn stk-btn--s" onClick={()=>setFournPrix(true)}>💶 Fournisseurs et prix</button>}
        {!fige&&(recoAFaire.length>0||enCommande.length>0)&&<button type="button" className="stk-btn stk-btn--s" onClick={()=>{if(renoRef.current)renoRef.current.scrollIntoView({behavior:"smooth",block:"start"});}}>🔔 À renouveler ({recoAFaire.length}){enCommande.length>0?" · 📦 En commande ("+enCommande.length+")":""}</button>}
      </div>
      <p className="stk-resume" style={{marginTop:12}}><span><b>{nbRefs(base)}</b> références</span>{!fige&&<span><b>{nbRupture}</b> en rupture</span>}{q&&<span><b>{listeAffichee.length}</b> affichée{listeAffichee.length>1?"s":""}</span>}</p>
      {series.length>1&&<div className="stk-chips" style={{marginTop:0,marginBottom:4}}>
        <button type="button" className={"stk-chip"+(serie==="toutes"?" on":"")} onClick={()=>setSerie("toutes")}>Toutes</button>
        {series.map(x=><button type="button" key={x} className={"stk-chip"+(serie===x?" on":"")} onClick={()=>setSerie(x)}>{x}</button>)}
      </div>}
      {listeAffichee.length===0
        ?<div className="stk-vide" style={{marginTop:10}}>Aucune référence ne correspond.</div>
        :<ListeArticles lignes={listeAffichee} parFamille={famille==="toutes"} edition={edition} brouillonDe={brouillonDe} modifie={modifie} erreurs={erreursListe} onChamp={changerChamp} onOuvrir={id=>{setRecherche("");setFicheId(id);}} commandeDe={commandeDe}/>}
      {edition&&<div className="stk-barre-edit" role="region" aria-label="Modification de la liste">
        <span style={{fontSize:13.5,color:"#374151"}}>✏️ <b>{nbModifs}</b> article{nbModifs>1?"s":""} modifié{nbModifs>1?"s":""} · la quantité se change par Entrée, Sortie ou Inventaire</span>
        <span style={{display:"flex",gap:8}}>
          <button type="button" className="stk-btn stk-btn--s" disabled={enrListe} onClick={quitterEdition}>{nbModifs>0?"Annuler":"Fermer"}</button>
          <button type="button" className="stk-btn stk-btn--s stk-btn--p" disabled={enrListe||nbModifs===0} onClick={enregistrerListe}>{enrListe?"Enregistrement…":"💾 Enregistrer"+(nbModifs>0?" ("+nbModifs+")":"")}</button>
        </span>
      </div>}

      {!fige&&<>
      <div className="stk-titre" ref={renoRef} style={{scrollMarginTop:12}}><h3>🔔 À renouveler ({recoAFaire.length})</h3>
        {famille!=="toutes"&&boutonToutDemander(recoAFaire)}
      </div>
      {recoAFaire.length===0?<div className="stk-rien">✓ Rien à renouveler{enCommande.length>0?" (ce qui manque est déjà en commande)":" : tous les stocks sont au-dessus du minimum"}.</div>
        :famille==="toutes"
          ?grouperParFamille(recoAFaire).map(([f,l])=><div key={f}>{sousTitre(f,l,boutonToutDemander(l))}<div className="stk-liste" style={{marginTop:0}}>{l.map(ligneReno)}</div></div>)
          :<div className="stk-liste" style={{marginTop:0}}>{recoAFaire.map(ligneReno)}</div>}

      {enCommande.length>0&&<>
        <div className="stk-titre"><h3>📦 En commande ({enCommande.length})</h3></div>
        <p className="stk-aide" style={{marginTop:0}}>Le stock prévu compte ce qui est commandé. Chaque entrée enregistrée (douchette, session d'entrée…) solde la commande toute seule ; « Reçue » ne sert que si la livraison n'a pas été scannée.</p>
        <div className="stk-liste" style={{marginTop:0}}>{enCommande.map(ligneCommande)}</div>
      </>}
      </>}

      <div className="stk-titre"><h3>🕘 Derniers mouvements</h3></div>
      {recents.length===0?<p className="stk-aide">Aucun mouvement pour le moment.</p>
        :<div className="stk-histo" style={{background:"#fff",border:"1px solid #E2E6EA",borderRadius:12,padding:"2px 12px"}}>{recents.map(m=>{const a=parId(m.article_id);return(<div key={m.id}><span className="d">{fmtDate(m.created_at)}</span><span className={"q "+(m.delta<0?"neg":"pos")}>{m.delta>0?"+":""}{m.delta}</span><span><b style={{fontFamily:MONO}}>{a?a.reference:"?"}</b> · {TYPES_MVT[m.type]||m.type}{m.chantier?" · "+m.chantier:""}{m.utilisateur?" · "+m.utilisateur:""}</span></div>);})}</div>}

      <div className="stk-outils">
        <button type="button" onClick={()=>setEtiquettes({ids:famille==="toutes"?[]:base.map(a=>a.id)})}>🏷 Étiquettes{famille==="toutes"?"":" ("+LIB_FAMILLE[famille]+")"}</button>
        {!fige&&<button type="button" onClick={()=>setImportOuvert(true)}>⬆ Importer Excel</button>}
        <button type="button" onClick={exporter}>⬇ Exporter</button>
        {!fige&&<button type="button" onClick={()=>setReglages(true)}>🎛 Codes douchette</button>}
        {!fige&&<button type="button" onClick={()=>setRemiseMax(true)}>📦 Remettre au maximum{famille==="toutes"?"":" ("+LIB_FAMILLE[famille]+")"}</button>}
        {!(/^\/stock(\/|$)/.test(window.location.pathname)||/[?&]app=stock(&|$)/.test(window.location.search))&&<button type="button" onClick={()=>setTel(true)}>📱 Sur téléphone</button>}
      </div>
    </>}

    {poste&&!fige&&<PosteDouchette articles={articles} techs={techs} quiInit={modePoste?"":(liste.includes(iniMoi)?iniMoi:(qui||""))} setQui={setQui} modePoste={!!modePoste} onChange={apresMouvement} onFermer={()=>setPoste(false)}/>}
    {session&&<SessionScan mode={session} articles={articles} techs={techs} qui={qui} setQui={setQui} onFermer={()=>setSession(null)} onChange={apresMouvement} afficherToast={afficherToast}/>}
    {admin&&tel&&<LienTelephone onFermer={()=>setTel(false)}/>}
    {admin&&reglages&&<ReglagesDouchette onFermer={()=>setReglages(false)}/>}
    {admin&&remiseMax&&<RemiseMax liste={base} libelle={famille==="toutes"?"toutes les familles":LIB_FAMILLE[famille]} qui={qui} onFermer={n=>{setRemiseMax(false);if(n)afficherToast("✓ "+n+" référence"+(n>1?"s":"")+" remise"+(n>1?"s":"")+" au stock maximum");}} onFait={apresMouvement}/>}
    {admin&&inv&&<SessionInventaire articles={articles} techs={techs} qui={qui} setQui={setQui} recharger={recharger} afficherToast={afficherToast} onFini={apresMouvement} onFermer={()=>{setInv(false);setBrouillon(lireBrouillonInv());}}/>}
    {admin&&article&&<FicheArticle key={article.id} article={article} techs={techs} sessionTech={qui} depuisScan={false} onFermer={()=>setFicheId(null)} onChange={apresMouvement} onEtiquette={a=>setEtiquettes({ids:[a.id]})} onAssocier={a=>{setFicheId(null);setAssoc(a);}} onTermineScan={()=>{}} onModifier={a=>setFormArticle({article:a})} onSupprimer={supprimerArticle}/>}
    {admin&&formArticle&&<FormArticle key={formArticle.article?"form-"+formArticle.article.id:"form-nouveau"} article={formArticle.article} familleInit={famille==="toutes"?"":famille} articles={articles} qui={qui} onFermer={()=>setFormArticle(null)} onFait={articleEnregistre}/>}
    {admin&&assoc&&<ScanneurCode titre={"Associer un code à "+assoc.reference} aide="Scannez le code imprimé sur la boîte du fabricant." onCode={traiterAssociation} onFermer={()=>setAssoc(null)}/>}
    {admin&&importOuvert&&<ImportExcel articles={articles} onFermer={()=>setImportOuvert(false)} onTermine={apresMouvement}/>}
    {admin&&fournPrix&&<FournisseursPrix articles={articles} familleInit={famille} recharger={recharger} afficherToast={afficherToast} onFermer={()=>setFournPrix(false)}/>}
    {admin&&etiquettes&&<Etiquettes articles={articles} idsInitiaux={etiquettes.ids} onFermer={()=>setEtiquettes(null)}/>}
    {toast&&<div className="stk-toast" role="status">{toast}</div>}
  </div>);
}

// ─── Pour les dossiers de commandes par fournisseur de l'onglet Matériel (administrateur, Dossiers.js) ──────────────────────────────
// Le stock à renouveler y arrive tout seul (fournisseur 1 et prix de l'article) et « Commandé chez X » passe l'article « En commande » comme le bouton « 🛒 Commandé » de cette page.
export {useStock};
export const stockPourDossiers={
  aRenouveler:articles=>articles.filter(a=>aRecommander(a)&&estPrincipal(a)&&alerteStock(familleDe(a.reference))),
  quantite:a=>Math.max(1,qteARecommander(a)),
  libelle:a=>libelleGroupe(a," + "),
  async commandesEnCours(){const l=await lireCommandes();if(!l.ok)return null;const m=await lireEntreesDepuis(l.carte);return {carte:l.carte,mouvements:m||[]};},
  enCommande(a,etat){
    if(!etat)return false;
    const o=Object.values(etat.carte||{}).find(x=>(x.ids||[]).includes(a.id));
    return !!o&&Math.max(0,(o.qte||0)-recuCommande(o,etat.mouvements))>0;
  },
  async passerCommande(a,articles,qte,par){
    const ids=a.groupe?articles.filter(x=>x.groupe===a.groupe).map(x=>x.id):[a.id];
    return majCommandes(c=>{Object.keys(c).forEach(k=>{if((c[k].ids||[]).some(i=>ids.includes(i)))delete c[k];});c[a.id]={ids,ref:libelleGroupe(a," + "),qte,le:new Date().toISOString(),par:par||""};return c;});
  },
};
