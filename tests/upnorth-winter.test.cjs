/* Run with node --test tests/upnorth-winter.test.cjs. No network or installed packages required. */
const test=require('node:test'), assert=require('node:assert/strict'), vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const dir=path.resolve(__dirname,'../sites/upnorth');
const read=file=>fs.readFileSync(path.join(dir,file),'utf8');
const scripts=page=>[...read(page+'.html').matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/gi)].filter(m=>!m[1].includes('src='));
function fake(){
 const nodes={},element=()=>({style:{},classList:{add(){},remove(){},toggle(){}},children:[],appendChild(child){this.children.push(child)},dataset:{},setAttribute(){},addEventListener(k,f){this[k]=f}});
 const document={querySelector:()=>null,getElementById:id=>nodes[id]??=element(),createElement:element,createElementNS:element,querySelectorAll:()=>[],addEventListener(){}};
 const ctx={document,console,URL,URLSearchParams,AbortSignal,location:{search:'',href:'https://upnorthdashboard.com/'},window:{dispatchEvent(){},addEventListener(){}},setInterval(){},clearInterval(){},fetch:async()=>{throw Error('Offline')},localStorage:{getItem(){}},navigator:{}};
 vm.createContext(ctx);
 return {ctx,run:js=>vm.runInContext(js,ctx),el:document.getElementById};
}
function load(page){
 if(page==='notices'){const box=fake();box.run(read('trail-notices.js').split('if(typeof window')[0]);return box}
 const box=fake(), js=scripts(page).filter(m=>!m[1].includes('ld+json')).map(m=>m[2]).join('\n');
 box.run(js.split('(function init()')[0]);
 return box;
}
test('page scripts, structured data and assets parse',()=>{
 for(const name of fs.readdirSync(dir).filter(f=>/^(index|ski|trails|waterfalls|snowmobiling|hunting|privacy|aurora|fall)\.html$/.test(f))){
  for(const [,attrs,body] of scripts(name.slice(0,-5)))if(attrs.includes('ld+json'))JSON.parse(body);else new vm.Script(body,{filename:name});
 }
 for(const f of ['winter.js','winter-season.js','sled-weather.js','weather-source.js','harvest-map.js','goose-buddy/hero.js','api/reports.js','api/nws.js'])new vm.Script(read(f),{filename:f});
});
test('travel summary distinguishes missing data, valid zero, weather risks and complete Authority messages',()=>{
 const f=require(path.join(dir,'api/_feeds.js')),p=require(path.join(dir,'api/_pages.js'));
 const town=f.region.towns[f.region.defaultTown],at=new Date().toISOString();
 const empty=p.render('today',f.region.defaultTown,{});
 assert.match(empty,/Status unconfirmed/);assert.match(empty,/Check NWS alerts/);assert.match(empty,/Check Mi Drive/);
 assert.doesNotMatch(empty,/No active regional|No restrictions reported|Score 0/);
 assert.equal(f.roadRisk({visibility:0,temp:15,desc:'Heavy snow'}),'Difficult weather');
 assert.equal(f.roadRisk({visibility:10,temp:65,wind:3,desc:'Sunny'}),'Lower weather risk');
 assert.equal(f.roadRisk(null),null);
 assert.equal(f.observation({temperature:{value:0},timestamp:at},town.station).temp,32);
 const alerts=f.parseAlerts({data:{features:[]},checked:at},town);
 assert.match(p.render('today',f.region.defaultTown,{alerts}),/No active regional alerts/);
 const parse=require(path.join(dir,'bridge.js'));
 for(const [status,level] of [['no status','unknown'],['High Wind Warning','caution'],['Closed','danger'],['All Clear','clear'],['All Clear, Have a Pleasant Trip!','clear'],['All Clear, High Wind Warning','caution'],['Partial Closure','warning']]){
  assert.equal(parse('Status: '+status+' Monday, Dec 21').level,level);
 }
});
test('NWS rejects malformed or stale data and handles relay',async()=>{
 const {ctx,run}=fake();run(read('weather-source.js'));
 let calls=0;ctx.fetch=async()=>({ok:true,json:async()=>({properties:{timestamp:++calls===1?'2020-01-01':new Date().toISOString(),temperature:{value:0}}})});
 assert.equal((await ctx.window.upWeather('KTVC')).temperature.value,0);assert.equal(calls,2);
 await assert.rejects(ctx.window.upWeather('MI'));
});
test('season boundaries and hours groups',()=>{
 const {run,el}=load('hunting');
 assert.equal(run("SEASONS.some(s=>s.name==='Early antlerless firearm')"),true);
 for(const [day,open] of [['2026-11-15',false],['2026-12-01',true],['2027-01-01',true],['2027-01-02',false]]){
  assert.equal(run("isOpenOn(SEASONS[0].ranges,'"+day+"')"),open);
 }
 run("renderHoursTable({todayISO:'2026-12-21',tz:'America/Detroit',sunrise:null,sunset:null});renderSeasons('2026-12-21')");
 assert.doesNotMatch(el('hours-tbl').innerHTML,/In season/);
 assert.match(el('season-grid').innerHTML,/Archery deer<span[^>]+>In season/);
 assert.match(el('season-grid').innerHTML,/Crow<span[^>]+>Closed/);
 assert.equal(run("COUNTIES.length"),26);
});
test('all county selections, 2025 DNR Table 7',()=>{
 const {el,run}=fake();
 el('county-select').value='Otsego';run(read('harvest-map.js'));
 const data=run('HARVEST_2025');
 assert.equal(data.length,83);assert.equal(new Set(data.map(x=>x.id)).size,83);
 assert.equal(el('harvest-state-total').textContent,'281,572');
 assert.equal(el('harvest-county-total').textContent,'1,187');
 assert.equal(data.reduce((n,x)=>n+x.prior,0),287666);
 for(const x of data){
   assert.equal(x.antlered+x.antlerless,x.total);const s=el('harvest-county-select');s.value=x.name;s.change();
   assert.equal(el('harvest-county-total').textContent,x.total.toLocaleString('en-US'));
   assert.match(el('harvest-change').textContent,/2024/);
 }
});
test('all 18 area cards and zero natural snow',()=>{
 const {el,run}=load('ski');
 assert.equal(run('AREAS.length'),18);
 assert.equal(run('DOWNHILL.length'),11);
 assert.match(read('ski.html'),/11 downhill resorts/);
 run("renderDirectories();renderSnow(DOWNHILL[0],{current:{time:'2026-12-21T10:00',snow_depth:0},daily:{time:['2026-12-21']}})");
 assert.match(el('snow-status').textContent,/natural/);assert.equal(el('st-fc').textContent,'—');
 assert.match(el('downhill-grid').innerHTML,/boynemountain.com/);
});
test('unrecognized API groups and locations cannot trigger external fetch',async()=>{
 for(const api of ['reports','nws']){
  const handler=require(path.join(dir,'api',api+'.js'));
  const response={status(n){this.code=n;return this},json(){}};
  await handler({query:{key:'unknown',group:'unknown'}},response);
  assert.equal(response.code,400);
 }
});


