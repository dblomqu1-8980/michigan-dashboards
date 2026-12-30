function esc(s){ return String(s??'').replace(/[<>&"]/g,c=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;'}[c])); }
async function fetchTrailClosures(){
  try{
    const res=await fetch('/api/reports?group=trails',{signal:AbortSignal.timeout(11000)});
    if(!res.ok)throw Error('Trail feed unavailable');
    const {reports,checked}=await res.json();
    const layers=[reports?.closures,reports?.reroutes].filter(Array.isArray);
    if(!layers.length)throw Error('Missing DNR layers');
    const closures=layers.flat().sort((a,b)=>(a.status==='caution')-(b.status==='caution')).map(row=>({...row,edit:row.edit?new Date(row.edit):null}));
    return {ok:true,checked,partial:layers.length<2,closures};
  }catch(e){return {ok:false,error:e.message};}
}
function renderTrails(data){
  const badge=document.getElementById('trails-badge'),body=document.getElementById('trails-body');
  const linksHtml = `<div class="links-hdr">Trail, ORV &amp; Forest-Road Resources</div>
  <div class="links-grid">
    <a href="https://www.michigan.gov/dnr/about/newsroom/closures" target="_blank" rel="noopener" class="link-card"><div class="lc-icon">🚧</div><div class="lc-label">DNR Closures</div><div class="lc-sub">Statewide closure notices</div></a>
    <a href="https://experience.arcgis.com/experience/40c9cb863310439180c2a9f3cbe51fd0" target="_blank" rel="noopener" class="link-card"><div class="lc-icon">🗺️</div><div class="lc-label">DNR Snowmobile Map</div><div class="lc-sub">Check individual trail segments</div></a>
    <a href="/snowmobiling.html#closures" target="_blank" rel="noopener" class="link-card"><div class="lc-icon">🛷</div><div class="lc-label">Snowmobile Trail Reports</div><div class="lc-sub">Regional grooming and closure reports</div></a>
    <a href="https://www.michigan.gov/dnr/things-to-do/orv-riding/where" target="_blank" rel="noopener" class="link-card"><div class="lc-icon">🛻</div><div class="lc-label">ORV Trails &amp; Routes</div><div class="lc-sub">Where to ride · MI DNR</div></a>
    <a href="https://www.fs.usda.gov/r09/huron-manistee/alerts" target="_blank" rel="noopener" class="link-card"><div class="lc-icon">🌲</div><div class="lc-label">Huron-Manistee Alerts</div><div class="lc-sub">Forest-road &amp; area closures · USFS</div></a>
    <a href="https://www.michigan.gov/dnr/places/state-trails" target="_blank" rel="noopener" class="link-card"><div class="lc-icon">🗺️</div><div class="lc-label">DNR Trail Maps</div><div class="lc-sub">Hiking, biking, ORV, snowmobile</div></a>
    <a href="https://www.trailforks.com/region/northern-lower-michigan/" target="_blank" rel="noopener" class="link-card"><div class="lc-icon">🚵</div><div class="lc-label">Trailforks</div><div class="lc-sub">VASA, Glacial Hills, Big M</div></a>
    <a href="https://www.alltrails.com/us/michigan/traverse-city" target="_blank" rel="noopener" class="link-card"><div class="lc-icon">🥾</div><div class="lc-label">AllTrails</div><div class="lc-sub">Hiking around Traverse City</div></a>
    <a href="https://www.nps.gov/slbe/planyourvisit/conditions.htm" target="_blank" rel="noopener" class="link-card"><div class="lc-icon">🏜️</div><div class="lc-label">Sleeping Bear</div><div class="lc-sub">Park conditions &amp; closures</div></a>
    <a href="https://northcountrytrail.org/the-trail/michigan/" target="_blank" rel="noopener" class="link-card"><div class="lc-icon">🧭</div><div class="lc-label">North Country Trail</div><div class="lc-sub">Michigan · Lower Peninsula section</div></a>
  </div>`;

  const ok=data?.ok===true&&Array.isArray(data.closures);
  const closures=ok?data.closures:[];
  badge.textContent=!ok?'Live feed unavailable':data.partial?'Partial DNR data':closures.length?`${closures.length} DNR notice${closures.length===1?'':'s'}`:'No records returned';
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
  // Separate a dated editorial caution from the live DNR layer and its count.
  const ogemawCaution=`<div id="ogemaw-status-caution" class="trail-closure-item">
      <div class="tcl-status caution">Verify</div>
      <div class="tcl-body">
        <div class="tcl-name">Ogemaw County · Trail 222 / Ogemaw Hills Route</div>
        <div class="tcl-county">Status unconfirmed · reviewed Dec 23, 2026</div>
        <div class="tcl-comment">Earlier DNR closure records for snowmobile and nonmotorized Trail 222, the Ogemaw Hills ORV Route and the Midland-to-Mackinaw Boy Scout Trail were absent in the Dec 23 map check. No dated reopening notice was found. This is not confirmation of reopening. Check the current map, club and posted signs before using these segments. <a href="https://gisagodnr.state.mi.us/arcgis/rest/services/DNR/DNRTrailsOPENDATA/FeatureServer/0/query?where=Peninsula%3D%27Lower%20Peninsula%27%20AND%20County%3D%27Ogemaw%27&amp;outFields=*&amp;returnGeometry=false&amp;f=json">DNR closure layer</a> · <a href="https://ohsconline.com/wordpress/index.php/trail-info/conditions/">Ogemaw Hills Snowmobile Club</a></div>
      </div>
    </div>`;
  body.innerHTML=ogemawCaution+(data?.partial?'<p>One DNR layer is unavailable. Check the map for missing notices.</p>':'')+cHtml+`<div class="src-note">Michigan DNR map records for 26 Northern Lower Michigan counties. Check Forest Service alerts separately for Huron-Manistee roads and crossings.</div>`+linksHtml;
}
if(typeof window!=='undefined'&&document.getElementById('trails-body'))fetchTrailClosures().then(renderTrails);
