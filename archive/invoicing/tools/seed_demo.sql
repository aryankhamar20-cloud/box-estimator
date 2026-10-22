-- ============================================================================
-- Box Estimator: DEMO DATA in its own company "DEMO Company".             tools/seed_demo.sql
-- ============================================================================
-- WHAT IT DOES
--   Creates ONE new company, "DEMO Company", and fills it so every screen can be shown: letterhead, 5 customers, brands, 8 products with a
--   price matrix, 3 BOM templates, 7 quotes (Draft, Sent, Lost, 2 x Won, 2 x Invoiced), 2 invoices (one paid, one part-paid), 1 purchase list.
--   Every name carries "(demo)". Everything has company_id = the DEMO company, so tools/flush_demo.sql removes all of it later.
--   MY SOLAR POWER PVT LTD (id 1), THELEX (id 15) and every other company are NOT read for data, NOT changed, and their document counters are not touched
--   (each company has its own counters: the demo gets Q-0001, INV/2026-27/0001 and PO/2026-27/0001 of ITS OWN).
--
-- HOW TO RUN (owner, once)  Supabase SQL editor of project lowfsejeozdqfyxqcrul > New query > paste this whole file > Run.
--   * It is ONE transaction (a single DO block): any error = nothing is created.
--   * It acts as your first active admin login (the same way the API does: request.jwt.claims + role authenticated), so quotes, invoices,
--     payments and the purchase list are made by the SAME database functions the app uses: numbers, totals, costs and balances are the real ones.
--   * It refuses to run if a company called "DEMO Company" already exists (run tools/flush_demo.sql first).
--   * The log (audit_log) gets the usual rows for what is created here; flush_demo.sql removes them too.
--   * After it: sign in, open the company switcher (top right) and choose "DEMO Company".
-- CHECK at the end: the last query lists what the demo company holds (counts) and its document numbers.
-- ============================================================================

do $$
declare
  v_admin uuid; v_co bigint; v_today date := estimator.today_ist();
  P jsonb; B jsonb; T jsonb; C jsonb;              -- code -> id maps: products, brands, templates, customers
  r record; v_id bigint; v_q jsonb; v_inv jsonb; v_po jsonb; v_items jsonb;
  q1 jsonb; q2 jsonb; q3 jsonb; q4 jsonb; q5 jsonb; q6 jsonb; q7 jsonb;
