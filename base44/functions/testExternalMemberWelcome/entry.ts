import { createClientFromRequest } from 'npm:@base44/sdk@0.8.21';

const LOGO_URL = 'https://qtrypzzcjebvfcihiynt.supabase.co/storage/v1/object/public/base44-prod/public/6911b8e453ca3ac01fb134d6/e3f0a8e26_logo_cd_bustarviejo_mediano.jpg';
const TEST_RECIPIENT = 'presidente@cdbustarviejo.com';

function baseLayout(headerBg, headerTitle, headerEmoji, contentHtml) {
  return `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="font-family:'Segoe UI',Arial,sans-serif;margin:0;padding:0;background:#f1f5f9">
<div style="max-width:600px;margin:0 auto;background:#ffffff">
<div style="background:#b91c1c;padding:12px 24px;text-align:center;color:#fff;font-size:12px;font-weight:800;letter-spacing:1px">PREVISUALIZACIÓN DE PRUEBA · NO ACREDITA LA CONDICIÓN DE SOCIO</div>
<div style="background:${headerBg};padding:30px 24px;text-align:center">
<img src="${LOGO_URL}" alt="CD Bustarviejo" width="70" height="70" style="border-radius:14px;border:3px solid rgba(255,255,255,0.4);display:block;margin:0 auto 12px"/>
<h1 style="color:#ffffff;margin:0;font-size:24px;font-weight:800">${headerEmoji} ${headerTitle}</h1>
<p style="color:rgba(255,255,255,0.9);margin:6px 0 0;font-size:13px">CD Bustarviejo</p>
</div>
<div style="padding:28px 24px">${contentHtml}</div>
<div style="background:#333333;padding:24px;text-align:center">
<div style="margin-bottom:12px"><a href="https://www.cdbustarviejo.com" style="display:inline-block;background:#ea580c;color:#ffffff;font-size:13px;font-weight:700;text-decoration:none;padding:10px 24px;border-radius:8px">🌐 www.cdbustarviejo.com</a></div>
<div style="margin-bottom:14px"><a href="https://www.facebook.com/cdbustarviejo" style="display:inline-block;margin:0 6px;text-decoration:none;font-size:22px">📘</a><a href="https://www.instagram.com/cdbustarviejo" style="display:inline-block;margin:0 6px;text-decoration:none;font-size:22px">📸</a></div>
<p style="margin:4px 0;font-size:12px;color:#cccccc">📧 <a href="mailto:info@cdbustarviejo.com" style="color:#fb923c;text-decoration:none">info@cdbustarviejo.com</a></p>
<p style="margin:10px 0 4px;font-size:12px;color:#cccccc">© ${new Date().getFullYear()} CD Bustarviejo · Todos los derechos reservados</p>
</div></div></body></html>`;
}

function carnetBlock(nombre, numeroSocio, temporada, dni) {
  const row = (label, value, bg) => `<tr><td style="background:${bg};padding:10px 16px;border-bottom:1px solid #e0e0e0;font-size:11px;color:#888;font-weight:600;text-transform:uppercase;width:120px">${label}</td><td style="background:${bg};padding:10px 16px;border-bottom:1px solid #e0e0e0;font-size:15px;color:#1a1a1a;font-weight:700">${value}</td></tr>`;
  return `<table width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:20px 0;border:2px solid #ea580c;border-collapse:separate;overflow:hidden"><tr><td colspan="2" style="background:#ea580c;padding:12px 16px;color:#fff;font-size:16px;font-weight:700;text-align:center">CARNET DE SOCIO — CD BUSTARVIEJO</td></tr>${row('NOMBRE',nombre,'#f8f8f8')}${row('Nº SOCIO',numeroSocio,'#fff')}${row('TEMPORADA',temporada,'#f8f8f8')}${row('DNI',dni,'#fff')}<tr><td colspan="2" style="background:#16a34a;padding:10px 16px;color:#fff;font-size:13px;font-weight:700;text-align:center">✅ SOCIO VERIFICADO · DATOS FICTICIOS DE PRUEBA</td></tr></table>`;
}

function emailBienvenidaPrueba() {
  const nombre = 'Socio/a de prueba';
  const temporada = '2026-2027';
  return baseLayout('#ea580c','¡BIENVENIDO AL CLUB!','🎉',
    `<p style="margin:12px 0;font-size:15px;color:#333">Estimado/a <strong>${nombre}</strong>,</p>
<p style="margin:12px 0;font-size:15px;color:#333">¡Gracias por tu apoyo al CD Bustarviejo! Hemos confirmado tu pago y nos complace darte la bienvenida como <strong style="color:#ea580c">socio oficial</strong> para la temporada <strong>${temporada}</strong>.</p>
${carnetBlock(nombre,'CDB-2026-PRUEBA',temporada,'00000000T')}
<div style="border-radius:8px;padding:16px;margin:18px 0;background:#f0fdf4;border-left:4px solid #22c55e"><p style="margin:4px 0;font-size:13px;color:#333"><strong>💚 ¡Gracias por formar parte de nuestra familia!</strong></p><p style="margin:4px 0;font-size:13px;color:#333">Tu contribución es fundamental para el desarrollo de más de 200 jóvenes deportistas de Bustarviejo.</p></div>
<div style="border-radius:8px;padding:16px;margin:18px 0;background:#eff6ff;border-left:4px solid #3b82f6"><p style="margin:4px 0;font-size:13px;color:#333"><strong>📲 Guarda este email</strong> como comprobante de tu membresía.</p></div>
<p style="margin:12px 0;font-size:15px;color:#333">Atentamente,<br/><strong style="color:#ea580c">CD Bustarviejo</strong><br/><span style="font-size:12px;color:#64748b">Tu club de siempre 💚</span></p>`);
}

export default async function(req: Request): Promise<Response> {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'No autorizado' }, { status: 401 });
    if (user.role !== 'admin') return Response.json({ error: 'Solo administradores' }, { status: 403 });
    if (req.method !== 'POST') return Response.json({ error: 'Método no permitido' }, { status: 405 });

    const apiKey = Deno.env.get('RESEND_API_KEY');
    if (!apiKey) return Response.json({ error: 'RESEND_API_KEY no configurada' }, { status: 500 });

    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: 'CD Bustarviejo <noreply@cdbustarviejo.com>',
        to: [TEST_RECIPIENT],
        subject: 'PRUEBA · Así recibirías tu alta de socio — CD Bustarviejo',
        html: emailBienvenidaPrueba()
      }),
      signal: AbortSignal.timeout(15000)
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) return Response.json({ error: 'Resend rechazó el envío', detail: result }, { status: 502 });
    return Response.json({ ok: true, to: TEST_RECIPIENT, resend_id: result.id, message: 'Correo de prueba enviado. No se ha creado ni modificado ningún socio ni se ha iniciado ningún pago.' });
  } catch (error) {
    return Response.json({ error: error?.message || 'Error interno' }, { status: 500 });
  }
}
