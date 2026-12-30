'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');

// Exercise the actual shared click handler and each site's GA4 bootstrap in
// isolation. Never submit test interactions to the production properties.
function dashboard(site,hostname){
  const root=path.join(__dirname,'../sites',site);
  const {region,domain}=require(root+'/api/_region.json');
  const scripts=[],listeners={},handlers={};
  const buddy={addEventListener(type,fn){assert.ok(!handlers[type]);handlers[type]=fn}};
  let visible=0;
  const lines=[0,1,2].map(i=>({setAttribute(key,value){if(value==='false')visible=i}}));
  const nodes={'.brief .buddy':buddy,'#buddy-line':{children:lines}};
  const document={body:{dataset:{view:'today'}},documentElement:{dataset:{region}},readyState:'interactive',
    querySelector:sel=>nodes[sel],querySelectorAll:()=>[],addEventListener:(key,fn)=>{listeners[key]=fn},
    createElement:()=>({}),head:{appendChild:script=>scripts.push(script.src)}};
  const url=new URL('https://'+(hostname||domain)+'/?town=test');
  const context=vm.createContext({URL,document,location:url,addEventListener(){},setInterval(){}});
  context.window=context;
  const run=name=>vm.runInContext(fs.readFileSync(path.join(root,name),'utf8'),context);
  run('travel.js');
  return {
    start(){run('ga4.js');listeners.DOMContentLoaded()},
    scripts,
    events:()=>Array.from(context.dataLayer||[]).filter(x=>x[0]==='event').map(x=>[x[1],{...x[2]}]),
    ready:()=>listeners.DOMContentLoaded(),
    block(){context.gtag=()=>{throw Error('blocked')}},
    line:()=>visible,
    click:async(part,isTrusted=true)=>{
      const event={isTrusted,target:{closest:sel=>part===sel?buddy:null}};
      handlers.click(event);
      listeners.click?.(event);
      await Promise.resolve();
    }
  };
}
for(const [site,animal,id] of [['906','moose','G-MP8ERM5MQC'],['upnorth','goose','G-7TTF0B9F7G']]){
  test(site+' counts each real mascot activation once, including one before the deferred tag loads',async()=>{
    const page=dashboard(site);
    assert.equal(page.events().length,0);
    await page.click('.scene');
    assert.equal(page.line(),1);
    assert.equal(page.events().length,0);
    page.start();
    await page.click('.speech');
    await page.click('button');
    await page.click('.scene');
    await page.click('.speech',false);
    assert.deepEqual(page.scripts,['https://www.googletagmanager.com/gtag/js?id='+id]);
    assert.deepEqual(page.events(),['character','speech_bubble','button','character'].map(method=>
      ['mascot_tap',{content_type:animal,method}]));
  });
  test(site+' ignores previews and continues changing sayings with analytics blocked',async()=>{
    const preview=dashboard(site,site+'dashboard.com.preview.vercel.app');
    preview.start();
    await preview.click('.scene');
    assert.equal(preview.line(),1);
    assert.deepEqual(preview.events(),[]);
    const blocked=dashboard(site);
    blocked.ready();
    await blocked.click('.speech');
    assert.equal(blocked.line(),1);
    blocked.block();
    await blocked.click('.scene');
    assert.equal(blocked.line(),2);
    assert.deepEqual(blocked.events(),[]);
  });
}
