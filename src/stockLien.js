// Lien entre le reste de l'appli et le stock : lire les articles, retrouver la référence d'une pièce, savoir si le stock passe sous
// le voulu, et lire ou changer l'état « en pause / en service ». Les fiches ne changent plus le stock (demande du 28/12/2026) :
// seuls les scans et la page Stock le font.
import {useState, useEffect} from "react";
import {SUPA_URL, H} from "./supabase";
import {reunirStocks, qteEff, miniEff, maxiEff, groupeStock, familleDeRef} from "./stockGroupes";
import {etatStock, retenirEtatStock, suivreEtatStock} from "./stockFige";

const cle=s=>String(s==null?"":s).normalize("NFD").replace(/[̀-ͯ]/g,"").replace(/×/g,"X").replace(/\s+/g," ").trim().toUpperCase();
const CLE_ETAT="stock_etat";

const lireParam=async nom=>{
  const r=await fetch(SUPA_URL+"/rest/v1/parametres_app?select=valeur&cle=eq."+nom,{headers:H});
  const d=await r.json();
  if(!r.ok||!Array.isArray(d))throw new Error("lecture du réglage "+nom);
  return d[0]?d[0].valeur:null;
};
// {référence: famille} des articles qui ne sont ni des roulements ni des garnitures « par défaut » ; {} si la lecture échoue
export async function lireFamilles(){
  try{const v=await lireParam("stock_familles");return v?JSON.parse(v)||{}:{};}catch(e){return {};}
}
// état en pause / en service noté dans la base ; hors ligne, la dernière valeur connue est gardée
export async function lireEtatStock(){
  try{retenirEtatStock(await lireParam(CLE_ETAT));}catch(e){/* valeur connue conservée */}
  return etatStock();
}
export async function ecrireEtatStock(valeur){
  try{
    const r=await fetch(SUPA_URL+"/rest/v1/parametres_app?on_conflict=cle",{method:"POST",headers:{...H,"Prefer":"resolution=merge-duplicates,return=minimal"},body:JSON.stringify([{cle:CLE_ETAT,valeur}])});
    if(!r.ok)return false;
    retenirEtatStock(valeur);
    return true;
  }catch(e){return false;}
}
// état à jour pour un écran : relu à l'ouverture, au retour sur la fenêtre et chaque minute (un autre appareil a pu le changer)
export function useEtatStock(){
  const [etat,setEtat]=useState(etatStock);
  useEffect(()=>{
    const arreter=suivreEtatStock(setEtat);
    setEtat(etatStock());
    lireEtatStock();
    const t=setInterval(lireEtatStock,60000);
    window.addEventListener("focus",lireEtatStock);
    return()=>{arreter();clearInterval(t);window.removeEventListener("focus",lireEtatStock);};
  },[]);
  return etat;
}

// Articles du stock (références réunies comme dans la page Stock), chacun avec sa famille. {ok:false} si la table n'existe pas ou hors ligne.
export async function lireStock(){
  try{
    const r=await fetch(SUPA_URL+"/rest/v1/stock_articles?select=id,reference,dimensions,emplacement,quantite,stock_mini,stock_maxi&order=reference&limit=5000",{headers:H});
    const rows=await r.json();
    if(Array.isArray(rows)){
      const familles=await lireFamilles();
      return {ok:true,articles:reunirStocks(rows).map(a=>({...a,famille:familleDeRef(a.reference,familles)}))};
    }
    return {ok:false,absent:!!(rows&&rows.code==="PGRST205")};
  }catch(e){return {ok:false};}
}

// L'article du stock correspondant à la référence d'une pièce (roulements et garnitures mécaniques seulement) ; « 6217 C3 » et « 6217 ZZ C3 » sont interchangeables.
export function trouverArticle(articles,reference){
  const ref=cle(String(reference||"").replace(/^Autre:/,""));
  if(!ref)return null;
  const liste=articles||[];
  const exact=liste.find(a=>cle(a.reference)===ref);
  if(exact)return exact;
  const g=groupeStock(ref);
  if(g){
    const freres=liste.filter(a=>groupeStock(a.reference)===g);
    if(freres.length)return freres.slice().sort((a,b)=>(b.quantite||0)-(a.quantite||0))[0];
  }
  return null;
}

// Même règle que « à recommander » de la page Stock : quantité ≤ mini et < maxi (quantités réunies pour les roulements interchangeables et pour boîte + étagère).
export function sousMini(a,quantite){
  const q=quantite!==undefined?quantite:qteEff(a),mi=miniEff(a),ma=maxiEff(a);
  return mi!=null&&q<=mi&&(ma==null||q<ma);
}

// Garniture que le stock surveille vraiment (quantité voulue réglée) : « Pris du stock » n'est alors qu'une information dans Matériel,
// puisque c'est le stock qui dit quoi recommander.
export const suivieParStock=a=>!!a&&a.famille==="Garniture"&&miniEff(a)>0;
