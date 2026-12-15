// Card universal: use an already composited transparent avatar canvas (V5.2).
// No changes to game sprites, gameplay coordinates or clothing.
const boundsCache = new WeakMap();
function alphaBounds(src){
 let b=boundsCache.get(src);if(b)return b;
 const w=src.width,h=src.height,c=document.createElement('canvas');c.width=w;c.height=h;const ctx=c.getContext('2d',{willReadFrequently:true});ctx.drawImage(src,0,0);const a=ctx.getImageData(0,0,w,h).data;let x0=w,y0=h,x1=-1,y1=-1;
 for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(a[(y*w+x)*4+3]>24){x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);}
 b=x1<0?{x:0,y:0,w,h}:{x:x0,y:y0,w:x1-x0+1,h:y1-y0+1};boundsCache.set(src,b);return b;
}
export function invalidateCardAvatar(src){boundsCache.delete(src);}
export function drawCharacterCard(canvas,src,{accent='#cf3152',reflection=.32,glow=.55,dpr=Math.min(window.devicePixelRatio||1,2),width=canvas.clientWidth||360,height=canvas.clientHeight||500}={}){
 const w=Math.max(1,Math.round(width*dpr)),h=Math.max(1,Math.round(height*dpr));if(canvas.width!==w)canvas.width=w;if(canvas.height!==h)canvas.height=h;
 const ctx=canvas.getContext('2d');ctx.clearRect(0,0,w,h);let bg=ctx.createLinearGradient(0,0,w,h);bg.addColorStop(0,'#26172e');bg.addColorStop(1,'#0e0c18');ctx.fillStyle=bg;ctx.fillRect(0,0,w,h);
 const b=alphaBounds(src),floor=h*.83,sc=Math.min(w*.72/b.w,h*.75/b.h),sw=b.w*sc,sh=b.h*sc,x=(w-sw)/2,y=floor-sh;
 const halo=ctx.createRadialGradient(w*.5,h*.38,0,w*.5,h*.38,h*.55);halo.addColorStop(0,accent);halo.addColorStop(.48,accent);halo.addColorStop(1,'transparent');ctx.save();ctx.globalAlpha=glow*.48;ctx.fillStyle=halo;ctx.fillRect(0,0,w,h);ctx.restore();
 // silhouette light, never covers the face because the normal avatar is painted afterwards
 const lit=document.createElement('canvas');lit.width=w;lit.height=h;const lc=lit.getContext('2d');lc.drawImage(src,b.x,b.y,b.w,b.h,x,y,sw,sh);lc.globalCompositeOperation='source-in';lc.fillStyle=accent;lc.fillRect(0,0,w,h);ctx.save();ctx.globalAlpha=glow;ctx.filter=`blur(${Math.max(2,w*.019)}px)`;ctx.drawImage(lit,0,0);ctx.restore();
 // floor light and mirror: vertical compression, progressive transparency, subtle blur
 ctx.save();ctx.translate(w*.5,floor);ctx.scale(1,.24);let floorGlow=ctx.createRadialGradient(0,0,0,0,0,w*.46);floorGlow.addColorStop(0,accent);floorGlow.addColorStop(1,'transparent');ctx.globalAlpha=.32;ctx.fillStyle=floorGlow;ctx.fillRect(-w,-w,w*2,w*2);ctx.restore();
 const mir=document.createElement('canvas');mir.width=w;mir.height=h;const mc=mir.getContext('2d');const rh=sh*.26;
 mc.save();mc.translate(0,floor);mc.scale(1,-1);mc.drawImage(src,b.x,b.y,b.w,b.h,x,-rh,sw,rh);mc.restore();mc.globalCompositeOperation='destination-in';let fade=mc.createLinearGradient(0,floor,0,floor+rh);fade.addColorStop(0,`rgba(0,0,0,${Math.max(0,Math.min(1,reflection))})`);fade.addColorStop(.42,'rgba(0,0,0,0.09)');fade.addColorStop(1,'transparent');mc.fillStyle=fade;mc.fillRect(0,0,w,h);ctx.save();ctx.filter=`blur(${Math.max(1,w*.003)}px)`;ctx.drawImage(mir,0,0);ctx.restore();
 ctx.drawImage(src,b.x,b.y,b.w,b.h,x,y,sw,sh);return {x,y,width:sw,height:sh,floor};
}
