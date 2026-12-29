import {spawn} from "node:child_process"; import {mkdtempSync,readFileSync,writeFileSync} from "node:fs"; import assert from "node:assert/strict";
// Walks through the timeline, search and leaving (007) in a hidden Chrome, against pretend services. Needs "npm run build --prefix scripts/journeys" first.
import {mkdirSync} from "node:fs"; import {tmpdir} from "node:os"; import {resolve} from "node:path"; import {pathToFileURL} from "node:url";
const H=import.meta.dirname,ROOT=resolve(H,"../.."),OUT=ROOT+"/private/journeys";mkdirSync(OUT,{recursive:true});
const CHROME=process.env.CHROME??"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const WEB=3141,FAKE=54358,DEBUG=9376,B="http://localhost:"+WEB,F="http://localhost:"+FAKE;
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
 // A page that is just being replaced can lose the question, so it does not wait for ever.
 const js=async x=>{const r=await Promise.race([send("Runtime.evaluate",{expression:x,returnByValue:true,awaitPromise:true,userGesture:true}),wait(4000)]);return r?.result?.value};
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
 const fam="/f/"+f,line=fam+"/timeline",look=fam+"/search";
 const until=async(fn,ms=9000)=>{for(let t=0;t<ms;t+=200){if(await fn())return true;await wait(200)}return false};
 await sql(`update people set birth_year=1943 where id='${gran}'`);
 const audio=readFileSync(R+"radio.m4a");
 // A story that was ready before 007: parts [voice person, original, English], moments [title, when, part].
 const tell=async(title,parts,moments)=>{const [{id}]=await sql(`insert into stories(family_id,question_id,person_id,recorded_by,seconds,bytes,status,language,title,summary) select '${f}','salary','${gran}',id,15,1000,'ready','hi-IN','${title}','' from auth.users where email like 'ann%' returning id`);
  for(const [i,[who,own,en]] of parts.entries())await sql(`insert into segments values('${id}','${f}',${i},'${who===gran?0:1}',${who?`'${who}'`:"null"},${i*4},${i*4+3.5},'${own}','${en}')`);
  for(const [i,[t,w,n]] of moments.entries())await sql(`insert into events(story_id,family_id,n,title,date_text,place,segment) values('${id}','${f}',${i},'${t}','${w}','Lucknow',${n})`);
  await fetch(F+"/storage/v1/object/upload/sign/stories/"+f+"/"+id,{method:"PUT",headers:{"content-type":"audio/mp4"},body:audio});return id};
 // the empty timeline, before any story
 await a.go(line);await a.tap("nav a[href=\"/\"]");ok("home without signing out",await a.until("location.pathname==='/'")&&await a.has("Open your family"));await a.shot("m-home");await a.click("Open your family");ok("and back to the family",await a.until(`location.pathname==='${fam}'`));await b.go(fam);await wait(800);ok("home fits in a real family's menu",await b.js("(()=>{const r=document.querySelector('nav').getBoundingClientRect();return r.left>=0&&r.right<=innerWidth})()"));await b.shot("m-home-phone");await a.go(line);ok("empty timeline says what comes",await a.has("Moments appear here"));await a.shot("m-empty");
 const s1=await tell("Pehli tankhwah",[[gran,"पहली तनख़्वाह मिली।","My first salary came in 1971."],[gran,"आम चुराए।","I was ten when we stole mangoes with Kamla."],[bp,"वो दस का था।","He was ten then."]],[["First salary","1971",0],["Stole mangoes","at age ten",1],["Somebody was ten","when he was ten",2],["A quiet evening","one evening",1]]);
 const s2=await tell("Barsaat",[[gran,"शादी में बारिश।","It rained at the wedding in the seventies."]],[["The wet wedding","in the seventies",0]]);
 // Timeline
 await Promise.all([a.go(line),b.go(line)]);await a.has("First salary");
 const order=x=>x.js("[...document.querySelectorAll('main ol h2, main ol strong')].map(e=>e.innerText).join('|')");
 ok("A1 A2 years, decade, age, no date",(await order(a))==="About 1953|Stole mangoes|1970s|The wet wedding|1971|First salary|No date|Somebody was ten|A quiet evening",await order(a));ok("words as spoken stay",await a.has("in the seventies · Lucknow"));
 await a.shot("m-timeline");await b.shot("m-timeline-phone");
 await a.click("Stole mangoes");ok("A3 plays from its paragraph",await a.until("(()=>{const x=document.querySelector('audio');return x&&!x.paused&&x.currentTime>=4&&x.currentTime<9})()",9000),await a.js("(()=>{const x=document.querySelector('audio');return x&&[x.paused,x.currentTime,x.error?.message].join()})()"));
 // Correct moments
 const q=fam+"/q/salary",openEdit=async(x,t)=>{await x.go(q);await x.has(t);await x.js(`[...document.querySelectorAll('li')].find(l=>l.querySelector('h2')?.innerText===${JSON.stringify(t)}).querySelector('summary').click()`);await x.has("Moments")};
 await openEdit(b,"Pehli tankhwah");await b.js("document.querySelector('[name=what0]').scrollIntoView({block:'start'})");await b.shot("m-correct-phone");
 await b.type("year3","1980");await b.type("what0","First pay");await b.js("[...document.querySelectorAll('fieldset')].find(e=>e.innerText.includes('Moment 3')).querySelector('button').click()");await b.click("Add a moment");await b.type("what4","Left for Kanpur");await b.type("year4","1999");await b.click("Save");await b.until("!document.querySelector('[name=what0]')");
 await a.go(line);ok("A4 the other member sees corrections",(await order(a))==="About 1953|Stole mangoes|1970s|The wet wedding|1971|First pay|1980|A quiet evening|1999|Left for Kanpur",await order(a));
 await openEdit(b,"Pehli tankhwah");await b.type("year0","1650");await b.click("Save");ok("an impossible year is refused",await b.has("between 1800 and"));
 // Search: old stories are prepared by an open page
 ok("A7 stories from before are prepared",await until(async()=>(await sql("select bool_and(searchable) b from stories"))[0].b),JSON.stringify(await sql("select searchable,tries,claimed_at from stories")));
 const paid=async()=>(await calls())["v2/embeddings"];const p0=await paid();await a.go(line);await wait(2500);ok("A8 never prepared twice",await paid()===p0,p0+" "+await paid());
 const seek=async(x,t)=>{await x.go(look);await x.until("!!document.querySelector('#words')");await x.js("(()=>{const e=document.querySelector('#words');e.focus();e.select()})()");await x.send("Input.insertText",{text:t});await x.click("Search");await x.until("!!document.querySelector('[role=status] h2,[role=status] p[class*=error]')&&![...document.querySelectorAll('button')].some(e=>e.innerText==='Looking')",12000)};
 const got=x=>x.js("[...document.querySelectorAll('ol li')].map(e=>e.innerText.split('\\n').filter(Boolean)[1]).join('|')");
 await a.go(look);await a.has("Try one of these");await a.shot("m-search");
 await seek(a,"the job");ok("found by meaning",(await got(a))==="My first salary came in 1971.",await got(a));await a.shot("m-found");
 await a.click("Hear this part");ok("plays the part",await a.until("(()=>{const x=document.querySelector('audio');return x&&!x.paused&&x.currentTime<4})()",9000));await a.js("history.back()");ok("coming back keeps the search",await a.has("My first salary came"));
 await seek(b,"Kamla");ok("found by name",(await got(b)).includes("with Kamla"),await got(b));await b.shot("m-found-phone");
 await seek(b,"submarine");ok("nothing close says so",await b.has("Nothing close to")&&(await got(b))==="");await b.shot("m-nothing-phone");
 ok("search words are not saved or in the address",!(await b.js("location.href")).includes("submarine")&&!JSON.stringify(await sql("select * from searches")).includes("submarine"));
 await mode("embed500");await seek(a,"mangoes");ok("A9 exact words without Sarvam",await a.has("exact words only")&&(await got(a)).includes("stole mangoes"),await got(a));
 // corrected words, stopped and resumed
 await openEdit(b,"Barsaat");await b.type("en0","We danced at the harvest.");await b.click("Save");await wait(1500);ok("waits while Sarvam is away",(await sql(`select searchable from stories where id='${s2}'`))[0].searchable===false);
 await seek(a,"harvest");ok("still found by its words",(await got(a)).includes("harvest"));await mode("");await sql("update stories set claimed_at=null");await a.go(line);
 ok("A8 resumes",await until(async()=>(await sql(`select searchable from stories where id='${s2}'`))[0].searchable,12000));await seek(a,"wedding");ok("A7 old words are gone",!(await got(a)).includes("rained"),await got(a));
 // a new story is ready before it is searchable, and a deleted one is not found
 await sql(`delete from segments where story_id='${s2}'`);await seek(a,"harvest");ok("A7 deleted words are not found",(await got(a))==="");
 await sql(`insert into searches values((now() at time zone 'Asia/Kolkata')::date,'${f}',100) on conflict(day,family_id) do update set times=100`);await seek(a,"mangoes");ok("A9 daily limit",await a.has("searched 100 times today"));
 // Leaving
 const tree=fam+"/tree",manage=async x=>{await x.go(tree);await x.click("Manage family");await x.has("Who has joined")};
 await manage(b);ok("a later member cannot remove or delete",!(await b.js("document.body.innerText")).match(/Delete the family|\nRemove\n/));await b.js("document.querySelector('details[open]').scrollIntoView()");await b.shot("m-manage-phone");
 await sql(`insert into invites(token,family_id,created_by) select 'oldlink','${f}',id from auth.users where email like 'ann%'`);
 await b.click("Stop invite links");ok("links stop",await b.has("Every old link has stopped"));await b.go("/join/oldlink");ok("an old link has ended",await b.has("This invite has ended"));
 await manage(a);await a.js("document.querySelector('details[open]').scrollIntoView()");await a.shot("m-manage");
 globalThis.stay=true;await a.click("Remove");await wait(500);ok("asks before removing",a.dialogs.at(-1).includes("Remove Bhai")&&(await sql("select count(*)::int n from members"))[0].n===2);globalThis.stay=false;
 await a.click("Remove");ok("A10 removed",await until(async()=>(await sql("select count(*)::int n from members"))[0].n===1));for(const u of ["","/timeline","/search","/chat","/tree"]){await b.go(fam+u);ok("A10 closed to them: "+(u||"/"),!(await b.js("document.body.innerText")).includes("Testwala")&&await b.has("could not be found",3000)||!(await b.js("document.body.innerText")).match(/Testwala|First pay|Bhai/),(await b.js("document.body.innerText")).slice(0,80))}
 ok("their card stays",(await sql(`select count(*)::int n from people where id='${bp}'`))[0].n===1);await manage(a);ok("the last one cannot leave",await a.has("only one here"));
 // back again, then the first leaves and the role passes on
 await sql(`insert into members select '${f}',id,'${bp}' from auth.users where email like 'bob%'`);await manage(a);await a.click("Leave this family");ok("A11 leaves",await a.has("Name your family"),(await a.js("document.body.innerText")).slice(0,100));
 await manage(b);ok("A11 the role passes on",await b.has("Delete the family"));
 // Deleting, interrupted
 await sql(`insert into messages(family_id,id,person_id,text) values('${f}',gen_random_uuid(),'${bp}','hi')`);const files=async()=>(await sql("select count(*)::int n from storage.objects"))[0].n;const before=await files();
 await b.type("confirm","Wrong");ok("needs the right name",await b.js("[...document.querySelectorAll('button')].find(e=>e.innerText==='Delete everything').disabled"));await b.type("confirm","testwala");await b.js("[...document.querySelectorAll('h2')].find(e=>e.innerText==='Delete the family').scrollIntoView()");await b.shot("m-delete-phone");
 await mode("rm500");await b.click("Delete everything");ok("A12 stops when audio cannot go",await b.has("Not everything is deleted")&&await files()===before);await b.go(fam);ok("offers to finish",await b.has("Deleting stopped halfway"));await b.shot("m-unfinished-phone");
 await mode("");await b.click("Finish deleting");ok("A12 finished",await b.has("Name your family",12000));
 const left=(await Promise.all(["families","people","members","stories","segments","events","passages","messages","questions","invites","relationships","storage.objects"].map(async t=>[t,(await sql("select count(*)::int n from "+t))[0].n]))).filter(([,n])=>n);ok("A12 nothing is left",!left.length,JSON.stringify(left));
 // the sample
 await a.go("/f/saxena/timeline");ok("sample timeline",await a.has("Bought Dadi the green saree"));await a.shot("m-sample");await b.go("/f/saxena/timeline");await b.shot("m-sample-phone");await b.go("/f/saxena/search");await b.click("saree");ok("sample search",await b.has("Papa ·"));await b.go("/f/saxena");await wait(1500);ok("home fits in the menu",await b.js("(()=>{const r=document.querySelector('nav').getBoundingClientRect();return r.left>=0&&r.right<=innerWidth&&document.querySelector('nav a[href=\"/\"]').offsetWidth>=44})()"));ok("search button is on the screen",await b.js("document.querySelector('[aria-label=\"Search the stories\"]').getBoundingClientRect().right<=innerWidth"));await b.shot("m-line-phone");await a.go("/f/saxena");await wait(1500);await a.shot("m-line");await a.click("Timeline");ok("timeline from the line",await a.until("location.pathname.endsWith('/timeline')"));await a.click("List");ok("and back to the list",await a.until("!!document.querySelector('main ul img')"));
 await b.go("/f/saxena/record");await b.tap("nav a[href=\"/\"]");ok("home from the sample",await b.until("location.pathname==='/'"));
}catch(e){console.log("STOPPED",e.stack);fails++}finally{try{process.kill(-procs[1].pid)}catch{}procs[0].kill();procs[2].kill()}
console.log(fails?`${fails} problems`:"all good");process.exit(fails?1:0);
