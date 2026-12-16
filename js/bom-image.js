/* bom-image.js - the ONE cover image of a BOM (owner 2026-12-16): the picture is made small HERE, in the browser, before it is kept or uploaded.
   At most 800 px on the long side, WebP (JPEG where the browser cannot write WebP), quality and then size lowered until the file is at most 150 KB.
   A photo is turned the right way up (its orientation tag is applied while it is decoded). The server checks type and size again. */
(function (root) {
  'use strict';
  var BI = {
    MAX_SIDE: 800, MIN_SIDE: 160, TARGET_BYTES: 150 * 1024, MAX_INPUT_BYTES: 25 * 1048576,
    QUALITIES: [0.85, 0.75, 0.65, 0.55, 0.45]
  };
  var INPUT_TYPES = { 'image/png': 1, 'image/jpeg': 1, 'image/webp': 1 };
  var NOT_A_PICTURE = 'That file is not a picture. Choose a PNG, JPEG or WebP image.';

  /* why this file cannot be used, or '' */
  BI.problem = function (file) {
    if (!file) return 'Choose a picture.';
    if (!INPUT_TYPES[String(file.type || '').toLowerCase()]) return NOT_A_PICTURE;
    if (!(file.size > 0)) return NOT_A_PICTURE;
    if (file.size > BI.MAX_INPUT_BYTES) return 'That picture is larger than 25 MB. Use a smaller one.';
    return '';
  };

  /* width x height inside a square of `max`, same shape, never enlarged */
  BI.fit = function (w, h, max) {
    var k = Math.min(1, max / Math.max(w, h));
    return { w: Math.max(1, Math.round(w * k)), h: Math.max(1, Math.round(h * k)) };
  };

  /* encode(w, h, quality) -> Promise of {size}. The first result within TARGET_BYTES wins: quality goes down first, then the pixels. */
  BI.shrink = function (encode, width, height) {
    function attempt(side, qi) {
      var d = BI.fit(width, height, side);
      return encode(d.w, d.h, BI.QUALITIES[qi]).then(function (blob) {
        if (!blob) throw new Error('This browser could not prepare the picture.');
        if (blob.size <= BI.TARGET_BYTES) return { blob: blob, w: d.w, h: d.h };
        if (qi + 1 < BI.QUALITIES.length) return attempt(side, qi + 1);
        var smaller = Math.round(Math.max(d.w, d.h) * 0.8);
        if (smaller < BI.MIN_SIDE) throw new Error('That picture could not be made small enough. Choose another one.');
        return attempt(smaller, 0);
      });
    }
    return attempt(BI.MAX_SIDE, 0);
  };

  /* file -> {source, width, height, close()}, turned the right way up */
  function decode(file) {
    function viaImg() {
      return new Promise(function (resolve, reject) {
        var url = URL.createObjectURL(file), img = new Image();
        img.onload = function () {
          if (!(img.naturalWidth > 0 && img.naturalHeight > 0)) { URL.revokeObjectURL(url); reject(new Error(NOT_A_PICTURE)); return; }
          resolve({ source: img, width: img.naturalWidth, height: img.naturalHeight, close: function () { URL.revokeObjectURL(url); } });
        };
        img.onerror = function () { URL.revokeObjectURL(url); reject(new Error(NOT_A_PICTURE)); };
        img.src = url;
      });
    }
    if (typeof createImageBitmap !== 'function') return viaImg();
    return createImageBitmap(file, { imageOrientation: 'from-image' }).then(function (b) {
      return { source: b, width: b.width, height: b.height, close: function () { if (b.close) b.close(); } };
    }, viaImg);
  }

  /* an encoder over one decoded picture: WebP first, JPEG (white background) when the browser cannot write WebP */
  function canvasEncoder(source) {
    var type = 'image/webp';
    function draw(w, h, quality) {
      return new Promise(function (resolve) {
        var c = document.createElement('canvas'); c.width = w; c.height = h;
        var x = c.getContext('2d');
        if (type === 'image/jpeg') { x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); }
        x.imageSmoothingQuality = 'high';
        x.drawImage(source, 0, 0, w, h);
        c.toBlob(resolve, type, quality);
      });
    }
    return function (w, h, quality) {
      return draw(w, h, quality).then(function (blob) {
        if (type === 'image/webp' && (!blob || blob.type !== 'image/webp')) { type = 'image/jpeg'; return draw(w, h, quality); }
        return blob;
      });
    };
  }

  /* the chosen file -> {blob, w, h}; rejects with a sentence for the person */
  BI.compress = function (file) {
    var bad = BI.problem(file);
    if (bad) return Promise.reject(new Error(bad));
    return decode(file).then(function (pic) {
      return BI.shrink(canvasEncoder(pic.source), pic.width, pic.height).then(
        function (out) { pic.close(); return out; },
        function (e) { pic.close(); throw e; });
    });
  };

  BI.toDataUrl = function (blob) {
    return new Promise(function (resolve, reject) {
      var r = new FileReader();
      r.onload = function () { resolve(String(r.result)); };
      r.onerror = function () { reject(new Error('The picture could not be read.')); };
      r.readAsDataURL(blob);
    });
  };

  /* what may be kept in a record of this browser (demo mode, backups): a small base64 WebP / JPEG / PNG, never a link and never SVG */
  BI.validDataUrl = function (s) {
    return typeof s === 'string' && s.length <= 280000 && /^data:image\/(webp|jpeg|png);base64,[A-Za-z0-9+\/]+={0,2}$/.test(s);
  };

  root.BomImage = BI;
  if (typeof module !== 'undefined' && module.exports) module.exports = BI;
})(typeof window !== 'undefined' ? window : globalThis);
