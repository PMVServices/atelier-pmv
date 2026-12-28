import {SUPA_URL, H, db} from "./supabase";
import {reunirStocks, qteEff, miniEff, maxiEff, estPrincipal, libelleGroupe, familleDeRef} from "./stockGroupes";
import {lireEtatStock, lireFamilles} from "./stockLien";
import {lireStore, lignesAAlerter, ligneAlerte} from "./dossiersCommandes";
import {stockEnPause, alerteStock} from "./stockFige";
import {lireInfos, piecesACommander} from "./materiel";

// Résumé quotidien par mail (EmailJS) : une seule alerte par jour qui regroupe le matériel en attente et les stocks
// sous leur minimum (le quota gratuit d'EmailJS est de 200 mails par mois, d'où pas de mail à chaque action).
// Aucun serveur : le résumé part depuis le premier appareil qui ouvre l'appli ce jour-là, après l'heure réglée.
export const NOMS_JOURS=["Dim","Lun","Mar","Mer","Jeu","Ven","Sam"];

export async function chargerParamsApp(){
  try{
    const rows=await db.get("parametres_app","?select=cle,valeur");
    const p={};if(Array.isArray(rows))rows.forEach(r=>{p[r.cle]=r.valeur;});
    return p;
  }catch(e){return {};}
}
export function configMailDepuisParams(p){
  const jours=String(p.resume_jours==null?"1,2,3,4,5":p.resume_jours).split(",").map(x=>parseInt(x,10)).filter(n=>n>=0&&n<=6);
  return {immediat:p.alerte_demande_immediate!=="0",resumeActif:p.alerte_resume_actif==="1",jours,heure:p.resume_heure||"07:30",adresse:p.alerte_mail_adresse||"",service:p.emailjs_service_id||"",template:p.emailjs_template_id||"",cle:p.emailjs_public_key||""};
}
export async function envoyerViaEmailJS(cfg,params){
  const r=await fetch("https://api.emailjs.com/api/v1.0/email/send",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({service_id:cfg.service,template_id:cfg.template,user_id:cfg.cle,template_params:params})});
  const txt=await r.text();
  return {ok:r.ok,detail:txt};
}

