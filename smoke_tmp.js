const H=require('./tests/lib-srv-env.js'), L=require('./tests/lib-mock.js');
(async function(){
  const m=await L.startMock(); H.setBase(m.url);
  async function br(who){ const E=H.serverEnv(); await H.signIn(E,who); await H.shim(E); await H.waitFor(function(){return E.run('SrvSales.dash')}, 'loaded'); E.run('go=function(){}'); return E; }
  const E=await br('manager');
  E.run('newQuote(true); s1AddBom(1); BLD.customer="X"');
  E.run('saveQuote()'); await H.waitFor(()=>E.run('BLD._origId'),'saved');
  const E2=await br('admin');
  console.log(E2.run('DB.quotes.length'), E2.run('CURRENT_USER.role'));
  E2.run('editQ(1)'); await H.sleep(500);
  console.log(E2.run('BLD._origId'), E2.toasts(), E2.run('typeof _canEditQuote'), E2.run('_canEditQuote(DB.quotes[0])'));
  console.log(JSON.stringify(E2.bodies.slice(-3).map(b=>[b.url,b.text.slice(0,100)])));
  await m.close(); process.exit(0);
})().catch(e=>{console.error(e);process.exit(1);});
