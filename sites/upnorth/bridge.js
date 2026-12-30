// The Authority's status heading is the only source of crossing restrictions.
// Never infer an opening or a closure from a nearby weather observation.
function bridgeNotice(html) {
  const raw=String(html||'').replace(/<[^>]+>/g,' ').replace(/&nbsp;|&#160;/gi,' ')
    .replace(/&(?:ndash|mdash);|&#821[12];/gi,'–').replace(/&amp;/gi,'&').replace(/\s+/g,' ').trim();
  const match=raw.match(/\bStatus:\s*(.{1,160}?)\s+((?:Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday),\s+[a-z]+\s+\d{1,2}(?:\s*[-–]\s*\d{1,2}:\d{2}\s*[AP]M)?)/i);
  const status=match?.[1]?.trim()||'';
  const range=raw.match(/(\d+)\s*[-–]\s*(\d+)\s*mph/i);
  const result=(level,restriction,detail)=>({
    ok:level!=='unknown',level,restriction,restriction_detail:detail,
    mba_status:status||'Unknown',issued:match?.[2]||null,
    mba_wind_range:range?range[1]+'–'+range[2]+' mph':null
  });
  if(/partial|closed to (?:high|certain|commercial)|high.profile.*clos/i.test(status))
    return result('warning','partial','Vehicle restrictions in effect. Check the Authority notice.');
  if(/\b(?:closed|closure)\b/i.test(status)) return result('danger','closed','Check the Authority before crossing.');
  if(/escort/i.test(status)) return result('warning','escort','Check escort instructions for your vehicle.');
  if(/warning|watch|advisory|center lane|wind|fog|\bice\b|icy|restriction(?!s$)/i.test(status) ||
      (/restrictions/i.test(status) && !/^no restrictions$/i.test(status)))
    return result('caution','warning','Read the Authority’s current instructions before crossing.');
  if(/^all clear(?:$|[,!.\s])|^(?:normal|normal traffic|open|no restrictions|normal conditions)$/i.test(status))
    return result('clear','none','No restrictions reported by the Authority.');
  return result('unknown','unknown','Check the current Authority notice.');
}
if(typeof module!=='undefined') module.exports=bridgeNotice;
