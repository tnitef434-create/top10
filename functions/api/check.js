import { json, CORS, checkStory } from './_lib.js';
// POST {hash, tier, sig} → {ok}: lets anyone viewing a shared story confirm its PRO stamp is real
export const onRequestOptions = () => new Response(null, { headers: CORS });
export async function onRequestPost({ request, env }) {
  try {
    const { hash, tier, sig } = await request.json().catch(() => ({}));
    return json({ ok: (tier === 1 || tier === 2) && await checkStory(env, hash, tier, sig) }, 200, CORS);
  } catch (e) { return json({ ok: false, error: e.message }, 500, CORS); }
}
