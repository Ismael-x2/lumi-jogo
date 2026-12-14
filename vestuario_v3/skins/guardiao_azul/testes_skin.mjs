import assert from 'node:assert/strict';import fs from 'node:fs';import cfg from './config.mjs';import {skinId,newState,setSkin,setPose,planSkin} from './conjunto.mjs';
const owned=new Set([skinId]), test={allowPending:true};let s=newState();
assert.throws(()=>setSkin(s,true,new Set(),test));assert.throws(()=>setSkin(s,true,owned));s=setSkin(s,true,owned,test);
for(const p of cfg.requiredPoses){s=setPose(s,p,owned,test);const plan=planSkin(s,owned,test);assert.equal(plan.replaced.length,4);assert(plan.layers.every(l=>l.file.includes('/'+p+'/')&&fs.existsSync(l.file)&&l.source!=='base'));assert.equal(Object.keys(s.equipped).length,4);}
assert.throws(()=>setPose(s,'crossed_arms',owned,test));assert.throws(()=>planSkin({...s,equipped:{casaco:s.equipped.casaco}},owned,test));s=setSkin(s,false,owned,test);assert.equal(planSkin(s,owned,test).layers[0].file,'base/maos_atras.png');console.log('OK: posse, bloqueio pending, 4 poses, substituição integral, remoção e bloqueio conjunto parcial.');
