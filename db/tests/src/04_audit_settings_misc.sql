-- 04  Audit trail (who / when / what, append-only, cannot be forged), row stamps, optimistic-lock semantics,
--     settings constraints, memberships and company creation, last admin / last company, sign-in throttle,
--     deleting a login in Supabase Auth.

-- ── 4.1 audit rows written by the database ──────────────────────────────────
do $$
declare c1 bigint := estimator_test.g('c1'); v_id bigint; n0 bigint; a record;
begin
  perform estimator_test.as_user(estimator_test.u('m1'));
  insert into estimator.brands (company_id, name, note) values (c1, 'Audit brand', 'n1') returning id into v_id;
  update estimator.brands set note = 'n2', is_active = false where id = v_id;
  perform estimator_test.as_owner();
  select * into a from estimator.audit_log where entity = 'brands' and entity_id = v_id::text and action = 'insert';
  perform estimator_test.ok(a.id is not null, 'insert is audited');
  perform estimator_test.eq(a.actor, estimator_test.u('m1'), 'the actor is the signed-in user');
  perform estimator_test.eq(a.company_id, c1, 'the company is recorded');
  perform estimator_test.eq(a.source, 'db', 'row triggers write source db');
  perform estimator_test.eq(a.detail->>'name', 'Audit brand', 'insert keeps the new row');
  perform estimator_test.ok(a.at > now() - interval '1 minute', 'at is the database time');
  select * into a from estimator.audit_log where entity = 'brands' and entity_id = v_id::text and action = 'update';
  perform estimator_test.eq(a.detail->'note', '["n1","n2"]'::jsonb, 'update keeps [old, new] of a changed field');
  perform estimator_test.eq(a.detail->'is_active', '[true,false]'::jsonb, 'also for a boolean');
  perform estimator_test.ok(not (a.detail ? 'name') and not (a.detail ? 'updated_at'), 'unchanged fields and stamps are not in the diff');
  -- a stamp-only update writes nothing
  select count(*) into n0 from estimator.audit_log where entity = 'brands' and entity_id = v_id::text;
  update estimator.brands set note = note where id = v_id;
  perform estimator_test.eq((select count(*) from estimator.audit_log where entity = 'brands' and entity_id = v_id::text), n0, 'a stamp-only update writes no audit row');
  -- the price change of the matrix (cost data) is in the trail with the old and the new value
  perform estimator_test.as_user(estimator_test.u('m1'));
  perform estimator.save_price_cells(c1, null, format('[{"brand_id":%s,"product_id":%s,"unit_cost":"111.11"}]', estimator_test.g('c1_b1'), estimator_test.g('c1_p1'))::jsonb);
  perform estimator_test.as_owner();
  perform estimator_test.ok(exists (select 1 from estimator.audit_log where entity = 'prices' and action = 'update' and detail->'unit_cost' = '[100.00,111.11]'::jsonb),
        'a price change is audited with the old and the new value');
  -- visibility: user none, manager business events but not sign-in events, admin all
  perform estimator_test.as_service();
  insert into estimator.audit_log (company_id, action, entity, entity_id, source, username) values (c1, 'login_failed', 'auth', '', 'auth', 'x@y');
  insert into estimator.audit_log (action, entity, source, username) values ('login_failed', 'auth', 'auth', 'nobody@example.test');
  perform estimator_test.as_user(estimator_test.u('u1'));
  perform estimator_test.eq(estimator_test.n('select 1 from estimator.audit_log'), 0::bigint, 'user reads no audit row');
  perform estimator_test.as_user(estimator_test.u('m1'));
  perform estimator_test.ok(estimator_test.n(format('select 1 from estimator.audit_log where company_id = %s', c1)) > 0, 'manager reads the events of the company');
  perform estimator_test.eq(estimator_test.n('select 1 from estimator.audit_log where source = ''auth'''), 0::bigint, 'but not the sign-in events');
  perform estimator_test.eq(estimator_test.n(format('select 1 from estimator.audit_log where company_id = %s', estimator_test.g('c2'))), 0::bigint, 'nor the events of another company');
  perform estimator_test.as_user(estimator_test.u('admin'));
  perform estimator_test.ok(estimator_test.n('select 1 from estimator.audit_log where source = ''auth'' and username in (''x@y'', ''nobody@example.test'')') = 2, 'admin reads the sign-in events too');
  perform estimator_test.as_owner();
