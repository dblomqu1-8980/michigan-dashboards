// The Traverse City feeds sometimes arrive rotated inside a black rectangle.
// Find the top by its straight border and the small, high-contrast road label.
// Recheck every frame. Normal, unavailable and ambiguous frames stay untouched.
function cameraTilt(data,w,h){
  if(h!==240||(w!==352&&w!==320))return 0;
  const cx=(w-1)/2,cy=(h-1)/2;
  function sample(x,y){
    x=Math.round(x);y=Math.round(y);
    if(x<0||x>=w||y<0||y>=h)return NaN;
    const i=4*(y*w+x);
    return (data[i]+data[i+1]+data[i+2])/3;
  }
  let best=0,angle=0;
  for(let degree=0;degree<360;degree++){
    const rad=degree*Math.PI/180,c=Math.cos(rad),s=Math.sin(rad);
    let edge=0,label=0,white=0,aligned=0,inset=0;
    for(let u=-cx+4;u<cx-4;u+=2){
      const x=cx+c*u+s*cy,y=cy+s*u-c*cy;
      if(!(sample(x+4*s,y-4*c)<20&&sample(x+10*s,y-10*c)<20))continue;
      const a=sample(x-3*s,y+3*c),b=sample(x-6*s,y+6*c);
      const d=sample(x-10*s,y+10*c),e=sample(x-15*s,y+15*c);
      if(a>30||b>30)edge++;
      if(a>45&&sample(x+2*s,y-2*c)<20)aligned++;
      if(b>45&&sample(x-2*s,y+2*c)<20)inset++;
      if(a>205||b>205)white++;
      if(Math.max(a,b,d,e)>200&&Math.min(a,b,d,e)<55)label++;
    }
    // Some feeds inset the picture by a few pixels. Both checks require a
    // consistent transition from black to the top of the source image.
    const score=edge+white+label+2*Math.max(aligned,inset);
    if(edge>=30&&label>=6&&score>best){best=score;angle=degree}
  }
  return angle>180?angle-360:angle;
}
if(typeof module!=='undefined')module.exports=cameraTilt;

// CSS leaves the source bytes intact. To cover a box after rotation, fit both
// projected dimensions inside the sensor frame. A full-frame option keeps the edges.
function levelCamera(img){
  img.classList.remove('leveled');
  img.style.removeProperty('--turn');
  img.style.removeProperty('--fill');
  img.style.removeProperty('--zoom-fill');
  const w=img.naturalWidth,h=img.naturalHeight;
  if(h!==240||(w!==352&&w!==320))return;
  try{
    const canvas=document.createElement('canvas');
    canvas.width=w;canvas.height=h;
    const ctx=canvas.getContext('2d');
    ctx.drawImage(img,0,0);
    const tilt=cameraTilt(ctx.getImageData(0,0,w,h).data,w,h);
    if(!tilt)return;
    const rad=tilt*Math.PI/180,x=Math.abs(Math.cos(rad)),y=Math.abs(Math.sin(rad));
    const ratio=1.62; // .film width / height
    const fill=Math.max(1,x+y/ratio,(x/ratio+y)*w/h);
    img.style.setProperty('--turn',-tilt+'deg');
    img.style.setProperty('--fill',String(fill*1.02));
    img.style.setProperty('--zoom-fill',String((x+y*w/h)*1.02));
    img.classList.add('leveled');
  }catch{
    // Canvas may be disabled by privacy settings. The source link still works.
  }
}
