-- 08  Kits: save_kit() (named list of BOM templates with a quantity), who reads and who writes, the lock,
--     the name rule, templates of another company refused, nothing deleted, a template of an active kit cannot be deleted.

-- ── 8.1 create, read back, change, switch off and on ─────────────────────────
do $$
declare c1 bigint := estimator_test.g('c1'); t1 bigint; t2 bigint; v jsonb; v2 jsonb; k bigint;
begin
  perform estimator_test.as_user(estimator_test.u('m2'));
  perform estimator_test.put('kit_c2t', (estimator.save_bom_template(estimator_test.g('c2'), null, null, '{"name":"Kit C2 tpl"}'::jsonb, '[]'::jsonb))->>'id');
  perform estimator_test.as_user(estimator_test.u('m1'));
  t1 := ((estimator.save_bom_template(c1, null, null, '{"name":"Kit tpl A"}'::jsonb, '[]'::jsonb))->>'id')::bigint;
  t2 := ((estimator.save_bom_template(c1, null, null, '{"name":"Kit tpl B"}'::jsonb, '[]'::jsonb))->>'id')::bigint;
  perform estimator_test.put('kit_t1', t1::text); perform estimator_test.put('kit_t2', t2::text);

  v := estimator.save_kit(c1, null, null, ' 5kW kit ', format('[{"template_id":%s,"qty":1},{"template_id":"%s","qty":"2"}]', t1, t2)::jsonb);
  k := (v->>'id')::bigint;
  perform estimator_test.put('kit_k', k::text); perform estimator_test.put('kit_k_v', v->>'updated_at');
  perform estimator_test.eq(v->>'name', '5kW kit', 'the name is trimmed');
  perform estimator_test.eq(v->'items', format('[{"qty": 1, "template_id": %s}, {"qty": 2, "template_id": %s}]', t1, t2)::jsonb, 'items typed as numbers, in order');
  perform estimator_test.eq(v->>'is_active', 'true', 'active by default');
  perform estimator_test.eq(array(select jsonb_object_keys(v) order by 1)::text, '{id,is_active,items,name,updated_at}', 'the answer is the whole kit');
  perform estimator_test.eq(estimator_test.n(format('select 1 from estimator.kits where id = %s and created_by is not null and company_id = %s', k, c1)), 1::bigint, 'stamped, in the session company');

  -- a template may repeat; the same name in another letter case is refused while the first is active
  perform estimator.save_kit(c1, null, null, 'Twice', format('[{"template_id":%1$s,"qty":1},{"template_id":%1$s,"qty":1}]', t1)::jsonb);
  perform estimator_test.fails(format('select estimator.save_kit(%s, null, null, %L, %L::jsonb)', c1, '5KW KIT', format('[{"template_id":%s,"qty":1}]', t1)), 'PT409', '%already exists%');

  -- change: lock, rename, new lines
  perform estimator_test.fails(format('select estimator.save_kit(%s, %s, %L, ''Late'', %L::jsonb, true)', c1, k, '2020-01-01T00:00:00+00', format('[{"template_id":%s,"qty":1}]', t1)), 'PT409', 'Someone else changed%');
  perform estimator_test.fails(format('select estimator.save_kit(%s, %s, null, ''No stamp'', %L::jsonb, true)', c1, k, format('[{"template_id":%s,"qty":1}]', t1)), 'PT409', null);
  v2 := estimator.save_kit(c1, k, (v->>'updated_at')::timestamptz, '5kW kit v2', format('[{"template_id":%s,"qty":3}]', t2)::jsonb, true);
  perform estimator_test.eq(v2->>'name', '5kW kit v2', 'renamed');
  perform estimator_test.eq(jsonb_array_length(v2->'items'), 1, 'lines replaced');
  perform estimator_test.ok((v2->>'updated_at')::timestamptz > (v->>'updated_at')::timestamptz, 'a new stamp');
  perform estimator_test.fails(format('select estimator.save_kit(%s, %s, %L, ''Again'', %L::jsonb, true)', c1, k, v->>'updated_at', format('[{"template_id":%s,"qty":1}]', t1)), 'PT409', 'Someone else changed%');
  perform estimator_test.fails(format('select estimator.save_kit(%s, 999999999, %L, ''Ghost'', %L::jsonb, true)', c1, v2->>'updated_at', format('[{"template_id":%s,"qty":1}]', t1)), 'PT404', null);

  -- switch off (nothing is deleted), the name is free again, switch on is refused while the name is taken
  v2 := estimator.save_kit(c1, k, (v2->>'updated_at')::timestamptz, '5kW kit v2', v2->'items', false);
  perform estimator_test.eq(v2->>'is_active', 'false', 'switched off');
  perform estimator.save_kit(c1, null, null, '5kw KIT V2', format('[{"template_id":%s,"qty":1}]', t1)::jsonb);
  perform estimator_test.fails(format('select estimator.save_kit(%s, %s, %L, ''5kW kit v2'', %L::jsonb, true)', c1, k, v2->>'updated_at', v2->'items'::text), 'PT409', '%already exists%');
  perform estimator_test.eq(estimator_test.n(format('select 1 from estimator.kits where company_id = %s', c1)), 3::bigint, 'three kits, none deleted (one is off)');

  -- audit rows written by the database
  perform estimator_test.as_owner();
  perform estimator_test.ok(exists (select 1 from estimator.audit_log where entity = 'kits' and entity_id = k::text and action = 'insert' and company_id = c1), 'audit: insert');
  perform estimator_test.ok(exists (select 1 from estimator.audit_log where entity = 'kits' and entity_id = k::text and action = 'update' and detail ? 'is_active'), 'audit: the switch off');
