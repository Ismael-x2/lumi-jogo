// lumi-acesso — entrada sem senha do Lumi.
// criar     {genero, starterPresetId (ou visual), usuario?} → cria o personagem; código na tela (ou por SMS se vier celular e o Twilio estiver ligado)
// entrar    {codigo}                  → devolve token_hash para o app abrir a sessão (verifyOtp)
// recuperar {telefone}                → novo código por SMS (só para celular já confirmado); resposta sempre igual
// vincular  {telefone} + JWT          → conta antiga (e-mail) ganha código e celular
// O código (12 caracteres, ~60 bits) nunca é guardado: só HMAC-SHA256 com o segredo lumi_codigo_pepper do Vault.
// SMS pelo Twilio (TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_FROM). Sem Twilio configurado, o código aparece só na tela
// de quem criou (codigo_via = 'tela') e a recuperação por SMS fica desligada para essas contas.
import { createClient } from 'npm:@supabase/supabase-js@2';

const URL_ = Deno.env.get('SUPABASE_URL')!;
const SRV = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
let PEPPER = Deno.env.get('LUMI_CODIGO_PEPPER') || ''; // ou o segredo do Vault (lumi_codigo_pepper), lido uma vez
const TW_SID = Deno.env.get('TWILIO_ACCOUNT_SID') || '';
const TW_TOK = Deno.env.get('TWILIO_AUTH_TOKEN') || '';
const TW_FROM = Deno.env.get('TWILIO_FROM') || '';
const SMS_DIA = Number(Deno.env.get('LUMI_SMS_LIMITE_DIA') || '300');
const ALFA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const db = createClient(URL_, SRV, { auth: { persistSession: false, autoRefreshToken: false } });

const resp = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...CORS, 'Content-Type': 'application/json' } });
class Erro extends Error { constructor(m: string, public s = 400) { super(m); } }
const smsLigado = () => !!(TW_SID && TW_TOK && TW_FROM);

