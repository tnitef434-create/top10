// Shared helpers for the Top 10 Maker payment API (Cloudflare Pages Functions).
// Secrets (set in Cloudflare → your Pages project → Settings → Variables and Secrets):
//   STRIPE_SECRET_KEY  sk_test_… (later sk_live_…)
//   LICENSE_SECRET     any long random string
// Plain variables (same place, or wrangler.toml):
//   PRICE_PRO_MONTH, PRICE_PRO_YEAR, PRICE_PLUS_MONTH, PRICE_PLUS_YEAR  (price_… ids)

export const json = (data, status = 200, extra = {}) =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store', ...extra } });

export const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'content-type', 'access-control-allow-methods': 'POST, OPTIONS' };

export async function stripe(env, method, path, params) {
  if (!env.STRIPE_SECRET_KEY) throw new Error('STRIPE_SECRET_KEY is not set');
  const body = params ? new URLSearchParams(params).toString() : undefined;
  const url = 'https://api.stripe.com/v1/' + path + (method === 'GET' && body ? '?' + body : '');
  const res = await fetch(url, {
    method,
    headers: { authorization: 'Bearer ' + env.STRIPE_SECRET_KEY, 'content-type': 'application/x-www-form-urlencoded' },
    body: method === 'GET' ? undefined : body,
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data?.error?.message || 'Stripe error');
  return data;
}

export function priceFor(env, tier, plan) {
  const key = { pro: { month: 'PRICE_PRO_MONTH', year: 'PRICE_PRO_YEAR' }, plus: { month: 'PRICE_PLUS_MONTH', year: 'PRICE_PLUS_YEAR' } }[tier]?.[plan];
  return key ? env[key] : undefined;
}

export function tierOfPrice(env, priceId) {
  if (priceId && (priceId === env.PRICE_PLUS_MONTH || priceId === env.PRICE_PLUS_YEAR)) return 2;
  if (priceId && (priceId === env.PRICE_PRO_MONTH || priceId === env.PRICE_PRO_YEAR)) return 1;
  return 0;
}

export function tierOfSubscription(env, sub) {
  if (!sub || !['active', 'trialing'].includes(sub.status)) return 0;
  return Math.max(0, ...sub.items.data.map(i => tierOfPrice(env, i.price.id)));
}

const enc = new TextEncoder();
const b64u = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64u = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));

async function hmac(env, text) {
  if (!env.LICENSE_SECRET) throw new Error('LICENSE_SECRET is not set');
  const key = await crypto.subtle.importKey('raw', enc.encode(env.LICENSE_SECRET), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return b64u(await crypto.subtle.sign('HMAC', key, enc.encode(text)));
}
const same = (a, b) => { if (a.length !== b.length) return false; let r = 0; for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i); return r === 0; };

// License token kept by the buyer's browser: who they are, which tier, valid until when.
export const TOKEN_DAYS = 3;
export async function makeToken(env, payload) {
  const body = b64u(enc.encode(JSON.stringify(payload)));
  return body + '.' + (await hmac(env, 'lic.' + body));
}
export async function readToken(env, token) {
  if (typeof token !== 'string' || !token.includes('.')) return null;
  const [body, sig] = token.split('.');
  if (!same(sig, await hmac(env, 'lic.' + body))) return null;
  try { return JSON.parse(new TextDecoder().decode(unb64u(body))); } catch { return null; }
}

// Story signature: proves a shared story was made by a paying user (does not expire).
export const signStory = (env, hash, tier) => hmac(env, 'story.' + tier + '.' + hash);
export async function checkStory(env, hash, tier, sig) {
  if (typeof hash !== 'string' || typeof sig !== 'string' || !/^[0-9a-f]{64}$/.test(hash)) return false;
  return same(sig, await signStory(env, hash, tier));
}

export async function licenseFromSubscription(env, sub) {
  const tier = tierOfSubscription(env, sub);
  if (!tier) return { tier: 0 };
  const exp = Date.now() + TOKEN_DAYS * 864e5;
  const customer = typeof sub.customer === 'string' ? sub.customer : sub.customer.id;
  return { tier, exp, token: await makeToken(env, { s: sub.id, c: customer, t: tier, e: exp }) };
}
