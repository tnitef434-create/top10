import { json, readToken, signStory } from './_lib.js';
// POST {token, hash} → {tier, sig}: stamps a shared story as made with PRO / PRO+
export async function onRequestPost({ request, env }) {
  try {
    const { token, hash } = await request.json().catch(() => ({}));
    const lic = await readToken(env, token);
    if (!lic || !(lic.e > Date.now()) || !/^[0-9a-f]{64}$/.test(hash || '')) return json({ tier: 0 });
    return json({ tier: lic.t, sig: await signStory(env, hash, lic.t) });
  } catch (e) { return json({ error: e.message }, 500); }
}
