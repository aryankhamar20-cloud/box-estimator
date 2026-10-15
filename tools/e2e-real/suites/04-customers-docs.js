'use strict';
/*
 * (d) Customers (create, validation, GSTIN rule, locks, who may edit, archive, paging, search, counters) and customer documents
 * (upload of PDF/PNG/JPEG/WebP, hash, stream headers, the attack files, company isolation of the stored path, void). Every document
 * the suite uploads is voided through the API in the `finally` (the stored files are removed by the harness clean-up).
 */
var files = require('../lib/files');

function gstinFor(run, n) {
  var letters = run.replace('e2e-', '').slice(0, 5).split('').map(function (ch) { return 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'[parseInt(ch, 16) + (n || 0)]; }).join('');
  return '27' + letters + '1234A1Z5';
}

module.exports = {
  name: '04-customers-docs', title: 'customers and documents: validation, locks, upload/stream/void, attack files, company isolation of files',
  run: async function (ctx, s) {
    var run = ctx.run, D = ctx.data, A = D.A, B = D.B, cA = ctx.companies.A, cB = ctx.companies.B;
    var m = await ctx.session('manager1'), usr = await ctx.session('user1'), admin2 = await ctx.session('admin2');
    var uploaded = [];                                   // [{client, customerId, id}] voided in the finally
    s.defer('void the documents of this suite', async function () {
      for (var d of uploaded) { await m.delete('customers/' + d.customerId + '/documents/' + d.id, { reason: 'e2e clean-up' }); }
    });

    // ── customers ──
    s.stepName('customers');
    var gst = gstinFor(run, 0);
    s.status(await m.post('customers', {}), 400, 'customer without a name');
    var bad = await m.post('customers', { name: 'a<b', gstin: 'xx', email: 'nope', pan: '123', credit_limit: 'abc' });
    s.status(bad, 400, 'customer with several bad fields');
    s.eq(Object.keys(bad.json && bad.json.fields || {}).sort(), ['credit_limit', 'email', 'gstin', 'name', 'pan'], 'all bad fields are named together');
    s.status(await m.post('customers', { name: 'x', is_admin: true }), 400, 'unknown field');
    var c1 = await m.post('customers', { name: run + ' Customer M1', firm: 'Firm', gstin: gst.toLowerCase(), city: 'Pune', email: 'M1@Example.com', phone: '9812345678', rating: 4, tags: ['a', 'b'], credit_limit: '50000.50' });
    s.status(c1, 201, 'manager creates a customer');
    s.eq(c1.json && c1.json.gstin, gst, 'GSTIN stored upper-case');
    s.eq(c1.json && c1.json.rating, '4', 'rating kept (stored as text)');
    s.eq(Number(c1.json && c1.json.credit_limit), 50000.5, 'credit limit exact');
    s.eq(c1.json && c1.json.is_active, true, 'active');
    var dup = await usr.post('customers', { name: run + ' Customer U dup', gstin: gst });
    s.status(dup, 409, 'the same GSTIN twice in one company'); s.eq(dup.code(), 'exists', 'code exists');
    s.status(await admin2.post('customers', { name: run + ' Customer B same gstin', gstin: gst }), 201, 'the same GSTIN in another company is allowed');
    var cu = await usr.post('customers', { name: run + ' Customer U1' });
    s.status(cu, 201, 'a user adds a customer');
    s.eq(cu.json && cu.json.created_by, ctx.actors.user1.id, 'created_by is the user');
    s.status(await usr.patch('customers/' + cu.json.id, { expected_updated_at: cu.json.updated_at, city: 'Mumbai' }), 200, 'a user edits their own customer');
    s.status(await usr.patch('customers/' + c1.json.id, { expected_updated_at: c1.json.updated_at, city: 'Mumbai' }), 403, 'a user cannot edit someone else\'s customer');
    s.status(await usr.patch('customers/' + cu.json.id, { expected_updated_at: (await usr.get('customers/' + cu.json.id)).json.updated_at, is_active: false }), 403, 'a user cannot archive');
    var ed = await m.patch('customers/' + c1.json.id, { expected_updated_at: c1.json.updated_at, city: 'Nashik', notes: 'n' });
    s.status(ed, 200, 'manager edits'); s.eq(ed.json && ed.json.city, 'Nashik', 'city changed');
    var stale = await m.patch('customers/' + c1.json.id, { expected_updated_at: c1.json.updated_at, city: 'Delhi' });
    s.status(stale, 409, 'second editor with the old stamp'); s.eq(stale.code(), 'stale', 'stale code');
    s.status(await m.patch('customers/' + c1.json.id, { city: 'x' }), 400, 'edit without expected_updated_at');
    s.status(await m.patch('customers/' + c1.json.id, { expected_updated_at: ed.json.updated_at }), 400, 'edit with nothing to change');
    s.status(await m.patch('customers/' + c1.json.id, { expected_updated_at: ed.json.updated_at, quote_count: 5 }), 400, 'the read-only counters cannot be written');
    var ar = await m.patch('customers/' + c1.json.id, { expected_updated_at: ed.json.updated_at, is_active: false });
    s.status(ar, 200, 'manager archives (there is no delete)'); s.eq(ar.json && ar.json.is_active, false, 'is_active false');
    s.ok(!(await m.get('customers', { query: { active: '1', limit: '200' } })).json.rows.some(function (x) { return x.id === c1.json.id; }), 'an archived customer is not in the active list');
    s.ok((await m.get('customers', { query: { limit: '200' } })).json.rows.some(function (x) { return x.id === c1.json.id; }), 'but it is in the full list');
    s.status(await m.patch('customers/' + c1.json.id, { expected_updated_at: ar.json.updated_at, is_active: true }), 200, 'restore');
    var pg = await m.get('customers', { query: { limit: '1', offset: '0' } });
    s.eq(pg.json.rows.length, 1, 'paging: limit 1 gives one row'); s.ok(pg.json.total >= 3, 'paging: total counts every row (' + pg.json.total + ')');
    var pg2 = await m.get('customers', { query: { limit: '1', offset: '1' } });
    s.ok(pg2.json.rows.length === 1 && pg2.json.rows[0].id !== pg.json.rows[0].id, 'paging: the next page is another row');
    var found = await m.get('customers', { query: { q: run + ' Customer U1' } });
    s.ok(found.json.rows.length === 1 && found.json.rows[0].id === cu.json.id, 'search by name finds exactly one');
    var gc = (await m.get('customers/' + A.cust.id)).json;
    if (gc.quote_count !== undefined) {
      var qs = (await m.get('quotes', { query: { customer_id: String(A.cust.id), limit: '200' } })).json;
      s.eq(gc.quote_count, qs.total, 'quote_count equals the number of quotes of the customer');
    } else s.skip('quote_count / doc_count (USE_V_CUSTOMERS is not set in this configuration)');
    s.status(await m.get('customers/' + B.cust.id), 404, 'a customer of company B by id');

    // ── documents: valid files ──
    s.stepName('documents');
    var cust = c1.json.id, base = 'customers/' + cust + '/documents';
    var valid = [
      { who: m, label: 'PDF', file: { name: 'agreement.pdf', type: 'application/pdf', data: files.pdf(run + ' a') }, mime: 'application/pdf', ext: 'pdf', f: { doc_type: 'Agreement', title: 'Agreement ' + run, note: 'n' } },
      { who: usr, label: 'PNG', file: { name: 'pan.png', type: 'image/png', data: files.png(run + ' b', 3, 3) }, mime: 'image/png', ext: 'png', f: { doc_type: 'Photo' } },
      { who: m, label: 'JPEG', file: { name: 'site.jpg', type: 'image/jpeg', data: files.jpeg(run + ' c') }, mime: 'image/jpeg', ext: 'jpg', f: {} },
      { who: m, label: 'WebP', file: { name: 'x.webp', type: 'image/webp', data: files.webp() }, mime: 'image/webp', ext: 'webp', f: { doc_type: 'Other' } }
    ];
    var docs = [];
    for (var v of valid) {
      var up = await v.who.upload(base, v.file, v.f);
      s.status(up, 201, v.label + ' upload');
      if (up.status !== 201) continue;
      docs.push({ spec: v, doc: up.json });
      uploaded.push({ customerId: cust, id: up.json.id });
      s.eq(up.json.mime_type, v.mime, v.label + ' mime_type decided from the bytes');
      s.eq(up.json.size_bytes, v.file.data.length, v.label + ' size_bytes exact');
      s.eq(up.json.sha256, files.sha256(v.file.data), v.label + ' sha256 exact');
      s.eq(up.json.title, v.f.title || v.f.doc_type || 'Other', v.label + ' title (defaults to the document type; the file name is never stored)');
      s.eq(up.json.storage_path, undefined, v.label + ' storage path stays on the server');
      s.ok(up.json.void_at == null, v.label + ' not void');
    }
    var listed = await usr.get(base);
    s.status(listed, 200, 'list documents');
    s.eq(listed.json.length, docs.length, 'the list has every uploaded document');
    s.eq(listed.json.map(function (d) { return d.id; }), docs.map(function (d) { return d.doc.id; }).reverse(), 'newest first');

    // ── stream ──
    s.stepName('stream');
    for (var d of docs) {
      for (var who of [['manager', m], ['user', usr]]) {
        var fr = await who[1].get(base + '/' + d.doc.id + '/file', { accept: '*/*' });
        s.status(fr, 200, who[0] + ' downloads the ' + d.spec.label);
        s.eq(fr.sha256(), files.sha256(d.spec.file.data), who[0] + ' ' + d.spec.label + ' bytes are exactly the uploaded bytes');
        s.eq(fr.headers['content-type'], d.spec.mime, who[0] + ' ' + d.spec.label + ' content type');
        s.eq(fr.headers['x-content-type-options'], 'nosniff', d.spec.label + ' nosniff');
        s.has(fr.headers['content-security-policy'] || '', 'sandbox', d.spec.label + ' CSP sandbox');
        s.has(fr.headers['content-security-policy'] || '', "default-src 'none'", d.spec.label + " CSP default-src 'none'");
        s.eq(fr.headers['cross-origin-resource-policy'], 'same-origin', d.spec.label + ' CORP same-origin');
        s.match(fr.headers['content-disposition'] || '', d.spec.mime === 'application/pdf' ? /^attachment/ : /^inline/, d.spec.label + ' disposition');
        s.has(fr.headers['cache-control'] || '', 'private', d.spec.label + ' cache private');
      }
    }
    s.status(await m.get(base + '/' + BIGID + '/file'), 404, 'a document that does not exist');
    s.status(await m.get('customers/' + cu.json.id + '/documents/' + docs[0].doc.id + '/file'), 404, 'a document under another customer of the same company');

    // ── the attack files ──
    s.stepName('attack files');
    var attacks = files.attacks();
    for (var a of attacks) {
      var ar2 = await m.upload(base, { name: a.name, type: a.type, data: a.data }, { doc_type: 'Attack' });
      s.status(ar2, [400, 413, 415], 'attack refused: ' + a.label);
      s.ok(ar2.error() !== '' || ar2.status === 413, 'attack answered with a sentence: ' + a.label);
    }
    var big = await m.upload(base, { name: 'huge.pdf', type: 'application/pdf', data: Buffer.concat([files.pdf('huge'), Buffer.alloc(8 * 1024 * 1024, 0x20)]) }, { doc_type: 'Attack' });
    s.status(big, [400, 413], 'attack refused: 8 MB');
    s.status(await m.request('POST', base, { json: { doc_type: 'x' } }), 400, 'documents sent as JSON instead of a form upload');
    s.status(await m.upload(base, null, { doc_type: 'x' }), 400, 'a form without a file');
    s.status(await m.upload(base, { name: 'a.png', type: 'image/png', data: files.png('f1') }, { doc_type: 'x', evil: '1' }), 400, 'an unknown form field');
    s.status(await m.upload(base, { name: 'a.png', type: 'image/png', data: files.png('f2') }, { doc_type: 'a"b' }), 400, 'document type with a quote');
    s.status(await m.upload(base, { name: 'a.png', type: 'image/png', data: files.png('f3') }, { doc_type: 'x', title: '<img src=x>' }), 400, 'title with <');
    var twoFiles = require('../lib/http').multipart([{ name: 'file', filename: 'a.png', type: 'image/png', data: files.png('f4') }, { name: 'file', filename: 'b.png', type: 'image/png', data: files.png('f5') }, { name: 'doc_type', value: 'x' }]);
    s.status(await m.request('POST', base, { multipart: twoFiles }), [201, 400], 'two files in one request are not both stored');
    var after = await m.get(base);
    if (after.json.length > docs.length) { (after.json.slice(0, after.json.length - docs.length)).forEach(function (x) { uploaded.push({ customerId: cust, id: x.id }); }); s.eq(after.json.length, docs.length + 1, 'at most one of two files was stored'); }
    else s.eq(after.json.length, docs.length, 'no attack file became a document');
    s.status(await m.upload('customers/' + B.cust.id + '/documents', { name: 'a.png', type: 'image/png', data: files.png('f6') }, { doc_type: 'x' }), 404, 'upload for a customer of company B');

    // ── where the files really are (service key on the Storage API) ──
    s.stepName('stored paths');
    var stored = await ctx.support.storageFiles(cA.id);
    var okPath = new RegExp('^' + cA.id + '/customers/' + cust + '/[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\\.(pdf|png|jpg|webp)$');
    s.ok(stored.length >= docs.length && stored.every(function (p) { return okPath.test(p) || /^\d+\/logo\//.test(p); }), 'every stored file is under <company>/customers/<customer>/ with a uuid name and a safe extension');
    s.eq(stored.filter(function (p) { return okPath.test(p); }).length, docs.length + (after.json.length > docs.length ? 1 : 0), 'exactly the accepted files are stored; no attack file reached storage');
    s.eq(stored.filter(function (p) { return /\.(svg|html|php|js)$/.test(p); }).length, 0, 'no dangerous extension in storage');
    s.eq((await ctx.support.storageFiles(cB.id)).length, 0, 'company B has no stored file');

    // ── company isolation of downloads ──
    s.stepName('company isolation');
    var docA = docs[0].doc.id;
    s.status(await admin2.get('customers/' + cust + '/documents/' + docA + '/file'), 404, 'company B asks for a document of company A by its customer id');
    s.status(await admin2.get('customers/' + B.cust.id + '/documents/' + docA + '/file'), 404, 'company B asks for a document of A under its own customer');
    s.status(await usr.get('customers/' + B.cust.id + '/documents/' + docA + '/file'), 404, 'company A user asks under a customer of B');
    s.status(await admin2.delete('customers/' + cust + '/documents/' + docA, { reason: 'hijack' }), 404, 'company B tries to void a document of A');
    for (var trav of ['../' + docA, '..%2F' + docA, docA + '/../../1']) {
      var tr = await m.get(base + '/' + trav + '/file'); s.status(tr, [400, 404], 'path trick ' + trav);
    }

    // ── void ──
    s.stepName('void');
    var vict = docs[1].doc.id;
    s.status(await usr.delete(base + '/' + vict, { reason: 'user tries' }), 403, 'a user cannot void');
    s.status(await m.delete(base + '/' + vict, {}), 400, 'void without a reason');
    s.status(await m.delete(base + '/' + vict, { reason: 'x', extra: 1 }), 400, 'void with an unknown key');
    s.status(await m.delete(base + '/' + vict, { reason: 'wrong customer ' + run }), 204, 'void with a reason');
    s.status(await m.delete(base + '/' + vict, { reason: 'again' }), 404, 'void twice');
    s.status(await m.get(base + '/' + vict + '/file'), 404, 'a void document is not served');
    s.status(await usr.get(base + '/' + vict + '/file'), 404, 'not even to a user');
    s.ok(!(await usr.get(base)).json.some(function (x) { return x.id === vict; }), 'a void document is not listed');
    s.ok(!(await usr.get(base, { query: { include_void: '1' } })).json.some(function (x) { return x.id === vict; }), 'a user cannot ask for void documents');
    var inc = (await m.get(base, { query: { include_void: '1' } })).json.filter(function (x) { return x.id === vict; })[0];
    s.ok(inc && inc.void_at !== null, 'a manager can list void documents, with void_at');
    s.eq(inc && inc.void_reason, 'wrong customer ' + run, 'void_reason exactly as typed');
    uploaded = uploaded.filter(function (x) { return x.id !== vict; });
  }
};
var BIGID = 900000000;
