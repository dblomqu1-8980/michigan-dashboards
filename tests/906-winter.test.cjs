/* Run with node --test tests/906-winter.test.cjs. No network or installed packages required. */
const test=require('node:test'), assert=require('node:assert/strict'), vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const dir=path.resolve(__dirname,'../sites/906');
const read=file=>fs.readFileSync(path.join(dir,file),'utf8');
const scripts=page=>[...read(page+'.html').matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/gi)].filter(m=>!m[1].includes('src='));
function fake(){
 const nodes={},element=()=>({style:{},classList:{add(){},remove(){},toggle(){}},children:[],appendChild(child){this.children.push(child)},dataset:{},setAttribute(){},addEventListener(k,f){this[k]=f}});
 const document={getElementById:id=>nodes[id]??=element(),createElement:element,createElementNS:element,querySelectorAll:()=>[],addEventListener(){}};
 const ctx={document,console,URL,URLSearchParams,AbortSignal,location:{search:'',href:'https://906dashboard.com/'},window:{dispatchEvent(){},addEventListener(){}},setInterval(){},clearInterval(){},fetch:async()=>{throw Error('Offline')},localStorage:{getItem(){}},navigator:{}};
 vm.createContext(ctx);
 return {ctx,run:js=>vm.runInContext(js,ctx),el:document.getElementById};
}
function load(page){
 if(page==='notices'){const box=fake();box.run(read('trail-notices.js').split('if(typeof window')[0]);return box}
 const box=fake(), js=scripts(page).map(m=>m[2]).sort((a,b)=>b.length-a.length)[0];
 box.run(js.split('(function init()')[0]);
 return box;
}
test('page scripts, structured data and assets parse',()=>{
 for(const name of fs.readdirSync(dir).filter(f=>/^(index|ski|trails|waterfalls|snowmobiling|hunting|privacy|aurora|fall)\.html$/.test(f))){
  for(const [,attrs,body] of scripts(name.slice(0,-5)))if(attrs.includes('ld+json'))JSON.parse(body);else new vm.Script(body,{filename:name});
 }
 for(const f of ['winter.js','weather-source.js','harvest-map.js','yooper-buddy/hero.js','api/reports.js','api/nws.js'])new vm.Script(read(f),{filename:f});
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
 assert.equal((await ctx.window.upWeather('KSAW')).temperature.value,0);assert.equal(calls,2);
 await assert.rejects(ctx.window.upWeather('MI'));
});
test('season boundaries and hours groups',()=>{
 const {run,el}=load('hunting');
 assert.equal(run("SEASONS.some(s=>s.name==='Early antlerless firearm')"),false);
 for(const [day,open] of [['2026-11-15',false],['2026-12-01',true],['2027-01-01',true],['2027-01-02',false]]){
  assert.equal(run("isOpenOn(SEASONS[0].ranges,'"+day+"')"),open);
 }
 run("renderHoursTable({todayISO:'2026-12-21',tz:'America/Detroit',sunrise:null,sunset:null});renderSeasons('2026-12-21')");
 assert.doesNotMatch(el('hours-tbl').innerHTML,/In season/);
 assert.match(el('season-grid').innerHTML,/Archery deer<span[^>]+>In season/);
 assert.match(el('season-grid').innerHTML,/Crow<span[^>]+>Closed/);
 assert.equal(run("COUNTIES.filter(c=>c.ct).length"),4);
});
test('all county selections, 2025 DNR Table 7',()=>{
 const {el,run}=fake();
 el('county-select').value='Marquette';run(read('harvest-map.js'));
 const data=run('HARVEST_2025');
 assert.equal(data.length,83);assert.equal(new Set(data.map(x=>x.id)).size,83);
 assert.equal(el('harvest-state-total').textContent,'281,572');
 assert.equal(el('harvest-county-total').textContent,'1,495');
 assert.equal(data.reduce((n,x)=>n+x.prior,0),287666);
 for(const x of data){
   assert.equal(x.antlered+x.antlerless,x.total);const s=el('harvest-county-select');s.value=x.name;s.change();
   assert.equal(el('harvest-county-total').textContent,x.total.toLocaleString('en-US'));
   assert.match(el('harvest-change').textContent,/2024/);
 }
});
test('all 17 area cards and zero natural snow',()=>{
 const {el,run}=load('ski');
 assert.equal(run('AREAS.length'),17);
 run("renderDirectories();renderSnow(DOWNHILL[0],{current:{time:'2026-12-21T10:00',snow_depth:0},daily:{time:['2026-12-21']}})");
 assert.match(el('snow-status').textContent,/natural/);assert.equal(el('st-fc').textContent,'—');
 assert.match(el('downhill-grid').innerHTML,/norwaymt.com/);
});
test('report parsing, stale years and invalid results',()=>{
 const {parse}=require(path.join(dir,'api/reports.js')), now=Date.parse('2026-12-21T17:00Z');
 const data={
 marquette:'12/20/2026 <b>Open Terrain:</b> Snowfield Chair servicing Snowfield run ● Surface Conditions: Groomed Base: 24”–36”',
 work:'12/21/2026 <tr><td>Ridge</td><td>O</td><td>X</td><td>Snowmaking</td></tr>',
 brule:'UPDATE: December 20, 2026 | We have 6 of 17 trails open: Log Jam, Sunrise, serviced by lifts.',
 snowriver:'Snowriver | December 21 Primary Trails 6 /53',alger:'Monday December 21, 2026 5:25AM Poor overall conditions',
 bigbay:'TRAIL REPORT Date: Monday, December 14, 2026 Overall Trail Rating: Poor',
 keweenaw:'Trail Conditions 12/14/26 We are awaiting snow to build a snow base.',
 harvest:'2026 Report Total 281,328 12/21/2026 08:50 AM'
 };
 for(const [id,text] of Object.entries(data)){assert.ok(parse(id,text,now)?.date,id);assert.ok(!parse(id,'<b>No report</b>',now));}
 assert.equal(parse('harvest',data.harvest,now).total,281328);
 assert.equal(parse('marquette',data.marquette.replace('Groomed','Groomed machine-made snow'),now).trails,'Groomed machine-made snow');
 assert.equal(parse('work',data.work,now).runs[0],'Ridge');
 assert.equal(parse('snowriver',data.snowriver,Date.parse('2026-12-22T17:00Z')).date,'2026-12-21');
 assert.ok(!parse('snowriver',data.snowriver,Date.parse('2026-12-24T17:00Z')));
 assert.ok(!parse('marquette',data.marquette.replace('2026','2027'),now));
});
test('winter cards retain dated sources and retire old opening details',()=>{
 const {ctx,run,el}=fake();
 const elements=new Set(['winter-highlights','ski-body']);
 ctx.document.getElementById=k=>elements.has(k)?el(k):null;
 ctx.document.hidden=true;
 ctx.Date=class extends Date {constructor(...args){super(...(args.length?args:['2026-12-24T16:00Z']))}};
 run(read('winter.js'));
 assert.match(el('winter-highlights').innerHTML,/Closed for skiing · Dec 24, 2026/);
 assert.match(el('winter-highlights').innerHTML,/Alpenglow reported open/);
 assert.match(el('ski-body').innerHTML,/Natural snow only/);
 assert.equal(el('ski-body').innerHTML.match(/winter-tile/g).length,10);
 ctx.Date=class extends Date {constructor(...args){super(...(args.length?args:['2026-12-30T16:00Z']))}};
 run(read('winter.js'));
 assert.doesNotMatch(el('winter-highlights').innerHTML,/Snowfield|Alpenglow|8 of 17|Closed Dec 24/);
});
test('unrecognized API groups and locations cannot trigger external fetch',async()=>{
 for(const api of ['reports','nws']){
  const handler=require(path.join(dir,'api',api+'.js'));
  const response={status(n){this.code=n;return this},json(){}};
  await handler({query:{key:'unknown',group:'unknown'}},response);
  assert.equal(response.code,400);
 }
});

