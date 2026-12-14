// Núcleo de autorização: execute no servidor com identidade e contexto confiáveis.
export const initialState=()=>({djId:null,playing:false,trackId:null,positionSec:0,revision:0});
export function permissions(state, actorId, ownerId, presentIds){
 const present=presentIds.includes(actorId);
 return {manage:present&&actorId===ownerId, music:present&&actorId===state.djId};
}
export function transition(state, context, command){
 const {actorId,ownerId,presentIds,allowedTrackIds=[]}=context;
 const p=permissions(state,actorId,ownerId,presentIds);
 const deny=()=>{throw Error('Acesso negado');};
 let next={...state};
 switch(command.type){
 case 'assign':
  if(!p.manage)deny();
  if(typeof command.targetId!=='string'||!presentIds.includes(command.targetId))throw Error('Jogador não está no planeta');
  if(state.djId===command.targetId)return state;
  next={...next,djId:command.targetId,playing:false};break;
 case 'remove': if(!p.manage)deny();next={...next,djId:null,playing:false};break;
 case 'track': if(!p.music)deny();if(!allowedTrackIds.includes(command.trackId))throw Error('Faixa não autorizada');next={...next,trackId:command.trackId,positionSec:0,playing:false};break;
 case 'play': if(!p.music)deny();if(!state.trackId)throw Error('Sem faixa');next.playing=true;break;
 case 'pause': if(!p.music)deny();next.playing=false;break;
 case 'seek': if(!p.music)deny();if(!Number.isFinite(command.positionSec)||command.positionSec<0)throw Error('Posição inválida');next.positionSec=command.positionSec;break;
 default:deny();
 }
 return {...next,revision:state.revision+1};
}
// Somente chamado pelo servidor a partir de eventos de presença autenticados.
export function onPresence(state,presentIds){return state.djId&&!presentIds.includes(state.djId)&&state.playing?{...state,playing:false,revision:state.revision+1}:state;}
