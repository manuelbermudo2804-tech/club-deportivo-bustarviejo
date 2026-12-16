# Catálogo de skills — Base44, Vercel y calidad

Este catálogo orienta la selección; no instala skills. Consultar versiones vigentes y leer las instrucciones de cada skill antes de ejecutar operaciones.

## Base44
- `base44-cli`: CLI, recursos y despliegue; revisar diff y pedir autorización para publicar.
- `base44-sdk`: código que utiliza el SDK.
- `base44-platform-platform`: arquitectura y estructura general.
- `base44-platform-frontend`: páginas, componentes y estilos.
- `base44-platform-entities`: datos, consultas y RLS.
- `base44-platform-backend-functions`: funciones servidor, APIs y webhooks.
- `base44-platform-workflows`: automatizaciones.
- `base44-platform-connectors`: OAuth e integraciones.
- `base44-platform-integrations-sdk`: IA, correo, ficheros y analítica.
- `base44-troubleshooter`: logs y fallos.
- `base44-remote-dev` y `base44-sandbox`: desarrollo remoto cuando corresponda.

## Vercel y React (solo si el proyecto los usa)
- `react-best-practices`, `verification`, `vercel-cli`, `deployments-cicd`, `env-vars`.
- Según la tarea: `web-design-guidelines`, `composition-patterns`, `vercel-functions`, `auth`, `vercel-storage`, `workflow`, `ai-sdk`, `ai-gateway`, `cdn-caching`, `runtime-cache`, `vercel-firewall`, `flags-sdk`, `queues`, `domains`, `routing-middleware`.

## Capacidades transversales que deben cubrirse
Seguridad OWASP, privacidad y minimización de datos, pruebas unitarias/integración/E2E, accesibilidad WCAG 2.2 AA, observabilidad, migraciones, idempotencia, pagos Stripe, email transaccional, dependencias/SBOM, ADR y runbooks.

## Selección dinámica
1. Detectar stack y runtime reales.
2. Leer `AGENTS.md` y documentación local.
3. Activar skills Base44/Vercel/React solo cuando correspondan.
4. Activar skills de datos, auth, pagos, IA o workflows solo si la tarea los afecta.
5. Consultar documentación oficial vigente.
6. Registrar skills consultadas y comprobaciones ejecutadas.

## Nota de perfil de esta app
El perfil Base44 de CD Bustarviejo indica Vite SPA, runtime backend legacy y ninguna referencia de skill compilada para este perfil. No asumir que las skills están instaladas automáticamente.
