function esc(s){ return String(s??'').replace(/[<>&"]/g,c=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;'}[c])); }
async function fetchTrailClosures(){
  try{
    const res=await fetch('/api/reports?group=trails',{signal:AbortSignal.timeout(11000)});
    if(!res.ok)throw Error('Trail feed unavailable');
    const {reports,checked}=await res.json();
    const layers=[reports?.closures,reports?.reroutes].filter(Array.isArray);
    if(!layers.length)throw Error('Missing DNR layers');
    const closures=layers.flat().map(row=>({...row,edit:row.edit?new Date(row.edit):null}));
    return {ok:true,checked,partial:layers.length<2,closures};
  }catch(e){return {ok:false,error:e.message};}
}
function renderTrails(data){
  const badge=document.getElementById('trails-badge'),body=document.getElementById('trails-body');
  const ok=data?.ok===true&&Array.isArray(data.closures);
  const closures=ok?data.closures:[];
  badge.textContent=!ok?'Live feed unavailable':data.partial?'Partial DNR data':closures.length?`${closures.length} UP notice${closures.length===1?'':'s'}`:'No records returned';
  if(data?.checked)badge.title='Checked '+new Date(data.checked).toLocaleString('en-US',{timeZone:'America/Detroit'})+' ET';
  badge.className='badge '+(closures.some(c=>c.status==='closed')?'bg-red':closures.length?'bg-yellow':'bg-muted');
  const sLabel={open:'Open',closed:'Closed',rerouted:'Rerouted',caution:'Caution',modified:'Updated'};
  const cHtml=!ok
    ?`<div class="err-msg">Live feed unavailable. Check the DNR map and local reports below.</div>`
    :closures.length
    ?`<details><summary style="cursor:pointer;margin:12px 0">View DNR closures and reroutes by trail use</summary><p>Each notice covers a mapped segment. Check the dates and signs on the trail. A map edit can be newer than the original notice.</p><div class="trail-closure-list">`+closures.map(c=>`
      <div class="trail-closure-item">
        <div class="tcl-status ${esc(c.status)}">${sLabel[c.status]||'Notice'}</div>
        <div class="tcl-body">
          <div class="tcl-name">${esc(c.use)} · ${esc(c.trail)}</div>
          <div class="tcl-county">${esc(c.county)} County · MI DNR${c.edit?` · Map edit ${c.edit.toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric',timeZone:'America/Detroit'})}`:''}</div>
          <div class="tcl-comment">${esc(c.comment)}</div>
        </div>
      </div>`).join('')+`</div></details>`
    :`<div style="color:var(--muted);font-size:13px;margin-bottom:14px;">No records returned by the live map. This does not confirm that trails are open.</div>`;
  body.innerHTML=(data?.partial?'<p>One DNR layer is unavailable. Check the map for missing notices.</p>':'')+cHtml+`<div class="trail-links-hdr">UP Trail Resources</div>
  <div class="trail-links-grid">
    <a href="trails.html" class="trail-link-card" style="border-color:var(--accent);"><div class="tlc-icon">🚵</div><div class="tlc-label">UP MTB Guide</div><div class="tlc-sub">Live rideability · 8 trail systems</div></a>
    <a href="https://www.michigan.gov/dnr/places/state-trails" target="_blank" class="trail-link-card"><div class="tlc-icon">🏔️</div><div class="tlc-label">DNR Trail Maps</div><div class="tlc-sub">Snowmobile, ORV, hiking</div></a>
    <a href="https://experience.arcgis.com/experience/40c9cb863310439180c2a9f3cbe51fd0" target="_blank" rel="noopener" class="trail-link-card"><div class="tlc-icon">🛷</div><div class="tlc-label">DNR Snowmobile Map</div><div class="tlc-sub">Closures and designated trails</div></a>
    <a href="https://www.alltrails.com/lists/upper-peninsula-michigan" target="_blank" class="trail-link-card"><div class="tlc-icon">🥾</div><div class="tlc-label">AllTrails UP</div><div class="tlc-sub">Hiking &amp; trail maps</div></a>
    <a href="https://www.trailforks.com/region/upper-peninsula/" target="_blank" class="trail-link-card"><div class="tlc-icon">🚵</div><div class="tlc-label">Trailforks</div><div class="tlc-sub">Mountain biking UP</div></a>
    <a href="https://www.onxmaps.com/offroad/app" target="_blank" rel="sponsored noopener" class="trail-link-card"><div class="tlc-icon">🛻</div><div class="tlc-label">onX Offroad</div><div class="tlc-sub">ORV maps &amp; open/closed trails</div></a>
  </div>`;


}
if(typeof window!=='undefined'&&document.getElementById('trails-body'))fetchTrailClosures().then(renderTrails);
