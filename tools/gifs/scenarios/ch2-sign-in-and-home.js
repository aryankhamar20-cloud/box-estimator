/* GIF ch2-sign-in-and-home: sign-in screen, the Dashboard tiles and Quick Start.
   Run from the repository root:  node tools/mock-api.js 8842   then   set APP_URL=http://127.0.0.1:8842/?api=1 & node tools/gifs/scenarios/ch2-sign-in-and-home.js */
const U = require('./_util-rec3');
(async () => {
  const { page, r, errors, close } = await U.start('ch2-sign-in-and-home', { login: false });
  try {
    await r.caption('Step 1: open the Box Estimator address. This is the sign-in screen');
    await r.hold(2200);
    await r.caption('Step 2: click Email and type your work e-mail address');
    await r.type('#sl-email', 'admin@mock.test', { chunk: 5, hold: 700 });
    await r.caption('Step 3: click Password and type it. The letters show as dots');
    await r.type('#sl-pass', 'mock-admin-pass-1', { chunk: 6, hold: 900 });     /* fictional password of the mock; the field shows dots only and no caption names it */
    await r.caption('Step 4: press Sign in (or the Enter key)');
    { const c = await r.center('#sl-submit'); await r.moveTo(c.x, c.y); await r.ripple(); await page.click('#sl-submit'); }   /* press by hand so that the Step 4 caption does not stay over the Dashboard */
    await U.waitFor(page, '#o-menu');
    await r.caption('Step 5: you land on the Dashboard. The top bar has the menus, your company and your name');
    await r.hold(2600);
    await r.caption('Step 6: the tiles show quotes, pipeline value, won revenue and markup. A small (i) explains each label');
    await r.hold(2400);
    await r.caption('Step 7: scroll down to see the Quote Pipeline: Draft, Sent, Won, Lost, Invoiced');
    await U.scrollEl(r, '#qs-t', 380, { hold: 2300 });
    await r.caption('Step 8: Quick Start builds an estimate in one go. Choose a Box Template');
    await U.pick(r, '#qs-t', 'DCDB 2in2out', { hold: 1000 });
    await r.caption('Step 9: pick a Brand and a Markup %, then press Generate BOM & Start');
    await U.pick(r, '#qs-b', 'Havells', { hold: 900 });
    await r.hover(await U.visible(page, 'button[onclick*="quickStart"]'), 1900);
    await r.caption('Step 10: Recent Quotes, Price Coverage and Recent Activity are further down');
    await U.scrollEl(r, 'button[onclick*="quickStart"]', 20, { hold: 600 });
    await r.hold(2200);
    await r.caption('Step 11: the purple New Estimate button (top left) is always one click away');
    await U.scrollTo(r, 0, { hold: 500 });
    await r.hover(await U.visible(page, '.tbar button[onclick*="newQuote"], #cnt button[onclick*="newQuote"]'), 2000);
    await U.finish(r, errors, close);
  } catch (e) { await close(); throw e; }
})().catch(e => { console.error(e); process.exit(1); });
