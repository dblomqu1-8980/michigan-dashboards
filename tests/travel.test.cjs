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

const fs=require('node:fs');
for(const name of ['906','upnorth']){
 const root=path.join(__dirname,'../sites',name);
 const {region:r}=require(root+'/api/_feeds'),pages=require(root+'/api/_pages');
 const file=p=>fs.readFileSync(path.join(root,p),'utf8');
 test(name+' links only the county pilot, with locally calculated times, no dependence on weather and explicit DNR links',async()=>{
   const rewrites=JSON.parse(file('vercel.json')).rewrites;
   assert.equal(r.pilot.length,r.up?3:2);
   for(const county of r.pilot){
     const c=r.countyPoints.find(c=>c.name===county);
     const slug=pages.slug(county),url='/hunting/'+slug+'.html';
     assert.equal(rewrites.find(x=>x.source===url).destination,'/api/dashboard?view=county&county='+slug);
     for(const text of [file('sitemap.xml'),file('hunting.html'),pages.render('outdoors',r.defaultTown,{})])assert.ok(text.includes(url));
     const html=pages.render('county',r.defaultTown,{},c);
     assert.ok(html.includes('<link rel="canonical" href="https://'+r.domain+url+'">'));
     assert.ok(html.includes('<h1>'+county+' County hunting hours</h1>'));
     assert.match(html,c.ct?/AM C[SD]T/:/AM E[SD]T/);
     assert.equal((html.match(/class="sun-span"/g)||[]).length,2);
     assert.match(html,/Confirm legal hours/);assert.match(html,/433ed2c/);
     assert.doesNotMatch(html,/undefined|NaN|Invalid Date|season is open/i);
     assert.ok(html.includes('county='+encodeURIComponent(county)+'#access'));
   }
   const res={status(code){this.code=code;return this},send(data){this.data=data;return this}};
   await require(root+'/api/dashboard')({query:{view:'county',county:'missing'}},res);
   assert.equal(res.code,404);
 });
 test(name+' guide navigation, disclosure sections and official signup destinations',()=>{
   for (const guide of ['hunting','aurora','snowmobiling','fall','ski','privacy']){
    const src=file(guide+'.html');
    assert.ok(src.includes(pages.header('outdoors',r.defaultTown)));
    assert.match(src,/\/guides\.css/);
   }
   const hunt=file('hunting.html');
   assert.ok(hunt.indexOf('id="lt-open"')<hunt.indexOf('<details class="hunt-fold"'));
   assert.ok((hunt.match(/<details class="hunt-fold"/g)||[]).length>=10);
   assert.match(hunt,/433ed2c/);
   assert.match(hunt,/\/sun.js/);
   const home=pages.render('today',r.defaultTown,{});
   for(const url of ['/bridge.html#alerts','/aurora.html#alerts','https://www.weather.gov/subscribe/'])assert.ok(home.includes(url));
 });
}
