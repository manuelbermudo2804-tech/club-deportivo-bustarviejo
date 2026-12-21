import Stripe from 'npm:stripe@14.21.0';
import { createClientFromRequest } from 'npm:@base44/sdk@0.8.21';

// ============ PLANTILLAS DE EMAIL PREMIUM ============
const LOGO_URL = 'https://qtrypzzcjebvfcihiynt.supabase.co/storage/v1/object/public/base44-prod/public/6911b8e453ca3ac01fb134d6/e3f0a8e26_logo_cd_bustarviejo_mediano.jpg';

// Los socios externos tienen vigencia individual: un año desde el cobro confirmado.
// Los socios gestionados desde la app conservan su calendario de temporada/cuotas.
function externalMembershipExpiry(paymentDate: Date | string = new Date()): string {
  const d = new Date(paymentDate instanceof Date ? paymentDate.getTime() : paymentDate);
  if (Number.isNaN(d.getTime())) throw new Error('Fecha de pago no válida');
  d.setFullYear(d.getFullYear() + 1);
  return d.toISOString().slice(0, 10);
}

async function getStripePaymentDate(stripe: Stripe, session: any, event: any): Promise<Date> {
  try {
    const paymentIntentId = typeof session?.payment_intent === 'string'
      ? session.payment_intent : session?.payment_intent?.id;
    if (paymentIntentId) {
      const intent = await stripe.paymentIntents.retrieve(paymentIntentId);
      if (intent?.created) return new Date(intent.created * 1000);
    }
  } catch (e) {
    console.warn('[stripe-webhook] No se pudo recuperar fecha exacta del PaymentIntent:', e?.message || e);
  }
  if (event?.created) return new Date(event.created * 1000);
  return new Date();
}

function baseLayout(headerBg, headerTitle, headerEmoji, contentHtml) {
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="font-family:'Segoe UI',Arial,sans-serif;margin:0;padding:0;background:#f1f5f9">
<div style="max-width:600px;margin:0 auto;background:#ffffff">
<div style="background:${headerBg};padding:30px 24px;text-align:center">
<img src="${LOGO_URL}" alt="CD Bustarviejo" width="70" height="70" style="border-radius:14px;border:3px solid rgba(255,255,255,0.4);display:block;margin:0 auto 12px"/>
<h1 style="color:#ffffff;margin:0;font-size:24px;font-weight:800">${headerEmoji} ${headerTitle}</h1>
<p style="color:rgba(255,255,255,0.9);margin:6px 0 0;font-size:13px">CD Bustarviejo</p>
</div>
<div style="padding:28px 24px">${contentHtml}</div>
<div style="background:#333333;padding:24px;text-align:center">
<div style="margin-bottom:12px;"><a href="https://www.cdbustarviejo.com" style="display:inline-block;background:#ea580c;color:#ffffff;font-size:13px;font-weight:700;text-decoration:none;padding:10px 24px;border-radius:8px;">🌐 www.cdbustarviejo.com</a></div>
<div style="margin-bottom:14px;"><a href="https://www.facebook.com/cdbustarviejo" style="display:inline-block;margin:0 6px;text-decoration:none;font-size:22px;" title="Facebook">📘</a><a href="https://www.instagram.com/cdbustarviejo" style="display:inline-block;margin:0 6px;text-decoration:none;font-size:22px;" title="Instagram">📸</a></div>
<p style="margin:4px 0;font-size:12px;color:#cccccc">📧 <a href="mailto:info@cdbustarviejo.com" style="color:#fb923c;text-decoration:none">info@cdbustarviejo.com</a></p>
<p style="margin:10px 0 4px;font-size:12px;color:#cccccc">© ${new Date().getFullYear()} CD Bustarviejo · Todos los derechos reservados</p>
</div>
</div></body></html>`;
}

function carnetBlock(nombre, numeroSocio, temporada, dni, badgeText, badgeClass) {
  const badgeBg = badgeClass === 'badge-red' ? '#dc2626' : badgeClass === 'badge-amber' ? '#d97706' : '#16a34a';
  const row = (label, value, bg) => `<tr><td style="background:${bg};padding:10px 16px;border-bottom:1px solid #e0e0e0;font-size:11px;color:#888888;font-weight:600;text-transform:uppercase;width:120px">${label}</td><td style="background:${bg};padding:10px 16px;border-bottom:1px solid #e0e0e0;font-size:15px;color:#1a1a1a;font-weight:700">${value}</td></tr>`;
  let rows = row('NOMBRE', nombre || '—', '#f8f8f8');
  if (numeroSocio) rows += row('Nº SOCIO', numeroSocio, '#ffffff');
  rows += row('TEMPORADA', temporada || '—', numeroSocio ? '#f8f8f8' : '#ffffff');
  if (dni) rows += row('DNI', dni, numeroSocio ? '#ffffff' : '#f8f8f8');
  return `<table width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:20px 0;border:2px solid #ea580c;border-collapse:separate;overflow:hidden"><tr><td colspan="2" style="background:#ea580c;padding:12px 16px;color:#ffffff;font-size:16px;font-weight:700;text-align:center">CARNET DE SOCIO — CD BUSTARVIEJO</td></tr>${rows}<tr><td colspan="2" style="background:${badgeBg};padding:10px 16px;color:#ffffff;font-size:13px;font-weight:700;text-align:center">${badgeText || '✅ SOCIO VERIFICADO'}</td></tr></table>`;
}

function emailBienvenida({ nombre, numeroSocio, temporada, dni }) {
  return baseLayout('#ea580c', '¡BIENVENIDO AL CLUB!', '🎉',
    `<p style="margin:12px 0;font-size:15px;color:#333333">Estimado/a <strong>${nombre||'socio/a'}</strong>,</p>
<p style="margin:12px 0;font-size:15px;color:#333333">¡Gracias por tu apoyo al CD Bustarviejo! Hemos confirmado tu pago y nos complace darte la bienvenida como <strong style="color:#ea580c">socio oficial</strong> para la temporada <strong>${temporada||''}</strong>.</p>
${carnetBlock(nombre, numeroSocio, temporada, dni, '✅ SOCIO VERIFICADO', 'badge-green')}
<div style="border-radius:8px;padding:16px;margin:18px 0;background:#f0fdf4;border-left:4px solid #22c55e"><p style="margin:4px 0;font-size:13px;color:#333333"><strong>💚 ¡Gracias por formar parte de nuestra familia!</strong></p><p style="margin:4px 0;font-size:13px;color:#333333">Tu contribución es fundamental para el desarrollo de más de 200 jóvenes deportistas de Bustarviejo.</p></div>
<div style="border-radius:8px;padding:16px;margin:18px 0;background:#eff6ff;border-left:4px solid #3b82f6"><p style="margin:4px 0;font-size:13px;color:#333333"><strong>📲 Guarda este email</strong> como comprobante de tu membresía.</p></div>
<p style="margin:12px 0;font-size:15px;color:#333333">Atentamente,<br/><strong style="color:#ea580c">CD Bustarviejo</strong><br/><span style="font-size:12px;color:#64748b">Tu club de siempre 💚</span></p>`);
}

