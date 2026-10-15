'use strict';
/*
 * Everything the harness prints goes through here. Secrets (the service key, the generated passwords, session cookies,
 * CSRF tokens) are registered once and replaced by [hidden] in every line, in console output and in anything written to
 * stdout/stderr by any other module, as a net under the discipline of never printing them in the first place.
 */
var hidden = [];                 // strings to blank out (kept in memory only)

function hide(s) {
  if (typeof s !== 'string' || s.length < 6) return;
  if (hidden.indexOf(s) < 0) hidden.push(s);
}

function redact(text) {
  var out = String(text);
  for (var i = 0; i < hidden.length; i++) {
    if (out.indexOf(hidden[i]) >= 0) out = out.split(hidden[i]).join('[hidden]');
  }
  return out;
}

var patched = false;
/** Wraps process.stdout.write / stderr.write so nothing can bypass the redaction. */
function install() {
  if (patched) return;
  patched = true;
  [process.stdout, process.stderr].forEach(function (stream) {
    var orig = stream.write.bind(stream);
    stream.write = function (chunk, enc, cb) {
      if (typeof chunk === 'string') chunk = redact(chunk);
      else if (chunk && chunk.length) chunk = Buffer.from(redact(chunk.toString('utf8')), 'utf8');
      return orig(chunk, enc, cb);
    };
  });
}

function line(s) { process.stdout.write(redact(s === undefined ? '' : s) + '\n'); }
function warn(s) { process.stderr.write(redact(s) + '\n'); }

module.exports = { hide: hide, redact: redact, install: install, line: line, warn: warn };