end $$;

-- ── 4.2 the trail cannot be forged or edited ────────────────────────────────
do $$
declare c1 bigint := estimator_test.g('c1'); c2 bigint := estimator_test.g('c2'); v_id bigint; a record; s text;
begin
  perform estimator_test.as_user(estimator_test.u('u1'));
  -- a request may add its own event; actor / at / username / source are the database's
  insert into estimator.audit_log (company_id, actor, at, username, source, action, entity, entity_id, detail)
  values (c1, estimator_test.u('m1'), '2001-01-01', 'Somebody Else', 'auth', 'download_document', 'customer_document', '5', '{"forged":1}');   -- (no RETURNING: a user may not read the audit log back)
  perform estimator_test.as_owner();
  select * into a from estimator.audit_log where detail = '{"forged":1}'::jsonb;
  v_id := a.id;
  perform estimator_test.eq(a.actor, estimator_test.u('u1'), 'a forged actor is overwritten');
  perform estimator_test.ok(a.at > now() - interval '1 minute', 'a forged time is overwritten');
  perform estimator_test.eq(a.username, 'Test u1', 'a forged name is overwritten');
  perform estimator_test.eq(a.source, 'api', 'a forged source is overwritten');
  -- ... but it cannot forge the events the database writes, nor write into another company
  perform estimator_test.as_user(estimator_test.u('u1'));
  foreach s in array array['save_quote', 'create_quote', 'quote_status', 'create_invoice', 'record_payment', 'void_invoice', 'insert', 'update', 'delete', 'set_counter', 'void_payment', 'create_po', 'po_reviewed'] loop
    perform estimator_test.fails(format('insert into estimator.audit_log (company_id, action, entity) values (%s, %L, ''quote'')', c1, s), '42501', null);
  end loop;
  perform estimator_test.fails(format('insert into estimator.audit_log (company_id, action, entity) values (%s, ''login'', ''session'')', c2), '42501', null);
  perform estimator_test.fails('insert into estimator.audit_log (action, entity) values (''export'', ''quotes'')', '23514', null);      -- no company and not an auth-type entity
  perform estimator_test.fails(format('update estimator.audit_log set action = ''x'' where id = %s', v_id), '42501', null);
  perform estimator_test.fails(format('delete from estimator.audit_log where id = %s', v_id), '42501', null);
  -- not even the owner can change or delete a row, or truncate the table
  perform estimator_test.as_owner();
  perform estimator_test.fails(format('update estimator.audit_log set action = ''x'' where id = %s', v_id), null, '%cannot be changed%');
  perform estimator_test.fails(format('delete from estimator.audit_log where id = %s', v_id), null, '%cannot be changed%');
  perform estimator_test.fails('truncate estimator.audit_log', null, '%cannot be changed%');
  -- ... except on purpose, with the maintenance switch
  perform set_config('estimator.audit_maintenance', 'on', true);
  perform estimator_test.eq(estimator_test.affected(format('delete from estimator.audit_log where id = %s', v_id)), 1::bigint, 'the maintenance switch allows a deliberate clean-up');
  perform set_config('estimator.audit_maintenance', '', true);
  perform estimator_test.fails(format('delete from estimator.audit_log where company_id = %s', c1), null, '%cannot be changed%');
end $$;

