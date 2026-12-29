import {spawn} from "node:child_process"; import {mkdtempSync,writeFileSync} from "node:fs"; import assert from "node:assert/strict";
// Walks through recording to story (004) in a hidden Chrome, against pretend services. Needs "npm run build --prefix scripts/journeys" first.
// "node stories.mjs 1" and "node stories.mjs 2" are halves that can run at the same time. Without a number, both run in turn.
import {mkdirSync} from "node:fs"; import {tmpdir} from "node:os"; import {resolve} from "node:path"; import {pathToFileURL} from "node:url";
const H=import.meta.dirname,ROOT=resolve(H,"../.."),OUT=ROOT+"/private/journeys";mkdirSync(OUT,{recursive:true});
const CHROME=process.env.CHROME??"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const PART=+process.argv[2]||0,N=PART===2?10:0,WEB=3101+N,FAKE=54398-N,DEBUG=9336+N,B="http://localhost:"+WEB,F="http://localhost:"+FAKE;
const procs=[spawn("node",[H+"/fake.mjs"],{stdio:"inherit",env:{...process.env,FAKE:String(FAKE)}}),spawn("npx",["next","start","-p",String(WEB)],{cwd:ROOT,env:{...process.env,FAKE:String(FAKE),SUPABASE_URL:F,SUPABASE_PUBLISHABLE_KEY:"sb_publishable_test",SARVAM_API_KEY:"test",NODE_OPTIONS:"--import="+pathToFileURL(H+"/sarvam-hook.mjs")},stdio:["ignore","ignore","inherit"],detached:true}),
spawn(CHROME,["--headless=new","--disable-backgrounding-occluded-windows","--disable-renderer-backgrounding","--hide-scrollbars","--remote-debugging-port="+DEBUG,"--user-data-dir="+mkdtempSync(tmpdir()+"/chrome-"),"--use-angle=metal","--use-fake-device-for-media-stream","--use-fake-ui-for-media-stream","--autoplay-policy=no-user-gesture-required","about:blank"],{stdio:"ignore"})];
const wait=ms=>new Promise(d=>setTimeout(d,ms));let fails=0;const ok=(n,c,x="")=>{console.log(c?"ok  ":"FAIL",n,c?"":x);if(!c)fails++};
async function up(u){for(let i=0;i<60;i++){try{await fetch(u);return}catch{await wait(250)}}throw Error("not up "+u)}
async function person(w,h){const v=await(await fetch("http://127.0.0.1:"+DEBUG+"/json/version")).json();const ws=new WebSocket(v.webSocketDebuggerUrl);await new Promise(d=>ws.onopen=d);let id=0;const p={};let sid;const dialogs=[];
 ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id)p[m.id](m.result??m);if(m.method==="Page.javascriptDialogOpening"){dialogs.push(m.params.message);send("Page.handleJavaScriptDialog",{accept:!globalThis.stay})}};
 const send=(method,params={})=>new Promise(d=>{p[++id]=d;ws.send(JSON.stringify({id,method,params,...(sid&&{sessionId:sid})}))});
 const {browserContextId}=await send("Target.createBrowserContext");const {targetId}=await send("Target.createTarget",{url:"about:blank",browserContextId});sid=(await send("Target.attachToTarget",{targetId,flatten:true})).sessionId;await send("Page.enable");
 await send("Browser.grantPermissions",{browserContextId,permissions:["clipboardReadWrite","clipboardSanitizedWrite","audioCapture"]});
 await send("Emulation.setDeviceMetricsOverride",{width:w,height:h,deviceScaleFactor:1,mobile:false});
 const js=async x=>{const r=await send("Runtime.evaluate",{expression:x,returnByValue:true,awaitPromise:true,userGesture:true});return r.result?.value};
 const until=async(x,ms=7000)=>{for(let t=0;t<ms;t+=100){if(await js(x).catch(()=>0))return true;await wait(100)}return false};
 const has=(t,ms)=>until(`document.body?.innerText.toLowerCase().includes(${JSON.stringify(t.toLowerCase())})`,ms);
 const click=async t=>{const f=`[...document.querySelectorAll('button,a,summary,label')].filter(e=>e.offsetParent&&!e.disabled).find(e=>e.innerText.trim().startsWith(${JSON.stringify(t)}))`;if(!await until(`!!${f}`,4000)){ok("find "+t,false,await js("document.body.innerText.slice(0,300)"));return}await wait(120);const b=await js(`(()=>{const e=${f};e.scrollIntoView({block:'center'});const b=e.getBoundingClientRect();return [b.x+b.width/2,b.y+b.height/2]})()`);for(const type of ["mousePressed","mouseReleased"])await send("Input.dispatchMouseEvent",{type,x:b[0],y:b[1],button:"left",clickCount:1})};
 const type=async(n,t)=>{await until(`!!document.querySelector('[name=${n}],[type=${n}]')`);await js(`(()=>{const e=document.querySelector('[name=${n}],[type=${n}]');e.focus();e.select()})()`);await send("Input.insertText",{text:t})};
 const pick=(i,t)=>js(`(()=>{const e=document.querySelectorAll('select')[${i}];const o=[...e.options].find(o=>o.text.startsWith(${JSON.stringify(t)}));Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,'value').set.call(e,o.value);e.dispatchEvent(new Event('change',{bubbles:true}))})()`);
 const go=async u=>{await send("Page.navigate",{url:u.startsWith("http")?u:B+u});await wait(900)};
 const shot=async n=>{ok(n+" fits",await js("document.documentElement.scrollWidth<=innerWidth"),await js("document.documentElement.scrollWidth+'>'+innerWidth"));const r=await send("Page.captureScreenshot",{format:"jpeg",quality:70});writeFileSync(`${OUT}/${n}.jpg`,Buffer.from(r.data,"base64"))};
 const tap=async s=>{if(!await until(`!!document.querySelector(${JSON.stringify(s)})`,5000)){ok("find "+s,false);return}await js(`document.querySelector(${JSON.stringify(s)}).click()`)};
 const file=async(path)=>{const {root}=await send("DOM.getDocument");const {nodeId}=await send("DOM.querySelector",{nodeId:root.nodeId,selector:"input[type=file]"});await send("DOM.setFileInputFiles",{nodeId,files:[path]})};
 return{tap,file,send,js,until,has,click,type,pick,go,shot,dialogs}}

