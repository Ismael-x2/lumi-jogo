import cfg from './config.mjs';
import {readFileSync,existsSync} from 'node:fs';
import {indexCatalog,newState,renderPlan,change} from './vestuario.mjs';
import natal from './catalogo_natal.mjs';
const cat=indexCatalog(natal),owned=new Set(natal.map(i=>i.id)),opts={allowTest:true};let n=0,t=0;
for(const pose of cfg.requiredPoses)for(let mask=0;mask<1<<natal.length;mask++){
 const s={...newState(),pose,equipped:Object.fromEntries(natal.filter((_,i)=>mask&(1<<i)).map(i=>[i.slot,i.id]))}; const plan=renderPlan(s,cat,owned,opts);
 for(const l of plan.layers)if(!existsSync(new URL(l.file,import.meta.url))||l.clip&&!existsSync(new URL(l.clip,import.meta.url)))throw Error('Arquivo ausente '+l.file);
 const top=plan.layers.filter(l=>l.member==='membro_integrado'&&l.z>=40&&l.z<=48);if(top.length>1)throw Error('Corpo superior duplicado');
 for(const dest of cfg.requiredPoses){change(s,{type:'pose',pose:dest},cat,owned,opts);t++;} n++;
}
console.log(`${n} planos e ${t} trocas de pose aprovados.`);
