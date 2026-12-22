# Panel de gestión — plan de implementación

**Goal:** administrar LABFIS por completo desde la app, con acceso público de lectura y permisos aplicados en la BD.
**Architecture:** reglas y permisos en SQL (RLS + RPC) → `src/services` → Server Actions con rol y zod → páginas. **Spec:** `docs/superpowers/specs/2026-12-21-panel-gestion-design.md`

- [x] 1. Migraciones 06–11 y `tests/db/management.test.ts`
- [x] 2. Aplicar en Supabase y desplegar `invite-user`
- [x] 3. Dominio (QR por URL, CSV, `.ics`, errores) con pruebas unitarias
- [x] 4. Proxy: rutas públicas, CSP con nonce, cabeceras; límite de intentos
- [x] 5. Panel: solicitudes, reservas, laboratorios, horarios, materias, bloqueos, usuarios, reglas, auditoría
- [x] 6. Docente: adjuntar PDF, avisos, recordatorios
- [x] 7. Público: catálogo, disponibilidad, horario imprimible con QR, privacidad
- [x] 8. e2e, build de Cloudflare, revisión de seguridad y documentación
