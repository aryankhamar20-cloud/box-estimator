#!/usr/bin/env node
/* Mutation proof for the users/companies rules: each mutation breaks one rule (server or screen) and tests/users-ui.test.js must FAIL; the file is restored after every run.
   node tests/users-mutation.js */
var fs=require('fs'), cp=require('child_process');
var muts=[
 ['1 last admin (server rule removed)','tools/mock/users.js',"if (losesAdmin && activeAdmins.length <= 1) throw","if (false) throw"],
 ['2 self-demotion (server rule removed)','tools/mock/users.js',"if (u.id === me.id && newRole !== u.role) throw","if (false) throw"],
 ['2b self-deactivation (server rule removed)','tools/mock/users.js',"if (u.id === me.id && newActive === false) throw","if (false) throw"],
 ['3 role guard (GET users open to any signed-in user)','tools/mock/users.js',"route('GET', 'users', function (c) { needAdmin(c);","route('GET', 'users', function (c) { api.needUser(c);"],
 ['3b role guard (company create open to managers)','tools/mock/companies.js',"route('POST', 'companies', function (c) {\n    needAdmin(c);","route('POST', 'companies', function (c) {\n    needUser(c);"],
 ['3c role guard UI (serverAddUser without the permission check)','js/session.js',"if (!serverMode() || !_userCan('manage_users')) return;\n    scrubSecret();\n    var pw","if (!serverMode()) return;\n    scrubSecret();\n    var pw"],
 ['4 membership scoping (switch to any company)','tools/mock-api.js',"return !!c && c.is_active && (u.role === 'admin' || u.companies.indexOf(id) >= 0);","return !!c && c.is_active;"],
 ['4b membership scoping (company list shows all)','tools/mock-api.js',"filter(function (c) { return u.role === 'admin' ? true : u.companies.indexOf(c.id) >= 0; })","filter(function (c) { return true; })"],
 ['5 UI mirror: role select not locked for yourself','js/session.js',"var lockRole = self || sole;","var lockRole = false;"],
 ['6 password scrub on close removed','js/session.js',"    if (!scrubOnClose) return;\n    scrubOnClose = false;","    return;"]
];
muts.forEach(function(m){
  var orig=fs.readFileSync(m[1],'utf8');
  if(orig.indexOf(m[2])<0){ console.log('MUTATION NOT APPLICABLE: '+m[0]); return; }
  fs.writeFileSync(m[1], orig.replace(m[2],function(){return m[3];}));
  var out='';
  try { out=cp.execSync('node tests/users-ui.test.js 2>&1',{encoding:'utf8',timeout:200000}); } catch(e){ out=(e.stdout||'')+''; }
  fs.writeFileSync(m[1], orig);
  var line=out.split('\n').filter(function(l){return /passed/.test(l)})[0]||out.slice(0,200);
  console.log(m[0]+' -> '+line.trim()); 
  out.split('\n').filter(function(l){return /^  FAIL/.test(l)}).forEach(function(l){console.log('     '+l.slice(0,150));});
});