function emailCarnetDigital({ nombre, cardUrl }) {
  const safeName = String(nombre || 'socio/a').replace(/[&<>"]/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[ch]));
  return baseLayout('#7f1d1d', 'TU CARNET DIGITAL', '🎫',
    `<p style="margin:12px 0;font-size:16px;line-height:1.5;color:#1e293b">Hola <strong>${safeName}</strong>,</p>
<p style="margin:12px 0;font-size:15px;line-height:1.6;color:#334155">Tu alta como socio del CD Bustarviejo está confirmada y ya tienes disponible tu carnet digital individual.</p>
<div style="text-align:center;margin:28px 0"><a href="${cardUrl}" style="display:inline-block;background:#991b1b;color:#ffffff !important;padding:16px 30px;border-radius:12px;text-decoration:none;font-weight:bold;font-size:16px">📱 Ver mi carnet</a></div>
<p style="margin:12px 0;font-size:14px;line-height:1.6;color:#334155">Puedes abrirlo desde tu móvil y añadirlo a la pantalla de inicio para tenerlo siempre a mano.</p>
<p style="margin:12px 0;font-size:14px;line-height:1.6;color:#334155">¡Gracias por formar parte de nuestra familia!</p>`);
}

function emailRenovacion({ nombre, numeroSocio, temporada, amount, fechaVencimiento }) {
  const fv = fechaVencimiento || '';
  return baseLayout('#16a34a', 'Cuota renovada con éxito', '✅',
    `<p style="margin:12px 0;font-size:15px;color:#333333">Estimado/a <strong>${nombre||'socio/a'}</strong>,</p>
<p style="margin:12px 0;font-size:15px;color:#333333">Tu suscripción anual se ha renovado correctamente. Hemos cobrado <strong>${amount||25}€</strong> de tu cuota de socio.</p>
${carnetBlock(nombre, numeroSocio, temporada, null, '🔄 RENOVADO', 'badge-green')}
<div style="border-radius:8px;padding:16px;margin:18px 0;background:#f0fdf4;border-left:4px solid #22c55e"><p style="margin:4px 0;font-size:13px;color:#333333"><strong>✅ Tu membresía está activa</strong> hasta el <strong>${fv}</strong>.</p><p style="margin:4px 0;font-size:13px;color:#333333">No necesitas hacer nada más. La renovación se hizo automáticamente.</p></div>
<p style="margin:12px 0;font-size:15px;color:#333333">¡Gracias por seguir apoyando al club! 💪</p>
<p style="margin:12px 0;font-size:15px;color:#333333">Atentamente,<br/><strong style="color:#ea580c">CD Bustarviejo</strong></p>`);
}

function emailFalloCobro({ nombre, amount, reason }) {
  return baseLayout('#dc2626', 'Problema con tu cuota de socio', '⚠️',
    `<p style="margin:12px 0;font-size:15px;color:#333333">Estimado/a <strong>${nombre||'socio/a'}</strong>,</p>
<p style="margin:12px 0;font-size:15px;color:#333333">No hemos podido cobrar <strong>${amount||25}€</strong> de tu cuota de socio del CD Bustarviejo.</p>
<div style="border-radius:8px;padding:16px;margin:18px 0;background:#fef2f2;border-left:4px solid #dc2626"><p style="margin:4px 0;font-size:13px;color:#333333"><strong>⚠️ Motivo:</strong> ${reason||'La tarjeta fue rechazada o no tiene fondos suficientes.'}</p><p style="margin:4px 0;font-size:13px;color:#333333">Stripe reintentará el cobro automáticamente en los próximos días.</p></div>
<div style="border-radius:8px;padding:16px;margin:18px 0;background:#fff7ed;border-left:4px solid #ea580c"><p style="margin:4px 0;font-size:13px;color:#333333"><strong>¿Qué puedes hacer?</strong></p><p style="margin:4px 0;font-size:13px;color:#333333">1. Verifica que tu tarjeta tiene fondos suficientes</p><p style="margin:4px 0;font-size:13px;color:#333333">2. Si el problema persiste, contacta con el club</p></div>
<p style="margin:12px 0;font-size:15px;color:#333333">Atentamente,<br/><strong style="color:#ea580c">CD Bustarviejo</strong></p>`);
}

function emailSuscripcionCancelada({ nombre, fechaVencimiento }) {
  return baseLayout('#d97706', 'Suscripción cancelada', '🔔',
    `<p style="margin:12px 0;font-size:15px;color:#333333">Estimado/a <strong>${nombre||'socio/a'}</strong>,</p>
<p style="margin:12px 0;font-size:15px;color:#333333">Tu suscripción anual de socio del CD Bustarviejo ha sido <strong>cancelada</strong>.</p>
<div style="border-radius:8px;padding:16px;margin:18px 0;background:#fff7ed;border-left:4px solid #ea580c"><p style="margin:4px 0;font-size:13px;color:#333333"><strong>📅 Tu membresía seguirá activa</strong> hasta el <strong>${fechaVencimiento||'la fecha de vencimiento de tu carnet'}</strong>.</p><p style="margin:4px 0;font-size:13px;color:#333333">Después de esa fecha, no se realizarán más cobros automáticos.</p></div>
<div style="border-radius:8px;padding:16px;margin:18px 0;background:#eff6ff;border-left:4px solid #3b82f6"><p style="margin:4px 0;font-size:13px;color:#333333"><strong>¿Quieres volver?</strong> Si en el futuro deseas renovar tu membresía, podrás hacerlo desde nuestra web o app.</p></div>
<p style="margin:12px 0;font-size:15px;color:#333333">Gracias por el tiempo que nos has acompañado. ¡Siempre serás bienvenido/a! 💚</p>
<p style="margin:12px 0;font-size:15px;color:#333333">Atentamente,<br/><strong style="color:#ea580c">CD Bustarviejo</strong></p>`);
}

function emailFalloPagoDirecto({ nombre, amount, tipoDesc, reason }) {
  return baseLayout('#dc2626', 'Fallo en el pago', '⚠️',
    `<p style="margin:12px 0;font-size:15px;color:#333333">Estimado/a <strong>${nombre||'socio/a'}</strong>,</p>
<p style="margin:12px 0;font-size:15px;color:#333333">No hemos podido procesar tu <strong>${tipoDesc||'pago'}</strong> de <strong>${amount||0}€</strong>.</p>
<div style="border-radius:8px;padding:16px;margin:18px 0;background:#fef2f2;border-left:4px solid #dc2626"><p style="margin:4px 0;font-size:13px;color:#333333"><strong>⚠️ Motivo:</strong> ${reason||'Error desconocido'}</p></div>
<div style="border-radius:8px;padding:16px;margin:18px 0;background:#fff7ed;border-left:4px solid #ea580c"><p style="margin:4px 0;font-size:13px;color:#333333"><strong>¿Qué puedes hacer?</strong></p><p style="margin:4px 0;font-size:13px;color:#333333">1. Inténtalo de nuevo desde la app o la web</p><p style="margin:4px 0;font-size:13px;color:#333333">2. Usa otro método de pago</p><p style="margin:4px 0;font-size:13px;color:#333333">3. Si el problema persiste, contacta con el club</p></div>
<p style="margin:12px 0;font-size:15px;color:#333333">Atentamente,<br/><strong style="color:#ea580c">CD Bustarviejo</strong></p>`);
}

// Helper: enviar email via Resend (no requiere que el destinatario sea usuario de la app)
async function sendEmailResend({ to, subject, body }) {
  const RESEND_API_KEY = Deno.env.get('RESEND_API_KEY');
  if (!RESEND_API_KEY) throw new Error('RESEND_API_KEY no configurada');
  const html = body.startsWith('<') ? body : `<pre style="font-family:'Segoe UI',Arial,sans-serif;font-size:14px;color:#1e293b;white-space:pre-wrap;margin:0">${body}</pre>`;
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { 'Authorization': `Bearer ${RESEND_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: 'CD Bustarviejo <noreply@cdbustarviejo.com>',
      to: [to],
      subject,
      html,
    }),
  });
  if (!r.ok) throw new Error(`Resend error ${r.status}: ${await r.text()}`);
  return true;
}

// Webhook: valida firma y ejecuta lógica mínima de negocio
Deno.serve(async (req) => {
  const rawBody = await req.text();
  const signature = req.headers.get('stripe-signature') || '';

  // livemode solo selecciona qué secreto probar; la autenticidad se determina después verificando la firma.
  let payloadMode;
  try { payloadMode = JSON.parse(rawBody)?.livemode; } catch { return new Response('Invalid payload', { status: 400 }); }
  if (typeof payloadMode !== 'boolean') return new Response('Invalid Stripe mode', { status: 400 });
  const isTestEvent = payloadMode === false;
  const webhookSecret = Deno.env.get(isTestEvent ? 'STRIPE_WEBHOOK_SECRET_TEST' : 'STRIPE_WEBHOOK_SECRET');
  const stripeSecret = Deno.env.get(isTestEvent ? 'STRIPE_SECRET_KEY_TEST' : 'STRIPE_SECRET_KEY');

  if (!webhookSecret || !stripeSecret) {
    console.error('[stripe-webhook] Faltan las credenciales Stripe para el modo recibido', { test: isTestEvent });
    return Response.json({ error: 'Stripe no está configurado para este modo' }, { status: 500 });
  }

  const stripe = new Stripe(stripeSecret, { apiVersion: '2024-06-20' });

  let event;
  try {
    event = await stripe.webhooks.constructEventAsync(rawBody, signature, webhookSecret);
    if (event.livemode !== payloadMode) throw new Error('El modo del evento no coincide con el contenido recibido.');
  } catch (err) {
    console.error('[stripe-webhook] Firma inválida:', err?.message || err);
    return new Response('Signature verification failed', { status: 400 });
  }

  // A partir de aquí, el request es auténtico. Usamos service role para operar en BD.
  const base44 = createClientFromRequest(req);
  let referralProcessingFailed = false;
  let campusProcessingFailed = false;
  let terminalProcessingFailed = false;

  try {
    console.log('[stripe-webhook] Recibido', { id: event.id, type: event.type, livemode: event.livemode });

    if (event.type === 'payment_intent.succeeded') {
      const intent = event.data?.object || {};
      const metadata = intent.metadata || {};
      if (metadata.tipo === 'cuota_socio_terminal') {
        try {
          const membershipId = String(metadata.membership_id || '');
          if (!membershipId || intent.status !== 'succeeded') throw new Error('PaymentIntent de socio incompleto o sin ficha asociada.');
          if (intent.currency !== 'eur') throw new Error('La moneda del cobro presencial no es EUR.');
          const members = await base44.asServiceRole.entities.ClubMember.filter({ id: membershipId });
          const member = members?.[0];
          if (!member) throw new Error('No se encuentra la ficha de socio asociada al cobro presencial.');
          const amountCents = Number(intent.amount_received || intent.amount || 0);
          const expectedCents = Math.round(Number(member.cuota_socio || 0) * 100);
          if (!amountCents) throw new Error('Stripe no ha confirmado ningún importe cobrado.');
          // El dinero ya está cobrado: nunca dejamos la ficha sin marcar; avisamos para revisar el descuadre.
          const avisosRevision = [];
          if (amountCents !== expectedCents) avisosRevision.push(`El importe cobrado (${amountCents / 100}€) no coincide con la cuota de la ficha (${expectedCents / 100}€). Revisar.`);
          const priorLogs = await base44.asServiceRole.entities.StripePaymentLog.filter({ payment_intent_id: intent.id });
          if (priorLogs?.length) {
            console.log('[stripe-webhook] Cobro presencial ya procesado; se omite duplicado.', { payment_intent_id: intent.id });
          } else {
            const subscriptionRequested = metadata.tipo_pago === 'suscripcion';
            let isSubscription = subscriptionRequested;
            const payDate = new Date(Number(intent.created || event.created || Date.now() / 1000) * 1000);
            const expiryDate = externalMembershipExpiry(payDate);
            const today = payDate.toISOString().slice(0, 10);
            const customerId = typeof intent.customer === 'string' ? intent.customer : intent.customer?.id || null;
            let charge = null;
            const chargeId = typeof intent.latest_charge === 'string' ? intent.latest_charge : intent.latest_charge?.id;
            if (chargeId) charge = await stripe.charges.retrieve(chargeId);

            let subscription = null;
            let generatedCardId = null;
            if (isSubscription) {
              generatedCardId = charge?.payment_method_details?.card_present?.generated_card || null;
              if (!customerId || intent.setup_future_usage !== 'off_session' || !generatedCardId) {
                // El cobro está confirmado, pero no se pudo guardar la tarjeta. No falseamos la modalidad como pago único.
                isSubscription = false;
                avisosRevision.push('El pago está confirmado, pero la renovación anual no se ha podido activar porque Stripe no devolvió una tarjeta guardada. Requiere revisión; no se ha convertido en pago único.');
              }
            }
            if (isSubscription) {
              try {
                await stripe.customers.update(customerId, {
                  invoice_settings: { default_payment_method: generatedCardId },
                });
                // Stripe Subscription Item PriceData requiere product (ID), no product_data.
                // Creamos el producto con clave idempotente para que los reintentos del webhook no dupliquen productos.
                const subscriptionProduct = await stripe.products.create({
                  name: 'Cuota anual socio CD Bustarviejo',
                  metadata: {
                    tipo: 'cuota_socio_terminal',
                    membership_id: membershipId,
                  },
                }, { idempotencyKey: `terminal-member-product-${intent.id}` });
                const trialEnd = new Date(payDate.getTime());
                trialEnd.setFullYear(trialEnd.getFullYear() + 1);
                subscription = await stripe.subscriptions.create({
                  customer: customerId,
                  items: [{
                    price_data: {
                      currency: 'eur',
                      unit_amount: expectedCents || amountCents,
                      product: subscriptionProduct.id,
                      recurring: { interval: 'year' },
                    },
                    quantity: 1,
                  }],
                  default_payment_method: generatedCardId,
                  trial_end: Math.floor(trialEnd.getTime() / 1000),
                  proration_behavior: 'none',
                  metadata: {
                    tipo: 'cuota_socio',
                    membership_id: membershipId,
                    temporada: String(metadata.temporada || member.temporada || ''),
                    email: String(member.email || metadata.email || ''),
                    user_email: String(member.email || metadata.email || ''),
                    es_socio_externo: String(member.es_socio_externo === true),
                    origen_pago: 'stripe_suscripcion',
                  },
                }, { idempotencyKey: `terminal-member-subscription-${intent.id}` });
              } catch (subscriptionError) {
                // El cobro ya está confirmado en Stripe: no bloqueamos el alta pagada por un fallo
                // secundario al crear la renovación. Dejamos la incidencia identificada para corregirla.
                isSubscription = false;
                avisosRevision.push(`El pago está cobrado, pero no se pudo crear la renovación anual: ${subscriptionError?.message || subscriptionError}. Requiere revisión; no se ha convertido en pago único.`);
                console.error('[stripe-webhook] No se pudo crear la suscripción tras el cobro confirmado:', subscriptionError?.message || subscriptionError);
              }
            }

            const nextCharge = subscription?.trial_end || subscription?.current_period_end || null;
            const updateData = {
              estado_pago: 'Pagado',
              metodo_pago: 'Tarjeta',
              activo: true,
              origen_pago: subscriptionRequested ? (subscription ? 'stripe_suscripcion' : 'stripe_suscripcion_pendiente') : 'stripe_unico',
              renovacion_automatica: Boolean(subscription),
              fecha_alta: today,
              fecha_pago: today,
              fecha_vencimiento: expiryDate,
              fecha_ultimo_cobro: payDate.toISOString(),
              stripe_customer_id: customerId || undefined,
              stripe_payment_intent_id: intent.id,
              stripe_subscription_id: subscription?.id || undefined,
              stripe_subscription_status: subscription?.status || undefined,
              fecha_proximo_cobro: nextCharge ? new Date(nextCharge * 1000).toISOString() : undefined,
              justificante_url: charge?.receipt_url || undefined,
              stripe_test_mode: event.livemode === false,
            };
            Object.keys(updateData).forEach(key => updateData[key] === undefined && delete updateData[key]);
            await base44.asServiceRole.entities.ClubMember.update(membershipId, updateData);
            await base44.asServiceRole.entities.StripePaymentLog.create({
              section: 'socios',
              amount: amountCents / 100,
              currency: 'eur',
              status: 'succeeded',
              payment_intent_id: intent.id,
              email: member.email || metadata.email || '',
              related_entity: 'ClubMember',
              related_id: membershipId,
              metadata: { ...metadata, stripe_subscription_id: subscription?.id || '' },
              notes: 'Cobro presencial confirmado mediante Stripe Terminal / Tap to Pay.',
              created_at: payDate.toISOString(),
            });

            if (member.es_socio_externo === true && member.carnet_email_enviado !== true && member.email) {
              try {
                let carnetToken = member.carnet_token;
                if (!carnetToken || carnetToken.length < 48) {
                  const bytes = crypto.getRandomValues(new Uint8Array(32));
                  carnetToken = Array.from(bytes, value => value.toString(16).padStart(2, '0')).join('');
                }
                const cardUrl = `https://app.cdbustarviejo.com/PublicMemberCard?token=${carnetToken}`;
                await sendEmailResend({
                  to: member.email,
                  subject: '🎫 Tu carnet digital de socio — CD Bustarviejo',
                  body: emailCarnetDigital({ nombre: member.nombre_completo, cardUrl }),
                });
                await base44.asServiceRole.entities.ClubMember.update(membershipId, {
                  carnet_token: carnetToken,
                  carnet_email_enviado: true,
                  carnet_enviado: true,
                  fecha_carnet_enviado: new Date().toISOString(),
                });
              } catch (emailError) {
                console.error('[stripe-webhook] No se pudo enviar el carnet digital del cobro presencial:', emailError?.message || emailError);
              }
            }
            try {
              await sendEmailResend({
                to: 'info@cdbustarviejo.com',
                subject: `${avisosRevision.length ? '⚠️ Revisar' : '✅'} Nuevo socio pagado (Tap to Pay) - ${member.nombre_completo}`,
                body: `Socio: ${member.nombre_completo}\nEmail: ${member.email}\nNúmero: ${member.numero_socio || 'pendiente'}\nImporte: ${amountCents / 100}€\nModalidad: ${isSubscription ? 'Renovación anual automática' : 'Pago único'}\nPaymentIntent: ${intent.id}${avisosRevision.length ? `\n\nATENCIÓN:\n- ${avisosRevision.join('\n- ')}` : ''}`,
              });
            } catch (emailError) {
              console.error('[stripe-webhook] No se pudo enviar el aviso interno del cobro presencial:', emailError?.message || emailError);
            }
            console.log('[stripe-webhook] Alta presencial confirmada.', { membership_id: membershipId, payment_intent_id: intent.id, subscription_id: subscription?.id || null });
          }
        } catch (terminalError) {
          terminalProcessingFailed = true;
          console.error('[stripe-webhook] Error procesando el cobro presencial de socio:', terminalError?.message || terminalError);
          throw terminalError;
        }
      }
    }

    if (event.type === 'checkout.session.completed' || event.type === 'checkout.session.async_payment_succeeded') {
      const session = event.data?.object || {};
      const metadata = session.metadata || {};
      const status = session.payment_status || session.status;
      console.log('[stripe-webhook] checkout.session.completed', { session_id: session.id, status, metadata });

      if (session?.payment_status === 'paid') {
        if (metadata.tipo === 'campus_2027' && metadata.campus_registration_id) {
          try {
            const isCampusTest = metadata.test_mode === 'true';
            if (isCampusTest !== (event.livemode === false)) throw new Error('El modo de pago no coincide con el modo declarado por la inscripción.');
            const rid=String(metadata.campus_registration_id);
            const regs=await base44.asServiceRole.entities.CampusRegistration.filter({id:rid});
            const reg=regs?.[0];
            if (!reg) throw new Error('Inscripción de Campus no encontrada.');
            const paid=Number(session.amount_total||0)/100;
            if (reg.stripe_session_id !== session.id) throw new Error('La sesión Stripe no coincide con la inscripción.');
            if (Math.abs(paid-Number(reg.importe_total||0))>0.01) throw new Error('El importe cobrado no coincide con el importe calculado.');
            const isNewMember=metadata.new_member==='true';
            if(isNewMember&&session.mode!=='subscription') throw new Error('El alta nueva de socio debe completarse mediante una suscripción anual de Stripe.');
            if(!isNewMember&&session.mode!=='payment') throw new Error('El pago del Campus no debe crear una suscripción si no se solicita un alta nueva de socio.');
            let paidSubscription=null;
            if(isNewMember){
              const subscriptionId=typeof session.subscription==='string'?session.subscription:session.subscription?.id;
              if(!subscriptionId) throw new Error('Stripe no ha asociado una suscripción a la sesión de alta de socio.');
              paidSubscription=await stripe.subscriptions.retrieve(subscriptionId);
              const subMeta=paidSubscription.metadata||{};
              if(paidSubscription.status!=='active') throw new Error('La suscripción de socio todavía no está activa tras el primer cobro.');
              if(subMeta.tipo!=='cuota_socio'||subMeta.campus_registration_id!==rid||subMeta.club_member_id!==String(metadata.club_member_id||'')) throw new Error('Los datos de la suscripción no coinciden con la inscripción del Campus.');
            }
            // TEST: confirmar todos los estados en los registros marcados como prueba, sin computarlos como actividad o ingresos reales.
            if(isCampusTest){
              const testMemberId=String(metadata.club_member_id||reg.club_member_id||'');
              const testCustomer=typeof paidSubscription?.customer==='string'?paidSubscription.customer:paidSubscription?.customer?.id|| (typeof session.customer==='string'?session.customer:session.customer?.id);
              const testPaidAt=new Date().toISOString();
              const testMembershipEnd=paidSubscription?.current_period_end?new Date(paidSubscription.current_period_end*1000):new Date(Date.now()+365*24*60*60*1000);
              const testKids=await base44.asServiceRole.entities.CampusParticipant.filter({registration_id:rid});
              for(const kid of testKids) if(kid.estado!=='confirmado') await base44.asServiceRole.entities.CampusParticipant.update(kid.id,{estado:'confirmado'});
              if(metadata.new_member==='true'&&testMemberId){
                const testMembers=await base44.asServiceRole.entities.ClubMember.filter({id:testMemberId});
                if(!testMembers?.[0]) throw new Error('No se encuentra la ficha de socio de prueba del Campus.');
                await base44.asServiceRole.entities.ClubMember.update(testMemberId,{
                  activo:true,estado_pago:'Pagado',renovacion_automatica:true,metodo_pago:'Tarjeta',origen_pago:'stripe_suscripcion',
                  fecha_alta:testPaidAt.slice(0,10),fecha_pago:testPaidAt.slice(0,10),cuota_socio:Number(reg.cuota_socio_incluida||25),
                  stripe_subscription_id:paidSubscription?.id||'',stripe_customer_id:testCustomer||'',stripe_subscription_status:paidSubscription?.status||'active',
                  fecha_ultimo_cobro:testPaidAt,fecha_proximo_cobro:testMembershipEnd.toISOString(),fecha_vencimiento:testMembershipEnd.toISOString().slice(0,10),
                  stripe_test_mode:true,notas:'[PRUEBA STRIPE TEST] Alta, primer cobro y renovación anual verificados en entorno de prueba. No computar como socio ni ingreso real.'
                });
              }
              await base44.asServiceRole.entities.CampusRegistration.update(rid,{
                estado:'confirmada',estado_pago:'pagado',estado_alta_socio:metadata.new_member==='true'?'pagado':reg.estado_alta_socio,
                stripe_subscription_id:paidSubscription?.id||'',stripe_customer_id:testCustomer||'',stripe_test_mode:true,
                notas:'[PRUEBA STRIPE TEST] Pago verificado por Stripe. Inscripción y participantes confirmados en entorno de prueba; excluidos de ingresos y aforo reales.'
              });
              console.log('[stripe-webhook] Campus TEST confirmado en registros aislados',{registration_id:rid,session_id:session.id,subscription_id:paidSubscription?.id||null});
            // El pago puede estar marcado como pagado aunque la inscripción siga en revisión (datos heredados de TEST). Reprocesamos hasta completar todos los estados.
            } else if (reg.estado !== 'confirmada' || (metadata.new_member === 'true' && reg.estado_alta_socio !== 'pagado')) {
              const kids=await base44.asServiceRole.entities.CampusParticipant.filter({registration_id:rid});
              for (const kid of kids) if (kid.estado !== 'confirmado') await base44.asServiceRole.entities.CampusParticipant.update(kid.id,{estado:'confirmado'});
              const memberId=String(metadata.club_member_id||reg.club_member_id||'');
              if (metadata.new_member==='true' && memberId) {
                const members=await base44.asServiceRole.entities.ClubMember.filter({id:memberId});
                if (!members?.[0]) throw new Error('No se encuentra el alta de socio del Campus.');
                const membershipEnd=paidSubscription?.current_period_end?new Date(paidSubscription.current_period_end*1000):new Date(Date.now()+365*24*60*60*1000);
                const paidAt=new Date().toISOString();
                const subscriptionCustomer=typeof paidSubscription?.customer==='string'?paidSubscription.customer:paidSubscription?.customer?.id;
                await base44.asServiceRole.entities.ClubMember.update(memberId,{estado_pago:'Pagado',activo:true,metodo_pago:'Tarjeta',origen_pago:'stripe_suscripcion',fecha_alta:paidAt.slice(0,10),fecha_pago:paidAt.slice(0,10),cuota_socio:Number(reg.cuota_socio_incluida||25),renovacion_automatica:true,stripe_subscription_id:paidSubscription.id,stripe_customer_id:subscriptionCustomer||'',stripe_subscription_status:'active',fecha_ultimo_cobro:paidAt,fecha_proximo_cobro:membershipEnd.toISOString(),fecha_vencimiento:membershipEnd.toISOString().slice(0,10),notas:'Alta de socio confirmada mediante suscripción anual de Stripe vinculada al Campus Deportivo '+String(reg.temporada||'2027')+'.'});
              }
              const weekLabels={S1:'28 junio–2 julio',S2:'5–9 julio',S3:'12–16 julio',S4:'19–23 julio',S5:'26–30 julio'};
              const safe=v=>String(v||'').replace(/[&<>"]/g,'');
              const participantHtml=kids.map(k=>'<li><strong>'+safe(k.nombre)+'</strong> — '+(k.semanas_ocupadas||[]).map(w=>weekLabels[w]||w).join(', ')+'</li>').join('');
              const nextCharge=paidSubscription?.current_period_end?new Date(paidSubscription.current_period_end*1000).toLocaleDateString('es-ES'):'la fecha que figura en Stripe';
              const membership=metadata.new_member==='true'?'<p><strong>¡Bienvenido/a al C.D. Bustarviejo!</strong><br>Te confirmamos el alta como socio/a. La cuota anual es de '+Number(reg.cuota_socio_incluida||25).toFixed(2).replace('.',',')+' €, con renovación automática anual mediante Stripe. El próximo cobro está previsto para el <strong>'+nextCharge+'</strong>. Puedes solicitar la cancelación de la renovación antes de ese próximo cobro escribiendo a info@cdbustarviejo.com.</p>':(reg.es_socio?'<p>Se ha aplicado la tarifa de socio verificada.</p>':'');
              const html=baseLayout('#ea580c','¡INSCRIPCIÓN CONFIRMADA!','✅','<p>Hola <strong>'+safe(reg.adulto_nombre)+'</strong>,</p><p>Hemos recibido correctamente el pago del Campus Deportivo 2027. ¡Tu inscripción está confirmada!</p>'+'<p><strong>Referencia:</strong> '+safe(metadata.reference||rid)+'</p><p><strong>Participantes y semanas:</strong></p><ul>'+participantHtml+'</ul><p><strong>Importe abonado:</strong> '+paid.toFixed(2).replace('.',',')+' €</p>'+membership+'<p>En los próximos días os enviaremos la información práctica para el inicio del campus.</p><p>¡Muchas gracias por confiar en el CD Bustarviejo!</p>');
              if(!isCampusTest) await sendEmailResend({to:reg.adulto_email,subject:'Campus Deportivo 2027 · Inscripción confirmada',body:html});
              if (metadata.new_member === 'true' && memberId && !isCampusTest) {
                let memberForEmail=(await base44.asServiceRole.entities.ClubMember.filter({id:memberId}))?.[0];
                if (memberForEmail && memberForEmail.carnet_email_enviado !== true) {
                  await sendEmailResend({to:memberForEmail.email||reg.adulto_email,subject:'¡Bienvenida como nueva socia del CD Bustarviejo!',body:emailBienvenida({nombre:memberForEmail.nombre_completo||reg.adulto_nombre,numeroSocio:memberForEmail.numero_socio,temporada:memberForEmail.temporada,dni:memberForEmail.dni})});
                  await base44.asServiceRole.entities.ClubMember.update(memberId,{carnet_email_enviado:true,carnet_enviado:true,fecha_carnet_enviado:new Date().toISOString()});
                  memberForEmail={...memberForEmail,carnet_email_enviado:true};
                }
                if (memberForEmail && memberForEmail.carnet_digital_email_enviado !== true) {
                  const recipient=memberForEmail.email||reg.adulto_email;
                  if (!recipient) throw new Error('El nuevo socio no tiene email para enviar el carnet digital.');
                  let carnetToken=memberForEmail.carnet_token;
                  if (!carnetToken || carnetToken.length < 48) {
                    const bytes=crypto.getRandomValues(new Uint8Array(32));
                    carnetToken=Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
                    await base44.asServiceRole.entities.ClubMember.update(memberId,{carnet_token:carnetToken});
                  }
                  const cardUrl=`https://app.cdbustarviejo.com/PublicMemberCard?token=${carnetToken}`;
                  await sendEmailResend({to:recipient,subject:'🎫 Tu carnet digital de socio — CD Bustarviejo',body:emailCarnetDigital({nombre:memberForEmail.nombre_completo||reg.adulto_nombre,cardUrl})});
                  await base44.asServiceRole.entities.ClubMember.update(memberId,{carnet_digital_email_enviado:true,fecha_carnet_digital_enviado:new Date().toISOString()});
                }
              }
              const stripeCustomer=typeof paidSubscription?.customer==='string'?paidSubscription.customer:paidSubscription?.customer?.id;
              await base44.asServiceRole.entities.CampusRegistration.update(rid,{estado:'confirmada',estado_pago:'pagado',estado_alta_socio:metadata.new_member==='true'?'pagado':reg.estado_alta_socio,stripe_payment_intent:session.payment_intent||'',stripe_subscription_id:paidSubscription?.id||'',stripe_customer_id:stripeCustomer||'',notas:metadata.new_member==='true'?'Pago confirmado. Campus y alta de socio con renovación automática anual confirmados.':'Pago confirmado. Inscripción, participantes y plazas completados.'});
              if(!isCampusTest) try { await sendEmailResend({to:'info@cdbustarviejo.com',subject:'Nueva inscripción pagada · Campus 2027',body:'Referencia: '+(metadata.reference||rid)+'\nResponsable: '+reg.adulto_nombre+'\nEmail: '+reg.adulto_email+'\nParticipantes: '+kids.map(k=>k.nombre).join(', ')+'\nImporte: '+paid.toFixed(2)+' €'}); } catch(adminErr) { console.error('[stripe-webhook] Email admin Campus:',adminErr?.message||adminErr); }
            }
            console.log('[stripe-webhook] Campus 2027 confirmado',{registration_id:rid,session_id:session.id});
          } catch(campusErr) {
            campusProcessingFailed = true;
            console.error('[stripe-webhook] Error Campus 2027:',campusErr?.message||campusErr);
            throw campusErr;
          }
        }
        // Fallback log: si el tipo no es uno de los conocidos, registramos igualmente
        try {
          const tipo = metadata?.tipo;
          if (!['campus_2027','pago_cuota','pago_cuota_batch','loteria','cuota_socio','porra_eurocopa','prepago_inscripcion','prepago_renovacion'].includes(tipo)) {
            await base44.asServiceRole.entities.StripePaymentLog.create({
              section: 'extra',
              amount: Number(session.amount_total || 0) / 100,
              currency: session.currency || 'eur',
              status: 'succeeded',
              session_id: session.id,
              payment_intent_id: session.payment_intent || null,
              email: session.customer_details?.email || session.customer_email || metadata.user_email,
              related_entity: 'Unknown',
              related_id: null,
              metadata,
              created_at: new Date().toISOString()
            });
          }
        } catch (logErr) {
          console.error('[stripe-webhook] Error guardando log Stripe (fallback):', logErr?.message || logErr);
        }
        const today = new Date().toISOString().slice(0,10);

        // ============ LANDING SUBMISSION (Constructor de páginas) ============
        if (metadata.tipo === 'landing_submission' && metadata.submission_id) {
          try {
            await base44.asServiceRole.entities.StripePaymentLog.create({
              section: 'landing_submission',
              amount: Number(session.amount_total || 0) / 100,
              currency: session.currency || 'eur',
              status: 'succeeded',
              session_id: session.id,
              payment_intent_id: session.payment_intent || null,
              email: session.customer_details?.email || session.customer_email || metadata.user_email,
              related_entity: 'LandingSubmission',
              related_id: metadata.submission_id,
              metadata,
              created_at: new Date().toISOString()
            });

            const submission = await base44.asServiceRole.entities.LandingSubmission.get(metadata.submission_id);
            if (submission && submission.pago_estado !== 'pagado') {
              await base44.asServiceRole.entities.LandingSubmission.update(metadata.submission_id, {
                pago_estado: 'pagado',
                estado: 'nuevo',
                pago_fecha: new Date().toISOString(),
                pago_stripe_payment_intent: session.payment_intent || null,
              });

              // Disparar email de confirmación (best-effort)
              try {
                base44.asServiceRole.functions
                  .invoke('sendLandingConfirmation', { submissionId: metadata.submission_id })
                  .catch(() => {});
              } catch {}

              // Push al admin (best-effort)
              try {
                base44.asServiceRole.functions
                  .invoke('notifyLandingSubmission', { submissionId: metadata.submission_id })
                  .catch(() => {});
              } catch {}

              // Actualizar estadísticas de la landing
              try {
                if (submission.landing_page_id) {
                  const page = await base44.asServiceRole.entities.LandingPage.get(submission.landing_page_id);
                  const stats = page?.estadisticas || {};
                  await base44.asServiceRole.entities.LandingPage.update(submission.landing_page_id, {
                    estadisticas: {
                      ...stats,
                      inscripciones: (stats.inscripciones || 0) + 1,
                      ultima_inscripcion: new Date().toISOString(),
                    },
                  });
                }
              } catch {}
            }
            console.log('[stripe-webhook] LandingSubmission confirmada via webhook', metadata.submission_id);
          } catch (e) {
            console.error('[stripe-webhook] Error procesando landing_submission:', e?.message || e);
          }
        }

        // Caso 1: pago individual de cuota
        if (metadata.tipo === 'pago_cuota' && metadata.payment_id) {
          try {
            // Log Stripe (cuotas) - antes de actualizar BD
            try {
              await base44.asServiceRole.entities.StripePaymentLog.create({
                section: 'cuotas',
                amount: Number(session.amount_total || 0) / 100,
                currency: session.currency || 'eur',
                status: 'succeeded',
                session_id: session.id,
                payment_intent_id: session.payment_intent || null,
                email: session.customer_details?.email || session.customer_email || metadata.user_email,
                related_entity: 'Payment',
                related_id: metadata.payment_id,
                metadata,
                created_at: new Date().toISOString()
              });
            } catch (logErr) {
              console.error('[stripe-webhook] Error guardando log Stripe (cuotas-pre):', logErr?.message || logErr);
            }
            const updated = await base44.asServiceRole.entities.Payment.update(metadata.payment_id, {
              estado: 'Pagado',
              fecha_pago: today,
              metodo_pago: 'Tarjeta',
            });
            console.log('[stripe-webhook] Payment marcado Pagado', { payment_id: metadata.payment_id });



            // Enviar emails a los tutores
            try {
              const payments = await base44.asServiceRole.entities.Payment.filter({ id: metadata.payment_id });
              const payment = payments?.[0];
              if (payment?.jugador_id) {
                const players = await base44.asServiceRole.entities.Player.filter({ id: payment.jugador_id });
                const player = players?.[0];
                const recipients = [];
                if (player?.email_padre) recipients.push(player.email_padre);
                if (player?.email_tutor_2 && !recipients.includes(player.email_tutor_2)) recipients.push(player.email_tutor_2);
                for (const to of recipients) {
                  await sendEmailResend({
                    to,
                    subject: `✅ Pago confirmado - ${payment.jugador_nombre}`,
                    body: `Hemos recibido tu pago de ${payment.cantidad}€ (${payment.mes}).\nEstado: Pagado.\nGracias por tu colaboración.\n\nCD Bustarviejo`
                  });
                }
              }
            } catch (emailErr) {
              console.error('[stripe-webhook] Error enviando email Payment:', emailErr?.message || emailErr);
            }
          } catch (e) {
            console.error('[stripe-webhook] Error actualizando Payment:', e?.message || e);
          }
        }

        // ============ PREPAGO DE RENOVACIÓN (idempotente: Stripe puede repetir eventos) ============
        if (metadata.tipo === 'prepago_renovacion' && metadata.prepago_id) {
          try {
            const prepago = await base44.asServiceRole.entities.PrepagoInscripcion.get(metadata.prepago_id);
            if (!prepago) {
              console.error('[stripe-webhook] Prepago de renovación no encontrado', metadata.prepago_id);
            } else if (prepago.estado === 'Consumido' || prepago.estado === 'Pagado') {
              console.log('[stripe-webhook] Renovación ya procesada', prepago.id);
            } else if (prepago.tipo_operacion !== 'renovacion' || prepago.stripe_session_id !== session.id || session.payment_status !== 'paid') {
              console.error('[stripe-webhook] Validación de renovación no superada', { prepago_id: prepago.id, session_id: session.id, estado: prepago.estado });
            } else {
              const paid = Number(session.amount_total || 0) / 100;
              if (Math.abs(paid - Number(prepago.importe_primer_pago || 0)) > 0.01) {
                console.error('[stripe-webhook] Importe de renovación no coincide', { expected: prepago.importe_primer_pago, paid });
              } else {
                const player = await base44.asServiceRole.entities.Player.get(prepago.player_id);
                if (!player) throw new Error('Jugador de renovación no encontrado');
                await base44.asServiceRole.entities.Player.update(player.id, {
                  estado_renovacion: 'renovado', activo: true, tipo_inscripcion: 'Renovación',
                  temporada_renovacion: prepago.temporada, fecha_renovacion: new Date().toISOString(),
                  deporte: prepago.categoria,
                });
                const pagos = Array.isArray(prepago.pagos) ? prepago.pagos : [];
                const existing = await base44.asServiceRole.entities.Payment.filter({ jugador_id: player.id, temporada: prepago.temporada }, '-created_date', 500);
                for (const plan of pagos) {
                  const notaTag = '[STRIPE_RENOVACION:' + prepago.id + ':' + plan.mes + ']';
                  if (existing.some((p) => String(p.notas || '').includes(notaTag))) continue;
                  await base44.asServiceRole.entities.Payment.create({
                    jugador_id: player.id, jugador_nombre: player.nombre,
                    email_padre: player.email_padre || '', email_tutor_2: player.email_tutor_2 || '',
                    categoria_actividad: prepago.categoria, tipo_pago: prepago.tipo_pago,
                    mes: plan.mes, temporada: prepago.temporada, cantidad: Number(plan.cantidad) || 0,
                    estado: plan.estado_inicial === 'Pagado' ? 'Pagado' : 'Pendiente',
                    metodo_pago: plan.estado_inicial === 'Pagado' ? 'Tarjeta' : 'Transferencia',
                    fecha_pago: plan.estado_inicial === 'Pagado' ? new Date().toISOString().slice(0,10) : undefined,
                    notas: [prepago.descuento_hermano ? 'Descuento hermano: -' + prepago.descuento_hermano + '€' : '', notaTag, 'Stripe Checkout: ' + session.id].filter(Boolean).join(' · '),
                  });
                }
                await base44.asServiceRole.entities.PrepagoInscripcion.update(prepago.id, {
                  estado: 'Consumido', fecha_pago: new Date().toISOString(), fecha_consumo: new Date().toISOString(),
                  stripe_session_id: session.id,
                });
                try {
                  await base44.asServiceRole.entities.StripePaymentLog.create({
                    section: 'renovaciones', amount: paid, currency: session.currency || 'eur',
                    status: 'succeeded', session_id: session.id, payment_intent_id: session.payment_intent || null,
                    email: session.customer_details?.email || session.customer_email || prepago.user_email,
                    related_entity: 'PrepagoInscripcion', related_id: prepago.id, metadata,
                    created_at: new Date().toISOString(),
                  });
                } catch (logErr) { console.error('[stripe-webhook] log renovación:', logErr?.message || logErr); }
                console.log('[stripe-webhook] Renovación confirmada', { player_id: player.id, prepago_id: prepago.id, paid });
              }
            }
          } catch (e) {
            console.error('[stripe-webhook] Error procesando renovación anticipada:', e?.message || e);
          }
        }

        // ============ PREPAGO DE INSCRIPCIÓN (pago por adelantado, antes de crear al jugador) ============
        if (metadata.tipo === 'prepago_inscripcion' && metadata.prepago_id) {
          try {
            const prepago = await base44.asServiceRole.entities.PrepagoInscripcion.get(metadata.prepago_id);
            if (!prepago) {
              console.error('[stripe-webhook] Prepago no encontrado', { prepago_id: metadata.prepago_id });
            } else if (prepago.estado === 'Pagado' || prepago.estado === 'Consumido') {
              // Stripe puede repetir el evento: no se procesa dos veces
              console.log('[stripe-webhook] Prepago ya procesado', { prepago_id: prepago.id, estado: prepago.estado });
            } else {
              const importePagado = Number(session.amount_total || 0) / 100;
              if (Math.abs(importePagado - Number(prepago.importe_primer_pago)) > 0.01) {
                console.warn('[stripe-webhook] Importe del prepago no coincide', { esperado: prepago.importe_primer_pago, pagado: importePagado });
              }
              try {
                await base44.asServiceRole.entities.StripePaymentLog.create({
                  section: 'cuotas',
                  amount: importePagado,
                  currency: session.currency || 'eur',
                  status: 'succeeded',
                  session_id: session.id,
                  payment_intent_id: session.payment_intent || null,
                  email: session.customer_details?.email || session.customer_email || metadata.user_email,
                  related_entity: 'PrepagoInscripcion',
                  related_id: prepago.id,
                  metadata,
                  created_at: new Date().toISOString()
                });
              } catch (logErr) {
                console.error('[stripe-webhook] Error log prepago:', logErr?.message || logErr);
              }
              await base44.asServiceRole.entities.PrepagoInscripcion.update(prepago.id, {
                estado: 'Pagado',
                fecha_pago: new Date().toISOString(),
                stripe_session_id: session.id,
              });
              console.log('[stripe-webhook] Prepago marcado Pagado', { prepago_id: prepago.id });

              // Aviso al pagador: plaza reservada + recordatorio de terminar el formulario
              try {
                await sendEmailResend({
                  to: session.customer_details?.email || session.customer_email || prepago.user_email,
                  subject: `✅ Pago de inscripción recibido - ${prepago.categoria}`,
                  body: `Hemos recibido tu pago de ${importePagado}€ (${prepago.tipo_pago === 'Único' ? 'pago único' : 'cuota de junio'}) para la inscripción en ${prepago.categoria} (${prepago.temporada}).\n\nTu plaza está reservada. Para terminar, vuelve a la app y completa el formulario de inscripción del jugador. Si lo cerraste, tu pago queda guardado y no tendrás que volver a pagar.\n\nCD Bustarviejo`
                });
              } catch (emailErr) {
                console.error('[stripe-webhook] Error email prepago:', emailErr?.message || emailErr);
              }
            }
          } catch (e) {
            console.error('[stripe-webhook] Error procesando prepago:', e?.message || e);
          }
        }

        // Caso 2: pago por carrito/lote
        if (metadata.tipo === 'pago_cuota_batch') {
          try {
            // Buscar el lote por session.id (método más fiable) o por batch_id si llega
            let batches = await base44.asServiceRole.entities.BatchPayment.filter({ stripe_session_id: session.id });
            let batch = batches?.[0];
            if (!batch && metadata.batch_id) {
              batches = await base44.asServiceRole.entities.BatchPayment.filter({ id: metadata.batch_id });
              batch = batches?.[0];
            }

            if (batch) {
              // Actualizar estado del lote
              // Log Stripe (batch) - antes de actualizar BD
              try {
                await base44.asServiceRole.entities.StripePaymentLog.create({
                  section: 'cuotas_batch',
                  amount: Number(session.amount_total || 0) / 100,
                  currency: session.currency || 'eur',
                  status: 'succeeded',
                  session_id: session.id,
                  payment_intent_id: session.payment_intent || null,
                  email: session.customer_details?.email || session.customer_email || metadata.user_email,
                  related_entity: 'BatchPayment',
                  related_id: batch.id,
                  metadata,
                  created_at: new Date().toISOString()
                });
              } catch (logErr) {
                console.error('[stripe-webhook] Error guardando log Stripe (batch-pre):', logErr?.message || logErr);
              }

              await base44.asServiceRole.entities.BatchPayment.update(batch.id, {
                status: 'paid',
                paid_at: new Date().toISOString(),
              });

              // Marcar todos los payments del lote como Pagado y notificar
              const items = Array.isArray(batch.items) ? batch.items : [];
              for (const it of items) {
                if (!it?.payment_id) continue;
                try {
                  const updated = await base44.asServiceRole.entities.Payment.update(it.payment_id, {
                    estado: 'Pagado',
                    fecha_pago: today,
                    metodo_pago: 'Tarjeta',
                  });
                  try {
                    const payments = await base44.asServiceRole.entities.Payment.filter({ id: it.payment_id });
                    const payment = payments?.[0];
                    if (payment?.jugador_id) {
                      const players = await base44.asServiceRole.entities.Player.filter({ id: payment.jugador_id });
                      const player = players?.[0];
                      const recipients = [];
                      if (player?.email_padre) recipients.push(player.email_padre);
                      if (player?.email_tutor_2 && !recipients.includes(player.email_tutor_2)) recipients.push(player.email_tutor_2);
                      for (const to of recipients) {
                        await sendEmailResend({
                          to,
                          subject: `✅ Pago confirmado - ${payment.jugador_nombre}`,
                          body: `Hemos recibido tu pago de ${payment.cantidad}€ (${payment.mes}).\nEstado: Pagado.\nGracias por tu colaboración.\n\nCD Bustarviejo`
                        });
                      }
                    }
                  } catch (emailErr) {
                    console.error('[stripe-webhook] Error email batch payment:', emailErr?.message || emailErr);
                  }
                } catch (e) {
                  console.error('[stripe-webhook] Error marcando pago de lote:', it.payment_id, e?.message || e);
                }
              }
              console.log('[stripe-webhook] Lote pagado', { batch_id: batch.id, items: items.length });


            } else {
              console.warn('[stripe-webhook] Lote no encontrado para session', session.id);
            }
          } catch (e) {
            console.error('[stripe-webhook] Error procesando lote:', e?.message || e);
          }
        }

        // Plan Mensual: pago inicial completado → crear suscripción programada
        if (metadata.tipo === 'plan_mensual_inscripcion') {
          try {
            await base44.asServiceRole.entities.StripePaymentLog.create({
              section: 'plan_mensual',
              amount: Number(session.amount_total || 0) / 100,
              currency: session.currency || 'eur',
              status: 'succeeded',
              session_id: session.id,
              payment_intent_id: session.payment_intent || null,
              email: session.customer_details?.email || session.customer_email || metadata.user_email,
              related_entity: 'Payment',
              related_id: metadata.jugador_id,
              metadata,
              created_at: new Date().toISOString()
            });

            // Crear la suscripción con la tarjeta guardada
            let subscriptionId = null;
            try {
              const customerId = session.customer;
              const recurringPriceId = metadata.recurring_price_id;
              const cancelAtTs = Number(metadata.cancel_at || 0);

              if (customerId && recurringPriceId) {
                // Obtener la tarjeta guardada del customer
                const paymentMethods = await stripe.paymentMethods.list({
                  customer: customerId,
                  type: 'card',
                  limit: 1
                });
                const defaultPm = paymentMethods.data?.[0]?.id;

                if (defaultPm) {
                  // Establecer como método de pago por defecto
                  await stripe.customers.update(customerId, {
                    invoice_settings: { default_payment_method: defaultPm }
                  });

                  // Primer cobro recurrente: siempre 1 de septiembre
                  const now = new Date();
                  const septYear = now.getMonth() >= 8 ? now.getFullYear() + 1 : now.getFullYear();
                  const sept1 = new Date(septYear, 8, 1); // 1 de septiembre
                  const anchorTs = Math.floor(sept1.getTime() / 1000);

                  // Crear suscripción con trial_end (retrasa primer cobro hasta septiembre)
                  const subParams = {
                    customer: customerId,
                    items: [{ price: recurringPriceId }],
                    default_payment_method: defaultPm,
                    trial_end: anchorTs,
                    metadata: {
                      tipo: 'plan_mensual_cuota',
                      jugador_id: metadata.jugador_id,
                      jugador_nombre: metadata.jugador_nombre,
                      categoria: metadata.categoria,
                      temporada: metadata.temporada,
                      mensualidad: metadata.mensualidad,
                      num_meses: metadata.num_meses,
                      user_email: metadata.user_email
                    }
                  };
                  if (cancelAtTs > 0) subParams.cancel_at = cancelAtTs;

                  const subscription = await stripe.subscriptions.create(subParams);
                  subscriptionId = subscription.id;
                  console.log('[stripe-webhook] Plan Mensual: suscripción creada', subscriptionId, 'primer cobro recurrente:', new Date(anchorTs * 1000).toISOString());
                } else {
                  console.warn('[stripe-webhook] Plan Mensual: no se encontró tarjeta guardada para customer', customerId);
                }
              }
            } catch (subErr) {
              console.error('[stripe-webhook] Error creando suscripción:', subErr?.message || subErr);
            }

            // Buscar y marcar como Pagado el pago inicial del jugador
            const jugadorPayments = await base44.asServiceRole.entities.Payment.filter({
              jugador_id: metadata.jugador_id,
              tipo_pago: 'Plan Mensual',
              mes: 'Junio',
              estado: 'Pendiente'
            });
            const initialPayment = jugadorPayments?.[0];
            if (initialPayment) {
              await base44.asServiceRole.entities.Payment.update(initialPayment.id, {
                estado: 'Pagado',
                fecha_pago: today,
                metodo_pago: 'Tarjeta',
                stripe_subscription_id: subscriptionId || null,
                stripe_subscription_status: subscriptionId ? 'active' : null,
                plan_mensual_mensualidad: Number(metadata.mensualidad || 0),
                plan_mensual_meses: Number(metadata.num_meses || 0),
                plan_mensual_mes_fin: metadata.mes_fin || 'Mayo'
              });
              console.log('[stripe-webhook] Plan Mensual: pago inicial marcado Pagado, subscription:', subscriptionId);
            }

            // Notificar al padre
            try {
              const email = session.customer_details?.email || session.customer_email || metadata.user_email;
              if (email) {
                await sendEmailResend({
                  to: email,
                  subject: `✅ Plan Mensual activado - ${metadata.jugador_nombre}`,
                  body: `Hemos recibido tu pago inicial de ${metadata.pago_inicial}€ para ${metadata.jugador_nombre}.\n\nA partir de septiembre se cobrará automáticamente ${metadata.mensualidad}€/mes en tu tarjeta hasta ${metadata.mes_fin || 'Mayo'}.\n\nGracias por tu confianza.\n\nCD Bustarviejo`
                });
              }
            } catch (emailErr) {
              console.error('[stripe-webhook] Error email Plan Mensual:', emailErr?.message);
            }
          } catch (e) {
            console.error('[stripe-webhook] Error procesando Plan Mensual:', e?.message || e);
          }
        }

        // Caso: Cobro Extra (extra_charge)
        if (metadata.tipo === 'extra_charge' && metadata.extra_charge_id) {
          try {
            // Log Stripe
            try {
              await base44.asServiceRole.entities.StripePaymentLog.create({
                section: 'extra_charge',
                amount: Number(session.amount_total || 0) / 100,
                currency: session.currency || 'eur',
                status: 'succeeded',
                session_id: session.id,
                payment_intent_id: session.payment_intent || null,
                email: session.customer_details?.email || session.customer_email || metadata.user_email,
                related_entity: 'ExtraChargePayment',
                related_id: metadata.extra_charge_id,
                metadata,
                created_at: new Date().toISOString()
              });
            } catch (logErr) {
              console.error('[stripe-webhook] Error guardando log Stripe (extra_charge):', logErr?.message || logErr);
            }

            const payerEmail = session.customer_details?.email || session.customer_email || metadata.user_email;

            // Crear registro ExtraChargePayment
            const ecPayment = await base44.asServiceRole.entities.ExtraChargePayment.create({
              extra_charge_id: metadata.extra_charge_id,
              usuario_email: payerEmail,
              seleccion: (() => { try { return JSON.parse(metadata.seleccion || '[]'); } catch { return []; } })(),
              total: Number(session.amount_total || 0) / 100,
              metodo: 'Tarjeta',
              estado: 'Pagado',
              concepto: metadata.titulo || 'Cobro extra'
            });
            console.log('[stripe-webhook] ExtraChargePayment creado', { id: ecPayment.id, charge: metadata.extra_charge_id });

            // Notificar al pagador
            try {
              if (payerEmail) {
                await sendEmailResend({
                  to: payerEmail,
                  subject: `✅ Pago confirmado - ${metadata.titulo || 'Cobro extra'}`,
                  body: `Hemos recibido tu pago de ${(Number(session.amount_total || 0) / 100).toFixed(2)}€ para "${metadata.titulo || 'Cobro extra'}".\nEstado: Pagado.\nGracias.\n\nCD Bustarviejo`
                });
              }
            } catch (emailErr) {
              console.error('[stripe-webhook] Error email extra_charge:', emailErr?.message || emailErr);
            }

            // Notificar al admin
            try {
              await sendEmailResend({
                to: 'info@cdbustarviejo.com',
                subject: `✅ Cobro extra pagado (Stripe) - ${payerEmail}`,
                body: `Cobro extra "${metadata.titulo || ''}" pagado por ${payerEmail}.\nImporte: ${(Number(session.amount_total || 0) / 100).toFixed(2)}€`
              });
            } catch (emailErr) {
              console.error('[stripe-webhook] Error email admin extra_charge:', emailErr?.message || emailErr);
            }
          } catch (e) {
            console.error('[stripe-webhook] Error procesando extra_charge:', e?.message || e);
          }
        }

        // ============ PAYMENT LINK SIN METADATA ============
        // Socios que pagan desde Payment Links directos de Stripe (sin metadata.tipo)
        // El pre-registro se hizo via publicMemberRegister con el email
        if (!metadata.tipo || metadata.tipo === '') {
          const payerEmail = session.customer_details?.email || session.customer_email || '';
          const amountPaid = Number(session.amount_total || 0) / 100;

          // Solo procesar si parece una cuota de socio (25€)
          if (payerEmail && amountPaid >= 24 && amountPaid <= 26) {
            // Detectar si es suscripción o pago único por session.mode
            const plIsSuscripcion = session.mode === 'subscription';
            console.log('[stripe-webhook] Payment Link detectado (sin metadata), email:', payerEmail, 'modo:', session.mode, 'suscripción:', plIsSuscripcion);

            try {
              // Determinar temporada desde SeasonConfig (igual que publicMemberRegister)
              let tempActual;
              try {
                const seasonConfigs = await base44.asServiceRole.entities.SeasonConfig.list();
                const activeConfig = seasonConfigs.find(c => c.activa === true);
                tempActual = activeConfig?.temporada;
              } catch (e) {
                console.error('[stripe-webhook] Error obteniendo SeasonConfig:', e.message);
              }
              if (!tempActual) {
                const now = new Date();
                const yr = now.getFullYear();
                const mo = now.getMonth() + 1;
                tempActual = mo >= 7 ? `${yr}-${yr + 1}` : `${yr - 1}-${yr}`;
              }
              console.log('[stripe-webhook] Payment Link: temporada activa =', tempActual);

              // Buscar por email (case-insensitive: normalizar a minúsculas)
              const normalizedEmail = payerEmail.toLowerCase().trim();
              const allMembersForSearch = await base44.asServiceRole.entities.ClubMember.filter({ temporada: tempActual });
              const candidates = allMembersForSearch.filter(m => m.email?.toLowerCase().trim() === normalizedEmail);
              const pendingCandidates = candidates.filter(m => m.estado_pago !== 'Pagado');
              const pendingMember = pendingCandidates.length === 1 ? pendingCandidates[0] : null;
              if (pendingCandidates.length > 1) {
                console.error('[stripe-webhook] Payment Link ambiguo: varias fichas pendientes comparten email. No se asigna el cobro a ningún socio.');
              }

              // Calcular fecha_vencimiento (1 año desde la fecha de pago)
              const plPayDate = await getStripePaymentDate(stripe, session, event);
              const plFechaVenc = externalMembershipExpiry(plPayDate);

              // Obtener datos de suscripción si aplica
              let plStripeSubId = null;
              let plStripeCustomerId = session.customer || null;
              let plFechaProximoCobro = null;
              if (plIsSuscripcion && session.subscription) {
                plStripeSubId = session.subscription;
                try {
                  const plSub = await stripe.subscriptions.retrieve(session.subscription);
                  if (plSub.current_period_end) {
                    plFechaProximoCobro = new Date(plSub.current_period_end * 1000).toISOString();
                  }
                  // Añadir metadata a la suscripción para que futuras renovaciones se identifiquen
                  await stripe.subscriptions.update(session.subscription, {
                    metadata: {
                      ...plSub.metadata,
                      tipo: 'cuota_socio',
                      email: payerEmail,
                      temporada: tempActual,
                      ...(pendingMember?.id ? { membership_id: pendingMember.id } : {}),
                      es_socio_externo: 'true'
                    }
                  });
                } catch (subErr) {
                  console.error('[stripe-webhook] Error obteniendo suscripción Payment Link:', subErr?.message);
                }
              }

              const plUpdateData = {
                estado_pago: 'Pagado',
                metodo_pago: 'Tarjeta',
                activo: true,
                origen_pago: plIsSuscripcion ? 'stripe_suscripcion' : 'stripe_unico',
                renovacion_automatica: plIsSuscripcion,
                fecha_alta: today,
                fecha_pago: today,
                fecha_vencimiento: plFechaVenc,
                fecha_ultimo_cobro: new Date().toISOString(),
                ...(plStripeSubId ? { stripe_subscription_id: plStripeSubId } : {}),
                ...(plStripeCustomerId ? { stripe_customer_id: plStripeCustomerId } : {}),
                ...(plIsSuscripcion ? { stripe_subscription_status: 'active' } : {}),
                ...(plFechaProximoCobro ? { fecha_proximo_cobro: plFechaProximoCobro } : {}),
              };

              let finalMember = pendingMember;

              if (pendingMember) {
                await base44.asServiceRole.entities.ClubMember.update(pendingMember.id, plUpdateData);
                console.log('[stripe-webhook] Socio marcado Pagado via Payment Link:', pendingMember.id, payerEmail);
              } else if (pendingCandidates.length === 0) {
                // AUTO-CREAR socio: pagó por Payment Link sin pre-registro
                console.log('[stripe-webhook] Payment Link: no hay socio pendiente, auto-creando para', payerEmail);
                const customerName = session.customer_details?.name || payerEmail.split('@')[0] || '';
                const allMembersForPL = await base44.asServiceRole.entities.ClubMember.list();
                const currentYearPL = new Date().getFullYear();
                const membersThisYearPL = allMembersForPL.filter(m => m.numero_socio?.includes(`CDB-${currentYearPL}`));
                const nextNumberPL = membersThisYearPL.length + 1;
                const numeroSocioPL = `CDB-${currentYearPL}-${String(nextNumberPL).padStart(4, '0')}`;

                finalMember = await base44.asServiceRole.entities.ClubMember.create({
                  numero_socio: numeroSocioPL,
                  tipo_inscripcion: 'Nueva Inscripción',
                  nombre_completo: customerName,
                  email: payerEmail,
                  es_socio_externo: true,
                  cuota_socio: amountPaid,
                  temporada: tempActual,
                  notas: 'Socio auto-creado desde Payment Link (sin pre-registro web)',
                  ...plUpdateData,
                });
                console.log('[stripe-webhook] Socio AUTO-CREADO via Payment Link:', finalMember.id, numeroSocioPL);
              }

              // Log Stripe
              try {
                await base44.asServiceRole.entities.StripePaymentLog.create({
                  section: 'socios_payment_link',
                  amount: amountPaid,
                  currency: session.currency || 'eur',
                  status: 'succeeded',
                  session_id: session.id,
                  payment_intent_id: session.payment_intent || null,
                  email: payerEmail,
                  related_entity: 'ClubMember',
                  related_id: finalMember.id,
                  metadata: { source: 'payment_link', email: payerEmail, auto_created: !pendingMember },
                  created_at: new Date().toISOString()
                });
              } catch (logErr) {
                console.error('[stripe-webhook] Error log Payment Link:', logErr?.message);
              }

              // Emails
              try {
                await sendEmailResend({
                  to: payerEmail,
                  subject: '🎉 ¡Bienvenido/a al CD Bustarviejo!',
                  body: emailBienvenida({
                    nombre: finalMember.nombre_completo,
                    numeroSocio: finalMember.numero_socio,
                    temporada: tempActual,
                    dni: finalMember.dni || ''
                  })
                });
                await sendEmailResend({
                  to: 'info@cdbustarviejo.com',
                  subject: `✅ Nuevo socio pagado (Payment Link) - ${finalMember.nombre_completo}`,
                  body: `Socio pagado via Payment Link:\nNombre: ${finalMember.nombre_completo}\nEmail: ${payerEmail}\nNúmero: ${finalMember.numero_socio}\nTemporada: ${tempActual}${!pendingMember ? '\n⚠️ AUTO-CREADO (no se pre-registró en la web). Revisar datos.' : ''}`
                });
              } catch (emailErr) {
                console.error('[stripe-webhook] Error email Payment Link:', emailErr?.message);
              }
            } catch (plErr) {
              console.error('[stripe-webhook] Error procesando Payment Link:', plErr?.message);
            }
          }
        }

        // ============ PORRA EUROCOPA 2028 (entidades y enlaces independientes) ============
        if (metadata.tipo === 'porra_eurocopa' && metadata.participante_id) {
          try {
            const amountPaid = Number(session.amount_total || 0) / 100;
            const payerEmail = session.customer_details?.email || session.customer_email || metadata.user_email;
            // Confirmar primero el estado del participante: un fallo del registro auxiliar
            // nunca debe dejar una compra cobrada como pendiente.
            await base44.asServiceRole.entities.EurocopaParticipante.update(metadata.participante_id, {
              estado_pago: 'pagado', cantidad_pagada: amountPaid, fecha_pago: new Date().toISOString(),
              stripe_payment_intent: session.payment_intent || null
            });
            // Stripe puede reintentar eventos; no duplicar el registro contable de la misma sesión.
            try {
              const existingLogs = await base44.asServiceRole.entities.StripePaymentLog.filter({ session_id: session.id });
              if (!existingLogs.length) {
                await base44.asServiceRole.entities.StripePaymentLog.create({
                  section: 'porra_eurocopa', amount: amountPaid, currency: session.currency || 'eur',
                  status: 'succeeded', session_id: session.id, payment_intent_id: session.payment_intent || null,
                  email: payerEmail, related_entity: 'EurocopaParticipante', related_id: metadata.participante_id,
                  metadata, created_at: new Date().toISOString()
                });
              }
            } catch (logErr) {
              console.error('[stripe-webhook] No se pudo registrar el log de Eurocopa; pago confirmado igualmente:', logErr?.message || logErr);
            }
            const baseUrl = 'https://app.cdbustarviejo.com';
            const enlace = `${baseUrl}/Eurocopa2028MiPorra?token=${metadata.token_acceso}`;
            const nombre = String(metadata.nombre || '').replace(/[<>]/g, '');
            const alias = String(metadata.alias_equipo || 'Tu equipo').replace(/[<>]/g, '');
            const RESEND_API_KEY = Deno.env.get('RESEND_API_KEY');
            if (RESEND_API_KEY) {
              const html = `<!doctype html><html><body style="font-family:Arial,sans-serif;background:#f1f5f9;padding:24px;color:#1e293b"><div style="max-width:560px;margin:auto;background:white;border-radius:16px;overflow:hidden"><div style="background:#172554;color:white;padding:28px;text-align:center"><div style="font-size:44px">🏆</div><h1>¡Inscripción confirmada!</h1><p>Porra Eurocopa 2028 · CD Bustarviejo</p></div><div style="padding:28px"><p>Hola <strong>${nombre}</strong>,</p><p>Hemos recibido tu pago de <strong>${amountPaid.toFixed(2)} €</strong>. Tu equipo es <strong>${alias}</strong>.</p><p>Guarda este enlace mágico personal para completar y editar tus pronósticos:</p><p style="text-align:center;margin:28px 0"><a href="${enlace}" style="background:#ea580c;color:white;padding:14px 22px;border-radius:10px;text-decoration:none;font-weight:bold">ABRIR MI PORRA</a></p><p style="font-size:12px;color:#64748b;word-break:break-all">${enlace}</p><p>No compartas este enlace: permite acceder a tu porra.</p></div></div></body></html>`;
              await fetch('https://api.resend.com/emails', {method:'POST',headers:{Authorization:`Bearer ${RESEND_API_KEY}`,'Content-Type':'application/json'},body:JSON.stringify({from:'CD Bustarviejo <noreply@cdbustarviejo.com>',to:[payerEmail],subject:'🏆 Inscripción confirmada — Porra Eurocopa 2028',html})});
            }
            console.log('[stripe-webhook] Eurocopa 2028 participante pagado', metadata.participante_id);
          } catch (e) { console.error('[stripe-webhook] Error procesando porra Eurocopa:', e?.message || e); }
        }

        // ============ PORRA MUNDIAL 2026 ============
        if (metadata.tipo === 'porra' && metadata.participante_id) {
          try {
            const amountPaid = Number(session.amount_total || 0) / 100;
            const payerEmail = session.customer_details?.email || session.customer_email || metadata.user_email;
            const token = metadata.token_acceso;

            // Log
            try {
              await base44.asServiceRole.entities.StripePaymentLog.create({
                section: 'porra',
                amount: amountPaid,
                currency: session.currency || 'eur',
                status: 'succeeded',
                session_id: session.id,
                payment_intent_id: session.payment_intent || null,
                email: payerEmail,
                related_entity: 'PorraParticipante',
                related_id: metadata.participante_id,
                metadata,
                created_at: new Date().toISOString()
              });
            } catch (logErr) {
              console.error('[stripe-webhook] Error log porra:', logErr?.message);
            }

            // Marcar participante como pagado
            await base44.asServiceRole.entities.PorraParticipante.update(metadata.participante_id, {
              estado_pago: 'pagado',
              cantidad_pagada: amountPaid,
              fecha_pago: new Date().toISOString(),
              stripe_payment_intent: session.payment_intent || null,
            });
            console.log('[stripe-webhook] Porra: participante marcado pagado', metadata.participante_id);

            // Email con enlace mágico
            const baseUrl = 'https://app.cdbustarviejo.com';
            const enlaceMagico = `${baseUrl}/PorraMiPorra?token=${token}`;
            const aliasSafe = (metadata.alias_equipo || 'Tu equipo').replace(/[<>]/g, '');
            const nombreSafe = (metadata.nombre || '').replace(/[<>]/g, '');

            const emailHtml = `<!DOCTYPE html><html><head><meta charset="utf-8"></head><body style="font-family:'Segoe UI',Arial,sans-serif;margin:0;padding:0;background:#f1f5f9">
<div style="max-width:600px;margin:0 auto;background:#ffffff">
<div style="background:linear-gradient(135deg,#dc2626,#ea580c,#f59e0b);padding:40px 24px;text-align:center">
<div style="font-size:64px;margin-bottom:8px">🏆</div>
<h1 style="color:#ffffff;margin:0;font-size:28px;font-weight:900;letter-spacing:-0.5px">¡Estás dentro!</h1>
<p style="color:rgba(255,255,255,0.95);margin:8px 0 0;font-size:16px;font-weight:600">Porra Mundial 2026 · CD Bustarviejo</p>
</div>
<div style="padding:32px 24px">
<p style="margin:0 0 16px;font-size:16px;color:#1e293b">Hola <strong>${nombreSafe}</strong>,</p>
<p style="margin:0 0 16px;font-size:15px;color:#475569;line-height:1.6">¡Hemos recibido tu pago de <strong>${amountPaid.toFixed(2)}€</strong> para participar en la <strong style="color:#ea580c">Porra del Mundial 2026</strong>! 🎉</p>
<div style="background:linear-gradient(135deg,#fff7ed,#fed7aa);border:2px solid #fb923c;border-radius:12px;padding:20px;margin:20px 0;text-align:center">
<p style="margin:0 0 4px;font-size:12px;color:#9a3412;text-transform:uppercase;letter-spacing:1px;font-weight:700">Tu equipo</p>
<p style="margin:0;font-size:22px;font-weight:900;color:#7c2d12">${aliasSafe}</p>
</div>
<div style="background:#fef3c7;border-left:4px solid #f59e0b;padding:16px;border-radius:8px;margin:20px 0">
<p style="margin:0 0 6px;font-size:13px;color:#78350f;font-weight:700">🔐 IMPORTANTE: tu enlace mágico</p>
<p style="margin:0;font-size:13px;color:#92400e;line-height:1.5">Este es tu único acceso a tu porra (no usamos contraseñas). <strong>Guarda este email</strong> y añade el enlace a favoritos.</p>
</div>
<div style="text-align:center;margin:28px 0">
<a href="${enlaceMagico}" style="display:inline-block;background-color:#dc2626;color:#ffffff;text-decoration:none;padding:16px 36px;border-radius:12px;font-weight:900;font-size:16px;box-shadow:0 8px 20px rgba(220,38,38,0.3);letter-spacing:0.3px">
🏆 EMPEZAR A PREDECIR
</a>
</div>
<p style="margin:8px 0;font-size:11px;color:#94a3b8;text-align:center;word-break:break-all">Si el botón no funciona, copia este enlace:<br/><a href="${enlaceMagico}" style="color:#ea580c">${enlaceMagico}</a></p>
<div style="background:#f1f5f9;border-radius:8px;padding:16px;margin:24px 0;font-size:13px;color:#475569;line-height:1.6">
<p style="margin:0 0 8px;font-weight:700;color:#1e293b">📋 ¿Qué tienes que hacer?</p>
<p style="margin:4px 0">✅ Predecir los 72 partidos de la fase de grupos (1/X/2)</p>
<p style="margin:4px 0">✅ Montar tu bracket: 16avos, 8vos, cuartos, semis y final</p>
<p style="margin:4px 0">✅ Elegir 3er puesto y predicciones especiales (mejor jugador, goleador...)</p>
<p style="margin:8px 0 0;font-size:12px;color:#94a3b8">⏰ Tienes hasta el inicio del Mundial para completar tu porra</p>
</div>
<p style="margin:20px 0 0;font-size:14px;color:#475569">¡Mucha suerte! Que gane el mejor profeta. 🍀</p>
<p style="margin:8px 0 0;font-size:13px;color:#64748b"><strong>CD Bustarviejo</strong> · Tu club de siempre 💚</p>
</div>
<div style="background:#1e293b;padding:20px;text-align:center;color:#94a3b8;font-size:11px">
<p style="margin:0">© ${new Date().getFullYear()} CD Bustarviejo · Porra Mundial 2026</p>
<p style="margin:6px 0 0">El ${metadata.comision_club || '10'}% del bote va destinado al club</p>
</div>
</div></body></html>`;

            // ✉️ Resend directo (NO consume créditos de integración Base44)
            const RESEND_API_KEY = Deno.env.get('RESEND_API_KEY');
            if (RESEND_API_KEY) {
              try {
                const r1 = await fetch('https://api.resend.com/emails', {
                  method: 'POST',
                  headers: { 'Authorization': `Bearer ${RESEND_API_KEY}`, 'Content-Type': 'application/json' },
                  body: JSON.stringify({
                    from: 'CD Bustarviejo <noreply@cdbustarviejo.com>',
                    to: [payerEmail],
                    subject: `🏆 ¡Estás en la Porra del Mundial 2026! Tu enlace mágico dentro`,
                    html: emailHtml,
                  }),
                });
                if (r1.ok) {
                  console.log('[stripe-webhook] Porra: email mágico enviado vía Resend a', payerEmail);
                } else {
                  console.error('[stripe-webhook] Resend error porra:', r1.status, await r1.text());
                }
              } catch (emailErr) {
                console.error('[stripe-webhook] Error email porra:', emailErr?.message || emailErr);
              }

              // Notificar al admin (también vía Resend)
              try {
                await fetch('https://api.resend.com/emails', {
                  method: 'POST',
                  headers: { 'Authorization': `Bearer ${RESEND_API_KEY}`, 'Content-Type': 'application/json' },
                  body: JSON.stringify({
                    from: 'CD Bustarviejo <noreply@cdbustarviejo.com>',
                    to: ['info@cdbustarviejo.com'],
                    subject: `🏆 Nueva porra: ${aliasSafe} (${amountPaid}€)`,
                    html: `<p>Nueva participante en la Porra Mundial 2026:</p><ul><li><strong>Nombre:</strong> ${nombreSafe}</li><li><strong>Alias:</strong> ${aliasSafe}</li><li><strong>Email:</strong> ${payerEmail}</li><li><strong>Importe:</strong> ${amountPaid}€</li><li><strong>ID:</strong> ${metadata.participante_id}</li></ul>`,
                  }),
                });
              } catch {}
            } else {
              console.warn('[stripe-webhook] Porra: RESEND_API_KEY no configurada');
            }
          } catch (e) {
            console.error('[stripe-webhook] Error procesando Porra:', e?.message || e);
          }
        }

        // NUEVO: Lotería de Navidad
        if (metadata.tipo === 'loteria') {
          try {
            // Log Stripe (lotería)
            try {
              await base44.asServiceRole.entities.StripePaymentLog.create({
                section: 'loteria',
                amount: Number(session.amount_total || 0) / 100,
                currency: session.currency || 'eur',
                status: 'succeeded',
                session_id: session.id,
                payment_intent_id: session.payment_intent || null,
                email: session.customer_details?.email || session.customer_email || metadata.user_email,
                related_entity: 'LotteryOrder',
                related_id: metadata.order_id || null,
                metadata,
                created_at: new Date().toISOString()
              });
            } catch (logErr) {
              console.error('[stripe-webhook] Error guardando log Stripe (lotería-pre):', logErr?.message || logErr);
            }

            let orderId = metadata.order_id || null;

            if (orderId) {
              await base44.asServiceRole.entities.LotteryOrder.update(orderId, {
                pagado: true,
                metodo_pago: 'Tarjeta'
              });
              console.log('[stripe-webhook] Lotería marcada como pagada', { order_id: orderId });
            } else {
              // Crear pedido tras pago exitoso (sin pedido provisional)
              const newOrder = await base44.asServiceRole.entities.LotteryOrder.create({
                jugador_id: metadata.jugador_id || null,
                jugador_nombre: metadata.jugador_nombre || '',
                jugador_categoria: metadata.jugador_categoria || '',
                email_padre: session.customer_details?.email || session.customer_email || metadata.user_email || '',
                telefono: metadata.telefono || '',
                numero_decimos: Number(metadata.numero_decimos || 0),
                precio_por_decimo: Number(metadata.precio_por_decimo || 0),
                total: Number(metadata.total || 0),
                estado: 'Solicitado',
                pagado: true,
                metodo_pago: 'Tarjeta',
                justificante_url: '',
                temporada: metadata.temporada || '',
                notas: metadata.notas || ''
              });
              orderId = newOrder.id;
              console.log('[stripe-webhook] Lotería creada tras pago', { order_id: orderId });
            }

            // Notificar por email
            try {
              const orders = await base44.asServiceRole.entities.LotteryOrder.filter({ id: orderId });
              const order = orders?.[0];
              const recipients = [];
              if (order?.email_padre) recipients.push(order.email_padre);
              if (order?.jugador_id) {
                const players = await base44.asServiceRole.entities.Player.filter({ id: order.jugador_id });
                const player = players?.[0];
                if (player?.email_tutor_2 && !recipients.includes(player.email_tutor_2)) recipients.push(player.email_tutor_2);
              }
              for (const to of recipients) {
                await sendEmailResend({
                  to,
                  subject: '✅ Pago de Lotería confirmado',
                  body: `Hemos recibido tu pago de Lotería. Pedido: ${order?.numero_decimos || ''} décimos.\nEstado: Pagado.\n¡Gracias y mucha suerte!\n\nCD Bustarviejo`
                });
              }
            } catch (emailErr) {
              console.error('[stripe-webhook] Error enviando email Lotería:', emailErr?.message || emailErr);
            }
          } catch (e) {
            console.error('[stripe-webhook] Error procesando Lotería:', e?.message || e);
          }
        }

        // NUEVO: Cuota de socio (pago desde la app, web o Payment Link con metadata)
        if (metadata.tipo === 'cuota_socio') {
          const temporada = metadata.temporada || '';
          // Log Stripe (socios) - antes de actualizar BD
          try {
            await base44.asServiceRole.entities.StripePaymentLog.create({
              section: 'socios',
              amount: Number(session.amount_total || 0) / 100,
              currency: session.currency || 'eur',
              status: 'succeeded',
              session_id: session.id,
              payment_intent_id: session.payment_intent || null,
              email: session.customer_details?.email || session.customer_email || metadata.user_email,
              related_entity: 'ClubMember',
              related_id: metadata.membership_id || null,
              metadata,
              created_at: new Date().toISOString()
            });
          } catch (logErr) {
            console.error('[stripe-webhook] Error guardando log Stripe (socios-pre):', logErr?.message || logErr);
          }
          const membershipId = metadata.membership_id;
          const email = session.customer_details?.email || session.customer_email || metadata.user_email;

          // Determinar origen_pago y si es suscripción
          const isSuscripcion = session.mode === 'subscription';
          const origenPago = metadata.origen_pago || (isSuscripcion ? 'stripe_suscripcion' : 'stripe_unico');

          // La landing pública crea socios externos: un año exacto desde el cobro confirmado.
          // No aplicar esta regla a altas originadas dentro de la app.
          const payDate = await getStripePaymentDate(stripe, session, event);
          const fechaVencimiento = metadata.es_socio_externo === 'true'
            ? externalMembershipExpiry(payDate)
            : undefined;

          // Datos de suscripción si aplica
          let stripeSubId = null;
          let stripeCustomerId = session.customer || null;
          let fechaProximoCobro = null;
          if (isSuscripcion && session.subscription) {
            stripeSubId = session.subscription;
            try {
              const sub = await stripe.subscriptions.retrieve(session.subscription);
              if (sub.current_period_end) {
                fechaProximoCobro = new Date(sub.current_period_end * 1000).toISOString();
              }
            } catch (subErr) {
              console.error('[stripe-webhook] Error obteniendo datos suscripción socio:', subErr?.message);
            }
          }

          // Campos comunes para actualizar/crear
          const memberUpdateData = {
            estado_pago: 'Pagado',
            metodo_pago: 'Tarjeta',
            activo: true,
            origen_pago: origenPago,
            renovacion_automatica: isSuscripcion,
            fecha_alta: today,
            fecha_pago: today,
            ...(fechaVencimiento ? { fecha_vencimiento: fechaVencimiento } : {}),
            fecha_ultimo_cobro: new Date().toISOString(),
            stripe_customer_id: stripeCustomerId || undefined,
            stripe_subscription_id: stripeSubId || undefined,
            stripe_subscription_status: isSuscripcion ? 'active' : undefined,
            fecha_proximo_cobro: fechaProximoCobro || undefined,
          };
          // Remove undefined keys
          Object.keys(memberUpdateData).forEach(k => memberUpdateData[k] === undefined && delete memberUpdateData[k]);

          let member = null;

          // 1. Si viene con membership_id → ya existía, marcar Pagado + rellenar datos del metadata
          if (membershipId) {
            try {
              // Enriquecer con datos del formulario que vienen en metadata
              const enrichData = {};
              if (metadata.dni) enrichData.dni = metadata.dni;
              if (metadata.telefono) enrichData.telefono = metadata.telefono;
              if (metadata.direccion) enrichData.direccion = metadata.direccion;
              if (metadata.municipio) enrichData.municipio = metadata.municipio;
              if (metadata.nombre_completo) enrichData.nombre_completo = metadata.nombre_completo;
              if (metadata.referido_por) enrichData.referido_por = metadata.referido_por;
              if (metadata.es_segundo_progenitor === 'true') enrichData.es_segundo_progenitor = true;
              
              await base44.asServiceRole.entities.ClubMember.update(membershipId, { ...memberUpdateData, ...enrichData });
              const members = await base44.asServiceRole.entities.ClubMember.filter({ id: membershipId });
              member = members?.[0] || null;
              console.log('[stripe-webhook] ClubMember marcado Pagado + datos enriquecidos', { membership_id: membershipId, origen_pago: origenPago, enrichedFields: Object.keys(enrichData) });
            } catch (e) {
              console.error('[stripe-webhook] Error actualizando ClubMember:', e?.message || e);
            }
          } else if (email) {
            // 2. Buscar por email+temporada
            try {
              const candidates = await base44.asServiceRole.entities.ClubMember.filter({ email, temporada });
              const candidate = candidates?.[0];
              if (candidate) {
                await base44.asServiceRole.entities.ClubMember.update(candidate.id, memberUpdateData);
                const refreshedMembers = await base44.asServiceRole.entities.ClubMember.filter({ id: candidate.id });
                member = refreshedMembers?.[0] || null;
                console.log('[stripe-webhook] ClubMember detectado por email+temporada, marcado Pagado', { id: candidate.id, refreshed: !!member });
              }
            } catch (e) {
              console.error('[stripe-webhook] Error buscando ClubMember por email:', e?.message || e);
            }

            // 3. AUTO-CREACIÓN: Si no existe ningún ClubMember → crear automáticamente
            if (!member && metadata.nombre_completo) {
              try {
                const allMembers = await base44.asServiceRole.entities.ClubMember.list();
                const currentYear = new Date().getFullYear();
                const membersThisYear = allMembers.filter(m => m.numero_socio?.includes(`CDB-${currentYear}`));
                const nextNumber = membersThisYear.length + 1;
                const numeroSocio = `CDB-${currentYear}-${String(nextNumber).padStart(4, '0')}`;

                const newMember = await base44.asServiceRole.entities.ClubMember.create({
                  numero_socio: numeroSocio,
                  tipo_inscripcion: metadata.tipo_inscripcion || 'Nueva Inscripción',
                  nombre_completo: metadata.nombre_completo,
                  dni: metadata.dni || '',
                  telefono: metadata.telefono || '',
                  email: email,
                  direccion: metadata.direccion || '',
                  municipio: metadata.municipio || '',
                  es_segundo_progenitor: metadata.es_segundo_progenitor === 'true',
                  es_socio_externo: true,
                  cuota_socio: Number(session.amount_total || 0) / 100,
                  temporada: temporada,
                  referido_por: metadata.referido_por || '',
                  notas: 'Socio creado automáticamente desde pago Stripe (web)',
                  ...memberUpdateData,
                });
                member = newMember;
                console.log('[stripe-webhook] ClubMember AUTO-CREADO desde Stripe', { id: newMember.id, numero: numeroSocio, origen_pago: origenPago });
              } catch (createErr) {
                console.error('[stripe-webhook] Error auto-creando ClubMember:', createErr?.message || createErr);
              }
            }
          }

          // Vincular el alta de socio pagada con la inscripción del Campus 2027.
          if (metadata.campus_registration_id && member?.id) {
            try {
              const rid = metadata.campus_registration_id;
              const regs = await base44.asServiceRole.entities.CampusRegistration.filter({ id: rid });
              const reg = regs?.[0];
              if (reg) {
                const kids = await base44.asServiceRole.entities.CampusParticipant.filter({ registration_id: rid });
                const campusLinks = kids.map(k=>({participante_id:k.id,participante_nombre:k.nombre}));
                await base44.asServiceRole.entities.ClubMember.update(member.id,{campus_participantes:campusLinks});
                member.campus_participantes = campusLinks;
                const cfgs = await base44.asServiceRole.entities.CampusSettings.list('-created_date', 5);
                const cfg = cfgs?.[0] || {};
                const wk = ['S1','S2','S3','S4','S5'];
                const price = (weeks) => {
                  const ids = [...new Set(weeks || [])].map(x=>wk.indexOf(x)).filter(x=>x>=0).sort((a,b)=>a-b);
                  const week=Number(cfg.precio_semana_socio ?? 55), fortnight=Number(cfg.precio_quincena_socio ?? 95), month=Number(cfg.precio_mes_socio ?? 170);
                  const dp=Array(ids.length+1).fill(Infinity); dp[0]=0;
                  for(let i=1;i<=ids.length;i++){dp[i]=dp[i-1]+week;if(i>=2&&ids[i-1]===ids[i-2]+1)dp[i]=Math.min(dp[i],dp[i-2]+fortnight);if(i>=4&&ids.slice(i-4,i).every((v,j)=>v===ids[i-4]+j))dp[i]=Math.min(dp[i],dp[i-4]+month);}
                  return dp[ids.length];
                };
                let total=0;
                for (const kid of kids) {
                  const linked = [...(member.jugadores_hijos||[]),...(member.jugadores_relacionados||[])].some(x=>String(x.jugador_nombre||'').trim().toLowerCase()===String(kid.nombre||'').trim().toLowerCase()) || (member.campus_participantes||[]).some(x=>String(x.participante_nombre||'').trim().toLowerCase()===String(kid.nombre||'').trim().toLowerCase());
                  if (linked) {
                    const amount=price(kid.semanas_ocupadas);
                    total+=amount;
                    await base44.asServiceRole.entities.CampusParticipant.update(kid.id,{es_socio:true,precio_aplicado:amount});
                  } else total+=Number(kid.precio_aplicado||0);
                }
                await base44.asServiceRole.entities.CampusRegistration.update(rid,{
                  club_member_id:member.id,socio_verificado:true,es_socio:true,estado_alta_socio:'pagado',importe_total:total,
                  notas:'Alta de socio confirmada mediante Stripe. Inscripción del campus guardada y pendiente de confirmación de plazas.'
                });
              }
            } catch (campusErr) {
              console.error('[stripe-webhook] Error vinculando alta al Campus:',campusErr?.message||campusErr);
            }
          }

          // Confirmación al titular del carnet. En externos se envía un enlace individual, nunca un carnet estático.
          try {
            const to = member?.email || metadata.email || email;
            if (member?.es_socio_externo === true && member.estado_pago === 'Pagado' && member.activo !== false && to && member.carnet_email_enviado !== true) {
              let carnetToken = member.carnet_token;
              if (!carnetToken || carnetToken.length < 48) {
                const bytes = crypto.getRandomValues(new Uint8Array(32));
                carnetToken = Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
                await base44.asServiceRole.entities.ClubMember.update(member.id, { carnet_token: carnetToken });
              }
              const cardUrl = `https://app.cdbustarviejo.com/PublicMemberCard?token=${carnetToken}`;
              const safeName = String(member.nombre_completo || metadata.nombre_completo || 'socio/a').replace(/[&<>"]/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[ch]));
              const emailHtml = `<div style="font-family:Arial,sans-serif;max-width:600px;margin:auto;background:#ffffff;color:#1e293b;border:1px solid #e2e8f0;border-radius:16px;overflow:hidden"><div style="background:#7f1d1d;padding:30px;text-align:center;color:#ffffff"><h1 style="margin:0;color:#ffffff;font-size:24px;line-height:1.3">🎫 Tu carnet digital de socio</h1><p style="margin:10px 0 0;color:#ffffff;font-size:15px">CD Bustarviejo</p></div><div style="padding:28px;background:#ffffff;color:#1e293b"><p style="margin:0 0 16px;font-size:16px;line-height:1.5;color:#1e293b">Hola <strong style="color:#0f172a">${safeName}</strong>,</p><p style="margin:0 0 16px;font-size:15px;line-height:1.6;color:#334155">Hemos confirmado tu cuota. Tu carnet digital individual ya está listo.</p><p style="text-align:center;margin:28px 0"><a href="${cardUrl}" style="display:inline-block;background:#991b1b;color:#ffffff !important;padding:16px 28px;border-radius:10px;text-decoration:none;font-weight:bold">📱 Ver mi carnet</a></p><p style="margin:0;font-size:14px;line-height:1.6;color:#334155">Puedes guardar el acceso en la pantalla de inicio de tu móvil. Podrás acreditar tu condición de socio en los torneos, campus, jornadas y actividades del club.</p></div><div style="background:#f1f5f9;padding:18px;text-align:center;color:#475569;font-size:13px;line-height:1.5"><p style="margin:0;color:#475569">CD Bustarviejo · <a href="mailto:info@cdbustarviejo.com" style="color:#7f1d1d;text-decoration:underline">info@cdbustarviejo.com</a></p></div></div>`;
              await sendEmailResend({ to, subject: '🎫 Tu carnet digital de socio — CD Bustarviejo', body: emailHtml });
              await base44.asServiceRole.entities.ClubMember.update(member.id, { carnet_token: carnetToken, carnet_email_enviado: true, carnet_enviado: true, fecha_carnet_enviado: new Date().toISOString() });
            } else if (to && member?.es_socio_externo !== true) {
              await sendEmailResend({
                to,
                subject: '🎉 ¡Bienvenido/a al CD Bustarviejo!',
                body: emailBienvenida({
                  nombre: member?.nombre_completo || metadata.nombre_completo || '',
                  numeroSocio: member?.numero_socio || '',
                  temporada,
                  dni: member?.dni || metadata.dni || ''
                })
              });
            }
            await sendEmailResend({
              to: 'info@cdbustarviejo.com',
              subject: `✅ Nuevo socio pagado (Stripe) - ${member?.nombre_completo || metadata.nombre_completo || email}`,
              body: `Socio pagado: ${member?.nombre_completo || metadata.nombre_completo || ''}\nEmail titular: ${to || 'no disponible'}\nNúmero: ${member?.numero_socio || 'pendiente'}\nTemporada: ${temporada}`
            });
          } catch (emailErr) {
            console.error('[stripe-webhook] Error enviando email Socio:', emailErr?.message || emailErr);
          }

          // ===== PROGRAMA "TRAE UN AMIGO": generar papeleta del referido =====
          // Solo si el programa está activo, hay un referidor y este socio aún no tiene papeleta.
          try {
            const referidorEmail = metadata.referidor_email || '';
            const referidorNombre = metadata.referidor_nombre || '';
            const referidoEmail = member?.email || email;
            if (member?.estado_pago === 'Pagado' && member?.temporada === temporada && referidorEmail && referidoEmail && referidorEmail.toLowerCase() !== referidoEmail.toLowerCase()) {
              // Verificación fail-closed: un error de lectura nunca debe conceder ni saltarse una papeleta.
              const normalizedReferrer = String(referidorEmail).trim().toLowerCase();
              const normalizedReferred = String(referidoEmail).trim().toLowerCase();
              const seasonConfigs = await base44.asServiceRole.entities.SeasonConfig.filter({ activa: true });
              if (seasonConfigs.length !== 1 || seasonConfigs[0].temporada !== temporada) {
                throw new Error('No se puede validar el referido: debe existir exactamente una temporada activa y coincidir con el pago.');
              }
              if (seasonConfigs[0].programa_referidos_activo !== true) {
                console.log('[stripe-webhook] Programa de referidos inactivo; no se concede papeleta.');
              } else {
                const referidoresPagados = await base44.asServiceRole.entities.ClubMember.filter({
                  email: normalizedReferrer, temporada, estado_pago: 'Pagado'
                });
                if (!referidoresPagados.length) {
                  console.log('[stripe-webhook] Referidor no elegible; no se concede papeleta.');
                } else {
                  // Bloqueo compare-and-set compartido con el backfill: serializa todas las asignaciones.
                  const ticketLockToken = `stripe:${crypto.randomUUID()}`;
                  const ticketLock = await base44.asServiceRole.entities.SeasonConfig.updateMany(
                    { id: seasonConfigs[0].id, $or: [{ referral_ticket_lock: '' }, { referral_ticket_lock: { $exists: false } }] },
                    { $set: { referral_ticket_lock: ticketLockToken } }
                  );
                  if (ticketLock.updated !== 1) {
                    throw new Error('La asignación de papeletas está ocupada; Stripe debe reintentar este evento.');
                  }
                  try {
                    // Si la consulta falla, la excepción sube al manejador y Stripe podrá reintentar.
                    const yaExiste = await base44.asServiceRole.entities.ReferralHistory.filter({
                      temporada, referido_email: normalizedReferred
                    });
                  if (!yaExiste.length) {
                    const existentes = await base44.asServiceRole.entities.ReferralHistory.filter({ temporada });
                    const usados = new Set(existentes.map(r => String(r.numero_papeleta || '').trim()).filter(Boolean));
                    let numeroPapeleta = null;
                    const randomBytes = new Uint32Array(1);
                    for (let i = 0; i < 10000; i++) {
                      crypto.getRandomValues(randomBytes);
                      const candidate = String(randomBytes[0] % 10000).padStart(4, '0');
                      if (!usados.has(candidate)) { numeroPapeleta = candidate; break; }
                    }
                    if (!numeroPapeleta) throw new Error('No quedan números de papeleta libres; no se ha concedido ninguna.');
                    await base44.asServiceRole.entities.ReferralHistory.create({
                      temporada,
                      referidor_email: normalizedReferrer,
                      referidor_nombre: referidorNombre || normalizedReferrer.split('@')[0],
                      referido_email: normalizedReferred,
                      referido_nombre: member?.nombre_completo || metadata.nombre_completo || '',
                      referido_id: member?.id || null,
                      estado: 'activo',
                      credito_otorgado: 0,
                      sorteos_otorgados: 1,
                      numero_papeleta: numeroPapeleta,
                      fecha_referido: new Date().toISOString(),
                    });
                    console.log('[stripe-webhook] Papeleta de referido creada', { referidor: normalizedReferrer, referido: normalizedReferred, numero: numeroPapeleta });
                    } else {
                      console.log('[stripe-webhook] Referido ya registrado; se evita duplicar su papeleta.');
                    }
                  } finally {
                    await base44.asServiceRole.entities.SeasonConfig.updateMany(
                      { id: seasonConfigs[0].id, referral_ticket_lock: ticketLockToken },
                      { $set: { referral_ticket_lock: '' } }
                    );
                  }
                }
              }
            }
          } catch (refErr) {
            referralProcessingFailed = true;
            console.error('[stripe-webhook] Error creando papeleta de referido; Stripe debe reintentar el webhook:', refErr?.message || refErr);
            throw refErr;
          }

          }
        }
    }

    // ========== INVOICE.PAYMENT_SUCCEEDED ==========
    // Cobros mensuales automáticos de suscripciones (Plan Mensual)
    if (event.type === 'invoice.payment_succeeded') {
      const invoice = event.data?.object || {};
      const subId = invoice.subscription;
      const billingReason = invoice.billing_reason; // 'subscription_cycle' para cobros recurrentes

      // Solo procesar cobros recurrentes (no el primer cobro de setup)
      if (subId && billingReason === 'subscription_cycle') {
        console.log('[stripe-webhook] invoice.payment_succeeded (recurrente)', { invoice_id: invoice.id, subscription: subId, amount: invoice.amount_paid });

        try {
          // Obtener metadata de la suscripción
          const subscription = await stripe.subscriptions.retrieve(subId);
          const subMeta = subscription.metadata || {};

          // Las renovaciones de prueba del Campus nunca activan ni contabilizan socios reales.
          // Renovación anual automática de socio (suscripción yearly)
          if (subMeta.tipo === 'cuota_socio' && !(subMeta.campus_registration_id && subMeta.test_mode==='true')) {
            const amount = (invoice.amount_paid || 0) / 100;
            const today = new Date().toISOString().slice(0, 10);
            const now = new Date();
            const year = now.getFullYear();
            const month = now.getMonth() + 1;
            const temporada = month >= 7 ? `${year}-${year + 1}` : `${year - 1}-${year}`;
            const email = subMeta.user_email || subMeta.email || invoice.customer_email;
            const fvDate = new Date(); fvDate.setFullYear(fvDate.getFullYear() + 1);
            const fechaVencimiento = fvDate.toISOString().slice(0, 10);

            // Obtener fecha próximo cobro de la suscripción
            let fechaProximoCobro = null;
            try {
              if (subscription.current_period_end) {
                fechaProximoCobro = new Date(subscription.current_period_end * 1000).toISOString();
              }
            } catch {}

            console.log('[stripe-webhook] Renovación anual de socio', { email, temporada, amount });

            try {
              let existing = [];
              let ambiguousEmailMatch = false;
              try { existing = await base44.asServiceRole.entities.ClubMember.filter({ stripe_subscription_id: subId }); } catch {}
              if (existing.length === 0 && subMeta.membership_id) {
                try { existing = await base44.asServiceRole.entities.ClubMember.filter({ id: String(subMeta.membership_id) }); } catch {}
              }
              if (existing.length === 0 && email) {
                try {
                  const emailMatches = await base44.asServiceRole.entities.ClubMember.filter({ email, temporada });
                  if (emailMatches.length === 1) existing = emailMatches;
                  else if (emailMatches.length > 1) {
                    ambiguousEmailMatch = true;
                    console.error('[stripe-webhook] Renovación ambigua por email compartido; se exige subscription_id o membership_id.', { email, temporada, count: emailMatches.length });
                  }
                } catch {}
              }

              const externalMember = existing[0]?.es_socio_externo === true || subMeta.es_socio_externo === 'true';
              const invoicePaidAt = invoice.status_transitions?.paid_at
                ? new Date(invoice.status_transitions.paid_at * 1000)
                : new Date((event.created || Date.now() / 1000) * 1000);
              const renewalExpiry = externalMember ? externalMembershipExpiry(invoicePaidAt) : undefined;

              let renewedMember = existing[0] || null;
              const renewalData = {
                estado_pago: 'Pagado',
                metodo_pago: 'Tarjeta',
                activo: true,
                origen_pago: 'stripe_suscripcion',
                renovacion_automatica: true,
                fecha_alta: today,
                fecha_pago: today,
                ...(renewalExpiry ? { fecha_vencimiento: renewalExpiry } : {}),
                fecha_ultimo_cobro: new Date().toISOString(),
                fecha_proximo_cobro: fechaProximoCobro,
                stripe_subscription_id: subId,
                stripe_customer_id: invoice.customer || null,
                stripe_subscription_status: 'active',
                aviso_cobro_ok_enviado: false,
                recordatorio_renovacion_enviado: false,
                recordatorio_renovacion_count: 0,
              };

              if (existing.length === 0 && email && !ambiguousEmailMatch) {
                const allMembers = await base44.asServiceRole.entities.ClubMember.list();
                const prev = allMembers.find(m => m.email === email && m.temporada !== temporada);
                const membersThisYear = allMembers.filter(m => m.numero_socio?.includes(`CDB-${year}`));
                const nextNumber = membersThisYear.length + 1;
                const numeroSocio = `CDB-${year}-${String(nextNumber).padStart(4, '0')}`;

                renewedMember = await base44.asServiceRole.entities.ClubMember.create({
                  numero_socio: numeroSocio,
                  tipo_inscripcion: 'Renovación',
                  nombre_completo: prev?.nombre_completo || subMeta.nombre_completo || '',
                  dni: prev?.dni || subMeta.dni || '',
                  telefono: prev?.telefono || subMeta.telefono || '',
                  email,
                  direccion: prev?.direccion || subMeta.direccion || '',
                  municipio: prev?.municipio || subMeta.municipio || '',
                  es_socio_externo: prev?.es_socio_externo || true,
                  cuota_socio: amount,
                  temporada,
                  referido_por: prev?.referido_por || '',
                  notas: 'Renovación automática por suscripción Stripe',
                  ...renewalData,
                });
                console.log('[stripe-webhook] Socio renovado automáticamente', { email, temporada });
              } else if (existing[0]) {
                // Actualizar siempre la ficha vinculada a esta suscripción: estado, vigencia y próximo cobro.
                await base44.asServiceRole.entities.ClubMember.update(existing[0].id, renewalData);
                renewedMember = { ...existing[0], ...renewalData };
              }

              // No enviar emails de renovación de las suscripciones de prueba del Campus.
              if (email && !ambiguousEmailMatch && !(subMeta.campus_registration_id && subMeta.test_mode==='true')) {
                const prevMember = renewedMember;
                await sendEmailResend({
                  to: email,
                  subject: `✅ Cuota de socio renovada automáticamente - Temporada ${temporada}`,
                  body: emailRenovacion({
                    nombre: prevMember?.nombre_completo || subMeta.nombre_completo || '',
                    numeroSocio: prevMember?.numero_socio || '',
                    temporada,
                    amount,
                    fechaVencimiento: renewalExpiry || renewedMember?.fecha_vencimiento || ''
                  })
                });
                // Marcar aviso enviado
                try {
                  if (renewedMember?.id) {
                    await base44.asServiceRole.entities.ClubMember.update(renewedMember.id, { aviso_cobro_ok_enviado: true });
                  }
                } catch {}
              }
            } catch (socioErr) {
              console.error('[stripe-webhook] Error renovación anual socio:', socioErr?.message);
            }
          }

          if (subMeta.tipo === 'plan_mensual_cuota') {
            const amount = (invoice.amount_paid || 0) / 100;
            const today = new Date().toISOString().slice(0, 10);
            const now = new Date();
            const MESES_NOMBRE = { 1: 'Enero', 2: 'Febrero', 3: 'Marzo', 4: 'Abril', 5: 'Mayo', 6: 'Junio', 7: 'Julio', 8: 'Agosto', 9: 'Septiembre', 10: 'Octubre', 11: 'Noviembre', 12: 'Diciembre' };
            const mesNombre = MESES_NOMBRE[now.getMonth() + 1] || 'Septiembre';

            // Registrar log
            try {
              await base44.asServiceRole.entities.StripePaymentLog.create({
                section: 'plan_mensual_recurrente',
                amount,
                currency: invoice.currency || 'eur',
                status: 'succeeded',
                session_id: invoice.id,
                payment_intent_id: invoice.payment_intent || null,
                email: subMeta.user_email || invoice.customer_email,
                related_entity: 'Payment',
                related_id: subMeta.jugador_id,
                metadata: { ...subMeta, billing_reason: billingReason, mes: mesNombre },
                created_at: new Date().toISOString()
              });
            } catch (logErr) {
              console.error('[stripe-webhook] Error log recurrente:', logErr?.message);
            }

            // Crear registro de Payment para esta mensualidad
            try {
              await base44.asServiceRole.entities.Payment.create({
                jugador_id: subMeta.jugador_id,
                jugador_nombre: subMeta.jugador_nombre || '',
                tipo_pago: 'Plan Mensual',
                mes: mesNombre,
                temporada: subMeta.temporada || '',
                cantidad: amount,
                estado: 'Pagado',
                metodo_pago: 'Tarjeta',
                fecha_pago: today,
                stripe_subscription_id: subId,
                stripe_subscription_status: 'active',
                plan_mensual_mensualidad: Number(subMeta.mensualidad || 0),
                plan_mensual_meses: Number(subMeta.num_meses || 0),
                notas: `Cobro automático Plan Mensual - ${mesNombre}`
              });
              console.log('[stripe-webhook] Payment creado para cobro mensual', { jugador: subMeta.jugador_nombre, mes: mesNombre, amount });
            } catch (payErr) {
              console.error('[stripe-webhook] Error creando Payment mensual:', payErr?.message);
            }

            // Notificar al padre
            try {
              const email = subMeta.user_email || invoice.customer_email;
              if (email) {
                await sendEmailResend({
                  to: email,
                  subject: `✅ Cobro mensual recibido - ${subMeta.jugador_nombre}`,
                  body: `Hemos cobrado ${amount}€ de la mensualidad de ${mesNombre} para ${subMeta.jugador_nombre}.\n\nEste cobro es parte del Plan Mensual contratado.\n\nGracias por tu confianza.\n\nCD Bustarviejo`
                });
              }
            } catch (emailErr) {
              console.error('[stripe-webhook] Error email cobro mensual:', emailErr?.message);
            }
          }
        } catch (e) {
          console.error('[stripe-webhook] Error procesando invoice recurrente:', e?.message || e);
        }
      }
    }

    // ========== INVOICE.PAYMENT_FAILED ==========
    // Fallo en cobro automático
    if (event.type === 'invoice.payment_failed') {
      const invoice = event.data?.object || {};
      const subId = invoice.subscription;

      if (subId) {
        console.log('[stripe-webhook] invoice.payment_failed', { invoice_id: invoice.id, subscription: subId });

        try {
          const subscription = await stripe.subscriptions.retrieve(subId);
          const subMeta = subscription.metadata || {};

          // Fallo en cobro de suscripción de socio
          if (subMeta.tipo === 'cuota_socio') {
            const amount = (invoice.amount_due || 0) / 100;
            const email = subMeta.user_email || subMeta.email || invoice.customer_email;
            console.log('[stripe-webhook] Fallo cobro suscripción socio', { email, amount });

            try {
              await base44.asServiceRole.entities.StripePaymentLog.create({
                section: 'socios_fallo',
                amount,
                currency: invoice.currency || 'eur',
                status: 'failed',
                session_id: invoice.id,
                payment_intent_id: invoice.payment_intent || null,
                email,
                related_entity: 'ClubMember',
                related_id: null,
                metadata: subMeta,
                created_at: new Date().toISOString()
              });
            } catch (logErr) {
              console.error('[stripe-webhook] Error log fallo socio:', logErr?.message);
            }

            // Actualizar estado de suscripción del socio
            try {
              const now = new Date();
              const year = now.getFullYear();
              const month = now.getMonth() + 1;
              const temporada = month >= 7 ? `${year}-${year + 1}` : `${year - 1}-${year}`;
              let members = await base44.asServiceRole.entities.ClubMember.filter({ stripe_subscription_id: subId });
              if (!members?.length && subMeta.membership_id) members = await base44.asServiceRole.entities.ClubMember.filter({ id: String(subMeta.membership_id) });
              if (!members?.length && email) {
                const byEmail = await base44.asServiceRole.entities.ClubMember.filter({ email, temporada });
                if (byEmail.length === 1) members = byEmail;
                else if (byEmail.length > 1) console.error('[stripe-webhook] Impago ambiguo: no se modifican fichas de familiares por email compartido.', { email, count: byEmail.length });
              }
              for (const member of (members||[])) {
                await base44.asServiceRole.entities.ClubMember.update(member.id, {
                  stripe_subscription_status: 'past_due',
                  estado_pago: 'Fallido',
                  aviso_cobro_fallido_enviado: false,
                });
              }
              if(subMeta.campus_registration_id){
                const regs=await base44.asServiceRole.entities.CampusRegistration.filter({id:String(subMeta.campus_registration_id)});
                if(regs?.[0]&&regs[0].estado!=='confirmada') await base44.asServiceRole.entities.CampusRegistration.update(regs[0].id,{estado_pago:'fallido',estado_alta_socio:'fallido',notas:'El primer cobro de la suscripción anual no se ha completado. La inscripción del Campus no se ha confirmado.'});
              }
            } catch (upErr) {
              console.error('[stripe-webhook] Error actualizando socio fallido:', upErr?.message);
            }

            // En las pruebas del Campus no se envían correos reales.
            if (email && !(subMeta.campus_registration_id && subMeta.test_mode==='true')) {
              try {
                await sendEmailResend({
                  to: email,
                  subject: `⚠️ Fallo en el cobro de tu cuota de socio`,
                  body: emailFalloCobro({ nombre: subMeta.nombre_completo || '', amount })
                });
                // Marcar aviso enviado
                try {
                  const now2 = new Date();
                  const yr = now2.getFullYear();
                  const mo = now2.getMonth() + 1;
                  const temp = mo >= 7 ? `${yr}-${yr + 1}` : `${yr - 1}-${yr}`;
                  const ms = await base44.asServiceRole.entities.ClubMember.filter({ email, temporada: temp });
                  if (ms?.[0]) await base44.asServiceRole.entities.ClubMember.update(ms[0].id, { aviso_cobro_fallido_enviado: true });
                } catch {}
              } catch (emailErr) {
                console.error('[stripe-webhook] Error email fallo socio:', emailErr?.message);
              }
            }
            // Notificar admin solo en modo real para no generar avisos durante pruebas.
            if(!(subMeta.campus_registration_id && subMeta.test_mode==='true')) try {
              await sendEmailResend({
                to: 'info@cdbustarviejo.com',
                subject: `⚠️ Fallo cobro cuota socio - ${email}`,
                body: `Fallo al cobrar ${amount}€ de cuota de socio de ${email}.\nSuscripción: ${subId}\nStripe reintentará automáticamente.`
              });
            } catch {}
          }

          if (subMeta.tipo === 'plan_mensual_cuota') {
            // Registrar log de fallo
            try {
              await base44.asServiceRole.entities.StripePaymentLog.create({
                section: 'plan_mensual_fallo',
                amount: (invoice.amount_due || 0) / 100,
                currency: invoice.currency || 'eur',
                status: 'failed',
                session_id: invoice.id,
                payment_intent_id: invoice.payment_intent || null,
                email: subMeta.user_email || invoice.customer_email,
                related_entity: 'Payment',
                related_id: subMeta.jugador_id,
                metadata: subMeta,
                created_at: new Date().toISOString()
              });
            } catch (logErr) {
              console.error('[stripe-webhook] Error log fallo:', logErr?.message);
            }

            // Actualizar estado de suscripción en el Payment inicial
            try {
              const initialPayments = await base44.asServiceRole.entities.Payment.filter({
                jugador_id: subMeta.jugador_id,
                tipo_pago: 'Plan Mensual',
                stripe_subscription_id: subId
              });
              if (initialPayments?.[0]) {
                await base44.asServiceRole.entities.Payment.update(initialPayments[0].id, {
                  stripe_subscription_status: 'past_due'
                });
              }
            } catch (upErr) {
              console.error('[stripe-webhook] Error actualizando status suscripción:', upErr?.message);
            }

            // Notificar al padre y al admin
            try {
              const amount = (invoice.amount_due || 0) / 100;
              const email = subMeta.user_email || invoice.customer_email;
              if (email) {
                await sendEmailResend({
                  to: email,
                  subject: `⚠️ Fallo en cobro mensual - ${subMeta.jugador_nombre}`,
                  body: `No hemos podido cobrar ${amount}€ de la mensualidad de ${subMeta.jugador_nombre}.\n\nPor favor, verifica que tu tarjeta tiene fondos suficientes. Stripe reintentará el cobro automáticamente.\n\nSi el problema persiste, contacta con el club.\n\nCD Bustarviejo`
                });
              }
              await sendEmailResend({
                to: 'info@cdbustarviejo.com',
                subject: `⚠️ Fallo cobro Plan Mensual - ${subMeta.jugador_nombre}`,
                body: `Fallo al cobrar ${amount}€ de ${subMeta.jugador_nombre} (${email}).\nSuscripción: ${subId}\nStripe reintentará automáticamente.`
              });
            } catch (emailErr) {
              console.error('[stripe-webhook] Error email fallo cobro:', emailErr?.message);
            }
          }
        } catch (e) {
          console.error('[stripe-webhook] Error procesando invoice fallida:', e?.message || e);
        }
      }
    }

    // ========== CUSTOMER.SUBSCRIPTION.UPDATED / DELETED ==========
    // Cancelación o cambio de estado de suscripción
    if (event.type === 'customer.subscription.updated' || event.type === 'customer.subscription.deleted') {
      const subscription = event.data?.object || {};
      const subMeta = subscription.metadata || {};
      const subStatus = subscription.status; // active, past_due, canceled, unpaid, incomplete

      if (subMeta.tipo === 'cuota_socio') {
        const email = subMeta.user_email || subMeta.email || '';
        console.log('[stripe-webhook] Suscripción socio actualizada', { id: subscription.id, status: subStatus, email });

        try {
          const now = new Date();
          const year = now.getFullYear();
          const month = now.getMonth() + 1;
          const temporada = month >= 7 ? `${year}-${year + 1}` : `${year - 1}-${year}`;

          let members = await base44.asServiceRole.entities.ClubMember.filter({
            stripe_subscription_id: subscription.id
          });
          if (!members.length && subMeta.membership_id) {
            members = await base44.asServiceRole.entities.ClubMember.filter({ id: String(subMeta.membership_id) });
          }
          if (!members.length && email) {
            const byEmail = await base44.asServiceRole.entities.ClubMember.filter({ email, temporada });
            if (byEmail.length === 1) members = byEmail;
            else if (byEmail.length > 1) console.error('[stripe-webhook] Cambio de suscripción ambiguo: no se actualizan fichas familiares.', { email, count: byEmail.length });
          }
          const member = members?.[0];

          if (member) {
            const updateData = {
              stripe_subscription_status: subStatus,
              renovacion_automatica: subStatus!=='canceled' && subscription.cancel_at_period_end!==true,
            };

            if (subStatus === 'canceled') {
              updateData.renovacion_automatica = false;
              updateData.activo = false;
              console.log('[stripe-webhook] Suscripción cancelada para socio', member.id);

              // No enviar correos de cancelación de las suscripciones de prueba del Campus.
              if (email && !(subMeta.campus_registration_id && subMeta.test_mode==='true')) {
                try {
                  await sendEmailResend({
                    to: email,
                    subject: '🔔 Tu suscripción de socio ha sido cancelada',
                    body: emailSuscripcionCancelada({
                      nombre: member.nombre_completo || '',
                      fechaVencimiento: member.fecha_vencimiento ? new Date(member.fecha_vencimiento).toLocaleDateString('es-ES') : 'la fecha de vencimiento de tu carnet'
                    })
                  });
                } catch {}
              }
            } else if (subStatus === 'past_due') {
              updateData.aviso_cobro_fallido_enviado = false;
            }

            // Actualizar próximo cobro si la suscripción sigue activa
            if (subscription.current_period_end && subStatus !== 'canceled') {
              updateData.fecha_proximo_cobro = new Date(subscription.current_period_end * 1000).toISOString();
            }
            if (subStatus === 'canceled') {
              updateData.fecha_proximo_cobro = null;
            }

            await base44.asServiceRole.entities.ClubMember.update(member.id, updateData);
          }
        } catch (subErr) {
          console.error('[stripe-webhook] Error procesando actualización suscripción socio:', subErr?.message);
        }
      }
    }

    // ========== PAYMENT_INTENT.PAYMENT_FAILED ==========
    // Fallo en pago directo (checkout de cuotas, Plan Mensual inicial, lotería, socios, etc.)
    if (event.type === 'payment_intent.payment_failed') {
      const pi = event.data?.object || {};
      const metadata = pi.metadata || {};
      const amount = (pi.amount || 0) / 100;
      const failMessage = pi.last_payment_error?.message || 'Error desconocido';
      const email = pi.receipt_email || metadata.user_email || '';

      console.log('[stripe-webhook] payment_intent.payment_failed', { pi_id: pi.id, amount, tipo: metadata.tipo, email, error: failMessage });

      // Registrar log de fallo
      try {
        await base44.asServiceRole.entities.StripePaymentLog.create({
          section: 'payment_intent_failed',
          amount,
          currency: pi.currency || 'eur',
          status: 'failed',
          session_id: null,
          payment_intent_id: pi.id,
          email,
          related_entity: metadata.tipo === 'cuota_socio_terminal' ? 'ClubMember' : (metadata.tipo || 'Unknown'),
          related_id: metadata.payment_id || metadata.jugador_id || metadata.order_id || metadata.membership_id || null,
          metadata: { ...metadata, error: failMessage },
          created_at: new Date().toISOString()
        });
      } catch (logErr) {
        console.error('[stripe-webhook] Error log payment_intent failed:', logErr?.message);
      }

      if (metadata.tipo === 'cuota_socio_terminal' && metadata.membership_id) {
        try {
          await base44.asServiceRole.entities.ClubMember.update(String(metadata.membership_id), { estado_pago: 'Fallido', activo: false });
        } catch (memberError) {
          console.error('[stripe-webhook] No se pudo marcar el intento presencial como fallido:', memberError?.message || memberError);
        }
      }

      // Notificar al usuario y al admin
      try {
        const jugadorNombre = metadata.jugador_nombre || metadata.jugador_id || '';
        const tipoDesc = metadata.tipo === 'pago_cuota' ? 'cuota' 
          : metadata.tipo === 'plan_mensual_inscripcion' ? 'pago inicial Plan Mensual'
          : metadata.tipo === 'loteria' ? 'lotería'
          : (metadata.tipo === 'cuota_socio' || metadata.tipo === 'cuota_socio_terminal') ? 'cuota de socio'
          : metadata.tipo === 'pago_cuota_batch' ? 'pago por lote'
          : metadata.tipo === 'extra_charge' ? 'cobro extra'
          : 'pago';

        if (email) {
          await sendEmailResend({
            to: email,
            subject: `⚠️ Fallo en ${tipoDesc}${jugadorNombre ? ` - ${jugadorNombre}` : ''}`,
            body: emailFalloPagoDirecto({
              nombre: jugadorNombre || '',
              amount,
              tipoDesc,
              reason: failMessage
            })
          });
        }

        await sendEmailResend({
          to: 'info@cdbustarviejo.com',
          subject: `⚠️ Fallo en pago (${tipoDesc}) - ${email || 'desconocido'}`,
          body: `Fallo al cobrar ${amount}€.\nTipo: ${tipoDesc}\nJugador: ${jugadorNombre}\nEmail: ${email}\nMotivo: ${failMessage}\nPaymentIntent: ${pi.id}`
        });
      } catch (emailErr) {
        console.error('[stripe-webhook] Error email payment_intent failed:', emailErr?.message);
      }
    }

  } catch (e) {
    console.error('[stripe-webhook] Error general manejando evento:', e?.message || e);
    // Stripe solo debe reintentar los fallos de asignación de papeleta; mantenemos el comportamiento
    // histórico para el resto de eventos para no provocar reintentos masivos ajenos a referidos.
    if (terminalProcessingFailed) {
      return Response.json({ received: false, retry: true, error: 'No se pudo completar la confirmación del cobro presencial de socio.' }, { status: 500 });
    }
    if (campusProcessingFailed) {
      return Response.json({ received: false, retry: true, error: 'No se pudo completar la confirmación del Campus 2027' }, { status: 500 });
    }
    if (referralProcessingFailed) {
      return Response.json({ received: false, retry: true, error: 'No se pudo completar la asignación de la papeleta' }, { status: 500 });
    }
  }

  return Response.json({ received: true });
});