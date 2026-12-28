// Roulements interchangeables pour le stock : « 6217 C3 » et « 6217 ZZ C3 » (idem 6218, 6219, 6317, 6318, 6319) sont comptés ensemble.
// Chaque référence garde sa quantité, son étiquette et ses mouvements ; mais le stock mini et le stock maxi valent pour les DEUX réunis :
// l'alerte « à renouveler », la quantité à commander et le mail du matin se calculent sur le total des deux.
export const SERIES_REUNIES=["6217","6218","6219","6317","6318","6319"];
const nettoyer=s=>String(s==null?"":s).normalize("NFD").replace(/[̀-ͯ]/g,"").replace(/\s+/g," ").trim().toUpperCase();

// "6217" pour « 6217 C3 » et « 6217 ZZ C3 » (avec ou sans espaces), sinon null
export function groupeStock(reference){
  const m=/^(\d{4})\s*(?:ZZ\s*)?C3$/.exec(nettoyer(reference));
  return m&&SERIES_REUNIES.includes(m[1])?m[1]:null;
}

// Garnitures mécaniques : deux stocks par référence (demande du 28/12/2026). La référence seule (« NTK 16 ») est l'étagère de l'atelier,
// « NTK 16 BOITE » la boîte de chantier : deux quantités, deux étiquettes, deux stocks voulus, mais une seule alerte, sur le total des deux.
export const SUFFIXE_BOITE=" BOITE";
export const estBoite=reference=>/\sBOITE$/.test(nettoyer(reference));
export const refSansBoite=reference=>String(reference==null?"":reference).replace(/\s+bo[iî]te\s*$/i,"");

// famille d'une référence : celle notée à l'import, sinon un chiffre en tête = roulement, sinon garniture
export const familleDeRef=(reference,carte)=>(carte&&carte[reference])||(/^\d/.test(String(reference||"").trim())?"Roulements":"Garniture");

// Ajoute aux articles réunis : groupe, membres (références, « C3 » ou l'étagère en premier), qteGroupe (somme), miniGroupe, maxiGroupe.
// Roulements : si les deux lignes ont des seuils différents, on garde le plus grand (alerte plus tôt). Boîte + étagère : les stocks voulus
// s'additionnent (deuxStocks, qteEtagere, qteBoite). Si une seule des deux références existe, rien n'est réuni et elle garde ses seuils.
export function reunirStocks(articles){
  const liste=articles||[];
  const groupes=new Map(),paires=new Map();
  liste.forEach(a=>{const g=groupeStock(a.reference);if(g){if(!groupes.has(g))groupes.set(g,[]);groupes.get(g).push(a);}});
  liste.forEach(a=>{if(estBoite(a.reference))paires.set(nettoyer(refSansBoite(a.reference)),{boite:a});});
  liste.forEach(a=>{const p=!estBoite(a.reference)&&paires.get(nettoyer(a.reference));if(p)p.etagere=a;});
  return liste.map(a=>{
    const p=paires.get(nettoyer(refSansBoite(a.reference)));
    if(p&&p.etagere&&(a===p.etagere||a===p.boite)){
      const e=p.etagere,b=p.boite;
      const somme=cle=>e[cle]==null&&b[cle]==null?null:(e[cle]||0)+(b[cle]||0);
      return {...a,groupe:e.reference,deuxStocks:true,membres:[e.reference,b.reference],qteEtagere:e.quantite||0,qteBoite:b.quantite||0,
        voulueEtagere:e.stock_mini,voulueBoite:b.stock_mini,qteGroupe:(e.quantite||0)+(b.quantite||0),miniGroupe:somme("stock_mini"),maxiGroupe:somme("stock_maxi")};
    }
    const g=groupeStock(a.reference),m=g&&groupes.get(g);
    if(!m||m.length<2)return a;
    const tri=m.slice().sort((x,y)=>String(x.reference).localeCompare(String(y.reference),"fr",{numeric:true}));
    const plusGrand=cle=>{const v=m.map(x=>x[cle]).filter(x=>x!=null);return v.length?Math.max(...v):null;};
    return {...a,groupe:g,membres:tri.map(x=>x.reference),qteGroupe:m.reduce((n,x)=>n+(x.quantite||0),0),miniGroupe:plusGrand("stock_mini"),maxiGroupe:plusGrand("stock_maxi")};
  });
}
// Valeurs à utiliser pour les alertes (réunies si l'article fait partie d'un groupe)
export const qteEff=a=>a.groupe?a.qteGroupe:(a.quantite||0);
export const miniEff=a=>a.groupe?a.miniGroupe:a.stock_mini;
export const maxiEff=a=>a.groupe?a.maxiGroupe:a.stock_maxi;
// Une seule ligne par groupe dans les listes « à renouveler » : la première référence (« … C3 »)
export const estPrincipal=a=>!a.groupe||a.reference===a.membres[0];
export const libelleGroupe=(a,sep)=>a.deuxStocks?a.groupe:a.groupe?a.membres.join(sep||" + "):a.reference;
