# LABFIS · Panel de gestión, acceso público y seguridad

**Origen:** retroalimentación del audio del 2026-12-08 y decisiones del 2026-12-21. **Estado:** aprobado.

## Decisiones
- **Roles:** `admin` (sistema), `lab_manager` (gestor), `professor`. `student` se conserva para cuentas existentes, pero ya no se invita: el catálogo es público.
- **Público sin cuenta:** laboratorios visibles, disponibilidad y horario semanal. Nunca docente, motivo, código de reserva ni notas internas.
- **Usuarios:** solo por invitación. La Edge Function `invite-user` crea la cuenta y devuelve un enlace de un solo uso que el admin copia o envía desde su correo. La clave secreta no sale de Supabase.
- **Jueves cultural:** bloques configurables por el admin (inicial: jueves 11–13). Prohíbe clases y exámenes; otro evento exige PDF antes de aprobarse.
- **Documentos:** bucket privado, PDF ≤ 5 MB, máximo 3 por solicitud, descarga con URL firmada de 60 s.
- **QR:** contiene la URL pública del laboratorio; los formatos `LABFIS:LAB:` y `SIGELAB:LAB:` siguen funcionando.

## Matriz de permisos (aplicada en la BD)
| Operación | Admin | Gestor | Docente | Visitante |
|---|---|---|---|---|
| Ver laboratorios ocultos | sí | sí | no | no |
| Crear/editar laboratorios | sí | sí | no | no |
| Borrar laboratorios (sin reservas) | sí | no | no | no |
| Horarios, carreras, materias, bloqueos | sí | sí | no | no |
| Aprobar, rechazar, pedir respaldo, asignar, mover, cancelar reservas | sí | sí | no | no |
| Borrar reservas | sí | no | no | no |
| Usuarios, jueves cultural, auditoría | sí | no | no | no |
| Solicitar reserva y adjuntar PDF | no | no | sí (propias) | no |

## Requisitos del audio y dónde se cumplen
| Pedido | Solución |
|---|---|
| Quitar roles y cuentas del login | `/login` solo pide correo y contraseña |
| Rol gestor separado del admin | migraciones 06–08 y panel `/admin` |
| Clic en bloque libre para reservar | matriz de disponibilidad enlaza a la reserva prellenada |
| Documento de respaldo y justificación | `request_documents`, `request_justification` |
| Tarjetas de resumen clicables, «con conflicto» uniforme | `/admin/requests` |
| Aviso al aprobar/rechazar, recordatorios | diálogo de avisos, `ensure_reminders`, archivo `.ics` |
| Foco por teclado en orden | navegación antes del contenido en el DOM |
| Navegación del módulo fuera del menú principal | `/modules` sin menú lateral |
| Visible/invisible, laboratorios nuevos, horarios editables | `/admin/laboratories`, `/admin/schedules` |
| Materias por carrera, importar | `/admin/subjects`, importación CSV |
| Exportar horario con QR | `/horarios/[code]` imprimible |
| Optimizar carga | disponibilidad por conjuntos y búsqueda paginada en SQL |
| Seguridad y LOPDP | RLS, CSP con nonce, cabeceras, límite de intentos, auditoría, `/privacidad` |

## Errores y pruebas
Las funciones SQL lanzan códigos (`CULTURAL_BLOCK`, `DOCUMENT_REQUIRED`…) traducidos en `src/lib/domain/errors.ts`. Matriz de permisos probada en PGlite (`tests/db/management.test.ts`), dominio en `tests/unit`, flujos en `e2e`.
