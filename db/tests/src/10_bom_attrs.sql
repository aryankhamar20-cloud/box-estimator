-- 10  BOM technical fields: bom_templates.attrs, its shape rule, and save_bom_template() (with and without the key).

do $$
declare c1 bigint := estimator_test.g('c1'); t bigint; r jsonb; q text;
begin
  perform estimator_test.as_user(estimator_test.u('m1'));
  -- the release before this one sends no attrs
  t := ((estimator.save_bom_template(c1, null, null, '{"name":"Attr tpl"}'::jsonb, '[]'::jsonb))->>'id')::bigint;
  q := format('select attrs::text from estimator.bom_templates where id = %s', t);
  perform estimator_test.eq(estimator_test.val(q), '{}', 'a new template without attrs is empty');
  r := estimator.save_bom_template(c1, t, (select updated_at from estimator.bom_templates where id = t),
         '{"name":"Attr tpl","attrs":{"kw":"5.5","ip":"IP65"}}'::jsonb, '[]'::jsonb);
  perform estimator_test.eq((r->>'updated_at')::timestamptz, (select updated_at from estimator.bom_templates where id = t), 'the answer carries the latest updated_at');
  perform estimator_test.eq((select attrs from estimator.bom_templates where id = t), '{"kw":"5.5","ip":"IP65"}'::jsonb, 'attrs are stored');
  perform estimator.save_bom_template(c1, t, (select updated_at from estimator.bom_templates where id = t), '{"name":"Attr tpl v2"}'::jsonb, '[]'::jsonb);
  perform estimator_test.eq((select attrs from estimator.bom_templates where id = t), '{"kw":"5.5","ip":"IP65"}'::jsonb, 'a save without the key keeps them');
  perform estimator.save_bom_template(c1, t, (select updated_at from estimator.bom_templates where id = t), '{"name":"Attr tpl v2","attrs":{"mat":"ABS"}}'::jsonb, '[]'::jsonb);
  perform estimator_test.eq((select attrs from estimator.bom_templates where id = t), '{"mat":"ABS"}'::jsonb, 'a save with the key replaces the whole object');
  perform estimator.save_bom_template(c1, t, (select updated_at from estimator.bom_templates where id = t), '{"name":"Attr tpl v2","attrs":{}}'::jsonb, '[]'::jsonb);
  perform estimator_test.eq(estimator_test.val(q), '{}', 'an empty object clears them');
  -- a stale save changes nothing
  perform estimator_test.fails(format('select estimator.save_bom_template(%s, %s, %L, %L::jsonb, %L::jsonb)', c1, t, '2000-01-01T00:00:00Z',
    '{"name":"Attr tpl v2","attrs":{"ip":"IP54"}}', '[]'), 'PT409', null);
  perform estimator_test.eq(estimator_test.val(q), '{}', 'the stale save wrote nothing');
  -- shape: the function and, for a direct write, the CHECK
  perform estimator_test.fails(format('select estimator.save_bom_template(%s, null, null, %L::jsonb, %L::jsonb)', c1, '{"name":"Attr bad","attrs":[]}', '[]'), 'PT400', null);
  perform estimator_test.fails(format('select estimator.save_bom_template(%s, null, null, %L::jsonb, %L::jsonb)', c1, '{"name":"Attr bad","attrs":{"kw":5}}', '[]'), '23514', null);
  perform estimator_test.fails(format('update estimator.bom_templates set attrs = %L::jsonb where id = %s', '"x"', t), '23514', null);
  perform estimator_test.fails(format('update estimator.bom_templates set attrs = %L::jsonb where id = %s', '["x"]', t), '23514', null);
  perform estimator_test.fails(format('update estimator.bom_templates set attrs = %L::jsonb where id = %s', '{"ip":["IP65"]}', t), '23514', null);
  perform estimator_test.fails(format('update estimator.bom_templates set attrs = %L::jsonb where id = %s', '{"ip":{"a":"b"}}', t), '23514', null);
  perform estimator_test.fails(format('update estimator.bom_templates set attrs = %L::jsonb where id = %s', '{"ip":null}', t), '23514', null);
  perform estimator_test.fails(format('update estimator.bom_templates set attrs = jsonb_build_object(%L, repeat(%L, 4000)) where id = %s', 'ip', 'x', t), '23514', null);
  -- up to 4000 bytes is taken (the limit of the specification fields, docs/SPEC_MASTER_CONTRACT.md)
  perform estimator_test.eq(estimator_test.affected(format('update estimator.bom_templates set attrs = jsonb_build_object(%L, repeat(%L, 3900)) where id = %s', 'ip', 'x', t)), 1::bigint, '3900 characters fit');
  -- role user reads and changes nothing; the other company sees nothing
  perform estimator.save_bom_template(c1, t, (select updated_at from estimator.bom_templates where id = t), '{"name":"Attr tpl v2","attrs":{"ip":"IP66"}}'::jsonb, '[]'::jsonb);
  perform estimator_test.as_user(estimator_test.u('u1'));
  perform estimator_test.eq(estimator_test.val(q), '{"ip": "IP66"}', 'a user reads the fields of its company');
  perform estimator_test.eq(estimator_test.affected(format('update estimator.bom_templates set attrs = %L::jsonb where id = %s', '{}', t)), 0::bigint, 'a user cannot change them');
  perform estimator_test.fails(format('select estimator.save_bom_template(%s, null, null, %L::jsonb, %L::jsonb)', c1, '{"name":"Attr u","attrs":{}}', '[]'), 'PT403', null);
  perform estimator_test.as_user(estimator_test.u('m2'));
  perform estimator_test.eq(estimator_test.n(format('select 1 from estimator.bom_templates where id = %s', t)), 0::bigint, 'M2 does not see the template of C1');
  perform estimator_test.eq(estimator_test.affected(format('update estimator.bom_templates set attrs = %L::jsonb where id = %s', '{}', t)), 0::bigint, 'M2 cannot change it');
  perform estimator_test.as_owner();
end $$;
