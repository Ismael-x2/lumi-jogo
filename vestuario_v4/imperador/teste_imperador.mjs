import cfg from './config.mjs';
import {readFileSync,existsSync} from 'node:fs';
import {indexCatalog,newState,renderPlan,change} from './vestuario.mjs';
import items from './catalogo_imperador.mjs';
const cat=indexCatalog(items),owned=new Set(items.map(i=>i.id)),opts={allowTest:true};let n=0,t=0;
for(const pose of cfg.requiredPoses)for(let mask=0;mask<1<<items.length;mask++){
 const s={...newState(),pose,equipped:Object.fromEntries(items.filter((_,i)=>mask&(1<<i)).map(i=>[i.slot,i.id]))};const plan=renderPlan(s,cat,owned,opts);
 for(const l of plan.layers)if(!existsSync(new URL(l.file,import.meta.url))||l.clip&&!existsSync(new URL(l.clip,import.meta.url)))throw Error('Arquivo ausente '+l.file);
 const top=plan.layers.filter(l=>l.member==='membro_integrado'&&l.z>=40&&l.z<=48);if(top.length>1)throw Error('Corpo superior duplicado');
 for(const dest of cfg.requiredPoses){change(s,{type:'pose',pose:dest},cat,owned,opts);t++;}n++;
}
console.log(`${n} planos e ${t} trocas de pose aprovados.`);
// Cross-collection checks use the existing catalogs, not new copies of their assets.
const others=process.argv.slice(2).flatMap(f=>JSON.parse(readFileSync(f)));const map=new Map([...others,...items].map(i=>[i.id,i]));const all=[...map.values()];const cc=indexCatalog(all), oo=new Set(all.map(i=>i.id));let mixed=0;
for(const p of cfg.requiredPoses)for(const a of all.filter(i=>i.slot==='casaco'))for(const b of all.filter(i=>i.slot==='camisa')){const plan=renderPlan({...newState(),pose:p,equipped:{casaco:a.id,camisa:b.id}},cc,oo,opts);if(!plan.layers.some(l=>l.source===a.id))throw Error('Casaco ausente');mixed++;}
console.log(`${mixed} pares camisa/casaco nas quatro poses (lógica).`);
