# Base de datos (PostgreSQL / Supabase)
Migraciones en `supabase/migrations` (aplicar en orden, una vez): `01_schema`, `02_functions`, `03_rls`, `04_sync_profile_role`; luego `supabase/seed.sql`.

**Enums:** `user_role`, `request_status`, `reservation_type`.
**Tablas (8):** `profiles`, `labs`, `time_slots` (7 bloques de 2 h), `class_schedules`, `lab_unavailability`, `reservation_requests`, `request_status_history`, `notifications`.
**Integridad:** FK con `restrict` desde solicitudes; `check` de capacidad, asistentes y motivos; **índice único parcial** `(lab_id, date, slot_id) where status='approved'`.
**Funciones (RPC, `SECURITY DEFINER`, `search_path=''`):** `create_reservation_request`, `approve_reservation_request`, `reject_reservation_request`, `cancel_reservation_request`, `get_availability`, `slot_status`, `list_reservations_admin`. Internas sin acceso de clientes: `log_status_change`, `sync_profile_role`, `handle_new_user`.
**RLS (8 tablas, 12 políticas):** perfiles propios; catálogos legibles por autenticados y editables solo por admin; solicitudes/historial visibles solo al dueño o admin; notificaciones privadas; sin escritura directa en solicitudes.
**Roles:** `profiles.role` se llena desde `auth.users.raw_app_meta_data` (solo servidor).

## Ampliación 2026-12-21 (migraciones 06 a 12)
- **Rol** `lab_manager` (gestor). `profiles.is_active`: una cuenta desactivada pierde todo permiso al instante, porque `current_user_role()` devuelve vacío. `profiles.privacy_accepted_at`: aceptación del aviso (LOPDP).
- **Tablas nuevas:** `careers`, `subjects` (código único por carrera), `cultural_blocks`, `request_documents`, `audit_log`. `class_schedules` enlaza `subject_id` y `group_label`.
- **Laboratorios:** `is_visible` y `notes`. Las notas no se leen de la tabla, solo con `list_lab_notes()` (gestor y administrador). `list_my_labs()` da al docente los datos básicos de los laboratorios de sus propias reservas aunque estén ocultos.
- **Visitantes (`anon`):** laboratorios visibles, bloques horarios, `get_availability` y `get_lab_schedule`. Nunca docente, motivo ni código de reserva.
- **Documentos:** bucket privado `request-documents`, ruta `<docente>/<solicitud>/<uuid>.pdf`, 5 MB, solo PDF, 6 objetos y 3 documentos por solicitud.
- **Reglas en la base:** no se reserva, aprueba ni mueve nada a un bloque que ya terminó; una reserva ya realizada no se cancela ni se mueve; el límite de 20 solicitudes pendientes no cuenta las vencidas; no hay clases en el bloque cultural; un evento en ese bloque necesita documento para aprobarse.
- **Auditoría:** disparadores en 8 tablas. Los textos libres se registran como «cambió», sin su contenido.
- **`invite-user` (Edge Function):** única pieza con la clave secreta. Exige administrador activo y deja rastro antes de emitir el enlace.