function novoCodigo() { const b = crypto.getRandomValues(new Uint8Array(12)); return Array.from(b, x => ALFA[x & 31]).join(''); }
const formatar = (c: string) => c.replace(/(.{4})(?=.)/g, '$1-');
const normCodigo = (c: unknown) => String(c ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');
async function hmac(c: string) {
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(PEPPER), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const s = await crypto.subtle.sign('HMAC', k, new TextEncoder().encode(c));
  return Array.from(new Uint8Array(s), x => x.toString(16).padStart(2, '0')).join('');
}
function normTel(t: unknown) {
  let d = String(t ?? '').replace(/\D/g, '');
  if (d.startsWith('55') && d.length === 13) d = d.slice(2);
  if (!/^[1-9][0-9]9[0-9]{8}$/.test(d)) throw new Error('Celular inválido. Use DDD + número (ex.: 54 99999-9999).');
  return '+55' + d;
}
const ipDe = (r: Request) => (r.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'sem-ip';

async function contar(tipo: string, campo: 'telefone' | 'ip' | null, valor: string | null, desde: string, soFalhas = false) {
  let q = db.from('lumi_acesso_log').select('id', { count: 'exact', head: true }).eq('tipo', tipo).gte('em', desde);
  if (campo) q = q.eq(campo, valor);
  if (soFalhas) q = q.eq('ok', false);
  const { count, error } = await q; if (error) throw error; return count || 0;
}
const atras = (ms: number) => new Date(Date.now() - ms).toISOString();
const log = (tipo: string, telefone: string | null, ip: string, ok = true) => db.from('lumi_acesso_log').insert({ tipo, telefone, ip, ok });

async function limiteSms(tel: string, ip: string) {
  if (await contar('sms', null, null, atras(864e5)) >= SMS_DIA) throw new Error('Limite de SMS do jogo por hoje. Tente amanhã.');
  if (await contar('sms', 'telefone', tel, atras(120e3)) >= 1) throw new Error('Espere 2 minutos para pedir outro SMS.');
  if (await contar('sms', 'telefone', tel, atras(864e5)) >= 4) throw new Error('Este número já recebeu muitos SMS hoje.');
  if (await contar('sms', 'ip', ip, atras(36e5)) >= 6) throw new Error('Muitos pedidos daqui. Tente mais tarde.');
}
async function enviarSms(tel: string, codigo: string, ip: string) {
  const corpo = `Lumi: o código secreto do seu personagem é ${formatar(codigo)}. Não passe para ninguém.`;
  const f = new URLSearchParams({ To: tel, Body: corpo }); if (TW_FROM.startsWith('MG')) f.set('MessagingServiceSid', TW_FROM); else f.set('From', TW_FROM);
  const r = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${TW_SID}/Messages.json`, { method: 'POST', headers: { Authorization: 'Basic ' + btoa(TW_SID + ':' + TW_TOK), 'Content-Type': 'application/x-www-form-urlencoded' }, body: f });
  await log('sms', tel, ip, r.ok);
  if (!r.ok) { console.error('twilio', r.status, (await r.text()).slice(0, 300)); throw new Error('Não foi possível enviar o SMS agora. Confira o número e tente de novo.'); }
}
function userSlug(nome: string) {
  const b = nome.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '').slice(0, 14) || 'jogador';
  return (b.length < 3 ? b + 'lumi' : b) + Math.floor(1000 + Math.random() * 9000);
}

// visual inicial escolhido no carrossel: {itens:[ids], pose}; mesmo saneamento do banco (lumi_visual_v4_limpo)
function visualLimpo(v: any) {
  if (!v || typeof v !== 'object') return null;
  const itens = Array.isArray(v.itens) ? v.itens : [];
  if (itens.length > 12 || itens.some((x: unknown) => typeof x !== 'string' || !/^(item|skin)_[a-z0-9_]{1,60}$/.test(x as string))) return null;
  const pose = typeof v.pose === 'string' ? v.pose : 'neutra';
  if (!/^[a-z0-9_]{1,40}$/.test(pose)) return null;
  return { itens, pose };
}

// criar {genero, starterPresetId | visual, usuario?, nome?, telefone?}: o @usuário é opcional (dá para pular); sem celular o código aparece na tela
async function criar(b: any, ip: string) {
  const genero = b.genero === 'feminino' ? 'feminino' : b.genero === 'masculino' ? 'masculino' : null;
  if (!genero) throw new Error('Escolha o sexo do personagem.');
  let usuario = String(b.usuario ?? '').trim().replace(/^@/, '').toLowerCase();
  if (usuario && !/^[a-z0-9_.]{3,24}$/.test(usuario)) throw new Error('O nome de usuário precisa ter de 3 a 24 letras, números, _ ou ponto.');
  if (usuario) { const { data: x } = await db.from('lumi_jogadores').select('user_id').ilike('usuario', usuario).maybeSingle(); if (x) throw new Error(`O @${usuario} já é de outro jogador. Escolha outro ou pule.`); }
  let nome = String(b.nome ?? '').trim().replace(/\s+/g, ' ') || usuario || 'Jogador' + Math.floor(1000 + Math.random() * 9000);
  if (nome.length > 24 || /[<>]/.test(nome)) throw new Error('O nome precisa ter de 1 a 24 letras.');
  // visual inicial gratuito (pacote criacao_personagem_20_skins_v1): o ID é conferido no banco e precisa ser do mesmo sexo
  let visual: any = null, baseId: string | null = null, presetId: string | null = null;
  if (b.starterPresetId !== undefined && b.starterPresetId !== null) {
    const id = String(b.starterPresetId);
    if (!/^inicial_(masculino|feminino)_[0-9]{2}$/.test(id)) throw new Error('Visual inicial inválido.');
    const { data: pr } = await db.from('lumi_presets_iniciais').select('id, genero, base_id, ativo').eq('id', id).maybeSingle();
    if (!pr || !pr.ativo || pr.genero !== genero) throw new Error('Visual inicial inválido.');
    presetId = pr.id; baseId = pr.base_id; visual = { itens: [], pose: 'neutra', preset: pr.id };
  } else {
    if (genero === 'feminino') throw new Error('Escolha um visual para o personagem.'); // nunca cai no corpo masculino
    visual = b.visual ? visualLimpo(b.visual) : null;
    if (b.visual && !visual) throw new Error('Visual inválido.');
  }
  const tel = b.telefone ? normTel(b.telefone) : null;
  if (await contar('criar', 'ip', ip, atras(36e5)) >= 5) throw new Error('Muitos personagens criados daqui. Tente mais tarde.');
  if (tel) { const { data: ja } = await db.from('lumi_acesso').select('user_id').eq('telefone', tel).maybeSingle(); if (ja) throw new Error('Este celular já tem um personagem. Toque em "Perdi meu código".'); }
  const via = tel && smsLigado() ? 'sms' : 'tela';
  if (via === 'sms') await limiteSms(tel!, ip);
  await log('criar', tel, ip);
  const codigo = novoCodigo();
  const { data: u, error: eu } = await db.auth.admin.createUser({ email: `p-${crypto.randomUUID()}@personagem.lumi.invalid`, email_confirm: true, user_metadata: { lumi: 'codigo' } });
  if (eu || !u.user) { console.error('createUser', eu?.message); throw new Error('Não foi possível criar o personagem agora.'); }
  const uid = u.user.id;
  try {
    if (!usuario) { usuario = userSlug(nome); for (let i = 0; i < 5; i++) { const { data: x } = await db.from('lumi_jogadores').select('user_id').ilike('usuario', usuario).maybeSingle(); if (!x) break; usuario = userSlug(nome); } }
    const { error: e1 } = await db.from('lumi_jogadores').insert({ user_id: uid, nome, genero, usuario, base_id: baseId, starter_preset_id: presetId, visual_v4: visual, visual_v4_em: visual ? new Date().toISOString() : null }); if (e1) throw e1;
    const { error: e2 } = await db.from('lumi_acesso').insert({ user_id: uid, telefone: tel, codigo_hash: await hmac(codigo), codigo_via: via }); if (e2) throw e2;
    if (via === 'sms') await enviarSms(tel!, codigo, ip);
  } catch (e) {
    console.error('criar', (e as any)?.message);
    await db.auth.admin.deleteUser(uid); // lumi_jogadores/lumi_acesso saem em cascata
    throw e instanceof Error && !(e as any).code ? e : new Error('Não foi possível criar o personagem agora.');
  }
  const r: any = { ok: true, via, usuario, nome };
  if (tel) r.final = tel.slice(-4);
  if (via === 'tela') r.codigo = formatar(codigo);
  return r;
}

async function entrar(b: any, ip: string) {
  if (await contar('entrar', 'ip', ip, atras(6e5), true) >= 10) throw new Erro('Muitas tentativas erradas. Espere 10 minutos.', 429);
  const c = normCodigo(b.codigo);
  if (c.length !== 12 || [...c].some(x => !ALFA.includes(x))) { await log('entrar', null, ip, false); throw new Error('Código inválido. São 12 letras e números.'); }
  const { data: a } = await db.from('lumi_acesso').select('user_id, codigo_via, telefone_verificado').eq('codigo_hash', await hmac(c)).maybeSingle();
  if (!a) { await log('entrar', null, ip, false); throw new Error('Código não encontrado. Confira as letras e números.'); }
  const { data: u, error } = await db.auth.admin.getUserById(a.user_id);
  if (error || !u.user?.email) throw new Error('Conta indisponível.');
  const { data: l, error: el } = await db.auth.admin.generateLink({ type: 'magiclink', email: u.user.email });
  if (el || !l.properties?.hashed_token) { console.error('generateLink', el?.message); throw new Error('Não foi possível entrar agora.'); }
  if (a.codigo_via === 'sms' && !a.telefone_verificado) await db.from('lumi_acesso').update({ telefone_verificado: true }).eq('user_id', a.user_id);
  await log('entrar', null, ip, true);
  return { ok: true, token_hash: l.properties.hashed_token };
}

async function recuperar(b: any, ip: string) {
  const tel = normTel(b.telefone);
  const geral = { ok: true, mensagem: 'Se este celular tiver um personagem confirmado, um SMS com o novo código vai chegar em instantes.' };
  if (!smsLigado()) throw new Error('A recuperação por SMS ainda não está ligada no jogo.');
  if (await contar('recuperar', 'ip', ip, atras(36e5)) >= 10) throw new Error('Muitos pedidos daqui. Tente mais tarde.');
  await log('recuperar', tel, ip);
  const { data: a } = await db.from('lumi_acesso').select('user_id, telefone_verificado, codigo_via').eq('telefone', tel).maybeSingle();
  if (!a || !(a.telefone_verificado || a.codigo_via === 'sms')) return geral;
  await limiteSms(tel, ip);
  const codigo = novoCodigo();
  await db.from('lumi_acesso').update({ codigo_hash: await hmac(codigo), codigo_via: 'sms', codigo_em: new Date().toISOString() }).eq('user_id', a.user_id);
  await enviarSms(tel, codigo, ip); // o código antigo deixa de valer
  return geral;
}

async function vincular(b: any, ip: string, req: Request) {
  const jwt = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  const { data: u } = await db.auth.getUser(jwt); if (!u?.user) throw new Erro('Entre na sua conta primeiro.', 401);
  const { data: j } = await db.from('lumi_jogadores').select('user_id').eq('user_id', u.user.id).maybeSingle(); if (!j) throw new Error('Conta sem personagem.');
  const tel = normTel(b.telefone);
  const { data: outro } = await db.from('lumi_acesso').select('user_id').eq('telefone', tel).maybeSingle();
  if (outro && outro.user_id !== u.user.id) throw new Error('Este celular já é de outro personagem.');
  const via = smsLigado() ? 'sms' : 'tela';
  if (via === 'sms') await limiteSms(tel, ip);
  if (await contar('vincular', 'ip', ip, atras(864e5)) >= 6) throw new Error('Muitos pedidos hoje. Tente amanhã.');
  await log('vincular', tel, ip);
  const codigo = novoCodigo();
  const { error } = await db.from('lumi_acesso').upsert({ user_id: u.user.id, telefone: tel, codigo_hash: await hmac(codigo), codigo_via: via, telefone_verificado: false, codigo_em: new Date().toISOString() });
  if (error) throw new Error('Não foi possível salvar agora.');
  if (via === 'sms') await enviarSms(tel, codigo, ip);
  return via === 'sms' ? { ok: true, via, final: tel.slice(-4) } : { ok: true, via, codigo: formatar(codigo), final: tel.slice(-4) };
}

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return resp({ erro: 'Método inválido.' }, 405);
  if (PEPPER.length < 32) { const { data } = await db.rpc('lumi_acesso_pepper'); PEPPER = String(data || ''); }
  if (PEPPER.length < 32) return resp({ erro: 'Acesso ainda não configurado no servidor.' }, 503);
  const ip = ipDe(req);
  try {
    const b = await req.json().catch(() => ({}));
    if (b.acao === 'criar') return resp(await criar(b, ip));
    if (b.acao === 'entrar') return resp(await entrar(b, ip));
    if (b.acao === 'recuperar') return resp(await recuperar(b, ip));
    if (b.acao === 'vincular') return resp(await vincular(b, ip, req));
    if (b.acao === 'status') return resp({ ok: true, sms: smsLigado() });
    return resp({ erro: 'Ação inválida.' }, 400);
  } catch (e) {
    const s = e instanceof Erro ? e.s : 400;
    console.error('[lumi-acesso]', (e as Error).message);
    return resp({ erro: (e as Error).message || 'Erro no servidor.' }, s);
  }
});
