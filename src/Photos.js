// Photos des fiches : dépôt par glisser-déposer, petite croix de suppression, suppression en base.
// Partagé par App.js (fiche atelier, fiche chantier, liste atelier) et Chantier.js (liste chantier).
import React, {useState, useRef, useEffect, useContext} from "react";
import {createPortal} from "react-dom";
import {db, SUPA_URL, SUPA_KEY} from "./supabase";
import {LegendesCtx} from "./LegendesPhotos";
import {PREFIXE_LEGENDE, cheminPhoto} from "./legendes";

const ENTETES={apikey:SUPA_KEY,Authorization:"Bearer "+SUPA_KEY};
// commentaires des photos (legendes.js) : rangés avec les valeurs de la fiche ; une suppression ratée n'empêche pas celle de la photo
const tableValeurs=table=>(table==="fiches_chantier_photos"?"fiches_chantier_valeurs":"fiche_valeurs");
async function effacerLegendes(table,ficheId,filtre){
  try{await fetch(SUPA_URL+"/rest/v1/"+tableValeurs(table)+"?fiche_id=eq."+ficheId+"&champ_id="+filtre,{method:"DELETE",headers:ENTETES});}catch(e){/* sans effet */}
}

// vrai sur un ordinateur avec souris (le glisser-déposer n'a pas de sens sur tablette/téléphone)
export function avecSouris(){
  return typeof window!=="undefined"&&!!window.matchMedia&&window.matchMedia("(pointer: fine)").matches;
}

function estImage(f){return /^image\//.test(f.type||"")||/\.(jpe?g|png|webp|gif|heic|heif)$/i.test(f.name||"");}

// Zone de dépôt : renvoie [survol, attributs à poser sur la zone]. onFichiers reçoit la liste des images déposées.
export function useDepotImages(onFichiers){
  const [survol,setSurvol]=useState(false);
  const attrs={
    onDragOver:e=>{
      const types=e.dataTransfer&&e.dataTransfer.types?Array.from(e.dataTransfer.types):[];
      if(types.includes("Files")){e.preventDefault();setSurvol(true);}
    },
    onDragLeave:e=>{if(!e.currentTarget.contains(e.relatedTarget))setSurvol(false);},
    onDrop:e=>{
      e.preventDefault();setSurvol(false);
      const fs=Array.from((e.dataTransfer&&e.dataTransfer.files)||[]).filter(estImage);
      if(fs.length){e.stopPropagation();onFichiers(fs);}
    }
  };
  return [survol,attrs];
}
export const styleDepot=survol=>survol?{outline:"2px dashed #1B4F8A",outlineOffset:2,background:"#EEF4FF"}:{};

// Petite croix en haut à droite d'une vignette (volontairement pas un <button> : sur tablette, les boutons sont agrandis)
export function CroixPhoto({onClick}){
  const agir=e=>{e.stopPropagation();onClick();};
  return <span role="button" tabIndex={0} aria-label="Supprimer la photo" title="Supprimer la photo" onClick={agir}
    onKeyDown={e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();agir(e);}}}
    style={{position:"absolute",top:2,right:2,width:26,height:26,borderRadius:"50%",background:"rgba(0,0,0,0.65)",color:"#fff",fontSize:14,lineHeight:"26px",textAlign:"center",cursor:"pointer",userSelect:"none",zIndex:2}}>✕</span>;
}

// Supprime la photo de la fiche (ligne en base), puis le fichier s'il n'est plus utilisé par aucune ligne.
// ficheId vide = photo pas encore rattachée à une fiche : seul le fichier est concerné.
export async function supprimerPhotoEnBase(p,table,ficheId){
  if(!p||!p.storage_path)return;
  const chemin=encodeURIComponent(p.storage_path);
  if(ficheId){
    const r=await fetch(SUPA_URL+"/rest/v1/"+table+"?fiche_id=eq."+ficheId+"&storage_path=eq."+chemin,{method:"DELETE",headers:ENTETES});
    if(!r.ok)throw new Error("La photo n'a pas pu être retirée de la fiche (connexion ?).");
    await effacerLegendes(table,ficheId,"eq."+encodeURIComponent(PREFIXE_LEGENDE+cheminPhoto(p)));
  }
  const r=await fetch(SUPA_URL+"/rest/v1/"+table+"?select=id&storage_path=eq."+chemin,{headers:ENTETES});
  if(r.ok){
    const reste=await r.json();
    if(Array.isArray(reste)&&reste.length===0)await db.deleteFile(p.storage_path);
  }
}

