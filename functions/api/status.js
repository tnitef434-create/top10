import { json, stripe, readToken, licenseFromSubscription } from './_lib.js';
// POST {token} → refreshed license (checks the subscription is still active)
export async function onRequestPost({ request, env }) {
  try {
    const { token } = await request.json().catch(() => ({}));
    const lic = await readToken(env, token);
    if (!lic?.s) return json({ tier: 0 });
    const sub = await stripe(env, 'GET', 'subscriptions/' + lic.s);
    return json(await licenseFromSubscription(env, sub));
  } catch (e) { return json({ error: e.message }, 500); }
}
