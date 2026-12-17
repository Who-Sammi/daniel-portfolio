// Secure upload handler; Cloudflare bindings required. This is a draft,
// not a deployed or live-tested endpoint.
const TOTAL=10*1024*1024, MAX_BODY=TOTAL+128*1024;
const SERVICES=new Set(["Portrait retouching","People or object removal","People addition","Restoration or colorization","Wedding, family or memorial","Product or creative editing","Background replacement","Color correction or enhancement","Other"]);
const MIME=new Map([["image/jpeg","jpg"],["image/png","png"],["image/webp","webp"]]);
const origins=env=>new Set(String(env.ALLOWED_ORIGINS||"").split(",").map(s=>s.trim()).filter(Boolean));
function cors(origin){return {"Access-Control-Allow-Origin":origin,"Access-Control-Allow-Methods":"POST, OPTIONS","Access-Control-Allow-Headers":"Content-Type","Access-Control-Max-Age":"600","Vary":"Origin"}}
function response(status,data,origin=""){return new Response(JSON.stringify(data),{status,headers:{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store","X-Content-Type-Options":"nosniff",...(origin?cors(origin):{})}})}
class Invalid extends Error{constructor(message,status=400){super(message);this.status=status}}
async function readBody(request){
 const length=request.headers.get("Content-Length");
 if(length&&(!/^\d+$/.test(length)||Number(length)>MAX_BODY))throw new Invalid("Upload exceeds the 10 MB limit.",413);
 if(!request.body)throw new Invalid("Missing request body.");
 const reader=request.body.getReader(),chunks=[];let total=0;
 try{
  while(true){const {done,value}=await reader.read();if(done)break;total+=value.byteLength;if(total>MAX_BODY){await reader.cancel();throw new Invalid("Upload exceeds the 10 MB limit.",413)}chunks.push(value)}
 }finally{reader.releaseLock()}
 return new Blob(chunks);
}
function field(form,name,limit){const value=form.get(name);if(typeof value!=="string"||!value.trim()||value.length>limit||form.getAll(name).length!==1)throw new Invalid("Invalid or missing "+name+".");return value.trim()}
function isFile(x){return x!==null&&typeof x!=="string"&&typeof x.arrayBuffer==="function"&&typeof x.size==="number"}
async function checkFile(file){
 if(!isFile(file)||!MIME.has(file.type)||file.size<12||file.size>TOTAL)throw new Invalid("Only JPG, PNG and WebP images are accepted.");
 const b=new Uint8Array(await file.slice(0,12).arrayBuffer());
 const jpg=b[0]===255&&b[1]===216&&b[2]===255;
 const png=[137,80,78,71,13,10,26,10].every((x,i)=>b[i]===x);
 const webp=[82,73,70,70].every((x,i)=>b[i]===x)&&[87,69,66,80].every((x,i)=>b[i+8]===x);
 if(!(file.type==="image/jpeg"&&jpg||file.type==="image/png"&&png||file.type==="image/webp"&&webp))throw new Invalid("An uploaded file does not match its declared image type.");
}
function safeName(name){return String(name).replace(/[\u0000-\u001f\u007f\\/]/g,"_").replace(/[^\p{L}\p{N} ._-]/gu,"_").slice(0,150)||"photo";}
async function verify(token,origin,env,request,verifyFetch){
 const data=new URLSearchParams({secret:env.TURNSTILE_SECRET,response:token});
 const ip=request.headers.get("CF-Connecting-IP");if(ip)data.set("remoteip",ip);
 let check;
 try{const resp=await verifyFetch("https://challenges.cloudflare.com/turnstile/v0/siteverify",{method:"POST",body:data});if(!resp.ok)throw Error("Verification unavailable");check=await resp.json()}
 catch{throw new Invalid("Security verification is temporarily unavailable. Please try again.",503)}
 if(!check.success||check.hostname!==new URL(origin).hostname||check.action!=="photo_edit_request")throw new Invalid("Security verification failed. Please verify again.",403);
}
export function createHandler(verifyFetch=fetch){
 return async function handle(request,env){
  const origin=request.headers.get("Origin")||"";
  if(!origins(env).has(origin))return response(403,{ok:false,error:"Origin not permitted."});
  const path=new URL(request.url).pathname;
  if(path!=="/request")return response(404,{ok:false,error:"Not found."},origin);
  if(request.method==="OPTIONS")return new Response(null,{status:204,headers:cors(origin)});
  if(request.method!=="POST")return response(405,{ok:false,error:"Method not allowed."},origin);
  if(!env.UPLOADS||!env.TURNSTILE_SECRET||!env.EMAIL||!env.NOTIFY_TO||!env.NOTIFY_FROM)return response(503,{ok:false,error:"Request service is not configured."},origin);
  let id="",stored=[];
  try{
   const contentType=request.headers.get("Content-Type")||"";
   if(!/^multipart\/form-data;\s*boundary=/i.test(contentType))throw new Invalid("Invalid request format.",415);
   const body=await readBody(request);
   let form;try{form=await new Response(body,{headers:{"Content-Type":contentType}}).formData()}catch{throw new Invalid("Invalid multipart request.")}
   const name=field(form,"name",100),email=field(form,"email",254),service=field(form,"service",100),description=field(form,"description",3000);
   if(!/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(email))throw new Invalid("Enter a valid email address.");
   if(!SERVICES.has(service)||form.get("consent")!=="yes")throw new Invalid("Choose a service and confirm consent.");
   const initial=form.getAll("photos"),references=form.getAll("references").filter(v=>!(isFile(v)&&v.size===0&&v.name===""));
   const all=[...initial,...references];
   if(!initial.length||all.length>5||all.some(v=>!isFile(v))||all.reduce((sum,v)=>sum+v.size,0)>TOTAL)throw new Invalid("Provide 1–5 images, with a total size up to 10 MB.");
   for(const file of all)await checkFile(file);
   const token=field(form,"cf-turnstile-response",2048);
   await verify(token,origin,env,request,verifyFetch);
   id=crypto.randomUUID();
   const prefix="requests/"+id+"/",assets=[];
   for(let i=0;i<all.length;i++){
    const file=all[i],role=i<initial.length?"original":"reference";
    const key=prefix+role+"-"+(i+1)+"."+MIME.get(file.type);
    await env.UPLOADS.put(key,file.stream(),{httpMetadata:{contentType:file.type,contentDisposition:"attachment",cacheControl:"private, no-store"}});
    stored.push(key);assets.push({key,filename:safeName(file.name),role,bytes:file.size,type:file.type});
   }
   const metadata={id,createdAt:new Date().toISOString(),name,email,service,description,consent:true,assets};
   const record=prefix+"request.json";
   await env.UPLOADS.put(record,JSON.stringify(metadata),{httpMetadata:{contentType:"application/json",cacheControl:"private, no-store"}});
   stored.push(record);
   try{
    await env.EMAIL.send({from:env.NOTIFY_FROM,to:env.NOTIFY_TO,subject:"Photo Edit Request — "+id,text:"New request saved in the private R2 requests bucket.\nReference: "+id+"\nService: "+service+"\nOpen the request.json record to review details and files."});
   }catch{
    try{await env.UPLOADS.put(prefix+"notification-failed.txt","Check this request manually in R2.",{httpMetadata:{contentType:"text/plain",cacheControl:"private, no-store"}})}catch{}
   }
   return response(201,{ok:true,id},origin);
  }catch(error){
   if(stored.length){try{await env.UPLOADS.delete(stored)}catch{}}
   if(error instanceof Invalid)return response(error.status,{ok:false,error:error.message},origin);
   return response(500,{ok:false,error:"We could not securely save the request. Please try again."},origin);
  }
 };
}
export default {fetch:createHandler()};
