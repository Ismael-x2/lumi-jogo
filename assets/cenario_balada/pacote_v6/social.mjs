// Núcleo puro: execute no servidor, em transação por planeta. Contexto obtido da sessão autenticada.
export const seats=['s1','s2','s3','s4','s5','s6'];
export const initialSocial=()=>({revision:0,collective:null,activities:{},invites:[],vip:[],requests:[],effects:{mode:'festa',color:'original',speed:1,fog:0},confetti:null});
export function socialTransition(s,c,a){
 const {actorId:u,ownerId,djId,presentIds,now=0,allowedTrackIds=[]}=c;
 const deny=()=>{throw Error('Ação não autorizada ou indisponível')};
 if(!presentIds.includes(u))deny();
 const n=structuredClone(s); const dj=u===djId, owner=u===ownerId;
 const get=id=>n.activities[id]??{action:'idle',glass:false};
 const set=(id,v)=>n.activities[id]={...get(id),...v};
 const stop=id=>{const p=get(id).partner;set(id,{action:'idle',seat:null,partner:null,style:null,start:null});if(p&&get(p).partner===id)set(p,{action:'idle',partner:null,style:null,start:null});};
 const target=a.targetId;
 switch(a.type){
 case 'collectiveStart':
  if(!dj||!['suave','eletronica','livre'].includes(a.style)||!Number.isFinite(now))deny();
  n.collective={djId:u,style:a.style,start:now};break;
 case 'collectiveStop':if(!dj)deny();n.collective=null;break;
 case 'dance':deny();break;
 case 'sit': if(n.collective||u===djId)deny();if(!seats.includes(a.seat)||(['s5','s6'].includes(a.seat)&&!owner&&!n.vip.includes(u)))deny();if(Object.entries(n.activities).some(([id,v])=>id!==u&&v.seat===a.seat))deny();stop(u);set(u,{action:'sit',seat:a.seat});break;
 case 'stop':if(n.collective)deny();stop(u);break;
 case 'glass':set(u,{glass:true});break;
 case 'dropGlass':set(u,{glass:false});break;
 case 'invite':{
  if(u===target||!presentIds.includes(target)||!['toast','gift'].includes(a.kind))deny();if(['toast','gift'].includes(a.kind)&&!get(u).glass)deny();if(a.kind==='toast'&&!get(target).glass)deny();
  n.invites=n.invites.filter(i=>i.expires>now);if(n.invites.some(i=>i.from===u&&i.to===target&&i.kind===a.kind)||n.invites.filter(i=>i.from===u).length>=3)deny();
  n.invites.push({id:`${s.revision+1}:${u}`,from:u,to:target,kind:a.kind,expires:now+30000});break;}
 case 'answer':{const i=n.invites.find(i=>i.id===a.id&&i.to===u&&i.expires>now);if(!i||!presentIds.includes(i.from))deny();n.invites=n.invites.filter(x=>x.id!==i.id);if(!a.accept)break;
  if(i.kind==='dance')deny();
  if(i.kind==='toast'){if(!get(u).glass||!get(i.from).glass)deny();set(u,{toastAt:now});set(i.from,{toastAt:now});}
  if(i.kind==='gift'){if(!get(i.from).glass||get(u).glass)deny();set(i.from,{glass:false});set(u,{glass:true});}break;}
 case 'vip':if(!owner||!presentIds.includes(target))deny();n.vip=n.vip.filter(id=>id!==target);if(a.allow)n.vip.push(target);else if(['s5','s6'].includes(get(target).seat))stop(target);break;
 case 'request':if(!allowedTrackIds.includes(a.trackId)||n.requests.some(r=>r.from===u)||n.requests.length>=30)deny();n.requests.push({id:`${s.revision+1}:${u}`,from:u,trackId:a.trackId});break;
 case 'resolve':if(!dj)deny();if(!n.requests.some(r=>r.id===a.id))deny();n.requests=n.requests.filter(r=>r.id!==a.id);break;
 case 'effects':if(!dj)deny();if(!['festa','romantico','eletronico','suave','off'].includes(a.mode)||!['original','rosa','azul','dourado'].includes(a.color)||!Number.isFinite(a.speed)||a.speed<.3||a.speed>1.5||!Number.isFinite(a.fog)||a.fog<0||a.fog>1)deny();n.effects={mode:a.mode,color:a.color,speed:a.speed,fog:a.fog};break;
 case 'confetti':if(!dj||(n.confetti!==null&&now-n.confetti<5000))deny();n.confetti=now;break;
 default:deny();}
 n.revision++;return n;
}
export function socialPresence(s,presentIds,now){const n=structuredClone(s);let changed=false;for(const [id,v] of Object.entries(n.activities)){if(!presentIds.includes(id)){delete n.activities[id];changed=true;}else if(v.partner&&!presentIds.includes(v.partner)){Object.assign(v,{action:'idle',partner:null,style:null,start:null});changed=true;}}const invites=n.invites.filter(i=>presentIds.includes(i.from)&&presentIds.includes(i.to)&&i.expires>now);if(invites.length!==n.invites.length){n.invites=invites;changed=true;}if(changed)n.revision++;return n;}

// Chamar na mesma transação da mudança de DJ ou da presença, antes de publicar estado.
export function reconcileCollective(s,djId,presentIds){
 if(!s.collective||s.collective.djId===djId&&presentIds.includes(djId))return s;
 return {...s,collective:null,revision:s.revision+1};
}
// A sessão é global: não criar um start por jogador. Novos jogadores herdam a fase atual.
export function effectiveActivity(s,userId,djId,presentIds){
 if(!presentIds.includes(userId)||userId===djId)return {action:'idle'};
 const prior=s.activities[userId]??{action:'idle',glass:false};
 if(s.collective&&s.collective.djId===djId&&presentIds.includes(djId))return {...prior,action:'dance',seat:null,partner:null,style:s.collective.style,start:s.collective.start};
 return ['dance','pair'].includes(prior.action)?{...prior,action:'idle',partner:null,start:null,style:null}:prior;
}
