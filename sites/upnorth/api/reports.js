// Public operator reports. Only return recognized facts from dated source text.
// Never infer terrain status from temperature, the presence of a trail name, or O/X columns.
const NLP_COUNTIES = new Set([
  'Emmet','Cheboygan','Presque Isle','Charlevoix','Antrim','Otsego','Montmorency',
  'Alpena','Leelanau','Benzie','Grand Traverse','Kalkaska','Crawford','Oscoda',
  'Alcona','Manistee','Wexford','Missaukee','Roscommon','Ogemaw','Iosco',
  'Mason','Lake','Osceola','Clare','Gladwin',
]);
const dnrLayer=layer=>'https://gisagodnr.state.mi.us/arcgis/rest/services/DNR/DNRTrailsOPENDATA/FeatureServer/'+layer+'/query?where=Peninsula%3D%27Lower%20Peninsula%27&outFields=Peninsula,County,TrailNamePrimary,BikingName,HikingName,SkiingName,ORVRouteName,ATVTrailName,PublicComments,SnowmobileName,OpenClosedStatusSnowmobile,OpenClosedStatusNonmotor,OpenClosedStatusORV,last_edited_date&returnGeometry=false&f=json';
const sources={
  trails:{closures:dnrLayer(0),reroutes:dnrLayer(1)},
  ski:{
    "boyne": "https://globalconditionsfeed.azurewebsites.net/bm/printablereports",
    "highlands": "https://globalconditionsfeed.azurewebsites.net/th/printablereports",
    "nubs": "https://www.nubsnob.com/conditions-tables/",
    "crystal": "https://www.crystalmountain.com/ski/cams-conditions/mountain-report",
    "caberfae": "https://caberfaepeaks.com/snow-report/",
    "shanty": "https://www.shantycreek.com/ski/conditions-cams/",
    "forbush": "https://www.nordicskiracer.com/trail-reports.php",
    "hanson": "https://hansonhills.org/",
    "treetops": "https://www.treetops.com/live/",
    "mcsauba": "https://www.charlevoixmi.gov/331/Mt-McSauba",
    "xchq": "https://www.crosscountryski.com/"
},
  sled:{
    "gaylord": "https://www.gaylordmichigan.net/pick-your-season/winter/snowmobile/",
    "frederic": "https://www.trailreport.net/blog/?author=58",
    "wellston": "https://www.midwestsledconnection.com/trail-reports/wellston-snowmobile-club/",
    "presque": "https://www.midwestsledconnection.com/trail-reports/presque-isle-sno-trails/",
    "cadillac": "https://coyotecrossingresort.com/trail-report/"
},
  deer:{harvest:'https://www.mdnr-elicense.com/HarvestReportSummary'}
};
function plain(html){
  return html.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi,' ')
    .replace(/<[^>]*>/g,' ').replace(/&(?:nbsp|#160);/gi,' ')
    .replace(/&(?:quot|#8221|Prime);/g,'"').replace(/&(?:ndash|#8211);/g,'–')
    .replace(/&amp;/g,'&').replace(/&#(?:39|8217);/g,"'").normalize('NFKC').replace(/\s+/g,' ').trim();
}
function dateFrom(text,zone,now,allowYearless=false){
  const local=new Date(now).toLocaleDateString('en-CA',{timeZone:zone});
  const m=text.match(/\b(\d\d?)\/(\d\d?)\/(20\d\d|\d\d)\b/);
  const d=text.match(/\b(January|February|March|April|May|June|July|August|September|October|November|December)\s+(\d\d?)\b(?:,?\s*(20\d\d))?/i);
  let date;
  if(m) date=(m[3].length===2?'20':'')+m[3]+'-'+m[1].padStart(2,'0')+'-'+m[2].padStart(2,'0');
  else if(d&&(d[3]||allowYearless)){
    const month=new Date(d[1]+' 1, 2000 UTC').getUTCMonth()+1;
    date=(d[3]||local.slice(0,4))+'-'+String(month).padStart(2,'0')+'-'+d[2].padStart(2,'0');
    if(!d[3] && date!==local)return null;
  }
  if(!date||date>local||!Number.isFinite(Date.parse(date))||new Date(date).toISOString().slice(0,10)!==date)return null;
  return date;
}
// The state publishes separate features for segments and independent statuses per use.
function trailNotices(json,now){
  const data=JSON.parse(json);
  if(data.error||data.exceededTransferLimit||!Array.isArray(data.features))throw Error('Incomplete trail layer');
  const notices=new Map();
  const today=new Date(now).toLocaleDateString('en-CA',{timeZone:'America/Detroit'});
  const winter=Number(today.slice(0,4))-(today.slice(5,7)<'07'?1:0);
  const name=(...fields)=>fields.map(x=>String(x??'').trim()).find(x=>x&&x!=='-1');
  for(const {attributes:a} of data.features){
    if(!a?.Peninsula||!a.County)throw Error('Missing trail location');
    if(a.Peninsula!=='Lower Peninsula'||!NLP_COUNTIES.has(a.County))continue;
    if(!name(a.TrailNamePrimary)||!['Snowmobile','ORV','Nonmotor'].every(k=>'OpenClosedStatus'+k in a))throw Error('Missing trail fields');
    const note=(a.PublicComments||'').trim().replace(/\s+/g,' ');
    const season=note.match(/\b(20\d\d)\s*[–/-]\s*(?:20)?\d\d\s+(?:snowmobile |winter )?season/i);
    if(season&&Number(season[1])<winter)continue;
    // Agency edits can postdate a storm or a reroute by months or years.
    const yearOnly=note.match(/^(?:\d{1,2}\/)?(20\d\d):/)?.[1];
    const issued=dateFrom(note.slice(0,24),'America/Detroit',now)||(yearOnly&&yearOnly+'-01-01');
    const older=!season&&issued&&issued<winter+'-07-01';
    const uses=[
      ['Snowmobile',a.OpenClosedStatusSnowmobile,name(a.SnowmobileName,a.TrailNamePrimary)],
      ['ORV',a.OpenClosedStatusORV,name(a.ORVRouteName,a.ATVTrailName,a.TrailNamePrimary)],
      ['Nonmotorized',a.OpenClosedStatusNonmotor,name(a.HikingName,a.SkiingName,a.BikingName,a.TrailNamePrimary)]
    ];
    for(const [use,value,trail] of uses){
      if(!name(value)||/^open$/i.test(name(value)))continue;
      const type=/closed/i.test(value)?'closed':/reroute/i.test(value)?'rerouted':'modified';
      const status=older?'caution':type;
      const comment=(older?'Older DNR '+(type==='closed'?'closure':type==='rerouted'?'reroute':'notice')+' · verify current restrictions. ':'')+(note||value);
      const edit=Number.isFinite(a.last_edited_date)?a.last_edited_date:null;
      const key=[use,trail,a.County,status,comment].join('|');
      if(!notices.has(key)||edit>notices.get(key).edit){
        notices.set(key,{trail,county:a.County,use,status,comment,edit});
      }
    }
  }
  return [...notices.values()].sort((a,b)=>(a.status==='caution')-(b.status==='caution')||b.edit-a.edit);
}
function parse(id,html,now=Date.now()){
  if(id==='closures'||id==='reroutes')return trailNotices(html,now);
  const t=plain(html).replace(/&#0?34;|&rdquo;|&#8243;|&Prime;/gi,'"').replace(/&rsquo;/g,"'");
  const zone='America/Detroit';
  const dateOnly=d=>new Date(d+'T12:00:00Z').toLocaleDateString('en-US',{month:'short',day:'numeric',timeZone:'UTC'});
  if(id==='harvest'){
    const m=t.match(/2026 Report Total\s+([\d,]{5,7})\s+(\d{1,2}\/\d{1,2}\/202[67])\s+(\d{1,2}:\d\d\s*[AP]M)/i);
    if(!m)return;
    const date=dateFrom(m[2],zone,now), total=Number(m[1].replaceAll(',',''));
    if(date && total>=10000 && total<1000000)return {date,total,time:m[3]};
    return;
  }
  const day=(pattern)=>dateFrom(t.match(pattern)?.[1]?.replace(/(\d)(?:st|nd|rd|th)\b/ig,'$1')||'',zone,now);
  const open=(date,n,m,l,h,base,extra={})=>{
    if(!date||!n||!l||+n>+m||+l>+h||+m>120||+h>35||+m<1||+h<1)return;
    return {date,headline:n+' of '+m+' runs · '+l+' of '+h+' lifts open',base,...extra};
  };
  if(id==='boyne'||id==='highlands'){
    const date=day(/Snow Report for (?:[a-z]+,?\s+)?([a-z]+ \d{1,2},? 20\d\d)/i);
    const m=t.match(/(\d{1,3})\s*TRAILS OF\s*(\d+)\s*(\d{1,2})\s*LIFTS OF\s*(\d+)\s+(\d{1,3})(?:''|"|′′|″)/i);
    if(m)return open(date,m[1],m[2],m[3],m[4],m[5]+' in');
  }
  if(id==='nubs'){
    const date=day(/Date:\s*(\d+\/\d+\/\d{2,4})/i);
    const lifts=t.match(/Lifts Open:\s*(\d+)(?:\s+Lifts and the Space Worm)?/i), runs=t.match(/Number of Runs Open:\s*(At least\s+)?(\d+)/i);
    const base=t.match(/Base Depth:\s*((?:up to )?\d{1,3}(?:\s*[-–]\s*\d{1,3})?)[″"”]/i)?.[1];
    if(date&&runs&&lifts&&+runs[2]<=65&&+lifts[1]<=15)return {date,headline:(runs[1]?'At least ':'')+runs[2]+' runs · '+lifts[1]+' lifts'+(/Space Worm/i.test(lifts[0])?' plus Space Worm':'')+' open',base:base&&base+' in',
      details:[/XC Trail System:\s*Closed/i.test(t)?'Nordic trails closed':null,/Night Skiing:\s*Delayed start/i.test(t)?'Night skiing delayed':null].filter(Boolean).join(' · ')||undefined,
      making:/Snowmaking:\s*At every opportunity/i.test(t)?'Whenever temperatures allow':undefined,
      ...(/with the exception of Christmas Day/i.test(t)&&date.slice(5,7)==='12'?{holidayClosure:date.slice(0,4)+'-12-25'}:{})};
  }
  if(id==='crystal'){
    const date=day(/Mountain Report\s+([a-z]+ \d{1,2},? 20\d\d)/i);
    const m=t.match(/Trails Open\s*(\d+)\s*\/\s*(\d+)\s*Lifts Open\s*(\d+)\s*\/\s*(\d+)/i);
    const base=t.match(/Base Depth\s*(\d{1,3}(?:\s*[-–]\s*\d{1,3})?)["″”]/i)?.[1];
    if(m)return open(date,m[1],m[2],m[3],m[4],base&&base+' in',{xcClosed:/Cross[- ]Country\s+Closed\b/i.test(t)});
  }
  if(id==='caberfae'){
    const date=day(/Today['’]s Date:\s*([a-z]+ \d{1,2},? 20\d\d)/i);
    const m=t.match(/LIFTS OPEN\s*[-–:]\s*(\d+)(?:\s*\/\s*(\d+))?\s*SLOPES OPEN\s*[-–:]\s*(\d+)(?:\s*\/\s*(\d+))?/i);
    const base=t.match(/SNOW BASE\s*[-–:]\s*((?:up to )?\d{1,3}(?:\s*[-–]\s*\d{1,3})?)/i)?.[1];
    if(m){
      const extra={making:/SURFACE\s*[-–:]\s*Snowmaking in Progress/i.test(t)?'In progress':undefined};
      // The Dec 22 announcement separates planned opening from actual counters.
      // Only carry these specific plans forward when the dated source repeats them.
      if(date&&date>='2026-12-22'&&date<='2026-12-26'&&
        /slopes will be opening this Saturday, December 26(?:\s*th)?\b/i.test(t)&&
        /10 am to 8 pm from Dec 26(?:\s*th)?\s+through Jan 2(?:\s*nd)?\b/i.test(t)){
        extra.openingPlan={date:'2026-12-26',hoursThrough:'2027-01-02',hours:'10 a.m.–8 p.m.'};
        if(/hope to have the majority of North\s*&\s*East Peak open/i.test(t)&&
          /potentially be 3 chairlifts and one surface lift/i.test(t)&&
          /South Peak will not be open when we open on the 26(?:\s*th)?\b/i.test(t)){
          extra.openingPlan.terrain='Much of North and East Peaks hoped for; up to three chairs and one surface lift, not confirmed. South Peak closed at opening.';
        }
      }
      if(m[2]&&m[4])return open(date,m[3],m[4],m[1],m[2],base&&base+' in',extra);
      if(!date||m[2]||m[4]||+m[1]>35||+m[3]>120)return;
      if(/DEC 26\s*[-–]\s*JAN 2\s+10 AM\s*[-–]\s*8 PM/i.test(t)&&date>='2026-12-26'&&date<='2027-01-02')extra.hoursPlan={through:'2027-01-02',hours:'10 a.m.–8 p.m.'};
      if(/Smiling Irishman, Shelter, Easy Street, Ski Shop and Lower Canyon are all open with lift service/i.test(t)&&/Hot Dog is open without the Green Mountain Flying Carpet/i.test(t))extra.trails='Smiling Irishman, Shelter, Easy Street, Ski Shop and Lower Canyon have lift service; Hot Dog open without carpet service.';
      if(/continue to make snow at every opportunity/i.test(t))extra.making='As temperatures allow';
      return {date,headline:m[3]+' slopes · '+m[1]+' lifts listed open',base:base&&base+' in',...extra};
    }
  }
  if(id==='shanty'){
    // Use the dated Schuss report and the aggregate terrain counters, not trail names.
    const report=t.match(/Schuss Mountain\s+([A-Za-z]+ \d{1,2},? 20\d\d)\b([\s\S]*)/i);
    if(report){
      const date=dateFrom(report[1],zone,now);
      const body=report[2], m=body.match(/\bLifts\s+(\d+)\s+of\s+(\d+)\s+Trails\s+(\d+)\s+of\s+(\d+)/i);
      if(!date||!m)return;
      const extra={};
      if(/making snow every chance|around-the-clock snowmaking|\bMaking Snow\b/i.test(body))extra.making='Continuing as temperatures allow';
      // The Dec 28 bulletin revised the previously published evening hours.
      // Use the latest explicit holiday schedule and keep it scoped to the week.
      if(date>='2026-12-28'&&date<='2027-01-03'&&/Holiday Week Slope Hours:\s*9\s*a(?:m)?\s*[-–]\s*4:30\s*p(?:m)?\s+DAILY\b/i.test(body))extra.holidayHours={from:'2026-12-28',through:'2027-01-03',hours:'9 a.m.–4:30 p.m.'};
      if(!extra.holidayHours&&date>='2026-12-28'&&date<='2027-01-03'&&/Sunday, December 27 and Monday, December 28:\s*9a to 4:30p/i.test(body)&&/Tuesday, December 29 through Saturday, January 2:\s*9a to 9p/i.test(body)&&/Sunday, January 3:\s*9a to 4:30p/i.test(body))extra.holidayHours={from:'2026-12-28',through:'2027-01-03'};
      if(/won['’]t be open on Christmas Day/i.test(body)&&date.slice(5,7)==='12')extra.holidayClosure=date.slice(0,4)+'-12-25';
      if(/shooting for Sunday, December 27 to kick off the ski season/i.test(body)&&date==='2026-12-21')extra.openingTarget='2026-12-27';
      if(date==='2026-12-23'&&/SCHUSS MOUNTAIN OPENS FOR THE SEASON SUNDAY, DECEMBER 27/i.test(body)){
        extra.openingTarget='2026-12-27';
        if(/Purple Chair and Magic Carpet spinning from 9a to 4:30p on Sunday/i.test(body))extra.openingDetails='9 a.m.–4:30 p.m. ET; Purple Chair and Magic Carpet planned. Named runs pending.';
      }
      return open(date,m[3],m[4],m[1],m[2],undefined,extra);
    }
    const date=day(/\b([A-Za-z]+ \d{1,2}, 20\d\d)\s+What a week our snowmaking/i);
    if(date&&/60 hours of snowmaking/i.test(t))return {date,headline:'Schuss Mountain preparing to open',making:'About 60 hours logged that week'};
  }
  if(id==='hanson'){
    const date=day(/Winter Operations Update:\s*([a-z]+ \d{1,2},? 20\d\d)/i);
    const bulletin=t.split(/Winter Operations Update:/i)[1]?.split(/\bAnnouncements\b/i)[0]||'';
    // The year in the New Year notice belongs to the January end date.
    const holiday=bulletin.match(/Hanson Hills Operations Update\s*[–—-]\s*December 31\s*[–—-]\s*January 3,\s*(20\d\d)\b/i);
    if(holiday){
      const from=dateFrom('December 31, '+(Number(holiday[1])-1),zone,now);
      const skiing=bulletin.split(/Skiing & Snowboarding/i)[1]?.split(/Snow Tubing/i)[0]||'';
      if(!from||!/Bunny Hill and Bill Bonkowski Learn to Ski Area will be open\b/i.test(skiing)||
        !/Bunny Hill Lift is the only ski lift operating/i.test(skiing)||
        !/all other downhill ski runs and lifts remain closed/i.test(skiing))return;
      const through=holiday[1]+'-01-03';
      const result={date:from,through,headline:'Limited opening · Bunny Hill and Bill Bonkowski Learn to Ski Area',
        details:'Bunny Hill lift only. All other downhill runs and lifts remain closed.'};
      if(/11\s*am\s*[–-]\s*5\s*pm daily\s+Skiing & Snowboarding/i.test(bulletin))
        result.hoursPlan={from,through,hours:'11 a.m.–5 p.m.'};
      if(/tubing hill will be open daily from 11\s*am\s*[–-]\s*5\s*pm/i.test(bulletin))
        result.tubingPlan={from,through,hours:'11 a.m.–5 p.m.'};
      return result;
    }
    if(date&&/until we get our ski runs open for the season/i.test(bulletin)){
      const result={date,headline:'Downhill skiing not yet open'};
      // Tubing hours are not downhill hours or terrain confirmation.
      if(date==='2026-12-29'&&/tubing hill is open daily December 29\s*[-–]\s*January 3,?\s*from 11\s*am\s*[-–]\s*5\s*pm/i.test(bulletin))result.tubingPlan={from:'2026-12-29',through:'2027-01-03',hours:'11 a.m.–5 p.m.'};
      return result;
    }
    if(date&&/working hard to get our downhill ski slopes ready/i.test(t))return {date,headline:'Downhill opening pending'};
  }
  if(id==='treetops'){
    const counts=t.match(/Slopes Open:\s*(\d{1,2})\s+Lifts Open:\s*(\d{1,2})\s+Magic Carpet Open:\s*(\d{1,2})\b/i);
    if(!counts||+counts[1]>50||+counts[2]>15||+counts[3]>10)return;
    const base=t.match(/(\d{1,3})(?:\s*[-–]\s*(\d{1,3}))?\s*"\s*Base depth/i);
    const date=new Date(now).toLocaleDateString('en-CA',{timeZone:zone});
    const result={date,undated:true,headline:counts[1]+' slopes · '+counts[2]+' lifts plus '+counts[3]+' carpet listed open'};
    if(base&&+base[1]<=150&&(!base[2]||(+base[2]>=+base[1]&&+base[2]<=150)))result.base=base[1]+(base[2]?'–'+base[2]:'')+' in';
    if(/Cross Country:\s*All trails are hiking currently/i.test(t))result.details='Nordic trails open for hiking, not confirmed for skiing.';
    const hours=t.match(/Today['’]s Hours:\s*(\d{1,2}(?::\d{2})?\s*(?:am|pm))\s*[-–]\s*(\d{1,2}(?::\d{2})?\s*(?:am|pm))/i);
    if(hours){
      const format=h=>h.toLowerCase().replace(/\s*(am|pm)$/,(m,a)=>a==='am'?' a.m.':' p.m.');
      result.todayHours=format(hours[1])+'–'+format(hours[2]);
    }
    return result;
  }
  if(id==='mcsauba'){
    // A city notice without a report date is checked, not newly published.
    if(/Mt\. McSauba is not yet open for the season/i.test(t))return {date:new Date(now).toLocaleDateString('en-CA',{timeZone:zone}),undated:true,headline:'Downhill skiing not yet open',details:'City says opening depends on weather; regular operating hours apply only when open.'};
  }
  if(id==='xchqNordic'){
    const sections=[...t.matchAll(/\b(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun),\s*([A-Za-z]+ \d{1,2}, 20\d\d):/g)];
    const month={Jan:'January',Feb:'February',Mar:'March',Apr:'April',May:'May',Jun:'June',Jul:'July',Aug:'August',Sep:'September',Oct:'October',Nov:'November',Dec:'December'};
    for(let i=0;i<sections.length;i++){
      const h=sections[i],date=dateFrom(h[1].replace(/^([A-Za-z]{3})\b/,m=>month[m]||m),zone,now);
      const section=t.slice(h.index+h[0].length,sections[i+1]?.index||t.length);
      const body=section.match(/Cross Country Ski Headquarters \(Roscommon, MI\) ((?:(?!Share!)[\s\S]){0,1200}?) - Cross Country Ski Headquarters(?=\s*(?:Share!|$))/i)?.[1];
      if(!date||!body)continue;
      if(/hills on the practice field will be covered by tomorrow morning/i.test(body)&&/begin making a training loop/i.test(body)&&/main trail network still has no snow.*open for nordic walking/i.test(body)){
        const forDate=new Date(Date.parse(date+'T12:00:00Z')+86400000).toISOString().slice(0,10);
        return {date,headline:'Machine-made practice field · main trails snow-free, open for walking',details:dateOnly(forDate)+' hills expected to have snow coverage; training loop still being prepared. Confirm actual coverage.',source:'nordic-bulletin'};
      }
      // Do not silently fall back to an older signed snapshot if a newer one exists.
      return {date,headline:'New trail bulletin · check tracks and grooming',source:'nordic-bulletin'};
    }
  }
  if(id==='xchq'){
    const heading=t.match(/Cross Country Ski Report:\s*[a-z]+,\s*([a-z]+ \d{1,2})(?:st|nd|rd|th)?(?:,? (20\d\d))?/i);
    // The article's published timestamp corroborates a yearless heading.
    // Do not infer the year of an older homepage teaser from the check date.
    const published=/<meta\s+property=["']og:type["']\s+content=["']article["']/i.test(html)
      ?html.match(/<meta\s+property=["']article:published_time["']\s+content=["'](\d{4}-\d{2}-\d{2}T[^"']+)["']/i)?.[1]:null;
    const publishedDate=published&&Number.isFinite(Date.parse(published))&&Date.parse(published)<=now?new Date(published).toLocaleDateString('en-CA',{timeZone:zone}):null;
    const headingDate=h=>{
      if(!h)return null;
      const explicit=dateFrom(h[1]+(h[2]?' '+h[2]:''),zone,now,true);
      if(h[2]||!publishedDate)return explicit;
      // A report can be published the preceding evening, including New Year's Eve.
      for(const year of [Number(publishedDate.slice(0,4)),Number(publishedDate.slice(0,4))+1,Number(publishedDate.slice(0,4))-1]){
        const candidate=dateFrom(h[1]+' '+year,zone,now);
        if(candidate&&Math.abs(Date.parse(candidate)-Date.parse(publishedDate))<=86400000)return candidate;
      }
      return null;
    };
    const date=headingDate(heading);
    if(!date)return;
    // Article page repeats its title before the actual heading. Limit to same-date article text.
    let body=t.slice(heading.index+heading[0].length);
    const next=body.match(/Cross Country Ski Report:\s*[a-z]+,\s*([a-z]+ \d{1,2})(?:st|nd|rd|th)?(?:,? (20\d\d))?/i);
    if(next){const nextDate=headingDate(next);body=nextDate===date?body.slice(next.index+next[0].length).split(/Cross Country Ski Report:/i)[0]:body.slice(0,next.index);}
    if(/practice field is covered with enough snow/i.test(body)&&/main trail network will be open for winter hiking/i.test(body))return {date,headline:'Machine-made practice field available for lessons and demos · main trails open for winter hiking'};
    return {date,headline:/ski around in the un-groomed/i.test(body)?'Ungroomed · thin in places':'New trail bulletin · check tracks and grooming'};
  }
  if(id==='forbush'){
    // Read only the named operator bulletin under the current dated heading.
    const sections=[...t.matchAll(/\b(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun),\s*([A-Za-z]+ \d{1,2}, 20\d\d):/g)];
    for(let i=0;i<sections.length;i++){
      const head=sections[i],date=dateFrom(head[1].replace(/^([A-Za-z]{3})\b/,m=>({Jan:'January',Feb:'February',Mar:'March',Apr:'April',Jun:'June',Jul:'July',Aug:'August',Sep:'September',Oct:'October',Nov:'November',Dec:'December'}[m]||m)),zone,now);
      const section=t.slice(head.index+head[0].length,sections[i+1]?.index||t.length);
      // The first club-staff bulletin may be signed MDB rather than the club name.
      // Recognize the specific, dated partial-closure wording without treating skier reviews as status.
      // A named, signed staff bulletin can announce the following day's plan.
      // Stop at Share! so skier reviews or subsequent areas cannot supply facts.
      for(const m of section.matchAll(/Forbush Corner \(Frederic, MI\) ((?:(?!Share!)[\s\S]){0,700}?) - (?:MDB|Forbush Corner)(?=\s*(?:Share!|$))/gi)){
        const body=m[1];
        const open=body.match(/^(\d{1,2}(?:\.\d+)?)\s*km?\s+two[ -]way man[ -]made trails are open\b/i);
        if(date&&open&&Number(open[1])>0&&Number(open[1])<=37){
          const result={date,source:'nordic-bulletin',kind:'open-distance',
            headline:open[1]+' km of two-way machine-made trails reported open'};
          if(/Groomed for both skating and classic\b/i.test(body))result.details='Groomed for skate and classic skiing.';
          if(date==='2026-12-31'&&/trails and ski shop open 9\s*am\s*[-–]\s*5\s*pm through January 4(?:th)?\b/i.test(body))
            result.hoursPlan={from:date,through:'2027-01-04',hours:'9 a.m.–5 p.m.'};
          return result;
        }
        if(date&&/Linda['’]s Link and Ridge, about 1\.5\s*km?, will be available for skiing and sections of the 240 loop when completed/i.test(body)&&/grooming the 240 loop/i.test(body)){
          const grooming=/man\s*-\s*made snow piles/i.test(body)?'Crews are grooming machine-made snow.':'Grooming continues.';
          const result={date,source:'nordic-bulletin',kind:'partial-loop',
            headline:'Linda’s Link and Ridge · about 1.5 km expected for skiing',
            details:grooming+' Sections of the 240 Loop will be available as completed. Check which sections are skiable.'};
          if(date==='2026-12-30'&&/Open 9 to 5 through January 4(?:th)?\b/i.test(body))
            result.hoursPlan={from:date,through:'2027-01-04',hours:'9 a.m.–5 p.m.'};
          return result;
        }
        if(date&&/only Linda['’]s Link and Ridge, about 1\.5k, will be available for skiing tomorrow/i.test(body)&&/snowmaking in progress/i.test(body)){
          const forDate=new Date(Date.parse(date+'T12:00:00Z')+86400000).toISOString().slice(0,10);
          const result={date,forDate,kind:'terrain-plan',headline:'Linda’s Link and Ridge planned · about 1.5 km',details:'Snowmaking continues; confirm available loops and grooming.'};
          if(/Open 9 to 5 tomorrow through January 4th/i.test(body)&&forDate==='2026-12-30')result.hoursPlan={from:forDate,through:'2027-01-04',hours:'9 a.m.–5 p.m.'};
          return result;
        }
        if(date&&/240 Loop and Ridge will be available for skiing tomorrow, about 2\.8k\b/i.test(body)&&/Open 9 to 5/i.test(body)){
          const forDate=new Date(Date.parse(date+'T12:00:00Z')+86400000).toISOString().slice(0,10);
          return {date,forDate,kind:'terrain-plan',headline:'240 Loop and Ridge planned · about 2.8 km · 9 a.m.–5 p.m. ET',
            details:/Linda['’]s Link, another 0\.5k will be added soon/i.test(body)?'Linda’s Link (0.5 km) still pending. Confirm available loops and grooming.':'Confirm available loops and grooming.'};
        }
      }
      const restriction=section.match(/Forbush Corner \(Frederic, MI\) ([A-Za-z]+ \d{1,2})(?:st|nd|rd|th)?\. ([\s\S]{0,500}?) - (?:MDB|Forbush Corner)(?: Share!)?/i);
      if(date&&restriction&&/about half of the system closed for that and the other half open for skiing/i.test(restriction[2])&&/make snow/i.test(restriction[2])&&/Open 9 to 5/i.test(restriction[2])){
        const sameDay=new Date(date+'T12:00:00Z'),nextDay=new Date(sameDay.getTime()+86400000);
        const forDate=[sameDay,nextDay].find(d=>d.toLocaleDateString('en-US',{month:'long',day:'numeric',timeZone:'UTC'}).toLowerCase()===restriction[1].toLowerCase())?.toISOString().slice(0,10);
        if(forDate)return {date,forDate,headline:'About half the trail system closed for snowmaking · 9 a.m.–5 p.m. ET',details:'Ask at the shop which trails are open. Grooming and available distance may change.'};
      }
      const body=section.match(/Forbush Corner \(Frederic, MI\) ([\s\S]*?) - Forbush Corner(?: Share!)?/i)?.[1];
      if(!date)continue;
      if(!body){if(/Forbush Corner \(Frederic, MI\) (?:(?!Share!)[\s\S]){0,700}? - MDB(?=\s*(?:Share!|$))/i.test(section))return {date,headline:'New trail bulletin · check current conditions'};continue;}
      if(/2k man-made snow loop is in good shape/i.test(body)&&/Open 9 to 5/i.test(body))return {date,headline:'2 km machine-made loop skiable · 9 a.m.–5 p.m. ET',details:[/another 1\.3k to our skiable terrain soon/i.test(body)?'Additional 1.3 km on Ridge being prepared.':null,/Watch for ice under un-groomed snow/i.test(body)?'Watch for ice under ungroomed snow.':null].filter(Boolean).join(' ')||undefined};
      return {date,headline:'New trail bulletin · check current conditions'};
    }
  }
  if(id==='gaylord'){
    const date=day(/Snowmobile Trail Report\s*([a-z]+ \d{1,2},? 20\d\d)/i);
    if(date)return {date,headline:/trails aren['’]t quite ready/i.test(t)?'Trails not ready for riding':'Updated bureau bulletin · check local conditions'};
  }
  if(id==='wellston'||id==='presque'){
    const date=day(/(?:Recent|Latest) trail reports\s*([a-z]+ \d{1,2},? 20\d\d)/i)
      ||day(/Last report [^·]{1,55}·\s*([a-z]+ \d{1,2},? 20\d\d)/i);
    if(!date)return;
    const latest=t.split(/(?:Recent|Latest) trail reports/i)[1]?.split(/See it in the app/i)[0]?.slice(0,450)||'';
    let headline='New club bulletin · review current restrictions';
    if(id==='presque'&&/trails have no snow cover and are (?:currently )?impassable\b/i.test(latest)){
      headline='No snow cover · trails impassable';
      if(/volunteers have cleared downed trees/i.test(latest))headline+='. Volunteers cleared downed trees';
      return {date,headline};
    }
    if(/closure alert/i.test(latest)&&/Huron-Manistee/i.test(latest))headline='Forest Service closure notice · Huron-Manistee';
    else if(/trail 998/i.test(latest)&&/washed-out culvert/i.test(latest))headline='Culvert washout reported on Trail 998';
    else if(/trail 3\b/i.test(latest)&&/barricaded and closed/i.test(latest))headline='Trail 3 crossing reported closed';
    return {date,headline};
  }
  if(id==='presqueRegional'){
    const date=day(/Presque Isle Sno-Trails\s*Club\s*([a-z]+ \d{1,2},? 20\d\d)/i);
    if(date)return {date,headline:'Regional club bulletin · verify Trail 998 conditions',regional:true};
  }
  if(id==='frederic'){
    const date=day(/([a-z]+ \d{1,2}(?:st|nd|rd|th)?,? 20\d\d)\s*-\s*[\d:]+ [ap]m\s*FREDERIC(?:\s*-\s*GAYLORD)? AREA UPDATE/i);
    if(date)return {date,headline:'New local report · check trail conditions'};
  }
  if(id==='cadillac'){
    const date=day(/(?:Trail Report|Last Groomed|Updated)\s*[:–-]?\s*([a-z]+ \d{1,2}(?:st|nd|rd|th)?,? 20\d\d)/i);
    if(date)return {date,headline:'New local report · check grooming details'};
    if(/Pete['’]s\s+Trail Report/i.test(t))return {undated:true};
  }
}
async function handler(req,res){
  const group=req.query.group;
  if(typeof group!=='string'||!Object.hasOwn(sources,group))return res.status(400).json({error:'Unknown report group'});
  const reports={},unavailable=[];
  let supplementalXchq;
  await Promise.all(Object.entries(sources[group]).map(async ([id,url])=>{
    try {
      const r=await fetch(url,{signal:AbortSignal.timeout(7000),headers:{'User-Agent':'UpNorthDashboard/1.0 (+https://upnorthdashboard.com)'}});
      if(!r.ok)throw Error();
      let html=await r.text();
      if(id==='forbush')supplementalXchq=parse('xchqNordic',html);
      if(id==='xchq'){
        const link=html.match(/href=["'](https:\/\/www\.crosscountryski\.com\/cross-country-ski-report-[a-z0-9-]+\/)["']/i)?.[1];
        if(link){
          try{const article=await fetch(link,{signal:AbortSignal.timeout(2500),headers:{'User-Agent':'UpNorthDashboard/1.0 (+https://upnorthdashboard.com)'}});if(article.ok){const body=await article.text();const found=parse(id,body),prior=parse(id,html);if(found&&(!prior||found.date>=prior.date))html=body;}}catch{}
        }
      }
      const report=parse(id,html);
      if(!report)throw Error();
      reports[id]=report;
    }catch{unavailable.push(id);}
  }));
  // Forbush and Ski HQ staff post on the same trail bulletin board. Prefer the
  // newer signed Ski HQ bulletin, without replacing a more specific same-day article.
  if(group==='ski'&&supplementalXchq){
    const prior=reports.xchq;
    if(!prior||supplementalXchq.date>prior.date||supplementalXchq.date===prior.date&&prior.headline==='New trail bulletin · check tracks and grooming'){
      reports.xchq=supplementalXchq;
      const i=unavailable.indexOf('xchq');if(i>=0)unavailable.splice(i,1);
    }
  }
  // The club's listing can be missing while the same bulletin is present on the regional page.
  if(group==='sled'&&!reports.presque){
    try{
      const regional=await fetch('https://midwestsledconnection.com/trail-conditions/michigan/northern-lower/',{signal:AbortSignal.timeout(2000),headers:{'User-Agent':'UpNorthDashboard/1.0 (+https://upnorthdashboard.com)'}});
      const item=regional.ok&&parse('presqueRegional',await regional.text());
      if(item){reports.presque=item;unavailable.splice(unavailable.indexOf('presque'),1);}
    }catch{ /* Keep the last dated notice without a fresh check. */ }
  }
  res.setHeader('Cache-Control','public, max-age=120, s-maxage=900');
  return res.status(200).json({checked:new Date().toISOString(),reports,unavailable});
}
module.exports=handler;
module.exports.parse=parse;

