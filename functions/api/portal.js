import { json, stripe, readToken } from './_lib.js';
// POST {token} → {url} of Stripe's customer portal (cancel, change card, invoices)
export async function onRequestPost({ request, env }) {
  try {
    const { token } = await request.json().catch(() => ({}));
    const lic = await readToken(env, token);
    if (!lic?.c) return json({ error: 'No subscription found on this device.' }, 400);
    const p = await stripe(env, 'POST', 'billing_portal/sessions', { customer: lic.c, return_url: new URL(request.url).origin + '/' });
    return json({ url: p.url });
  } catch (e) { return json({ error: e.message }, 500); }
}
