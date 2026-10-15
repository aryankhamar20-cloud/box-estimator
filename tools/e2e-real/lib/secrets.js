'use strict';
/*
 * Where the Supabase URL and the service key come from.
 *   1. (preferred) the local, gitignored estimator-config.php, read by tools/e2e-real/config-probe.php through a pipe into
 *      this process's memory. No key ever appears on a command line, in a file written by the harness, or on the console.
 *   2. environment variables the CEO sets for the run:  E2E_SUPABASE_URL  E2E_ANON_KEY  E2E_SERVICE_KEY  E2E_ALLOW  [E2E_SCHEMA] [E2E_APP_ENV]
 *      (the PHP servers the harness starts receive them as SUPABASE_URL / SUPABASE_ANON_KEY / SUPABASE_SERVICE_KEY / APP_ENV in THEIR environment)
 *      (a key in an environment variable is visible to the same user's other processes; use the config file when possible).
 * The result is a plain object kept in memory; the key is registered with out.hide() so any accidental print is blanked.
 */
var fs = require('fs'), path = require('path'), cp = require('child_process');
var out = require('./out');

var REPO = path.resolve(__dirname, '..', '..', '..');

/** The config file the way the API would find it, or null. Only existence is tested here; the file is not opened. */
function findConfig(explicit, env) {
  var tries = [];
  if (explicit) tries.push(explicit);                                      // an explicit --config never falls back to another file
  else if (env.ESTIMATOR_CONFIG) tries.push(env.ESTIMATOR_CONFIG);        // the API's own rule: a variable that is set is the only candidate
  if (!explicit && !env.ESTIMATOR_CONFIG) {
    tries.push(path.join(path.dirname(REPO), 'estimator-config.php'));     // where api/lib/Config.php looks by default
    tries.push(path.join(REPO, 'estimator-config.php'));                   // a gitignored copy next to the repo root
  }
  for (var i = 0; i < tries.length; i++) {
    try { if (fs.statSync(tries[i]).isFile()) return path.resolve(tries[i]); } catch (e) { /* next */ }
  }
  return null;
}

function fromConfigFile(file, phpBin) {
  var probe = path.join(__dirname, '..', 'config-probe.php');
  var r = cp.spawnSync(phpBin, [probe, file], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true, maxBuffer: 1 << 20 });
  if (r.error) return { error: 'php could not be started (' + r.error.code + ')' };
  var parsed = null;
  try { parsed = JSON.parse(r.stdout); } catch (e) { /* below */ }
  if (!parsed || parsed.ok !== true) return { error: parsed && parsed.error ? parsed.error : 'the config probe failed (exit ' + r.status + ')' };
  return { url: parsed.url, serviceKey: parsed.service_key, appEnv: parsed.app_env || 'production', allow: parsed.allow || '', schema: parsed.schema || '' };
}

/**
 * @returns {{source:string, url:string, serviceKey:string, appEnv:string, allow:string, schema:string, configPath:(string|null)}|{error:string}}
 */
function load(opts) {
  var env = opts.env || process.env, phpBin = opts.php || env.PHP_BIN || 'php';
  var useEnv = !opts.config && env.E2E_SUPABASE_URL && env.E2E_SERVICE_KEY && env.E2E_ANON_KEY;
  var res;
  if (useEnv) {
    res = { source: 'environment', url: env.E2E_SUPABASE_URL, serviceKey: env.E2E_SERVICE_KEY, appEnv: env.E2E_APP_ENV || 'production',
            allow: env.E2E_ALLOW || '', schema: env.E2E_SCHEMA || '', configPath: null, anonKey: env.E2E_ANON_KEY };
  } else {
    var file = findConfig(opts.config, env);
    if (!file) return { error: 'no estimator-config.php found (use --config <path>, ESTIMATOR_CONFIG, or the E2E_* environment variables)' };
    var p = fromConfigFile(file, phpBin);
    if (p.error) return { error: p.error };
    res = { source: 'config file', url: p.url, serviceKey: p.serviceKey, appEnv: p.appEnv, allow: p.allow, schema: p.schema, configPath: file };
  }
  out.hide(res.serviceKey);
  if (res.anonKey) out.hide(res.anonKey);
  return res;
}

module.exports = { load: load, findConfig: findConfig, REPO: REPO };