end $$;

-- ── 8.2 refused input, and nothing is kept ───────────────────────────────────
do $$
declare c1 bigint := estimator_test.g('c1'); t1 bigint := estimator_test.g('kit_t1'); n0 bigint; ok1 text;
begin
  perform estimator_test.as_user(estimator_test.u('m1'));
  n0 := estimator_test.n('select 1 from estimator.kits');
  ok1 := format('[{"template_id":%s,"qty":1}]', t1);
  -- name
  perform estimator_test.fails(format('select estimator.save_kit(%s, null, null, '''', %L::jsonb)', c1, ok1), 'PT400', null);
  perform estimator_test.fails(format('select estimator.save_kit(%s, null, null, ''   '', %L::jsonb)', c1, ok1), 'PT400', null);
  perform estimator_test.fails(format('select estimator.save_kit(%s, null, null, null, %L::jsonb)', c1, ok1), 'PT400', null);
  perform estimator_test.fails(format('select estimator.save_kit(%s, null, null, %L, %L::jsonb)', c1, 'a<b', ok1), 'PT400', null);
  perform estimator_test.fails(format('select estimator.save_kit(%s, null, null, %L, %L::jsonb)', c1, 'a"b', ok1), 'PT400', null);
  perform estimator_test.fails(format('select estimator.save_kit(%s, null, null, %L, %L::jsonb)', c1, 'a' || chr(9) || 'b', ok1), 'PT400', null);
  perform estimator_test.fails(format('select estimator.save_kit(%s, null, null, %L, %L::jsonb)', c1, 'a' || chr(10) || 'b', ok1), 'PT400', null);
  perform estimator_test.fails(format('select estimator.save_kit(%s, null, null, %L, %L::jsonb)', c1, repeat('x', 81), ok1), 'PT400', null);
  perform estimator.save_kit(c1, null, null, repeat('x', 80), ok1::jsonb);       -- 80 is fine
  -- items
  perform estimator_test.fails(format('select estimator.save_kit(%s, null, null, ''K'', ''[]''::jsonb)', c1), 'PT400', null);
  perform estimator_test.fails(format('select estimator.save_kit(%s, null, null, ''K'', ''{}''::jsonb)', c1), 'PT400', null);
  perform estimator_test.fails(format('select estimator.save_kit(%s, null, null, ''K'', null)', c1), 'PT400', null);
  perform estimator_test.fails(format('select estimator.save_kit(%s, null, null, ''K'', %L::jsonb)', c1, (select jsonb_agg(jsonb_build_object('template_id', t1, 'qty', 1)) from generate_series(1, 31))), 'PT400', null);
  perform estimator.save_kit(c1, null, null, 'Thirty', (select jsonb_agg(jsonb_build_object('template_id', t1, 'qty', 1)) from generate_series(1, 30)));
  perform estimator_test.fails(format('select estimator.save_kit(%s, null, null, ''K'', ''[1]''::jsonb)', c1), 'PT400', null);
  perform estimator_test.fails(format('select estimator.save_kit(%s, null, null, ''K'', %L::jsonb)', c1, format('[{"template_id":%s}]', t1)), 'PT400', '%Quantity%');
  perform estimator_test.fails(format('select estimator.save_kit(%s, null, null, ''K'', ''[{"qty":1}]''::jsonb)', c1), 'PT400', '%Template%');
  perform estimator_test.fails(format('select estimator.save_kit(%s, null, null, ''K'', %L::jsonb)', c1, format('[{"template_id":%s,"qty":0}]', t1)), 'PT400', null);
  perform estimator_test.fails(format('select estimator.save_kit(%s, null, null, ''K'', %L::jsonb)', c1, format('[{"template_id":%s,"qty":1001}]', t1)), 'PT400', null);
  perform estimator_test.fails(format('select estimator.save_kit(%s, null, null, ''K'', %L::jsonb)', c1, format('[{"template_id":%s,"qty":1.5}]', t1)), 'PT400', null);
  perform estimator_test.fails(format('select estimator.save_kit(%s, null, null, ''K'', %L::jsonb)', c1, format('[{"template_id":%s,"qty":"x"}]', t1)), 'PT400', null);
  perform estimator_test.fails(format('select estimator.save_kit(%s, null, null, ''K'', %L::jsonb)', c1, format('[{"template_id":%s,"qty":true}]', t1)), 'PT400', null);
  perform estimator_test.fails(format('select estimator.save_kit(%s, null, null, ''K'', %L::jsonb)', c1, format('[{"template_id":%s,"qty":1}]', 0)), 'PT400', null);
  perform estimator_test.fails(format('select estimator.save_kit(%s, null, null, ''K'', %L::jsonb)', c1, format('[{"template_id":%s,"qty":1,"company_id":2}]', t1)), 'PT400', '%Not allowed%');
  -- a template that does not exist, or one of another company
  perform estimator_test.fails(format('select estimator.save_kit(%s, null, null, ''K'', ''[{"template_id":999999999,"qty":1}]''::jsonb)', c1), 'PT409', '%does not exist%');
  perform estimator_test.fails(format('select estimator.save_kit(%s, null, null, ''K'', %L::jsonb)', c1, format('[{"template_id":%s,"qty":1}]', estimator_test.g('kit_c2t'))), 'PT409', '%does not exist%');
  perform estimator_test.fails(format('select estimator.save_kit(%s, null, null, ''K'', %L::jsonb)', c1, format('[{"template_id":%s,"qty":1},{"template_id":%s,"qty":1}]', t1, estimator_test.g('kit_c2t'))), 'PT409', null);
  perform estimator_test.eq(estimator_test.n('select 1 from estimator.kits'), n0 + 2, 'only the two valid saves above were kept');
  -- the table CHECKs hold on their own
  perform estimator_test.fails(format('insert into estimator.kits (company_id, name, items) values (%s, ''X'', ''[]'')', c1), '42501', null);
  perform estimator_test.as_owner();
  perform estimator_test.fails(format('insert into estimator.kits (company_id, name, items) values (%s, ''X'', ''[]'')', c1), '23514', null);
  perform estimator_test.fails(format('insert into estimator.kits (company_id, name, items) values (%s, ''X'', ''{}'')', c1), '23514', null);
  perform estimator_test.fails(format('insert into estimator.kits (company_id, name, items) values (%s, ''x<y'', ''[{"template_id":1,"qty":1}]'')', c1), '23514', null);
  perform estimator_test.fails(format('insert into estimator.kits (company_id, name, items) values (%s, ''Thirty'', ''[{"template_id":1,"qty":1}]'')', c1), '23505', null);
end $$;

-- ── 8.3 who reads, who writes, the other company ─────────────────────────────
do $$
declare c1 bigint := estimator_test.g('c1'); k bigint := estimator_test.g('kit_k'); t1 bigint := estimator_test.g('kit_t1');
  v_items text := format('[{"template_id":%s,"qty":1}]', estimator_test.g('kit_t1'));
begin
  -- a user of C1 reads every kit (active and inactive) but writes none
  perform estimator_test.as_user(estimator_test.u('u1'));
  perform estimator_test.ok(estimator_test.n(format('select 1 from estimator.kits where company_id = %s', c1)) >= 3, 'role user reads the kits of its company');
  perform estimator_test.ok(estimator_test.n(format('select 1 from estimator.kits where id = %s and not is_active', k)) = 1, 'also an inactive one');
  perform estimator_test.fails(format('select estimator.save_kit(%s, null, null, ''By user'', %L::jsonb)', c1, v_items), 'PT403', null);
  perform estimator_test.fails(format('select estimator.save_kit(%s, %s, %L, ''By user'', %L::jsonb, true)', c1, k, current_setting('est_test.kit_k_v'), v_items), 'PT403', null);
end $$;

do $$
declare c1 bigint := estimator_test.g('c1'); k bigint := estimator_test.g('kit_k'); v_items text := format('[{"template_id":%s,"qty":1}]', estimator_test.g('kit_t1'));
begin
  perform estimator_test.as_user(estimator_test.u('u1'));
  perform estimator_test.fails(format('update estimator.kits set name = ''Hacked'' where id = %s', k), '42501', null);
  perform estimator_test.fails(format('insert into estimator.kits (company_id, name, items) values (%s, ''Direct'', %L)', c1, v_items), '42501', null);
  perform estimator_test.fails(format('delete from estimator.kits where id = %s', k), '42501', null);
  -- nobody deletes a kit: not even the manager
  perform estimator_test.as_user(estimator_test.u('m1'));
  perform estimator_test.fails(format('delete from estimator.kits where id = %s', k), '42501', null);
  perform estimator_test.fails(format('update estimator.kits set name = ''Direct'' where id = %s', k), '42501', null);
  -- the manager of the other company sees nothing of C1 and changes nothing
  perform estimator_test.as_user(estimator_test.u('m2'));
  perform estimator_test.eq(estimator_test.n(format('select 1 from estimator.kits where company_id = %s', c1)), 0::bigint, 'M2 reads no kit of C1');
  perform estimator_test.fails(format('select estimator.save_kit(%s, null, null, ''Intruder'', %L::jsonb)', c1, v_items), 'PT403', null);
  perform estimator_test.fails(format('select estimator.save_kit(%s, %s, %L, ''Intruder'', %L::jsonb, true)', c1, k, current_setting('est_test.kit_k_v'), v_items), 'PT403', null);
  -- M2 builds a kit of C2 out of C2 templates; a template of C1 is not accepted there
  perform estimator.save_kit(estimator_test.g('c2'), null, null, 'C2 kit', format('[{"template_id":%s,"qty":1}]', estimator_test.g('kit_c2t'))::jsonb);
  perform estimator_test.fails(format('select estimator.save_kit(%s, null, null, ''C2 bad'', %L::jsonb)', estimator_test.g('c2'), v_items), 'PT409', '%does not exist%');
  perform estimator_test.fails(format('select estimator.save_kit(%s, %s, %L, ''C2 takes C1'', %L::jsonb, true)', estimator_test.g('c2'), k, current_setting('est_test.kit_k_v'), format('[{"template_id":%s,"qty":1}]', estimator_test.g('kit_c2t'))), 'PT404', null);
  -- the login without access to the app (X) sees no kit
  perform estimator_test.as_user(estimator_test.u('x'));
  perform estimator_test.eq(estimator_test.n('select 1 from estimator.kits'), 0::bigint, 'X reads no kit');
  perform estimator_test.fails(format('select estimator.save_kit(%s, null, null, ''X'', %L::jsonb)', c1, v_items), 'PT403', null);
  perform estimator_test.as_anon();
  perform estimator_test.fails('select 1 from estimator.kits', '42501', null);
  perform estimator_test.as_owner();
end $$;

-- ── 8.4 a template of an active kit cannot be deleted; deactivating it can ────
do $$
declare c1 bigint := estimator_test.g('c1'); k bigint := estimator_test.g('kit_k'); t bigint; k2 bigint; v jsonb;
begin
  perform estimator_test.as_user(estimator_test.u('m1'));
  t := ((estimator.save_bom_template(c1, null, null, '{"name":"Kit guard tpl"}'::jsonb, '[]'::jsonb))->>'id')::bigint;
  perform estimator_test.eq(estimator_test.affected(format('delete from estimator.bom_templates where id = %s', t)), 1::bigint, 'a template that no kit uses can be deleted');
  t := ((estimator.save_bom_template(c1, null, null, '{"name":"Kit guard tpl 2"}'::jsonb, '[]'::jsonb))->>'id')::bigint;
  v := estimator.save_kit(c1, null, null, 'Guarded', format('[{"template_id":%s,"qty":2}]', t)::jsonb);
  k2 := (v->>'id')::bigint;
  perform estimator_test.fails(format('delete from estimator.bom_templates where id = %s', t), 'PT409', '%part of a kit%');
  perform estimator_test.ok(estimator_test.n(format('select 1 from estimator.bom_templates where id = %s', t)) = 1, 'the template is still there');
  update estimator.bom_templates set is_active = false where id = t;
  perform estimator_test.eq(estimator_test.val(format('select is_active::text from estimator.bom_templates where id = %s', t)), 'false', 'deactivating it is fine');
  -- the kit is switched off: the template may go (the off kit keeps its dead line, save_kit refuses it when someone switches the kit on)
  v := estimator.save_kit(c1, k2, (v->>'updated_at')::timestamptz, 'Guarded', v->'items', false);
  perform estimator_test.eq(estimator_test.affected(format('delete from estimator.bom_templates where id = %s', t)), 1::bigint, 'an inactive kit does not hold a template');
  perform estimator_test.fails(format('select estimator.save_kit(%s, %s, %L, ''Guarded'', %L::jsonb, true)', c1, k2, v->>'updated_at', v->'items'::text), 'PT409', '%does not exist%');
  perform estimator_test.as_owner();
end $$;