const MAX_LIGNES=60;
const ilYa=iso=>{const j=Math.floor((Date.now()-new Date(iso).getTime())/86400000);return isNaN(j)?"":j<=0?"aujourd'hui":j===1?"hier":"il y a "+j+" j";};
const origine=l=>{
  const id=String(l.demande_id||"");
  if(id.startsWith("ch-"))return "fiche chantier";
  if(id.startsWith("stock-")||String(l.commentaire||"").startsWith("Stock bas"))return "stock";
  return "demande";
};
// pièces qu'il y a vraiment lieu de commander ; si les fiches ne se lisent pas, on les garde toutes
async function filtrerPieces(pieces,lire){
  const ids=[...new Set(pieces.map(p=>p.fiche_id).filter(Boolean))];
  if(!ids.length)return pieces;
  const [fiches,infos]=await Promise.all([lire("fiches?id=in.("+ids.join(",")+")&select=id,statut_chantier,type_materiel"),lireInfos(ids)]);
  return infos?piecesACommander(pieces,fiches,infos):pieces;
}
// Lit l'état du matériel et du stock et compose le mail. Renvoie null si rien n'a pu être lu (hors ligne).
export async function composerResume(){
  let lectures=0;
  const lire=async chemin=>{
    try{const r=await fetch(SUPA_URL+"/rest/v1/"+chemin,{headers:H});const d=await r.json();if(Array.isArray(d)){lectures++;return d;}}catch(e){/* hors ligne */}
    return [];
  };
  await lireEtatStock(); // en pause ou en service, au moment de composer le mail
  const enPause=stockEnPause();
  const [dem,pieces,artsBruts,dossBruts,familles]=await Promise.all([
    lire("demandes_materiel?statut=eq.a_commander&order=created_at.asc&limit=500"),
    lire("suivi_pieces?or=(statut.eq.A_recommander,statut.is.null)&order=created_at.asc&limit=500"),
    enPause?Promise.resolve([]):lire("stock_articles?select=reference,dimensions,quantite,stock_mini,stock_maxi&order=reference&limit=2000"),
    lire("parametres_app?select=valeur&cle=eq.commandes_dossiers"),
    enPause?Promise.resolve({}):lireFamilles(),
  ]);
  if(!lectures)return null;
  const piecesACmd=await filtrerPieces(pieces,lire);
  // dossiers de commandes par fournisseur (administrateur) : lignes dont la date limite « à commander avant le » est dépassée ou proche
  const maintenant=new Date();
  const alertesCmd=lignesAAlerter(lireStore(dossBruts[0]?dossBruts[0].valeur:""),{dem:new Set(dem.map(x=>String(x.id))),fiche:new Set(pieces.map(x=>String(x.id)))},maintenant);
  const arts=reunirStocks(artsBruts);
  const aCommander=dem.filter(l=>l.type==="commander");
  const aRenouveler=dem.filter(l=>l.type!=="commander");
  const bas=arts.filter(a=>{const q=qteEff(a),mi=miniEff(a),ma=maxiEff(a);return estPrincipal(a)&&alerteStock(familleDeRef(a.reference,familles))&&mi!=null&&q<=mi&&(ma==null||q<ma);})
    .sort((a,b)=>(qteEff(a)>0)-(qteEff(b)>0));
  // le mail ne porte jamais de N° de devis (DE) ni de nom de client, seulement le matériel (demande du 23/12/2026) : ne pas ajouter l.chantier, p.de ni p.client
  const ligneDemande=l=>"• "+(l.categorie?l.categorie+" : ":"")+l.designation+" × "+l.quantite+" — "+[l.demandeur,origine(l)].filter(Boolean).join(", ")+" ("+ilYa(l.created_at)+")";
  const lignePiece=p=>"• "+p.designation+(p.reference?" ("+p.reference+")":"")+" — fiche atelier";
  const ligneStock=a=>{
    const q=qteEff(a),mi=miniEff(a),ma=maxiEff(a),cible=ma!=null?ma:mi;
    return "• "+libelleGroupe(a," + ")+(a.dimensions?" ("+a.dimensions+")":"")+" : reste "+q+(a.deuxStocks?" (boîte + étagère)":a.groupe?" au total des deux":"")+" (minimum "+mi+(ma!=null?", maximum "+ma:"")+") — à commander : "+Math.max(0,cible-q)+(q<=0?"  ⚠ RUPTURE":"");
  };
  const bloc=(titre,lignes)=>lignes.length?titre+" ("+lignes.length+")\n"+lignes.slice(0,MAX_LIGNES).join("\n")+(lignes.length>MAX_LIGNES?"\n… et "+(lignes.length-MAX_LIGNES)+" autres (voir l'appli)":"")+"\n\n":"";
  const commander=aCommander.map(ligneDemande).concat(piecesACmd.map(lignePiece));
  const renouveler=aRenouveler.map(ligneDemande);
  const vide=!commander.length&&!renouveler.length&&!bas.length&&!alertesCmd.length;
  const message="Résumé du "+new Date().toLocaleDateString("fr-FR",{weekday:"long",day:"numeric",month:"long"})+"\n\n"
    +(vide?"Rien à signaler : aucun matériel en attente"+(enPause?"":" et aucun stock sous son minimum")+".\n\n"
          :bloc("COMMANDES À PASSER (date limite)",alertesCmd.map(l=>ligneAlerte(l,maintenant)))+bloc("À COMMANDER",commander)+bloc("À RENOUVELER",renouveler)+bloc("STOCK SOUS LE MINIMUM",bas.map(ligneStock)))
    +"À traiter dans l'appli : "+window.location.origin+(enPause?" (onglet Matériel)":" (onglets Matériel et Stock)");
  const parties=[alertesCmd.length&&alertesCmd.length+" commande"+(alertesCmd.length>1?"s":"")+" à passer",commander.length&&commander.length+" à commander",renouveler.length&&renouveler.length+" à renouveler",bas.length&&bas.length+" stock bas"].filter(Boolean);
  return {vide,message,sujet:"Résumé du jour — "+(parties.length?parties.join(", "):"rien à signaler")};
}