-- ── 4.3 stamps and the optimistic-lock semantics ────────────────────────────
do $$
declare c1 bigint := estimator_test.g('c1'); c2 bigint := estimator_test.g('c2'); b1 bigint := estimator_test.g('c1_b1'); v_stamp timestamptz; v_text text; v_id bigint; r record; v_s1 timestamptz; v_s2 timestamptz;
begin
  perform estimator_test.as_user(estimator_test.u('u1'));
  -- created_by / updated_by come from the session, not from the request
  insert into estimator.customers (company_id, name, created_by, updated_by, created_at) values (c1, 'Stamp test', estimator_test.u('m1'), estimator_test.u('m1'), '2001-01-01') returning id into v_id;
  select * into r from estimator.customers where id = v_id;
  perform estimator_test.eq(r.created_by, estimator_test.u('u1'), 'created_by is the signed-in user');
  perform estimator_test.eq(r.updated_by, estimator_test.u('u1'), 'updated_by is the signed-in user');
  perform estimator_test.ok(r.created_at > now() - interval '1 minute', 'created_at is the database time');
  update estimator.customers set created_by = estimator_test.u('m1'), created_at = '2002-02-02' where id = v_id;
  select * into r from estimator.customers where id = v_id;
  perform estimator_test.eq(r.created_by, estimator_test.u('u1'), 'created_by cannot be changed');
  perform estimator_test.ok(r.created_at > now() - interval '1 minute', 'created_at cannot be changed');
  perform estimator_test.as_user(estimator_test.u('m1'));
  update estimator.customers set phone = '9' where id = v_id;
  select * into r from estimator.customers where id = v_id;
  perform estimator_test.eq(r.updated_by, estimator_test.u('m1'), 'updated_by follows the last editor');
  -- company cannot be moved (the stamp trigger, also for the owner)
  perform estimator_test.as_owner();
  perform estimator_test.fails(format('update estimator.customers set company_id = %s where id = %s', c2, v_id), '42501', '%another company%');

  -- optimistic lock as the API does it: PATCH ... where updated_at = <value read>; 0 rows = someone else changed it
  perform estimator_test.as_user(estimator_test.u('m1'));
  select updated_at, updated_at::text into v_stamp, v_text from estimator.brands where id = b1;
  perform estimator_test.eq(estimator_test.affected(format('update estimator.brands set note = ''first'' where id = %s and updated_at = %L', b1, v_text)), 1::bigint, 'the first editor wins');
  perform estimator_test.eq(estimator_test.affected(format('update estimator.brands set note = ''second'' where id = %s and updated_at = %L', b1, v_text)), 0::bigint, 'the second editor, with the old stamp, changes nothing (409)');
  perform estimator_test.ok((select updated_at from estimator.brands where id = b1) > v_stamp, 'updated_at moved');
  -- the stamp survives the text round trip with its microseconds
  perform estimator_test.ok((select updated_at::text::timestamptz = updated_at from estimator.brands where id = b1), 'updated_at text round trip is exact (microseconds)');
  update estimator.brands set note = 'again1' where id = b1 returning updated_at into v_s1;
  update estimator.brands set note = 'again2' where id = b1 returning updated_at into v_s2;
  perform estimator_test.ok(v_s2 > v_s1, 'two saves in one transaction get different stamps');
  perform estimator_test.as_owner();
end $$;

