import { createClientFromRequest } from 'npm:@base44/sdk@0.8.21';
import Stripe from 'npm:stripe@14.21.0';

Deno.serve(async (req) => {
  if (req.method !== 'POST') return Response.json({ error: 'Method not allowed' }, { status: 405 });
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch(() => null);
    if (!user) return Response.json({ error: 'Debes iniciar sesión.' }, { status: 401 });
    if (user.role !== 'admin' && user.es_tesorero !== true) {
      return Response.json({ error: 'No tienes permiso para cobrar cuotas de socios.' }, { status: 403 });
    }

    const body = await req.json().catch(() => ({}));
    const isTest = body.is_test === true;
    const secretName = isTest ? 'STRIPE_SECRET_KEY_TEST' : 'STRIPE_SECRET_KEY';
    const stripeSecret = Deno.env.get(secretName);
    if (!stripeSecret) return Response.json({ error: 'Stripe no está configurado para este modo.' }, { status: 503 });

    const stripe = new Stripe(stripeSecret, { apiVersion: '2024-06-20' });
    const connectionToken = await stripe.terminal.connectionTokens.create();
    return Response.json({ secret: connectionToken.secret, is_test: isTest });
  } catch (error) {
    console.error('[terminalConnectionToken] Error:', error?.message || error);
    return Response.json({ error: 'No se pudo preparar la conexión segura con Stripe Terminal.' }, { status: 500 });
  }
});
