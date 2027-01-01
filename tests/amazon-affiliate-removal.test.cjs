// Run with node --test tests/amazon-affiliate-removal.test.cjs.
const test=require('node:test'), assert=require('node:assert/strict'), fs=require('node:fs'), path=require('node:path');
const root=path.resolve(__dirname,'../sites');
const read=(site,file)=>fs.readFileSync(path.join(root,site,file),'utf8');
function files(dir) {
  return fs.readdirSync(dir,{withFileTypes:true}).flatMap(e=>{
    const full=path.join(dir,e.name);
    return e.isDirectory()?files(full):/\.(html|css|js|json|xml|txt|svg|md)$/i.test(e.name)?[full]:[];
  });
}
for(const [site,vrboCount] of [['906',11],['upnorth',8]]) {
  test(site+' contains no rejected Amazon links, tracking IDs or program claims',()=>{
    for(const file of files(path.join(root,site))) {
      assert.doesNotMatch(fs.readFileSync(file,'utf8'),/\b(?:amazon\.\w+|amzn\.to|amzn\.com|a\.co\/|blomblog-20|Amazon Associate(?:s)?|Amazon Services LLC|View on Amazon)\b/i,file);
    }
    const privacy=read(site,'privacy.html');
    assert.doesNotMatch(privacy,/\bAmazon\b/i);
    assert.match(privacy,site==='906'?/Last updated January 1, 2027/:/Last updated: December 30, 2026/);
    assert.match(privacy,/VRBO, are affiliate links/);
  });
  test(site+' retains all existing VRBO sponsored links',()=>{
    const links=files(path.join(root,site)).filter(f=>f.endsWith('.html')||f.endsWith('_pages.js')).flatMap(f=>{
      return fs.readFileSync(f,'utf8').match(/<a\b[^>]*href="https:\/\/vrbo\.com\/affiliates\/[^"]+"[^>]*>/gi)||[];
    });
    assert.equal(links.length,vrboCount);
    for(const link of links) {
      assert.match(link,/href="https:\/\/vrbo\.com\/affiliates\/vrbo-home\.CMuA2K2"/);
      assert.match(link,/rel="[^"]*\bsponsored\b[^"]*"/);
    }
  });
  test(site+' aurora page retains four useful gear cards, without purchase buttons',()=>{
    const gear=read(site,'aurora.html').match(/<section id="gear">[\s\S]*?<\/section>/)[0];
    assert.match(gear,/Aurora-Watching Checklist/);
    assert.equal((gear.match(/class="gear"/g)||[]).length,4);
    assert.doesNotMatch(gear,/<a\b|\bDisclosure:/);
    for(const item of ['Red-Light Headlamp','Travel Tripod','Warm Layers','Insulated Blanket'])assert.ok(gear.includes(item),item);
  });
}
test('906 hiking and biking pages retain four non-commercial packing tips each',()=>{
  for(const [page,heading] of [['trails.html','Mountain Biking Packing Checklist'],['waterfalls.html','Waterfall Hike Packing Checklist']]){
    const html=read('906',page);
    const gear=html.slice(html.indexOf(heading),html.indexOf('<!-- ═══ FAQ',html.indexOf(heading)));
    assert.match(gear,/Packing Checklist/);
    assert.equal((gear.match(/class="gear-card"/g)||[]).length,4);
    assert.doesNotMatch(gear,/<a\b|\bDisclosure:|gear-link/);
  }
});
