const test=require('node:test'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const watch=require('../sites/906/api/_watch'),settings=require('../sites/906/api/watch');
const {matches,preferences,quiet}=require('../sites/906/api/_matches');
const check=require('../sites/906/api/watch-check');
const m=60000,now=Date.parse('2027-01-02T04:30Z');
const p={aurora:true,ship:true,photoOnly:true,quiet:false,town:'ironwood',kp:5,cloud:50,skyDrive:15,shipDrive:15,lead:10,start:1320,end:360,zone:'America/Detroit'};
function data(){
  const t=n=>now+n*m;
  const d={key:'ironwood',name:'Ironwood',checked:now,zone:'America/Chicago',
    sun:[[-1200,-500],[400,1000],[1800,2220],[2600,3200]].map(a=>a.map(t)),
    kp:[[t(30),t(120),6]],clouds:{updated:now,periods:[[now,t(150),40]]}};
  const mq={...d,key:'marquette',zone:'America/Detroit',sun:[[-1200,-500],[30,650],[1400,2000],[2800,3500]].map(a=>a.map(t))};
  return {weather:{ironwood:d,marquette:mq},fleet:{available:9,checked:now,ships:[{name:'TEST CARGO',declared:true,eligible:true,eta:t(30),at:now,method:'crew'}]}};
}
test('both opt-ins match independently with local times, notice and setup',()=>{
  const a=matches(p,data(),now);
  assert.equal(a.length,2);assert.match(a[0].body,/10:40 PM CST/);assert.match(a[1].body,/11:40 PM EST/);
  assert.deepEqual(matches({...p,lead:5},data(),now),[]);
  assert.equal(matches({...p,aurora:false},data(),now)[0].type,'freighters');
  assert.equal(matches({...p,ship:false},data(),now)[0].type,'aurora');
  assert.equal(matches({...p,shipDrive:45,skyDrive:180},data(),now).length,0);
});
test('preferences limit ranges, towns, time zones, opt-ins and quiet hours',()=>{
  assert.deepEqual(preferences({...p,ignored:'x'}),p);
  for(const invalid of [{aurora:false,ship:false},{kp:NaN},{lead:1},{town:'toString'},{quiet:true,end:p.start},{zone:'GMT'},{cloud:-1},{shipDrive:300}])
    assert.equal(preferences({...p,...invalid}),null);
  assert.equal(matches({...p,quiet:true},data(),now).length,0);
  assert.equal(quiet({...p,quiet:true},Date.parse('2027-01-02T11:00Z')),false);
  assert.equal(quiet({...p,quiet:true,start:1380,zone:'America/Chicago'},now),false);
  assert.equal(quiet({...p,quiet:true,start:600,end:800},Date.parse('2027-01-02T17:00Z')),true);
});
test('cloudy, weak, missing and stale forecasts never trigger a sky alert',()=>{
  const only={...p,ship:false};
  for(const change of [{kp:[]},{clouds:null},{checked:now-16*m},{kp:[[now,now+4*m,8]]},{clouds:{updated:now-1450*m,periods:[[now,now+100*m,0]]}}]){
    const d=data();Object.assign(d.weather.ironwood,change);assert.deepEqual(matches(only,d,now),[]);
  }
  for(const override of [{cloud:25},{kp:7}])assert.deepEqual(matches({...only,...override},data(),now),[]);
});
test('photo window is optional, recent unambiguous AIS is required for all ship alerts',()=>{
  const only={...p,aurora:false},d=data();
  d.weather.marquette.sun[1][0]+=90*m;
  assert.deepEqual(matches(only,d,now),[]);
  assert.equal(matches({...only,photoOnly:false},d,now).length,1);
  for(const x of [{near:true},{eligible:false},{at:now-16*m},{declared:false},{eta:now+10*m}]){
    const q=data();Object.assign(q.fleet.ships[0],x);assert.deepEqual(matches(only,q,now),[]);
  }
  d.fleet.checked-=6*m;assert.deepEqual(matches({...only,photoOnly:false},d,now),[]);
});
test('overlapping checks reserve once per ship and night, age out subscriptions',()=>{
  const s={devices:{one:{updated:now,prefs:p,sent:{}},old:{updated:now-366*24*60*m,prefs:p,sent:{}}}};
  assert.equal(check.reserve(s,data(),now).length,2);
  assert.equal(check.reserve(s,data(),now+5*m).length,0);
  assert.equal(s.devices.old,undefined);
  assert.deepEqual(s.monitor,{checked:now+5*m,ais:true,aurora:true});
});
function subscription(){
  const pair=crypto.createECDH('prime256v1');pair.generateKeys();
  return {endpoint:'https://web.push.apple.com/example-test-token',keys:{auth:crypto.randomBytes(16).toString('base64url'),p256dh:pair.getPublicKey().toString('base64url')}};
}
test('subscription validation restricts destinations and validates browser key shape',()=>{
  const sub=subscription();
  assert.ok(watch.device(sub));
  for(const endpoint of ['http://fcm.googleapis.com/foo/foo','https://example.org/push/abcdef','https://web.push.apple.com.example.org/test/token'])
    assert.ok(!watch.device({...sub,endpoint}));
  assert.ok(!watch.device({...sub,keys:{}}));
});
test('private settings storage round trips without exposing subscriptions',()=>{
  process.env.ALERTS_STORAGE_KEY=crypto.randomBytes(32).toString('hex');
  const s={sub:subscription(),prefs:p},bytes=watch.pack(s);
  assert.equal(bytes.includes('apple.com'),false);assert.deepEqual(watch.unpack(bytes),s);
});
async function request(fn,req){
  let code;
  return fn(req,{setHeader(){},status(c){code=c;return this},json(body){return {code,body}}});
}
test('device management, isolated reads, same-origin check, test cooldown and opt out',async t=>{
  const s={devices:{},monitor:null},sub=subscription();
  t.mock.method(watch,'ready',()=>true);t.mock.method(watch,'read',async()=>({state:s}));
  t.mock.method(watch,'change',async f=>f(s));t.mock.method(watch,'deliver',async()=>'accepted');
  const post=(action,subscription=sub,origin=watch.site)=>request(settings,{method:'POST',headers:{origin,'content-type':'application/json'},body:{action,subscription,prefs:p}});
  assert.equal((await post('save',sub,'https://example.org')).code,403);
  assert.equal((await post('test')).code,404);
  assert.equal((await post('save')).code,200);
  assert.equal((await post('status',subscription())).body.prefs,null);
  assert.deepEqual((await post('status')).body.prefs,p);
  assert.equal((await post('test')).code,200);assert.equal((await post('test')).code,429);
  assert.equal((await post('stop')).code,200);assert.deepEqual(s.devices,{});
  assert.equal((await request(check,{method:'GET',headers:{}})).code,401);
});
test('Soo alerts follow the saved port independently of the aurora town and use local daylight',()=>{
  const pref=preferences({...p,aurora:false,shipPort:'sault'});
  assert.equal(preferences({...p,shipPort:'ironwood'}),null);
  const d=data();
  assert.deepEqual(matches(pref,d,now),[]);
  d.fleet.sault={available:1,checked:now,ships:[{...d.fleet.ships[0],declared:false,method:'river',direction:'Upbound',name:'RIVER'}]};
  assert.deepEqual(matches(pref,d,now),[]);
  d.weather.sault={...d.weather.marquette,key:'sault'};
  d.weather.marquette=null;
  const [a]=matches(pref,d,now);
  assert.equal(a.town,'sault');assert.equal(a.type,'freighters');
  assert.match(a.title,/RIVER · Soo Locks/);assert.match(a.body,/Upbound · Estimated approach/);
  assert.deepEqual(matches({...pref,shipPort:'marquette',photoOnly:false},d,now).map(x=>x.title),['TEST CARGO · Marquette']);
  d.fleet.sault.ships[0].method='crew';
  assert.deepEqual(matches(pref,d,now),[]);
});