test('Northern Lower Michigan reports, zero runs, grooming, future dates and changed layouts',()=>{
 const {parse}=require(path.join(dir,'api/reports.js')),now=Date.parse('2026-12-21T17:00Z');
 const data={
 boyne:'Snow Report for Monday, December 21, 2026 <span>2</span> TRAILS OF 65 2 LIFTS OF 12 20\'\'',
 highlands:'Snow Report for Sunday, December 20 2026 1 TRAILS OF 55 1 LIFTS OF 8 17\'\'',
 crystal:'Mountain Report December 21, 2026 Base Depth 0-15" Trails Open 1 /59 Lifts Open 1 /8 Cross-Country Closed',
 nubs:'Date: 12/21/26 Base Depth: up to 18" Lifts Open: 2 Number of Runs Open: 4 Snowmaking: At every opportunity',
 caberfae:'Today’s Date: DECEMBER 21, 2026 LIFTS OPEN – 0/5 SLOPES OPEN – 0/27 Snow Base – 0″ Surface – Snowmaking in Progress',
 shanty:'December 18, 2026 What a week our snowmaking team had 60 hours of snowmaking',
 hanson:'Winter Operations Update: December 20, 2026 working hard to get our downhill ski slopes ready',
 xchq:'Cross Country Ski Report: Friday, December 18th, 2026',
 gaylord:'Snowmobile Trail Report December 18, 2026 Trails aren’t quite ready',
 wellston:'Recent trail reports December 19, 2026',
 presque:'Recent trail reports December 2, 2026',
 frederic:'Friday December 18th, 2026 - 12:26 pm FREDERIC - GAYLORD AREA UPDATE',
 cadillac:'Trail Report December 12th, 2026',
 harvest:'2026 Report Total 281,328 12/21/2026 08:50 AM'
 };
 for(const [id,raw] of Object.entries(data)){
   assert.ok(parse(id,raw,now)?.date,id);
   assert.ok(!parse(id,'<h1>No update</h1>',now),id);
   assert.ok(!parse(id,raw,Date.parse('2026-11-01T18:30Z'))?.date,id);
 }
 assert.match(parse('caberfae',data.caberfae,now).headline,/^0 of 27/);
 assert.ok(parse('crystal',data.crystal,now).xcClosed);
 assert.ok(!parse('crystal',data.crystal.replace('1 /59','63 /59'),now));
 assert.ok(parse('cadillac','Pete’s Trail Report',now).undated);
 assert.equal(parse('harvest',data.harvest,now).total,281328);
});
test('all terrain selectors, separation of base and opening, expired dates',()=>{
 const {ctx,run,el}=fake();
 const areas=load('ski').run('AREAS');
 const ids=new Set(['area-select','resort-report','winter-highlights',...areas.map(a=>'card-'+a.id)]);
 ctx.document.getElementById=k=>ids.has(k)?el(k):null;ctx.document.hidden=true;
 for(const a of areas)el('card-'+a.id).querySelector=()=>({textContent:a.name,href:a.url});
 ctx.Date=class extends Date {constructor(...args){super(...(args.length?args:['2026-12-22T16:00Z']))}};
 const sel=el('area-select');sel.value='boyne';run(read('winter.js'));
 assert.match(el('winter-highlights').innerHTML,/Boyne Mountain/);
 for(const a of areas){
  sel.value=a.id;sel.change();
  const html=el('resort-report').innerHTML;
  assert.ok(html.includes(a.name.replaceAll('&','&amp;')));assert.ok(html.includes(a.url));
  if(a.id==='crystalxc')assert.match(html,/Nordic trails reported closed/);
  if(a.id==='treetops')assert.match(html,/Birch Run/);
  if(a.id==='caberfae')assert.match(html,/0 of 27/);
 }
 ctx.Date=class extends Date {constructor(...args){super(...(args.length?args:['2026-12-30T16:00Z']))}};
 sel.value='boyne';sel.change();assert.doesNotMatch(el('resort-report').innerHTML,/2 of 65|20 in/);
});
test('missing weather or snow, stale marine data and ferry schedules are not live claims',()=>{
 const f=require(path.join(dir,'api/_feeds.js')),p=require(path.join(dir,'api/_pages.js'));
 const t=f.region.towns[f.region.defaultTown];
 assert.equal(f.parseAlerts(null,t),null);
 assert.equal(f.recent(new Date(Date.now()-14400000).toISOString()),false);
 assert.equal(f.recent(new Date(Date.now()-5000).toISOString()),true);
 assert.doesNotMatch(p.render('boats',f.region.defaultTown,{}),/Sailing/);
 assert.match(p.render('weather',f.region.defaultTown,{snow:null}),/Snow reports unavailable/);
});
test('all 26 county selections and local antlerless dates',()=>{
 const {run}=load('hunting');
 const counties=run('COUNTIES');
 const map=fake();map.run(read('harvest-map.js'));
 const data=map.run('HARVEST_2025').filter(r=>counties.some(c=>r.name===c.name));
 assert.equal(data.length,26);assert.equal(data.reduce((sum,x)=>sum+x.total,0),63549);assert.equal(data.reduce((sum,x)=>sum+x.prior,0),71135);
 for(const c of counties)run("renderRules(COUNTIES.find(c=>c.name==="+JSON.stringify(c.name)+"))");
 for(const [day,expected] of [['2026-12-06',false],['2026-12-07',true],['2027-01-01',true],['2027-01-02',false]])
   assert.equal(run("isOpenOn(SEASONS.find(s=>s.name==='Late antlerless firearm').ranges,'"+day+"')"),expected);
});

test('both club headings and mixed freezing days',()=>{
 const {parse}=require(path.join(dir,'api/reports.js'));
 const now=Date.parse('2026-12-21T16:00Z');
 for(const h of ['Recent','Latest']){
  const report=parse('presque',h+' trail reports December 2, 2026 Trail 998 has a washed-out culvert',now);
  assert.equal(report.date,'2026-12-02');
  assert.match(report.headline,/998/);
 }
 const {run,el}=load('ski');
 for(const [high,low,expected] of [[36,31,/Freeze–thaw/],[32,25,/at or below/],[38,36,/Above freezing/]]){
  run("renderSnow(DOWNHILL[0],{current:{time:'2026-12-21T10:00'},daily:{time:['2026-12-21'],temperature_2m_min:["+low+"],temperature_2m_max:["+high+"]}})");
  assert.match(el('st-ft-note').textContent,expected);
 }
});

test('regional fallback uses only the named club date',()=>{
 const {parse}=require(path.join(dir,'api/reports.js'));
 const now=Date.parse('2026-12-21T16:00Z');
 const regional='Wellston Snowmobile Club Club December 20, 2026 Presque Isle Sno-Trails Club December 2, 2026';
 assert.equal(parse('presqueRegional',regional,now).date,'2026-12-02');
 assert.ok(!parse('presqueRegional','Wellston Snowmobile Club Club December 20, 2026',now));
});

