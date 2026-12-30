const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
const {execFileSync}=require('node:child_process');
test('both builds match shared sources',()=>execFileSync(process.execPath,[path.join(__dirname,'../tools/sync-sites.cjs'),'--check']));
for(const name of ['906','upnorth']){
 const site=path.join(__dirname,'../sites',name);
 const api=require(site+'/api/_feeds'),pages=require(site+'/api/_pages'),r=api.region;
 const {tonightET}=require(site+'/night'),sun=require(site+'/sun');
 const town=r.towns[r.defaultTown];
 test(name+' emits short, readable pages including when all sources fail',()=>{
  for(const view of Object.keys(pages.titles)){
   const html=pages.render(view,r.defaultTown,{});
   assert.match(html,/<title>/);assert.match(html,/<h1>/);
   assert.doesNotMatch(html,/undefined|\bNaN\b|AvantLink|WaterWatch|Solar Wind Bz|Gas Prices|This Weekend|<[^>]+>LIVE</i);
   assert.equal(html.match(/<nav aria-label="Main">([\s\S]*?)<\/nav>/)[1].split('</a>').length,6);
  }
 });
 test(name+' handles real status headings, failures and restrictions first',()=>{
  const parse=require(site+'/bridge');
  const classify=s=>parse('<h2>Status:</h2><h3>'+s+'</h3><div>Wednesday, Dec 30 - 12:59 PM</div>').level;
  for(const [label,level] of Object.entries({'All Clear, Have a Pleasant Trip!':'clear','All Clear, bridge closed':'danger','Partial Closure':'warning','Escort Required':'warning','Open with restrictions':'caution','All clear, high wind watch':'caution','All Clearing':'unknown','Status unavailable':'unknown'}))assert.equal(classify(label),level);
  assert.equal(api.parseBridge({data:[{content:{rendered:'Status: All Clear Monday, Jan 4 - 12:01 AM'}}]}),null);
  assert.equal(api.parseBridge(null),null);
 });
 test(name+' evaluates the same Eastern night across midnight and daylight changes',()=>{
  assert.equal(tonightET(new Date('2026-12-31T01:00Z')).evening,'2026-12-30');
  assert.equal(tonightET(new Date('2026-12-31T10:59Z')).evening,'2026-12-30');
  assert.equal(tonightET(new Date('2026-12-31T11:00Z')).evening,'2026-12-31');
  for(const [date,hours] of [['2026-03-08',11],['2026-11-01',13]]){
   const {start,end}=tonightET(new Date(date+'T02:00Z')).kp;
   assert.equal((end-start)/3600000,hours);
  }
 });
 test(name+' calculates local daylight for every county without a weather response',()=>{
  for(const c of r.countyPoints){
   const {sunrise,sunset}=sun(new Date('2026-12-30T00:00Z'),c.lat,c.lon);
   assert.equal(api.calendar(sunrise,c.ct?'America/Chicago':'America/Detroit'),'2026-12-30');
   assert.ok((sunset-sunrise)/3600000>8&&(sunset-sunrise)/3600000<10);
  }
 });
 test(name+' validates road geography, stale data, snow measurement times and escaping',()=>{
  const now=new Date().toISOString();
  const input={region:r.region,ok:true,incidents:[],construction:[],updated:now};
  assert.deepEqual(api.roads(input).items,[]);
  assert.equal(api.roads({...input,region:'wrong'}),null);
  assert.equal(api.roads({...input,updated:'2000-01-01'}),null);
  const row={route:'M-1',description:'<script>oops</script> total closure',county:'Emmet'};
  const roads=api.roads({...input,incidents:[row]});
  const html=pages.render('roads',r.defaultTown,{roads});
  assert.match(html,/&lt;script&gt;/);assert.doesNotMatch(html,/<script>oops/);
  const report={geometry:{coordinates:[town.lon,town.lat]},properties:{location:town.name,state:'MI',amount:'0.1',valid_time:Date.now()/1000-1800}};
  const snow=api.snowReports({generation_time:now,features:[report,{...report,properties:{...report.properties,valid_time:1}}]},town);
  assert.equal(snow.items.length,1);
  assert.equal(api.snowReports(null,town),null);
  assert.equal(pages.sortedCams(town).length,r.up?13:51);
 });
}
