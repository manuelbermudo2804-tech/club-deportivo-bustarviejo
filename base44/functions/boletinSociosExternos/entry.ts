import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';

const LOGO = 'https://media.base44.com/images/public/6992c6be619d2da592897991/5d59cb383_fc5d50e49_ChatGPTImage18dic202513_39_39.png';

const esc = (s) => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function buildHtml(titulo, cuerpo, nombre) {
  const saludo = nombre ? `<p style="margin:0 0 16px;font-size:16px;">Hola ${esc(nombre.split(' ')[0])},</p>` : '';
  const body = esc(cuerpo).replace(/\n/g, '<br>');
  return `<!DOCTYPE html><html><body style="margin:0;background:#f4f4f5;font-family:Arial,sans-serif;color:#0a0a0a;">
<table width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px 12px;">
<table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#ffffff;border-radius:12px;overflow:hidden;">
<tr><td style="background:#ea580c;padding:20px;text-align:center;">
<img src="${LOGO}" width="64" height="64" alt="CD Bustarviejo" style="border-radius:50%;display:inline-block;" />
<div style="color:#ffffff;font-weight:bold;font-size:18px;margin-top:8px;">CD Bustarviejo</div></td></tr>
<tr><td style="padding:28px 28px 8px;"><h1 style="margin:0 0 6px;font-size:22px;">${esc(titulo)}</h1>
<p style="margin:0 0 20px;color:#737373;font-size:14px;">Novedades del club para nuestros socios</p>
${saludo}<div style="font-size:15px;line-height:1.6;">${body}</div></td></tr>
<tr><td style="padding:16px 28px 28px;color:#737373;font-size:12px;line-height:1.5;">
Recibes este correo porque eres socio del CD Bustarviejo. Si no quieres recibir más boletines, escríbenos a
<a href="mailto:info@cdbustarviejo.com?subject=Baja%20boletin" style="color:#ea580c;">info@cdbustarviejo.com</a>.</td></tr>
</table></td></tr></table></body></html>`;
}

async function sendOne(apiKey, to, subject, html) {
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: 'CD Bustarviejo <noreply@cdbustarviejo.com>', reply_to: 'info@cdbustarviejo.com', to: [to], subject, html }),
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.message || `Resend ${res.status}`);
  }
}

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (user.role !== 'admin') return Response.json({ error: 'Forbidden' }, { status: 403 });

    const { modo, titulo, cuerpo } = await req.json().catch(() => ({}));
    if (!titulo || !cuerpo || !['contar', 'prueba', 'enviar'].includes(modo)) {
      return Response.json({ error: 'Faltan título, cuerpo o modo' }, { status: 400 });
    }
    const apiKey = Deno.env.get('RESEND_API_KEY');
    if (!apiKey) return Response.json({ error: 'RESEND_API_KEY no configurada' }, { status: 500 });

    const socios = await base44.asServiceRole.entities.ClubMember.filter({ es_socio_externo: true, activo: true }, '-created_date', 500);
    const porEmail = new Map();
    for (const s of socios) {
      const email = (s.email || '').trim().toLowerCase();
      if (email && !porEmail.has(email)) porEmail.set(email, s.nombre_completo || '');
    }

    if (modo === 'contar') return Response.json({ total: porEmail.size });

    if (modo === 'prueba') {
      await sendOne(apiKey, user.email, `[PRUEBA] ${titulo}`, buildHtml(titulo, cuerpo, user.full_name));
      return Response.json({ enviados: 1, fallidos: [] });
    }

    let enviados = 0;
    const fallidos = [];
    for (const [email, nombre] of porEmail) {
      try {
        await sendOne(apiKey, email, titulo, buildHtml(titulo, cuerpo, nombre));
        enviados++;
      } catch (e) {
        fallidos.push({ email, error: e.message });
      }
      await new Promise((r) => setTimeout(r, 600)); // respetar el límite de Resend
    }
    return Response.json({ enviados, fallidos });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});