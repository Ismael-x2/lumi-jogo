export const config={id:'natal-ano-novo',timeZone:'America/Sao_Paulo',daily:10,days:3,premiumPrice:4.99,premiumRewardIds:[null,null,null],secretRewardId:null};
export function dayKey(t=Date.now()){return new Intl.DateTimeFormat('en-CA',{timeZone:config.timeZone,year:'numeric',month:'2-digit',day:'2-digit'}).format(t)}
export function initial(){return {balance:0,free:[],premium:[],premiumActive:false,secretClaimed:false}}
export function available(s,track,now=Date.now()){const list=s[track];return Array.isArray(list)&&list.length<config.days&&!list.includes(dayKey(now))&&(track==='free'||(track==='premium'&&s.premiumActive));}
export function claim(s,track,now=Date.now()){if(!available(s,track,now))throw Error('Resgate indisponível');const key=dayKey(now);return {...s,[track]:[...s[track],key],balance:s.balance+config.daily};}
export function nextMidnight(now=Date.now()){const key=dayKey(now);let lo=now,hi=now+36*3600000;while(hi-lo>1000){const mid=Math.floor((hi+lo)/2);if(dayKey(mid)===key)lo=mid;else hi=mid;}return hi;}
