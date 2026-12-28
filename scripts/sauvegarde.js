// Sauvegarde (LECTURE SEULE) de toutes les tables de la base Supabase dans des fichiers JSON, un dossier daté par sauvegarde.
// À lancer : node scripts/sauvegarde.js                 → crée « ../sauvegardes-pmv/AAAA-MM-JJ_HHMM » (hors du dépôt, jamais envoyé sur GitHub)
//            node scripts/sauvegarde.js --compter        → compte seulement les lignes de chaque table (n'écrit aucun fichier)
//            node scripts/sauvegarde.js --dest D:\NAS\PMV   → autre dossier de destination (un sous-dossier daté y est créé)
//            node scripts/sauvegarde.js --garder 30      → ne garde que les 30 sauvegardes les plus récentes du dossier de destination
//            node scripts/sauvegarde.js --photos         → copie aussi les fichiers photos (les nouveaux seulement) dans <destination>/photos
//            node scripts/sauvegarde.js --auto           → passage automatique : note le résultat dans ~/pmv-copie.log et affiche un message si ça échoue
//            node scripts/sauvegarde.js --une-fois-par-jour → ne fait rien si la copie du jour (base et photos) a déjà réussi (tâche relancée au réveil du PC)
// Récupérer une fiche supprimée ou écrasée : scripts/recuperer.js.
// N'écrit jamais dans la base. Depuis la fermeture de la base (13/11/2026) il faut être connecté : lancer une fois « node scripts/connexion.js » (identifiant + mot de passe saisis au clavier, jamais écrits dans un fichier). Sans --photos, les fichiers photos ne sont pas copiés : seule leur liste (table fiche_photos) l'est.
// ATTENTION : les fichiers contiennent des données clients (noms, contacts, prix) : les ranger comme la base elle-même.
const fs=require("fs");
const path=require("path");
const connexion=require("./connexion");
const os=require("os");
const {copierPhotos}=require("./copie-photos");

const src=fs.readFileSync(path.join(__dirname,"..","src","supabase.js"),"utf8");
const URL_=(src.match(/SUPA_URL\s*=\s*"([^"]+)"/)||[])[1];
const KEY=(src.match(/SUPA_KEY\s*=\s*"([^"]+)"/)||[])[1];
if(!URL_||!KEY){console.error("Impossible de lire SUPA_URL / SUPA_KEY dans src/supabase.js");process.exit(1);}

// toutes les tables utilisées par l'appli (relevées dans le code le 28/10/2026, « non_conformites » ajoutée le 21/12/2026) ; une table absente est signalée, pas bloquante.
// Toute nouvelle table de l'appli doit être ajoutée ici, sinon elle n'est pas sauvegardée.
const TABLES=["fiches","fiche_valeurs","fiche_photos","fiche_historique","fiches_chantier","fiches_chantier_valeurs","fiches_chantier_photos","clients","techniciens","categories_photos",
  "parametres_app","stock_articles","stock_mouvements","stock_codes","rail_stock","demandes_materiel","suivi_pieces","suivi_devis","suivi_rdv","suivi_prospects","calendriers",
  "carnet_contacts","commandes_fournisseurs","fournisseurs_commandes","commandes_modeles","non_conformites"];

const args=process.argv.slice(2);
const option=nom=>{const i=args.indexOf(nom);return i>=0?args[i+1]:null;};
const compterSeulement=args.includes("--compter");
const racineDepot=path.resolve(__dirname,"..");
const parent=path.resolve(option("--dest")||path.join(racineDepot,"..","sauvegardes-pmv"));
const garder=parseInt(option("--garder"),10);
const avecPhotos=args.includes("--photos"),auto=args.includes("--auto");
const CONFIG=process.env.PMV_COPIE_CONFIG||path.join(os.homedir(),".pmv-copie.json");
const JOURNAL=process.env.PMV_COPIE_JOURNAL||path.join(os.homedir(),"pmv-copie.log");
// passage automatique : personne ne regarde l'écran, on note dans le journal et on affiche un message en cas de problème
function noter(texte,alerte){
  if(!auto)return;
  const d=new Date();
  try{fs.appendFileSync(JOURNAL,d.toLocaleDateString("fr-FR")+" "+d.toLocaleTimeString("fr-FR")+" "+texte+"\n");}catch(e){/* journal inaccessible */}
  if(alerte&&!process.env.PMV_SANS_ALERTE)require("child_process").spawnSync("msg.exe",["*","/TIME:86400","Atelier PMV - copie de la base : "+texte],{timeout:15000});
}
if(!compterSeulement&&(parent===racineDepot||parent.startsWith(racineDepot+path.sep))){console.error("Le dossier de destination ne doit pas être dans le dépôt du projet (données clients) : "+parent);process.exit(1);}

