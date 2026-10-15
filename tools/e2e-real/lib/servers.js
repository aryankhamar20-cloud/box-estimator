'use strict';
/*
 * Starts the REAL PHP API (php -S) on free 127.0.0.1 ports, as children of this process, and stops exactly those children.
 * php -S is single threaded and PHP_CLI_SERVER_WORKERS does not exist on Windows, so true parallelism (the 3-session numbering
 * test) uses SEVERAL servers, each with its own port, all on the same config file and the same session folder.
 * It never kills anything it did not start (it keeps the child handles; no taskkill by name).
 */
var cp = require('child_process'), net = require('net'), fs = require('fs'), os = require('os'), path = require('path');

function freePort() {
  return new Promise(function (resolve, reject) {
    var s = net.createServer();
    s.on('error', reject);
    s.listen(0, '127.0.0.1', function () { var p = s.address().port; s.close(function () { resolve(p); }); });
  });
}

function waitFor(port, ms) {
  var t0 = Date.now();
  return new Promise(function (resolve, reject) {
    (function tryOnce() {
      var c = net.connect(port, '127.0.0.1');
      c.on('connect', function () { c.destroy(); resolve(); });
      c.on('error', function () {
        c.destroy();
        if (Date.now() - t0 > ms) reject(new Error('the PHP server on port ' + port + ' did not start'));
        else setTimeout(tryOnce, 100);
      });
    })();
  });
}

/**
 * @param {{php:string, apiDir:string, configPath:string, tmp:string, env:(object|undefined)}} o  (env: extra variables, e.g. SESSION_IDLE_MINUTES)
 * @returns {Promise<{base:string, port:number, pid:number, stop:function}>}
 */
async function startApi(o) {
  var port = await freePort();
  fs.mkdirSync(path.join(o.tmp, 'sessions'), { recursive: true });
  var args = ['-S', '127.0.0.1:' + port, '-t', o.apiDir,
    '-d', 'display_errors=0', '-d', 'log_errors=1', '-d', 'error_log=' + path.join(o.tmp, 'api-error.log'),
    '-d', 'session.save_path=' + path.join(o.tmp, 'sessions'), '-d', 'upload_max_filesize=6M', '-d', 'post_max_size=7M', '-d', 'memory_limit=256M'];
  var env = Object.assign({}, process.env, o.env || {});
  if (o.configPath) env.ESTIMATOR_CONFIG = o.configPath;
  var child = cp.spawn(o.php, args, { env: env, stdio: ['ignore', 'ignore', 'ignore'], windowsHide: true });
  var dead = null;
  child.on('exit', function (code) { dead = 'exited with ' + code; });
  child.on('error', function (e) { dead = String(e.code || e.message); });
  try {
    await waitFor(port, 15000);
    if (dead) throw new Error('php ' + dead);
  } catch (e) {
    try { child.kill(); } catch (x) { /* already gone */ }
    throw e;
  }
  return { base: 'http://127.0.0.1:' + port, port: port, pid: child.pid, stop: function () { try { child.kill(); } catch (e) { /* gone */ } } };
}

function tmpDir() {
  var d = path.join(os.tmpdir(), 'e2e-real-' + process.pid + '-' + Math.random().toString(16).slice(2, 8));
  fs.mkdirSync(d, { recursive: true });
  return d;
}

function rmTmp(d) {
  // only a folder this process created (its name carries our pid)
  if (d && path.basename(d).indexOf('e2e-real-' + process.pid + '-') === 0) { try { fs.rmSync(d, { recursive: true, force: true }); } catch (e) { /* left to the OS temp cleaner */ } }
}

module.exports = { startApi: startApi, freePort: freePort, tmpDir: tmpDir, rmTmp: rmTmp };
