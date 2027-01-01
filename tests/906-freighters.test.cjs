const test=require('node:test');
const assert=require('node:assert/strict');
const api=require('../sites/906/api/freighters');
const now=Date.parse('2026-12-31T22:00Z');
const ship={mmsi:366999999,name:'TEST FREIGHTER',type:70,latitude:46.58,longitude:-87.12,
  destination:'USEKP>USMQT',timestamp:new Date(now).toISOString(),speedOverGround:10,
  courseOverGround:269,navigationalStatus:0,estimatedTimeOfArrival:'01-01 00:00'};
const report=(extra={})=>api.summarize([[{...ship,...extra}]],now).ships[0];

test('AIS uses destination, UTC year rollover and Marquette position',()=>{
  const a=report();
  assert.ok(a.eligible&&a.declared&&!a.near);
  assert.equal(a.method,'crew');
  assert.equal(a.eta,Date.parse('2027-01-01T00:00Z'));
  assert.ok(a.nm>10&&a.nm<12);
  assert.equal(report({destination:'USMQT>USEKP'}),undefined);
  assert.equal(report({destination:'PRESQUE ISLE'}),undefined);
  assert.equal(report({destination:'MARQUETTE TO DULUTH'}),undefined);
  assert.ok(report({destination:'Marquette, MI'}).eligible);
  assert.ok(report({destination:'US MQT'}).eligible);
});
test('AIS filters non-cargo ships, distant passing ships, malformed and old data',()=>{
  for(const extra of [{type:52},{latitude:null},{mmsi:2},{destination:'DULUTH'},
    {timestamp:'invalid'},{timestamp:'2026-12-31T22:25Z'},{timestamp:'2026-12-31T20:25Z'}])assert.equal(report(extra),undefined);
  assert.ok(!report({timestamp:'2026-12-31T21:44Z'}).eligible);
  assert.ok(!report({longitude:-87.35,destination:'TWO HARBORS'}).eligible);
});
test('AIS near the dock never predicts another arrival or infers a berth',()=>{
  const dock=report({latitude:46.579,longitude:-87.387,speedOverGround:0,destination:'DULUTH'});
  assert.ok(dock.near&&!dock.declared&&!dock.eligible);
  assert.equal(dock.eta,null);
});
test('AIS only estimates from speed for a nearby approach with matching course and destination',()=>{
  for(const estimatedTimeOfArrival of ['00-00 24:60','12-31 22:01','12-29 16:00','12-31 24:00','01-04 12:00',null]){
    const a=report({estimatedTimeOfArrival});
    assert.equal(a.method,'speed');
    assert.ok(a.eligible&&a.eta>now+3600000&&a.eta<now+4200000);
  }
  for(const extra of [{navigationalStatus:5},{courseOverGround:null},{courseOverGround:95},{speedOverGround:0},{speedOverGround:102.3}])
    assert.ok(!report(extra).eligible);
});
test('AIS remote ETA needs a plausible voyage and cannot rely on speed alone',()=>{
  const remote={longitude:-84.82,latitude:46.71,courseOverGround:348,estimatedTimeOfArrival:'01-01 10:00'};
  assert.ok(report(remote).eligible);
  assert.ok(!report({...remote,courseOverGround:90}).eligible);
  assert.equal(report({...remote,estimatedTimeOfArrival:null}).eta,null);
});
test('AIS prefers newest report before matching destinations across overlapping areas',()=>{
  const old={...ship,timestamp:'2026-12-31T21:57Z'};
  const a=api.summarize([null,[ship],[old]],now);
  assert.equal(a.available,2);
  assert.equal(a.localOK,false);
  assert.equal(a.ships.length,1);
  assert.equal(a.ships[0].at,now);
  assert.deepEqual(api.summarize([[old],[{...ship,destination:'DULUTH'}]],now).ships,[]);
});
test('AIS distinguishes empty coverage, malformed payloads, and outages',()=>{
  assert.ok(api.summarize([[]],now).localOK);
  assert.equal(api.summarize([[]],now).localAt,null);
  assert.equal(api.summarize([null,[{}],{error:'bad'}],now).available,0);
});
test('AIS coalesces parallel refreshes, tolerates timeouts and returns only selected fields',async t=>{
  const original=global.fetch;
  t.after(()=>{global.fetch=original});
  let calls=0;
  global.fetch=async url=>{
    assert.match(url,/^https:\/\/api\.facha\.dev\/v1\/ship\/radius\/[0-9.]+\/-[0-9.]+\/30$/);
    if(++calls===1)throw Error('timeout');
    return {ok:true,json:async()=>[{...ship,timestamp:new Date().toISOString(),estimatedTimeOfArrival:null}]};
  };
  const snapshots=[];
  const read=()=>api({},{setHeader(){},status(n){assert.equal(n,200);return this},json(d){snapshots.push(d)}});
  await Promise.all([read(),read(),read()]);
  assert.equal(calls,9);
  assert.equal(snapshots.length,3);
  assert.equal(snapshots[0].available,8);
  assert.equal(snapshots[0].ships.length,1);
  assert.ok(!('mmsi' in snapshots[0].ships[0]));
});
const river={...ship,latitude:46.46306,longitude:-84.28285,courseOverGround:334.5,
  speedOverGround:6.3,destination:'TWO HARBORS',estimatedTimeOfArrival:'01-01 15:00'};
const soo=(...rows)=>api.summarize([null,null,null,null,null,null,rows],now).sault;
test('Soo estimates follow the river in both directions and ignore onward destination ETAs',()=>{
  const west={...river,mmsi:366123456,latitude:46.484,longitude:-84.58,courseOverGround:135};
  const s=soo(river,west);
  assert.equal(s.available,1);
  assert.deepEqual(s.ships.map(v=>v.direction),['Upbound','Downbound']);
  const [a,b]=s.ships;
  assert.ok(a.eligible&&b.eligible&&a.method==='river'&&b.nm>a.nm);
  assert.ok(a.eta>now+35*60000&&a.eta<now+42*60000);
  assert.ok(!('mmsi' in a)&&!('destination' in a));
  assert.equal(soo({...west,courseOverGround:310}).ships.length,0);
  assert.equal(api.summarize([[ship]],now).sault.available,0);
  assert.equal(soo().available,1);
});
test('Soo withholds predictions for stale, off-course, moored and near-lock traffic',()=>{
  for(const extra of [{courseOverGround:154.4},{courseOverGround:360},{courseOverGround:null},
    {speedOverGround:0},{navigationalStatus:5},{longitude:-84.13},{type:52},{timestamp:new Date(now-16*60000).toISOString()}])
    assert.deepEqual(soo({...river,...extra}).ships,[]);
  const near={...river,latitude:46.501,longitude:-84.355,speedOverGround:0};
  const [v]=soo({...river,timestamp:new Date(now-60000).toISOString()},near).ships;
  assert.ok(v.near&&!v.eligible&&v.eta===null);
  assert.equal(soo(ship).ships.length,0);
});
