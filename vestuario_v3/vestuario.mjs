import cfg from './config.mjs';
export const normalizePose = p => cfg.aliases[p] || p;
export const newState=()=>({baseId:cfg.baseId,pose:'neutra',equipped:{},revision:0});
const fail=m=>{throw new Error(m)};
const own=(obj,k)=>Object.hasOwn(obj,k);
const validPath=p=>typeof p==='string' && /^[\w./-]+\.png$/i.test(p) && !p.startsWith('/') && !p.split('/').includes('..');
const allowed={camisa:['superior'],casaco:['superior'],calcas:['inferior'],sapatos:['pes'],cabelo:['cabeca'],rosto:['cabeca'],chapeu:['cabeca',null],acessorios:[null],costas:[null]};
export function validateItem(item){
 if(!item || !/^item_[a-z0-9_]+$/.test(item.id||'') || !own(allowed,item.slot)||!item.name||!Number.isInteger(item.revision)||item.revision<1||!['pending','approved'].includes(item.status)||!item.compatibleBaseModels?.includes(cfg.baseId)||!validPath(item.thumbnail))fail('Cadastro de item inválido');
 if(!allowed[item.slot].includes(item.group))fail('Grupo incompatível com a categoria');
 const v=item.variants;if(!v||!Object.keys(v).length||!v.neutra)fail('Variante neutra obrigatória');
 if(item.status==='approved' && cfg.requiredPoses.some(p=>!own(v,p)))fail('Falta variante de uma pose oficial');
 for(const [p,variant] of Object.entries(v)){
  if(!own(cfg.poses,p)||!variant||!Array.isArray(variant.parts)||!variant.parts.length)fail('Variante inválida: '+p);
  if(cfg.poses[p].pocket&&['superior','inferior'].includes(item.group)&&!variant.pocketProfile)fail('Declare o perfil de encaixe do bolso');
  const seen=new Set();for(const l of variant.parts){
   if(!l||typeof l.member!=='string'||seen.has(l.member))fail('Membro inválido ou duplicado');seen.add(l.member);
   if(l.hidden===true){if(l.file!=null||!item.group)fail('Membro oculto inválido');continue;}
   if(!validPath(l.file)||!Number.isInteger(l.z)||l.z < -100||l.z>100)fail('Camada inválida');
  }
  if(item.group && (seen.size!==cfg.groups[item.group].length||cfg.groups[item.group].some(m=>!seen.has(m))))fail('Declare todos os membros do grupo, inclusive os ocultos');
 }
 return item;
}
export function indexCatalog(items){const out=Object.create(null);for(const i of items){validateItem(i);if(own(out,i.id))fail('ID duplicado: '+i.id);out[i.id]=i;}return out;}
export function listWardrobe(cat,owned,slot){return Object.values(cat).filter(i=>i.status==='approved'&&owned.has(i.id)&&(!slot||i.slot===slot)).map(i=>({id:i.id,name:i.name,slot:i.slot,thumbnail:i.thumbnail,previewPose:'neutra'}));}
export function checkState(s,cat,owned,{allowPending=false}={}){
 if(!s||s.baseId!==cfg.baseId||!own(cfg.poses,s.pose)||!s.equipped||typeof s.equipped!=='object'||Array.isArray(s.equipped))fail('Estado inválido');
 const groups=new Map();for(const [slot,id] of Object.entries(s.equipped)){
  const i=cat[id];if(!i||i.slot!==slot||!owned.has(id))fail('Item não pertence ao jogador ou slot incorreto');validateItem(i);
  if(!allowPending&&i.status!=='approved')fail('Item não aprovado');if(!i.variants[s.pose])fail('Item sem variante para a pose: '+i.name);
  if(i.group){if(groups.has(i.group))fail('Duas peças substituem a mesma região');groups.set(i.group,i);}
 }
 if(cfg.poses[s.pose].pocket){const profile=g=>groups.get(g)?.variants[s.pose].pocketProfile||'v2_pocket_standard';if(profile('superior')!==profile('inferior'))fail('Perfis de bolso incompatíveis');}
 return true;
}
export function change(s,a,cat,owned,opts){
 const next={...s,equipped:{...s.equipped}};
 if(a.type==='pose')next.pose=normalizePose(a.pose);
 else if(a.type==='equip'){
  const i=cat[a.id];if(!i)fail('Item desconhecido');
  // A nova peça ocupa o grupo inteiro; evita duas peles/membros sobrepostos.
  for(const [slot,id] of Object.entries(next.equipped))if(i.group&&cat[id]?.group===i.group)delete next.equipped[slot];
  next.equipped[i.slot]=i.id;
 }else if(a.type==='remove'){if(!cfg.slots.includes(a.slot))fail('Slot inválido');delete next.equipped[a.slot];}
 else fail('Ação inválida');checkState(next,cat,owned,opts);next.revision=(s.revision||0)+1;return next;
}
export function renderPlan(s,cat,owned,opts){
 checkState(s,cat,owned,opts);const pose=cfg.poses[s.pose],items=Object.values(s.equipped).map(id=>cat[id]),replaced=new Set(items.map(i=>i.group).filter(Boolean));
 const layers=replaced.size?Object.entries(pose.groups).filter(([g])=>!replaced.has(g)).map(([g,file])=>({file,z:cfg.groupZ[g],source:'base',group:g})):[{file:pose.file,z:0,source:'base'}];
 // Overlays without replacements: negative Z is behind the original; positive Z in front.
 for(const i of items)for(const p of i.variants[s.pose].parts)if(!p.hidden)layers.push({...p,source:i.id,group:i.group});
 layers.sort((a,b)=>a.z-b.z || a.source.localeCompare(b.source));
 return {baseId:s.baseId,poseId:s.pose,canvas:cfg.canvas,anchor:cfg.anchor,replaced:[...replaced],layers};
}
const cache=new Map();
export function loadPNG(path){if(!cache.has(path))cache.set(path,new Promise((res,rej)=>{const im=new Image();im.onload=()=>im.naturalWidth===cfg.canvas[0]&&im.naturalHeight===cfg.canvas[1]?res(im):rej(Error('Canvas incorreto: '+path));im.onerror=()=>rej(Error('PNG não encontrado: '+path));im.src=path;}).catch(e=>{cache.delete(path);throw e;}));return cache.get(path);}
export async function prepareAvatar(plan,loader=loadPNG){const c=document.createElement('canvas');[c.width,c.height]=plan.canvas;const imgs=await Promise.all(plan.layers.map(l=>loader(l.file)));const ctx=c.getContext('2d');imgs.forEach(im=>ctx.drawImage(im,0,0));return c;}
export function commitAvatar(canvas,buffer){canvas.width=buffer.width;canvas.height=buffer.height;canvas.getContext('2d').drawImage(buffer,0,0);}
export async function drawAvatar(canvas,plan,loader=loadPNG){const b=await prepareAvatar(plan,loader);commitAvatar(canvas,b);}
export function createWardrobe({canvas,catalog,owned,initial=newState(),loader=loadPNG,options={}}){
 let committed=initial,seq=0;checkState(initial,catalog,owned,options);
 return {getState:()=>JSON.parse(JSON.stringify(committed)),async apply(action){const ticket=++seq;const next=action?change(committed,action,catalog,owned,options):committed;const buf=await prepareAvatar(renderPlan(next,catalog,owned,options),loader);if(ticket!==seq)return {applied:false,reason:'superseded'};commitAvatar(canvas,buf);committed=next;return {applied:true,state:JSON.parse(JSON.stringify(committed))};}};
}
