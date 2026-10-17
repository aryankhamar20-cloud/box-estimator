/* GIF ch2-name-menu-and-password: the name menu, the Change password window (opened and cancelled), Sign out.
   node tools/mock-api.js 8842   then   set APP_URL=http://127.0.0.1:8842/?api=1 & node tools/gifs/scenarios/ch2-name-menu-and-password.js */
const U = require('./_util-rec3');
const X = require('./_util-rec1');
(async () => {
  const { page, r, errors, close } = await U.start('ch2-name-menu-and-password', { as: 'admin' });
  try {
    await r.caption('Step 1: your name is the round button with your initials at the top right');
    await r.hold(1800);
    await r.caption('Step 2: click it. The menu shows your name, your role and your e-mail');
    await r.click('.hd-user-chip', { hold: 2400 });
    await r.caption('Step 3: Demo & instructions, Documentation, Shortcuts and the Command palette help you find your way');
    await r.hover(await U.visible(page, '#menuManual'), 1800);
    await r.caption('Step 4: My company and Preferences are for the Admin only (a Manager or User does not see them)');
    await r.hover(await U.visible(page, '#user-menu .dropdown-item[onclick*="profile"]'), 2000);
    await r.caption('Step 5: Change password opens a small window');
    await r.clickText('Change password', { scope: '#user-menu', hold: 900 });
    await U.waitFor(page, '#cp-cur');
    await r.caption('Step 6: it asks for your Current password, a New password and the new one again');
    await r.hold(2600);
    await r.caption('Step 7: the (i) next to New password explains the rule: at least 8 characters. Nothing is saved yet');
    await r.hover(await X.infoIcon(page, 'New password', '#mo'), 2400);
    await r.caption('Step 8: press Discard to close the window without changing anything (Save would change it)');
    await U.clickIn(r, '#mo-f', 'Discard', { hold: 900 });
    await r.caption('Step 9: Sign out is the last item. Always use it on a shared computer');
    await r.click('.hd-user-chip', { hold: 1200 });
    await r.hover(await U.visible(page, '#user-menu .dropdown-item[onclick*="userLogout"]'), 1600);
    await r.clickText('Sign out', { scope: '#user-menu', wait: 1800, hold: 900 });
    await U.waitFor(page, '#sl-email');
    await r.caption('Step 10: you are back at the sign-in screen');
    await r.hold(2400);
    await U.finish(r, errors, close);
  } catch (e) { await close(); throw e; }
})().catch(e => { console.error(e); process.exit(1); });
