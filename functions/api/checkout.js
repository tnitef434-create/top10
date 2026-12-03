import { json, stripe, priceFor } from './_lib.js';
// POST {tier:'pro'|'plus', plan:'month'|'year'} → {url} of a Stripe Checkout page
export async function onRequestPost({ request, env }) {
  try {
    const { tier = 'pro', plan = 'month' } = await request.json().catch(() => ({}));
    const price = priceFor(env, tier, plan);
    if (!price) return json({ error: 'This plan is not available yet.' }, 400);
    const origin = new URL(request.url).origin;
    const params = {
      mode: 'subscription',
      'line_items[0][price]': price,
      'line_items[0][quantity]': '1',
      success_url: origin + '/?paid={CHECKOUT_SESSION_ID}',
      cancel_url: origin + '/#pro',
      allow_promotion_codes: 'true',
      billing_address_collection: 'auto',
    };
    if (env.STRIPE_TAX === '1') params['automatic_tax[enabled]'] = 'true';
    const s = await stripe(env, 'POST', 'checkout/sessions', params);
    return json({ url: s.url });
  } catch (e) { return json({ error: e.message }, 500); }
}