test('natural-only card omits snowmaking guidance',()=>{
 const {ctx,run,el}=fake();
 const ids=new Set(['area-select','card-bohemia','resort-report']);
 ctx.document.getElementById=k=>ids.has(k)?el(k):null;
 ctx.document.hidden=true;
 el('area-select').value='bohemia';
 el('card-bohemia').querySelector=()=>({textContent:'Mount Bohemia',href:'https://www.mtbohemia.com/'});
 run(read('winter.js'));
 assert.match(el('resort-report').innerHTML,/No snowmaking/);
 assert.doesNotMatch(el('resort-report').innerHTML,/Snowmaking does not mean/);
});
test('fresh water and buoy readings only, no Erie on 906',()=>{
 const {recent,region}=require(path.join(dir,'api/_feeds.js'));
 assert.ok(recent(new Date(Date.now()-3600000).toISOString()));
 assert.equal(recent(new Date(Date.now()-14400000).toISOString()),false);
 assert.ok(region.lakes.every(c=>!c.name.includes('Erie')));
});

test('DNR records keep trail uses separate, remove duplicates and reject old seasons',()=>{
 const {parse}=require(path.join(dir,'api/reports.js'));
 const now=Date.parse('2026-12-21T17:00Z');
 const row={Peninsula:'Upper Peninsula',County:'Mackinac',TrailNamePrimary:'UP 483',SnowmobileName:'UP 483',OpenClosedStatusSnowmobile:'Temporarily Closed Due To Water On Trail',OpenClosedStatusORV:'-1',PublicComments:'12/14/2026: closed for the 2026-2027 season',last_edited_date:now};
 const feed=(...rows)=>JSON.stringify({features:rows.map(attributes=>({attributes}))});
 const old={...row,PublicComments:'12/09/2025: Reroute for logging.'};
 assert.equal(parse('reroutes',feed(old),now)[0].status,'caution');
 const mixed={...row,OpenClosedStatusSnowmobile:'Open',OpenClosedStatusORV:'Temporarily Closed',PublicComments:'ORV closure'};
 const data=feed(row,row,mixed,{...row,Peninsula:'Lower Peninsula'},{...row,PublicComments:'2025-2026 snowmobile season'});
 const result=parse('closures',data,now);
 assert.deepEqual(result.map(x=>[x.use,x.status]),[['Snowmobile','closed'],['ORV','closed']]);
 assert.equal(parse('closures',data,Date.parse('2027-01-02T06:00Z')).length,2);
 assert.equal(parse('closures',data,Date.parse('2027-12-02T06:00Z')).length,1);
 assert.equal(parse('reroutes',feed({...row,OpenClosedStatusSnowmobile:'Temporarily Open Reroute'}),now)[0].status,'rerouted');
 for(const json of [{error:{code:499}},{features:[],exceededTransferLimit:true},{features:[{}]}])assert.throws(()=>parse('closures',JSON.stringify(json),now));
});
test('DNR panel handles missing layers and treats notice content as text',async()=>{
 const {ctx,el,run}=load('notices');
 const notice={trail:'UP 483',use:'Snowmobile',county:'Mackinac',status:'closed',comment:'<img src=x>'};
 for(const [reports,expected] of [[{},'Live feed unavailable'],[{closures:[notice]},'Partial DNR data'],[{closures:[notice],reroutes:[]},'1 UP notice']]){
  ctx.fetch=async()=>({ok:true,json:async()=>({reports})});
  await run('fetchTrailClosures().then(renderTrails)');
  assert.equal(el('trails-badge').textContent,expected);
  assert.doesNotMatch(el('trails-body').innerHTML,/<img src=x>/);
  if(reports.closures)assert.match(el('trails-body').innerHTML,/UP 483/);
 }
 for(const page of ['snowmobiling.html']){
  assert.match(read(page),/Trail 109/);assert.match(read(page),/UP 483/);
 }
 assert.match(read('snowmobiling.html'),/UP 3, UP 150 and UP 107/);
});
test('season cards cover the Chippewa and Keweenaw exceptions without changing other counties',()=>{
 const {run,el}=load('hunting'),county=el('county-select'),grid=el('season-grid');
 county.value='Chippewa';
 run("setSeasonFilter('bear');renderSeasons('2026-10-21')");
 assert.match(grid.innerHTML,/Drummond Island · In season/);
 run("renderSeasons('2026-10-22')");
 assert.match(grid.innerHTML,/Mainland<span[^>]+>In season/);
 assert.match(grid.innerHTML,/Drummond Island · Closed/);
 run("setSeasonFilter('deer');renderSeasons('2026-12-21')");
 assert.match(grid.innerHTML,/DMU 117/); assert.match(grid.innerHTML,/one antlered deer/);
 assert.match(grid.innerHTML,/senior universal antlerless license/);
 county.value='Keweenaw';run("renderSeasons('2026-12-21')");
 assert.match(grid.innerHTML,/Isle Royale · Closed/);
 county.value='Iron';run("renderSeasons('2026-12-21')");
 assert.doesNotMatch(grid.innerHTML,/unit-note|Drummond|Isle Royale/);
 for(const c of run('COUNTIES')){
  county.value=c.name;
  run("renderSeasons('2027-01-02')");
  assert.match(grid.innerHTML,/Archery deer[^<]*<span[^>]+>Closed/);
  const rules=run("rulesFor(COUNTIES.find(c=>c.name==="+JSON.stringify(c.name)+"))");
  assert.match(rules[0].txt,/DMU 022 includes southern Iron/);
 }
});
test('holiday notices switch at local midnight and never convert snowmaking or projections to open runs',()=>{
 const {ctx,el,run}=fake();
 const ids=['winter-highlights','ski-body','area-select','resort-report','report-swedetown'];
 ctx.document.hidden=true;
 ctx.document.getElementById=k=>ids.includes(k)||k.startsWith('card-')?el(k):null;
 let now='2026-12-22T16:00:00Z';
 ctx.Date=class extends Date{constructor(...args){super(...(args.length?args:[now]))}};
 const sel=el('area-select');
 for(const a of load('ski').run('AREAS'))el('card-'+a.id).querySelector=()=>({textContent:a.name,href:a.url});
 sel.value='marquette';run(read('winter.js'));
 const card=id=>{sel.value=id;sel.change();return el('resort-report').innerHTML};
 assert.match(card('marquette'),/Scheduled · Dec 22, 2026 · 10 a.m.–8 p.m. ET/);assert.doesNotMatch(card('marquette'),/Closed for skiing|Resort report · Dec 23/);
 assert.match(card('swedetown'),/bare spots/);
 assert.match(card('snowriver'),/Jackson Creek Summit only/);
 assert.doesNotMatch(card('snowriver'),/5 of 53|Alpenglow reported open/);
 assert.doesNotMatch(card('pine'),/runs open|Resort-announced opening day/);
 assert.match(card('bohemia'),/target · Dec 29/);assert.doesNotMatch(card('bohemia'),/Snowmaking reported/);
 assert.match(card('ripley'),/Closed for skiing/);
 assert.match(card('zion'),/Opening unconfirmed/);
 assert.doesNotMatch(card('zion'),/Scheduled ·/);
 // Marquette follows Eastern midnight; Norway follows Central midnight.
 now='2026-12-23T05:01Z';
 assert.match(card('marquette'),/Closed for skiing/);
 assert.doesNotMatch(card('marquette'),/Snowfield Chairlift/);
 assert.match(card('swedetown'),/Closed today/);
 assert.match(card('norway'),/Closed for skiing/);
 now='2026-12-23T16:00Z';
 assert.match(card('brule'),/8 of 17 trails reported open/);
 assert.match(card('brule'),/3 of 11 lifts listed open/);
 assert.match(card('powderhorn'),/0 of 47 trails listed open/);
 assert.match(card('powderhorn'),/Opening scheduled · Dec 26/);
 assert.match(card('snowriver'),/5 of 53/);assert.match(card('snowriver'),/Alpenglow reported open/);
 assert.match(el('winter-highlights').innerHTML,/Closed for skiing/);
 now='2026-12-24T16:00Z';
 assert.match(card('marquette'),/Closed for skiing · Dec 24, 2026/);
 assert.match(card('marquette'),/Closed Dec 24 to protect the snow base. Closed Dec 25. Dec 26 lifts scheduled for 9 a.m.–9 p.m. ET, weather permitting/);
 assert.doesNotMatch(card('marquette'),/10 a.m.–3 p.m./);
 assert.match(card('pine'),/Resort-announced opening day · Dec 26/);assert.match(card('pine'),/pinemountainresort.com\/skiing\//);
 assert.match(card('abr'),/Trails closed Dec 23 due to rain. Reopening unconfirmed/);
 assert.doesNotMatch(card('marquette'),/Snowfield Chairlift/);
 assert.match(card('norway'),/Scheduled · Dec 24, 2026 · 10 a.m.–4 p.m. CT/);
 assert.match(card('swedetown'),/Reopening unconfirmed/);
 now='2026-12-25T05:30Z';
 assert.match(card('marquette'),/Closed for skiing/);assert.match(card('norway'),/10 a.m.–4 p.m. CT/);
 now='2026-12-25T06:00Z';
 assert.match(card('norway'),/Closed for skiing/);
 assert.doesNotMatch(card('zion'),/Scheduled ·/);
 assert.doesNotMatch(card('swedetown'),/bare spots/);
 now='2026-12-25T13:07Z';
 assert.match(card('abr'),/Dec 25 reopening announced · rolled snow over ice, ungroomed/);
 assert.match(card('abr'),/\$5 day passes/);
 assert.match(card('abr'),/thursday-december-24-605-pm/);
 assert.doesNotMatch(card('abr'),/Reopening unconfirmed|No grooming was reported Dec 23/);
 assert.match(card('swedetown'),/10 trails groomed by 8:07 a.m. ET/);
 assert.match(card('swedetown'),/grooming alone does not confirm reopening/);
 assert.match(el('report-swedetown').innerHTML,/10 trails groomed/);
 assert.doesNotMatch(card('swedetown'),/Reopening unconfirmed after Dec 23/);
 now='2026-12-26T16:00Z';
 assert.match(card('abr'),/Grooming report · Dec 25, 2026 · 4:04 p.m. CT/);
 assert.match(card('abr'),/Skiers on ungroomed trails · grooming reassessment planned Dec 26/);
 assert.match(card('abr'),/friday-december-25-404-pm/);
 assert.doesNotMatch(card('abr'),/Partial grooming hoped for Dec 26/);
 assert.match(card('swedetown'),/Grooming board · Dec 26, 2026/);
 assert.match(card('swedetown'),/12 trails groomed by 7:51 a.m. ET/);
 assert.match(card('swedetown'),/Pine Ridge, Ed’s/);
 assert.match(card('swedetown'),/grooming alone does not confirm reopening/);
 assert.match(card('powderhorn'),/4 of 47 trails listed open/);
 assert.match(card('powderhorn'),/3 of 10 lifts listed open/);
 assert.doesNotMatch(card('powderhorn'),/Opening scheduled|Terrain opening unconfirmed/);
 assert.doesNotMatch(card('marquette'),/Closed Dec 25|Snowfield/);
 assert.match(card('ripley'),/9 a.m.–5 p.m. ET/);
 assert.match(card('bohemia'),/Opening target · Dec 29, weather permitting/);
 assert.doesNotMatch(card('bohemia'),/runs open|lifts open/);
 now='2026-12-27T06:00Z';
 for(const k of ['powderhorn','pine'])assert.doesNotMatch(card(k),/Opening (?:target|scheduled)|Resort-announced opening day/);
 assert.doesNotMatch(card('abr'),/Reopening unconfirmed|Partial grooming hoped for Dec 26|Dec 25 reopening announced|grooming reassessment planned Dec 26/);
 assert.doesNotMatch(card('swedetown'),/12 trails groomed|10 trails groomed|Reopening unconfirmed|bare spots/);
 now='2026-12-30T06:00Z';
 assert.doesNotMatch(card('bohemia'),/Opening target/);
 now='2027-01-01T16:00Z';
 assert.match(card('zion'),/Opening unconfirmed/);assert.match(card('zion'),/2–8 p.m. CT/);
 now='2027-01-04T16:00Z';assert.match(card('zion'),/Closed for skiing/);
});
test('Ski Brule recognizes the current snowmaking wording separately from open trails',()=>{
 const report=require(path.join(dir,'api/reports.js')).parse('brule','UPDATE: December 20, 2026 | 6 of 17 trails open: Log Jam, Bunny, serviced by lifts. Teams continue making snow on Rapids and Big Bear.',Date.parse('2026-12-21T16:00Z'));
 assert.match(report.headline,/6 of 17/);assert.match(report.trails,/Log Jam/);assert.equal(report.making,'Rapids and Big Bear');
});

test('Ski Brule dated terrain forecast and grooming delay are distinct from open counts',()=>{
 const {parse}=require(path.join(dir,'api/reports.js')), now=Date.parse('2026-12-22T17:00Z');
 const raw='UPDATE: December 21, 2026 | Beginning Tuesday, December 22, enjoy 8 of 17 trails open: Log Jam, Bunny, Maple Syrup and Homestead, serviced by lifts. Maple Syrup and Homestead will open December 22! Both trails may open after 9 AM as crews finish grooming. Snowmaking continues on Rapids and Big Bear.';
 const r=parse('brule',raw,now);assert.equal(r.headline,'8 of 17 trails listed for Dec 22');assert.match(r.openingNote,/after 9 a.m. CT/);assert.equal(r.making,'Rapids and Big Bear');
 const actual=raw+' Snowbase 36" – 60" Trail Report &middot; 8 of 17 Open Lift Report · 3 of 11 Open';
 const board=parse('brule',actual,Date.parse('2026-12-23T16:00Z'));
 assert.equal(board.boardDate,'2026-12-23');assert.equal(board.headline,'8 of 17 trails reported open');assert.equal(board.liftHeadline,'3 of 11 lifts listed open');assert.equal(board.base,'36–60 in');assert.ok(!board.openingNote);
 assert.ok(!parse('brule',actual,Date.parse('2026-12-26T16:00Z')).boardDate);
 const {ctx,run,el}=fake();const ids=['winter-highlights','ski-body'];ctx.document.getElementById=k=>ids.includes(k)?el(k):null;ctx.document.hidden=true;
 let stamp='2026-12-23T18:00Z';ctx.Date=class extends Date{constructor(...args){super(...(args.length?args:[stamp]))}};
 run(read('winter.js'));assert.match(el('winter-highlights').innerHTML,/8 of 17 trails reported open/);assert.doesNotMatch(el('ski-body').innerHTML,/may open after 9 a.m. CT/);
 stamp='2026-12-25T06:01Z';run(read('winter.js'));assert.doesNotMatch(el('winter-highlights').innerHTML,/8 of 17|may open after 9/);
});
test('Iron County SLW bridge restriction is prominent and scoped to the bridge',()=>{
 const page=read('snowmobiling.html');const section=page.match(/<p id="iron-slw">[\s\S]*?<\/p>/)[0];
 assert.match(section,/Iron County · SLW Route bridge/);assert.match(section,/one-ton weight limit/);assert.match(section,/not be groomed/);assert.match(section,/objectIds=7970/);assert.match(section,/Dec 11, 2026/);assert.ok(page.indexOf(section)<page.indexOf('<details><summary>Snowmobile closures'));
});

test('weather closures and yearless reports remain dated across the holiday rollover',()=>{
 const {parse}=require(path.join(dir,'api/reports.js'));
 const now=Date.parse('2026-12-23T16:00Z');
 const mq='12/22/2026 Open Terrain: Snowfield Chairlift servicing Snowfield run ● Surface Conditions: Freshly groomed machine-made snow Operating Schedule for the following 9 Days, weather dependent: 𝘞𝘦𝘥𝘯𝘦𝘴𝘥𝘢𝘺, 12/23: CLOSED due to weather 𝘛𝘩𝘶𝘳𝘴𝘥𝘢𝘺, 12/24: 10𝘢𝘮-3𝘱𝘮 𝘍𝘳𝘪𝘥𝘢𝘺, 12/25: CLOSED Base: 24”–36”';
 const report=parse('marquette',mq,now);
 assert.deepEqual(report.closedDates,['2026-12-23','2026-12-25']);assert.equal(report.date,'2026-12-22');assert.match(report.headline,/Snowfield/);
 assert.equal(parse('marquette','12/23/2026 Closed today due to weather. Open Terrain: Snowfield ● Surface Conditions: Snow',now).closedToday,true);
 assert.equal(parse('snowriver','Snowriver | December 22 Trails Primary 4 / 53 Lifts Open 0 / 10',now).headline,'4 of 53 primary trails listed');
 assert.equal(parse('snowriver','Snowriver | December 31 Primary Trails 4 / 53',Date.parse('2027-01-01T16:00Z')).date,'2026-12-31');
 assert.ok(!parse('snowriver','Snowriver | January 2 Primary Trails 4 / 53',Date.parse('2027-01-01T16:00Z')));
 assert.ok(!parse('snowriver','Snowriver | February 30 Primary Trails 4 / 53',Date.parse('2027-03-02T16:00Z')));
 const powder='Groomers Report 12/22/26 Big Powderhorn will open for the season on Saturday, December 26 0/9 Open Lifts 0/47 Open Trails';
 const p=parse('powderhorn',powder,now);assert.equal(p.openingTarget,'2026-12-26');assert.equal(p.headline,'0 of 47 trails listed open');assert.equal(p.liftHeadline,'0 of 9 lifts listed open');
 assert.ok(!parse('powderhorn','0/9 Open Lifts 0/47 Open Trails',now));
});

test('Marquette revised schedule heading and empty terrain are valid dated closures, not feed failures',()=>{
 const {parse}=require(path.join(dir,'api/reports.js'));
 const raw='12/23/2026 The Mountain Shop is open 10 AM – 3 PM. Today’s Detail ● Hours: Closed to preserve the snow base ● Open Terrain: ● Surface Conditions: Groomed machine-made snow Operating Schedule now through the 27th, weather dependent: 𝘞𝘦𝘥𝘯𝘦𝘴𝘥𝘢𝘺, 12/23: CLOSED due to weather 𝘛𝘩𝘶𝘳𝘴𝘥𝘢𝘺, 12/24: CLOSED due to weather 𝘍𝘳𝘪𝘥𝘢𝘺, 12/25: CLOSED– Merry Christmas! 𝘚𝘢𝘵𝘶𝘳𝘥𝘢𝘺, 12/26: 9am–9pm';
 const now=Date.parse('2026-12-24T16:00Z');
 const r=parse('marquette',raw,now);
 assert.equal(r.date,'2026-12-23');
 assert.equal(r.closedToday,true);
 assert.deepEqual(r.closedDates,['2026-12-23','2026-12-24','2026-12-25']);
 assert.equal(r.headline,'Closed for the day');assert.equal(r.trails,undefined);
 assert.equal(parse('marquette','12/24/2026 Today’s Detail ● Hours: Closed to preserve the snow base ● Open Terrain:',now).closedToday,true);
 assert.equal(parse('marquette','12/24/2026 Shop Hours: Closed. Today’s Detail ● Hours: 9–4 ● Open Terrain: Snowfield Chairlift servicing Snowfield run ● Surface Conditions: Snow',now).closedToday,undefined);
 assert.equal(parse('marquette','12/24/2026 Today’s Detail ● Hours: 9–4 ● Open Terrain: Snowfield Chairlift servicing Snowfield run ● Surface Conditions: Snow Operating Schedule now through the 27th: Friday, 12/25: CLOSED',now).closedToday,undefined);
});
test('Marquette holiday date range uses first date and explicit closures only',()=>{
 const {parse}=require(path.join(dir,'api/reports.js'));
 const raw='12/23-24-25/2026 𝐇𝐨𝐥𝐢𝐝𝐚𝐲 𝐎𝐩𝐞𝐫𝐚𝐭𝐢𝐨𝐧𝐬 𝐔𝐩𝐝𝐚𝐭𝐞: Today’s Detail ● Hours: Closed to preserve the snow base ● Open Terrain: ● Surface Conditions: Groomed machine-made snow Operating Schedule through the 27th, weather dependent: 𝘞𝘦𝘥𝘯𝘦𝘴𝘥𝘢𝘺, 12/23: CLOSED due to weather 𝘛𝘩𝘶𝘳𝘴𝘥𝘢𝘺, 12/24: CLOSED due to weather 𝘍𝘳𝘪𝘥𝘢𝘺, 12/25: CLOSED– Merry Christmas! 𝘚𝘢𝘵𝘶𝘳𝘥𝘢𝘺, 12/26: 9am–9pm';
 const now=Date.parse('2026-12-25T13:07Z');
 const r=parse('marquette',raw,now);
 assert.deepEqual(r,{date:'2026-12-23',headline:'Closed for the day',closedDates:['2026-12-23','2026-12-24','2026-12-25'],closedToday:true});
 assert.ok(!parse('marquette',raw.replace('12/23-24-25/2026','12/26-27-28/2026'),now));
 assert.ok(!parse('marquette',raw.replace('12/23-24-25/2026','2/30-31/2026'),now));
 assert.deepEqual(parse('marquette',raw.replace('12/23-24-25/2026','12/23–24–25/2026'),now),r);
});
test('Snowriver names actual dated terrain separately from the holiday forecast',()=>{
 const {parse}=require(path.join(dir,'api/reports.js')),now=Date.parse('2026-12-24T16:00Z');
 const forecast='Alpenglow is now open! Jackson Creek Summit holiday outlook. Snowriver | December 23';
 const raw=forecast+' Jackson Creek Summit will be open today 9am–4pm. Alpenglow is now open! Snowmaking will continue as conditions allow. Lifts 0 /10 Primary Trails 5 /53';
 const r=parse('snowriver',raw,now);
 assert.equal(r.date,'2026-12-23');assert.equal(r.headline,'5 of 53 primary trails listed');
 assert.match(r.openingNote,/Alpenglow reported open at Jackson Creek Summit/);
 assert.equal(r.making,'Planned as conditions allow');
 assert.equal(parse('snowriver',forecast+' Jackson Creek Summit may open Alpenglow. Lifts 0 /10 Primary Trails 5 /53',now).openingNote,undefined);
 assert.equal(parse('snowriver',forecast+' Jackson Creek Summit will be open. Lifts 0 /10 Primary Trails 5 /53',now).openingNote,undefined);
});
test('fresh same-day Marquette terrain supersedes a reviewed closure; a newer explicit closure supersedes scheduled hours',async()=>{
 const {ctx,run,el}=fake();
 const ids=['winter-highlights','ski-body','area-select','resort-report','card-marquette'];
 ctx.document.getElementById=k=>ids.includes(k)?el(k):null;
 const sel=el('area-select');sel.value='marquette';
 el('card-marquette').querySelector=()=>({textContent:'Marquette Mountain',href:'https://www.marquettemountain.com/'});
 let stamp='2026-12-24T17:00Z', reports={marquette:{date:'2026-12-24',headline:'Snowfield Chairlift servicing Snowfield run',closedDates:['2026-12-25']}};
 ctx.Date=class extends Date{constructor(...args){super(...(args.length?args:[stamp]))}};
 ctx.fetch=async()=>({ok:true,json:async()=>({checked:stamp,reports})});
 let refresh;
 ctx.setInterval=fn=>{refresh=fn};
 run(read('winter.js'));await new Promise(r=>setImmediate(r));
 assert.match(el('resort-report').innerHTML,/Snowfield Chairlift/);
 assert.doesNotMatch(el('resort-report').innerHTML,/Closed for skiing|Closed Dec 24/);
 assert.match(el('winter-highlights').innerHTML,/Snowfield Chairlift/);
 stamp='2026-12-26T16:00Z';reports={marquette:{date:'2026-12-26',headline:'Closed for the day',closedToday:true,closedDates:['2026-12-26']}};
 await refresh();
 assert.match(el('resort-report').innerHTML,/Closed for skiing · Dec 26, 2026/);
 assert.doesNotMatch(el('resort-report').innerHTML,/Scheduled ·|Snowfield Chairlift/);
});

test('Powderhorn opening-day board accepts nine or ten lifts without treating scheduled hours as open terrain',()=>{
 const {parse}=require(path.join(dir,'api/reports.js')), now=Date.parse('2026-12-26T13:06Z');
 assert.equal(load('ski').run("AREAS.find(a=>a.id==='powderhorn').lifts"),'9 chairlifts + tow');
 const opening='Groomers Report 12/26/2026 Big Powderhorn will open for the season on Saturday, December 26';
 const report=parse('powderhorn',opening+' 3/10 Open Lifts 4/47 Open Trails',now);
 assert.deepEqual(report,{date:'2026-12-26',headline:'4 of 47 trails listed open',liftHeadline:'3 of 10 lifts listed open'});
 assert.equal(parse('powderhorn',opening+' 0/10 Open Lifts 0/47 Open Trails',now).headline,'0 of 47 trails listed open');
 assert.equal(parse('powderhorn',opening+' 3/9 Open Lifts 4/47 Open Trails',now).liftHeadline,'3 of 9 lifts listed open');
 for(const invalid of ['11/10 Open Lifts 4/47 Open Trails','3/10 Open Lifts 48/47 Open Trails','3/0 Open Lifts 4/47 Open Trails','3/10 Open Lifts','4/47 Open Trails']) assert.ok(!parse('powderhorn',opening+' '+invalid,now));
 assert.ok(!parse('powderhorn',opening.replace('12/26/2026','12/27/2026')+' 3/10 Open Lifts 4/47 Open Trails',now));
});


test('Dec 28 Marquette hours and Mont Ripley board recognized without guessing hours',()=>{
 const {parse}=require(path.join(dir,'api/reports.js')),now=Date.parse('2026-12-28T14:00Z');
 const mq='12/28/2026 Open today. Today’s Detail Hours: 10 AM - 8 PM Open Terrain: Snowfield, Chute, Nastar, Logan’s to Snowfield Surface Conditions: Groomed machine-made snow Base: 24”–36”';
 const r=parse('marquette',mq,now);
 assert.equal(r.hours,'10 a.m.–8 p.m. ET');assert.match(r.headline,/Snowfield/);
 assert.equal(parse('marquette',mq.replace('Today’s Detail','Shop'),now).hours,undefined);
 const ripley='Snow/Trail Report Fast Facts Trails Open 2/25 Lifts Open 1/3 Snow Base New Snow Total Snowfall this season 11" Percent of Terrain Open Last Updated: 12/27/26';
 assert.deepEqual(parse('ripley',ripley,now),{date:'2026-12-27',headline:'2 of 25 trails reported open',liftHeadline:'1 of 3 lifts reported open'});
 assert.equal(parse('ripley',ripley.replace('2/25','26/25'),now),undefined);
 assert.equal(parse('ripley',ripley.replace('12/27/26','12/29/26'),now),undefined);
});
test('Dec 28 ski and Nordic updates are date-scoped, and Ripley holiday hours are not inferred',()=>{
 const {ctx,el,run}=fake(),ids=['area-select','resort-report','winter-highlights','ski-body',...['ripley','bohemia','marquette','abr','swedetown'].flatMap(id=>['card-'+id,'report-'+id])];
 let now='2026-12-28T14:00Z';
 ctx.Date=class extends Date{constructor(...args){super(...(args.length?args:[now]))}};
 ctx.document.hidden=true;ctx.document.getElementById=k=>ids.includes(k)?el(k):null;
 for(const k of ['ripley','bohemia','marquette','abr','swedetown'])el('card-'+k).querySelector=()=>({textContent:k,href:'https://example.com'});
 el('area-select').value='marquette';run(read('winter.js'));
 const card=id=>{el('area-select').value=id;el('area-select').change();return el('resort-report').innerHTML};
 assert.match(card('marquette'),/10 a.m.–8 p.m. ET/);
 assert.match(card('ripley'),/2 of 25 trails reported open/);assert.match(card('ripley'),/1 of 3 lifts reported open/);assert.match(card('ripley'),/lift hours unconfirmed/);assert.doesNotMatch(card('ripley'),/Scheduled ·.*9 a.m.–5 p.m./);
 assert.match(card('bohemia'),/more natural snow is needed/);assert.doesNotMatch(card('bohemia'),/Opening target/);
 assert.match(card('abr'),/20–25 km groomed/);assert.match(card('abr'),/Monday grooming is not yet confirmed/);
 assert.match(card('swedetown'),/4 trails groomed by 8:09 a.m. ET/);assert.match(card('swedetown'),/shortened Relentless/);
 assert.match(el('report-swedetown').innerHTML,/4 trails groomed/);
 now='2026-12-29T06:00Z';assert.match(card('marquette'),/Scheduled · Dec 29, 2026 · 10 a.m.–8 p.m./);assert.doesNotMatch(card('abr'),/20–25 km groomed/);assert.doesNotMatch(card('swedetown'),/4 trails groomed/);
 now='2027-01-01T16:00Z';assert.match(card('ripley'),/1–8 p.m. ET/);assert.doesNotMatch(card('ripley'),/2 of 25 trails/);
});

test('Marquette board requires complementary visible status markers; snowmaking remains separate',()=>{
 const {parse}=require(path.join(dir,'api/reports.js')),now=Date.parse('2026-12-29T14:00Z');
 const td=(value,css='')=>'<td class="'+css+'">'+value+'</td>';
 const row=(...cells)=>'<tr>'+cells.join('')+'</tr>';
 const head=label=>row(td(''),td(label),td('Open'),td('Closed'),td('Notes'));
 const mark=(name,open,note='')=>row(td(''),td(name),td('O',open?'s8':'s7'),td('X',open?'s7':'s8'),td(note));
 const raw='<style>.s7{background-color:#ffffff;color:#ffffff;}.s8{background-color:#ffffff;color:#000000;}</style>12/29/2026'+
  head('West Side')+mark('Ridge',false,'Snowmaking')+mark('New Ridge',true,'Access via Chute connector')+mark('Snowfield',true)+
  head('East Side &amp; Back Country')+mark('Freefall **',false)+head('Lift Status')+mark('Snowfield Chair',true)+mark('River Chair',false)+row(td('Key'));
 const r=parse('work',raw,now);
 assert.deepEqual(r.openTrails,['New Ridge','Snowfield']);
 assert.deepEqual(r.openLifts,['Snowfield Chair']);
 assert.deepEqual(r.runs,['Ridge']);assert.deepEqual(r.accessNotes,['New Ridge: Access via Chute connector']);
 for(const bad of [raw.replace(/<style>.*?<\/style>/,''),raw.replace('color:#000000','color:#ffffff'),raw.replace('Lift Status','Unknown'),raw.replace(/class="s8">O/,'class="s7">O')]){
   const result=parse('work',bad,now);assert.deepEqual(result.runs,['Ridge']);assert.equal(result.openTrails,undefined);
 }
 assert.equal(parse('work',raw.replace('12/29/2026','12/30/2026'),now),undefined);
});
test('Dec 29 Marquette board, peak lift schedule and date-scoped Nordic bulletins on both page surfaces',async()=>{
 const {ctx,el,run}=fake(),ids=['area-select','resort-report','winter-highlights','ski-body',...['marquette','abr','swedetown'].flatMap(id=>['card-'+id,'report-'+id])];
 let now='2026-12-29T14:00Z';ctx.Date=class extends Date{constructor(...args){super(...(args.length?args:[now]))}};
 ctx.document.getElementById=k=>ids.includes(k)?el(k):null;
 for(const k of ['marquette','abr','swedetown'])el('card-'+k).querySelector=()=>({textContent:k,href:'https://example.com'});
 let reports={marquette:{date:'2026-12-28',headline:'Old terrain',base:'24–36 in',hours:'1–8 p.m. ET'},work:{date:'2026-12-29',openTrails:['New Ridge','Chute','Snowfield','Nastar',"Logan’s Run"],openLifts:['Snowfield Chair'],accessNotes:['New Ridge: access via Chute connector'],runs:['Lower Ridge']}};
 ctx.fetch=async()=>({ok:true,json:async()=>({checked:now,reports})});let refresh;ctx.setInterval=fn=>{refresh=fn};
 const sel=el('area-select');sel.value='marquette';run(read('winter.js'));await new Promise(r=>setImmediate(r));
 const card=id=>{sel.value=id;sel.change();return el('resort-report').innerHTML};
 for(const html of [card('marquette'),el('report-marquette').innerHTML,el('winter-highlights').innerHTML]){
   assert.match(html,/Operator terrain board · Dec 29, 2026/);assert.match(html,/New Ridge, Chute, Snowfield, Nastar/);
   assert.match(html,/Snowfield Chair marked open/);assert.match(html,/access via Chute connector/);
   assert.match(html,/Scheduled · Dec 29, 2026 · 10 a.m.–8 p.m. ET/);assert.match(html,/Snowmaking · Dec 29, 2026/);
   assert.match(html,/24–36 in · Dec 28, 2026 report/);assert.doesNotMatch(html,/Old terrain|1–8 p.m./);
 }
 for(const html of [card('abr'),el('report-abr').innerHTML])assert.match(html,/no new grooming planned Dec 29/);
 for(const html of [card('swedetown'),el('report-swedetown').innerHTML])assert.match(html,/Valley classic track reset.*Thin spots remain, especially on Birch/);
 reports={...reports,marquette:{date:'2026-12-29',headline:'Closed for the day',closedToday:true}};
 await refresh();assert.match(card('marquette'),/Closed for skiing/);assert.doesNotMatch(card('marquette'),/Snowfield Chair marked open|Scheduled ·/);
 now='2026-12-30T14:00Z';assert.doesNotMatch(card('abr'),/no new grooming planned Dec 29/);assert.doesNotMatch(card('swedetown'),/Valley classic track reset/);
 now='2027-01-01T14:00Z';assert.match(card('marquette'),/Scheduled · Jan 1, 2027 · 10 a.m.–9 p.m. ET/);assert.doesNotMatch(card('marquette'),/Snowfield Chair marked open/);
 now='2027-01-04T14:00Z';assert.doesNotMatch(card('marquette'),/Scheduled ·/);
});

test('Brule uses the last covered day across New Year and retires a stale board',()=>{
 const {parse}=require(path.join(dir,'api/reports.js'));
 const raw='Power Tilled &amp; Groomed Surface UPDATE: December 28, 29 &amp; 30, 2026 | We have 12 of 17 open trails! Snowmaking efforts shifting to Whitewater, Spillway and the Rapids as weather permits. Snowbase 36&quot; &#8211; 60&quot;';
 const board=' Trail Report · 12 of 17 Open Lift Report · 8 of 11 Open';
 const readAt=(s,day)=>parse('brule',s,Date.parse(day+'T14:00Z'));
 const r=readAt(raw+board,'2027-01-01');
 assert.equal(r.date,'2026-12-28');assert.equal(r.bulletinThrough,'2026-12-30');
 assert.equal(r.boardDate,'2027-01-01');assert.match(r.liftHeadline,/8 of 11/);
 assert.equal(r.surface,'Power-tilled and groomed');assert.equal(r.base,'36–60 in');
 assert.equal(r.making,'Whitewater, Spillway and the Rapids');
 assert.match(readAt(raw,'2027-01-01').headline,/12 of 17/);
 assert.equal(readAt(raw+board,'2027-01-03').boardDate,undefined);
 assert.equal(readAt(raw+board,'2026-12-28').bulletinThrough,undefined);
 const {ctx,run,el}=fake();
 ctx.document.getElementById=k=>['area-select','card-brule','report-brule','resort-report'].includes(k)?el(k):null;
 ctx.document.hidden=true;el('area-select').value='brule';
 el('card-brule').querySelector=()=>({textContent:'Ski Brule',href:'https://skibrule.com/'});
 let now='2027-01-01T15:00Z';
 ctx.Date=class extends Date{constructor(...a){super(...(a.length?a:[now]))}};
 run(read('winter.js'));
 for(const id of ['report-brule','resort-report'])assert.match(el(id).innerHTML,/checked Jan 1, 2027.*12 of 17.*Dec 30, 2026.*Power-tilled.*36–60 in.*Whitewater.*9 a.m.–4 p.m. CT/);
 now='2027-01-04T06:00Z';el('area-select').change();
 assert.doesNotMatch(el('resort-report').innerHTML,/12 of 17|9 a.m.–4 p.m./);
});

test('Ski Brule combined holiday dates preserve planned openings and separate board status',()=>{
 const {parse}=require(path.join(dir,'api/reports.js'));
 const raw='UPDATE: December 28 &amp; 29, 2026 | Gentle Ben is done &amp; Timberdoodle will open today, likely after 10AM, bringing us to 12 of 17 open trails! Snowmaking efforts shifting to Whitewater, Spillway and the Rapids as weather permits. Snowbase 36" – 60" Trail Report · 12 of 17 Open Trails Lift Report · 8 of 11 Open Lifts';
 const r=parse('brule',raw,Date.parse('2026-12-29T13:46Z'));
 assert.equal(r.date,'2026-12-28');assert.equal(r.boardDate,'2026-12-29');assert.equal(r.headline,'12 of 17 trails listed open');assert.equal(r.liftHeadline,'8 of 11 lifts listed open');assert.equal(r.base,'36–60 in');assert.equal(r.making,'Whitewater, Spillway and the Rapids');assert.match(r.openingNote,/Timberdoodle was planned to open after 10 a.m. CT/);
 assert.equal(parse('brule',raw,Date.parse('2026-12-27T16:00Z')),undefined);
});


test('Dec 30 Nordic and downhill notes are explicitly dated, appear in cards and selected panel, and expire',async()=>{
 const {ctx,el,run}=fake(),names=['abr','swedetown','pine','bohemia'],ids=['area-select','resort-report','winter-highlights','ski-body',...names.flatMap(id=>['card-'+id,'report-'+id])];
 let now='2026-12-30T14:00Z';ctx.Date=class extends Date{constructor(...args){super(...(args.length?args:[now]))}};
 ctx.document.getElementById=k=>ids.includes(k)?el(k):null;
 for(const k of names)el('card-'+k).querySelector=()=>({textContent:k,href:'https://example.com'});
 ctx.fetch=async()=>({ok:true,json:async()=>({checked:now,reports:{}})});
 const sel=el('area-select');sel.value='abr';run(read('winter.js'));await new Promise(r=>setImmediate(r));
 const card=id=>{sel.value=id;sel.change();return el('resort-report').innerHTML};
 for(const [id,pattern] of [['abr',/Dec 29, 2026 · 7:05 p.m. CT.*Firm, fast skate deck.*limited classic tracks.*Grooming paused/],['swedetown',/Dec 29, 2026 · 11:47 p.m. ET.*Skate deck refreshed.*Pine Ridge and Mama Bear/],['pine',/Dec 29, 2026.*Hematite chair and Bunny Hill tow reported open.*Dec 29 hours were/],['bohemia',/Not yet open per Dec 27.*after Jan 3.*no confirmed date/]]){
   assert.match(card(id),pattern);assert.match(el('report-'+id).innerHTML,pattern);
 }
 assert.doesNotMatch(card('pine'),/Scheduled · Dec 30/);
 now='2026-12-31T14:00Z';
 assert.doesNotMatch(card('abr'),/Firm, fast skate deck/);assert.doesNotMatch(card('swedetown'),/Skate deck refreshed/);assert.doesNotMatch(card('pine'),/Hematite chair/);
 now='2027-01-04T14:00Z';assert.doesNotMatch(card('bohemia'),/regional outlook projects/);
});
