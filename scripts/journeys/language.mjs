import {spawn} from "node:child_process"; import {mkdtempSync,readFileSync,writeFileSync} from "node:fs"; import assert from "node:assert/strict";
// Two people in one family, each with their own question language (009), in a hidden Chrome, against pretend services. Needs "npm run build --prefix scripts/journeys" first.
import {mkdirSync} from "node:fs"; import {tmpdir} from "node:os"; import {resolve} from "node:path"; import {pathToFileURL} from "node:url";
const H=import.meta.dirname,ROOT=resolve(H,"../.."),OUT=ROOT+"/private/journeys";mkdirSync(OUT,{recursive:true});
const CHROME=process.env.CHROME??"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const WEB=3143,FAKE=54360,DEBUG=9378,B="http://localhost:"+WEB,F="http://localhost:"+FAKE;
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
 const pdf=async n=>{const r=await send("Page.printToPDF",{preferCSSPageSize:true,printBackground:false,paperWidth:8.27,paperHeight:11.69});const d=Buffer.from(r.data,"base64");writeFileSync(`${OUT}/${n}.pdf`,d);return (d.toString("latin1").match(/\/Type\s*\/Page\b/g)??[]).length};
 return{pdf,tap,file,send,js,until,has,click,type,pick,go,shot,dialogs}}



