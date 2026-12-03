import { json, stripe, licenseFromSubscription } from './_lib.js';
// POST {session_id} after Checkout → license token
export async function onRequestPost({ request, env }) {
  try {
    const { session_id } = await request.json().catch(() => ({}));
    if (!/^cs_[A-Za-z0-9_]+$/.test(session_id || '')) return json({ error: 'Bad session' }, 400);
    const s = await stripe(env, 'GET', 'checkout/sessions/' + session_id, { 'expand[]': 'subscription' });
    if (s.status !== 'complete' || !s.subscription) return json({ tier: 0 });
    return json(await licenseFromSubscription(env, s.subscription));
  } catch (e) { return json({ error: e.message }, 500); }
}
