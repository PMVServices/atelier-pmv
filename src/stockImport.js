// Lecture des feuilles du classeur de stock Excel (STOCK_PMV_2026.xlsm) pour l'import du catalogue.
// Module sans React ni accès à la base : il se teste seul (Node). Stock.js s'en sert pour l'aperçu et l'import.
import {SUFFIXE_BOITE} from "./stockGroupes";

export const normEnt=s=>String(s==null?"":s).normalize("NFD").replace(/[̀-ͯ]/g,"").toLowerCase().replace(/\s+/g," ").replace(/\s*\?$/,"").trim();
export const txt=v=>v==null?"":String(v).replace(/\s+/g," ").trim();
export const nombre=v=>{
  if(v==null||v==="")return null;
  const n=typeof v==="number"?v:parseFloat(String(v).replace(/\s/g,"").replace(",",".").replace(/[^\d.\-]/g,""));
  return isNaN(n)?null:n;
};
export const entier=v=>{const n=nombre(v);return n==null?null:Math.round(n);};
export const dimNorm=s=>txt(s).replace(/\s*[xX×]\s*/g,"×");
// quantité d'une case « boîte » ou « étagère » : un nombre seul. Un texte (« TG15/16 », une équivalence) n'est pas une quantité.
export const quantiteCase=v=>{if(typeof v==="number")return Math.round(v);const t=txt(v);return /^\d+$/.test(t)?parseInt(t,10):null;};

// Feuilles « une ligne = un article » rangées en familles (demande du 21/10/2026). feuille : nom de la feuille sans accents ni majuscules ;
// ref : intitulés possibles de la colonne qui sert de référence ; dim : colonne de description (sinon la colonne « Dimensions ») ;
// sections : les lignes de titre (« Extérieur », « Presse étoupe »…) deviennent la description des lignes qui suivent.
// Pour ces feuilles, une ligne dont le stock, le stock mini ou le stock maxi est vide, ou dont le stock maxi vaut 0 (article qu'on ne tient pas en stock), n'est PAS importée.
export const FAMILLES_FEUILLES=[
  {famille:"GV2",feuille:"gv2",ref:["reference"],dim:["ampere"]},
  {famille:"Circlips",feuille:"circlips",ref:["diametre"],sections:true},
  {famille:"BAB",feuille:"boite a bornes",ref:["nom produit"]},
  {famille:"PAB",feuille:"pab",ref:["reference fournisseurs"],dim:["type"]},
  {famille:"PE",feuille:"pe",ref:["reference"],sections:true},
  {famille:"Condos",feuille:"condos",ref:["reference"]},
  {famille:"Divers",feuille:"divers",ref:["designation"],sections:true},
];
export const profilFamille=nom=>FAMILLES_FEUILLES.find(p=>p.feuille===normEnt(nom))||null;