-- ── 4.4 settings constraints ────────────────────────────────────────────────
do $$
declare c1 bigint := estimator_test.g('c1'); s text;
begin
  perform estimator_test.as_user(estimator_test.u('admin'));
  perform estimator_test.eq(estimator_test.affected(format('update estimator.company_settings set gst_rate = 0 where company_id = %s', c1)), 1::bigint, 'GST rate 0 is allowed');
  perform estimator_test.eq(estimator_test.affected(format('update estimator.company_settings set gst_rate = 5.5, quote_prefix = ''MS-1'', invoice_prefix = ''inv'', po_prefix = ''P1'', validity_days = 45, default_discount_pct = 2 where company_id = %s', c1)), 1::bigint, 'valid values accepted');
  perform estimator_test.eq(estimator_test.affected(format('update estimator.company_settings set gst_rate = 18, quote_prefix = ''Q'', invoice_prefix = ''INV'', po_prefix = ''PO'', validity_days = 30, default_discount_pct = 0 where company_id = %s', c1)), 1::bigint, 'reset');
  foreach s in array array['gst_rate = 100.01', 'gst_rate = -1', 'quote_prefix = ''''', 'quote_prefix = ''-Q''', 'quote_prefix = ''Q_1''', 'invoice_prefix = ''ABCDEFGHI''', 'po_prefix = ''P/O''',
                           'gstin = ''123''', 'pan = ''abc''', 'validity_days = 0', 'invoice_due_days = 366', 'default_discount_pct = 101', 'max_discount_pct_user = -1',
                           'logo_pos = ''middle''', 'legal_name = ''a<b'''] loop
    perform estimator_test.fails(format('update estimator.company_settings set %s where company_id = %s', s, c1), '23514', null);
  end loop;
  -- a logo path must live in the company's own folder
  perform estimator_test.fails(format('update estimator.company_settings set logo_path = %L where company_id = %s', estimator_test.g('c2') || '/logo/' || gen_random_uuid() || '.png', c1), '23514', null);
  perform estimator_test.fails(format('update estimator.company_settings set logo_path = %L where company_id = %s', c1 || '/logo/' || gen_random_uuid() || '.svg', c1), '23514', null);
  perform estimator_test.eq(estimator_test.affected(format('update estimator.company_settings set logo_path = %L where company_id = %s', c1 || '/logo/' || gen_random_uuid() || '.png', c1)), 1::bigint, 'a logo in the own folder is accepted');
  -- who writes settings: admin only; markup default is cost-side
  perform estimator_test.as_user(estimator_test.u('m1'));
  perform estimator_test.eq(estimator_test.affected(format('update estimator.company_settings set tagline = ''x'' where company_id = %s', c1)), 0::bigint, 'a manager cannot change settings');
  perform estimator_test.eq(estimator_test.affected(format('update estimator.company_cost_settings set default_markup_pct = 99 where company_id = %s', c1)), 0::bigint, 'nor the default markup');
  perform estimator_test.ok(estimator_test.n(format('select 1 from estimator.company_cost_settings where company_id = %s', c1)) = 1, 'but reads it');
  perform estimator_test.as_user(estimator_test.u('u1'));
  perform estimator_test.ok(estimator_test.n(format('select 1 from estimator.company_settings where company_id = %s', c1)) = 1, 'a user reads the settings');
  perform estimator_test.fails(format('insert into estimator.company_settings (company_id) values (%s)', c1), null, null);
  perform estimator_test.as_user(estimator_test.u('admin'));
  perform estimator_test.fails(format('update estimator.company_cost_settings set default_markup_pct = 1001 where company_id = %s', c1), '23514', null);
  perform estimator_test.as_owner();
  -- number counters: the table refuses nonsense even to the owner
  perform estimator_test.fails(format('insert into estimator.number_counters (company_id, series, period, last_value) values (%s, ''invoice'', ''Q'', 1)', c1), '23514', null);
  perform estimator_test.fails(format('insert into estimator.number_counters (company_id, series, period, last_value) values (%s, ''quote'', ''lower'', 1)', c1), '23514', null);
  perform estimator_test.fails(format('insert into estimator.number_counters (company_id, series, period, last_value) values (%s, ''credit'', ''x'', 1)', c1), '23514', null);
end $$;

