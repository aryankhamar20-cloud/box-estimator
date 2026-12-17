-- 11  BOM specification fields: estimator.spec_config, who reads and writes it, and its shape rule.

do $$
declare c1 bigint := estimator_test.g('c1'); c2 bigint := estimator_test.g('c2'); q text; a0 timestamptz;
begin
  q := format('select fields::text from estimator.spec_config where company_id = %s', c1);
  perform estimator_test.as_user(estimator_test.u('m1'));
  perform estimator_test.eq(estimator_test.affected(format('insert into estimator.spec_config (company_id, fields) values (%s, %L::jsonb)', c1, '[{"key":"kw"}]')), 1::bigint, 'M1 saves the list of C1');
  select updated_at into a0 from estimator.spec_config where company_id = c1;
  perform estimator_test.eq(estimator_test.affected(format('update estimator.spec_config set fields = %L::jsonb where company_id = %s', '[{"key":"ip"}]', c1)), 1::bigint, 'M1 changes it');
  perform estimator_test.ok((select updated_at from estimator.spec_config where company_id = c1) > a0, 'the change moves updated_at');
  perform estimator_test.fails(format('insert into estimator.spec_config (company_id, fields) values (%s, %L::jsonb)', c1, '[{"key":"kw"}]'), '23505', null);
  -- shape
  perform estimator_test.fails(format('update estimator.spec_config set fields = %L::jsonb where company_id = %s', '{"a":"b"}', c1), '23514', null);
  perform estimator_test.fails(format('update estimator.spec_config set fields = %L::jsonb where company_id = %s', '[]', c1), '23514', null);
  perform estimator_test.fails(format('update estimator.spec_config set fields = jsonb_build_array(repeat(%L, 70000)) where company_id = %s', 'x', c1), '23514', null);
  -- nothing is deleted, nothing of the other company
  perform estimator_test.fails(format('delete from estimator.spec_config where company_id = %s', c1), '42501', null);
  perform estimator_test.fails(format('insert into estimator.spec_config (company_id, fields) values (%s, %L::jsonb)', c2, '[{"key":"kw"}]'), '42501', null);
  -- role user reads and changes nothing
  perform estimator_test.as_user(estimator_test.u('u1'));
  perform estimator_test.eq(estimator_test.val(q), '[{"key": "ip"}]', 'a user reads the list of its company');
  perform estimator_test.eq(estimator_test.affected(format('update estimator.spec_config set fields = %L::jsonb where company_id = %s', '[{"key":"kw"}]', c1)), 0::bigint, 'a user cannot change it');
  perform estimator_test.as_user(estimator_test.u('m2'));
  perform estimator_test.eq(estimator_test.n(format('select 1 from estimator.spec_config where company_id = %s', c1)), 0::bigint, 'M2 does not see the list of C1');
  perform estimator_test.eq(estimator_test.affected(format('update estimator.spec_config set fields = %L::jsonb where company_id = %s', '[{"key":"kw"}]', c1)), 0::bigint, 'M2 cannot change it');
  perform estimator_test.as_user(estimator_test.u('x'));
  perform estimator_test.eq(estimator_test.n('select 1 from estimator.spec_config'), 0::bigint, 'a login without access sees nothing');
  perform estimator_test.as_owner();
  perform estimator_test.ok(not has_table_privilege('anon', 'estimator.spec_config', 'select'), 'anon has no right on it');
end $$;
