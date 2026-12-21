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
 const box=fake(), js=scripts(page).map(m=>m[2]).sort((a,b)=>b.length-a.length)[0];
 box.run(js.split(page==='index'?'initAdminMode();':'(function init()')[0]);
 return box;
}
test('page scripts, structured data and assets parse',()=>{
 for(const name of fs.readdirSync(dir).filter(f=>/^(index|ski|trails|waterfalls|snowmobiling|hunting|privacy|aurora|fall)\.html$/.test(f))){
  for(const [,attrs,body] of scripts(name.slice(0,-5)))if(attrs.includes('ld+json'))JSON.parse(body);else new vm.Script(body,{filename:name});
 }
 for(const f of ['winter.js','weather-source.js','harvest-map.js','yooper-buddy/hero.js','api/reports.js','api/nws.js'])new vm.Script(read(f),{filename:f});
});
test('unavailable feeds, valid zero and partial routes',async()=>{
 const {run,el,ctx}=load('index');
 run("renderTraffic(deriveTraffic({stations:[]}));renderAlerts({error:'offline'});renderBridge({ok:false})");
 assert.match(el('sbv-roads').textContent,/0\/6/);assert.doesNotMatch(el('traffic-body').innerHTML,/Score 0/);
 for(const id of ['sbv-alerts','sbv-bridge'])assert.equal(el(id).textContent,'Unknown');
 run('renderAlerts({upAlerts:[],emergencyAlerts:[]})');assert.equal(el('sbv-alerts').textContent,'None');
 run("renderTraffic(deriveTraffic({stations:[{station:'KPLN',ok:true,temp_f:15,description:'Heavy snow',visibility_mi:0.2}]}))");
 assert.match(el('sbv-roads').textContent,/difficult/);
 run("renderTraffic(deriveTraffic({stations:NWS_STATIONS.map(s=>({...s,ok:true,visibility_mi:10,temp_f:65,wind_mph:3,description:'Sunny'}))}))");
 assert.equal(el('sbv-roads').textContent,'Lower weather risk');
 for(const [status,level] of [['no status','unknown'],['High Wind Warning','caution'],['Closed','danger'],['All Clear','clear']]){
  ctx.fetch=async()=>({ok:true,json:async()=>[{content:{rendered:'Status: '+status+' Monday, Dec 21'}}]});
  assert.equal((await run('fetchBridge([])')).level,level);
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
 assert.ok(!parse('snowriver',data.snowriver,Date.parse('2026-12-22T17:00Z')));
 assert.ok(!parse('marquette',data.marquette.replace('2026','2027'),now));
});
test('winter cards retain dated sources and retire old opening details',()=>{
 const {ctx,run,el}=fake();
 const elements=new Set(['winter-highlights','ski-body']);
 ctx.document.getElementById=k=>elements.has(k)?el(k):null;
 ctx.document.hidden=true;
 ctx.Date=class extends Date {constructor(...args){super(...(args.length?args:['2026-12-21T16:00Z']))}};
 run(read('winter.js'));
 assert.match(el('winter-highlights').innerHTML,/Snowfield/);
 assert.match(el('ski-body').innerHTML,/Natural snow only/);
 assert.equal(el('ski-body').innerHTML.match(/winter-tile/g).length,10);
 ctx.Date=class extends Date {constructor(...args){super(...(args.length?args:['2026-12-30T16:00Z']))}};
 run(read('winter.js'));
 assert.doesNotMatch(el('winter-highlights').innerHTML,/Snowfield|6 of 17/);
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
test('buoy readings are dated and older observations are withheld',async()=>{
 const {ctx,run}=load('index');
 ctx.lastReading=new Date(Date.now()-3600000).toISOString();
 run('fetchBuoyData=async()=>({ok:true,lakes:Object.fromEntries(LAKE_CONFIG.map(c=>[c.name,{ok:true,time:lastReading,stationName:"Station",wave_height_ft:2}]))})');
 const lake=async()=>Object.values((await run('fetchAllLakes()')).lakes)[0];
 assert.equal((await lake()).wave_height_ft,2);
 assert.match((await lake()).note,/Buoy · Station/);
 ctx.lastReading=new Date(Date.now()-14400000).toISOString();
 assert.equal((await lake()).wave_height_ft,undefined);
 assert.match((await lake()).note,/Last buoy reading/);
});