-- ── 4.5 memberships, people(), create_company ───────────────────────────────
do $$
declare c1 bigint := estimator_test.g('c1'); c2 bigint := estimator_test.g('c2'); r record; v_new bigint;
begin
  perform estimator_test.as_user(estimator_test.u('admin'));
  perform estimator.set_user_companies(estimator_test.u('u1'), array[c1, c2]);
  perform estimator_test.eq((select count(*) from estimator.user_companies where user_id = estimator_test.u('u1')), 2::bigint, 'admin gives U1 both companies');
  perform estimator_test.fails(format('select estimator.set_user_companies(%L, array[%s, 999999999]::bigint[])', estimator_test.u('u1'), c1), 'PT400', null);
  perform estimator_test.fails(format('select estimator.set_user_companies(%L, array[%s]::bigint[])', estimator_test.u('x'), c1), 'PT404', '%no Box Estimator access%');
  perform estimator.set_user_companies(estimator_test.u('u1'), array[c1]);
  perform estimator_test.eq((select count(*) from estimator.user_companies where user_id = estimator_test.u('u1')), 1::bigint, 'and takes C2 away again');
  -- people(): a user sees colleagues of the own companies
  perform estimator_test.as_user(estimator_test.u('u1'));
  perform estimator_test.ok(exists (select 1 from estimator.people() where user_id = estimator_test.u('m1')), 'U1 sees its colleague M1 by name');
  perform estimator_test.ok(not exists (select 1 from estimator.people() where user_id = estimator_test.u('m2')), 'but not M2 of the other company');
  perform estimator_test.as_user(estimator_test.u('x'));
  perform estimator_test.eq(estimator_test.n('select * from estimator.people()'), 0::bigint, 'X sees nobody');
  -- X gets access: admin inserts a profile; X is still in no company until given one
  perform estimator_test.as_user(estimator_test.u('m1'));
  perform estimator_test.fails(format('insert into estimator.profiles (user_id, email, role) values (%L, ''x'', ''admin'')', estimator_test.u('x')), '42501', null);
  perform estimator_test.as_user(estimator_test.u('admin'));
  insert into estimator.profiles (user_id, email, full_name, role, created_by) values (estimator_test.u('x'), 'est-test-x@example.test', 'Test X', 'user', estimator_test.u('admin'));
  perform estimator_test.as_user(estimator_test.u('x'));
  perform estimator_test.eq(estimator_test.n('select 1 from estimator.companies'), 0::bigint, 'a user with a profile but no company sees no company');
  perform estimator_test.as_user(estimator_test.u('admin'));
  perform estimator_test.fails(format('update estimator.profiles set user_id = gen_random_uuid() where user_id = %L', estimator_test.u('x')), '42501', null);
  perform estimator_test.fails(format('update estimator.profiles set role = ''boss'' where user_id = %L', estimator_test.u('x')), '23514', null);
  update estimator.profiles set is_active = false where user_id = estimator_test.u('x');
  perform estimator_test.fails(format('delete from estimator.profiles where user_id = %L', estimator_test.u('x')), '42501', null);
  -- create_company
  select id into v_new from estimator.create_company('ZZ TEST made by admin');
  perform estimator_test.ok(v_new is not null, 'admin creates a company');
  perform estimator_test.ok(exists (select 1 from estimator.company_settings where company_id = v_new and legal_name = 'ZZ TEST made by admin'), 'with its settings row');
  perform estimator_test.ok(exists (select 1 from estimator.company_cost_settings where company_id = v_new and default_markup_pct = 20), 'and cost settings');
  perform estimator_test.eq((select count(*) from estimator.brands where company_id = v_new), 0::bigint, 'a new company starts EMPTY');
  perform estimator_test.fails('select estimator.create_company(''zz test MADE BY admin'')', '23505', null);
  perform estimator_test.fails('select estimator.create_company(''  '')', '23514', null);
  perform estimator_test.fails('select estimator.create_company(''a<b'')', '23514', null);
  perform estimator_test.as_owner();
  update estimator.companies set is_test = true where id = v_new;
end $$;