let JETON=null; // jeton de la connexion de ce PC (scripts/connexion.js), pris au démarrage
const entetes=extra=>({apikey:KEY,Authorization:"Bearer "+JETON,...(extra||{})});
const ordres={parametres_app:"cle"};
async function demander(table,from,to,compter){
  const lire=ordre=>fetch(URL_+"/rest/v1/"+table+"?select=*"+(ordre?"&order="+ordre:""),{headers:entetes({Range:from+"-"+to,"Range-Unit":"items",...(compter?{Prefer:"count=exact"}:{})})});
  const ordre=table in ordres?ordres[table]:"id";
  let r=await lire(ordre);
  if(r.status===400&&ordre){const t=await r.clone().json().catch(()=>({}));if(t&&t.code==="42703"){ordres[table]="";r=await lire("");}} // table sans cette colonne
  if(r.status===404||r.status===400){const t=await r.json().catch(()=>({}));if(t&&t.code==="PGRST205")return {absente:true};}
  if(!r.ok&&r.status!==206)throw new Error(table+" : lecture impossible (HTTP "+r.status+")");
  const rows=await r.json();
  const cr=r.headers.get("content-range")||"";const total=parseInt((cr.split("/")[1]||""),10);
  return {rows:Array.isArray(rows)?rows:[],total:isNaN(total)?null:total};
}
async function toutLire(table){
  const tout=[];
  for(let debut=0;;debut+=1000){
    const p=await demander(table,debut,debut+999,false);
    if(p.absente)return {absente:true};
    tout.push(...p.rows);
    if(p.rows.length<1000)break;
  }
  return {rows:tout};
}
const horodatage=()=>{const d=new Date();const z=n=>String(n).padStart(2,"0");return d.getFullYear()+"-"+z(d.getMonth()+1)+"-"+z(d.getDate())+"_"+z(d.getHours())+z(d.getMinutes());};

const aujourdhui=()=>new Date().toLocaleDateString("fr-FR");
(async()=>{
  if(args.includes("--une-fois-par-jour")){
    try{const c=JSON.parse(fs.readFileSync(CONFIG,"utf8"));if(c.reussie===aujourdhui()&&c.dest===parent){console.log("Copie du jour déjà faite.");return;}}catch(e){/* jamais copié */}
  }
  JETON=await connexion.jeton();
  if(compterSeulement){
    console.log("Lignes par table (comptage seul, rien n'est écrit) :");
    let total=0,absentes=0;
    for(const t of TABLES){
      const p=await demander(t,0,0,true);
      if(p.absente){console.log("  "+t.padEnd(26)+"absente de la base");absentes++;continue;}
      console.log("  "+t.padEnd(26)+String(p.total==null?"?":p.total).padStart(7));total+=p.total||0;
    }
    console.log("Total : "+total+" lignes"+(absentes?" ("+absentes+" table(s) absente(s))":""));
    return;
  }
  const dossier=path.join(parent,horodatage());
  fs.mkdirSync(dossier,{recursive:true});
  const manifeste={date:new Date().toISOString(),base:URL_,tables:{}};
  let total=0;
  for(const t of TABLES){
    const r=await toutLire(t);
    if(r.absente){manifeste.tables[t]={statut:"absente"};console.log("  "+t.padEnd(26)+"absente de la base");continue;}
    fs.writeFileSync(path.join(dossier,t+".json"),JSON.stringify(r.rows));
    manifeste.tables[t]={statut:"ok",lignes:r.rows.length};total+=r.rows.length;
    console.log("  "+t.padEnd(26)+String(r.rows.length).padStart(7));
  }
  fs.writeFileSync(path.join(dossier,"_manifeste.json"),JSON.stringify(manifeste,null,2));
  console.log("Sauvegarde terminée : "+total+" lignes dans "+dossier);
  // les copies complètes (avec leur manifeste), de la plus récente à la plus ancienne
  const completes=()=>fs.readdirSync(parent).filter(n=>/^\d{4}-\d{2}-\d{2}_\d{4}$/.test(n)&&fs.existsSync(path.join(parent,n,"_manifeste.json"))).sort().reverse();
  const lignesDe=n=>{try{return Object.values(JSON.parse(fs.readFileSync(path.join(parent,n,"_manifeste.json"),"utf8")).tables).reduce((s,x)=>s+(x.lignes||0),0);}catch(e){return 0;}};
  const avant=completes().find(n=>n!==path.basename(dossier));
  // base qui se vide brusquement : on le signale et on ne supprime aucune ancienne copie
  const chute=!!avant&&total<lignesDe(avant)*0.7;
  if(chute){const m="ATTENTION : "+total+" lignes au lieu de "+lignesDe(avant)+" à la copie précédente. Des données ont peut-être été effacées ; les anciennes copies sont gardées.";console.log(m);noter(m,true);}
  else if(garder>0){
    completes().slice(garder).forEach(n=>{fs.rmSync(path.join(parent,n),{recursive:true,force:true});console.log("Ancienne sauvegarde supprimée : "+n);});
  }
  let photos="";
  if(avecPhotos){
    const p=await copierPhotos({url:URL_,entetes:entetes(),dest:parent});
    photos=", photos : "+p.nouvelles+" nouvelle(s) sur "+p.total;
    console.log("Photos : "+p.nouvelles+" copiée(s), "+p.total+" dans le stockage.");
    fs.writeFileSync(CONFIG,JSON.stringify({dest:parent,date:new Date().toISOString(),...(p.echecs.length?{}:{reussie:aujourdhui()})}));
    if(p.echecs.length){p.echecs.slice(0,10).forEach(e=>console.log("  échec : "+e));throw new Error(p.echecs.length+" photo(s) non copiée(s), dont "+p.echecs[0]);}
  }
  noter("OK : "+total+" lignes"+photos,false);
})().catch(e=>{console.error("Erreur : "+e.message);noter("ÉCHEC : "+e.message,true);process.exit(1);});