// Supprime TOUTES les photos d'une fiche : les lignes en base, puis chaque fichier du stockage qui n'est plus utilisé par aucune autre ligne (une fiche dupliquée peut partager un fichier).
// Avant (jusqu'au 02/11/2026), seules les lignes étaient supprimées : les fichiers restaient dans le stockage et l'espace n'était jamais libéré.
// La liste des photos est relue AVANT d'effacer quoi que ce soit ; si la base ne répond pas, rien n'est supprimé. Renvoie {lignes, fichiers}.
export async function supprimerPhotosDeFiche(table,ficheId){
  const r0=await fetch(SUPA_URL+"/rest/v1/"+table+"?select=storage_path&fiche_id=eq."+ficheId,{headers:ENTETES});
  if(!r0.ok)throw new Error("Les photos n'ont pas pu être listées (connexion ?). Rien n'a été supprimé.");
  const lignes=await r0.json();
  if(!Array.isArray(lignes))throw new Error("Les photos n'ont pas pu être listées (connexion ?). Rien n'a été supprimé.");
  const chemins=[...new Set(lignes.map(l=>l.storage_path).filter(Boolean))];
  const r1=await fetch(SUPA_URL+"/rest/v1/"+table+"?fiche_id=eq."+ficheId,{method:"DELETE",headers:ENTETES});
  if(!r1.ok)throw new Error("Les photos n'ont pas pu être retirées de la fiche (connexion ?).");
  // commentaires des seules photos retirées (ceux des photos ajoutées sur la page du rapport restent)
  for(let i=0;i<chemins.length;i+=20)await effacerLegendes(table,ficheId,"in.("+chemins.slice(i,i+20).map(c=>encodeURIComponent('"'+PREFIXE_LEGENDE+cheminPhoto({storage_path:c})+'"')).join(",")+")");
  let fichiers=0;
  for(const chemin of chemins){
    const r=await fetch(SUPA_URL+"/rest/v1/"+table+"?select=id&storage_path=eq."+encodeURIComponent(chemin),{headers:ENTETES});
    if(!r.ok)continue; // doute : on garde le fichier plutôt que de risquer de supprimer une photo encore utilisée
    const reste=await r.json();
    if(Array.isArray(reste)&&reste.length===0){await db.deleteFile(chemin);fichiers++;}
  }
  return {lignes:lignes.length,fichiers};
}

