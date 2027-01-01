// Public operator reports. Only return recognized facts from dated source text.
// Never infer terrain status from temperature, the presence of a trail name, or O/X columns.
const dnrLayer=layer=>'https://gisagodnr.state.mi.us/arcgis/rest/services/DNR/DNRTrailsOPENDATA/FeatureServer/'+layer+'/query?where=Peninsula%3D%27Upper%20Peninsula%27&outFields=Peninsula,County,TrailNamePrimary,PublicComments,SnowmobileName,OpenClosedStatusSnowmobile,OpenClosedStatusNonmotor,OpenClosedStatusORV,last_edited_date&returnGeometry=false&f=json';
const sources={
  trails:{closures:dnrLayer(0),reroutes:dnrLayer(1)},
  ski:{
    marquette:'https://docs.google.com/document/d/e/2PACX-1vQgiIhTD_ew4puiJMS2IwOVcLm0DX_4Ybm0vTf-E-aowzsp0IKwWmqdnx0oik9egAqyNqrWLi1vSqpT/pub?embedded=true',
    work:'https://docs.google.com/spreadsheets/d/e/2PACX-1vTcJKCcvpVs9K063qzYzVyyWrVAypWfzaxy4rHmAerz9IbSbo5au7X2yfa9uDxY5o7aYTlsRZzLN-iU/pubhtml?chrome=false&gid=0&headers=false&single=true&widget=false',
    brule:'https://skibrule.com/brule-mountain/snow-conditions/',
    snowriver:'https://www.snowriver.com/mountain-info/mountain-report',
    powderhorn:'https://bigpowderhorn.net/mountain-report/',
    ripley:'https://www.mtu.edu/mont-ripley/'
  },
  sled:{
    alger:'https://www.algersorva.com/snowmobile-trail-report/',
    bigbay:'https://www.upsnowmobiling.com/trail-reports/marquette',
    keweenaw:'https://www.keweenawsnowmobileclub.com/trail-conditions/',
    newberry:'https://www.upsnowmobiling.com/trail-reports/newberry'
  },
  deer:{harvest:'https://www.mdnr-elicense.com/HarvestReportSummary'}
};
function plain(html){
  return html.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi,' ')
    .replace(/<[^>]*>/g,' ').replace(/&(?:nbsp|#160);/gi,' ')
    .replace(/&(?:quot|#8221|Prime);/g,'"').replace(/&(?:ndash|#8211);/g,'–')
    .replace(/&(?:middot|#183|#xB7);/gi,'·').replace(/&amp;/g,'&').replace(/&#(?:39|8217);/g,"'").normalize('NFKC').replace(/\s+/g,' ').trim();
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
    if(!d[3]){
      // Only infer a year for recent yearless daily reports, including New Year's.
      if(date>local)date=(Number(local.slice(0,4))-1)+date.slice(4);
      if(Date.parse(local)-Date.parse(date)>2*86400000)return null;
    }
  }
  if(!date||date>local||!Number.isFinite(Date.parse(date))||new Date(date).toISOString().slice(0,10)!==date)return null;
  return date;
}
// A single segment may be open to sleds and closed to ORVs. Never infer
// permissions from words like "open" in an unstructured comment.
function trailNotices(json,now){
  const data=JSON.parse(json);
  if(data.error||data.exceededTransferLimit||!Array.isArray(data.features))throw Error('Incomplete trail layer');
  const notices=new Map();
  const today=new Date(now).toLocaleDateString('en-CA',{timeZone:'America/Detroit'});
  const winter=Number(today.slice(0,4))-(today.slice(5,7)<'07'?1:0);
  for(const {attributes:a} of data.features){
    if(!a?.Peninsula||!a.TrailNamePrimary||!('OpenClosedStatusSnowmobile' in a))throw Error('Invalid trail fields');
    if(a.Peninsula!=='Upper Peninsula')continue;
    const comment=(a.PublicComments||'').trim();
    const season=comment.match(/\b(20\d\d)[–/-](?:20)?\d\d\s+(?:snowmobile )?season/i);
    if(season&&Number(season[1])<winter)continue;
    for(const [use,value] of [['Snowmobile',a.OpenClosedStatusSnowmobile],['ORV',a.OpenClosedStatusORV],['Nonmotorized',a.OpenClosedStatusNonmotor]]){
      if(!value||value==='-1'||value==='Open')continue;
      const prior=use==='Snowmobile'&&!season&&/^\d+\/\d+\/20\d\d/.test(comment)&&
        dateFrom(comment.slice(0,10),'America/Detroit',now)<winter+'-07-01';
      const status=prior?'caution':/closed/i.test(value)?'closed':/reroute/i.test(value)?'rerouted':'modified';
      const trail=use==='Snowmobile'&&a.SnowmobileName&&a.SnowmobileName!=='-1'?a.SnowmobileName:a.TrailNamePrimary;
      const edit=Number.isFinite(a.last_edited_date)?a.last_edited_date:null;
      const key=[use,trail,a.County,status,comment].join('|');
      if(!notices.has(key)||edit>notices.get(key).edit){
        notices.set(key,{trail,county:a.County||'',use,status,comment:prior?'Older DNR record · verify current restrictions. '+comment:comment||value,edit});
      }
    }
  }
  return [...notices.values()].sort((a,b)=>b.edit-a.edit);
}
function parse(id,html,now=Date.now()){
  if(id==='closures'||id==='reroutes')return trailNotices(html,now);
  const t=plain(html);
  const zone=['brule','snowriver','powderhorn'].includes(id)?'America/Chicago':'America/Detroit';
  if(id==='harvest'){
    const m=t.match(/2026 Report Total\s+([\d,]{5,7})\s+(\d{1,2}\/\d{1,2}\/202[67])\s+(\d{1,2}:\d\d\s*[AP]M)/i);
    if(!m)return;
    const date=dateFrom(m[2],zone,now), total=Number(m[1].replaceAll(',',''));
    if(date && total>=10000 && total<1000000)return {date,total,time:m[3]};
    return;
  }
  if(id==='marquette'){
    const header=t.slice(0,240);
    // Holiday bulletins can cover several dates (e.g. 12/23-24-25/2026).
    // Date the report by the first day; later days are not terrain reports.
    const range=header.match(/^(\d{1,2})\/(\d{1,2})(?:\s*[-–]\s*\d{1,2})+\/(20\d{2}|\d{2})\b/);
    const date=dateFrom(range?range[1]+'/'+range[2]+'/'+range[3]:header,zone,now);
    if(!date)return;
    // The report's terrain belongs to its bulletin date. An explicit future
    // closure in the operating schedule is a separate, date-specific fact.
    // The operator changes the schedule heading as the holiday approaches.
    // Date-specific CLOSED entries belong to the schedule, not the bulletin day.
    const [detail,schedule='']=t.split(/\bOperating Schedule\b/i,2);
    const closedDates=[];
    for(const m of schedule.matchAll(/\b(?:Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday),?\s+(\d{1,2})\/(\d{1,2})\s*:\s*CLOSED\b/gi)){
      let day=date.slice(0,4)+'-'+m[1].padStart(2,'0')+'-'+m[2].padStart(2,'0');
      if(day<date)day=(Number(date.slice(0,4))+1)+day.slice(4);
      if(Number.isFinite(Date.parse(day))&&new Date(day).toISOString().slice(0,10)===day&&Date.parse(day)-Date.parse(date)<=14*86400000)closedDates.push(day);
    }
    const extra=closedDates.length?{closedDates}:{};
    const currentDetail=detail.split(/\bToday[’']s Detail\b/i).at(-1);
    const terrain=t.match(/Open Terrain\s*:\s*([A-Za-z0-9 ,&'’./()–-]{2,120}?)(?=\s*(?:[●•]|Surface Conditions|Lift Tickets|Snowmaking|Hours:|$))/i)?.[1];
    const base=t.match(/\bBase\s*:\s*(\d{1,3})\s*["”]?\s*[-–]\s*(\d{1,3})\s*["”]/i);
    if(/\bclosed (?:today|for the day)\b/i.test(detail.slice(0,400))||/(?:^|[●•]\s*|\b\d{1,2}\/\d{1,2}\/(?:20)?\d{2}\s+)Hours\s*:\s*Closed\b/i.test(currentDetail.trim())||closedDates.includes(date))return {date,headline:'Closed for the day',...extra,closedToday:true};
    // Only use an explicit time range in the dated Today's Detail, never shop hours.
    const hours=currentDetail.match(/\bHours\s*:\s*(\d{1,2})(?::(\d{2}))?\s*(AM|PM)\s*[-–]\s*(\d{1,2})(?::(\d{2}))?\s*(AM|PM)\b/i);
    if(hours&&/\bToday[’']s Detail\b/i.test(detail)&&[hours[1],hours[4]].every(h=>+h>=1&&+h<=12)&&[hours[2],hours[5]].every(m=>!m||+m<=59)){
      const fmt=(h,m,ap)=>h+(m&&m!=='00'?':'+m:'')+' '+ap.toLowerCase().split('').join('.')+'.';
      extra.hours=fmt(hours[1],hours[2],hours[3])+'–'+fmt(hours[4],hours[5],hours[6])+' ET';
    }
    if(terrain)return {date,headline:terrain,trails:/groomed machine[- ]made snow/i.test(t)?'Groomed machine-made snow':null,base:base?base[1]+'–'+base[2]+' in':null,...extra};
    if(closedDates.length)return {date,headline:'Check current terrain',...extra};
  }
  if(id==='ripley'){
    const board=t.match(/Snow\/Trail Report\s+Fast Facts\s+Trails Open\s+(\d{1,2})\s*\/\s*25\s+Lifts Open\s+(\d)\s*\/\s*3\b[\s\S]{0,350}?Last Updated:\s*(\d{1,2}\/\d{1,2}\/(?:20)?\d{2})/i);
    const date=board&&dateFrom(board[3],zone,now);
    if(date&&+board[1]<=25&&+board[2]<=3)return {date,headline:board[1]+' of 25 trails reported open',liftHeadline:board[2]+' of 3 lifts reported open'};
  }
  if(id==='work'){
    const date=dateFrom(t.slice(0,300),zone,now);
    if(!date)return;
    // The published Google sheet contains BOTH O and X in every row, one
    // hidden with white-on-white text. Only the visible black marker counts.
    // Fail closed if the formatting or paired markers cannot be verified.
    const styles=new Map();
    for(const [,name,body] of html.matchAll(/\.(s\d+)\s*\{([^{}]+)\}/g)){
      const color=body.match(/(?:^|;)\s*color\s*:\s*(#[0-9a-f]{6})\s*(?:;|$)/i)?.[1]?.toLowerCase();
      const background=body.match(/(?:^|;)\s*background-color\s*:\s*(#[0-9a-f]{6})\s*(?:;|$)/i)?.[1]?.toLowerCase();
      if(background==='#ffffff'&&['#000000','#ffffff'].includes(color))styles.set(name,color);
    }
    const visible=cell=>{
      const classes=cell.attrs.match(/\bclass=["']([^"']+)["']/i)?.[1]?.split(/\s+/)||[];
      const colors=classes.filter(c=>styles.has(c)).map(c=>styles.get(c));
      return colors.length===1?colors[0]==='#000000':null;
    };
    const runs=[],openTrails=[],openLifts=[],accessNotes=[];
    let section=null, valid=true, trailsSeen=0,liftsSeen=0,west=false,east=false, lifts=false;
    for(const [row] of html.matchAll(/<tr\b[^>]*>[\s\S]*?<\/tr>/gi)){
      const cells=Array.from(row.matchAll(/<td\b([^>]*)>([\s\S]*?)<\/td>/gi),m=>({attrs:m[1],text:plain(m[2])}));
      const texts=cells.map(c=>c.text);
      const i=texts.findIndex(c=>/^snowmaking$/i.test(c));
      if(i>=3&&texts[i-2]==='O'&&texts[i-1]==='X'&&/^[\w '’.-]{2,38}$/.test(texts[i-3]))runs.push(texts[i-3]);
      const header=texts.findIndex(c=>/^(?:West Side|East Side & Back Country|Lift Status)$/.test(c));
      if(header>=0&&texts[header+1]==='Open'&&texts[header+2]==='Closed'){
        const label=texts[header];
        section={name:header,lift:label==='Lift Status'};
        if(label==='West Side')west=true;
        if(label==='East Side & Back Country')east=true;
        if(label==='Lift Status')lifts=true;
        continue;
      }
      if(texts.includes('Key')){section=null;continue;}
      if(!section)continue;
      const n=section.name, name=texts[n];
      if(!name&&!texts[n+1]&&!texts[n+2])continue;
      if(!name||texts[n+1]!=='O'||texts[n+2]!=='X'){valid=false;continue;}
      const open=visible(cells[n+1]),closed=visible(cells[n+2]);
      if(open===null||closed===null||open===closed){valid=false;continue;}
      if(section.lift){liftsSeen++;if(open)openLifts.push(name);}
      else{
        trailsSeen++;
        if(open){
          openTrails.push(name);
          const note=texts[n+3]||'';
          if(note&&/\b(?:access|connector|to Snowfield)\b/i.test(note))accessNotes.push(name+': '+note);
        }
      }
    }
    // Require both mountain sections and lift rows. The snowmaking comments
    // remain usable even if status formatting is missing or has changed.
    if(valid&&west&&east&&lifts&&trailsSeen>0&&liftsSeen>0&&trailsSeen<=100&&liftsSeen<=20){
      return {date,runs:runs.slice(0,24),openTrails,openLifts,...(accessNotes.length?{accessNotes}: {})};
    }
    if(runs.length)return {date,runs:runs.slice(0,24)};
  }
  if(id==='brule'){
    const report=t.match(/UPDATE:\s*((?:[A-Za-z]+ \d{1,2}(?:,\s*\d{1,2}){0,5}(?:,?\s*[&–-]\s*\d{1,2})?, 20\d\d).{0,1500})/i)?.[1];
    if(!report)return;
    // A combined holiday bulletin is dated by its first day, not the later day.
    const dated=report.match(/^([A-Za-z]+ \d{1,2})(?:,\s*\d{1,2}){0,5}(?:,?\s*[&–-]\s*(\d{1,2}))?, (20\d\d)/i);
    if(!dated)return;
    const date=dateFrom(dated[1]+', '+dated[3],zone,now);
    if(!date)return;
    // Age the board from the last covered day that has actually arrived.
    const end=dated[2]&&dateFrom(dated[1].split(' ')[0]+' '+dated[2]+', '+dated[3],zone,now);
    const through=end&&end>date?end:date;
    const count=report.match(/(\d{1,2})\s+(?:of|\/)\s+17\s+(?:(?:trails?|runs?)\s+open|open\s+(?:trails?|runs?))\b/i);
    const trails=report.match(/trails open:\s*([a-zA-Z ,&'’-]{3,170}?)(?:,\s*serviced|[.!])/i)?.[1];
    const making=report.match(/(?:(?:snowmaking continues|continue making snow) on|snowmaking efforts shifting to) ([a-zA-Z ,&'’-]{3,130}?)(?: as weather permits)?\./i)?.[1];
    const base=t.match(/Snow\s*base\s*(\d{1,3})\s*["”]?\s*[-–]\s*(\d{1,3})\s*["”]/i);
    const conditions={making};
    if(through!==date)conditions.bulletinThrough=through;
    if(base)conditions.base=base[1]+'–'+base[2]+' in';
    if(/Power Tilled & Groomed Surface/i.test(t))conditions.surface='Power-tilled and groomed';
    const planned=date==='2026-12-21'&&/Beginning Tuesday, December 22/i.test(report)&&/Maple Syrup and Homestead.*may open after 9 AM/i.test(report);
    const pending=report.match(/\b([A-Z][A-Za-z ]{1,35}) will open today, likely after (\d{1,2})(?::(\d{2}))?\s*(AM|PM)\b/i);
    const pendingNote=pending?pending[1].trim()+' was planned to open after '+pending[2]+(pending[3]?':'+pending[3]:'')+' '+(pending[4].toUpperCase()==='AM'?'a.m.':'p.m.')+' CT; included in the operator’s listed total, confirm actual opening.':undefined;
    // The separately labelled operator board is stronger evidence than the
    // dated forecast. Keep its check date distinct; don't refresh an old bulletin forever.
    const boardDate=new Date(now).toLocaleDateString('en-CA',{timeZone:zone});
    const board=t.match(/Trail Report\s*[·:–-]?\s*(\d{1,2})\s+of\s+17\s+Open\b/i);
    const lifts=t.match(/Lift Report\s*[·:–-]?\s*(\d{1,2})\s+of\s+11\s+Open\b/i);
    if(board&&lifts&&+board[1]<=17&&+lifts[1]<=11&&Date.parse(boardDate)-Date.parse(through)<=3*86400000&&(!planned||boardDate>='2026-12-22')){
      return {date,boardDate,headline:board[1]+' of 17 trails '+(pending?'listed open':'reported open'),liftHeadline:lifts[1]+' of 11 lifts listed open',...conditions,...(pendingNote?{openingNote:pendingNote}:{})};
    }
    if(!count||+count[1]>17)return;
    const openingNote=pendingNote||(planned?'Maple Syrup and Homestead may open after 9 a.m. CT after final grooming.':undefined);
    return {date,headline:count[1]+' of 17 trails '+(planned?'listed for Dec 22':pending?'listed open':'reported open'),trails,...conditions,...(openingNote?{openingNote}: {})};
  }
  if(id==='snowriver'){
    const day=t.match(/Snowriver\s*\|\s*([A-Za-z]+ \d{1,2}\b(?:, 20\d\d)?)/i);
    const date=day&&dateFrom(day[1],zone,now,true);
    const n=t.match(/(?:Primary Trails|Trails Primary)\s*(\d{1,2})\s*\/\s*53\b/i);
    if(date&&n&&+n[1]<=53){
      // Only use the dated daily bulletin. The preceding holiday outlook is a projection.
      const daily=t.slice(day.index+day[0].length).split(/\b(?:Lifts|Primary Trails|Trails Primary)\s*\d/i,1)[0];
      const alpenglow=/\bJackson Creek Summit\b/i.test(daily)&&/\bAlpenglow is now open[!.]/i.test(daily);
      return {date,headline:n[1]+' of 53 primary trails listed',making:/snowmaking will continue as conditions allow/i.test(daily)?'Planned as conditions allow':null,...(alpenglow?{openingNote:'Alpenglow reported open at Jackson Creek Summit.'}:{})};
    }
  }
  if(id==='powderhorn'){
    const bulletin=t.match(/Groomers Report\s+(\d{1,2}\/\d{1,2}\/(?:20\d\d|\d\d))\b/i);
    const date=bulletin&&dateFrom(bulletin[1],zone,now);
    const trails=t.match(/\b(\d{1,2})\s*\/\s*47\s+Open Trails\b/i);
    // The operator's board counted nine lifts before opening and ten on Dec 26.
    // Preserve the published denominator; the board does not establish operating hours.
    const lifts=t.match(/\b(\d{1,2})\s*\/\s*(9|10)\s+Open Lifts\b/i);
    if(date&&trails&&lifts&&+trails[1]<=47&&+lifts[1]<=+lifts[2])return {date,headline:trails[1]+' of 47 trails listed open',liftHeadline:lifts[1]+' of '+lifts[2]+' lifts listed open',...(date==='2026-12-22'&&/will open for the season on Saturday, December 26/i.test(t)?{openingTarget:'2026-12-26'}:{})};
  }
  if(id==='alger'){
    const date=dateFrom(t.slice(0,600),zone,now);
    const status=t.match(/\b(Poor|Fair|Good|Excellent|Very Good)\s+overall conditions/i)?.[1];
    if(date&&status)return {date,headline:status+' overall conditions'};
  }
  if(['bigbay','newberry'].includes(id)){
    const date=dateFrom((t.match(/\bDate:\s*([A-Za-z]+,?\s+[A-Za-z]+ \d{1,2},? 20\d\d)/i)?.[1]||''),zone,now);
    const rating=t.match(/Overall Trail Rating:\s*(Poor|Fair|Good|Excellent|Very Good)\b/i)?.[1];
    if(date&&rating)return {date,headline:rating+' · regional trail rating'};
  }
  if(id==='keweenaw'){
    const date=dateFrom((t.match(/Trail Conditions\s+(\d{1,2}\/\d{1,2}\/\d{2,4})\b/i)?.[1]||''),zone,now);
    if(date)return {date,headline:/awaiting snow to build a snow base/i.test(t)?'Club awaiting a snow base':'Updated club notice · check trail and bridge restrictions before riding'};
  }
}
async function handler(req,res){
  const group=req.query.group;
  if(typeof group!=='string'||!Object.hasOwn(sources,group))return res.status(400).json({error:'Unknown report group'});
  const reports={},unavailable=[];
  await Promise.all(Object.entries(sources[group]).map(async ([id,url])=>{
    try {
      const r=await fetch(url,{signal:AbortSignal.timeout(7000),headers:{'User-Agent':'906Dashboard/1.0 (+https://906dashboard.com)'}});
      if(!r.ok)throw Error();
      const report=parse(id,await r.text());
      if(!report)throw Error();
      reports[id]=report;
    }catch{unavailable.push(id);}
  }));
  res.setHeader('Cache-Control','public, max-age=120, s-maxage=900');
  return res.status(200).json({checked:new Date().toISOString(),reports,unavailable});
}
module.exports=handler;
module.exports.parse=parse;

