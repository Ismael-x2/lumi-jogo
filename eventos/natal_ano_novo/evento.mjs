// Tela Natal & Ano Novo (pacote evento_natal_ano_novo), adaptada ao Lumi.
// No jogo SEMPRE recebe a api real (servidor). O modo localStorage do pacote original foi removido:
// sininhos, dias e resgates vêm só do servidor (lumi_natal_estado / lumi_natal_pegar).
// Premium, entrega secreta, aventura e histórias não estão prontos: mostram "em breve" e não concedem nada.
import {config,initial,available} from './regras.mjs';
const assets=new URL('./assets/',import.meta.url).href;
const bell=`<img src="${assets}sininho.png" alt="Sininhos de Natal">`;
export function mountNatal(root,api){
 let state=initial(),skew=0,erro='',pending=false,dead=false,timer,avisoT;
 const agora=()=>Date.now()+skew; // relógio do servidor
 const aplicar=s=>{state={...initial(),...s};if(Number.isFinite(s&&s.agora_ms))skew=s.agora_ms-Date.now();erro=''};
 const read=async()=>{try{aplicar(await api.getState())}catch(e){state=initial();erro=e.message||'Não foi possível falar com o servidor.'}};
 const aviso=m=>{const a=root.querySelector('.aviso');if(!a)return;a.textContent=m;a.hidden=false;clearTimeout(avisoT);avisoT=setTimeout(()=>{a.hidden=true},4200)};
 const tempo=()=>{const fim=Number.isFinite(state.virada_ms)?state.virada_ms:0,ms=Math.max(0,fim-agora());return fim?`${Math.floor(ms/3600000)} h ${Math.floor(ms/60000)%60} min`:''};
 root.classList.add('natal');
 const tile=(track,i)=>{const done=state[track].length>i,next=state[track].length===i,can=!erro&&next&&available(state,track,agora()),offer=track==='premium'&&i===0&&!state.premiumActive,t=tempo();
  return `<div class="tile ${done?'done':offer?'offer':''}"><b>Dia ${i+1}</b><div class="reward">${bell}${track==='premium'?`<span class="extra" title="Prêmio provisório">${['🐇','🧊','⭐'][i]}</span>`:i===2?'<span class="extra" title="Prêmio extra a definir">🎁</span>':''}<strong>${config.daily}</strong></div>${done?'<div class="status" aria-label="Resgatado">✓</div>':can?`<button class="green" data-claim="${track}">Pegar</button>`:offer?'<button class="gold" data-action="premium">Em breve</button>':`<div class="status">${next&&track==='free'&&!erro&&t?t:'🔒'}</div>`}</div>`};
 const render=()=>{if(dead)return;root.innerHTML=`<header><button data-action="back" aria-label="Voltar">‹</button><span>Natal &amp; Ano Novo</span><button data-action="mail" aria-label="Correio">✉</button></header><div class="content"><div class="hero"><div class="secret"><img src="${assets}bau.webp" alt="Presente">Entrega secreta<button class="green" data-action="secret">${state.secretClaimed?'Recebido':'Em breve'}</button></div><img class="hero-art" src="${assets}feliz-ano-novo.jpg" alt="Feliz ano novo!"></div><div class="intro"><img src="${assets}boneco.webp" alt="">Entre três dias seguidos e ganhe um prêmio!<img src="${assets}arvore.webp" alt=""></div>${erro?`<p class="erro" role="status"></p>`:''}<div class="board"><div class="track">${[0,1,2].map(i=>tile('free',i)).join('')}</div><div class="track">${[0,1,2].map(i=>tile('premium',i)).join('')}</div></div><div class="cards"><div class="card"><div class="balance">${state.balance} ${bell}</div><div>Colete-os e gaste-os na aventura</div><button class="gold" data-action="bells">Como receber os sininhos</button></div><div class="card story"><div></div><div>Histórias de Natal</div><button class="red" data-action="story">Ler</button></div></div><div class="divider">──── ❄ ────</div></div><div class="aviso" role="status" hidden></div><section class="modal" hidden role="dialog" aria-modal="true" aria-label="Prêmio diário"><h2>Prêmio diário!</h2><div class="prize">${config.daily} ${bell}</div><p>Você recebeu <em>sininhos de Natal</em> que podem ser gastos na aventura</p><button class="green" data-action="close">Pegar</button></section>`;
  const e=root.querySelector('.erro');if(e)e.textContent=erro}; // texto do servidor entra como texto, nunca HTML
 const showPrize=()=>{const m=root.querySelector('.modal');m.hidden=false;m.querySelector('button').focus()};
 const handle=async ev=>{const b=ev.target.closest('button');if(!b||pending)return;const t=b.dataset.claim,a=b.dataset.action;
  if(t){pending=true;b.disabled=true;try{aplicar(await api.claim(t));render();showPrize()}catch(err){await read();render();aviso(err.message||'Não foi possível pegar agora.')}finally{pending=false}return}
  if(a==='close'){root.querySelector('.modal').hidden=true;return} // o 2º "Pegar" só fecha: o prêmio já foi creditado no servidor
  if(a==='back'){api.onBack?.();return}
  if(a==='mail'){if(api.onMail)api.onMail();else aviso('Correio do evento: em breve.');return}
  if(a==='bells'){aviso(`Pegue ${config.daily} sininhos por dia na trilha de cima, uma vez por dia, até ${config.days} dias. A aventura onde gastá-los ainda não está pronta.`);return}
  if(a==='story'){aviso('Histórias de Natal: em breve.');return}
  if(a==='premium'){aviso('A trilha premium ainda não está à venda.');return}
  if(a==='secret'){aviso('A entrega secreta ainda não foi liberada.');return}};
 root.addEventListener('click',handle);
 render();read().then(()=>{render();timer=setInterval(()=>{if(root.querySelector('.modal')?.hidden!==false&&!pending)render()},60000)});
 return ()=>{dead=true;clearInterval(timer);clearTimeout(avisoT);root.removeEventListener('click',handle);root.replaceChildren();root.classList.remove('natal')};
}
