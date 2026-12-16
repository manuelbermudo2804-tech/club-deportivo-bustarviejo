# Flujo de trabajo GitHub + Vercel

## Inspección
- Confirmar repositorio, propietario, rama y estado.
- Identificar proyecto Vercel asociado y equipo.
- Confirmar si el objetivo es inspección, Preview o Production.

## Cambios en GitHub
- Leer instrucciones del repositorio.
- Revisar archivos existentes antes de crear o actualizar.
- Mantener cambios acotados.
- Registrar commits claros y comprobar el SHA devuelto.
- No guardar secretos ni artefactos generados innecesarios.

## Vercel
- Confirmar proyecto y equipo correctos antes de operar.
- Revisar variables y entornos sin imprimir valores secretos.
- Utilizar Preview para validar cuando sea posible.
- Inspeccionar logs y estado del deployment.
- No promover ni desplegar a producción sin solicitud expresa.

## Recuperación
- Capturar el error exacto y revisar logs/configuración.
- Evitar cambios especulativos.
- Identificar el deployment antes de un rollback y confirmar autorización.
- Documentar causa, corrección y validación.

## Checklist de release
- [ ] Repositorio y rama correctos.
- [ ] Diff revisado.
- [ ] Lint y tipos ejecutados cuando existan.
- [ ] Tests relevantes ejecutados.
- [ ] Build correcto.
- [ ] Preview comprobada.
- [ ] Variables y secretos protegidos.
- [ ] Autorización explícita para producción.
- [ ] Deployment final verificado.
