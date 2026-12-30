'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const tilt=require('../sites/upnorth/level-cameras');
const camera=require('../sites/upnorth/api/tc-camera');
const north=require('../sites/upnorth/api/_pages');
const upper=require('../sites/906/api/_pages');

// Synthetic gray road, thin bright border and a contrasting label on the top.
// No cached traffic photos are required for the tests.
function frame(angle,w=352,h=240,road=95){
  const rgba=new Uint8ClampedArray(w*h*4),cos=Math.cos(angle*Math.PI/180),sin=Math.sin(angle*Math.PI/180);
  const cx=(w-1)/2,cy=(h-1)/2;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const u=cos*(x-cx)+sin*(y-cy)+cx,v=cos*(y-cy)-sin*(x-cx)+cy;
    let shade=0;
    if(u>=0&&u<w&&v>=0&&v<h){
      shade=road;
      if(v<19)shade=v<4||v>17||u%9<2?248:5;
    }
    const i=(y*w+x)*4;
    rgba[i]=rgba[i+1]=rgba[i+2]=shade;rgba[i+3]=255;
  }
  return rgba;
}
test('Traverse City tilt follows the top caption through changes in both directions',()=>{
  for(const angle of [151,85,139,-55,-120,45,90,-90,25]){
    for(const w of [320,352]){
      const seen=tilt(frame(angle,w),w,240);
      assert.ok(Math.abs(seen-angle)<=2,`expected ${angle}, got ${seen} for ${w}`);
    }
  }
});
test('upright, dark, unavailable or unfamiliar images are left alone',()=>{
  assert.equal(tilt(frame(0),352,240),0);
  assert.equal(tilt(frame(0,320,240,5),320,240),0);
  assert.equal(tilt(new Uint8ClampedArray(352*240*4),352,240),0);
  assert.equal(tilt(new Uint8ClampedArray(352*240*4).fill(244),352,240),0);
  assert.equal(tilt(null,1920,1080),0);
});
test('only the three affected cameras use the image endpoint, keeping MDOT originals linked',()=>{
  for(const [view,count] of [['today',2],['roads',3],['cameras',3]]){
    const html=north.render(view,'traversecity',{});
    assert.equal((html.match(/data-level src=/g)||[]).length,count);
    assert.equal((html.match(/level-cameras.js/g)||[]).length,1);
    assert.ok(html.includes('id="camera-size"'));
    for(const id of ['073','071','075'].slice(0,count)){
      assert.ok(html.includes('href="https://micamerasimages.net/stoc_cam_'+id+'.jpg"'));
      assert.ok(html.includes('src="/api/tc-camera?id='+id+'"'));
    }
    assert.doesNotMatch(upper.render(view,'marquette',{}),/data-level|level-cameras|tc-camera|camera-size/);
    if(view==='cameras')assert.equal((html.match(/data-camera=/g)||[]).length,51);
  }
  assert.doesNotMatch(north.render('bridge','traversecity',{}),/tc-camera|level-cameras/);
});
function response(){
  return {headers:{},setHeader(k,v){this.headers[k]=v},status(code){this.code=code;return this},
    end(){return this},send(data){this.data=data;return this}};
}
test('camera endpoint accepts only the configured sources, strips incoming query parameters and preserves bytes',async t=>{
  const jpg=Buffer.from([255,216,255,224,255,217]);
  const fetch=t.mock.method(global,'fetch',async()=>new Response(jpg,{headers:{'Content-Type':'image/jpeg'}}));
  for(const id of [null,'072','__proto__','https://example.org',['073']]){
    assert.equal((await camera({method:'GET',query:{id}},response())).code,404);
  }
  assert.equal((await camera({method:'POST',query:{id:'073'}},response())).code,405);
  assert.equal(fetch.mock.calls.length,0);
  const res=await camera({method:'GET',query:{id:'073',t:'123',url:'https://example.org'}},response());
  assert.equal(fetch.mock.calls[0].arguments[0],'https://micamerasimages.net/stoc_cam_073.jpg');
  assert.equal(res.code,200);
  assert.deepEqual(res.data,jpg);
  assert.equal(res.headers['Content-Type'],'image/jpeg');
  assert.match(res.headers['Vercel-CDN-Cache-Control'],/s-maxage=25/);
});
test('a failed or invalid camera response never gets cached as a good image',async t=>{
  const fetch=t.mock.method(global,'fetch',async()=>new Response('no camera'));
  for(const reply of [async()=>new Response('bad'),async()=>new Response('blank',{headers:{'Content-Type':'image/jpeg'}}),async()=>{throw Error('timeout')}]){
    fetch.mock.mockImplementation(reply);
    const res=await camera({method:'GET',query:{id:'071'}},response());
    assert.equal(res.code,502);
    assert.equal(res.headers['Cache-Control'],'no-store');
  }
});
