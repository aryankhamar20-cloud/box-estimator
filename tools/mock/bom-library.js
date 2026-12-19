'use strict';
/* bom-library plugin: GET quotes/library/boms (api/routes/bom-library.php). Admin / manager only, the active company only, void quotes left out,
 * no money: each line is rebuilt from the named keys, so rates and costs of the stored quote can never travel with it. */
module.exports.register = function register(api) {
  api.route('GET', 'quotes/library/boms', function (c) {
    api.needMgr(c);
    var quotes = api.list(c, 'quotes').filter(function (q) { return q.status !== 'void'; }), boms = [];
    quotes.forEach(function (q) {
      (q.boms || []).forEach(function (b) {
        if (!b.items || !b.items.length) return;
        boms.push({ quote_id: q.id, qno: q.qno, date: q.quote_date, status: q.status, name: b.name || '', boxes: b.qty || 1,
          items: b.items.map(function (i) { return { product_id: i.product_id, brand_id: i.brand_id, qty: i.qty, product_name: i.product_name || '', brand_name: i.brand_name || '', unit: i.unit || '', variant: i.variant || '' }; }) });
      });
    });
    return { quote_count: quotes.length, boms: boms };
  });
};
