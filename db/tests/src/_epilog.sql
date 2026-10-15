
-- ── end: undo everything ────────────────────────────────────────────────────
select estimator_test.as_owner();
rollback;
select 'PASS' as result, '@@NAME@@: every check held; everything the test created was rolled back' as detail;
