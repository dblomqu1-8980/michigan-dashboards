// All intervals are UTC milliseconds. Format only at display time, in the destination zone.
function viewingPlan(data,options,now){
  const minute=60000,ready=now+(options.drive+5)*minute;
  const sky=data.clouds?.periods||[],windows=[];
  const cloudAt=t=>sky.find(([a,b])=>t>=a&&t<b)?.[2]??null;
  if(options.ship){
    for(const [rise,set] of data.sun.slice(1)){
      for(const [at,title] of [[rise,'Sunrise'],[set,'Sunset']]){
        if(at+30*minute<=now)continue;
        windows.push({at,title,start:at-30*minute,end:at+30*minute,cloud:cloudAt(at)});
      }
    }
    return windows.slice(0,4).map(w=>({...w,leave:w.start-(options.drive+5)*minute,ready}));
  }
  // Sunset and sunrise vary across the U.P. Omit twilight with a one-hour planning buffer.
  const nights=data.sun.slice(1).map(([rise],i)=>[data.sun[i][1]+60*minute,rise-60*minute]);
  const [dark,dawn]=nights.find(([,b])=>b>now);
  const kp=data.kp.filter(([a,b])=>b>Math.max(now,dark)&&a<dawn);
  for(const [a,b,k] of kp){
    for(const [from,to,cloud] of sky){
      const start=Math.max(a,from,dark,now),end=Math.min(b,to,dawn);
      if(end<=start)continue;
      const ok=k>=options.kp&&cloud<=options.cloud;
      const prev=windows.at(-1);
      if(prev&&prev.end===start&&prev.kp===k&&prev.ok===ok){
        prev.end=end;
        prev.cloud=Math.max(prev.cloud,cloud);
        prev.low=Math.min(prev.low,cloud);
      }else windows.push({start,end,kp:k,cloud,low:cloud,ok});
    }
  }
  const matches=windows.filter(w=>w.ok&&w.end-Math.max(ready,w.start)>=10*minute);
  const best=matches.slice().sort((a,b)=>b.kp-a.kp||a.cloud-b.cloud||a.start-b.start)[0];
  const peak=kp.length?Math.max(...kp.map(row=>row[2])):null;
  const covered=windows.reduce((sum,w)=>sum+w.end-w.start,0)>=dawn-Math.max(now,dark);
  return {dark,dawn,windows,best,peak,covered,ready};
}
if(typeof module!=='undefined')module.exports=viewingPlan;
