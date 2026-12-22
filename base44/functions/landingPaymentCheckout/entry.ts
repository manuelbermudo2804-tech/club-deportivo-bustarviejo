import { createClientFromRequest } from 'npm:@base44/sdk@0.8.25';
import Stripe from 'npm:stripe@14.21.0';

// ---- Ventajas de socio (mismo bloque en landingPublic) ----
const shaHex = async (v) => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(String(v))))).map((x) => x.toString(16).padStart(2, '0')).join('');
async function socioDesdeToken(base44, token) {
  if (!token || typeof token !== 'string' || token.length < 32) return null;
  const row = (await base44.asServiceRole.entities.CampusMemberVerification.filter({ verification_token_hash: await shaHex(token) }))?.[0];
  if (!row?.token_expires_at || new Date(row.token_expires_at).getTime() < Date.now()) return null;
  const m = (await base44.asServiceRole.entities.ClubMember.filter({ id: row.member_id }))?.[0];
  const today = new Date().toISOString().slice(0, 10);
  if (!m || m.activo !== true || String(m.estado_pago || '').toLowerCase() !== 'pagado' || (m.fecha_vencimiento && m.fecha_vencimiento < today)) return null;
  return m;
}
async function bloqueoSocios(base44, page, socio, cuenta) {
  const lim = page?.config?.limites || {};
  const cfg = lim.socios || {};
  if (!cfg.activo || socio) return null;
  if (cfg.apertura_general && new Date(cfg.apertura_general).getTime() > Date.now()) {
    const f = new Date(cfg.apertura_general).toLocaleString('es-ES', { timeZone: 'Europe/Madrid', dateStyle: 'long', timeStyle: 'short' });
    return { status: 403, body: { error: `De momento la inscripción es solo para socios. Se abre para todos el ${f}.`, solo_socios: true } };
  }
  const max = parseInt(lim.plazas_maximas) || 0;
  const reservadas = parseInt(cfg.plazas_reservadas) || 0;
  if (max > 0 && reservadas > 0) {
    const subs = ((await base44.asServiceRole.entities.LandingSubmission.filter({ landing_page_id: page.id }, '-created_date', 2000)) || []).filter(cuenta);
    const sociosDentro = subs.filter((s) => s?.datos?.socio_del_club).length;
    const manual = (parseInt(lim.plazas_reservadas_manual) || 0) + Object.values(lim.reservas_categoria || {}).reduce((a, n) => a + (parseInt(n) || 0), 0);
    if (subs.length + manual + Math.max(0, reservadas - sociosDentro) >= max) {
      return { status: 409, body: { error: 'Las plazas que quedan están reservadas para socios del club.', plazas_socios: true } };
    }
  }
  return null;
}
const datosConSocio = (datos, socio) => {
  const d = { ...(datos || {}) };
  delete d.socio_del_club;
  if (socio) d.socio_del_club = `Sí · ${socio.nombre_completo || ''}${socio.numero_socio ? ` (nº ${socio.numero_socio})` : ''}`;
  return d;
};
// -----------------------------------------------------------

