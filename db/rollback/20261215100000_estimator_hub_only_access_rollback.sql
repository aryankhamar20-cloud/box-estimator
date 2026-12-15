-- ============================================================================
-- ROLLBACK of 20261215100000_estimator_hub_only_access.sql: gives the app's login role back the people-management
-- privileges that 20261016100000_estimator_core.sql granted. Deletes nothing. One transaction. Safe to run twice.
-- Run by the owner in the Supabase SQL editor when people management in Estimator must work again (break-glass).
-- ============================================================================
begin;
grant insert on estimator.profiles to authenticated;
grant update (email, full_name, role, is_active) on estimator.profiles to authenticated;
grant insert, update, delete on estimator.user_companies to authenticated;
grant execute on function estimator.set_user_companies(uuid, bigint[]) to authenticated;
grant execute on function estimator.set_must_change_password(uuid, boolean) to authenticated;
commit;
