const H=require('./tests/lib-srv-env.js'), L=require('./tests/lib-mock.js');
(async function(){
  const m=await L.startMock(); H.setBase(m.url);
  const E=H.serverEnv();
  await H.signIn(E,'manager');
  await H.shim(E);
  await new Promise(r=>setTimeout(r,800));
  console.log(E.run('typeof SrvSales.dash'), E.run('JSON.stringify(SrvSales.dash)'), E.toasts(), E.run('Store.loaders()'));
  console.log(JSON.stringify((await (await fetch(m.url+'/api/_mock/log')).json()).slice(-12)));
  await m.close(); process.exit(0);
})();
