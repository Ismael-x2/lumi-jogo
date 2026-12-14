import cfg from './config.mjs';
import items from './catalogo_guardiao.mjs';
import {indexCatalog,newState,checkState,renderPlan,normalizePose} from './vestuario.mjs';
export const skinId='skin_guardiao_azul_001';
export const catalog=indexCatalog(items);
const ids=items.map(x=>x.id);
export function setSkin(state,active,owned,{allowPending=false}={}){
 if(active && !owned.has(skinId))throw Error('Conjunto não pertence ao jogador');
 const equipped=active?Object.fromEntries(items.map(i=>[i.slot,i.id])):{};
 const next={...state,equipped,revision:(state.revision||0)+1};
 checkState(next,catalog,new Set(active?ids:[]),{allowPending});return next;
}
export function setPose(state,pose,owned,{allowPending=false}={}){
 const next={...state,pose:normalizePose(pose),revision:(state.revision||0)+1};
 const count=Object.keys(next.equipped).length;
 if(count!==0&&(count!==ids.length||!items.every(i=>next.equipped[i.slot]===i.id)))throw Error('Conjunto parcial não permitido neste teste');
 if(count&&!owned.has(skinId))throw Error('Conjunto não pertence ao jogador');
 checkState(next,catalog,new Set(count?ids:[]),{allowPending});return next;
}
export function planSkin(state,owned,opts={}){
 const count=Object.keys(state.equipped).length;
 if(count!==0&&(count!==ids.length||!items.every(i=>state.equipped[i.slot]===i.id)))throw Error('Conjunto parcial não permitido neste teste');
 if(count&&!owned.has(skinId))throw Error('Conjunto não pertence ao jogador');
 return renderPlan(state,catalog,new Set(count?ids:[]),opts);
}
export {newState};