// Lit une feuille "catalogue" : la ligne d'en-tête est celle qui contient "Référence" (ou l'intitulé propre à la famille) ; les lignes de titre
// (ex. "62XX", sans autre valeur) et les lignes de total sont ignorées.
export function analyserFeuille(XLSX,wb,nom){
  const ws=wb.Sheets[nom];
  if(!ws)return {erreur:"Feuille introuvable."};
  const prof=profilFamille(nom);
  const entetesRef=prof?prof.ref:["reference"];
  const r0=ws["!ref"]?XLSX.utils.decode_range(ws["!ref"]).s.r:0; // pour retrouver le vrai numéro de ligne Excel
  const rows=XLSX.utils.sheet_to_json(ws,{header:1,raw:true,defval:null,blankrows:true});
  let hi=-1;
  for(let i=0;i<Math.min(rows.length,15);i++){
    if((rows[i]||[]).some(c=>entetesRef.includes(normEnt(c)))){hi=i;break;}
  }
  if(hi<0)return {erreur:"Colonne « "+(prof?prof.ref[0]:"Référence")+" » introuvable dans les 15 premières lignes de cette feuille."};
  const ent=rows[hi].map(normEnt);
  const col=p=>ent.findIndex(p);
  const C={ref:col(h=>entetesRef.includes(h)),mini:col(h=>h.startsWith("stock min")||h.startsWith("stock voulu boite")),maxi:col(h=>h.startsWith("stock max")),voulE:col(h=>h.startsWith("stock voulu etag")),reelB:col(h=>h.startsWith("stock boite")),reelE:col(h=>h.startsWith("stock reel")),empl:col(h=>h.startsWith("emplacement")),dim:col(prof&&prof.dim?(h=>prof.dim.includes(h)):(h=>h.startsWith("dimension")||h.startsWith("diametre"))),stock:col(h=>h==="stock"),prix:col(h=>h==="prix unitaire"),f1:col(h=>h==="fournisseur 1"),f2:col(h=>h==="fournisseur 2"),f3:col(h=>h==="fournisseur 3")};
  if(C.dim===C.ref)C.dim=-1; // la colonne « Diamètre » des circlips sert déjà de référence
  const cell=(r,i)=>i>=0?r[i]:null;
  // Feuille à deux stocks (garniture mécanique, demande du 28/12/2026) : chaque référence donne DEUX articles, l'étagère de l'atelier
  // (« NTK 16 ») et la boîte de chantier (« NTK 16 BOITE »), chacun avec son stock et son stock voulu (mini = maxi = voulu).
  // Ce qui est sous le titre « Autre » n'est pas tenu en stock.
  const deuxStocks=C.voulE>=0||C.reelB>=0||C.reelE>=0;
  const motArret=deuxStocks?"AUTRE":"SPECIALE";
  const lignes=[];const vides=[];let ignorees=0,arretLigne=null,section=null;
  for(let i=hi+1;i<rows.length;i++){
    const r=rows[i]||[];
    const reference=txt(cell(r,C.ref));
    if(!reference)continue;
    const numLigne=r0+i+1;
    if(arretLigne==null&&cle0(reference)===motArret)arretLigne=numLigne;
    let mini=entier(cell(r,C.mini)),maxi=entier(cell(r,C.maxi)),stock=entier(cell(r,C.stock));
    let boite=null,etagere=null;
    if(deuxStocks){
      mini=quantiteCase(cell(r,C.mini));maxi=null;
      boite={voulu:mini,reel:quantiteCase(cell(r,C.reelB))};
      etagere={voulu:quantiteCase(cell(r,C.voulE)),reel:quantiteCase(cell(r,C.reelE))};
      // référence jamais comptée (les deux cases vides) : pas de stock de départ
      stock=boite.reel==null&&etagere.reel==null?null:(boite.reel||0)+(etagere.reel||0);
      mini=boite.voulu==null&&etagere.voulu==null?null:(boite.voulu||0)+(etagere.voulu||0);
      maxi=mini;
    }
    const l={ligne:numLigne,reference,dimensions:dimNorm(cell(r,C.dim))||null,emplacement:txt(cell(r,C.empl))||null,stock_mini:mini,stock_maxi:maxi,prix_unitaire:nombre(cell(r,C.prix)),fournisseur1:txt(cell(r,C.f1))||null,fournisseur2:txt(cell(r,C.f2))||null,fournisseur3:txt(cell(r,C.f3))||null,stock};
    const autres=[l.dimensions,l.emplacement,l.stock_mini,l.stock_maxi,l.prix_unitaire,l.stock].some(v=>v!=null&&v!=="");
    if(!autres){if(prof&&prof.sections)section=reference;ignorees++;continue;}
    if(deuxStocks){
      const compte=stock!=null;
      [["etagere",reference,etagere],["boite",reference+SUFFIXE_BOITE,boite]].forEach(([paire,ref,q])=>{
        lignes.push({...l,reference:ref,paire,famille:"Garniture",stock_mini:q.voulu||0,stock_maxi:q.voulu||0,stock:compte?(q.reel||0):null});
      });
      continue;
    }
    if(prof){
      // famille : une ligne sans stock, sans mini ou sans maxi (ou avec un maxi à 0) n'est pas importée
      const manque=[];if(stock==null)manque.push("stock");if(mini==null)manque.push("mini");if(maxi==null)manque.push("maxi");else if(maxi===0)manque.push("maxi à 0");
      if(manque.length){vides.push({ligne:numLigne,reference,manque});continue;}
      l.famille=prof.famille;
      if(prof.sections&&!l.dimensions&&section)l.dimensions=section;
    }
    lignes.push(l);
  }
  return {lignes,ignorees,vides,colonnes:C,arretLigne,arretMot:deuxStocks?"Autre":"SPÉCIALE",deuxStocks,famille:prof?prof.famille:null};
}
// même normalisation que « cle » de Stock.js (sans accents, majuscules, espaces simples) pour repérer la ligne « SPÉCIALE »
function cle0(s){return String(s==null?"":s).normalize("NFD").replace(/[̀-ͯ]/g,"").replace(/×/g,"X").replace(/\s+/g," ").trim().toUpperCase();}
