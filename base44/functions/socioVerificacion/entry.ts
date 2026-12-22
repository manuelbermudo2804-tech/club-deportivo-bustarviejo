import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';

// Verificación PÚBLICA de socio para eventos (páginas del constructor).
// Igual que el Campus: correo + DNI → código por email → token de 30 minutos.
// El token lo comprueban después landingPublic y landingPaymentCheckout en el servidor.
const cleanDni = (v) => String(v || '').trim().toUpperCase().replace(/[.\s-]/g, '');
const sha = async (v) => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(String(v))))).map((x) => x.toString(16).padStart(2, '0')).join('');
const socioValido = (m) => {
  const today = new Date().toISOString().slice(0, 10);
  return !!m && m.activo === true && String(m.estado_pago || '').toLowerCase() === 'pagado' && (!m.fecha_vencimiento || m.fecha_vencimiento >= today);
};

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const body = await req.json().catch(() => ({}));
    const V = base44.asServiceRole.entities.CampusMemberVerification;

    if (body.action === 'request_code') {
      const email = String(body.email || '').trim().toLowerCase();
      const dni = cleanDni(body.dni);
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || dni.length < 8 || dni.length > 12) {
        return Response.json({ error: 'Introduce un correo y un DNI/NIE válidos.' }, { status: 400 });
      }
      const neutral = { sent: true, message: 'Si los datos coinciden con un socio en vigor, recibirás un código en tu correo.' };
      const matches = await base44.asServiceRole.entities.ClubMember.filter({ email });
      const member = (matches || []).find((m) => cleanDni(m.dni) === dni && socioValido(m));
      if (!member) return Response.json(neutral);

      const previos = await V.filter({ email });
      const now = Date.now();
      const recientes = (previos || []).filter((x) => new Date(x.created_at || 0).getTime() > now - 15 * 60 * 1000);
      if (recientes.length >= 3 || (previos || []).some((x) => new Date(x.last_sent_at || x.created_at || 0).getTime() > now - 60 * 1000)) {
        return Response.json({ error: 'Por seguridad, espera un minuto antes de pedir otro código.' }, { status: 429 });
      }
      for (const p of (previos || []).filter((x) => !x.used && !x.consumed)) await V.update(p.id, { used: true });

      const code = String(crypto.getRandomValues(new Uint32Array(1))[0] % 1000000).padStart(6, '0');
      const ahora = new Date().toISOString();
      const record = await V.create({
        member_id: member.id, email, dni_hash: await sha(dni), code_hash: await sha(code),
        expires_at: new Date(now + 10 * 60 * 1000).toISOString(), attempts: 0, used: false, consumed: false,
        created_at: ahora, last_sent_at: ahora,
      });

      const key = Deno.env.get('RESEND_API_KEY');
      const mail = key ? await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(15000),
        body: JSON.stringify({
          from: 'CD Bustarviejo <noreply@cdbustarviejo.com>',
          to: [member.email],
          subject: 'Tu código de socio · CD Bustarviejo',
          html: `<div style="font-family:Arial,sans-serif;max-width:520px;margin:auto;color:#0a0a0a"><div style="background:#ea580c;padding:20px;text-align:center;color:#000;font-weight:bold">CD BUSTARVIEJO</div><div style="padding:24px"><h2 style="margin-top:0">Verifica que eres socio</h2><p>Introduce este código en el formulario de inscripción:</p><div style="font-size:32px;letter-spacing:8px;font-weight:bold;text-align:center;background:#fff4e8;padding:18px;border-radius:8px">${code}</div><p style="color:#737373">Caduca en 10 minutos. Si no lo has pedido tú, ignora este mensaje.</p></div></div>`,
        }),
      }) : null;
      if (!mail || !mail.ok) {
        await V.update(record.id, { used: true });
        return Response.json({ error: 'No se ha podido enviar el código. Inténtalo de nuevo.' }, { status: 502 });
      }
      return Response.json({ ...neutral, challenge_id: record.id });
    }

    if (body.action === 'verify_code') {
      const challengeId = String(body.challenge_id || '').trim();
      const code = String(body.code || '').trim();
      if (!challengeId || !/^\d{6}$/.test(code)) return Response.json({ error: 'Introduce el código de seis cifras.' }, { status: 400 });
      const ch = (await V.filter({ id: challengeId }))?.[0];
      if (!ch || ch.used || ch.consumed || new Date(ch.expires_at).getTime() < Date.now() || Number(ch.attempts || 0) >= 5) {
        return Response.json({ error: 'El código ha caducado. Pide uno nuevo.' }, { status: 400 });
      }
      const attempts = Number(ch.attempts || 0) + 1;
      if (await sha(code) !== ch.code_hash) {
        await V.update(ch.id, { attempts, used: attempts >= 5 });
        return Response.json({ error: attempts >= 5 ? 'Demasiados intentos. Pide un código nuevo.' : 'El código no es correcto.' }, { status: 400 });
      }
      const member = (await base44.asServiceRole.entities.ClubMember.filter({ id: ch.member_id }))?.[0];
      if (!socioValido(member)) return Response.json({ error: 'Tu carnet de socio no está en vigor.' }, { status: 400 });
      const token = Array.from(crypto.getRandomValues(new Uint8Array(32))).map((x) => x.toString(16).padStart(2, '0')).join('');
      await V.update(ch.id, {
        used: true, verification_token_hash: await sha(token), verified_at: new Date().toISOString(),
        token_expires_at: new Date(Date.now() + 30 * 60 * 1000).toISOString(),
      });
      return Response.json({ verified: true, socio_token: token, nombre: member.nombre_completo || '' });
    }

    return Response.json({ error: 'Acción no válida.' }, { status: 400 });
  } catch (error) {
    console.error('[socioVerificacion]', error?.message);
    return Response.json({ error: 'No se ha podido verificar ahora. Inténtalo de nuevo.' }, { status: 500 });
  }
});