test('Boyne closure follows Detroit midnight across homepage, directory and resort panel',async()=>{
 const {ctx,run,el}=fake();
 const ids=['area-select','card-boyne','resort-report','report-boyne','winter-highlights','report-crystal'];
 ctx.document.getElementById=k=>ids.includes(k)?el(k):null;
 el('card-boyne').querySelector=()=>({textContent:'Boyne Mountain',href:'https://www.boynemountain.com'});
 el('area-select').value='boyne';
 let now='2026-12-23T04:59:00Z';
 ctx.Date=class extends Date {constructor(...args){super(...(args.length?args:[now]))}};
 ctx.fetch=async()=>({ok:true,json:async()=>({checked:now,reports:{boyne:{date:'2026-12-22',headline:'3 runs open'}}})});
 run(read('winter.js'));
 await new Promise(resolve=>setImmediate(resolve));
 const surfaces=()=>[el('resort-report').innerHTML,el('report-boyne').innerHTML,el('winter-highlights').innerHTML.match(/<a class="winter-tile" href="\/ski\.html\?area=boyne">[\s\S]*?<\/a>/)[0]];
 for(const html of surfaces()){
   assert.match(html,/Upcoming closure · Wed, Dec 23/);
   assert.match(html,/3 runs open/);
 }
 assert.doesNotMatch(el('report-crystal').innerHTML,/closure/);
 now='2026-12-23T05:00:00Z';el('area-select').change();
 for(const html of surfaces()){
   assert.match(html,/Closed today/);assert.doesNotMatch(html,/3 runs open/);
   assert.match(html,/Thu, Dec 24 at 9 a.m./);
 }
 now='2026-12-24T05:00:00Z';el('area-select').change();
 for(const html of surfaces()){
   assert.doesNotMatch(html,/winter-alert|Closed today|3 runs open/);
   assert.match(html,/Scheduled · Dec 24, 2026/);
 }
});
test('South Fox ranges and island status follow the county and deer filter',()=>{
 const {run,el}=load('hunting');
 const county=el('county-select'),grid=el('season-grid');
 county.value='Leelanau';
 for(const [day,archery,firearm] of [['09-30',false,false],['10-01',true,false],['10-28',true,false],['10-29',false,true],['11-26',false,true],['11-27',false,false],['12-21',false,false]]){
   for(const [key,open] of Object.entries({archery,firearm}))
     assert.ok(run("islandNote('"+key+"','2026-"+day+"')").includes(open?'In season':'Closed'));
 }
 run("renderSeasons('2026-12-21');setSeasonFilter('deer')");
 assert.match(grid.innerHTML,/Archery deer · Mainland<span[^>]+>In season/);
 assert.equal((grid.innerHTML.match(/South Fox Island \(DMU 245\) · Closed/g)||[]).length,3);
 assert.match(grid.innerHTML,/Oct 1 – Oct 28/);
 assert.match(grid.innerHTML,/Oct 29 – Nov 26/);
 run("setSeasonFilter('small')");assert.doesNotMatch(grid.innerHTML,/sn-island/);
 county.value='Otsego';run("setSeasonFilter('all')");
 assert.doesNotMatch(grid.innerHTML,/sn-island|· Mainland/);
});
test('Trail 3 crossing closure survives changing club bulletins',()=>{
 const page=read('snowmobiling.html');
 assert.match(page,/id="trail-3".*CLOSED.*Trail 3 crossing.*High Bridge Road near River Road.*fs.usda.gov/);
 const card=page.split('data-report="wellston"')[1].split('</article>')[0];
 assert.match(card,/closed-badge">CLOSED.*href="#trail-3"/);
 assert.doesNotMatch(card,/class="report-note".*closed-badge/);
 assert.match(page,/Trail 998.*Repair status is unconfirmed/);
});

const trailApi=require(path.join(dir,'api/reports.js'));
const segment={Peninsula:'Lower Peninsula',County:'Ogemaw',TrailNamePrimary:'LP 222',SnowmobileName:'LP 222',ORVRouteName:'Ogemaw Hills',OpenClosedStatusSnowmobile:'Temporarily Closed',OpenClosedStatusORV:'Open',OpenClosedStatusNonmotor:'-1',PublicComments:'07/16/2026: water on the trail',last_edited_date:1000};
const layer=(...changes)=>JSON.stringify({features:changes.map(change=>({attributes:{...segment,...change}}))});
const reviewTime=Date.parse('2026-12-21T16:00Z');
test('DNR layers follow the dashboard counties, trail uses and duplicate segments',()=>{
 const counties=require(path.join(dir,'api/_region.json')).countyPoints.map(x=>x.name);
 const parse=(...rows)=>trailApi.parse('closures',layer(...rows),reviewTime);
 assert.equal(parse(...counties.map(County=>({County}))).length,26);
 const rows=parse({},{last_edited_date:2000},{County:'Kent'},{Peninsula:'Upper Peninsula'},
   {OpenClosedStatusSnowmobile:'Open',OpenClosedStatusORV:'Temporarily Open Reroute'},
   {OpenClosedStatusSnowmobile:null,HikingName:'Path',OpenClosedStatusNonmotor:'Temporarily Closed'});
 assert.deepEqual(rows.map(r=>[r.use,r.trail,r.status]),[['Snowmobile','LP 222','closed'],['ORV','Ogemaw Hills','rerouted'],['Nonmotorized','Path','closed']]);
 assert.equal(rows[0].edit,2000);
 assert.equal(parse({PublicComments:'Bridge'},{PublicComments:'Flooding'}).length,2);
});
test('DNR age uses notice dates and winter seasons, independent of newer map edits',()=>{
 const parse=(note,now=reviewTime)=>trailApi.parse('reroutes',layer({PublicComments:note,last_edited_date:reviewTime,OpenClosedStatusSnowmobile:'Temporarily Open Reroute'}),now);
 for(const note of ['03/27/2026: winter storm','2021: Third Creek reroute'])assert.equal(parse(note)[0].status,'caution');
 assert.equal(parse('2025-2026 snowmobile season').length,0);
 assert.equal(parse('2026/27 season',Date.parse('2027-01-03T12:00Z'))[0].status,'rerouted');
 assert.equal(parse('09/02/2026: reroute')[0].status,'rerouted');
});
test('DNR relay rejects bad or truncated data and preserves the working layer',async t=>{
 for(const body of ['bad','{}','{"error":{"code":499}}','{"features":[],"exceededTransferLimit":true}','{"features":[{"attributes":{}}]}']){
   assert.throws(()=>trailApi.parse('closures',body,reviewTime));
 }
 const calls=[];
 t.mock.method(global,'fetch',async url=>{
   calls.push(url);
   return {ok:true,text:async()=>url.includes('/0/query')?'{"error":{"code":499}}':layer({OpenClosedStatusSnowmobile:'Temporarily Open Reroute'})};
 });
 const response=await trailApi({query:{group:'trails'}},{setHeader(){},status(){return this},json:x=>x});
 assert.equal(calls.length,2);
 for(const u of calls){
   assert.match(u,/^https:\/\/gisagodnr\.state\.mi\.us\/.*DNRTrailsOPENDATA\/FeatureServer\/[01]\/query/);
   assert.equal(new URL(u).searchParams.get('where'),"Peninsula='Lower Peninsula'");
 }
 assert.deepEqual(response.unavailable,['closures']);
 assert.equal(response.reports.reroutes[0].status,'rerouted');
});
test('DNR outdoor guide distinguishes unavailable, partial, empty and populated layers',async()=>{
 const {ctx,el,run}=load('notices');
 const notice={use:'ORV',trail:'Route',county:'Lake',comment:'<img src=x>',status:'closed',edit:reviewTime};
 for(const [reports,label] of [[{},'Live feed unavailable'],[{closures:[notice]},'Partial DNR data'],[{closures:[],reroutes:[]},'No records returned'],[{closures:[notice],reroutes:[]},'1 DNR notice']]){
   ctx.fetch=async url=>({ok:url==='/api/reports?group=trails',json:async()=>({reports})});
   await run('fetchTrailClosures().then(renderTrails)');
   assert.equal(el('trails-badge').textContent,label);
   const html=el('trails-body').innerHTML;
   assert.match(html,/DNR Snowmobile Map/);
   assert.doesNotMatch(html,/<img src=x>|No active/);
   if(reports.closures?.length)assert.match(html,/Map edit Dec 21, 2026/);
 }
 assert.doesNotMatch(read('trail-notices.js'),/DNR_trails_temporarily_closed/);
});
test('snowmobile notices load separately from club reports and exclude other trail uses',async()=>{
 const row={use:'Snowmobile',trail:'LP 76',county:'Cheboygan',status:'rerouted',comment:'<img src=x>'};
 for(const [reports,expected] of [[{},/unavailable/],[{closures:[],reroutes:[]},/does not confirm open/],[{reroutes:[row]},/Partial DNR data.*LP 76/],[{closures:[{...row,use:'ORV',trail:'ORV only'}],reroutes:[row]},/DNR map checked.*LP 76.*Mapped reroute/]]){
   const {ctx,el,run}=fake();
   ctx.document.getElementById=id=>id==='harvest-current'?null:el(id);
   ctx.fetch=async url=>({ok:url==='/api/reports?group=trails',json:async()=>({reports,checked:reviewTime})});
   run(read('winter.js')); await new Promise(resolve=>setImmediate(resolve));
   const html=el('sled-notices').innerHTML||el('sled-notices').textContent;
   assert.match(html,expected);
   assert.doesNotMatch(html,/ORV only|<img src=x>/);
 }
 assert.match(read('snowmobiling.html'),/id="sled-notices"/);
});

test('Schuss counters, changed bulletin and explicit Christmas closure',()=>{
 const {parse}=require(path.join(dir,'api/reports.js')), now=Date.parse('2026-12-22T17:00Z');
 const source="<h2>Schuss Mountain</h2><h3>December 21, 2026</h3>Our team has been making snow every chance we get. We won't be open on Christmas Day. We're shooting for Sunday, December 27 to kick off the ski season. <p>Lifts 0 of 7</p><p>Trails 0 of 42</p>";
 const r=parse('shanty',source,now);
 assert.equal(r.date,'2026-12-21');assert.equal(r.headline,'0 of 42 runs · 0 of 7 lifts open');
 assert.equal(r.holidayClosure,'2026-12-25');assert.equal(r.openingTarget,'2026-12-27');assert.match(r.making,/Continuing/);
 assert.equal(parse('shanty',source.replace('0 of 42','43 of 42'),now),undefined);
 assert.equal(parse('shanty',source.replace('December 21','December 23'),now),undefined);
 assert.equal(parse('shanty',source.replace('Trails 0 of 42','Making Snow'),now),undefined);
 const next=parse('shanty','Schuss Mountain December 22, 2026 Winter report. Lifts 1 of 7 Trails 2 of 42',now);
 assert.equal(next.headline,'2 of 42 runs · 1 of 7 lifts open');assert.equal(next.openingTarget,undefined);
 const nubs='Date: 12/22/26 Lifts Open: 2 Number of Runs Open: 4 Snowmaking: At every opportunity';
 assert.equal(parse('nubs',nubs+' with the exception of Christmas Day so that we can make snow.',now).holidayClosure,'2026-12-25');
 assert.equal(parse('nubs',nubs+' Christmas closure possible.',now).holidayClosure,undefined);
});
test('Christmas alerts and Forbush rain closure appear on cards and retire on rollover',()=>{
 const {ctx,el,run}=fake(), ids=['area-select','card-nubs','card-shanty','card-forbush','report-nubs','report-shanty','report-forbush','resort-report','winter-highlights'];
 ctx.document.getElementById=k=>ids.includes(k)?el(k):null;
 for(const id of ['nubs','shanty','forbush'])el('card-'+id).querySelector=()=>({textContent:id,href:'https://example.com'});
 let now='2026-12-22T16:00Z';ctx.Date=class extends Date{constructor(...args){super(...(args.length?args:[now]))}};
 ctx.document.hidden=true;const sel=el('area-select');sel.value='nubs';run(read('winter.js'));
 const card=id=>{sel.value=id;sel.change();return el('resort-report').innerHTML};
 assert.match(card('nubs'),/4 runs · 2 lifts open/);assert.match(el('winter-highlights').innerHTML,/Upcoming closure · Dec 25/);
 assert.match(card('shanty'),/0 of 42 runs · 0 of 7 lifts open/);assert.match(el('report-shanty').innerHTML,/Opening target · Dec 27, 2026/);
 assert.match(card('forbush'),/240 loop/);assert.match(el('report-forbush').innerHTML,/Planned rain closure/);
 assert.match(read('ski.html'),/a.type==='downhill'\|\|a.id==='forbush'/);
 now='2026-12-23T05:00Z';assert.match(card('forbush'),/Scheduled closed today/);assert.doesNotMatch(card('forbush'),/240 loop/);
 now='2026-12-24T16:00Z';assert.match(card('forbush'),/Closed today · Dec 24, 2026/);assert.match(card('forbush'),/Reopening planned for Dec 26/);
 now='2026-12-25T05:00Z';
 for(const id of ['nubs','shanty']){assert.match(card(id),/Closed today · Christmas Day/);assert.doesNotMatch(card(id),/runs.*open|lifts open/);}
 assert.match(card('nubs'),/Lifts scheduled to resume Dec 26 · 9 a\.m\.–4:30 p\.m\. ET · limited terrain/);
 assert.match(card('forbush'),/Closed today · Dec 25, 2026/);assert.match(el('report-forbush').innerHTML,/Dec 23 trail bulletin/);
 now='2026-12-26T05:00Z';assert.match(card('forbush'),/Reopening planned · Dec 26, 2026/);assert.match(card('forbush'),/grooming and open loops not yet confirmed/);assert.doesNotMatch(card('forbush'),/240 loop|Closed today/);
 assert.match(card('nubs'),/Scheduled · Dec 26, 2026 · 9 a\.m\.–4:30 p\.m\. ET/);assert.match(card('nubs'),/actual open runs and lifts not confirmed/);assert.doesNotMatch(card('nubs'),/4 runs · 2 lifts open|Closed today/);
 now='2026-12-27T05:00Z';assert.doesNotMatch(card('forbush'),/Reopening planned|Dec 23 trail bulletin/);assert.doesNotMatch(card('nubs'),/Dec 25 bulletin|limited terrain planned|9 a\.m\.–4:30 p\.m\./i);assert.match(card('shanty'),/weather permitting; not confirmed/);assert.doesNotMatch(card('nubs'),/Christmas Day/);
 now='2026-12-28T05:00Z';assert.doesNotMatch(card('shanty'),/Opening target|Christmas Day/);assert.doesNotMatch(card('forbush'),/240 loop|rain closure/);
});

test('Caberfae announcement preserves actual counters and separates planned terrain and hours',()=>{
 const {parse}=require(path.join(dir,'api/reports.js')), now=Date.parse('2026-12-23T17:00Z');
 const counters='Today’s Date: DECEMBER 22, 2026 LIFTS OPEN – 0/5 SLOPES OPEN – 0/27 SNOW BASE – 0″ SURFACE – Snowmaking in Progress';
 const notice='Our slopes will be opening this Saturday, December 26th. We hope to have the majority of North &amp; East Peak open for skiing and riding on the 26th. This would potentially be 3 chairlifts and one surface lift. South Peak will not be open when we open on the 26th. Lifts will be spinning 10 am to 8 pm from Dec 26th through Jan 2nd.';
 const r=parse('caberfae',counters+' '+notice,now);
 assert.equal(r.date,'2026-12-22');
 assert.equal(r.headline,'0 of 27 runs · 0 of 5 lifts open');
 assert.equal(r.making,'In progress');
 assert.equal(r.openingPlan.date,'2026-12-26');
 assert.equal(r.openingPlan.hoursThrough,'2027-01-02');
 assert.equal(r.openingPlan.hours,'10 a.m.–8 p.m.');
 assert.match(r.openingPlan.terrain,/not confirmed. South Peak closed/);
 // The operator uses superscript ordinal suffixes in its hours announcement.
 const markup=notice.replace('Dec 26th through Jan 2nd','Dec 26<sup>th</sup> through Jan 2<sup>nd</sup>');
 assert.deepEqual(parse('caberfae',counters+' '+markup,now),r);
 assert.equal(parse('caberfae',counters+' '+notice.replace('December 26th','December 27th'),now).openingPlan,undefined);
 assert.equal(parse('caberfae',counters.replace('DECEMBER 22','DECEMBER 24')+' '+notice,now),undefined);
 assert.equal(parse('caberfae',counters.replace('0/27','28/27')+' '+notice,now),undefined);
 assert.equal(parse('caberfae',counters.replace('0/5','3/5').replace('0/27','7/27').replace('DECEMBER 22','DECEMBER 26'),Date.parse('2026-12-26T17:00Z')).headline,'7 of 27 runs · 3 of 5 lifts open');
});
test('Caberfae opening and holiday hours render separately and expire at Detroit midnight',async()=>{
 const {ctx,el,run}=fake(),ids=['area-select','card-caberfae','resort-report','report-caberfae','winter-highlights'];
 ctx.document.getElementById=k=>ids.includes(k)?el(k):null;
 el('card-caberfae').querySelector=()=>({textContent:'Caberfae Peaks',href:'https://caberfaepeaks.com/snow-report/'});
 el('area-select').value='caberfae';
 let now='2026-12-23T16:00Z',reports={};
 ctx.Date=class extends Date{constructor(...args){super(...(args.length?args:[now]))}};
 ctx.fetch=async()=>({ok:true,json:async()=>({checked:now,reports})});
 let refresh;ctx.setInterval=fn=>{refresh=fn};
 run(read('winter.js'));await new Promise(resolve=>setImmediate(resolve));
 const surfaces=()=>[el('resort-report').innerHTML,el('report-caberfae').innerHTML];
 for(const html of surfaces()){
   assert.match(html,/Opening scheduled · Dec 26, 2026 · 10 a.m.–8 p.m. ET through Jan 2/);
   assert.match(html,/South Peak closed at opening/);
   assert.match(html,/Resort report · Dec 22, 2026.*0 of 27 runs · 0 of 5 lifts open/);
   assert.doesNotMatch(html,/4 of 5 lifts open/);
 }
 now='2026-12-26T04:59:00Z';el('area-select').change();assert.match(surfaces()[0],/Opening scheduled/);
 now='2026-12-26T05:00:00Z';el('area-select').change();
 for(const html of surfaces()){assert.match(html,/Scheduled opening today/);assert.doesNotMatch(html,/0 of 27/);}
 now='2027-01-03T04:59:00Z';el('area-select').change();
 for(const html of surfaces()){assert.match(html,/Scheduled · Jan 2, 2027 · 10 a.m.–8 p.m./);assert.doesNotMatch(html,/Scheduled opening today|South Peak/);}
 now='2027-01-03T05:00:00Z';el('area-select').change();
 for(const html of surfaces())assert.doesNotMatch(html,/Opening scheduled|Scheduled opening today|10 a.m.–8 p.m./);
 now='2026-12-26T17:00:00Z';reports={caberfae:{date:'2026-12-26',headline:'7 of 27 runs · 3 of 5 lifts open'}};
 await refresh();
 for(const html of surfaces()){assert.match(html,/7 of 27 runs · 3 of 5 lifts open/);assert.doesNotMatch(html,/Scheduled opening today|South Peak/);}
});
test('Ogemaw caution is dated and separate from DNR layer counts, including empty and unavailable feeds',async()=>{
 const {ctx,el,run}=load('notices');
 const other={use:'Nonmotorized',trail:'Path',county:'Otsego',status:'closed',comment:'Bridge'};
 for(const [reports,label] of [[{},'Live feed unavailable'],[{closures:[]},'Partial DNR data'],[{closures:[],reroutes:[]},'No records returned'],[{closures:[other],reroutes:[]},'1 DNR notice']]){
   ctx.fetch=async()=>({ok:true,json:async()=>({reports,checked:reviewTime})});
   await run('fetchTrailClosures().then(renderTrails)');
   assert.equal(el('trails-badge').textContent,label);
   const html=el('trails-body').innerHTML;
   const caution=html.split('id="ogemaw-status-caution"')[1];
   assert.match(caution,/Status unconfirmed · reviewed Dec 23, 2026/);
   assert.match(caution,/snowmobile and nonmotorized Trail 222, the Ogemaw Hills ORV Route and the Midland-to-Mackinaw Boy Scout Trail/);
   assert.match(caution,/not confirmation of reopening/);
   assert.match(caution,/DNRTrailsOPENDATA\/FeatureServer\/0\/query/);
 }
 const notice=read('snowmobiling.html').split('id="ogemaw-status-caution"')[1].split('</p>')[0];
 assert.match(notice,/VERIFY · Snowmobile Trail 222 · Ogemaw County/);
 assert.match(notice,/Dec 23, 2026.*does not confirm the snowmobile segment has reopened/);
 assert.match(notice,/DNRTrailsOPENDATA\/FeatureServer\/0\/query/);
 assert.doesNotMatch(notice,/closed-badge/);
});


test('Dec 25 Crystal report and Nub’s reopening plan appear across panels and honor newer reports',async()=>{
 const {ctx,el,run}=fake(), ids=['area-select','card-crystal','card-nubs','card-forbush','report-crystal','report-nubs','report-forbush','resort-report','winter-highlights'];
 ctx.document.getElementById=k=>ids.includes(k)?el(k):null;
 for(const id of ['crystal','nubs','forbush'])el('card-'+id).querySelector=()=>({textContent:id,href:'https://example.com'});
 let now='2026-12-25T12:42:00Z';ctx.Date=class extends Date{constructor(...args){super(...(args.length?args:[now]))}};
 const sel=el('area-select');sel.value='crystal';
 const reports={crystal:{date:'2026-12-25',headline:'1 of 59 runs · 1 of 8 lifts open',base:'0-15 in',xcClosed:true},nubs:{date:'2026-12-25',headline:'0 runs · 0 lifts open'}};
 ctx.fetch=async()=>({ok:true,json:async()=>({checked:now,reports})});
 run(read('winter.js'));await new Promise(r=>setImmediate(r));
 const card=id=>{sel.value=id;sel.change();return el('resort-report').innerHTML};
 for(const html of [card('crystal'),el('report-crystal').innerHTML,el('winter-highlights').innerHTML]){
   assert.match(html,/1 of 59 runs · 1 of 8 lifts open/);
   assert.match(html,/Cheers To Lou.*Buck chair/);
   assert.match(html,/Scheduled · Dec 25, 2026 · noon–9 p\.m\. ET/);
   assert.match(html,/Snowmaking<\/b> · Planned as weather and conditions permit/);
 }
 for(const html of [card('nubs'),el('report-nubs').innerHTML,el('winter-highlights').innerHTML])assert.match(html,/Lifts scheduled to resume Dec 26/);
 assert.doesNotMatch(card('nubs'),/0 runs · 0 lifts open/);
 assert.match(card('nubs'),/christmas-day-at-nubs-nob-4/);
 // A next-day report takes precedence over the reviewed snapshot and plan.
 now='2026-12-26T05:00:00Z';
 Object.assign(reports,{crystal:{date:'2026-12-26',headline:'3 of 59 runs · 2 of 8 lifts open'},nubs:{date:'2026-12-26',headline:'5 runs · 3 lifts open'},forbush:{date:'2026-12-26',headline:'Freshly groomed 240 loop'}});
 ctx.document.hidden=false;run(read('winter.js'));await new Promise(r=>setImmediate(r));
 assert.match(card('crystal'),/3 of 59 runs · 2 of 8 lifts open/);assert.doesNotMatch(card('crystal'),/noon–9|Cheers To Lou/);
 assert.match(card('nubs'),/5 runs · 3 lifts open/);assert.doesNotMatch(card('nubs'),/actual open runs and lifts not confirmed|Closed today/);
 assert.match(card('forbush'),/Freshly groomed 240 loop/);assert.doesNotMatch(card('forbush'),/Reopening planned/);
});

test('Dec 26 report layouts preserve explicit counts, lower bounds and projected openings',()=>{
 const {parse}=require(path.join(dir,'api/reports.js')),now=Date.parse('2026-12-26T13:00Z');
 const caberfae='Today’s Date: DECEMBER 26, 2026 LIFTS OPEN &#8211; 2 SLOPES OPEN &#8211; 6 SNOW BASE &#8211; Up to 24&#8243; SURFACE – Machine Groomed DEC 26 – JAN 2 10 AM – 8 PM Smiling Irishman, Shelter, Easy Street, Ski Shop and Lower Canyon are all open with lift service. Hot Dog is open without the Green Mountain Flying Carpet';
 const c=parse('caberfae',caberfae,now);
 assert.equal(c.headline,'6 slopes · 2 lifts listed open');assert.equal(c.base,'Up to 24 in');assert.equal(c.hoursPlan.through,'2027-01-02');assert.match(c.trails,/Hot Dog open without carpet/);
 assert.ok(!parse('caberfae',caberfae.replace('2 SLOPES','36 SLOPES'),now));
 assert.ok(!parse('caberfae',caberfae.replace('DECEMBER 26','DECEMBER 27'),now));
 const n=parse('nubs','Date: 12/26/26 Base Depth: up to 20" Lifts Open: 4 Lifts and the Space Worm Number of Runs Open: At least 4 XC Trail System: Closed- not enough snow yet. Night Skiing: Delayed start',now);
 assert.equal(n.headline,'At least 4 runs · 4 lifts plus Space Worm open');assert.match(n.details,/Nordic trails closed · Night skiing delayed/);
 assert.ok(!parse('nubs','Date: 12/26/26 Base Depth: 20" Lifts Open: 4 Lifts and the Space Worm',now));
 const s=parse('shanty','Schuss Mountain December 23, 2026 SCHUSS MOUNTAIN OPENS FOR THE SEASON SUNDAY, DECEMBER 27! Purple Chair and Magic Carpet spinning from 9a to 4:30p on Sunday. Lifts 0 of 7 Trails 0 of 42',now);
 assert.equal(s.openingTarget,'2026-12-27');assert.match(s.openingDetails,/Purple Chair and Magic Carpet planned/);assert.match(s.headline,/0 of 42 runs/);
 const f=parse('forbush','Sat, Dec 26, 2026: Other Club The 5k loop open - Other Club Forbush Corner (Frederic, MI) The 2k man-made snow loop is in good shape. Adding another 1.3k to our skiable terrain soon. Open 9 to 5. - Forbush Corner Share! Fri, Dec 25, 2026: Other Club Open 9 to 5',now);
 assert.equal(f.date,'2026-12-26');assert.match(f.headline,/2 km machine-made loop skiable/);assert.match(f.details,/Additional 1.3 km/);
 assert.ok(!parse('forbush','Sat, Dec 26, 2026: Another Club The 2k man-made snow loop is in good shape. Open 9 to 5. - Another Club',now));
 const x='Cross Country Ski Report: Saturday, December 26th | Site name Cross Country Ski Report: Saturday, December 26th The practice field is covered with enough snow. The main trail network will be open for winter hiking.';
 assert.match(parse('xchq',x,now).headline,/practice field available.*main trails open for winter hiking/);
 assert.ok(!parse('xchq',x,Date.parse('2026-12-25T13:00Z')));
 assert.ok(!parse('xchq',x+' Cross Country Ski Report: Friday, December 18th, 2026 ski around in the un-groomed',Date.parse('2026-12-27T13:00Z')));
});

test('Dec 26 six reviewed corrections render across panels, expire and defer to newer reports',async()=>{
 const {ctx,el,run}=fake(), names=['caberfae','nubs','treetops','shanty','forbush','xchq'];
 const ids=['area-select','resort-report','winter-highlights',...names.flatMap(k=>['card-'+k,'report-'+k])];
 ctx.document.getElementById=k=>ids.includes(k)?el(k):null;
 for(const id of names)el('card-'+id).querySelector=()=>({textContent:id,href:'https://example.com'});
 let now='2026-12-26T13:00Z',reports={};
 ctx.Date=class extends Date{constructor(...args){super(...(args.length?args:[now]))}};
 ctx.fetch=async()=>({ok:true,json:async()=>({checked:now,reports})});
 let refresh;ctx.setInterval=fn=>{refresh=fn};
 const sel=el('area-select');sel.value='caberfae';run(read('winter.js'));await new Promise(r=>setImmediate(r));
 const select=k=>{sel.value=k;sel.change();return el('resort-report').innerHTML};
 for(const [id,pattern] of [['caberfae',/6 slopes · 2 lifts listed open/],['nubs',/At least 4 runs · 4 lifts plus Space Worm open/],['treetops',/3 slopes · 2 lifts plus 1 carpet listed open/],['shanty',/Purple Chair and Magic Carpet planned/],['forbush',/2 km machine-made loop skiable/],['xchq',/main trails open for winter hiking/]]){
   assert.match(select(id),pattern);assert.match(el('report-'+id).innerHTML,pattern);
 }
 assert.match(select('caberfae'),/10 a.m.–8 p.m. ET/);assert.doesNotMatch(select('caberfae'),/Scheduled opening today/);
 assert.match(select('nubs'),/Nordic trails closed · Night skiing delayed/);assert.match(select('treetops'),/9 a.m.–8 p.m. ET/);
 assert.match(select('forbush'),/Additional 1.3 km/);
 reports={nubs:{date:'2026-12-26',headline:'6 runs · 5 lifts open'},shanty:{date:'2026-12-26',headline:'Closed for skiing'},xchq:{date:'2026-12-26',headline:'New trail bulletin · check tracks and grooming'}};
 await refresh();
 assert.match(select('nubs'),/6 runs · 5 lifts open/);assert.doesNotMatch(select('nubs'),/At least 4 runs/);
 assert.doesNotMatch(select('shanty'),/Purple Chair/);assert.match(select('xchq'),/main trails open for winter hiking/);
 now='2026-12-28T05:00Z';assert.doesNotMatch(select('treetops'),/3 slopes|9 a.m.–8 p.m./);assert.doesNotMatch(select('shanty'),/Opening target/);
 now='2027-01-03T05:00Z';assert.doesNotMatch(select('caberfae'),/10 a.m.–8 p.m./);
});


test('XC Ski HQ resolves yearless report date from article publication, not check date',()=>{
 const {parse}=require(path.join(dir,'api/reports.js')),now=Date.parse('2026-12-28T14:00Z');
 const metadata='<meta property="og:type" content="article"><meta property="article:published_time" content="2026-12-25T23:04:56-05:00">';
 const body='Cross Country Ski Report: Saturday, December 26th Cross Country Ski Report: Saturday, December 26th The practice field is covered with enough snow. The main trail network will be open for winter hiking.';
 assert.equal(parse('xchq',metadata+body,now).date,'2026-12-26');
 assert.match(parse('xchq',metadata+body,now).headline,/practice field available.*main trails open for winter hiking/);
 assert.equal(parse('xchq',body,now),undefined);
 assert.equal(parse('xchq',metadata+body,Date.parse('2026-12-25T22:00Z')),undefined);
 assert.equal(parse('xchq',metadata+body,Date.parse('2027-12-26T14:00Z')).date,'2026-12-26');
 assert.equal(parse('xchq',metadata.replace('2026-12-25','2026-12-31')+body.replaceAll('Saturday, December 26th','Friday, January 1st'),Date.parse('2027-01-02T14:00Z')).date,'2027-01-01');
});
test('Dec 28 Forbush restriction is separate from the posted date; holiday schedules are explicit',()=>{
 const {parse}=require(path.join(dir,'api/reports.js')),now=Date.parse('2026-12-28T14:00Z');
 const f='Sun, Dec 27, 2026: Forbush Corner (Frederic, MI) December 28th. We will make snow. We are keeping about half of the system closed for that and the other half open for skiing. Open 9 to 5. - MDB Share! Forbush Corner (Frederic, MI) The 2k man-made snow loop is in good shape. Open 9 to 5. - Forbush Corner';
 let r=parse('forbush',f,now);
 assert.equal(r.date,'2026-12-27');assert.equal(r.forDate,'2026-12-28');assert.match(r.headline,/half the trail system closed for snowmaking/);
 assert.equal(parse('forbush',f.replace('December 28th','December 29th'),now).forDate,undefined);
 const c=parse('caberfae','Today’s Date: DECEMBER 28, 2026 LIFTS OPEN – 3 SLOPES OPEN – 11 SNOW BASE – Up to 24” DEC 26 – JAN 2 10 AM – 8 PM',now);
 assert.equal(c.hoursPlan.through,'2027-01-02');
 const s=parse('shanty','Schuss Mountain December 28, 2026 Holiday Week Slope Hours Sunday, December 27 and Monday, December 28: 9a to 4:30p Tuesday, December 29 through Saturday, January 2: 9a to 9p Sunday, January 3: 9a to 4:30p Lifts 2 of 7 Trails 3 of 42',now);
 assert.equal(s.holidayHours.through,'2027-01-03');assert.match(s.headline,/3 of 42/);
});
test('Forbush partial snowmaking closure shown on its effective date, then expires',async()=>{
 const {ctx,el,run}=fake(),ids=['area-select','resort-report','card-forbush','report-forbush'];
 let now='2026-12-28T14:00Z';ctx.Date=class extends Date{constructor(...args){super(...(args.length?args:[now]))}};
 ctx.document.getElementById=k=>ids.includes(k)?el(k):null;
 ctx.document.hidden=true;
 el('card-forbush').querySelector=()=>({textContent:'Forbush',href:'https://forbushcorner.com/'});
 el('area-select').value='forbush';run(read('winter.js'));
 assert.match(el('resort-report').innerHTML,/Dec 28, 2026 · About half the trail system closed for snowmaking/);
 assert.match(el('report-forbush').innerHTML,/9 a.m.–5 p.m. ET/);
 now='2026-12-29T05:00Z';el('area-select').change();
 assert.match(el('resort-report').innerHTML,/snowmaking notice expired/);
 assert.doesNotMatch(el('report-forbush').innerHTML,/half the trail system closed|9 a.m.–5 p.m. ET/);
});

test('Dec 29 Forbush plan, revised Schuss hours and Hanson tubing-only bulletin are parsed without claiming other openings',()=>{
 const {parse}=require(path.join(dir,'api/reports.js')),now=Date.parse('2026-12-29T14:00Z');
 const f='Mon, Dec 28, 2026: Other area Share! Forbush Corner (Frederic, MI) Great progress made today. The 240 Loop and Ridge will be available for skiing tomorrow, about 2.8k. Linda’s Link, another 0.5k will be added soon. Open 9 to 5. - MDB Share!';
 const plan=parse('forbush',f,now);assert.equal(plan.date,'2026-12-28');assert.equal(plan.forDate,'2026-12-29');assert.equal(plan.kind,'terrain-plan');assert.match(plan.headline,/planned · about 2.8 km/);assert.match(plan.details,/Linda’s Link .* pending/);
 for(const bad of [f.replace('- MDB','- Skier'),f.replace('Forbush Corner (Frederic, MI)','Other Area (MI)'),f.replace('Dec 28','Dec 30'),f.replace('available for skiing tomorrow','available for hiking tomorrow')])assert.notEqual(parse('forbush',bad,now)?.kind,'terrain-plan');
 const schuss='Schuss Mountain December 28, 2026 Holiday Week Slope Hours: 9a-4:30p DAILY Lifts 2 of 7 Trails 6 of 42';
 const s=parse('shanty',schuss,now);assert.equal(s.holidayHours.hours,'9 a.m.–4:30 p.m.');assert.equal(s.holidayHours.through,'2027-01-03');assert.match(s.headline,/6 of 42/);
 assert.equal(parse('shanty',schuss.replace('DAILY','SUNDAY'),now).holidayHours,undefined);
 const hanson='Winter Operations Update: December 29, 2026 Our tubing hill is open daily December 29 – January 3, from 11am–5pm. Your season pass is good for tubing until we get our ski runs open for the season. Announcements';
 const h=parse('hanson',hanson,now);assert.equal(h.headline,'Downhill skiing not yet open');assert.deepEqual(h.tubingPlan,{from:'2026-12-29',through:'2027-01-03',hours:'11 a.m.–5 p.m.'});
 assert.equal(parse('hanson',hanson.replace('until we get our ski runs open for the season','and skiing'),now),undefined);
});
test('Dec 29 live and fallback updates render on panels, plans expire, and newer bulletins supersede them',async()=>{
 const {ctx,el,run}=fake(),names=['forbush','shanty','hanson'];
 const ids=['area-select','resort-report','winter-highlights',...names.flatMap(k=>['card-'+k,'report-'+k])];
 ctx.document.getElementById=k=>ids.includes(k)?el(k):null;
 for(const id of names)el('card-'+id).querySelector=()=>({textContent:id,href:'https://example.com'});
 let now='2026-12-29T14:00Z',reports={};
 ctx.Date=class extends Date{constructor(...args){super(...(args.length?args:[now]))}};
 ctx.fetch=async()=>({ok:true,json:async()=>({checked:now,reports})});
 let refresh;ctx.setInterval=fn=>{refresh=fn};const sel=el('area-select');sel.value='forbush';run(read('winter.js'));await new Promise(r=>setImmediate(r));
 const card=id=>{sel.value=id;sel.change();return el('resort-report').innerHTML};
 for(const html of [card('forbush'),el('report-forbush').innerHTML]){assert.match(html,/Dec 29, 2026 · 240 Loop and Ridge planned · about 2.8 km/);assert.match(html,/9 a.m.–5 p.m. ET/);assert.doesNotMatch(html,/half the trail system closed/);}
 for(const html of [card('shanty'),el('report-shanty').innerHTML])assert.match(html,/Scheduled · Dec 29, 2026 · 9 a.m.–4:30 p.m. ET/);
 for(const html of [card('hanson'),el('report-hanson').innerHTML]){assert.match(html,/Downhill skiing not yet open/);assert.match(html,/Tubing · scheduled Dec 29–Jan 3, 11 a.m.–5 p.m. ET/);}
 reports={shanty:{date:'2026-12-28',headline:'6 of 42 runs · 2 of 7 lifts open',holidayHours:{from:'2026-12-28',through:'2027-01-03'}}};
 await refresh();assert.match(card('shanty'),/9 a.m.–4:30 p.m./);assert.doesNotMatch(card('shanty'),/9 a.m.–9 p.m./);
 now='2026-12-30T14:00Z';assert.match(card('forbush'),/Linda’s Link and Ridge planned · about 1.5 km/);assert.doesNotMatch(card('forbush'),/2.8 km/);
 reports={shanty:{date:'2026-12-30',headline:'7 runs open'},hanson:{date:'2026-12-30',headline:'2 ski runs open'},forbush:{date:'2026-12-30',headline:'New club bulletin'}};
 await refresh();assert.match(card('hanson'),/2 ski runs open/);assert.doesNotMatch(card('hanson'),/Downhill skiing not yet open|Tubing · scheduled/);assert.match(card('forbush'),/New club bulletin/);
 now='2027-01-04T14:00Z';reports={};await refresh();assert.doesNotMatch(card('shanty'),/Scheduled ·/);assert.doesNotMatch(card('hanson'),/Tubing · scheduled/);
});


test('Dec 30 signed Nordic bulletins, undated operator boards and ambiguous data',()=>{
 const {parse}=require(path.join(dir,'api/reports.js')),now=Date.parse('2026-12-30T14:00Z');
 const f="Tue, Dec 29, 2026: Forbush Corner (Frederic, MI) More snowmaking in progress tonight! That means only Linda’s Link and Ridge, about 1.5k, will be available for skiing tomorrow. Open 9 to 5 tomorrow through January 4th. - MDB Share!";
 const x="Cross Country Ski Headquarters (Roscommon, MI) We've been making snow every chance we get! The hills on the practice field will be covered by tomorrow morning, and then we will begin making a training loop. The main trail network still has no snow, but is open for nordic walking. - Cross Country Ski Headquarters Share!";
 const older='Mon, Dec 28, 2026: Forbush Corner (Frederic, MI) The 240 Loop and Ridge will be available for skiing tomorrow, about 2.8k. Open 9 to 5. - MDB Share!';
 const plan=parse('forbush',f+x+older,now);
 assert.equal(plan.date,'2026-12-29');assert.equal(plan.forDate,'2026-12-30');assert.match(plan.headline,/1.5 km/);assert.deepEqual(plan.hoursPlan,{from:'2026-12-30',through:'2027-01-04',hours:'9 a.m.–5 p.m.'});
 assert.notEqual(parse('forbush',f.replace('- MDB','- Skier'),now)?.kind,'terrain-plan');
 assert.notEqual(parse('forbush',f.replace('available for skiing','available for hiking'),now)?.kind,'terrain-plan');
 assert.equal(parse('forbush',f.replace('Dec 29','Dec 31'),now),undefined);
 assert.equal(parse('forbush',f.replace('only Linda’s Link and Ridge, about 1.5k, will be available for skiing tomorrow','Please check our latest update')+older,now)?.date,'2026-12-29');
 const hq=parse('xchqNordic',f+x+older,now);assert.equal(hq.date,'2026-12-29');assert.match(hq.headline,/main trails snow-free/);assert.match(hq.details,/Dec 30 hills expected/);
 assert.equal(parse('xchqNordic',f+x.replace('- Cross Country Ski Headquarters','- Skier'),now),undefined);
 const tree='10-18" Base depth SLOPE STATUS Today’s Hours: 9am-8pm Slopes Open: 4 Lifts Open: 2 Magic Carpet Open: 1 Cross Country: All trails are hiking currently';
 const report=parse('treetops',tree,now);
 assert.equal(report.date,'2026-12-30');assert.ok(report.undated);assert.match(report.headline,/4 slopes · 2 lifts plus 1 carpet/);assert.equal(report.base,'10–18 in');assert.equal(report.todayHours,'9 a.m.–8 p.m.');assert.match(report.details,/hiking/);
 assert.equal(parse('treetops',tree.replace('Magic Carpet Open: 1',''),now),undefined);
 assert.equal(parse('treetops','Slopes Open: 999 Lifts Open: 99 Magic Carpet Open: 99',now),undefined);
 assert.ok(parse('mcsauba','Mt. McSauba is not yet open for the season. Hours of Operation (when open)',now).undated);
 assert.equal(parse('mcsauba','Mt. McSauba Hours of Operation (when open)',now),undefined);
});

test('Dec 30 ski details appear on both panels, with expired terrain separate from scheduled hours',async()=>{
 const {ctx,el,run}=fake(),names=['forbush','xchq','treetops','mcsauba','snowsnake'];
 const ids=['area-select','resort-report','winter-highlights',...names.flatMap(k=>['card-'+k,'report-'+k])];
 ctx.document.getElementById=k=>ids.includes(k)?el(k):null;
 for(const id of names)el('card-'+id).querySelector=()=>({textContent:id,href:'https://example.com'});
 let now='2026-12-30T14:00Z',reports={};
 ctx.Date=class extends Date{constructor(...args){super(...(args.length?args:[now]))}};
 ctx.fetch=async()=>({ok:true,json:async()=>({checked:now,reports})});let refresh;ctx.setInterval=fn=>{refresh=fn};
 const sel=el('area-select');sel.value='forbush';run(read('winter.js'));await new Promise(r=>setImmediate(r));
 const card=id=>{sel.value=id;sel.change();return el('resort-report').innerHTML};
 for(const [id,pattern] of [['forbush',/1.5 km.*Scheduled hours/],['xchq',/main trails snow-free.*Dec 30 hills expected/],['treetops',/Operator notice checked.*4 slopes · 2 lifts plus 1 carpet.*10–18 in/],['mcsauba',/Downhill skiing not yet open/],['snowsnake',/Limited skiing and boarding scheduled to open Dec 30.*Tubing not yet open.*10 a.m.–9 p.m./]]){
   assert.match(card(id),pattern);assert.match(el('report-'+id).innerHTML,pattern);
 }
 reports={forbush:{date:'2026-12-28',forDate:'2026-12-29',kind:'terrain-plan',headline:'240 Loop and Ridge planned · 2.8 km'}};
 await refresh();assert.match(card('forbush'),/1.5 km/);
 now='2026-12-31T12:00Z';assert.match(card('forbush'),/terrain plan expired.*Scheduled hours/);
 assert.doesNotMatch(card('forbush'),/1.5 km/);
 now='2026-12-31T14:00Z';
 for(const html of [card('forbush'),el('report-forbush').innerHTML])assert.match(html,/Dec 30, 2026.*1.5 km.*240 Loop.*as completed.*Scheduled hours.*Jan 4, 2027/);
 for(const id of ['treetops','mcsauba','snowsnake'])assert.match(card(id),/Check current operations/);
 assert.doesNotMatch(card('snowsnake'),/10 a.m.–9 p.m./);
 reports={forbush:{date:'2026-12-31',headline:'New club bulletin'},treetops:{date:'2026-12-31',undated:true,headline:'5 slopes · 3 lifts plus 1 carpet listed open'}};
 await refresh();assert.match(card('forbush'),/New club bulletin/);assert.match(card('treetops'),/5 slopes/);
 now='2027-01-05T14:00Z';reports={};await refresh();assert.doesNotMatch(card('forbush'),/Scheduled hours/);
});

test('Forbush staff plan separates partial terrain from holiday hours and yields to newer reports',async()=>{
 const {parse}=require(path.join(dir,'api/reports.js'));
 let now='2026-12-31T14:00Z';
 const bulletin='Wed, Dec 30, 2026: Forbush Corner (Frederic, MI) Moving man - made snow piles, flattening and grooming the 240 loop. Linda’s Link and Ridge, about 1.5k, will be available for skiing and sections of the 240 loop when completed. Open 9 to 5 through January 4th. - MDB Share!';
 const readReport=s=>parse('forbush',s,Date.parse(now));
 const report=readReport(bulletin);
 assert.equal(report.date,'2026-12-30');
 assert.match(report.headline,/1.5 km expected/);
 assert.match(report.details,/machine-made snow.*240 Loop.*as completed/);
 assert.equal(report.hoursPlan.through,'2027-01-04');
 assert.equal(readReport(bulletin.replace('January 4th','January 1st')).hoursPlan,undefined);
 assert.notEqual(readReport(bulletin.replace('- MDB','- Visitor'))?.kind,'partial-loop');
 assert.notEqual(readReport('Thu, Dec 31, 2026: Forbush Corner (Frederic, MI) Check back soon. - MDB Share! '+bulletin).kind,'partial-loop');
 const {ctx,el,run}=fake();
 ctx.document.getElementById=k=>['area-select','card-forbush','report-forbush','resort-report'].includes(k)?el(k):null;
 el('card-forbush').querySelector=()=>({textContent:'Forbush',href:'https://forbushcorner.com/'});
 el('area-select').value='forbush';
 ctx.Date=class extends Date{constructor(...args){super(...(args.length?args:[now]))}};
 ctx.fetch=async()=>({ok:true,json:async()=>({checked:now,reports:{forbush:report}})});
 let refresh;ctx.setInterval=fn=>{refresh=fn};
 run(read('winter.js'));await new Promise(r=>setImmediate(r));
 for(const id of ['report-forbush','resort-report']){
   assert.match(el(id).innerHTML,/1.5 km.*as completed.*Scheduled hours/);
   assert.doesNotMatch(el(id).innerHTML,/240 Loop open/);
 }
 now='2027-01-01T05:00Z';await refresh();
 assert.doesNotMatch(el('report-forbush').innerHTML,/1.5 km|240 Loop/);
 assert.match(el('report-forbush').innerHTML,/Scheduled hours/);
 now='2027-01-05T05:00Z';await refresh();
 assert.doesNotMatch(el('report-forbush').innerHTML,/Scheduled hours/);
});

test('New Year staff reports distinguish open distance, limited lifts and tubing across dates',async()=>{
 const {parse}=require(path.join(dir,'api/reports.js'));
 let now='2027-01-01T14:00Z';
 const f='Thu, Dec 31, 2026: Forbush Corner (Frederic, MI) 3.3k two-way man-made trails are open. Groomed for both skating and classic. Trails and ski shop open 9AM -5PM through January 4th. - MDB Share!';
 const h='Winter Operations Update: HANSON HILLS OPERATIONS UPDATE – December 31 -January 3, 2027 Thur–Sunday | 11am–5pm Daily Skiing &amp; Snowboarding The Bunny Hill and Bill Bonkowski Learn to Ski Area will be OPEN! The Bunny Hill Lift is the ONLY ski lift operating. All other downhill ski runs and lifts remain closed. Snow Tubing The Tubing Hill will be OPEN daily from 11am–5pm! Announcements';
 const readAt=(id,s)=>parse(id,s,Date.parse(now));
 const forbush=readAt('forbush',f),hanson=readAt('hanson',h);
 assert.equal(hanson.date,'2026-12-31');assert.equal(hanson.through,'2027-01-03');
 assert.equal(hanson.hoursPlan.hours,'11 a.m.–5 p.m.');assert.equal(hanson.tubingPlan.hours,'11 a.m.–5 p.m.');
 assert.equal(readAt('hanson',h.replace('11am–5pm Daily','hours pending')).hoursPlan,undefined);
 assert.equal(readAt('hanson',h.replace('will be OPEN','remain closed')),undefined);
 assert.equal(parse('hanson',h,Date.parse('2026-12-30T14:00Z')),undefined);
 assert.match(forbush.headline,/3.3 km.*two-way.*reported open/);
 assert.equal(forbush.hoursPlan.through,'2027-01-04');
 for(const s of [f.replace('MDB','Visitor'),f.replace('are open','may open')])assert.notEqual(readAt('forbush',s)?.kind,'open-distance');
 const {ctx,el,run}=fake();
 const ids=['area-select','resort-report','card-forbush','card-hanson','report-forbush','report-hanson'];
 ctx.document.getElementById=k=>ids.includes(k)?el(k):null;
 for(const id of ['forbush','hanson'])el('card-'+id).querySelector=()=>({textContent:id,href:'https://example.com/'});
 const sel=el('area-select');sel.value='hanson';
 ctx.Date=class extends Date{constructor(...a){super(...(a.length?a:[now]))}};
 let refresh,reports={};ctx.setInterval=fn=>{refresh=fn};
 ctx.fetch=async()=>({ok:true,json:async()=>({reports,checked:now})});
 run(read('winter.js'));await new Promise(r=>setImmediate(r));
 for(const data of [{},{forbush,hanson}]){
   reports=data;await refresh();
   for(const [id,match] of [['hanson',/Limited opening.*Bunny Hill lift only.*remain closed.*11 a.m.–5 p.m.*Jan 3.*Tubing/],['forbush',/3.3 km.*skate and classic.*trails and ski shop.*Jan 4/]]){
     sel.value=id;sel.change();assert.match(el('report-'+id).innerHTML,match);assert.match(el('resort-report').innerHTML,match);
   }
 }
 now='2027-01-03T18:00Z';await refresh();
 assert.match(el('report-hanson').innerHTML,/Limited opening/);
 assert.doesNotMatch(el('report-forbush').innerHTML,/3.3 km/);
 assert.match(el('report-forbush').innerHTML,/trails and ski shop/);
 now='2027-01-04T05:00Z';await refresh();
 assert.doesNotMatch(el('report-hanson').innerHTML,/Bunny Hill|Tubing|11 a.m./);
 reports={forbush:{date:'2027-01-04',headline:'Closed today'}};await refresh();
 assert.match(el('report-forbush').innerHTML,/Closed today/);
 assert.doesNotMatch(el('report-forbush').innerHTML,/trails and ski shop/);
});

test('Presque Isle uses only the latest riding conditions, separate from the Trail 998 caution',()=>{
 const {parse}=require(path.join(dir,'api/reports.js'));
 const latest='December 29, 2026 Trails have no snow cover and are currently impassable, though volunteers have cleared downed trees. See it in the app';
 const readReport=s=>parse('presque','Recent trail reports '+s,Date.parse('2026-12-31T14:00Z'));
 const r=readReport(latest+' December 2, 2026 Trail 998 has a washed-out culvert.');
 assert.equal(r.date,'2026-12-29');
 assert.match(r.headline,/No snow cover.*impassable.*cleared downed trees/);
 assert.doesNotMatch(readReport('December 31, 2026 New snow. See it in the app '+latest).headline,/impassable/);
 const card=read('snowmobiling.html').split('data-report="presque"')[1].split('</article>')[0];
 assert.match(card,/2026-12-29.*\n.*no snow cover.*impassable.*<\/p>\s*<p><b>Trail 998 caution.*Repairs remain unconfirmed/);
});