begin
  if exists (select 1 from estimator.companies where lower(btrim(name)) = 'demo company') then
    raise exception 'A company called "DEMO Company" already exists. Run tools/flush_demo.sql first.';
  end if;
  select user_id into v_admin from estimator.profiles where role = 'admin' and is_active order by created_at limit 1;
  if v_admin is null then raise exception 'No active admin login found in estimator.profiles.'; end if;

  -- ── act as the admin ────────────────────────────────────────────────────
  perform set_config('request.jwt.claims', json_build_object('sub', v_admin, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  select id into v_co from estimator.create_company('DEMO Company');

  -- ── letterhead and defaults (the print header, GST, numbering prefixes) ─
  update estimator.company_settings set
      legal_name = 'DEMO Company (demo)', tagline = 'Solar boxes, panels and protection gear (demo data)',
      address = 'Plot 14, GIDC Estate, Vatva', city = 'Ahmedabad', state = 'Gujarat', pin = '382445',
      phone = '+91 98250 00000', email = 'demo@example.com', website = 'www.example.com',
      gstin = '24ABCDE1234F1Z5', pan = 'ABCDE1234F',
      bank_name = 'State Bank of India (demo)', bank_account = '00000000000', ifsc = 'SBIN0000000', upi = 'demo@upi',
      terms_default = '50% advance with the order, balance before dispatch.', delivery_default = '7 to 10 working days from advance',
      validity_default = '30 Days', validity_days = 30, note_default = 'Thank you for your business. (demo data)', invoice_due_days = 15,
      gst_rate = 18, gst_default_on = true, max_discount_pct_user = 5
   where company_id = v_co;

  -- ── masters ─────────────────────────────────────────────────────────────
  insert into estimator.units (company_id, name, sort_order) values (v_co, 'Nos', 1), (v_co, 'Mtr', 2), (v_co, 'Set', 3);
  insert into estimator.product_categories (company_id, name, sort_order) values
    (v_co, 'Enclosure', 1), (v_co, 'MCB / MCCB', 2), (v_co, 'Surge protection', 3), (v_co, 'Cable', 4), (v_co, 'Accessories', 5);
  insert into estimator.bom_groups (company_id, name, sort_order) values (v_co, 'DCDB (demo)', 1), (v_co, 'ACDB (demo)', 2);
  insert into estimator.brands (company_id, code, name, category, note, sort_order) values
    (v_co, 'HAV', 'Havells (demo)', 'Indian', 'Demo brand', 1), (v_co, 'LEG', 'Legrand (demo)', 'Import', 'Demo brand', 2),
    (v_co, 'POL', 'Polycab (demo)', 'Indian', 'Demo brand', 3), (v_co, 'GEN', 'Generic (demo)', 'Generic', 'Demo brand', 4);

  for r in select * from (values
      ('ENC8',  'ABS enclosure 8-way (demo)',       'Enclosure',        'IP65, 8 module',            '300x200x120 mm', 'Nos', 1),
      ('MCB32', 'MCB 2P 32A DC (demo)',            'MCB / MCCB',       '2 pole, 6 kA, DC rated',    '32 A',           'Nos', 2),
      ('MCCB63','MCCB 3P 63A (demo)',              'MCB / MCCB',       '3 pole, 25 kA',             '63 A',           'Nos', 3),
      ('SPDDC', 'SPD DC 1000 V Type 2 (demo)',     'Surge protection', 'Class II, 40 kA',           '1000 V DC',      'Nos', 4),
      ('SPDAC', 'SPD AC 3-phase Type 2 (demo)',    'Surge protection', 'Class II, 40 kA',           '415 V AC',       'Nos', 5),
      ('CAB4',  'Solar DC cable 4 sq mm (demo)',   'Cable',            'Copper, UV resistant',      '4 sq mm',        'Mtr', 6),
      ('MC4',   'MC4 connector pair (demo)',       'Accessories',      'IP67',                      '4-6 sq mm',      'Nos', 7),
      ('EARTH', 'Earthing kit (demo)',             'Accessories',      'GI rod, 3 m, with pit lid', '3 m',            'Set', 8)
    ) as v(code, name, cat, spec, size, unit, so) loop
    insert into estimator.products (company_id, code, name, category_id, spec, size, unit_id, sort_order)
    values (v_co, r.code, r.name,
            (select id from estimator.product_categories where company_id = v_co and name = r.cat), r.spec, r.size,
            (select id from estimator.units where company_id = v_co and name = r.unit), r.so);
  end loop;

  -- price matrix: purchase (cost) price per brand and product; some products have one brand only
  for r in select * from (values
      ('ENC8','HAV',850),('ENC8','GEN',620),('MCB32','HAV',210),('MCB32','LEG',265),('MCB32','GEN',150),
      ('MCCB63','HAV',1650),('MCCB63','LEG',1980),('SPDDC','HAV',2350),('SPDDC','LEG',2900),('SPDDC','GEN',1750),
      ('SPDAC','HAV',1800),('SPDAC','LEG',2200),('CAB4','POL',48.50),('CAB4','GEN',41),('MC4','GEN',55),('MC4','POL',70),
      ('EARTH','GEN',1450),('EARTH','HAV',1850)
    ) as v(pc, bc, cost) loop
    insert into estimator.prices (company_id, brand_id, product_id, unit_cost)
    values (v_co, (select id from estimator.brands where company_id = v_co and code = r.bc),
                  (select id from estimator.products where company_id = v_co and code = r.pc), r.cost);
  end loop;

  insert into estimator.customers (company_id, name, firm, customer_type, industry, phone, email, address, city, state, pin, gstin, pay_terms, rating, priority, source, salesperson, notes) values
    (v_co, 'Sun Fields Pvt Ltd (demo)',           'Sun Fields Pvt Ltd (demo)',           'Installer',     'Solar EPC',   '+91 98250 11111', 'accounts@sunfields.example.com',  '12, Ring Road',            'Surat',    'Gujarat', '395002', '24AABCS1234K1Z5', '50% advance',  'A', 'High',   'Referral',  'Ravi Patel',   'Demo customer: regular buyer of 2-in-2-out DCDBs.'),
    (v_co, 'Shree Ganesh Electricals (demo)',     'Shree Ganesh Electricals (demo)',     'Retailer',      'Electrical',  '+91 98250 22222', 'sales@ganeshelec.example.com',    'Station Road',             'Rajkot',   'Gujarat', '360001', '24AAFCS5678L1Z2', '30 days',      'B', 'Medium', 'Walk-in',   'Neha Shah',    'Demo customer.'),
    (v_co, 'Gujarat Solar EPC LLP (demo)',        'Gujarat Solar EPC LLP (demo)',        'EPC Contractor','Solar EPC',   '+91 98250 33333', 'purchase@gujsolar.example.com',   'Alkapuri',                 'Vadodara', 'Gujarat', '390007', '24AAKFG9012M1Z8', '50% advance',  'A', 'High',   'Exhibition','Ravi Patel',   'Demo customer: large ACDB orders.'),
    (v_co, 'Kutch Green Energy (demo)',           'Kutch Green Energy (demo)',           'Distributor',   'Renewables',  '+91 98250 44444', 'orders@kutchgreen.example.com',   'Bhuj-Mirzapar Highway',    'Bhuj',     'Gujarat', '370001', '24AAPCK3456N1Z4', '15 days',      'A', 'Medium', 'Website',   'Neha Shah',    'Demo customer.'),
    (v_co, 'Patel Agro Industries (demo)',        'Patel Agro Industries (demo)',        'Direct',        'Agriculture', '+91 98250 55555', 'info@patelagro.example.com',      'GIDC, Vithal Udyognagar',  'Anand',    'Gujarat', '388121', '',                 'Advance',      'C', 'Low',    'Cold call', 'Ravi Patel',   'Demo customer: farm rooftop plant.');

  select jsonb_object_agg(code, id) into P from estimator.products where company_id = v_co;
  select jsonb_object_agg(code, id) into B from estimator.brands   where company_id = v_co;
  select jsonb_object_agg(left(name, 6), id) into C from estimator.customers where company_id = v_co;       -- 'Sun Fi', 'Shree ', 'Gujara', 'Kutch ', 'Patel '

  -- ── BOM templates (as the admin, through the function the Masters screen uses) ──
  select id into v_id from estimator.bom_groups where company_id = v_co and name = 'DCDB (demo)';
  perform estimator.save_bom_template(v_co, null, null, jsonb_build_object('code', 'DCDB22', 'name', 'DCDB 2in2out (demo)', 'group_id', v_id,
      'specs', '2 strings in, 2 out. IP65 box with isolators, SPD and earthing.', 'tags', jsonb_build_array('dcdb', 'residential')),
    jsonb_build_array(
      jsonb_build_object('product_id', (P->>'ENC8')::bigint,  'brand_id', (B->>'HAV')::bigint, 'qty', 1),
      jsonb_build_object('product_id', (P->>'MCB32')::bigint, 'brand_id', (B->>'HAV')::bigint, 'qty', 2),
      jsonb_build_object('product_id', (P->>'SPDDC')::bigint, 'brand_id', (B->>'HAV')::bigint, 'qty', 1),
      jsonb_build_object('product_id', (P->>'CAB4')::bigint,  'brand_id', (B->>'POL')::bigint, 'qty', 10),
      jsonb_build_object('product_id', (P->>'MC4')::bigint,   'brand_id', (B->>'GEN')::bigint, 'qty', 4)));
  perform estimator.save_bom_template(v_co, null, null, jsonb_build_object('code', 'DCDB44', 'name', 'DCDB 4in4out (demo)', 'group_id', v_id,
      'specs', '4 strings in, 4 out. For 10 to 20 kW plants.', 'tags', jsonb_build_array('dcdb', 'commercial')),
    jsonb_build_array(
      jsonb_build_object('product_id', (P->>'ENC8')::bigint,  'brand_id', (B->>'HAV')::bigint, 'qty', 2),
      jsonb_build_object('product_id', (P->>'MCB32')::bigint, 'brand_id', (B->>'LEG')::bigint, 'qty', 4),
      jsonb_build_object('product_id', (P->>'SPDDC')::bigint, 'brand_id', (B->>'LEG')::bigint, 'qty', 2),
      jsonb_build_object('product_id', (P->>'CAB4')::bigint,  'brand_id', (B->>'POL')::bigint, 'qty', 20),
      jsonb_build_object('product_id', (P->>'MC4')::bigint,   'brand_id', (B->>'POL')::bigint, 'qty', 8),
      jsonb_build_object('product_id', (P->>'EARTH')::bigint, 'brand_id', (B->>'GEN')::bigint, 'qty', 1)));
  select id into v_id from estimator.bom_groups where company_id = v_co and name = 'ACDB (demo)';
  perform estimator.save_bom_template(v_co, null, null, jsonb_build_object('code', 'ACDB3', 'name', 'ACDB 3-phase (demo)', 'group_id', v_id,
      'specs', 'Three-phase AC distribution box with MCCB incomer and AC SPD.', 'tags', jsonb_build_array('acdb')),
    jsonb_build_array(
      jsonb_build_object('product_id', (P->>'ENC8')::bigint,   'brand_id', (B->>'HAV')::bigint, 'qty', 1),
      jsonb_build_object('product_id', (P->>'MCCB63')::bigint, 'brand_id', (B->>'HAV')::bigint, 'qty', 1),
      jsonb_build_object('product_id', (P->>'SPDAC')::bigint,  'brand_id', (B->>'HAV')::bigint, 'qty', 1),
      jsonb_build_object('product_id', (P->>'EARTH')::bigint,  'brand_id', (B->>'GEN')::bigint, 'qty', 1)));
  select jsonb_object_agg(code, id) into T from estimator.bom_templates where company_id = v_co;

  -- ── quotes (the same save function as the app) ──────────────────────────
  -- Q-0001 Draft
  q1 := estimator.save_quote(v_co, null, null, jsonb_build_object('title', 'DCDB for 5 kW rooftop (demo)', 'customer_id', (C->>'Shree ')::bigint,
      'project', '5 kW rooftop, Rajkot', 'site', 'Rajkot', 'quote_date', v_today - 6, 'freight', 500, 'default_markup_pct', 25, 'gst_enabled', true,
      'boms', jsonb_build_array(jsonb_build_object('name', 'DCDB 2in2out (demo)', 'qty', 2, 'template_id', (T->>'DCDB22')::bigint,
        'items', (select jsonb_agg(jsonb_build_object('product_id', i.product_id, 'brand_id', i.brand_id, 'qty', i.qty) order by i.line_no)
                    from estimator.bom_template_items i where i.template_id = (T->>'DCDB22')::bigint)))));
  q1 := q1->'quote';
  -- Q-0002 Sent (two BOMs, 5% discount)
  q2 := estimator.save_quote(v_co, null, null, jsonb_build_object('title', '25 kW commercial plant boxes (demo)', 'customer_id', (C->>'Gujara')::bigint,
      'project', '25 kW plant, Vadodara', 'site', 'Vadodara', 'quote_date', v_today - 12, 'freight', 1200, 'other_charges', 300,
      'discount_type', 'percent', 'discount_value', 5, 'default_markup_pct', 22, 'gst_enabled', true,
      'boms', jsonb_build_array(
        jsonb_build_object('name', 'DCDB 4in4out (demo)', 'qty', 3, 'template_id', (T->>'DCDB44')::bigint,
          'items', (select jsonb_agg(jsonb_build_object('product_id', i.product_id, 'brand_id', i.brand_id, 'qty', i.qty) order by i.line_no) from estimator.bom_template_items i where i.template_id = (T->>'DCDB44')::bigint)),
        jsonb_build_object('name', 'ACDB 3-phase (demo)', 'qty', 1, 'template_id', (T->>'ACDB3')::bigint,
          'items', (select jsonb_agg(jsonb_build_object('product_id', i.product_id, 'brand_id', i.brand_id, 'qty', i.qty) order by i.line_no) from estimator.bom_template_items i where i.template_id = (T->>'ACDB3')::bigint)))));
  q2 := q2->'quote';
  q2 := estimator.set_quote_status(v_co, (q2->>'id')::bigint, (q2->>'updated_at')::timestamptz, 'sent');
  -- Q-0003 Lost
  q3 := estimator.save_quote(v_co, null, null, jsonb_build_object('title', 'ACDB for farm plant (demo)', 'customer_id', (C->>'Patel ')::bigint,
      'project', '10 kW farm rooftop, Anand', 'site', 'Anand', 'quote_date', v_today - 30, 'freight', 800, 'default_markup_pct', 20, 'gst_enabled', true,
      'boms', jsonb_build_array(jsonb_build_object('name', 'ACDB 3-phase (demo)', 'qty', 2, 'template_id', (T->>'ACDB3')::bigint,
        'items', (select jsonb_agg(jsonb_build_object('product_id', i.product_id, 'brand_id', i.brand_id, 'qty', i.qty) order by i.line_no) from estimator.bom_template_items i where i.template_id = (T->>'ACDB3')::bigint)))));
  q3 := q3->'quote';
  q3 := estimator.set_quote_status(v_co, (q3->>'id')::bigint, (q3->>'updated_at')::timestamptz, 'sent');
  q3 := estimator.set_quote_status(v_co, (q3->>'id')::bigint, (q3->>'updated_at')::timestamptz, 'lost', 'Customer chose a cheaper local box (demo).');
  -- Q-0004 Won, with a purchase list, no invoice yet
  q4 := estimator.save_quote(v_co, null, null, jsonb_build_object('title', 'Distributor lot of DCDBs (demo)', 'customer_id', (C->>'Kutch ')::bigint,
      'project', 'Stock for Kutch region', 'site', 'Bhuj', 'quote_date', v_today - 20, 'freight', 2500, 'discount_type', 'percent', 'discount_value', 3,
      'default_markup_pct', 18, 'gst_enabled', true,
      'boms', jsonb_build_array(jsonb_build_object('name', 'DCDB 2in2out (demo)', 'qty', 5, 'template_id', (T->>'DCDB22')::bigint,
        'items', (select jsonb_agg(jsonb_build_object('product_id', i.product_id, 'brand_id', i.brand_id, 'qty', i.qty) order by i.line_no) from estimator.bom_template_items i where i.template_id = (T->>'DCDB22')::bigint)))));
  q4 := q4->'quote';
  q4 := estimator.set_quote_status(v_co, (q4->>'id')::bigint, (q4->>'updated_at')::timestamptz, 'sent');
  q4 := estimator.set_quote_status(v_co, (q4->>'id')::bigint, (q4->>'updated_at')::timestamptz, 'won');
  v_po := estimator.create_po_from_quote(v_co, (q4->>'id')::bigint);
  -- Q-0005 Won -> invoice paid in full (two payments)
  q5 := estimator.save_quote(v_co, null, null, jsonb_build_object('title', 'DCDBs for Surat rooftop jobs (demo)', 'customer_id', (C->>'Sun Fi')::bigint,
      'project', '3 residential rooftops, Surat', 'site', 'Surat', 'quote_date', v_today - 35, 'freight', 500, 'default_markup_pct', 25, 'gst_enabled', true,
      'boms', jsonb_build_array(jsonb_build_object('name', 'DCDB 2in2out (demo)', 'qty', 3, 'template_id', (T->>'DCDB22')::bigint,
        'items', (select jsonb_agg(jsonb_build_object('product_id', i.product_id, 'brand_id', i.brand_id, 'qty', i.qty) order by i.line_no) from estimator.bom_template_items i where i.template_id = (T->>'DCDB22')::bigint)))));
  q5 := q5->'quote';
  q5 := estimator.set_quote_status(v_co, (q5->>'id')::bigint, (q5->>'updated_at')::timestamptz, 'sent');
  q5 := estimator.set_quote_status(v_co, (q5->>'id')::bigint, (q5->>'updated_at')::timestamptz, 'won');
  v_inv := estimator.create_invoice_from_quote(v_co, (q5->>'id')::bigint, (q5->>'updated_at')::timestamptz, v_today - 30, null, 'Demo invoice (paid).');
  perform estimator.record_payment(v_co, (v_inv->>'id')::bigint, v_today - 28, round((v_inv->>'amount')::numeric / 2, 2), 'UPI', 'UPI-DEMO-0001', 'Advance 50% (demo)');
  perform estimator.record_payment(v_co, (v_inv->>'id')::bigint, v_today - 10, (v_inv->>'amount')::numeric - round((v_inv->>'amount')::numeric / 2, 2), 'Bank Transfer', 'NEFT-DEMO-0002', 'Balance (demo)');
  -- Q-0006 Won -> invoice part-paid
  q6 := estimator.save_quote(v_co, null, null, jsonb_build_object('title', 'ACDBs for 50 kW plant (demo)', 'customer_id', (C->>'Gujara')::bigint,
      'project', '50 kW plant, Vadodara', 'site', 'Vadodara', 'quote_date', v_today - 18, 'freight', 1500, 'discount_type', 'percent', 'discount_value', 2,
      'default_markup_pct', 22, 'gst_enabled', true,
      'boms', jsonb_build_array(jsonb_build_object('name', 'ACDB 3-phase (demo)', 'qty', 2, 'template_id', (T->>'ACDB3')::bigint,
        'items', (select jsonb_agg(jsonb_build_object('product_id', i.product_id, 'brand_id', i.brand_id, 'qty', i.qty) order by i.line_no) from estimator.bom_template_items i where i.template_id = (T->>'ACDB3')::bigint)))));
  q6 := q6->'quote';
  q6 := estimator.set_quote_status(v_co, (q6->>'id')::bigint, (q6->>'updated_at')::timestamptz, 'sent');
  q6 := estimator.set_quote_status(v_co, (q6->>'id')::bigint, (q6->>'updated_at')::timestamptz, 'won');
  v_inv := estimator.create_invoice_from_quote(v_co, (q6->>'id')::bigint, (q6->>'updated_at')::timestamptz, v_today - 14, v_today + 1, 'Demo invoice (part-paid).');
  perform estimator.record_payment(v_co, (v_inv->>'id')::bigint, v_today - 7, round((v_inv->>'amount')::numeric * 0.4, 2), 'Cheque', 'CHQ-DEMO-0003', 'Advance 40% (demo)');
  -- Q-0007 Sent (second open quote, so the pipeline shows more than one)
  q7 := estimator.save_quote(v_co, null, null, jsonb_build_object('title', 'DCDB 4in4out for school rooftop (demo)', 'customer_id', (C->>'Sun Fi')::bigint,
      'project', '15 kW school rooftop, Surat', 'site', 'Surat', 'quote_date', v_today - 3, 'freight', 900, 'default_markup_pct', 24, 'gst_enabled', true,
      'boms', jsonb_build_array(jsonb_build_object('name', 'DCDB 4in4out (demo)', 'qty', 2, 'template_id', (T->>'DCDB44')::bigint,
        'items', (select jsonb_agg(jsonb_build_object('product_id', i.product_id, 'brand_id', i.brand_id, 'qty', i.qty) order by i.line_no) from estimator.bom_template_items i where i.template_id = (T->>'DCDB44')::bigint)))));
  q7 := q7->'quote';
  q7 := estimator.set_quote_status(v_co, (q7->>'id')::bigint, (q7->>'updated_at')::timestamptz, 'sent');

  execute 'reset role';
  raise notice 'DEMO Company created: id %, 7 quotes, 2 invoices, 1 purchase list.', v_co;
end $$;

-- CHECK (expected: 5 customers, 8 products, 18 prices, 3 templates, 7 quotes, 2 invoices, 3 payments, 1 purchase list)
select (select id from estimator.companies where name = 'DEMO Company') as demo_company_id,
       (select count(*) from estimator.customers c  join estimator.companies o on o.id = c.company_id where o.name = 'DEMO Company') as customers,
       (select count(*) from estimator.products c   join estimator.companies o on o.id = c.company_id where o.name = 'DEMO Company') as products,
       (select count(*) from estimator.prices c     join estimator.companies o on o.id = c.company_id where o.name = 'DEMO Company') as prices,
       (select count(*) from estimator.bom_templates c join estimator.companies o on o.id = c.company_id where o.name = 'DEMO Company') as templates,
       (select count(*) from estimator.quotes c     join estimator.companies o on o.id = c.company_id where o.name = 'DEMO Company') as quotes,
       (select count(*) from estimator.invoices c   join estimator.companies o on o.id = c.company_id where o.name = 'DEMO Company') as invoices,
       (select count(*) from estimator.invoice_payments c join estimator.companies o on o.id = c.company_id where o.name = 'DEMO Company') as payments,
       (select count(*) from estimator.purchase_orders c join estimator.companies o on o.id = c.company_id where o.name = 'DEMO Company') as purchase_lists;
