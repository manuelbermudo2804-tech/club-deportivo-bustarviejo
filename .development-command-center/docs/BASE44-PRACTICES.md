# Prácticas de Ingeniería para Base44

## Lectura previa
1. Leer las instrucciones del proyecto, especialmente `AGENTS.md`.
2. Consultar las skills Base44 pertinentes disponibles en el entorno.
3. Identificar framework y runtime reales. Esta app es Vite SPA con runtime backend legacy.
4. Revisar entidades, permisos, funciones backend, workflows, conectores y autenticación antes de intervenirlos.

## Selección de skills
- `base44-platform-platform`: conceptos de plataforma y estructura general.
- `base44-platform-frontend`: páginas, componentes, rutas y estilos.
- `base44-platform-entities`: modelos de datos, consultas y RLS.
- `base44-platform-backend-functions`: lógica servidor, APIs externas y webhooks.
- `base44-platform-workflows`: automatizaciones.
- `base44-platform-connectors`: OAuth e integraciones.
- `base44-platform-integrations-sdk`: IA, correo, ficheros y analítica.
- `base44-sdk`: uso del SDK.
- `base44-cli`: configuración, recursos y despliegue.
- `base44-troubleshooter`: investigación de errores.

La consulta del perfil de esta app indica `backend_runtime: legacy` y `unsupported_reason: legacy_runtime_not_compiled`; por tanto, el perfil no devuelve referencias de skills compiladas. No inventes ni asumas que están instaladas. Consulta el repositorio oficial y la documentación vigente cuando sea necesario.

## Criterios de seguridad y operación
- Una validación de interfaz no sustituye permisos backend.
- Aplicar mínimo privilegio y revisar RLS.
- No registrar pagos como abonados ni reservar plazas como confirmadas hasta recibir confirmación fiable del proveedor.
- Verificar webhooks, idempotencia y estados de pago.
- Evitar correos duplicados; comprobar disparadores y reintentos.
- No exponer secretos en frontend.
- Proteger datos personales de menores, familias, jugadores y socios.
- No desplegar ni sobrescribir datos sin comprobar el alcance.

## Verificación
Probar el flujo completo: interfaz → función/SDK → permisos → entidad/proveedor → respuesta visible. Documentar lo que no pueda probarse desde el entorno disponible.