// Crea una sesión de Stripe Checkout para una inscripción a una landing.
// PÚBLICO (sin auth). Crea la submission en estado "pendiente_pago" y
// devuelve la URL de Stripe para redirigir al usuario.
Deno.serve(async (req) => {
  if (req.method !== 'POST') {
    return Response.json({ error: 'Method not allowed' }, { status: 405 });
  }

  try {
    const base44 = createClientFromRequest(req);
    const body = await req.json().catch(() => ({}));
    const {
      landing_page_id,
      landing_slug,
      nombre,
      email,
      telefono,
      datos,
      archivos,
      opcion_id,
      cantidad,
      cupon_codigo,
      user_agent,
      referrer,
      origin,
      utm_source,
      utm_medium,
      utm_campaign,
      honeypot,
    } = body || {};

    if (honeypot && honeypot.length > 0) {
      // Bot detectado: devolvemos OK falso para no levantar sospechas
      return Response.json({ url: origin || '/', session_id: 'bot' });
    }

    if (!landing_page_id || !email) {
      return Response.json({ error: 'Faltan datos obligatorios' }, { status: 400 });
    }

    const page = await base44.asServiceRole.entities.LandingPage.get(landing_page_id);
    if (!page) return Response.json({ error: 'Página no encontrada' }, { status: 404 });
    if (page.estado === 'cerrada' || page.estado === 'archivada') {
      return Response.json({ error: 'Inscripciones cerradas' }, { status: 403 });
    }

    const pagoCfg = page.config?.pago || {};
    if (!pagoCfg.activo) {
      return Response.json({ error: 'Esta página no tiene pago activado' }, { status: 400 });
    }

    const opciones = pagoCfg.opciones || [];
    const opcion = opciones.find((o) => o.id === opcion_id) || opciones[0];
    if (!opcion || !opcion.nombre || !(opcion.precio > 0)) {
      return Response.json({ error: 'Opción de pago no válida' }, { status: 400 });
    }

    // Ventajas de socio: inscripción anticipada, plazas reservadas y precio de socio
    const socio = page?.config?.limites?.socios?.activo ? await socioDesdeToken(base44, body.socio_token) : null;
    const bloqueo = await bloqueoSocios(base44, page, socio, (s) => {
      if (s.estado === 'cancelado' || s.estado === 'lista_espera') return false;
      if (s.pago_estado === 'pagado') return true;
      return s.pago_estado === 'pendiente' && Date.now() - new Date(s.created_date).getTime() < 30 * 60 * 1000;
    });
    if (bloqueo) return Response.json(bloqueo.body, { status: bloqueo.status });
    const precioSocio = opcion.precio_socio;
    const precioUnitario = socio && precioSocio !== null && precioSocio !== undefined && precioSocio !== '' && Number(precioSocio) >= 0
      ? Number(precioSocio) : opcion.precio;
    const datosFinal = datosConSocio(datos, socio);

    const qty = Math.max(1, Math.min(parseInt(cantidad) || 1, opcion.permitir_cantidad ? (opcion.cantidad_max || 100) : 1));
    let importeTotal = Number((precioUnitario * qty).toFixed(2));

    // Aplicar cupón si se ha enviado y es válido
    let descuento = 0;
    let cupon = null;
    if (cupon_codigo) {
      const cupones = page.config?.cupones || [];
      cupon = cupones.find((c) => c.codigo && c.codigo.toLowerCase() === String(cupon_codigo).toLowerCase());
      if (cupon && cupon.activo !== false &&
          (!cupon.max_usos || (cupon.usos || 0) < cupon.max_usos) &&
          (!cupon.fecha_expiracion || new Date(cupon.fecha_expiracion) >= new Date())) {
        if (cupon.tipo === 'porcentaje') descuento = Math.min(importeTotal, importeTotal * (Number(cupon.valor) / 100));
        else descuento = Math.min(importeTotal, Number(cupon.valor) || 0);
        descuento = Number(descuento.toFixed(2));
        importeTotal = Number((importeTotal - descuento).toFixed(2));
      } else {
        cupon = null; // inválido, ignorar
      }
    }

    // Si el cupón deja el precio en 0, no podemos cobrar con Stripe — registramos como pagado directo
    if (importeTotal <= 0) {
      const submission = await base44.asServiceRole.entities.LandingSubmission.create({
        landing_page_id,
        landing_slug: landing_slug || page.slug || '',
        nombre: nombre || '',
        email: email || '',
        telefono: telefono || '',
        datos: datosFinal,
        archivos: archivos || [],
        estado: 'nuevo',
        user_agent: user_agent || '',
        referrer: referrer || '',
        utm_source: utm_source || '',
        utm_medium: utm_medium || '',
        utm_campaign: utm_campaign || '',
        pago_estado: 'pagado',
        pago_opcion_nombre: opcion.nombre,
        pago_precio_unitario: precioUnitario,
        pago_cantidad: qty,
        pago_importe_total: 0,
        pago_descuento_codigo: cupon?.codigo || '',
        pago_descuento_importe: descuento,
        pago_fecha: new Date().toISOString(),
      });
      try { base44.asServiceRole.functions.invoke('sendLandingConfirmation', { submissionId: submission.id }).catch(() => {}); } catch {}
      return Response.json({ url: `${(origin || '').replace(/\/$/, '')}/l/${page.slug}?pago=ok&sid=free_${submission.id}`, session_id: `free_${submission.id}`, free: true });
    }

    // Validar plazas antes de crear la sesión (cuentan submissions pagadas + pendientes recientes)
    const limitesCfg = page?.config?.limites || {};
    const plazasMax = parseInt(limitesCfg.plazas_maximas) || 0;
    const cupoCatActivo = !!limitesCfg.cupos_categoria_activo && !!limitesCfg.cupos_categoria_campo;
    if (plazasMax > 0 || cupoCatActivo) {
      const subs = await base44.asServiceRole.entities.LandingSubmission.filter({ landing_page_id });
      const cuenta = (s) => {
        if (s.estado === 'cancelado') return false;
        if (s.pago_estado === 'pagado') return true;
        if (s.pago_estado === 'pendiente') {
          const created = new Date(s.created_date).getTime();
          return Date.now() - created < 30 * 60 * 1000;
        }
        return s.estado !== 'pendiente_pago';
      };
      const cuentan = (subs || []).filter(cuenta).length;
      const reservadasManual = parseInt(limitesCfg.plazas_reservadas_manual) || 0;

      if (plazasMax > 0 && (cuentan + reservadasManual) >= plazasMax) {
        return Response.json({
          error: limitesCfg.mensaje_plazas_agotadas || 'Lo sentimos, ya no quedan plazas disponibles.',
          plazas_agotadas: true,
        }, { status: 409 });
      }

      // Cupo de la categoría concreta elegida
      if (cupoCatActivo) {
        const campoId = limitesCfg.cupos_categoria_campo;
        const categoria = datos?.[campoId];
        const cupoCat = parseInt(limitesCfg.cupos_categoria?.[categoria]);
        if (categoria && Number.isFinite(cupoCat) && cupoCat > 0) {
          const enCategoria = (subs || []).filter((s) => cuenta(s) && s?.datos?.[campoId] === categoria).length;
          if (enCategoria >= cupoCat) {
            return Response.json({
              error: `Lo sentimos, la categoría "${categoria}" ya está completa.`,
              plazas_agotadas: true,
              categoria_agotada: categoria,
            }, { status: 409 });
          }
        }
      }
    }

    // Crear submission en estado pendiente_pago
    const submission = await base44.asServiceRole.entities.LandingSubmission.create({
      landing_page_id,
      landing_slug: landing_slug || page.slug || '',
      nombre: nombre || '',
      email: email || '',
      telefono: telefono || '',
      datos: datosFinal,
      archivos: archivos || [],
      estado: 'pendiente_pago',
      user_agent: user_agent || '',
      referrer: referrer || '',
      utm_source: utm_source || '',
      utm_medium: utm_medium || '',
      utm_campaign: utm_campaign || '',
      pago_estado: 'pendiente',
      pago_opcion_nombre: opcion.nombre,
      pago_precio_unitario: precioUnitario,
      pago_cantidad: qty,
      pago_importe_total: importeTotal,
      pago_descuento_codigo: cupon?.codigo || '',
      pago_descuento_importe: descuento,
    });

    // Crear sesión Stripe Checkout
    const stripeSecret = Deno.env.get('STRIPE_SECRET_KEY');
    if (!stripeSecret) {
      return Response.json({ error: 'Stripe no configurado' }, { status: 500 });
    }
    const stripe = new Stripe(stripeSecret, { apiVersion: '2024-06-20' });

    const baseUrl = (origin || '').replace(/\/$/, '');
    const successUrl = `${baseUrl}/l/${page.slug}?pago=ok&sid={CHECKOUT_SESSION_ID}`;
    const cancelUrl = `${baseUrl}/l/${page.slug}?pago=cancelado`;

    const session = await stripe.checkout.sessions.create({
      mode: 'payment',
      customer_email: email,
      success_url: successUrl,
      cancel_url: cancelUrl,
      allow_promotion_codes: false,
      line_items: [{
        price_data: {
          currency: 'eur',
          product_data: {
            name: opcion.nombre,
            description: opcion.descripcion || undefined,
          },
          unit_amount: Math.round(precioUnitario * 100),
        },
        quantity: qty,
      }],
      metadata: {
        tipo: 'landing_submission',
        landing_page_id,
        landing_slug: page.slug || '',
        submission_id: submission.id,
        opcion_id: opcion.id,
        opcion_nombre: opcion.nombre,
        cantidad: String(qty),
        importe_total: String(importeTotal),
        user_email: email,
      },
    });

    // Guardar session id en la submission
    try {
      await base44.asServiceRole.entities.LandingSubmission.update(submission.id, {
        pago_stripe_session_id: session.id,
      });
    } catch {}

    return Response.json({ url: session.url, session_id: session.id });
  } catch (error) {
    console.error('landingPaymentCheckout error:', error);
    return Response.json({ error: error.message || 'Error creando sesión de pago' }, { status: 500 });
  }
});