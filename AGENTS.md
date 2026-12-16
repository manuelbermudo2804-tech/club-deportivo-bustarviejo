# Instrucciones del agente — CD Bustarviejo

## Fuente compartida
Este proyecto incorpora las normas de Development Command Center. Antes de trabajar, lee:
- `.development-command-center/docs/ENGINEERING-MANUAL.md`
- `.development-command-center/docs/BASE44-PRACTICES.md`
- `.development-command-center/docs/GITHUB-VERCEL-WORKFLOW.md`
- `.development-command-center/skills-catalog.md`
- `.development-command-center/manifest.json`

## Reglas obligatorias
1. Inspecciona la app, su estructura y los flujos existentes antes de modificar.
2. Esta aplicación usa Base44 con Vite SPA y runtime backend legacy; no presupongas capacidades de runtimes actuales ni skills compiladas.
3. No cambies funcionalidades, datos, permisos/RLS, autenticación, pagos, correos, secretos o integraciones sin analizar el impacto y contar con autorización expresa.
4. No ejecutes `deploy`, `publish`, `agent-skills push`, `agents push`, `entities push` ni `connectors push` sin autorización expresa y revisión del diff.
5. Los comandos push de recursos/skills pueden sincronizar el conjunto completo y eliminar recursos remotos ausentes localmente.
6. No expongas tokens, secretos ni datos personales de jugadores, menores, familias o socios.
7. Preserva el comportamiento existente y comprueba los recorridos completos afectados.
8. No afirmes que un cambio está publicado, desplegado o probado sin evidencia.
9. Si falta información, consulta antes de asumir. No inventes reglas deportivas, administrativas o económicas del club.
10. Mantén los cambios pequeños, trazables y reversibles.

## Contexto local
- Aplicación: Club Deportivo Bustarviejo.
- Plataforma: Base44.
- Framework: Vite SPA.
- Runtime backend: legacy.
- Skills de plataforma compiladas para este perfil: no disponibles actualmente (`legacy_runtime_not_compiled`).
- Repositorio GitHub vinculado: no confirmado en esta integración.
- Flujos críticos, entidades sensibles e integraciones: inspeccionar antes de cada tarea; no asumir que este documento los describe exhaustivamente.

## Procedimiento
Antes de editar, revisa los archivos e instrucciones locales y las skills Base44 disponibles que correspondan. Después de cada unidad de trabajo, revisa el diff, ejecuta las comprobaciones pertinentes y crea un checkpoint. Nunca publiques producción sin autorización.
