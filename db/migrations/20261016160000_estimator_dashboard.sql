-- ============================================================================
-- Box Estimator, Phase 3, migration 7 of 7: dashboard figures.
-- ============================================================================
-- Reported figures come from SQL (house rule), so the Dashboard cannot disagree
-- with the lists. Definitions follow js/sales-utils.js dashStats / monthlyWon:
--   * void quotes are ignored everywhere;
--   * won = won + invoiced;  pipeline = draft + sent;
--   * win rate = won / (won + lost), whole percent;
--   * "won by month" uses won_at (the day it was marked won), in IST, never the save date;
--   * average markup is weighted: (sum of net sell - sum of cost) / sum of cost, over sent, won
--     and invoiced quotes; net sell = subtotal - discount. Cost roles only.
--   * invoices part (manager/admin): count, pending, received, overdue (the Phase 2 payment KPIs).
-- Security INVOKER: invoice figures come back only for roles whose RLS lets
-- them read invoices; role `user` gets quote figures without any cost or invoice part.
-- One transaction; safe to run twice.
-- ============================================================================

begin;

create or replace function estimator.dashboard(p_company bigint)
returns jsonb
language plpgsql stable security invoker set search_path = estimator, pg_temp
as $$
declare
  v_today date := estimator.today_ist();
  v_out jsonb;
  v_by jsonb;
  v_won_count bigint; v_won_value numeric; v_lost bigint; v_open bigint; v_pipe numeric;
  v_months jsonb; v_inv jsonb := null; v_markup numeric := null;
begin
  if not estimator.is_active_user() or not (p_company = any (estimator.my_company_ids())) then
    raise exception 'You do not have access to this company.' using errcode = 'PT403';
  end if;

  select coalesce(jsonb_object_agg(status, jsonb_build_object('count', n, 'value', v)), '{}'::jsonb) into v_by
    from (select status, count(*) n, coalesce(sum(payable), 0) v
            from estimator.quotes where company_id = p_company and status <> 'void' group by status) s;

  select coalesce(sum(case when status in ('won', 'invoiced') then 1 end), 0),
         coalesce(sum(case when status in ('won', 'invoiced') then payable end), 0),
         coalesce(sum(case when status = 'lost' then 1 end), 0),
         coalesce(sum(case when status in ('draft', 'sent') then 1 end), 0),
         coalesce(sum(case when status in ('draft', 'sent') then payable end), 0)
    into v_won_count, v_won_value, v_lost, v_open, v_pipe
    from estimator.quotes where company_id = p_company and status <> 'void';

  select coalesce(jsonb_agg(jsonb_build_object('month', to_char(g.d, 'YYYY-MM'), 'value', coalesce(w.v, 0)) order by g.d), '[]'::jsonb)
    into v_months
    from generate_series(date_trunc('month', v_today::timestamp) - interval '11 months',
                         date_trunc('month', v_today::timestamp), interval '1 month') as g(d)
    left join (select date_trunc('month', (won_at at time zone 'Asia/Kolkata'))::date as mo, sum(payable) as v
                 from estimator.quotes
                where company_id = p_company and status in ('won', 'invoiced') and won_at is not null group by 1) w
           on w.mo = g.d::date;

  if estimator.can_see_cost() then
    select case when sum(c.cost_total) > 0
                then round((sum(q.subtotal - q.discount_amount) - sum(c.cost_total)) / sum(c.cost_total) * 100, 1) end
      into v_markup
      from estimator.quotes q join estimator.quote_costs c on c.quote_id = q.id and c.company_id = q.company_id
     where q.company_id = p_company and q.status in ('sent', 'won', 'invoiced') and c.cost_total > 0;
  end if;

  if estimator.can_manage() then
    select jsonb_build_object(
             'count', count(*) filter (where status <> 'void'),
             'pending_amount', coalesce(sum(balance) filter (where status in ('unpaid', 'partial')), 0),
             'received_amount', coalesce(sum(paid_amount) filter (where status <> 'void'), 0),
             'overdue_count', count(*) filter (where is_overdue),
             'overdue_amount', coalesce(sum(balance) filter (where is_overdue), 0))
      into v_inv from estimator.v_invoices where company_id = p_company;
  end if;

  v_out := jsonb_build_object(
    'today', v_today,
    'quotes', jsonb_build_object(
      'by_status', v_by,
      'total', (select count(*) from estimator.quotes where company_id = p_company and status <> 'void'),
      'open_count', v_open, 'pipeline_value', v_pipe,
      'won_count', v_won_count, 'won_value', v_won_value, 'lost_count', v_lost,
      'win_rate', case when v_won_count + v_lost > 0 then round(v_won_count::numeric / (v_won_count + v_lost) * 100) else 0 end,
      'won_by_month', v_months));
  if v_markup is not null then v_out := v_out || jsonb_build_object('avg_markup_pct', v_markup); end if;
  if v_inv is not null then v_out := v_out || jsonb_build_object('invoices', v_inv); end if;
  return v_out;
end $$;
revoke all on function estimator.dashboard(bigint) from public, anon;
grant execute on function estimator.dashboard(bigint) to authenticated;

-- Final sweep: nothing in this schema is open to anon or PUBLIC.
revoke all on all tables    in schema estimator from public, anon;
revoke all on all sequences in schema estimator from public, anon;
revoke execute on all functions in schema estimator from public, anon;

notify pgrst, 'reload schema';

commit;
