'use strict';
/* Box Estimator mock API helper: a small multipart/form-data reader (DEV TOOL, never shipped).
 *   parse(buffer, contentType) -> { fields: { name: 'text' }, files: { name: { filename, type, size, data: Buffer } } }  or null when not multipart
 * Only what the API contract uses: text fields and file fields (settings/logo, customer documents). No nesting, no encodings. */
function parse(buf, contentType) {
  var m = /^multipart\/form-data;\s*boundary=(?:"([^"]+)"|([^;\s]+))/i.exec(String(contentType || ''));
  if (!m) return null;
  var boundary = Buffer.from('--' + (m[1] || m[2]));
  var out = { fields: {}, files: {} };
  var pos = buf.indexOf(boundary);
  while (pos >= 0) {
    var start = pos + boundary.length;
    if (buf[start] === 0x2d && buf[start + 1] === 0x2d) break;               // closing boundary
    if (buf[start] === 0x0d) start += 2;                                      // CRLF after the boundary
    var next = buf.indexOf(boundary, start);
    if (next < 0) break;
    var part = buf.slice(start, next - 2);                                    // drop the CRLF before the next boundary
    var split = part.indexOf(Buffer.from('\r\n\r\n'));
    if (split >= 0) {
      var head = part.slice(0, split).toString('utf8'), body = part.slice(split + 4);
      var name = /name="([^"]*)"/i.exec(head), fn = /filename="([^"]*)"/i.exec(head), ct = /content-type:\s*([^\r\n;]+)/i.exec(head);
      if (name) {
        if (fn) out.files[name[1]] = { filename: fn[1], type: ct ? ct[1].trim().toLowerCase() : '', size: body.length, data: body };
        else out.fields[name[1]] = body.toString('utf8');
      }
    }
    pos = next;
  }
  return out;
}
module.exports = { parse: parse };