-- ── 4.6 the last active admin / the last active company (only when no real ones exist, i.e. on an empty database) ──
do $$
declare v_real_admins int; v_real_companies int; v_c bigint;
begin
  perform estimator_test.as_owner();
  select count(*) into v_real_admins from estimator.profiles where role = 'admin' and is_active and email not like '%@example.test';
  select count(*) into v_real_companies from estimator.companies where not is_test;
  if v_real_admins = 0 then
    -- the test admin is the only admin: nobody can demote or deactivate it, not even itself; a second admin releases it
    perform estimator_test.fails(format('update estimator.profiles set role = ''manager'' where user_id = %L', estimator_test.u('admin')), 'P0001', '%last_admin%');
    perform estimator_test.fails(format('update estimator.profiles set is_active = false where user_id = %L', estimator_test.u('admin')), 'P0001', '%last_admin%');
    perform estimator_test.fails(format('delete from estimator.profiles where user_id = %L', estimator_test.u('admin')), 'P0001', '%last_admin%');
    perform estimator_test.fails(format('delete from auth.users where id = %L', estimator_test.u('admin')), 'P0001', '%last_admin%');
    perform estimator_test.mk_user('admin2', 'admin');
    update estimator.profiles set role = 'manager' where user_id = estimator_test.u('admin');
    perform estimator_test.fails(format('update estimator.profiles set role = ''user'' where user_id = %L', estimator_test.u('admin2')), 'P0001', '%last_admin%');
    update estimator.profiles set role = 'admin' where user_id = estimator_test.u('admin');
  else
    raise notice 'real administrators exist here: the last-admin refusal is not exercised on this database (it runs on an empty one)';
  end if;
  if v_real_companies = 0 then
    insert into estimator.companies (name, is_test) values ('ZZ TEST the only real one', false) returning id into v_c;
    perform estimator_test.fails(format('update estimator.companies set is_active = false where id = %s', v_c), 'P0001', '%last active company%');
    delete from estimator.companies where id = v_c;
  else
    raise notice 'real companies exist here: the last-company refusal is not exercised on this database';
  end if;
end $$;

-- ── 4.7 sign-in throttle (service role only) ────────────────────────────────
do $$
declare i int; v int;
begin
  perform estimator_test.as_user(estimator_test.u('admin'));
  perform estimator_test.fails('select estimator.login_throttle_begin(''a@b.test'', ''1.1.1.1'')', '42501', null);
  perform estimator_test.as_anon();
  perform estimator_test.fails('select estimator.login_throttle_begin(''a@b.test'', ''1.1.1.1'')', '42501', null);
  perform estimator_test.as_service();
  for i in 1..5 loop
    perform estimator_test.eq(estimator.login_throttle_begin('Throttle@Test.example', '9.9.9.9' || i), 0, 'attempt ' || i || ' is allowed');
  end loop;
  v := estimator.login_throttle_begin('throttle@test.example', '9.9.9.1');
  perform estimator_test.ok(v > 0 and v <= 900, '6th attempt for one email in 15 minutes is throttled with a wait time');
  perform estimator.login_throttle_clear('THROTTLE@test.example');
  perform estimator_test.eq(estimator.login_throttle_begin('throttle@test.example', '9.9.9.1'), 0, 'a good sign-in clears the counter');
  for i in 1..20 loop
    perform estimator_test.eq(estimator.login_throttle_begin('ip' || i || '@test.example', '7.7.7.7'), 0, 'IP attempt ' || i);
  end loop;
  perform estimator_test.ok(estimator.login_throttle_begin('ip99@test.example', '7.7.7.7') > 0, 'the 21st attempt from one IP is throttled');
  perform estimator_test.fails('select * from estimator.login_attempts', '42501', null);
  perform estimator_test.as_owner();
end $$;

