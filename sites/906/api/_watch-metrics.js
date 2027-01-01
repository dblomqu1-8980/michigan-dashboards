'use strict';
const crypto=require('node:crypto');
const dayMs=86400000,zone='America/Detroit';
const dateFmt=new Intl.DateTimeFormat('sv-SE',{timeZone:zone});
const day=at=>dateFmt.format(at);
function validDay(d){
  return typeof d==='string'&&/^\d{4}-\d\d-\d\d$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().startsWith(d);
}
function shift(d,n){return new Date(Date.parse(d)+n*dayMs).toISOString().slice(0,10)}
// IDs are for within-window deduplication only. Never include them in the aggregate response.
const member=id=>crypto.createHash('sha256').update('906-metrics:'+id).digest('base64url').slice(0,22);
function active(s){
  let aurora=0,freighters=0,both=0;
  for(const {prefs:p} of Object.values(s.devices)){
    if(p.aurora)aurora++;
    if(p.ship)freighters++;
    if(p.aurora&&p.ship)both++;
  }
  return {aurora,freighters,both,combined:aurora+freighters-both};
}
function prepare(s,now){
  const today=day(now);
  const a=s.analytics??={started:now,days:{},notices:{}};
  if(a.latest!==today){
    const first=shift(today,-59);
    for(const d of Object.keys(a.days))if(d<first)delete a.days[d];
    for(const [token,n] of Object.entries(a.notices))if(n.date<first)delete a.notices[token];
    a.latest=today;
  }
  a.days[today]??={ins:[],active:active(s)};
  return a;
}
function subscription(s,id,next,now){
  const a=prepare(s,now),bucket=a.days[day(now)],prior=s.devices[id]?.prefs;
  for(const [flag,type] of [['aurora','aurora'],['ship','freighters']]){
    if(next?.prefs[flag]&&!prior?.[flag]){
      const who=member(id);
      if(!bucket.ins.some(x=>x.type===type&&x.who===who))bucket.ins.push({who,type});
    }
  }
  if(next)s.devices[id]=next;else delete s.devices[id];
  bucket.active=active(s);
}
function reserve(s,id,msg,now){
  if(!['aurora','freighters'].includes(msg.type))throw Error('Unexpected alert type');
  const token=crypto.randomBytes(24).toString('base64url');
  prepare(s,now).notices[token]={date:day(now),who:member(id),type:msg.type,status:'pending'};
  return {...msg,receipt:token};
}
function complete(s,token,outcome,now){
  const n=s.analytics?.notices[token];
  if(!n||n.status!=='pending')return;
  if(outcome==='accepted'){n.status='accepted';n.date=day(now)}
  else if(outcome==='failed'||outcome==='gone'){n.status='failed';delete n.tapped}
  else delete s.analytics.notices[token];
}
function tap(s,token){
  const n=s.analytics?.notices[token];
  if(!n||n.status==='failed'||n.tapped)return {unchanged:true};
  // A very fast click may arrive before the sender has committed its result.
  n.tapped=true;
  return {counted:true};
}
function report(s,from,to,now){
  const a=s.analytics,today=day(now);
  const meta={zone,from,to,asOf:new Date(now).toISOString(),trackingStarted:a?new Date(a.started).toISOString():null};
  if(!a)return {...meta,available:false};
  const start=[from,day(a.started),shift(today,-59)].sort().at(-1);
  const dates=Object.keys(a.days).sort().filter(d=>d>=start&&d<=to);
  if(!dates.length)return {...meta,available:false};
  const end=dates.at(-1),enabled=a.days[end].active;
  const ins=dates.flatMap(d=>a.days[d].ins);
  const notices=Object.values(a.notices).filter(n=>n.date>=start&&n.date<=to);
  const unique=rows=>new Set(rows.map(n=>n.who)).size;
  function counts(key){
    const include=n=>key==='combined'||n.type===key;
    const items=notices.filter(include),sent=items.filter(n=>n.status==='accepted'),taps=sent.filter(n=>n.tapped);
    return {optIns:unique(ins.filter(include)),active:enabled[key],accepted:sent.length,
      recipients:unique(sent),tappedNotifications:taps.length,uniqueTappers:unique(taps),
      tapRate:sent.length?taps.length/sent.length:null,failures:items.filter(n=>n.status==='failed').length,
      pending:items.filter(n=>n.status==='pending').length};
  }
  return {...meta,available:true,coveredFrom:start,coveredThrough:end,daysRecorded:dates.length,
    partialFirstDay:start===day(a.started),partialLastDay:end===today,activeBoth:enabled.both,
    aurora:counts('aurora'),freighters:counts('freighters'),combined:counts('combined')};
}
module.exports={validDay,day,shift,prepare,subscription,reserve,complete,tap,report};
