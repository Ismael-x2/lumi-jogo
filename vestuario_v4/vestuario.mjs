import cfg from './config.mjs';
export const normalizePose=p=>cfg.aliases[p]||p;
const fail=m=>{throw Error(m)};
const own=(o,k)=>Object.hasOwn(o,k);
const pathOK=p=>typeof p==='string'&&/^[\w./-]+\.png$/i.test(p)&&!p.startsWith('/')&&!p.split('/').includes('..');
const allowed={calcas:'inferior',sapatos:'pes',camisa:'superior',casaco:'superior',rosto:'cabeca',cabelo:'cabeca',chapeu:null,mascara:null,oculos:null,corrente:null,costas:null,acessorios:null};
export const newState=()=>({baseId:cfg.baseId,pose:'neutra',equipped:{},setId:null,revision:0});
export function validateItem(i){
 if(!i||!/^item_[a-z0-9_]+$/.test(i.id)||!own(allowed,i.slot)||!['teste','reconstruir','approved'].includes(i.status)||!i.compatibleBaseModels?.includes(cfg.baseId)||i.anchorProfile!=='v2_536_1392'||!pathOK(i.thumbnail)||!Number.isInteger(i.revision)||i.revision<1)fail('Cadastro inválido');
 if(i.status!=='reconstruir' && i.group!==allowed[i.slot] && !(i.group===null&&['camisa','casaco','cabelo','rosto'].includes(i.slot)))fail('Grupo inválido');
 for(const p of cfg.requiredPoses){const v=i.variants?.[p];if(!v||!Array.isArray(v.parts)||!v.parts.length)fail('Falta variante: '+p);const seen=new Set();for(const l of v.parts){if(!l.member||seen.has(l.member))fail('Membro repetido');seen.add(l.member);if(l.hidden){if(!i.group||l.file)fail('Camada oculta inválida');}else if(!pathOK(l.file)||!Number.isInteger(l.z)||Math.abs(l.z)>100)fail('Camada inválida');}if(i.group&&cfg.groups[i.group].some(m=>!seen.has(m)))fail('Grupo incompleto');if(['duas_maos_bolso','uma_mao_bolso'].includes(p)&&['superior','inferior'].includes(i.group)&&!v.pocketProfile)fail('Perfil de bolso obrigatório');}
 if(i.status==='approved'&&i.visualValidation!==true)fail('Falta aprovação visual');return i;
}
export function indexCatalog(items){let cat=Object.create(null);for(const i of items){validateItem(i);if(own(cat,i.id))fail('ID duplicado');cat[i.id]=i;}return cat;}
const canUse=(i,allowTest)=>i.status==='approved'||(allowTest&&i.status==='teste');
export function listWardrobe(cat,owned,{allowTest=false}={}){return Object.values(cat).filter(i=>owned.has(i.id)&&canUse(i,allowTest)).map(({id,name,slot,thumbnail,status})=>({id,name,slot,thumbnail,status,previewPose:'neutra'}));}
export function checkState(s,cat,owned,{allowTest=false}={}){
 if(s.baseId!==cfg.baseId||!cfg.requiredPoses.includes(s.pose)||!s.equipped||typeof s.equipped!=='object'||Array.isArray(s.equipped))fail('Estado inválido');
 if(s.setId){if(s.setId!==cfg.legacySet.id||!owned.has(s.setId)||Object.keys(s.equipped).length)fail('Conjunto inválido');return true;}
 const groups=new Map(),items=[];for(const [slot,id] of Object.entries(s.equipped)){const i=cat[id];if(!i||i.slot!==slot||!owned.has(id)||!canUse(i,allowTest)||!i.variants[s.pose])fail('Item indisponível ou não aprovado: '+id);items.push(i);if(i.group){if(groups.has(i.group)){const old=groups.get(i.group);if(i.group!=='superior'||!['camisa','casaco'].includes(i.slot)||!['camisa','casaco'].includes(old.slot)||i.slot===old.slot)fail('Duas anatomias na mesma região');if(i.slot==='casaco')groups.set(i.group,i);}else groups.set(i.group,i);}}
 for(const i of items)for(const j of items)if(i!==j&&(i.blocks?.includes(j.id)||i.blocksSlots?.includes(j.slot)||i.variants[s.pose].blocks?.includes(j.id)))fail('Combinação incompatível');
 // Independent combinations: pocketProfile is descriptive, not a collection lock.
 // The selected pose determines every item; future shirts must expose fabric-only inner parts.
 const a=items.find(i=>i.slot==='casaco'), b=items.find(i=>i.slot==='camisa');
 if(a&&b&&a.group==='superior'&&(!b.variants[s.pose].withOuterParts?.length))fail('Camisa sem camada interna independente: adicione withOuterParts para esta pose');
 return true;
}
export function change(s,a,cat,owned,opts={}){let n={...s,equipped:{...s.equipped}};if(a.type==='pose')n.pose=normalizePose(a.pose);else if(a.type==='set'){n.setId=a.id||null;n.equipped={};}else if(a.type==='equip'){if(n.setId){n.equipped=Object.fromEntries(Object.values(cat).filter(i=>i.id.startsWith('item_guardiao_azul_')&&owned.has(i.id)&&canUse(i,opts.allowTest)).map(i=>[i.slot,i.id]));n.setId=null;}const i=cat[a.id];if(!i)fail('Item desconhecido');for(const [slot,id] of Object.entries(n.equipped))if(i.group&&cat[id]?.group===i.group&&!(i.group==='superior'&&['camisa','casaco'].includes(i.slot)&&['camisa','casaco'].includes(slot)&&slot!==i.slot))delete n.equipped[slot];n.equipped[i.slot]=i.id;}else if(a.type==='remove'){if(n.setId){n.equipped=Object.fromEntries(Object.values(cat).filter(i=>i.id.startsWith('item_guardiao_azul_')&&owned.has(i.id)&&canUse(i,opts.allowTest)).map(i=>[i.slot,i.id]));n.setId=null;}delete n.equipped[a.slot];}else fail('Ação inválida');checkState(n,cat,owned,opts);n.revision=(s.revision||0)+1;return n;}
export function renderPlan(s,cat,owned,opts={}){
 checkState(s,cat,owned,opts);let layers=[];
 if(s.setId) layers=[{file:cfg.legacySet.variants[s.pose],z:0}];
 else {
  const items=Object.values(s.equipped).map(id=>cat[id]), replaced=new Set(items.map(i=>i.group).filter(Boolean));
  const slots=['mascara','oculos','chapeu'], ids=['item_guardiao_azul_mascara','item_guardiao_azul_oculos','item_guardiao_azul_bucket'];
  const headItems=items.filter(i=>slots.includes(i.slot)), mask=headItems.reduce((n,i)=>n|(1<<slots.indexOf(i.slot)),0);
  // Integrated heads are safe only when no foreign head/neck accessories need their own ordering.
  const baked=mask!==0 && !replaced.has('cabeca') && headItems.every(i=>i.id===ids[slots.indexOf(i.slot)]&&i.variants[s.pose].integratedHead) && !items.some(i=>['rosto','cabelo','acessorios','corrente'].includes(i.slot));
  if(baked) replaced.add('cabeca');
  if(!replaced.size) layers.push({file:`base/${s.pose}.png`,z:0});
  else for(const [g,z] of Object.entries(cfg.groupZ)) if(!replaced.has(g))layers.push({file:`membros/${s.pose}/${g}.png`,z});
  if(baked)layers.push({file:`cabecas_integradas/${s.pose}/${String(mask).padStart(2,'0')}.png`,z:60,member:'cabeca_integrada'});
  const outer=items.find(i=>i.slot==='casaco'&&i.group==='superior'), inner=items.find(i=>i.slot==='camisa');
  const cachedInner=outer&&inner?outer.variants[s.pose].precomposedInnerById?.[inner.id]:null;
  const cached=Array.isArray(cachedInner?.parts)&&cachedInner.innerRevision===inner?.revision?cachedInner.parts:null;
  for(const i of items){if(baked&&headItems.includes(i))continue;const v=i.variants[s.pose];
   if(cached&&i===inner)continue;
   if(cached&&i===outer){for(const l of cached)layers.push({...l,source:i.id});continue;}
   const parts=i===inner&&outer?v.withOuterParts||[]:i===outer&&inner?v.withInnerIntegratedParts||v.withInnerParts||v.parts:v.integratedParts||v.parts;
   for(const l of parts)if(!l.hidden){const ov=outer?.variants[s.pose];const clipped=i===inner&&ov?.innerClip;layers.push({...l,source:i.id,...(clipped?{clip:ov.innerClip,...(ov.innerLayerMode==='visibleOpeningAbove'?{z:49}:{})}:{})});}
  }
  layers.sort((a,b)=>a.z-b.z||String(a.source||'').localeCompare(String(b.source||'')));
 }
 return {canvas:cfg.canvas,anchor:cfg.anchor,poseId:s.pose,layers};
}
// Migration is a proposal only. Server must verify entitlement and commit atomically.
export function migrationProposal(oldOwned,items){if(!oldOwned.has(cfg.legacySet.id))return [];return items.filter(i=>i.id.startsWith('item_guardiao_azul_')&&i.status==='approved').map(i=>i.id);}
export async function prepareAvatar(plan,loader=loadPNG){
 const b=document.createElement('canvas');[b.width,b.height]=plan.canvas;
 const loaded=await Promise.all(plan.layers.map(async l=>({im:await loader(l.file),mask:l.clip?await loader(l.clip):null})));
 const ctx=b.getContext('2d');const temp=document.createElement('canvas');[temp.width,temp.height]=plan.canvas;const t=temp.getContext('2d');
 for(const {im,mask} of loaded){if(!mask){ctx.drawImage(im,0,0);continue;}t.globalCompositeOperation='source-over';t.clearRect(0,0,temp.width,temp.height);t.drawImage(im,0,0);t.globalCompositeOperation='destination-in';t.drawImage(mask,0,0);t.globalCompositeOperation='source-over';ctx.drawImage(temp,0,0);}return b;
}
export function loadPNG(path){return new Promise((ok,no)=>{const im=new Image();im.onload=()=>im.naturalWidth===cfg.canvas[0]&&im.naturalHeight===cfg.canvas[1]?ok(im):no(Error('Canvas incorreto'));im.onerror=()=>no(Error('PNG ausente: '+path));im.src=path;});}
export function createWardrobe({canvas,catalog,owned,initial=newState(),options={}}){let state=initial,ticket=0;return {getState:()=>structuredClone(state),async apply(a){const t=++ticket,n=a?change(state,a,catalog,owned,options):state;const b=await prepareAvatar(renderPlan(n,catalog,owned,options));if(t!==ticket)return false;canvas.width=b.width;canvas.height=b.height;canvas.getContext('2d').drawImage(b,0,0);state=n;return true;}};}
