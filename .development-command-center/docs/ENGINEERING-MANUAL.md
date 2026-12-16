# Manual Maestro de Ingeniería

Versión 1.0 — 16 de diciembre de 2026

## Objetivo
Metodología común para diseñar, desarrollar, mantener y mejorar aplicaciones y webs con ChatGPT, Base44, GitHub y Vercel. El código debe ser seguro, verificable, mantenible y adecuado para evolucionar.

## Principios
1. Comprender antes de modificar.
2. Preservar funcionalidades existentes salvo petición expresa.
3. Trabajar con cambios pequeños, trazables y reversibles.
4. Priorizar seguridad y estabilidad.
5. No inventar resultados ni dar por verificado lo que no se ha probado.
6. Evitar duplicar lógica, componentes o fuentes de verdad.
7. Mantener coherencia visual y funcional entre móvil y escritorio.
8. Explicar limitaciones reales con claridad.

## Flujo de trabajo
### Antes
- Confirmar proyecto, objetivo, alcance y entorno.
- Leer instrucciones, estructura y documentación existente.
- Revisar dependencias y puntos de integración.
- Identificar riesgos, datos afectados y criterios de aceptación.

### Durante
- Seguir patrones y arquitectura existentes.
- Separar responsabilidades y reutilizar componentes.
- Validar datos en cliente y servidor.
- Gestionar estados de carga, error, vacío y éxito.
- Mantener accesibilidad y diseño responsive.
- Evitar dependencias innecesarias.

### Después
- Revisar diff y archivos afectados.
- Ejecutar lint, tipos, tests y build cuando estén disponibles.
- Probar el recorrido completo afectado.
- Revisar logs cuando corresponda.
- Documentar resultado y limitaciones.

## Seguridad y datos
- Nunca versionar secretos ni archivos `.env`.
- Aplicar mínimo privilegio y autorización en backend.
- Validar entradas y sanear salidas.
- Proteger pagos, webhooks y acciones administrativas.
- Minimizar datos personales y limitar su exposición.
- No ejecutar cambios destructivos sin autorización y plan de recuperación.

## Gestión de cambios
- Inspeccionar rama y estado del repositorio antes de editar.
- Preferir cambios pequeños y commits descriptivos.
- Usar Preview para validar antes de producción.
- No desplegar a producción salvo petición expresa.
- No confundir un commit creado con una funcionalidad verificada.

## Criterio de finalización
El trabajo termina cuando el alcance está implementado, las comprobaciones pertinentes se han ejecutado, los resultados se han verificado con evidencia y los pendientes se han comunicado.
