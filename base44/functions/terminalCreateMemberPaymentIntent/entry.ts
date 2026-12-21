import { createClientFromRequest } from 'npm:@base44/sdk@0.8.21';
import Stripe from 'npm:stripe@14.21.0';

const normalizeEmail = (value) => String(value || '').trim().toLowerCase();

async function resolveTerminalLocation(stripe) {
  const configured = Deno.env.get('STRIPE_TERMINAL_LOCATION_ID');
  if (configured) {
    const location = await stripe.terminal.locations.retrieve(configured);
    if (!location || location.deleted) throw new Error('La ubicación configurada de Stripe Terminal no está disponible.');
    return location.id;
  }
  const locations = await stripe.terminal.locations.list({ limit: 100 });
  const available = (locations.data || []).filter(location => !location.deleted);
  if (available.length === 1) return available[0].id;
  if (available.length === 0) throw new Error('No hay ninguna ubicación de Stripe Terminal configurada. Crea una ubicación en Stripe o configura STRIPE_TERMINAL_LOCATION_ID.');
  const clubLocations = available.filter(location => /cd bustarviejo/i.test(location.display_name || ''));
  if (clubLocations.length === 1) return clubLocations[0].id;
  // Varias ubicaciones del club: se usa siempre la más antigua para que la elección sea estable.
  return [...available].sort((a, b) => Number(a.created || 0) - Number(b.created || 0))[0].id;
}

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
    const membershipId = String(body.membership_id || '').trim();
    const tipoPago = body.tipo_pago === 'suscripcion' ? 'suscripcion' : 'unico';
    const attemptId = String(body.attempt_id || '').trim();
    if (!membershipId || !/^[A-Za-z0-9_-]{8,128}$/.test(membershipId)) {
      return Response.json({ error: 'Ficha de socio no válida.' }, { status: 400 });
    }
    if (!/^[A-Fa-f0-9-]{20,64}$/.test(attemptId)) {
      return Response.json({ error: 'Identificador de intento no válido.' }, { status: 400 });
    }

    const sr = base44.asServiceRole;
    const members = await sr.entities.ClubMember.filter({ id: membershipId });
    const member = members?.[0];
    if (!member) return Response.json({ error: 'No se ha encontrado la ficha del socio.' }, { status: 404 });
    if (member.estado_pago === 'Pagado') {
      return Response.json({ error: 'Esta ficha ya figura como pagada. No se ha iniciado otro cobro.' }, { status: 409 });
    }
    const amount = Number(member.cuota_socio);
    if (!Number.isFinite(amount) || amount <= 0 || amount > 10000) {
      return Response.json({ error: 'La cuota de socio no tiene un importe válido.' }, { status: 400 });
    }
    const email = normalizeEmail(member.email);
    if (!email || !member.nombre_completo) return Response.json({ error: 'La ficha necesita nombre y correo electrónico.' }, { status: 400 });

    // Producción por defecto. El modo de pruebas solo se activa con un secreto explícito del servidor.
    const isTest = Deno.env.get('STRIPE_TERMINAL_TEST_MODE') === 'true';
    const stripeSecret = Deno.env.get(isTest ? 'STRIPE_SECRET_KEY_TEST' : 'STRIPE_SECRET_KEY');
    if (!stripeSecret) return Response.json({ error: 'Stripe no está configurado para el modo de cobro seleccionado.' }, { status: 503 });

    const stripe = new Stripe(stripeSecret, { apiVersion: '2024-06-20' });
    const locationId = await resolveTerminalLocation(stripe);
    let customerId = member.stripe_customer_id || null;

    if (tipoPago === 'suscripcion') {
      if (customerId) {
        try {
          const customer = await stripe.customers.retrieve(customerId);
          if (customer.deleted) customerId = null;
        } catch (customerError) {
          if (customerError?.code === 'resource_missing') customerId = null;
          else throw customerError;
        }
      }
      if (!customerId) {
        const customer = await stripe.customers.create({
          email,
          name: member.nombre_completo,
          phone: member.telefono || undefined,
          metadata: { tipo: 'cuota_socio', membership_id: member.id, temporada: member.temporada || '' },
        }, { idempotencyKey: `terminal-member-customer-${member.id}` });
        customerId = customer.id;
        await sr.entities.ClubMember.update(member.id, { stripe_customer_id: customerId });
      }
    }

    if (member.stripe_payment_intent_id) {
      try {
        const previousIntent = await stripe.paymentIntents.retrieve(member.stripe_payment_intent_id);
        if (['succeeded', 'processing', 'requires_confirmation'].includes(previousIntent.status)) {
          throw new Error('Stripe ya tiene un cobro iniciado o confirmado para esta ficha. Comprueba su estado antes de volver a intentarlo.');
        }
        if (previousIntent.status !== 'canceled' && previousIntent.status !== 'requires_payment_method') {
          throw new Error('Existe un intento de pago anterior que todavía no está cerrado. Comprueba Stripe antes de iniciar otro cobro.');
        }
        if (previousIntent.status === 'requires_payment_method' && previousIntent.metadata?.tipo_pago === tipoPago && previousIntent.amount === Math.round(amount * 100) && previousIntent.currency === 'eur') {
          return Response.json({ success: true, membership_id: member.id, client_secret: previousIntent.client_secret, location_id: locationId, amount, currency: 'eur', is_test: isTest, tipo_pago: tipoPago, reused: true });
        }
        if (previousIntent.status === 'requires_payment_method') await stripe.paymentIntents.cancel(previousIntent.id);
      } catch (previousError) {
        if (String(previousError?.message || '').includes('ya tiene un cobro iniciado')) throw previousError;
        if (previousError?.code !== 'resource_missing') throw previousError;
      }
    }

    const intent = await stripe.paymentIntents.create({
      amount: Math.round(amount * 100),
      currency: 'eur',
      payment_method_types: ['card_present'],
      capture_method: 'automatic',
      ...(tipoPago === 'suscripcion' ? { customer: customerId, setup_future_usage: 'off_session' } : {}),
      description: `Cuota socio CD Bustarviejo - ${member.nombre_completo}`,
      receipt_email: email,
      metadata: {
        tipo: 'cuota_socio_terminal',
        membership_id: member.id,
        tipo_pago: tipoPago,
        temporada: member.temporada || '',
        nombre_completo: member.nombre_completo,
        email,
        dni: member.dni || '',
        es_socio_externo: String(member.es_socio_externo === true),
      },
    }, { idempotencyKey: `terminal-member-${member.id}-${attemptId}` });
    await sr.entities.ClubMember.update(member.id, { stripe_payment_intent_id: intent.id });

    return Response.json({
      success: true,
      membership_id: member.id,
      client_secret: intent.client_secret,
      location_id: locationId,
      amount,
      currency: 'eur',
      is_test: isTest,
      tipo_pago: tipoPago,
    });
  } catch (error) {
    console.error('[terminalCreateMemberPaymentIntent] Error:', error?.message || error);
    return Response.json({ error: error?.message || 'No se pudo preparar el cobro presencial.' }, { status: 500 });
  }
});