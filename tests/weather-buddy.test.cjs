'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path'),fs=require('node:fs');

for(const site of ['906','upnorth']){
  const root=path.join(__dirname,'../sites',site);
  const {region,observation}=require(root+'/api/_feeds');
  const {render,headline}=require(root+'/api/_pages');
  const animal=region.up?'moose':'goose';
  const base=region.up?'yooper-buddy/moose':'goose-buddy/goose';
  const at=new Date().toISOString();
  function home(o,overrides={}){
    const d={bridge:{at,level:'clear',mba_status:'All clear'},roads:{at,items:[]},alerts:{at,items:[]},
      observation:o&&{at,station:'KTEST',...o},...overrides};
    const town=region.towns[region.defaultTown];
    const page=render('today',region.defaultTown,d);
    assert.ok(page.includes('<h1>'+headline(d,town)+'</h1><small>Checked '));
    assert.equal((page.match(/class="status-row /g)||[]).length,4);
    assert.equal((page.match(/<select name="town"/g)||[]).length,1);
    const hero=page.match(/<section class="brief">([\s\S]*?)<\/section>/)[1];
    assert.ok(hero.includes('Tap the '+animal+' for another saying'));
    assert.equal((hero.match(/aria-hidden="false"/g)||[]).length,1);
    assert.match(hero,/aria-live="polite"/);
    return hero;
  }
  test(site+' dresses for current temperature, precipitation and wind without changing the travel summary',()=>{
    for(const [desc,temp,wind,outfit,scene] of [
      ['Snow Showers',34,6,'winter','snow'],['Light Snow and Mist',28,22,'winter','snow'],
      ['Flurries',31,10,'winter','snow'],['Ice Pellets',31,23,'winter','snow'],
      ['Freezing Rain',30,25,'rain','rain'],['Showers',65,4,'rain','rain'],['Drizzle',43,5,'rain','rain'],
      ['Breezy',60,7,'wind','wind'],['Overcast',18,18,'winter','wind'],
      ['Mostly Cloudy',45,3,'winter','cloud'],['Partly Cloudy',46,3,'wind','cloud'],
      ['Overcast',62,1,'wind','cloud'],['Mostly Cloudy',63,5,'summer','cloud']
    ]){
      const hero=home({temp,wind,desc});
      const asset=base+'-'+outfit+'.webp';
      assert.ok(hero.includes('class="scene '+scene+'"'),desc);
      assert.ok(hero.includes('src="/'+asset+'"'),desc);
      assert.ok(fs.existsSync(path.join(root,asset)));
      assert.equal((hero.match(/<span aria-hidden="true">“/g)||[]).length,2);
      if(outfit==='rain')assert.match(hero,/umbrella/);
    }
  });
  test(site+' keeps the quick update visible through warnings, cold weather and stale readings',()=>{
    const hero=home({temp:27,desc:'Mostly Cloudy',wind:3});
    if(region.up)assert.ok(hero.includes('aria-hidden="false">“It is cold outside, eh?”'));
    const warning=home({temp:24,desc:'Heavy Snow'}, {bridge:{at,level:'danger',mba_status:'Closed'}});
    assert.ok(warning.includes('<h1>Mackinac Bridge · Closed</h1>'));
    assert.match(warning,/class="scene snow"/);
    const old=observation({temperature:{value:5},timestamp:'2000-01-01',textDescription:'Rain'},'KTEST');
    assert.equal(old,null);
    const missing=home(old,{forecast:{periods:[]}});
    assert.match(missing,/class="scene unknown"/);
    assert.doesNotMatch(missing,/class="scene (rain|snow|sun|moon|wind|cloud)"/);
    assert.doesNotMatch(render('roads',region.defaultTown,{}),/class="buddy"/);
  });
  test(site+' shows day or night for the selected town and respects reduced motion',ctx=>{
    ctx.mock.timers.enable({apis:['Date'],now:Date.parse('2026-12-30T18:00:00Z')});
    const clear={temp:67,desc:'Fair',wind:3};
    assert.match(home(clear),/class="scene sun"/);
    ctx.mock.timers.tick(12*3600*1000);
    assert.match(home(clear),/class="scene moon"/);
    const css=fs.readFileSync(root+'/travel.css','utf8');
    assert.match(css,/@media\(prefers-reduced-motion:no-preference\)\{[^@]+\.scene\.snow::before\{animation:flakes[^@]+\.scene\.rain::before\{animation:drops/);
  });
}