// Photo en grand, par-dessus la page : croix pour fermer (ou Échap, ou un clic à côté), flèches ou glissement du doigt pour passer aux autres.
export function Visionneuse({photos,index,onIndex,onFermer,lecture=false}){
  const departX=useRef(null);
  const n=photos.length;const i=Math.min(index,n-1);const p=photos[i];
  const L=useContext(LegendesCtx); // commentaire de la photo (absent des pages qui n'en ont pas)
  const aller=d=>{if(n>1)onIndex((i+d+n)%n);};
  useEffect(()=>{
    const touche=e=>{if(L&&L.file.length)return; // fenêtre du commentaire ouverte par-dessus : le clavier est pour elle
      if(e.key==="Escape")onFermer();else if(e.key==="ArrowLeft")aller(-1);else if(e.key==="ArrowRight")aller(1);};
    window.addEventListener("keydown",touche);
    return()=>window.removeEventListener("keydown",touche);
  });
  if(!p)return null;
  const rond=(nom,signe,action,place)=><span role="button" tabIndex={0} aria-label={nom} title={nom}
    onClick={e=>{e.stopPropagation();action();}} onKeyDown={e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();action();}}}
    style={{position:"absolute",width:46,height:46,borderRadius:"50%",background:"rgba(0,0,0,0.6)",border:"1.5px solid rgba(255,255,255,0.8)",boxSizing:"border-box",color:"#fff",fontSize:22,lineHeight:"42px",textAlign:"center",cursor:"pointer",userSelect:"none",...place}}>{signe}</span>;
  return createPortal(
    <div role="dialog" aria-label="Photo en grand" onClick={e=>{e.stopPropagation();onFermer();}}
      onTouchStart={e=>{departX.current=e.touches.length===1?e.touches[0].clientX:null;}}
      onTouchEnd={e=>{const d=departX.current===null?0:e.changedTouches[0].clientX-departX.current;departX.current=null;if(Math.abs(d)>60)aller(d<0?1:-1);}}
      style={{position:"fixed",inset:0,background:"rgba(0,0,0,0.96)",zIndex:1000,display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",padding:"66px 8px 16px",boxSizing:"border-box"}}>
      <img src={p.url} alt={p.categorie_nom||""} onClick={e=>e.stopPropagation()} style={{maxWidth:"100%",maxHeight:"calc(100% - "+(L?"110px":"34px")+")",minHeight:0,objectFit:"contain",borderRadius:8}}/>
      <p style={{color:"#fff",margin:"10px 0 0",fontSize:13,textAlign:"center"}}>{p.categorie_nom||p.nom_fichier||"Photo"}{n>1?" · "+(i+1)+" / "+n:""}</p>
      {L&&L.de(p)&&<p style={{color:"#fff",margin:"4px 0 0",fontSize:15,textAlign:"center",whiteSpace:"pre-wrap",overflowWrap:"anywhere",maxWidth:700,maxHeight:"20vh",overflowY:"auto"}}>💬 {L.de(p)}</p>}
      {L&&!lecture&&<button type="button" onClick={e=>{e.stopPropagation();L.demander(p,true);}} style={{marginTop:8,minHeight:40,padding:"8px 14px",borderRadius:8,border:"1.5px solid rgba(255,255,255,0.8)",background:"rgba(0,0,0,0.6)",color:"#fff",fontSize:13,fontWeight:600,cursor:"pointer"}}>{L.de(p)?"✏️ Modifier le commentaire":"💬 Ajouter un commentaire"}</button>}
      {rond("Fermer la photo","✕",onFermer,{top:"calc(env(safe-area-inset-top, 0px) + 10px)",right:10})}
      {n>1&&rond("Photo précédente","‹",()=>aller(-1),{left:8,top:"50%",marginTop:-23})}
      {n>1&&rond("Photo suivante","›",()=>aller(1),{right:8,top:"50%",marginTop:-23})}
    </div>,document.body);
}

// Bandeau de confirmation affiché sous les vignettes
export function ConfirmerSuppressionPhoto({photo,occupe,onConfirmer,onAnnuler,styleBouton,styleBoutonDanger}){
  if(!photo)return null;
  return <div style={{background:"#FFF5F5",border:"1px solid #D73A49",borderRadius:6,padding:"8px 10px",margin:"6px 0",display:"flex",alignItems:"center",gap:8,flexWrap:"wrap"}}>
    <span style={{fontSize:12,color:"#D73A49",flex:1,minWidth:150}}>Supprimer la photo « {photo.categorie_nom||photo.nom_fichier||"sans nom"} » ?</span>
    <button type="button" onClick={onConfirmer} disabled={occupe} style={{...styleBoutonDanger,fontSize:12,padding:"4px 10px"}}>{occupe?"…":"🗑 Supprimer"}</button>
    <button type="button" onClick={onAnnuler} disabled={occupe} style={{...styleBouton,fontSize:12,padding:"4px 10px"}}>Annuler</button>
  </div>;
}

// ── Quatre façons d'ajouter une photo, partout : choisir un fichier, prendre une photo, glisser-déposer, coller ─────────────
// Le collage (Ctrl+V) va à la dernière zone survolée ou cliquée ; il est ignoré quand on tape dans un champ de texte.
let zoneActive=null;let ecouteColler=false;
function surColler(e){
  const t=e.target;
  if(t&&(t.isContentEditable||/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName||"")))return;
  const fs=Array.from((e.clipboardData&&e.clipboardData.files)||[]).filter(estImage);
  if(fs.length&&zoneActive){e.preventDefault();zoneActive(fs);}
}
const STYLE_BTN={border:"1.5px solid #1B4F8A",background:"#fff",color:"#1B4F8A",borderRadius:6,fontWeight:600,cursor:"pointer"};
export function SourcesPhoto({onFichiers,occupe=false,multiple=true,petit=false,gros=false,etiquetteFichier,styleBouton}){
  const fichierRef=useRef(null);const cameraRef=useRef(null);
  const [msg,setMsg]=useState("");
  const donner=fs=>{const l=(multiple?fs:fs.slice(0,1)).filter(estImage);if(l.length)onFichiers(l);};
  const donnerRef=useRef(donner);donnerRef.current=donner;
  const moiRef=useRef(fs=>donnerRef.current(fs)); // fonction stable : identifie cette zone pour le collage
  const [survol,zoneProps]=useDepotImages(fs=>donner(fs));
  useEffect(()=>{
    if(!ecouteColler){document.addEventListener("paste",surColler);ecouteColler=true;}
    const moi=moiRef.current;
    return()=>{if(zoneActive===moi)zoneActive=null;};
  },[]);
  const armer=()=>{zoneActive=moiRef.current;};
  const souris=avecSouris();
  function choisi(e){const fs=Array.from(e.target.files||[]);e.target.value="";if(fs.length){setMsg("");donner(fs);}}
  async function collerBouton(){
    setMsg("");
    try{
      if(!navigator.clipboard||!navigator.clipboard.read)throw new Error("indisponible");
      const items=await navigator.clipboard.read();const fichiers=[];
      for(const it of items){const t=it.types.find(x=>x.indexOf("image/")===0);if(t){const b=await it.getType(t);fichiers.push(new File([b],"photo-collee-"+Date.now()+"."+(t.split("/")[1]||"png"),{type:t}));}}
      if(!fichiers.length){setMsg("Aucune image copiée : copiez d'abord une photo, puis recliquez sur Coller.");return;}
      donner(fichiers);
    }catch(err){setMsg("Collage direct impossible ici : cliquez dans ce cadre puis faites Ctrl+V.");}
  }
  const bouton={...STYLE_BTN,...(styleBouton||{}),fontSize:petit?11:13,padding:petit?"4px 9px":"9px 14px",minHeight:petit?0:44,opacity:occupe?0.6:1};
  return(<div {...zoneProps} onMouseEnter={armer} onFocus={armer} onClick={armer} tabIndex={-1}
    style={{display:"flex",flexDirection:"column",gap:6,alignItems:petit?"center":"flex-start",padding:petit?2:0,outline:survol?"2px dashed #1B4F8A":"none",outlineOffset:2,background:survol?"#EEF4FF":"transparent",borderRadius:6}}>
    <div style={{display:"flex",gap:6,flexWrap:"wrap",justifyContent:petit?"center":"flex-start"}}>
      {gros
        ?<button type="button" disabled={occupe} onClick={()=>fichierRef.current&&fichierRef.current.click()} aria-label="Ajouter une photo" style={{...bouton,width:92,height:92,minHeight:92,padding:0,borderStyle:"dashed",display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",gap:2}}><span style={{fontSize:40,lineHeight:1,fontWeight:400}}>{occupe?"⏳":"+"}</span><span style={{fontSize:11}}>Ajouter</span></button>
        :<button type="button" disabled={occupe} onClick={()=>fichierRef.current&&fichierRef.current.click()} style={bouton}>{occupe?"⏳ Envoi…":(etiquetteFichier||(petit?"📁 Fichier":"📁 Choisir un fichier"))}</button>}
      <button type="button" disabled={occupe} onClick={()=>cameraRef.current&&cameraRef.current.click()} style={bouton}>{petit?"📷 Photo":"📷 Prendre une photo"}</button>
      {souris&&<button type="button" disabled={occupe} onClick={collerBouton} style={bouton} title="Coller une image copiée (ou Ctrl+V)">📋 Coller</button>}
    </div>
    {souris&&!petit&&<span style={{fontSize:10.5,color:"#9CA3AF"}}>ou glissez-déposez la photo ici · Ctrl+V pour coller</span>}
    {msg&&<span style={{fontSize:11,color:"#D73A49"}}>{msg}</span>}
    <input ref={fichierRef} type="file" accept="image/*" multiple={multiple} onChange={choisi} style={{display:"none"}}/>
    <input ref={cameraRef} type="file" accept="image/*" capture="environment" onChange={choisi} style={{display:"none"}}/>
  </div>);
}
