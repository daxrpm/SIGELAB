-- LABFIS · New role: gestor de laboratorios.
-- Kept in its own migration: PostgreSQL cannot use a new enum value in the transaction that adds it.
alter type public.user_role add value if not exists 'lab_manager';
