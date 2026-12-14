import {frameIndex} from './dance_v6_referencia.mjs';
export function registerGuardiaoDance(manifest,{enabled=true,assetRoot='',outfitFrames={}}={}){
 if(!enabled)return {...outfitFrames};
 validate(manifest);const p=f=>assetRoot?assetRoot.replace(/\/$/,'')+'/'+f:f;
 const frames=manifest.fullFrames.map(p);return {...outfitFrames,[JSON.stringify([...manifest.fullOutfitIds].sort())]:frames,[JSON.stringify([manifest.legacySetId])]:frames};
}
function validate(m){if(m.baseId!=='base_aprovada_v2'||m.animationId!=='dance_party_v1'||m.frameCount!==16||m.canvas.join(',')!=='1128,1394'||m.fullOutfitIds.length!==8||new Set(m.fullOutfitIds).size!==8)throw Error('Contrato incompatível');}
export function planFrame(m,{equippedIds=[],baseId='base_aprovada_v2',frame=0,assetRoot=''}={}){
 validate(m);if(baseId!==m.baseId||!Number.isInteger(frame)||frame<0||frame>=16)return null;
 const ids=new Set(equippedIds);if(ids.has(m.legacySetId)){if(ids.size!==1)return null;for(const id of m.fullOutfitIds)ids.add(id);ids.delete(m.legacySetId);}
 if([...ids].some(id=>!m.fullOutfitIds.includes(id)))return null;
 const p=f=>assetRoot?assetRoot.replace(/\/$/,'')+'/'+f:f;
 if(ids.size===8)return {base:p(m.fullFrames[frame]),masks:[],layers:[]};
 const plan={base:p(m.baseFrames[frame].file),masks:[],layers:[]};
 for(const id of m.renderOrder){
   if(ids.has(id)){if(m.baseRemovalMasks[id])plan.masks.push(p(m.baseRemovalMasks[id][frame]));
    const item=m.items.find(i=>i.item_id===id);for(const part of item.frames[frame].parts)if(!part.member.startsWith('mao'))plan.layers.push(p(part.file));}
   if(id===m.handOcclusion.after&&m.handOcclusion.whenAny.some(i=>ids.has(i)))plan.layers.push(...m.handOcclusion.frames[frame].map(p));
 }
 return plan;
}
export function planCollectiveFrame(m,{activity,serverNow,equippedIds=[],baseId,assetRoot='',reduceMotion=false}={}){
 if(!activity||activity.action!=='dance'||!Number.isFinite(activity.start)||!Number.isFinite(serverNow)||reduceMotion)return null;
 return planFrame(m,{equippedIds,baseId,assetRoot,frame:frameIndex(serverNow,activity.start,activity.style,16)});
}
// Preload per outfit. Commit only after every frame has loaded. Reuse one cache per distinct outfit.
export async function prepareOutfit(m,options={}){
 const plans=Array.from({length:16},(_,frame)=>planFrame(m,{...options,frame}));if(plans.some(p=>!p))return null;
 const scale=options.cacheScale??0.5;
 if(!Number.isFinite(scale)||scale<=0||scale>1)throw new RangeError('cacheScale deve estar entre 0 e 1');
 const frames=[];
 for(const plan of plans){
   const c=document.createElement('canvas');c.width=Math.round(m.canvas[0]*scale);c.height=Math.round(m.canvas[1]*scale);
   const ctx=c.getContext('2d');ctx.imageSmoothingQuality='high';
   const draw=async(p)=>{
     const i=new Image();i.src=p;await i.decode();ctx.drawImage(i,0,0,c.width,c.height);i.removeAttribute('src');
   };
   await draw(plan.base);ctx.globalCompositeOperation='destination-out';for(const p of plan.masks)await draw(p);
   ctx.globalCompositeOperation='source-over';for(const p of plan.layers)await draw(p);
   frames.push(c);
 }
 return frames;
}
export function drawCollective(ctx,frames,{activity,serverNow,x=0,y=0,width=1128,height=1394,reduceMotion=false}={}){
 if(!frames||!activity||activity.action!=='dance'||!Number.isFinite(activity.start)||!Number.isFinite(serverNow)||reduceMotion)return false;
 const idx=frameIndex(serverNow,activity.start,activity.style,16);ctx.drawImage(frames[idx],x,y,width,height);return true;
}