const sql=async q=>(await fetch(F+"/sql",{method:"POST",body:q})).json();
const {words}=await import(ROOT+"/lib/question-words.ts"),{questions}=await import(ROOT+"/lib/questions.ts");
const hindi=id=>questions.find(q=>q.id===id).text,english=id=>questions.find(q=>q.id===id).textEn;
try{
 await Promise.all([up(F),up(B),up("http://127.0.0.1:"+DEBUG+"/json/version")]);
 if((await(await fetch(B+"/start")).text()).includes("Sign-in is resting"))throw Error("Built without Supabase settings. Run: npm run build --prefix scripts/journeys");
 const a=await person(1280,800),b=await person(375,760),c=await person(1280,800);
 const signIn=async(x,mail)=>{await x.type("email",mail);await x.click("Send code");await x.has("Check your email");await x.type("code","12345678");await x.click("Continue")};
 await a.go("/start");await signIn(a,"ann@test.invalid");await a.has("Name your family");await a.type("family","Testwala");await a.type("me","Ann");await a.click("Create family");await a.has("Step 3 of 4");
 const [{id:f}]=await sql("select id from families");for(const n of ["Bob","Cat"])await sql(`insert into people(family_id,name,family_name) values('${f}','${n}','${n}')`);
 await sql(`insert into invites(token,family_id,created_by) select 'link','${f}',id from auth.users`);const lang=async n=>(await sql(`select m.language l from members m join people p on p.id=m.person_id where p.name='${n}'`))[0]?.l;
 // Joining
 await b.go("/join/link");await signIn(b,"bob@test.invalid");await b.has("Which one are you?");ok("starts on the family's language",await b.js("document.querySelector('select').value")==="Hindi");await b.click("Bob");await b.pick(0,"Tamil");await b.js("document.querySelector('select').scrollIntoView({block:'center'})");await b.shot("l-join-phone");await b.click("Ask to join as Bob");await b.has("Waiting for a yes");const yes=async()=>{await a.go(`/f/${f}/tree`);await a.click("Approve");await a.until("!document.body.innerText.includes('wants to join')")};await yes();await b.click("Check again");ok("joined",await b.until(`location.pathname.startsWith('/f/')`));ok("A3 saved while joining",await lang("Bob")==="Tamil",String(await lang("Bob")));
 // Someone who joined without a choice of their own
 await c.go("/join/link");await signIn(c,"cat@test.invalid");await c.has("Which one are you?");await c.shot("l-join");await c.click("Cat");await c.click("Ask to join as Cat");await c.has("Waiting for a yes");await yes();await c.click("Check again");await c.until("location.pathname.startsWith('/f/')");await sql("update members set language=null where person_id=(select id from people where name='Cat')");
 // The same question, each in their own language
 const id=async()=>(await sql("select question_id q from questions where current order by week desc limit 1"))[0].q;
 const each=async(when)=>{const q=await id();for(const [n,u] of [["question","/q/"+q],["recorder","/record"],["chat","/chat"]]){const size=(width,height)=>b.send("Emulation.setDeviceMetricsOverride",{width,height,deviceScaleFactor:1,mobile:false});/* a phone shows only the title in the chat */if(n==="chat")await size(1280,800);await Promise.all([a,b,c].map(x=>x.go("/f/"+f+u)));ok(`${when} ${n}: Tamil for Bob`,await b.has(words.Tamil[q])&&!(await b.js("document.body.innerText")).includes(hindi(q)));ok(`${when} ${n}: Hindi for Ann`,await a.has(hindi(q))&&!(await a.js("document.body.innerText")).includes(words.Tamil[q]));ok(`${when} ${n}: family's for Cat, who never chose`,await c.has(hindi(q)));ok(`${when} ${n}: English underneath`,await b.has(english(q)));await size(375,760)}};
 await each("A1 A2");
 await a.click("Change");await wait(300);const old=await id();if(!await a.js("!!document.querySelector('ul button b, li button b')"))ok("list of questions opens",false);await a.js("document.querySelector('li button b').closest('button').click()");for(let i=0;i<40&&await id()===old;i++)await wait(200);ok("swapped",await id()!==old);await each("A4 after a swap");
 // Another phone
 const d=await person(375,760);await d.go("/start");await d.js("1");await fetch(F+"/unwait");await signIn(d,"bob@test.invalid");await d.until("location.pathname.startsWith('/f/')");await d.go(`/f/${f}/record`);ok("A3 the same on another phone",await d.has(words.Tamil[await id()]));
 // Changing it later
 const manage=async x=>{await x.go(`/f/${f}/tree`);await x.click("Manage family");await x.has("Your weekly question")};
 await manage(b);ok("shows the choice",await b.js("document.querySelector('select').value")==="Tamil");await b.js("document.querySelector('details[open]').scrollIntoView()");await b.shot("l-manage-phone");await b.pick(0,"Urdu");await b.click("Save");ok("says saved",await b.has("Saved."));ok("A3 changed",await lang("Bob")==="Urdu"&&await lang("Ann")===null);ok("still shows it",await b.js("document.querySelector('select').value")==="Urdu");await manage(a);await a.js("document.querySelector('details[open]').scrollIntoView()");await a.shot("l-manage");
 // The recording page's own picker
 const q=await id();await b.go(`/f/${f}/record`);ok("starts on their own",await b.has(words.Urdu[q])&&await b.js("document.querySelector('select').value")==="Urdu");ok("Urdu runs right to left",await b.js("getComputedStyle(document.querySelector('header p[lang=ur]')).direction==='rtl'"));
 await b.click("Bob");await b.js("document.querySelector('input[type=checkbox]').click()");await b.pick(0,"Tamil");ok("A6 Tamil at once, English underneath",await b.has(words.Tamil[q])&&await b.has(english(q)));ok("A6 what was chosen stays",await b.js("document.querySelector('input[type=radio]:checked')&&document.querySelector('input[type=checkbox]').checked"));await b.js("scrollTo(0,0)");await b.shot("l-record-phone");
 await b.file(ROOT+"/public/sample/radio.m4a");ok("a recording",await b.has("Listen back"));await b.pick(0,"Bengali");ok("A6 the recording stays",await b.has(words.Bengali[q])&&await b.has("Listen back")&&!!(await b.js("document.querySelector('audio').src")));globalThis.stay=false;
 ok("A6 their own language is unchanged",await lang("Bob")==="Urdu");await a.go(`/f/${f}/record`);await a.shot("l-record");await a.pick(0,"English");ok("English shows once",(await a.js("document.querySelector('header').innerText")).split(english(q)).length===2);
 ok("A7 reached by keyboard",await a.js("(()=>{const s=document.querySelector('select');s.focus();return document.activeElement===s&&s.labels.length===1})()"));
 await c.go("/f/saxena/record");await c.pick(0,"Tamil");ok("works in the sample family",await c.until("!!document.querySelector('header p[lang=ta]')"));
}catch(e){console.log("STOPPED",e.stack);fails++}finally{try{process.kill(-procs[1].pid)}catch{}procs[0].kill();procs[2].kill()}
console.log(fails?`${fails} problems`:"all good");process.exit(fails?1:0);
