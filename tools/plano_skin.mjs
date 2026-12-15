// Uso: node tools/plano_skin.mjs <prefixo_dos_ids> [pose]  → camadas (renderPlan) com todas as peças da skin vestidas
import cfg from '../vestuario_v4/config.mjs'; import items from '../vestuario_v4/catalogo.mjs';
import {indexCatalog,newState,change,renderPlan} from '../vestuario_v4/vestuario.mjs';
const [pre, pose='neutra'] = process.argv.slice(2); if (!pre) { console.error('informe o prefixo, ex.: item_natal_'); process.exit(1); }
const cat=indexCatalog(items),owned=new Set(items.map(i=>i.id)),o={allowTest:true};
const its=items.filter(i=>i.id.startsWith(pre)); if(!its.length){console.error('nenhuma peça com o prefixo '+pre);process.exit(1)}
let s=change(newState(),{type:'pose',pose},cat,owned,o);for(const i of its)s=change(s,{type:'equip',id:i.id},cat,owned,o);
console.log(JSON.stringify(renderPlan(s,cat,owned,o).layers));
