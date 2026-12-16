-- 09  BOM cover image: bom_templates.image_path (who writes it, the company folder rule) and the storage policies
--     of <company>/bom/ (admin and manager write and delete, every member of the company reads, the other company nothing).

-- ── 9.1 the column ───────────────────────────────────────────────────────────
do $$
declare c1 bigint := estimator_test.g('c1'); c2 bigint := estimator_test.g('c2'); t bigint; p1 text; p2 text;
begin
  p1 := c1 || '/bom/' || gen_random_uuid() || '.webp';
  p2 := c2 || '/bom/' || gen_random_uuid() || '.webp';
  perform estimator_test.as_user(estimator_test.u('m1'));
  t := ((estimator.save_bom_template(c1, null, null, '{"name":"Image tpl"}'::jsonb, '[]'::jsonb))->>'id')::bigint;
  perform estimator_test.put('img_t', t::text);
  perform estimator_test.eq(estimator_test.affected(format('update estimator.bom_templates set image_path = %L where id = %s', p1, t)), 1::bigint, 'a manager sets the image');
  -- a path of another company, another folder, another type or plain text is refused by the CHECK
  perform estimator_test.fails(format('update estimator.bom_templates set image_path = %L where id = %s', p2, t), '23514', null);
  perform estimator_test.fails(format('update estimator.bom_templates set image_path = %L where id = %s', replace(p1, '/bom/', '/logo/'), t), '23514', null);
  perform estimator_test.fails(format('update estimator.bom_templates set image_path = %L where id = %s', replace(p1, '.webp', '.svg'), t), '23514', null);
  perform estimator_test.fails(format('update estimator.bom_templates set image_path = %L where id = %s', 'https://example.test/x.webp', t), '23514', null);
  -- saving the template again keeps the image
  perform estimator.save_bom_template(c1, t, (select updated_at from estimator.bom_templates where id = t), '{"name":"Image tpl v2"}'::jsonb, '[]'::jsonb);
  perform estimator_test.eq(estimator_test.val(format('select image_path from estimator.bom_templates where id = %s', t)), p1, 'save_bom_template keeps the image');
  -- role user reads it and changes nothing; the other company sees nothing
  perform estimator_test.as_user(estimator_test.u('u1'));
  perform estimator_test.eq(estimator_test.val(format('select image_path from estimator.bom_templates where id = %s', t)), p1, 'a user reads the image path of its company');
  perform estimator_test.eq(estimator_test.affected(format('update estimator.bom_templates set image_path = null where id = %s', t)), 0::bigint, 'a user cannot change the image');
  perform estimator_test.as_user(estimator_test.u('m2'));
  perform estimator_test.eq(estimator_test.n(format('select 1 from estimator.bom_templates where id = %s', t)), 0::bigint, 'M2 does not see the template of C1');
  perform estimator_test.eq(estimator_test.affected(format('update estimator.bom_templates set image_path = null where id = %s', t)), 0::bigint, 'M2 cannot change it');
  perform estimator_test.as_owner();
end $$;

-- ── 9.2 the files (storage policies) ─────────────────────────────────────────
do $$
declare c1 bigint := estimator_test.g('c1'); c2 bigint := estimator_test.g('c2'); v1 text; v2 text;
begin
  if to_regclass('storage.objects') is null or not exists (select 1 from storage.buckets where id = 'estimator-files') then
    raise notice 'no storage.objects / bucket estimator-files here: file checks skipped';
    return;
  end if;
  v1 := c1 || '/bom/' || gen_random_uuid() || '.webp';
  v2 := c2 || '/bom/' || gen_random_uuid() || '.jpg';
  perform estimator_test.as_user(estimator_test.u('u1'));
  perform estimator_test.fails(format('insert into storage.objects (bucket_id, name) values (''estimator-files'', %L)', v1), '42501', null);
  perform estimator_test.as_user(estimator_test.u('m1'));
  perform estimator_test.fails(format('insert into storage.objects (bucket_id, name) values (''estimator-files'', %L)', v2), '42501', null);
  perform estimator_test.fails(format('insert into storage.objects (bucket_id, name) values (''estimator-files'', %L)', replace(v1, '.webp', '.svg')), '42501', null);
  insert into storage.objects (bucket_id, name) values ('estimator-files', v1);
  perform estimator_test.as_user(estimator_test.u('u1'));
  perform estimator_test.eq(estimator_test.n(format('select 1 from storage.objects where name = %L', v1)), 1::bigint, 'a user of the company reads the image');
  perform estimator_test.eq(estimator_test.affected(format('delete from storage.objects where name = %L', v1)), 0::bigint, 'a user cannot delete it');
  perform estimator_test.as_user(estimator_test.u('m2'));
  perform estimator_test.eq(estimator_test.n(format('select 1 from storage.objects where name = %L', v1)), 0::bigint, 'M2 does not see the image of C1');
  perform estimator_test.eq(estimator_test.affected(format('delete from storage.objects where name = %L', v1)), 0::bigint, 'M2 cannot delete it');
  perform estimator_test.as_user(estimator_test.u('m1'));
  perform estimator_test.eq(estimator_test.affected(format('delete from storage.objects where name = %L', v1)), 1::bigint, 'the manager deletes the replaced image');
  perform estimator_test.as_owner();
end $$;
