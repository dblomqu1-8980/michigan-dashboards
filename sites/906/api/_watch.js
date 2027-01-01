'use strict';
const crypto=require('node:crypto');
const file='watch/v1.bin';
const site='https://906dashboard.com';
const ready=()=>process.env.VERCEL_ENV==='production'&&!!(process.env.CRON_SECRET&&process.env.ALERTS_VAPID_PUBLIC&&
  process.env.ALERTS_VAPID_PRIVATE&&process.env.ALERTS_STORAGE_KEY&&(process.env.BLOB_STORE_ID||process.env.BLOB_READ_WRITE_TOKEN));
const storeKey=()=>Buffer.from(process.env.ALERTS_STORAGE_KEY,'hex');
// Keep subscription endpoints and notification preferences encrypted even in private storage.
function pack(state){
  const nonce=crypto.randomBytes(12),cipher=crypto.createCipheriv('aes-256-gcm',storeKey(),nonce);
  const data=Buffer.concat([cipher.update(JSON.stringify(state),'utf8'),cipher.final()]);
  return Buffer.concat([nonce,cipher.getAuthTag(),data]);
}
function unpack(data){
  const c=crypto.createDecipheriv('aes-256-gcm',storeKey(),data.subarray(0,12));
  c.setAuthTag(data.subarray(12,28));
  return JSON.parse(Buffer.concat([c.update(data.subarray(28)),c.final()]).toString('utf8'));
}
async function read(){
  const result=await require('@vercel/blob').get(file,{access:'private',useCache:false});
  if(!result)return {state:{devices:{},monitor:null}};
  if(!result.stream||!result.blob?.etag)throw Error('Storage read failed');
  return {etag:result.blob.etag,state:unpack(Buffer.from(await new Response(result.stream).arrayBuffer()))};
}
// Only dispatch after the conditional write succeeds. Recalculate on overlapping runs or edits.
async function change(fn){
  const {put,BlobPreconditionFailedError}=require('@vercel/blob');
  for(let i=0;i<5;i++){
    const {state,etag}=await read(),result=fn(state);
    if(result?.unchanged)return result;
    try{
      await put(file,pack(state),{access:'private',addRandomSuffix:false,contentType:'application/octet-stream',
        ...(etag?{ifMatch:etag,allowOverwrite:true}:{allowOverwrite:false})});
      return result;
    }catch(e){if(etag&&!(e instanceof BlobPreconditionFailedError))throw e}
  }
  throw Error('Concurrent edits');
}
function device(sub){
  if(typeof sub?.endpoint!=='string'||sub.endpoint.length>1800||!sub.keys)return;
  const {endpoint,keys:{p256dh,auth}}=sub;
  let url;
  try{url=new URL(endpoint)}catch{return}
  const hosts=['web.push.apple.com','fcm.googleapis.com','updates.push.services.mozilla.com','android.googleapis.com'];
  if(url.protocol!=='https:'||url.username||url.password||url.port||url.hash||url.href!==endpoint||
    !(hosts.includes(url.hostname)||/^[a-z0-9-]+\.notify\.windows\.com$/.test(url.hostname))||url.pathname.length<8)return;
  if(typeof p256dh!=='string'||typeof auth!=='string'||!/^B[A-Za-z0-9_-]{86}$/.test(p256dh)||!/^[A-Za-z0-9_-]{22}$/.test(auth))return;
  try{crypto.ECDH.convertKey(Buffer.from(p256dh,'base64url'),'prime256v1')}catch{return}
  const id=crypto.createHash('sha256').update(JSON.stringify([endpoint,p256dh,auth])).digest('hex');
  return {id,subscription:{endpoint,keys:{p256dh,auth}}};
}
async function deliver(sub,msg){
  const ttl=Math.min(300,Math.floor((msg.expires-Date.now())/1000));
  if(ttl<=0)return 'expired';
  const options={TTL:ttl,urgency:'high',timeout:8000,vapidDetails:{subject:site,
    publicKey:process.env.ALERTS_VAPID_PUBLIC,privateKey:process.env.ALERTS_VAPID_PRIVATE}};
  try{
    await require('web-push').sendNotification(sub,JSON.stringify(msg),options);
    return 'accepted';
  }catch(e){return [404,410].includes(e.statusCode)?'gone':'failed'}
}
module.exports={read,change,device,deliver,ready,site,pack,unpack};
