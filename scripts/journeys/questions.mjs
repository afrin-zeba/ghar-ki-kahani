import {spawn} from "node:child_process"; import {mkdtempSync,writeFileSync} from "node:fs"; import assert from "node:assert/strict";
// Walks through the weekly question (005) in a hidden Chrome, against pretend services. Needs "npm run build --prefix scripts/journeys" first.
import {mkdirSync} from "node:fs"; import {tmpdir} from "node:os"; import {resolve} from "node:path"; import {pathToFileURL} from "node:url";
const H=import.meta.dirname,ROOT=resolve(H,"../.."),OUT=ROOT+"/private/journeys";mkdirSync(OUT,{recursive:true});
const CHROME=process.env.CHROME??"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const WEB=3121,FAKE=54378,DEBUG=9356,B="http://localhost:"+WEB,F="http://localhost:"+FAKE;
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
 const fam="/f/"+f,q=fam+"/q/";
 const line=async x=>{await x.go(fam+"?view=list");let got;for(let i=0;i<20&&!got?.length;i++){got=await x.js("[...document.querySelectorAll('main ul a[href]')].map(e=>e.getAttribute('href').split('/').pop()+'|'+e.querySelector('span').innerText)");if(!got?.length)await wait(200)}return got};
 // The family gets older by moving everything it has back in time.
 const later=async days=>{await sql(`update families set created_at=created_at-interval '${days} days'`);await sql(`update questions set asked_at=asked_at-interval '${days} days'`);await sql(`update stories set created_at=created_at-interval '${days} days'`)};
 const tell=(id,by=gran)=>sql(`insert into stories(family_id,question_id,person_id,seconds,bytes,status,title,language) values('${f}','${id}','${by}',20,1,'ready','About ${id}','hi-IN')`);
 const swap=async(x,t)=>{await x.go(fam+"/chat");await x.click("Change question");await x.has("Choose another question");await x.click(t)};
 const date=d=>new Date(Date.now()-d*864e5).toLocaleDateString("en-GB",{day:"numeric",month:"long",timeZone:"Asia/Kolkata"});
 const same=(n,got,want)=>ok(n,JSON.stringify(got)===JSON.stringify(want),JSON.stringify(got));
 // What is to come: locked, in time order, and only the pictures near the middle are fetched
 const caption=x=>x.js("document.querySelector('main ul li[data-on]').innerText.replace(/\\s*\\n\\s*/g,'|')"),shows=async(x,t)=>{for(let i=0;i<25;i++){if((await caption(x))?.startsWith(t))return true;await wait(200)}return false};
 await Promise.all([a.go(fam),b.go(fam)]);await wait(2500);ok("the line is full",(await a.js("document.querySelector('[aria-label=\"Next picture\"]').previousElementSibling.innerText")).endsWith("13"));ok("few pictures fetched",await a.js("performance.getEntriesByType('resource').filter(r=>r.name.includes('/prints/')).length")<=5,await a.js("performance.getEntriesByType('resource').filter(r=>r.name.includes('/prints/')).map(r=>r.name.split('/').pop()+' '+r.initiatorType).join()"));await a.shot("q-line");await b.shot("q-line-phone");
 await a.tap("[aria-label='Next picture']");ok("next week is one step right, locked",await shows(a,"Next week|Evenings Before Television|Locked"),await caption(a));await wait(900);await a.shot("q-locked");await a.tap("[aria-label='Next picture']");ok("then coming soon",await shows(a,"Coming soon|The Day You Met|Locked"),await caption(a));
 for(const type of ["mousePressed","mouseReleased"])await a.send("Input.dispatchMouseEvent",{type,x:640,y:350,button:"left",clickCount:1});await wait(1500);ok("a locked one does not open",await a.js("location.pathname")===fam);
 await a.go(fam+"?view=list");ok("the list shows them last, and locked",await a.js("(()=>{const l=[...document.querySelectorAll('main ul li')];return l.length===13&&!l[0].dataset.locked&&l.slice(1).every(e=>e.dataset.locked&&!e.querySelector('a').href)})()"));await a.shot("q-list");await b.go(fam);await wait(1200);await b.tap("[aria-label='Next picture']");await wait(1500);await b.shot("q-locked-phone");
 // A1, A2
 same("starts with the first question",await line(a),["salary|This week"]);
 await later(6);same("still there on day seven",await line(a),["salary|This week"]);
 await later(1);await Promise.all([a.go(fam),b.go(fam)]);
 const want=["radio|This week","salary|"+date(7)];same("next week, one person",await line(a),want);await b.go(fam);await wait(1200);await b.tap("[aria-label='Previous picture']");ok("last week is one step left, and unlocked",await shows(b,date(7)+"|The First Salary|No stories yet"),await caption(b));same("and the other",await line(b),want);ok("one question added",(await sql("select * from questions")).length===2);
 // A3
 await later(21);same("three weeks away brings one",await line(b),["wedding|This week","radio|"+date(21),"salary|"+date(28)]);
 // A4 swap an unanswered one, seen by the other without a reload
 await b.go(fam+"/tree");await swap(a,"School Days");ok("swap shows",await a.has("Which school day or teacher"));await a.shot("q-chat");
 await b.tap("nav a[href$='/chat']");ok("the other sees it by moving around",await b.until("document.querySelector('section h2')?.innerText==='School Days'"),await b.js("document.querySelector('section h2')?.innerText"));await b.shot("q-chat-phone");
 same("swapped one left the line",(await line(b)).slice(0,2),["school|This week","radio|"+date(21)]);
 await b.go(fam+"/chat");await b.click("Change question");await b.has("Choose another question");ok("and is offered again",await b.has("The Day You Met"));ok("asked ones are not offered",!(await b.js("document.querySelector('dialog').innerText")).includes("The First Salary"));await wait(500);await b.shot("q-pick-phone");
 // a swap that cannot be saved
 await b.send("Network.enable");await b.send("Network.emulateNetworkConditions",{offline:true,latency:0,downloadThroughput:0,uploadThroughput:0});await b.click("The Taste of Home");ok("failure said",await b.has("No connection"));ok("failure can be seen",await b.js("document.querySelector('header [role=alert]')?.getBoundingClientRect().height>10"));ok("question stays",await b.js("document.querySelector('section h2').innerText==='School Days'"));await b.shot("q-swap-failed-phone");await b.send("Network.emulateNetworkConditions",{offline:false,latency:0,downloadThroughput:-1,uploadThroughput:-1});
 // an answered one keeps its place
 await tell("school");await swap(a,"The Taste of Home");ok("second swap",await a.has("straight back to childhood"));same("answered one stays",(await line(a)).slice(0,2),["food|This week","school|Earlier this week"]);await a.go(q+"school");ok("with its story",await a.has("About school"));
 // keyboard only
 await a.go(fam+"/chat");await a.js("[...document.querySelectorAll('button')].find(e=>e.innerText==='Change question').focus()");const key=async(k,c)=>{for(const type of ["keyDown","keyUp"])await a.send("Input.dispatchKeyEvent",{type,key:k,code:k,windowsVirtualKeyCode:c,...(type==="keyDown"&&k==="Enter"&&{text:"\r"})})};
 await key("Enter",13);await a.has("Choose another question");await key("Tab",9);await key("Tab",9);const chosen=await a.js("document.activeElement.querySelector('b')?.innerText ?? document.activeElement.innerText");await key("Enter",13);ok("swap by keyboard",await a.until(`document.querySelector('section h2').innerText===${JSON.stringify(chosen)}`),chosen);ok("keyboard stays on the button",await a.js("document.activeElement.innerText==='Change question'"));
 // A5 swapped while recording
 await b.go(fam+"/record?who="+gran);const asked=await b.js("document.querySelector('h1').innerText");await b.js("document.querySelector('fieldset input[type=checkbox]').click()");await b.tap("[aria-label='Start recording']");await wait(800);
 await swap(a,"Games We Played");await a.has("What games did you play");await wait(800);await b.tap("[aria-label='Stop recording']");await b.has("Listen back");await b.click("Add to the family");ok("saved",await b.has("We are writing it down"));
 const told=(await sql("select question_id from stories order by created_at")).at(-1).question_id;ok("title did not change",await b.js("document.querySelector('h1').innerText")===asked);await b.go(q+told);ok("answers the question it began with",await b.has(asked)&&told!=="games",told+" "+asked);
 // an old link, and answering a question nobody was asked
 await b.go(q+"hard");ok("unasked question opens",await b.has("Not asked yet"));await b.click("Add your answer");ok("records that one",await b.until("document.querySelector('h1')?.innerText==='How You Got Through It'"));await b.click("Record");await wait(500);
 // A10 stories from before 005
 await sql("delete from questions");await sql("delete from stories");await tell("salary");await tell("home");await later(9);
 same("old stories keep their place",await line(a),["salary|This week","home|"+date(9)]);await a.go(q+"salary");ok("salary story there",await a.has("About salary"));
 // A6
 await sql("delete from questions");await sql("delete from stories");for(let i=0;i<13;i++){await later(7);await line(a)}
 const thirteen=(await sql("select question_id from questions order by week")).map(r=>r.question_id);ok("13 different",new Set(thirteen).size===13,thirteen+"");for(const id of thirteen)if(id!=="mango"&&id!=="lesson")await tell(id);
 await later(7);let l=await line(a);ok("an unanswered one comes round",l[0]==="mango|This week"&&l.length===13,l+"");await a.shot("q-line");await b.go(fam);await b.click("List");await wait(500);await b.shot("q-list-phone");await tell("mango");await tell("lesson");
 await later(7);l=await line(a);ok("all answered, starts again",l[0]==="salary|This week"&&l.length===13,l+"");await a.go(fam+"/chat");await a.click("Change question");ok("swap still offers",await a.js("document.querySelectorAll('dialog li').length")===12);
 // A7
 await a.go(q+"salary");ok("Hindi in Roman letters, English under",await a.has("Apni pehli kamai")&&await a.has("Tell us about your first salary"));await a.shot("q-question");await b.go(q+"salary");await b.shot("q-question-phone");await b.go(fam+"/record?q=salary");await b.shot("q-record-phone");
 await sql("update families set language='English'");await a.go(q+"salary");ok("English once",await a.js("document.body.innerText.split('Tell us about your first salary').length===2&&!document.body.innerText.includes('Apni pehli')"));
 const {words}=await import(ROOT+"/lib/question-words.ts");ok("10 languages translated",Object.keys(words).length===10,Object.keys(words)+"");
 for(const [language,set] of Object.entries(words)){await sql(`update families set language='${language}'`);await b.go(q+"salary");ok(language+" with English under",await b.has(set.salary)&&await b.has("Tell us about your first salary"));if(language==="Tamil"||language==="Urdu"){await b.shot("q-"+language+"-phone");await a.go(fam+"/chat");await a.shot("q-"+language)}}
 // 012: a change shows before it is saved
 await sql("update families set language='Hindi'");await a.go(fam+"/chat");await wait(1200);await fetch(F+"/slow?ms=200");
 const change=()=>a.js(`(async()=>{const h=()=>document.querySelector('section h2').innerText,was=h(),b=document.querySelector('dialog li button'),to=b.querySelector('b').innerText,t=performance.now();b.click();let first,seen=[];while(performance.now()-t<3000){await new Promise(r=>requestAnimationFrame(r));const n=h();if(n===to)first??=Math.round(performance.now()-t);if(seen.at(-1)!==n)seen.push(n)}return {first,seen,was,to,error:document.querySelector('header [role=alert]')?.innerText}})()`);
 const good=await change();ok(`012 A6 shown in ${good.first} ms, and it stays`,good.first<=100&&good.seen.at(-1)===good.to&&good.seen.length<=2,JSON.stringify(good));await a.click("Record");ok("012 A7 the recorder has it",await a.until(`document.querySelector('h1')?.innerText===${JSON.stringify(good.to)}`,9000));await a.click("Chat");await a.has("Change question",9000);await wait(1500);
 await sql("alter function swap_question(uuid,text) rename to gone");const bad=await change();await sql("alter function gone(uuid,text) rename to swap_question");ok("012 A6 the old one returns when saving fails",bad.seen.at(-1)===bad.was&&bad.seen.includes(bad.to)&&!!bad.error,JSON.stringify(bad));await fetch(F+"/slow?ms=0");
}catch(e){console.log("STOPPED",e.stack);fails++}finally{try{process.kill(-procs[1].pid)}catch{}procs[0].kill();procs[2].kill()}
console.log(fails?`${fails} problems`:"all good");process.exit(fails?1:0);