// Mail envoyé tout de suite à chaque demande de pièces (demande du 24/12/2026) : un seul par demande, avec la liste des pièces.
// Comme le résumé, il ne porte ni N° de devis ni nom de client. Un échec ne bloque rien : la demande reste dans l'onglet Matériel.
export async function notifierDemande(lignes,demandeur){
  try{
    if(!lignes||!lignes.length)return "rien";
    const cfg=configMailDepuisParams(await chargerParamsApp());
    if(!cfg.immediat)return "desactive";
    if(!cfg.adresse||!cfg.service||!cfg.template||!cfg.cle)return "non_configure";
    const liste=lignes.slice(0,MAX_LIGNES).map(l=>"• "+(l.categorie?l.categorie+" : ":"")+l.designation+(l.reference?" ("+l.reference+")":"")+(l.quantite>1?" × "+l.quantite:"")).join("\n");
    const message="Demande de pièces"+(demandeur?" de "+demandeur:"")+"\n\n"+liste+"\n\nÀ traiter dans l'appli : "+window.location.origin+" (onglet Matériel)";
    const r=await envoyerViaEmailJS(cfg,{to_email:cfg.adresse,sujet:"Demande de pièces : "+lignes.length+" à commander",message,demandeur:"",chantier:""});
    return r.ok?"envoye":"echec";
  }catch(e){return "erreur";}
}

const dateLocale=d=>d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");
let verificationEnCours=false;
// À appeler à l'ouverture de l'appli (et de temps en temps) : envoie le résumé du jour s'il est dû, une seule fois par jour
// quel que soit le nombre d'appareils. Renvoie un mot qui dit ce qui s'est passé (utile pour les essais).
export async function verifierResumeQuotidien(){
  if(verificationEnCours)return "occupe";
  verificationEnCours=true;
  try{
    const p=await chargerParamsApp();
    const cfg=configMailDepuisParams(p);
    if(!cfg.resumeActif)return "desactive";
    if(!cfg.adresse||!cfg.service||!cfg.template||!cfg.cle)return "non_configure";
    const maintenant=new Date(),aujourdhui=dateLocale(maintenant);
    if(!cfg.jours.includes(maintenant.getDay()))return "jour_exclu";
    if(maintenant.toTimeString().slice(0,5)<cfg.heure)return "trop_tot";
    if(String(p.resume_dernier||"").split("|")[0]===aujourdhui)return "deja_envoye";
    const resume=await composerResume();
    if(!resume)return "lecture_impossible";
    if(resume.vide)return "rien_a_signaler"; // pas de mail pour rien ; on réessaiera à la prochaine ouverture
    // On réserve l'envoi du jour, puis on relit : si un autre appareil a réservé juste avant, on laisse faire.
    const jeton=aujourdhui+"|"+Math.random().toString(36).slice(2,8);
    await db.upsert("parametres_app",[{cle:"resume_dernier",valeur:jeton}],"cle");
    await new Promise(r=>setTimeout(r,1500));
    const apres=await chargerParamsApp();
    if(apres.resume_dernier!==jeton)return "pris_par_un_autre";
    const r=await envoyerViaEmailJS(cfg,{to_email:cfg.adresse,sujet:resume.sujet,message:resume.message,demandeur:"",chantier:""});
    if(!r.ok){
      try{await db.upsert("parametres_app",[{cle:"resume_dernier",valeur:""}],"cle");}catch(e){/* tant pis */}
      return "echec";
    }
    return "envoye";
  }catch(e){return "erreur";}
  finally{verificationEnCours=false;}
}
