const test=require('node:test');
const assert=require('node:assert/strict');
const plan=require('../sites/906/viewing');
const api=require('../sites/906/api/viewing');
const {sky,levels,sun}=api.parsers;
const {towns}=require('../sites/906/api/_region.json');
const hour=3600000;
const h=n=>n*hour;
const data={
  sun:[[-h(6),0],[h(8),h(24)],[h(32),h(48)],[h(56),h(72)]],
  kp:[[0,h(3),5],[h(3),h(6),7],[h(6),h(9),4]],
  clouds:{periods:[[0,h(2),20],[h(2),h(3),35],[h(3),h(7),85]]}
};
const opts={kp:5,cloud:55,drive:15};

test('906 picks overlapping clear hours in darkness and merges neighboring cloud periods',()=>{
  const a=plan(data,opts,0);
  assert.equal(a.covered,true);
  assert.equal(a.peak,7);
  assert.deepEqual(a.best,{start:h(1),end:h(3),kp:5,low:20,cloud:35,ok:true});
  assert.equal(a.windows.at(-1).end,h(7));
  assert.equal(plan(data,{...opts,cloud:90},0).best.kp,7);
});
test('906 reserves drive, setup and ten minutes for viewing',()=>{
  assert.ok(plan(data,opts,h(2.5)).best);
  assert.equal(plan(data,opts,h(2.5)+1).best,undefined);
  assert.equal(plan(data,{...opts,drive:105},h(1.1)).best,undefined);
});
test('906 handles missing coverage without assuming a clear sky or quiet night',()=>{
  for(const d of [{...data,clouds:null},{...data,kp:[]},{...data,clouds:{periods:[[h(4),h(6),85]]}}]){
    const a=plan(d,opts,0);
    assert.equal(a.best,undefined);
    assert.equal(a.covered,false);
  }
});
test('906 shows four upcoming light windows without inventing ships or weather',()=>{
  const a=plan({...data,clouds:null},{...opts,ship:true},h(9));
  assert.equal(a.length,4);
  assert.equal(a[0].title,'Sunset');
  assert.equal(a[0].leave,h(23.5)-20*60000);
  assert.equal(a[0].cloud,null);
});
test('906 checks NWS freshness, percent and duration',()=>{
  const p={updateTime:'1970-01-01T00:00Z',skyCover:{values:[30,null,101].map(value=>({value,validTime:'1970-01-01T00:00:00+00:00/P1DT1H30M'}))}};
  assert.deepEqual(sky({properties:p},0).periods,[[0,h(25.5),30]]);
  assert.equal(sky({properties:p},h(24)),null);
  assert.equal(sky(null,0),null);
});
test('906 rejects stale NOAA data and handles UTC timestamps',()=>{
  const rows=[{time_tag:'1970-01-01T00:00:00',observed:'observed',kp:1},{time_tag:'1970-01-01T03:00:00Z',observed:'predicted',kp:5}];
  assert.deepEqual(levels(rows,h(2)),[[h(3),h(6),5]]);
  assert.deepEqual(levels(rows.slice(1),h(2)),[]);
  assert.deepEqual(levels(rows,h(7)),[]);
});
test('906 uses the destination calendar day on either side of the time zone boundary',()=>{
  const now=Date.parse('2027-01-02T05:30Z');
  for(const t of Object.values(towns)){
    const rise=sun(t,now)[1][0];
    assert.equal(new Date(rise).getUTCDate(),t.zone==='America/Chicago'?1:2);
  }
});
test('906 rejects unknown and inherited town keys',async()=>{
  for(const town of ['toString','__proto__','mars',['marquette']]){
    let code;
    await api({query:{town}},{status(c){code=c;return this},json(){}});
    assert.equal(code,400);
  }
});
test('906 planner links stay confined to the Upper Peninsula',()=>{
  for(const site of ['906','upnorth']){
    const pages=require('../sites/'+site+'/api/_pages');
    for(const view of ['today','boats','outdoors']){
      assert.equal(pages.render(view,require('../sites/'+site+'/api/_region.json').defaultTown,{}).includes('worth-getting-up.html'),site==='906');
    }
  }
});
