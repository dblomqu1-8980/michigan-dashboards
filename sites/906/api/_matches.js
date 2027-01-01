'use strict';
const {towns}=require('./_region.json');
const plan=require('../viewing');
const minute=60000;
const inRange=(v,max)=>Number.isInteger(v)&&v>=0&&v<=max;
function preferences(p){
  if(!p||!['aurora','ship','photoOnly','quiet'].every(k=>typeof p[k]==='boolean')||
    !(p.aurora||p.ship)||typeof p.town!=='string'||!Object.hasOwn(towns,p.town)||
    ![5,10,15,30,45,60].includes(p.lead)||![4,5,6,7].includes(p.kp)||
    !inRange(p.cloud,100)||!inRange(p.skyDrive,180)||!inRange(p.shipDrive,180)||
    !inRange(p.start,1439)||!inRange(p.end,1439)||p.quiet&&p.start===p.end||
    !['America/Chicago','America/Detroit'].includes(p.zone))return null;
  const keys=['aurora','ship','photoOnly','quiet','town','lead','kp','cloud','skyDrive','shipDrive','start','end','zone'];
  if(p.shipPort!==undefined){
    if(!['marquette','sault'].includes(p.shipPort))return null;
    keys.push('shipPort');
  }
  return Object.fromEntries(keys.map(k=>[k,p[k]]));
}
const clock=(t,timeZone)=>new Date(t).toLocaleTimeString('en-US',{timeZone,hour:'numeric',minute:'2-digit',timeZoneName:'short'});
function quiet(p,now){
  if(!p.quiet)return false;
  const [h,m]=new Date(now).toLocaleTimeString('en-US',{timeZone:p.zone,hourCycle:'h23',hour:'2-digit',minute:'2-digit'}).split(':').map(Number);
  const t=h*60+m;
  return p.start<p.end?t>=p.start&&t<p.end:t>=p.start||t<p.end;
}
function matches(p,data,now){
  if(quiet(p,now))return [];
  const out=[],{weather}=data;
  const valid=(d,k)=>d?.key===k&&Math.abs(now-d.checked)<15*minute&&Array.isArray(d.sun)&&d.sun.length===4;
  const due=now+p.lead*minute;
  const depart=(t,z)=>t<=now?'Leave now':'Leave by '+clock(t,z);
  if(p.aurora){
    const d=weather[p.town];
    if(valid(d,p.town)&&d.clouds&&now-d.clouds.updated<24*60*minute&&Array.isArray(d.kp)){
      const {best,dawn}=plan(d,{kp:p.kp,cloud:p.cloud,drive:p.skyDrive},now);
      if(best){
        const leave=best.start-(p.skyDrive+5)*minute;
        if(leave<=due)out.push({
          id:'sky-'+new Date(dawn).toISOString().slice(0,10),type:'aurora',town:p.town,
          title:'Northern lights · '+d.name,
          body:depart(leave,d.zone)+'. Forecast Kp '+best.kp.toFixed(1)+', up to '+best.cloud+'% clouds. Window ends '+clock(best.end,d.zone)+'. Recheck the sky.',
          expires:best.end-(p.skyDrive+5)*minute
        });
      }
    }
  }
  const soo=p.shipPort==='sault',port=soo?'sault':'marquette';
  const fleet=soo?data.fleet?.sault:data.fleet,d=weather[port];
  if(p.ship&&fleet?.available&&Array.isArray(fleet.ships)&&Math.abs(now-fleet.checked)<=5*minute){
    const windows=valid(d,port)?plan(d,{ship:true,drive:p.shipDrive},now):[];
    for(const v of fleet.ships){
      if(!v.eligible||(soo?v.method!=='river':!v.declared)||v.near||!Number.isFinite(v.eta)||!(v.at<=now+minute&&now-v.at<=15*minute))continue;
      const w=windows.find(x=>x.start<=v.eta&&x.end>=v.eta);
      const leave=v.eta-(p.shipDrive+5)*minute,z='America/Detroit';
      if((p.photoOnly&&!w)||leave<now||leave>due)continue;
      out.push({id:(soo?'ship-sault-':'ship-')+v.name,type:'freighters',town:port,
        title:v.name+(soo?' · Soo Locks':' · Marquette'),
        body:depart(leave,z)+'. '+(soo?v.direction+' · ':'')+(v.method==='crew'?'Port ETA ':'Estimated approach ')+clock(v.eta,z)+'. '+
          (w?w.title+' at '+clock(w.at,z)+'. ':'')+'Check the vessel map.',
        expires:leave+minute});
    }
  }
  return out;
}
module.exports={matches,preferences,quiet};
