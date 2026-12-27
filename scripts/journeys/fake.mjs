import http from "node:http"; import {createHmac,randomUUID} from "node:crypto"; import {open} from "./db.mjs";
const db=await open();
const users={},sent={},refresh={}; const b=o=>Buffer.from(typeof o==="string"?o:JSON.stringify(o)).toString("base64url");
const sign=(u,ttl=3600)=>{const h=b({alg:"HS256",typ:"JWT"})+"."+b({sub:u.id,email:u.email,role:"authenticated",aud:"authenticated",exp:Math.floor(Date.now()/1000)+ttl});return h+"."+createHmac("sha256","k").update(h).digest("base64url")};
const read=t=>{if(!t||t.split(".").length!==3)return null;const [h,p,s]=t.split(".");if(createHmac("sha256","k").update(h+"."+p).digest("base64url")!==s)return null;const c=JSON.parse(Buffer.from(p,"base64url"));return c.exp>Date.now()/1000?c:null};
const session=u=>{const r=randomUUID();refresh[r]={id:u.id,email:u.email};return{access_token:sign(u,globalThis.ttl??3600),token_type:"bearer",expires_in:globalThis.ttl??3600,expires_at:Math.floor(Date.now()/1000)+(globalThis.ttl??3600),refresh_token:r,user:{id:u.id,email:u.email,aud:"authenticated",app_metadata:{},user_metadata:{},created_at:new Date().toISOString()}}};
let queue=Promise.resolve();
http.createServer(async(q,r)=>{const url=new URL(q.url,"http://x");const bits=[];for await(const c of q)bits.push(c);const raw=Buffer.concat(bits);const cors={"access-control-allow-origin":"*","access-control-allow-headers":"*","access-control-allow-methods":"*"};if(q.method==="OPTIONS"){r.writeHead(200,cors);return r.end()}let j={};if((q.headers["content-type"]??"").includes("json")&&raw.length)j=JSON.parse(raw);const out=(s,o)=>{r.writeHead(s,{"content-type":"application/json"});r.end(o===undefined?"":JSON.stringify(o))};
 const claims=read((q.headers.authorization??"").slice(7));const p=url.pathname;
 if(p==="/ttl"){globalThis.ttl=+url.searchParams.get("s");return out(200,{})} if(p==="/unwait"){for(const k in sent)sent[k]=0;return out(200,{})} if(p==="/expire"){await db.exec("update invites set expires_at=now()-interval '1 day'");return out(200,{})}
 if(p==="/auth/v1/otp"){if(Date.now()-(sent[j.email]??0)<60000)return out(429,{code:429,error_code:"over_email_send_rate_limit",msg:"wait"});sent[j.email]=Date.now();return out(200,{})}
 if(p==="/auth/v1/verify"){if(j.token!=="12345678")return out(403,{code:403,error_code:"otp_expired",msg:"Token has expired or is invalid"});let u=users[j.email];if(!u){u=users[j.email]={id:randomUUID(),email:j.email};await db.query("insert into auth.users values ($1,$2)",[u.id,u.email])}return out(200,session(u))}
 if(p==="/auth/v1/user")return claims?out(200,{id:claims.sub,email:claims.email,aud:"authenticated"}):out(403,{error_code:"bad_jwt",msg:"bad"});
 if(p==="/auth/v1/token"){console.log("refresh");const k=refresh[j.refresh_token];if(k&&!k.next){k.next={at:Date.now(),s:session(k)}}const u=k&&Date.now()-k.next.at<10000?k:null;return u?out(200,u.next.s):out(400,{error_code:"refresh_token_not_found",msg:"x"})}
 if(p==="/auth/v1/logout")return out(204);
 if(p==="/sql"){const x=await db.query(raw.toString());return out(200,x.rows)}
 if(p==="/mode"){globalThis.mode=url.searchParams.get("m");return out(200,{})} if(p==="/calls")return out(200,globalThis.calls??={});
 const as=fn=>(queue=queue.then(()=>db.transaction(async t=>{await t.query("select set_config('request.jwt.claims',$1,true)",[JSON.stringify(claims??{role:"anon"})]);await t.exec(`set local role ${claims?"authenticated":"anon"}`);return fn(t)})).then(v=>({v}),e=>({e})));
 const files=globalThis.files??={};
 if(p.startsWith("/storage/v1/object/")){const rest=p.slice(19);
  const bucket=/(^|\/)notes(\/|$)/.test(rest)?"notes":"stories";if(rest.startsWith("upload/sign/")){const n=rest.slice(13+bucket.length);
   if(q.method==="POST"){const x=await as(async t=>{await t.query("savepoint a");await t.query("insert into storage.objects(bucket_id,name) values($2,$1)",[n,bucket]);await t.query("rollback to a")});return x.e?out(400,{statusCode:"403",message:x.e.message}):out(200,{url:`/object/upload/sign/${bucket}/${n}?token=t`})}
   if(globalThis.mode==="upload500"){r.writeHead(500,cors);return r.end("{}")}
   if(files[n]){r.writeHead(400,cors);return r.end('{"statusCode":"409","error":"Duplicate"}')}
   files[n]={raw,type:q.headers["content-type"]};await db.query("insert into storage.objects(bucket_id,name,metadata) values($3,$1,$2)",[n,JSON.stringify({size:raw.length}),bucket]);r.writeHead(200,cors);return r.end('{"Key":"x"}')}
  if(rest==="sign/"+bucket&&j.paths){const x=await as(async t=>(await t.query("select name from storage.objects")).rows.map(o=>o.name));return out(200,j.paths.map(n=>x.v?.includes(n)?{path:n,signedURL:`/object/sign/${bucket}/${n}?token=t`,error:null}:{path:n,signedURL:null,error:"no"}))}
  if(q.method==="DELETE"){const x=await as(async t=>(await t.query("delete from storage.objects where name=any($1) returning name",[j.prefixes])).rows);if(x.e)return out(400,{message:x.e.message});for(const o of x.v)delete files[o.name];return out(200,x.v)}
  const n=rest.replace(/^(sign\/|authenticated\/)?(stories|notes)\//,"");if(!rest.startsWith("sign/")){const x=await as(async t=>(await t.query("select 1 from storage.objects where name=$1",[n])).rows.length);if(!x.v)return out(400,{message:"not found"})}
  const f=files[n];if(!f)return out(400,{message:"not found"});const m=/bytes=(\d+)-(\d*)/.exec(q.headers.range??"");if(m){const a=+m[1],b=m[2]?+m[2]:f.raw.length-1;r.writeHead(206,{...cors,"content-type":f.type,"content-range":`bytes ${a}-${b}/${f.raw.length}`,"accept-ranges":"bytes","content-length":b-a+1});return r.end(f.raw.subarray(a,b+1))}r.writeHead(200,{...cors,"content-type":f.type,"content-length":f.raw.length,"accept-ranges":"bytes"});return r.end(f.raw)}
 if(p.startsWith("/sarvam/")){const c=globalThis.calls??={};const k=p.slice(8).replace(/job-\d+/,"ID");c[k]=(c[k]??0)+1;const m=globalThis.mode;
  if(k==="speech-to-text/job/v1"){globalThis.job=(globalThis.job??0)+1;return out(200,{job_id:"job-"+globalThis.job})}
  if(k.endsWith("upload-files"))return out(200,{upload_urls:{[j.files[0]]:{file_url:"http://localhost:"+(process.env.FAKE??54399)+"/sarvam/put"}}});
  if(k==="put"){r.writeHead(201);return r.end()} const st=globalThis.started??={};const id=p.match(/job-\d+/)?.[0];
  if(k.endsWith("/start")){st[id]=Date.now();return out(200,{})}
  if(k.endsWith("/status")){if(m==="stt500")return out(500,{});if(!st[id])return out(200,{job_state:"Accepted"});if(Date.now()-st[id]<1500)return out(200,{job_state:"Running"});if(m==="sttbad")return out(200,{job_state:"Failed",job_details:[{state:"Failed",error_message:"bad file"}]});return out(200,{job_state:"Completed",job_details:[{state:"Success",outputs:[{file_name:"0.json"}]}]})}
  if(k.endsWith("download-files"))return out(200,{download_urls:{"0.json":{file_url:"http://localhost:"+(process.env.FAKE??54399)+"/sarvam/text"}}});
  if(k==="text"){if(m==="silent")return out(200,{language_code:"hi-IN",words:[],diarized_transcript:{entries:[]}});const n=m==="long"?100:3;return out(200,{language_code:"ta-IN",diarized_transcript:{entries:[...Array(n)].map((_,i)=>({speaker_id:i===1?"1":"0",start_time_seconds:i*4,end_time_seconds:i*4+3.5,transcript:`Vakyam ${i} idhu oru periya kathai, romba naal munnadi nadandhadhu, ellarum sirichom.`.repeat(m==="long"?3:1)}))}})}
  if(k==="v2/chat/completions"){if(m==="slow")await new Promise(d=>setTimeout(d,1500));if(m==="llm500")return out(500,{});const u=j.messages[1].content;const sys=j.messages[0].content;let o;if(sys.startsWith("Translate")){const inp=JSON.parse(u.slice(u.indexOf("{")));o=Object.fromEntries(Object.entries(inp).map(([a,t],i)=>[a,("This is "+t.match(/Vakyam \d+/)[0].replace("Vakyam","sentence")+" of a long story that happened ages ago, and everybody laughed. ").repeat(t.length>150?3:1).trim()]))}else o={title:"A long laugh",summary:"Everyone laughed long ago.",events:[{title:"The laugh",dateText:"ages ago",place:"",paragraph:0},{title:"Made up",dateText:"",place:"",paragraph:999}]};return out(200,{choices:[{message:{content:JSON.stringify(o)}}]})}
  return out(404,{})}
 if(p.startsWith("/rest/v1/")){queue=queue.then(async()=>{try{const res=await db.transaction(async t=>{await t.query("select set_config('request.jwt.claims',$1,true)",[JSON.stringify(claims??{role:"anon"})]);await t.exec(`set local role ${claims?"authenticated":"anon"}`);
   const name=p.slice(9);const v=[];
   if(name.startsWith("rpc/")){const a=Object.keys(j);const x=await t.query(`select public.${name.slice(4)}(${a.map((k,i)=>`${k} => $${i+1}`).join()}) as v`,a.map(k=>typeof j[k]==="object"?JSON.stringify(j[k]):j[k]));return x.rows[0].v===""?null:x.rows[0].v}
   const w=[...url.searchParams].map(([k,x])=>[k,/^(eq|lt|gte)\.(.*)$/.exec(x)]).filter(([,m])=>m).map(([k,m])=>{v.push(m[2]);return `${k}${{eq:"=",lt:"<",gte:">="}[m[1]]}$${v.length}`}).join(" and ");const sel=url.searchParams.get("select")??"*";const o=url.searchParams.get("order"),lim=url.searchParams.get("limit"),off=url.searchParams.get("offset");
   if(q.method==="GET")return(await t.query(`select ${sel} from ${name} where ${w}${o?` order by ${o.replace("."," ")}`:""}${lim?` limit ${+lim}`:""}${off?` offset ${+off}`:""}`,v)).rows;
   if(q.method==="PATCH"){const set=Object.keys(j).map(k=>{v.push(j[k]);return `${k}=$${v.length}`}).join();return(await t.query(`update ${name} set ${set} where ${w} returning ${sel}`,v)).rows}
   if(q.method==="DELETE"){await t.query(`delete from ${name} where ${w}`,v);return}});
  if((q.headers.accept??"").includes("pgrst.object")){return res.length?out(200,res[0]):out(406,{code:"PGRST116",message:"0 rows",details:"The result contains 0 rows"})}
  out(res===undefined?204:200,res)}catch(e){out(400,{code:e.code,message:e.message})}});return}
 out(404,{})}).listen(+(process.env.FAKE??54399),()=>console.log("fake ready"));