-- ── 4.8 deleting a login in Supabase Auth must stay possible ────────────────
do $$
declare c2 bigint := estimator_test.g('c2'); v_cust bigint; n bigint;
begin
  perform estimator_test.as_user(estimator_test.u('m2'));
  insert into estimator.customers (company_id, name) values (c2, 'made by M2') returning id into v_cust;
  perform estimator.save_quote(c2, null, null, estimator_test.qin(estimator_test.g('c2_p1'), estimator_test.g('c2_b1')));
  perform estimator_test.as_owner();
  select count(*) into n from estimator.audit_log where actor = estimator_test.u('m2');
  perform estimator_test.ok(n > 0, 'M2 has audit rows and stamped records');
  delete from auth.users where id = estimator_test.u('m2');
  perform estimator_test.eq((select count(*) from estimator.audit_log where actor = estimator_test.u('m2')), 0::bigint, 'the audit rows lost the actor id (set null) ...');
  perform estimator_test.ok((select count(*) from estimator.audit_log where actor is null and company_id = c2) >= n, '... but they are still there');
  perform estimator_test.ok((select created_by is null from estimator.customers where id = v_cust), 'created_by became null');
  perform estimator_test.eq((select count(*) from estimator.profiles where user_id = estimator_test.u('m2')), 0::bigint, 'the profile went with the login');
end $$;

-- ── 4.9 forced password change flag, v_pricelists ───────────────────────────
do $$
declare c1 bigint := estimator_test.g('c1');
begin
  perform estimator_test.as_owner();
  perform estimator_test.eq((select must_change_password from estimator.profiles where user_id = estimator_test.u('u1')), false, 'the flag starts false');
  -- only an admin sets it; not a manager, not a user, not on oneself unless admin
  perform estimator_test.as_user(estimator_test.u('m1'));
  perform estimator_test.fails(format('select estimator.set_must_change_password(%L, true)', estimator_test.u('u1')), 'PT403', null);
  perform estimator_test.as_user(estimator_test.u('u1'));
  perform estimator_test.fails(format('select estimator.set_must_change_password(%L, true)', estimator_test.u('u1')), 'PT403', null);
  perform estimator_test.fails(format('update estimator.profiles set must_change_password = false where user_id = %L', estimator_test.u('u1')), '42501', null);   -- no column grant
  perform estimator_test.as_user(estimator_test.u('admin'));
  perform estimator_test.fails(format('update estimator.profiles set must_change_password = true where user_id = %L', estimator_test.u('u1')), '42501', null);       -- not even an admin through the table
