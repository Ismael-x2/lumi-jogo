// Pure animation timing, shared by all clients; use authoritative server clock.
export const DANCE_ID='dance_party_v1';
export const PERIODS=Object.freeze({suave:2400,eletronica:1280,livre:1600});
export const BASE_FRAMES=Object.freeze(Array.from({length:16},(_,i)=>`assets/danca/frame_${String(i+1).padStart(2,'0')}.png`));
export function frameIndex(now,start,style='livre',count=16){
 if(!Number.isFinite(now)||!Number.isFinite(start)||!Number.isInteger(count)||count<1) throw new TypeError('Tempo ou número de quadros inválido');
 const period=PERIODS[style]??PERIODS.livre;
 return Math.floor((Math.max(0,now-start)%period)*count/period);
}
// Full outfit animation must be registered for the exact equipped composition.
// Never replace a dressed character with bare base as a fallback.
export function resolveDanceFrames({baseId='base_aprovada_v2',equippedIds=[],outfitFrames={}}={}){
 if(baseId!=='base_aprovada_v2')return null;
 if(!equippedIds.length)return BASE_FRAMES;
 const key=JSON.stringify([...equippedIds].sort());const f=outfitFrames[key];
 return Array.isArray(f)&&f.length===16&&f.every(p=>typeof p==='string'&&p.length>0)?f:null;
}
export function danceFrame(activity,serverNow,frames,reduceMotion=false){
 if(!activity||!['dance','pair'].includes(activity.action)||!frames||!Number.isFinite(activity.start)||reduceMotion)return null;
 return frames[frameIndex(serverNow,activity.start,activity.style,frames.length)];
}
export async function preloadDance(frames=BASE_FRAMES){
 return Promise.all(frames.map(src=>new Promise((resolve,reject)=>{const img=new Image();img.onload=()=>resolve(img);img.onerror=()=>reject(new Error(`Não carregou ${src}`));img.src=src;})));
}
