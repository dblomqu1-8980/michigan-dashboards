// Run from any directory. Each Vercel root must contain its entire deployment.
// Source of truth is shared/ plus the existing widget and alert utilities.
const fs=require('node:fs'),path=require('node:path');
process.chdir(path.join(__dirname,'..'));
const files={};
function collect(dir) {
  for(const f of fs.readdirSync(dir,{withFileTypes:true})) {
    const name=dir+'/'+f.name;
    if(f.isDirectory()) collect(name);
    else files[name.slice(7)]=fs.readFileSync(name,'utf8');
  }
}
collect('shared');
const sun=fs.readFileSync('tools/widget-api/sun.js','utf8');
const night=fs.readFileSync('tools/aurora-alerts/worker.js','utf8');
files['sun.js']='// From tools/widget-api/sun.js via tools/sync-sites.cjs\n'+sun.slice(sun.indexOf('const rad'),sun.indexOf('export { sunTimes }'))+
  "if(typeof module!=='undefined') module.exports=sunTimes;\n";
files['night.js']='// From tools/aurora-alerts/worker.js via tools/sync-sites.cjs\n'+night.slice(night.indexOf('const NIGHT_WINDOW'),night.indexOf('const REGIONS'))+
  "if(typeof module!=='undefined') module.exports={tonightET,easternParts};\n";
for(const site of ['906','upnorth'])for(const [name,body] of Object.entries(files)){
  const dest='sites/'+site+'/'+name;
  if(process.argv.includes('--check')){
    if(fs.readFileSync(dest,'utf8')!==body)throw Error('Run node tools/sync-sites.cjs to update '+dest);
  }else{
    fs.mkdirSync(path.dirname(dest),{recursive:true});
    fs.writeFileSync(dest,body);
  }
}

// Generate the same brand header for standalone guides without requiring a
// client-side render. Select a saved town before guide initializers run.
for(const site of ['906','upnorth']){
  const dir=path.resolve('sites',site);
  const {header}=require(path.join(dir,'api/_pages.js'));
  const r=require(path.join(dir,'api/_region.json'));
  const nav=header('outdoors',r.defaultTown);
  const initial=`<script>
  (function(){
    const sel=document.querySelector('.topbar select');
    let stored;
    try{stored=localStorage.getItem('${r.up?'906-yooper-city':'upnorth-goose-city'}')}catch{}
    const key=new URLSearchParams(location.search).get('town')||stored;
    if(sel&&key&&Array.from(sel.options).some(o=>o.value===key))sel.value=key;
  })();
</script>`;
  for(const file of fs.readdirSync(dir).filter(n=>n.endsWith('.html'))){
    const name=path.join(dir,file),current=fs.readFileSync(name,'utf8');
    const next=current.replace(/<!-- navigation -->[\s\S]*?<!-- \/navigation -->/,()=>`<!-- navigation -->\n${nav}\n${initial}\n<!-- /navigation -->`);
    if(next===current)continue;
    if(process.argv.includes('--check'))throw Error('Run node tools/sync-sites.cjs to update '+name);
    fs.writeFileSync(name,next);
  }
}
