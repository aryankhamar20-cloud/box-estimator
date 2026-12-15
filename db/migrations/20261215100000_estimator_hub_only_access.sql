-- ============================================================================
-- Box Estimator: people management is closed at the DATABASE (access is managed only in MySolar Hub).
-- E3 of the "access only from the Hub" plan (2026-12-15).
--
-- !!  DO NOT APPLY before the Hub link/adopt steps are done and proven  !!
--   1. every Estimator company is linked in the Hub (or the owner decided one stays unlinked),
--   2. every Estimator profile is "managed" by a Hub person (hub.sync_all dry run clean, then applied),
--   3. the Estimator API with ESTIMATOR_ACCESS_LOCAL (E1/E2) is live and the Hub writes the rows (sync test person passed).
-- Applied too early, nobody can add, change or deactivate a person in Estimator until the UNDO below is run.
-- This file is NOT run by any script of the repo. The owner runs it by hand in the Supabase SQL editor, in ONE run:
--      set estimator.hub_only_confirmed = 'yes';      -- the guard below refuses without this line
--      <the rest of this file>
--
-- What changes (for the app's login role `authenticated` only):
--   estimator.profiles       no INSERT, no UPDATE of (email, full_name, role, is_active)   -> SELECT stays
--   estimator.user_companies no INSERT / UPDATE / DELETE                                   -> SELECT stays
--   estimator.set_user_companies(uuid, bigint[]), estimator.set_must_change_password(uuid, boolean): no EXECUTE
-- What does NOT change: reading people (the Users list), the Hub's own writes (hub._sync_estimator is SECURITY DEFINER and
-- runs as its owner), clear_must_change_password() (a person replacing their own password), companies (create_company and
-- companies update stay open until the Hub can push companies), every business table, the policies (they stay; with no
-- grant they never fire), the audit log.
-- One transaction. Safe to run twice (a revoke of a privilege already gone is a no-op).
--
-- UNDO (run by the owner in the SQL editor; also in db/rollback/20261215100000_estimator_hub_only_access_rollback.sql):
--   grant insert on estimator.profiles to authenticated;
--   grant update (email, full_name, role, is_active) on estimator.profiles to authenticated;
--   grant insert, update, delete on estimator.user_companies to authenticated;
--   grant execute on function estimator.set_user_companies(uuid, bigint[]) to authenticated;
--   grant execute on function estimator.set_must_change_password(uuid, boolean) to authenticated;
-- (these are exactly the grants of 20261016100000_estimator_core.sql lines 374-375, 405-406, 859-860, 863).
-- The break-glass ESTIMATOR_ACCESS_LOCAL=1 in the API only works for people management AFTER this UNDO is run.
-- ============================================================================
begin;
set local lock_timeout = '10s';

do $$ begin
  if coalesce(current_setting('estimator.hub_only_confirmed', true), '') <> 'yes' then
    raise exception 'Not applied: this closes people management in Estimator. Do the Hub link/adopt steps first, then run "set estimator.hub_only_confirmed = ''yes'';" in the same run.';
  end if;
end $$;

revoke insert on estimator.profiles from authenticated;
revoke update on estimator.profiles from authenticated;
revoke update (email, full_name, role, is_active) on estimator.profiles from authenticated;

revoke insert, update, delete on estimator.user_companies from authenticated;

revoke execute on function estimator.set_user_companies(uuid, bigint[]) from authenticated;
revoke execute on function estimator.set_must_change_password(uuid, boolean) from authenticated;

commit;
