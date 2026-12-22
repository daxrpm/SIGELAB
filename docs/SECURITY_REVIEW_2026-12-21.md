# Revisión de seguridad · 2026-12-21

Alcance: cambios de `feat/panel-gestion-y-seguridad` sobre `c88c35b`. Prioridad: sesión y roles, RLS, funciones `SECURITY DEFINER`, subida de documentos y enlaces de acceso. Revisión hecha por el mismo agente que escribió el código; no sustituye una revisión independiente.

## Hallazgos corregidos
| Gravedad | Problema | Escenario | Corrección |
|---|---|---|---|
| Media | `labs.notes` era legible por cualquier usuario con sesión | Un docente llama a la API REST con su sesión y lee notas internas | Migración 11: permiso por columnas y `list_lab_notes()` |
| Baja | Horarios y bloqueos de laboratorios ocultos visibles por API | Misma vía, tablas `class_schedules` y `lab_unavailability` | Migración 11: políticas ligadas a la visibilidad |
| Baja | Se podían subir archivos sin límite a una solicitud pendiente | Un docente llena el almacenamiento con objetos sin registrar | Migración 10: ruta estricta y 6 objetos como máximo |
| Baja | Se podía reservar hoy un bloque ya terminado | Llamada directa a la función | Migración 10: disparador `PAST_DATE` |
| Baja | Una reserva ya realizada se podía cancelar o mover, y alterar el reporte de uso | Un docente cancela la reserva de la semana pasada | Migración 12: `ALREADY_HELD` en el disparador |
| Baja | Se podía aprobar o mover una reserva a un bloque ya terminado | Aprobar a las 18:00 una solicitud de hoy 07:00 | Migración 12: `PAST_DATE` también al aprobar o mover |

## Comprobado
- Las funciones que modifican datos verifican rol o propietario dentro de la base; las internas no son ejecutables por clientes.
- `anon` solo tiene dos funciones de lectura, `time_slots` y columnas públicas de `labs`. Las dos advertencias de Supabase sobre `anon` son intencionales.
- Un gestor no puede invitar, cambiar roles, ver la auditoría ni eliminar laboratorios. Un administrador no puede quitarse su propio rol, así que siempre queda uno.
- Desactivar una cuenta corta el acceso en la siguiente petición (probado de extremo a extremo).
- Los documentos se descargan con un enlace de 60 segundos, como adjunto, y otro docente recibe 404.
- El CSV exportado neutraliza fórmulas.

## Riesgos aceptados o pendientes
1. `npm audit` informa avisos en dependencias transitivas de OpenNext y Wrangler (herramientas de build y despliegue). Revisar al actualizar esas versiones.
2. El CSP permite `style-src 'unsafe-inline'`, necesario para los estilos en línea de React y HeroUI.
