#!/usr/bin/env node
/* BOM technical fields (docs/BOM_ATTRS_CONTRACT.md): the mock API keeps the contract of api/routes/masters.php.
   Plain Node:   node tests/bom-attrs-server.test.js */
'use strict';
var assert = require('assert');
var L = require('./lib-mock.js');
setTimeout(function () { console.log('bom-attrs-server.test.js: TIMED OUT'); process.exit(1); }, 60000).unref();

L.startMock().then(function (M) {
  var f = L.jarFetch(), head = { 'Accept': 'application/json', 'X-Requested-With': 'XMLHttpRequest', 'Content-Type': 'application/json' };
  function req(method, path, body) {
    return f(M.url + '/api/' + path, { method: method, headers: head, body: body === undefined ? undefined : JSON.stringify(body) }).then(function (r) {
      return r.text().then(function (t) { var j = null; try { j = JSON.parse(t); } catch (e) { /* not json */ } return { status: r.status, body: j, text: t }; });
    });
  }
  async function run() {
    var l = await req('POST', 'auth/login', L.ACCOUNTS.admin);
    assert.strictEqual(l.status, 200);
    head['X-CSRF-Token'] = l.body.csrf_token; head['X-Estimator-Company'] = String(l.body.active_company_id);

    var one = (await req('GET', 'bom-templates/1')).body;
    assert.deepStrictEqual(one.attrs, {}, 'empty by default');
    var body = { name: one.name, group_id: one.group_id, items: [] };
    var all = { kw: '5.5', ip: 'IP65', mat: 'Metal', in: '2', out: '48', vdc: '1500', prot: 'Fuse', amp: '250', dcspd: 'None', ph: '3', mcb: '125', poles: 'TPN', rccb: '100', rccbma: '300', acspd: 'Type 1+2' };
    var r = await req('PUT', 'bom-templates/1', Object.assign({ expected_updated_at: one.updated_at, attrs: all }, body));
    assert.strictEqual(r.status, 200, r.text);
    var now = (await req('GET', 'bom-templates/1')).body;
    assert.deepStrictEqual(now.attrs, all);
    assert.strictEqual(now.updated_at, r.body.updated_at, 'the latest stamp is answered');

    r = await req('PUT', 'bom-templates/1', Object.assign({ expected_updated_at: r.body.updated_at }, body));
    assert.strictEqual(r.status, 200, r.text);
    assert.deepStrictEqual((await req('GET', 'bom-templates/1')).body.attrs, all, 'PUT without the key keeps them');

    var bad = [{ colour: 'red' }, { ip: 'IP20' }, { ip: '' }, { ip: null }, { amp: 32 }, { in: '0' }, { in: '49' }, { kw: '0' }, { kw: '10000.01' }, { kw: '1.234' }, { kw: '05' }, { toString: 'x' }, ['IP65'], 'IP65', null];
    for (var i = 0; i < bad.length; i++) {
      var x = await req('POST', 'bom-templates', { name: 'Bad one', items: [], attrs: bad[i] });
      assert.strictEqual(x.status, 400, 'refused: ' + JSON.stringify(bad[i]) + ' got ' + x.status);
    }

    var made = await req('POST', 'bom-templates', { name: 'ACDB attrs', items: [], attrs: { kw: '10000', ph: '1' } });
    assert.strictEqual(made.status, 201, made.text);
    assert.deepStrictEqual((await req('GET', 'bom-templates/' + made.body.id)).body.attrs, { kw: '10000', ph: '1' });
    var plain = await req('POST', 'bom-templates', { name: 'No attrs', items: [] });
    assert.deepStrictEqual((await req('GET', 'bom-templates/' + plain.body.id)).body.attrs, {});

    var exp = await req('GET', 'export/bom-templates?format=json');
    assert.strictEqual(exp.status, 200, exp.text);
    assert.ok(exp.text.indexOf('"attrs":{"kw":"10000","ph":"1"}') >= 0, 'JSON export carries attrs');
    var backup = await req('GET', 'export/company');
    assert.ok(backup.text.indexOf('"attrs":{"kw":"10000","ph":"1"}') >= 0, 'backup carries attrs');
  }
  return run().then(function () { console.log('bom-attrs-server.test.js: PASS'); }, function (e) { console.log('bom-attrs-server.test.js: FAIL\n' + (e.stack || e)); process.exitCode = 1; })
    .then(function () { return M.close(); }).then(function () { process.exit(process.exitCode || 0); });
});