const sql=async q=>(await fetch(F+"/sql",{method:"POST",body:q})).json(),mode=m=>fetch(F+"/mode?m="+m),calls=async()=>(await fetch(F+"/calls")).json();
const R=ROOT+"/public/sample/";
try{
 await Promise.all([up(F),up(B),up("http://127.0.0.1:"+DEBUG+"/json/version")]);
 if((await(await fetch(B+"/start")).text()).includes("Sign-in is resting"))throw Error("Built without Supabase settings. Run: npm run build --prefix scripts/journeys");
 const a=await person(1280,800),b=await person(375,760);
 const signIn=async(x,mail)=>{await x.go("/start");await x.type("email",mail);await x.click("Send code");await x.has("Check your email");await x.type("code","12345678");await x.click("Continue");await x.has("Name your family")};
 await Promise.all([signIn(a,"ann@test.invalid"),signIn(b,"bob@test.invalid")]);
 await a.type("family","Testwala");await a.type("me","Ann");await a.click("Create family");await a.has("Step 3 of 4");
 const [{id:f}]=await sql("select id from families");const [{id:gran}]=await sql(`insert into people(family_id,name,family_name) values('${f}','Kamla','Dadi') returning id`);
 const [{id:bp}]=await sql(`insert into people(family_id,name,family_name) values('${f}','Bob','Bhai') returning id`);await sql(`insert into members select '${f}',id,'${bp}' from auth.users where email like 'bob%'`);
 const fam="/f/"+f,q=fam+"/q/salary";const rows=()=>sql("select id,status,tries,job_id,seconds,silent from stories order by created_at");
 const last=async()=>(await rows()).at(-1);const until=async(fn,ms=15000)=>{for(let t=0;t<ms;t+=250){if(await fn())return true;await wait(250)}return false};
 const pick=async(x)=>{await x.go(fam+"/record?who="+gran);await x.has("Who is speaking");await x.js("document.querySelector('fieldset input[type=checkbox]').click()")};
 const addFile=async(x,n="radio.m4a")=>{await pick(x);await wait(150);await x.file(R+n);await x.has("Listen back");await x.click("Add to the family")};
 if(PART!==2){
 // A1 record
 await pick(b);await b.shot("s-record-phone");await b.tap("[aria-label='Start recording']");await wait(2600);await b.tap("[aria-label='Stop recording']");ok("listen back",await b.has("Listen back"));
 globalThis.stay=true;await b.js("document.querySelector('nav a, a[href$=tree]').click()");await wait(200);ok("leaving warns",b.dialogs.some(d=>d.includes("will be lost"))&&(await b.js("location.pathname")).endsWith("/record"),b.dialogs+(await b.js("location.pathname")));globalThis.stay=false;
 await b.click("Add to the family");ok("saved",await b.has("We are writing it down"));await b.shot("s-saved-phone");await b.click("See the story");ok("becomes a story",await b.has("A long laugh",15000));await b.shot("s-story-phone");
 let c=await calls();ok("one job",c["speech-to-text/job/v1/ID/start"]===1,JSON.stringify(c));ok("made-up event dropped",(await sql("select * from events")).length===1);
 ok("keeps 3 parts",(await sql("select * from segments")).length===3);ok("recorded length",(await last()).seconds>=11,JSON.stringify(await last()));
 // A7 correct + voices
 await a.go(q);await a.has("A long laugh");await a.click("Correct");await a.has("Whose story is it");await wait(300);await a.shot("s-correct");
 ok("only recorder or teller deletes",await a.has("Only the person who recorded"));
 await a.type("title","The great laugh");await a.type("en0","We laughed, all of us.");await a.js(`(()=>{const e=document.querySelector('[name=voice1]');e.value='${bp}'})()`);await a.click("Save");ok("correction saved",await a.has("The great laugh"));
 await b.go(q);ok("other member sees it",await b.has("The great laugh"));await b.click("Correct");await b.has("Whose story");await wait(200);await b.shot("s-correct-phone");
 const [st]=await rows();const seg=await sql("select n,person_id,text_en from segments order by n");ok("voice named, others kept",seg[1].person_id===bp&&seg[0].person_id===gran&&seg[0].text_en.startsWith("We laughed"),JSON.stringify(seg));
 // play and read
 await a.go(q+"?play="+st.id);ok("voices shown",await a.has("Bhai:"));await a.click("Put the record on");ok("plays",await a.until("(()=>{const x=document.querySelector('audio');return x&&!x.paused&&!x.muted&&x.currentTime>0.1})()",9000),await a.js("(()=>{const x=document.querySelector('audio');return JSON.stringify([x.src,x.error?.message,x.readyState,x.paused,x.muted,x.currentTime,x.duration,x.ended])})()"));await a.shot("s-play");
 await a.go(q+"?read="+st.id);await wait(2500);await a.shot("s-read");
 const page=x=>x.js("document.querySelector('dialog [aria-live]').innerText"),touch=async(x,l,t)=>{for(const type of ["mousePressed","mouseReleased"])await x.send("Input.dispatchMouseEvent",{type,x:l,y:t,button:"left",clickCount:1});await wait(1500)};
 for(const [x,l,r,y,steps] of [[a,430,850,330,["Page 1 ","Page 3 ","Page 1 ","Cover","Page 1 "]],[b,80,300,330,["Page 1 ","Page 2 ","Page 1 ","Cover","Page 1 "]]]){await x.go("/f/saxena/q/salary");await x.has("Papa");await x.shot(x===a?"s-new":"s-new-phone");await x.js("document.querySelector('a[href*=\"read=\"]').click()");await wait(3200);const seen=[await page(x)];for(const at of [r,l,l,l]){await touch(x,at,y);seen.push(await page(x))}ok("tapping a side turns the page",steps.every((s,i)=>seen[i].startsWith(s)),seen.join())}
 ok("person page has it",(await a.go(fam+"/person/"+gran),await a.has("The great laugh")));
 // person with a story cannot be removed
 await a.click("Edit");await a.click("Remove");ok("teller cannot be removed",await a.has("They have a story here"));
 // A8 delete
 const link=await a.js("fetch(location.href).then(r=>r.text()).then(t=>t.match(/http[^\"\\\\]*object\\/sign[^\"\\\\]*/)?.[0])");
 ok("link works before",link&&(await fetch(link)).ok,link);await b.go(q);await b.click("Correct");await b.click("Delete this story");ok("deleted",await b.until("!document.body.innerText.includes('The great laugh')"));await wait(300);
 ok("nothing left",(await rows()).length===0&&!(await sql("select * from segments")).length&&!(await sql("select * from events")).length&&!(await sql("select * from storage.objects")).length);ok("old link dead",!(await fetch(link)).ok);ok("minutes not given back",(await sql("select seconds from usage"))[0].seconds>0);
 // A4 upload trouble
 await mode("upload500");await addFile(a);ok("upload failure said",await a.has("It is still here"));ok("save offered",await a.has("Save to this device"));await a.shot("s-failed-upload");
 await a.send("Network.enable");await a.send("Network.emulateNetworkConditions",{offline:true,latency:0,downloadThroughput:0,uploadThroughput:0});await a.click("Try again");await wait(500);ok("offline said",await a.has("It is still here"));
 await a.send("Network.emulateNetworkConditions",{offline:false,latency:0,downloadThroughput:-1,uploadThroughput:-1});await mode("");await a.click("Try again");ok("second try saved",await a.has("We are writing it down"));ok("finished on its own page",await until(async()=>(await last()).status==="ready"));
 // A5 three failures, then retry with the same job
 const hurry=()=>sql("update stories set claimed_at=now()-interval '2 minutes' where claimed_at is not null returning 1");
 await mode("stt500");await addFile(a);await a.has("We are writing it down");const h=setInterval(hurry,700);ok("fails after three",await until(async()=>(await last()).status==="failed",30000),JSON.stringify(await last()));clearInterval(h);
 await a.go(q);ok("failure said",await a.has("could not be written down"));ok("failed audio plays",await a.js("!!document.querySelector('li audio')?.src"));await a.shot("s-failed");
 const before=(await calls())["speech-to-text/job/v1/ID/start"];await mode("");await a.click("Try again");ok("retry finishes",await until(async()=>(await last()).status==="ready",20000),JSON.stringify(await last()));ok("no second job",(await calls())["speech-to-text/job/v1/ID/start"]===before);
 // hopeless file and silence
 await mode("sttbad");await addFile(a);ok("bad file fails at once",await until(async()=>(await last()).status==="failed"));await mode("silent");await addFile(a);ok("silence",await until(async()=>(await last()).silent));await a.go(q);ok("silence said",await a.has("No words could be heard"));
 }
 if(PART!==1){
 await mode("");await addFile(a);await until(async()=>(await last())?.status==="ready");
 // A3 two phones at once
 const told=()=>until(async()=>(await sql("select count(*)::int n from chapters where not done"))[0].n===0,20000);await told();await mode("slow");const c0=await calls(),labelled=c=>c["v2/chat/completions"]-(c.retell??0);const had=(await rows()).length;await b.go(q);await addFile(a);ok("slow finishes",await until(async()=>(await rows()).length>had&&(await last()).status==="ready",30000)); ok("and is told as a story",await told());const c1=await calls();ok("each step once",labelled(c1)-labelled(c0)===2&&c1["speech-to-text/job/v1"]-c0["speech-to-text/job/v1"]===1,JSON.stringify([c0,c1]));
 // A2 stopped at each step
 await mode("");await a.go("/");await b.go("/");const s=(await last()).id;
 for(const [n,x] of [["uploaded","update stories set status='uploaded',job_id=null"],["no job yet","update stories set status='transcribing',job_id=null,tries=1"],["job never started","update stories set status='transcribing',job_id='job-99',tries=1"],["half translated","T"],["not labelled","L"]]){
  if(x==="T"){await sql(`update segments set text_en=null where story_id='${s}' and n>0`)}else if(x!=="L")await sql(`delete from segments where story_id='${s}'`);
  await sql(`delete from events where story_id='${s}'`);await sql(`${x.length<3?"update stories set status='translating',tries=1":x},claimed_at=now()-interval '61 seconds' where id='${s}'`);
  await b.go(q);ok("resumes: "+n,await until(async()=>(await last()).status==="ready",20000)&&(await sql(`select n from segments where story_id='${s}'`)).length===3&&(await sql(`select n from events where story_id='${s}'`)).length===1,JSON.stringify(await last()));await b.go("/")}
 await sql(`update stories set status='uploading' where id='${s}'`);await sql(`delete from segments where story_id='${s}'`);await b.go(q);ok("resumes: upload never reported",await until(async()=>(await last()).status==="ready",20000));
 // a refresh behind an open record
 await mode("slow");await a.go("/");await b.go("/");await sql(`update stories set status='uploaded',job_id=null,claimed_at=null where id='${s}'`);await sql(`delete from segments where story_id='${s}'`);const other=(await sql(`select id from stories where status='ready' and seconds>15 limit 1`))[0].id;await a.go(q+"?play="+other+"&auto=1");await a.until("[...document.querySelectorAll('audio')].at(-1)?.currentTime>0.3",9000);await a.js("window.kept=[...document.querySelectorAll('audio')].at(-1);window.restarts=0;kept.addEventListener('seeked',()=>restarts++);kept.addEventListener('pause',()=>restarts++)");ok("other story finishes behind it",await until(async()=>(await rows()).find(r=>r.id===s).status==="ready",15000));await wait(800);ok("record kept playing",await a.js("kept.isConnected&&!kept.paused&&restarts===0"),await a.js("JSON.stringify([kept.isConnected,kept.paused,restarts,kept.currentTime])"));await mode("");
 // A6 limits
 await sql("update usage set seconds=1795");await addFile(a);ok("over limit kept",await until(async()=>(await last()).status==="uploaded"));await wait(1500);await a.go(q);ok("tomorrow said",await a.has("written down tomorrow"));await a.shot("s-waiting");
 await sql("delete from usage");await sql("update stories set waits_on=waits_on-1");await a.go(q);ok("next day written",await until(async()=>(await last()).status==="ready",20000));
 await sql("insert into families(id,name,language) values('00000000-0000-0000-0000-000000000001','Others','Hindi')");await sql("insert into usage select day,'00000000-0000-0000-0000-000000000001',5395 from usage");await addFile(a);await wait(2500);ok("app limit holds",(await last()).status==="uploaded");await sql("delete from usage");await sql("update stories set waits_on=null");
 // long story
 await mode("long");await addFile(b);await b.go(q);ok("long story finishes",await until(async()=>(await rows()).every(r=>["ready","failed","uploading"].includes(r.status)),40000),JSON.stringify(await rows()));const long=(await sql("select story_id from segments group by 1 having count(*)=100"))[0]?.story_id;ok("100 parts",!!long);
 await b.go(q+"?read="+long);await wait(2500);for(let i=0;i<5;i++){await b.tap("[aria-label='Next page']");await wait(500)}await wait(800);await b.shot("s-long-phone");await a.go(q+"?read="+long);await wait(2500);for(let i=0;i<4;i++){await a.tap("[aria-label='Next page']");await wait(500)}await wait(900);await a.shot("s-long");
 await a.go(q);await a.has("A long laugh");await a.shot("s-list");await a.go(fam);await a.shot("s-line");
 // 20 a day
 await sql(`insert into stories(family_id,question_id,person_id,seconds,bytes) select '${f}','salary','${gran}',1,1 from generate_series(1,20)`);await addFile(a);ok("20 a day",await a.has("the most for one day"));
 }
}catch(e){console.log("STOPPED",e.stack);fails++}finally{try{process.kill(-procs[1].pid)}catch{}procs[0].kill();procs[2].kill()}
console.log(fails?`${fails} problems`:"all good");process.exit(fails?1:0);
