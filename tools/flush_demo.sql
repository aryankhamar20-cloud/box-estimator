-- ============================================================================
-- Box Estimator: REMOVE the demo company "DEMO Company" and everything in it.        tools/flush_demo.sql
-- ============================================================================
-- Undo of tools/seed_demo.sql. Same reviewed pattern as the QA clean-up of company 21:
--   * It finds the company by its EXACT name "DEMO Company" and aborts when there is not exactly one, or when that id is MY SOLAR (1) or THELEX (15)
--     or any company that is not named "DEMO Company".
--   * Then it deletes every row with company_id = that id from every table that points at estimator.companies (found through pg_constraint,
--     parents retried on the next pass), and last the company row itself. INCLUDING its audit_log rows.
--   * estimator.audit_log is protected by the trigger audit_log_locked. The trigger has a maintenance switch: while the transaction setting
--     estimator.audit_maintenance = 'on', deletes are allowed. The switch is set for THIS transaction only (set_config(..., true)).
--     Every delete is "where company_id = <demo id>". Run this part YOURSELF (owner), the Supabase "destructive query" warning will appear: press "Run query".
--   * One DO block = one transaction: an error means nothing is deleted.
--   * No other company is touched. The document counters of the demo company go with it (they are rows with company_id = the demo id).
-- BEFORE running: in the Estimator make sure the active company is NOT "DEMO Company" (switch to MY SOLAR POWER PVT LTD).
-- The check query at the end lists the row counts of the demo (must be 0 and company_row 0) and of MY SOLAR and THELEX (unchanged).
-- ============================================================================

do $$
declare t text; tries int := 0; remaining int; demo bigint; n int;
begin
  select count(*), min(id) into n, demo from estimator.companies where name = 'DEMO Company';
  if n <> 1 then
    raise exception 'Expected exactly one company named "DEMO Company", found %: aborting', n;
  end if;
  if demo in (1, 15) or (select name from estimator.companies where id = demo) is distinct from 'DEMO Company' then
    raise exception 'Company % is not the demo company: aborting', demo;
  end if;
  perform set_config('estimator.audit_maintenance', 'on', true);          -- audit_log_locked allows deletes for this transaction only
  begin
    perform set_config('session_replication_role', 'replica', true);       -- optional: stops other triggers writing new rows for the demo company
  exception when others then
    raise notice 'could not switch session_replication_role (%): continuing', sqlerrm;
  end;
  loop
    remaining := 0;
    for t in select conrelid::regclass::text from pg_constraint
             where confrelid = 'estimator.companies'::regclass and contype = 'f' loop
      begin
        execute format('delete from %s where company_id = %s', t, demo);
      exception when foreign_key_violation then remaining := remaining + 1;   -- parent rows first: retry on the next pass
      end;
    end loop;
    tries := tries + 1;
    exit when remaining = 0 or tries > 15;
  end loop;
  delete from estimator.companies where id = demo;
  raise notice 'DEMO Company (id %) and its rows were removed.', demo;
end $$;

-- Check (expected: the demo company row 0 and no rows left for it; MY SOLAR and THELEX keep their own counts):
select c.name as company,
       (select count(*) from estimator.companies o where o.id = c.id) as company_row,
       sum(((xpath('/row/c/text()', query_to_xml(format('select count(*) as c from %s where company_id=%s', x.t, c.id), false, true, '')))[1])::text::int) as total_rows
from (select id, name from estimator.companies where name = 'DEMO Company' or id in (1, 15)) c,
     (select conrelid::regclass::text as t from pg_constraint where confrelid = 'estimator.companies'::regclass and contype = 'f') x
group by c.id, c.name order by c.id;
-- After a successful flush the list shows only MY SOLAR and THELEX (the demo row is gone, so it no longer appears).