end $$;
do $$
declare c1 bigint := estimator_test.g('c1'); c2 bigint := estimator_test.g('c2'); pl bigint;
begin
  perform estimator_test.as_user(estimator_test.u('admin'));
  perform estimator_test.fails('select estimator.set_must_change_password(null, true)', 'PT400', null);
  perform estimator_test.fails(format('select estimator.set_must_change_password(%L, null)', estimator_test.u('u1')), 'PT400', null);
  perform estimator.set_must_change_password(estimator_test.u('u1'), true);
  perform estimator.set_must_change_password(estimator_test.u('m1'), true);
  -- a person who is in no company the admin opens: refused (an admin opens all companies, so: a profile with no membership)
  perform estimator_test.as_owner();
  perform estimator_test.mk_user('nocomp', 'user');
  perform estimator_test.as_user(estimator_test.u('admin'));
  perform estimator_test.fails(format('select estimator.set_must_change_password(%L, true)', estimator_test.u('nocomp')), 'PT403', '%not in any company%');
  perform estimator.set_must_change_password(estimator_test.u('admin'), false);     -- an admin target needs no membership
  -- who reads the flag: the owner of the row and admins
  perform estimator_test.as_user(estimator_test.u('u1'));
  perform estimator_test.eq(estimator_test.val(format('select must_change_password::text from estimator.profiles where user_id = %L', estimator_test.u('u1'))), 'true', 'U1 reads its own flag');
  perform estimator_test.eq(estimator_test.n(format('select 1 from estimator.profiles where user_id = %L', estimator_test.u('m1'))), 0::bigint, 'U1 cannot read the flag of M1');
  perform estimator_test.as_user(estimator_test.u('admin'));
  perform estimator_test.eq(estimator_test.val(format('select must_change_password::text from estimator.profiles where user_id = %L', estimator_test.u('m1'))), 'true', 'the admin reads the flag of M1');
  -- clearing: only the own flag (the function has no argument)
  perform estimator_test.as_user(estimator_test.u('u1'));
  perform estimator.clear_must_change_password();
  perform estimator_test.as_owner();
  perform estimator_test.eq((select must_change_password from estimator.profiles where user_id = estimator_test.u('u1')), false, 'U1 cleared its own flag');
  perform estimator_test.eq((select must_change_password from estimator.profiles where user_id = estimator_test.u('m1')), true, 'and nobody else''s flag changed');
  perform estimator_test.as_user(estimator_test.u('nocomp'));
  perform estimator.clear_must_change_password();      -- this person has no flag: nothing happens, no error
  perform estimator_test.as_owner();
  perform estimator_test.eq((select must_change_password from estimator.profiles where user_id = estimator_test.u('m1')), true, 'another person clearing its own flag leaves M1''s');
  perform estimator_test.as_user(estimator_test.u('x'));
  perform estimator_test.fails('select estimator.clear_must_change_password()', 'PT403', null);          -- a login without Box Estimator access
  perform estimator_test.as_anon();
  perform estimator_test.fails('select estimator.clear_must_change_password()', '42501', null);
  perform estimator_test.fails(format('select estimator.set_must_change_password(%L, true)', estimator_test.u('u1')), '42501', null);
  -- audited
  perform estimator_test.as_owner();
  perform estimator_test.ok(exists (select 1 from estimator.audit_log where action = 'set_must_change_password' and entity_id = estimator_test.u('u1')::text
      and detail->>'value' = 'true' and actor = estimator_test.u('admin')), 'set_must_change_password is audited with the admin as actor');
  perform estimator_test.ok(exists (select 1 from estimator.audit_log where action = 'clear_must_change_password' and entity_id = estimator_test.u('u1')::text and actor = estimator_test.u('u1')), 'clear_must_change_password is audited');
  -- a request cannot forge those events
  perform estimator_test.as_user(estimator_test.u('u1'));
  perform estimator_test.fails(format('insert into estimator.audit_log (company_id, action, entity) values (%s, ''set_must_change_password'', ''profiles'')', c1), '42501', null);

  -- v_pricelists: count for managers, NULL for users, same rows as the table, select only
  perform estimator_test.as_user(estimator_test.u('m1'));
  insert into estimator.pricelists (company_id, name) values (c1, 'Vpl test') returning id into pl;
  insert into estimator.pricelist_prices (company_id, pricelist_id, brand_id, product_id, unit_cost) values (c1, pl, estimator_test.g('c1_b1'), estimator_test.g('c1_p1'), 10), (c1, pl, estimator_test.g('c1_b1'), estimator_test.g('c1_p10'), 11);
  perform estimator_test.eq(estimator_test.val(format('select price_count::text from estimator.v_pricelists where id = %s', pl)), '2', 'manager: price_count 2');
  perform estimator_test.ok(estimator_test.val(format('select created_at is not null from estimator.v_pricelists where id = %s', pl)) = 'true', 'created_at is there');
  perform estimator_test.as_user(estimator_test.u('u1'));
  perform estimator_test.eq(estimator_test.n(format('select 1 from estimator.v_pricelists where id = %s', pl)), 1::bigint, 'the user sees the pricelist');
  perform estimator_test.eq(estimator_test.val(format('select coalesce(price_count::text, ''NULL'') from estimator.v_pricelists where id = %s', pl)), 'NULL', 'but price_count is NULL for a user');
  perform estimator_test.eq(estimator_test.n(format('select 1 from estimator.v_pricelists where company_id = %s', c2)), 0::bigint, 'and no pricelist of another company');
  perform estimator_test.fails(format('insert into estimator.v_pricelists (company_id, name) values (%s, ''x'')', c1), '42501', null);
  perform estimator_test.fails(format('update estimator.v_pricelists set name = ''x'' where id = %s', pl), '42501', null);
  perform estimator_test.as_anon();
  perform estimator_test.fails('select 1 from estimator.v_pricelists', '42501', null);
  perform estimator_test.as_owner();
end $$;
