'use strict';
/*
 * HARD SAFETY GATES. They run before the first request of any kind (nothing is contacted, nothing is created) and a single
 * failure ends the run with exit code 3. Each gate is one small function on purpose: tests/e2e-real/selftest.js copies this
 * file, removes one gate at a time and checks that the self-test then FAILS ("a permission test only counts once it has been
 * seen to fail with its rule removed", house rule 24). Keep every gate on its own `// @gate:NAME` line; the mutation
 * replaces the condition on that line.
 */
var fs = require('fs'), path = require('path');

function hostOf(u) { try { return new URL(u).hostname; } catch (e) { return ''; } }

/** The schema the API under test sends in Accept-/Content-Profile (api/lib/Supabase.php SCHEMA constant), or null. */
function apiSchema(apiDir) {
  try {
    var src = fs.readFileSync(path.join(apiDir, 'lib', 'Supabase.php'), 'utf8');
    var m = /const\s+SCHEMA\s*=\s*'([^']+)'/.exec(src);
    return m ? m[1] : null;
  } catch (e) { return null; }
}

/**
 * @param {{secrets:object, fake:boolean, apiDir:string, runId:(string|null)}} c
 * @returns {Array<{gate:string, message:string}>} the gates that refuse (empty = go)
 */
function evaluate(c) {
  var bad = [], s = c.secrets;
  function refuse(gate, message) { bad.push({ gate: gate, message: message }); }

  if (s.allow !== '1') refuse('allow', 'E2E_ALLOW=1 is not set. The owner must add the line  \'E2E_ALLOW\' => \'1\'  to the local estimator-config.php (or E2E_ALLOW=1 in the environment) to allow tests against this project.'); // @gate:allow
  if (s.schema !== '' && s.schema !== 'estimator') refuse('config-schema', 'E2E_SCHEMA is "' + s.schema + '"; only the schema "estimator" may be tested.'); // @gate:config-schema
  var apiS = apiSchema(c.apiDir);
  if (apiS !== 'estimator') refuse('api-schema', 'the API under test talks to schema "' + apiS + '", not "estimator".'); // @gate:api-schema
  if (!s.url || !s.serviceKey) refuse('credentials', 'the Supabase URL or the service key is missing in the configuration.'); // @gate:credentials
  var host = hostOf(s.url);
  if (c.fake) {
    if (host !== '127.0.0.1') refuse('fake-local', '--fake may only target a Supabase fake on 127.0.0.1 (got host "' + host + '").'); // @gate:fake-local
  } else {
    if (!/^https:\/\//i.test(s.url || '')) refuse('https', 'the Supabase URL must be https:// (got "' + String(s.url).split('/')[0] + '//...").'); // @gate:https
    if (host === '127.0.0.1' || host === 'localhost') refuse('real-not-local', 'a real run needs the real project URL; a local URL is only for --fake.'); // @gate:real-not-local
  }
  if (c.runId !== null && !/^e2e-[0-9a-f]{6}$/.test(c.runId)) refuse('run-id', 'the run id must look like e2e-<6 hex digits>.'); // @gate:run-id
  return bad;
}

/**
 * Called by the harness right after it created / found its companies, before any suite: EVERY company it is about to use must be
 * flagged is_test = true by the database itself and must carry the run prefix. Also used before cleanup.
 * @param {Array<{id:number,name:string,is_test:boolean}>} companies as listed by estimator.e2e_inventory
 */
function companiesFlagged(companies, prefix) {
  var bad = [];
  if (!companies.length) bad.push({ gate: 'test-flag', message: 'no company carries the prefix ' + prefix + '.' });
  companies.forEach(function (c) {
    if (c.is_test !== true) bad.push({ gate: 'test-flag', message: 'company "' + c.name + '" (id ' + c.id + ') is NOT flagged is_test = true. Nothing will be touched.' }); // @gate:test-flag
    if (String(c.name).indexOf(prefix) !== 0) bad.push({ gate: 'test-prefix', message: 'company id ' + c.id + ' does not carry the prefix ' + prefix + '.' }); // @gate:test-prefix
  });
  return bad;
}

module.exports = { evaluate: evaluate, companiesFlagged: companiesFlagged, apiSchema: apiSchema };
