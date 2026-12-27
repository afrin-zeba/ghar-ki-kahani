import {spawn} from "node:child_process"; import {mkdtempSync,writeFileSync} from "node:fs"; import assert from "node:assert/strict";
// Walks through the family chat (006) in a hidden Chrome, against pretend services. Needs "npm run build --prefix scripts/journeys" first.
import {mkdirSync} from "node:fs"; import {tmpdir} from "node:os"; import {resolve} from "node:path"; import {pathToFileURL} from "node:url";
const H=import.meta.dirname,ROOT=resolve(H,"../.."),OUT=ROOT+"/private/journeys";mkdirSync(OUT,{recursive:true});
const CHROME=process.env.CHROME??"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const WEB=3131,FAKE=54368,DEBUG=9366,B="http://localhost:"+WEB,F="http://localhost:"+FAKE;
const procs=[spawn("node",[H+"/fake.mjs"],{stdio:"inherit",env:{...process.env,FAKE:String(FAKE)}}),spawn("npx",["next","start","-p",String(WEB)],{cwd:ROOT,env:{...process.env,FAKE:String(FAKE),SUPABASE_URL:F,SUPABASE_PUBLISHABLE_KEY:"sb_publishable_test",SARVAM_API_KEY:"test",NODE_OPTIONS:"--import="+pathToFileURL(H+"/sarvam-hook.mjs")},stdio:["ignore","ignore","inherit"],detached:true}),
spawn(CHROME,["--headless=new","--hide-scrollbars","--remote-debugging-port="+DEBUG,"--user-data-dir="+mkdtempSync(tmpdir()+"/chrome-"),"--use-angle=metal","--use-fake-device-for-media-stream","--use-fake-ui-for-media-stream","--autoplay-policy=no-user-gesture-required","about:blank"],{stdio:"ignore"})];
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
 const fam="/f/"+f,chat=fam+"/chat";await sql(`delete from people where id='${gran}'`);
 const say=async(x,t)=>{await x.type("text",t);await x.click("Send")};const count=async w=>(await sql(`select count(*)::int n from messages where ${w}`))[0].n;
 const said=x=>x.js("[...document.querySelectorAll('ol p')].map(e=>e.innerText)"),gone=(x,t,ms)=>x.until(`!document.querySelector('ol').innerText.includes(${JSON.stringify(t)})`,ms);
 const offline=(x,on)=>x.send("Network.emulateNetworkConditions",{offline:on,latency:0,downloadThroughput:on?0:-1,uploadThroughput:on?0:-1});await a.send("Network.enable");await b.send("Network.enable");
 const note=async x=>{await x.tap("[aria-label='Record a voice note']");await x.has("of 2:00");await wait(1600);await x.click("Stop");await x.until("!!document.querySelector('[role=group] audio')")};
 await b.send("Emulation.setTimezoneOverride",{timezoneId:"America/New_York"});await a.send("Emulation.setTimezoneOverride",{timezoneId:"Asia/Kolkata"});
 await a.go("/start?f="+f+"&step=invite");ok("invite says chat can be read",await a.has("can read the whole chat"));
 await Promise.all([a.go(chat),b.go(chat)]);ok("starts empty",await a.has("It is quiet in here"));
 // A1
 await say(a,"Khaana kha liya?");ok("shows at once",await a.has("Khaana kha liya?",1500));ok("other sees it by itself",await b.has("Khaana kha liya?",10000));ok("said to screen readers",await b.js("document.querySelector('[role=status]').innerText")==="Ann: Khaana kha liya?");
 await say(b,"<b>Haan</b> ji");ok("plain text only",await a.has("<b>Haan</b> ji",10000)&&!(await a.js("!!document.querySelector('ol b')")));await a.go(chat);ok("still there after reopening",(await a.has("Khaana kha liya?"))&&!(await a.has("Sending",200)));await a.shot("c-chat");await b.shot("c-chat-phone");
 // A2
 await b.tap("[aria-label='Record a voice note']");ok("records",await b.has("of 2:00"));ok("Stop has the keyboard",await b.js("document.activeElement.innerText")==="Stop");await b.shot("c-recording-phone");await wait(1500);await b.click("Stop");ok("listen back",await b.until("!!document.querySelector('[role=group] audio')"));await wait(200);await b.shot("c-listen-phone");
 await b.click("Discard");ok("thrown away",await b.until("!document.querySelector('[role=group]')")&&await count("bytes is not null")===0);await wait(100);ok("back on the microphone",await b.js("document.activeElement.ariaLabel")==="Record a voice note");
 await b.type("text","half a thought");await note(b);ok("typed words wait",await b.js("document.querySelector('[name=text]').value")==="half a thought");await b.click("Send");ok("note sent",await b.until("!!document.querySelector('ol audio')&&!document.querySelector('ol').innerText.includes('Sending')",9000),(await said(b))+"");
 ok("other gets it",await a.until("!!document.querySelector('ol audio')",10000));await a.tap("[aria-label='Play voice note from Bhai']");ok("other hears it",await a.until("(()=>{const x=document.querySelector('ol audio');return x.currentTime>0.1&&!x.error})()"),await a.js("document.querySelector('ol audio').error?.message"));await a.shot("c-note");await b.type("text","");
 // a refresh does not restart what is playing
 await a.js("(()=>{const x=document.querySelector('ol audio');x.loop=true;window.kept=x;window.starts=0;x.addEventListener('loadstart',()=>starts++);x.play()})()");await say(b,"While you listen");await a.has("While you listen",10000);await wait(300);ok("keeps playing",await a.js("kept.isConnected&&!kept.paused&&starts===0"));await a.js("kept.pause()");
 // A3
 await offline(b,true);await say(b,"From the train");ok("not sent",await b.has("Not sent"));ok("words kept",(await b.has("From the train")));await note(b);await b.click("Send");ok("note not sent either",await b.until("document.querySelector('ol').innerText.split('Not sent').length===3"));await b.shot("c-not-sent-phone");
 await offline(b,false);await b.click("Try again");await b.until("document.querySelector('ol').innerText.split('Not sent').length===2");await b.click("Try again");ok("both go",await b.until("!/Not sent|Sending/.test(document.querySelector('ol').innerText)",9000),(await said(b))+"");ok("once each",await count("text='From the train'")===1&&await count("bytes is not null")===2);
 await mode("upload500");await note(b);await b.click("Send");ok("upload failure said",await b.has("Not sent"));ok("others see nothing yet",await count("not arrived")===1&&await a.js("document.querySelectorAll('ol audio').length")<=2);await mode("");await b.click("Try again");ok("note goes the second time",await b.until("!/Not sent|Sending/.test(document.querySelector('ol').innerText)",9000)&&await count("arrived and bytes is not null")===3);
 // A5
 const story=(await sql(`insert into stories(family_id,question_id,person_id,seconds,bytes,status,title,language) values('${f}','salary','${bp}',20,1,'ready','The brown saree','hi-IN') returning id`))[0].id;ok("story appears",await a.has("The brown saree",10000));await a.shot("c-story");
 await sql(`update stories set title='The red saree' where id='${story}'`);ok("corrected title",await a.has("The red saree",10000));await a.js("window.scrollTo(0,document.body.scrollHeight)");await sql(`delete from stories where id='${story}'`);ok("deleted story leaves",await gone(a,"The red saree",10000));
 // A6
 await a.click("Change question");await a.click("School Days");ok("you changed it",await a.has("You changed this week’s question to “School Days”"));ok("other sees who",await b.has("Ann changed this week’s question to “School Days”",10000));
 // A7
 ok("only own can be deleted",await a.js("[...document.querySelectorAll('ol li:not([data-mine]) button')].every(e=>e.innerText!=='Delete')&&document.querySelectorAll('ol li[data-mine] button').length>0"));await a.click("Delete");ok("asked first",a.dialogs.some(d=>d.includes("for everyone")));ok("gone here",await gone(a,"Khaana kha liya?"));ok("gone there",await gone(b,"Khaana kha liya?",10000));
 const link=await b.js("fetch(location.href).then(r=>r.text()).then(t=>t.match(/http[^\"\\\\]*object\\/sign\\/notes[^\"\\\\]*/)?.[0])");ok("audio opens before",link&&(await fetch(link)).ok,link);const id=link.match(/([^/]+)\?/)[1];await b.js(`(()=>{const l=[...document.querySelectorAll('[aria-label="Delete voice note"]')];l[0].click()})()`);ok("note deleted",await b.until("document.querySelectorAll('ol audio').length===2")&&await count(`id='${id}'`)===0);ok("old link dead",!(await fetch(link)).ok);
 // A8, A9
 await sql("delete from messages where bytes is null");const base=(await sql("select count(*)::int n from messages"))[0].n;
 await sql(`insert into messages(family_id,id,person_id,text,at) select '${f}',gen_random_uuid(),case when i%3=0 then '${bp}'::uuid else (select person_id from members where person_id<>'${bp}') end,'line '||i,now()-interval '30 days'+i*interval '20 minutes' from generate_series(1,250) i`);
 await a.go(chat);const lines=x=>x.js("[...document.querySelectorAll('ol p')].map(e=>e.innerText).filter(t=>/^line \\d+$/.test(t)).map(t=>+t.slice(5))");let l=await lines(a);ok("newest 100",l.length===100-base&&l.at(-1)===250,l.length+" "+l.at(-1));ok("opens at the end",await a.js("innerHeight+scrollY>=document.documentElement.scrollHeight-80"));
 const top=x=>x.js("(()=>{const e=[...document.querySelectorAll('ol li')].find(e=>e.getBoundingClientRect().bottom>200);return [e.innerText,Math.round(e.getBoundingClientRect().top)]})()");
 await a.js("window.scrollTo(0,900)");await wait(300);const was=await top(a);await say(b,"Are you there");await wait(6500);const now=await top(a);ok("reader not moved by a new message",(await a.has("Are you there"))&&was[0]===now[0]&&Math.abs(was[1]-now[1])<3,JSON.stringify([was,now]));
 await a.js("window.scrollTo(0,0)");await wait(300);const w2=await top(a);await a.click("Show earlier");await a.until("document.querySelectorAll('ol li').length>150");await wait(300);const n2=await top(a);ok("earlier ones open above",w2[0].split("\n").at(-1)===n2[0].split("\n").at(-1),JSON.stringify([w2,n2]));
 await a.js("window.scrollTo(0,0)");await wait(200);await a.click("Show earlier");ok("oldest reached",await a.until("document.querySelector('ol').innerText.includes('line 1\\n')"));l=await lines(a);ok("none missing or repeated",l.length===250&&l.every((n,i)=>n===i+1),l.length+"");ok("nothing earlier to offer",!(await a.js("[...document.querySelectorAll('a')].some(e=>e.innerText==='Show earlier')")));await a.shot("c-long");
 // A12
 await sql("delete from messages");await sql(`insert into messages(family_id,id,person_id,text,at) values('${f}',gen_random_uuid(),'${bp}','Time test','2026-03-05T20:00:00Z')`);await a.go(chat);await b.go(chat);const time=x=>x.js("document.querySelector('ol time').innerText");const [ta,tb]=[await time(a),await time(b)];ok("India and New York",/^6 Mar.* 0?1:30$/.test(ta)&&/^5 Mar.* 15:00$/.test(tb),ta+" / "+tb);
 // A10
 const fill=(n,extra)=>sql(`insert into messages(family_id,id,person_id,${extra?"bytes,seconds":"text"}) select '${f}',gen_random_uuid(),'${bp}',${extra??"'x'"} from generate_series(1,${n})`);
 await fill(50,"9,5");await a.go(chat);await note(a);await a.click("Send");ok("50 notes a day",await a.has("50 voice notes today"));ok("note kept",await a.js("document.querySelectorAll('ol li:last-child audio').length===1"));await a.shot("c-limit");
 await sql("delete from messages");await fill(6,"3145728,5");await a.go(chat);await note(a);await a.click("Send");ok("goes while there is room",await a.until("!!document.querySelector('ol li[data-mine] audio')&&!/Not sent|Sending/.test(document.querySelector('ol').innerText)",9000));await fill(1,"1572864,5");await a.go(chat);ok("full is said",await a.has("space for voice notes is full"));ok("no microphone then",!(await a.js("!!document.querySelector('[aria-label=\"Record a voice note\"]')")));await say(a,"Words still work");ok("words still work",await a.until("document.querySelector('ol').innerText.includes('Words still work')&&!document.querySelector('ol').innerText.includes('Sending')"));
 await sql("delete from messages");await fill(500);await a.go(chat);await say(a,"One too many");ok("500 a day",await a.has("500 messages today"));ok("words kept",await a.has("One too many"));
 // hidden page asks nothing
 await a.js("window.asked=0;const f0=fetch;window.fetch=(...x)=>{if(String(x[0]).endsWith('/news'))asked++;return f0(...x)};Object.defineProperty(document,'hidden',{configurable:true,get:()=>window.away});window.away=true");await wait(5600);const quiet=await a.js("asked");await a.js("window.away=false;document.dispatchEvent(new Event('visibilitychange'))");await wait(300);ok("quiet while hidden, asks on return",quiet===0&&await a.js("asked")===1,quiet+" "+await a.js("asked"));
 // the 2-minute limit, with the page's clock moved on, and the microphone let go
 await b.go(chat);await b.js("(()=>{const g=navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);navigator.mediaDevices.getUserMedia=async c=>window.mic=await g(c)})()");await b.tap("[aria-label='Record a voice note']");await b.has("of 2:00");await b.js("(()=>{const p=performance.now.bind(performance);performance.now=()=>p()+119000})()");ok("stops by itself at 2 minutes",await b.until("!!document.querySelector('[role=group] audio')",4000));ok("microphone let go",await b.js("mic.getTracks().every(t=>t.readyState==='ended')"));await b.click("Discard");
 // blocked microphone, and the sample
 await b.go(chat);await b.js("navigator.mediaDevices.getUserMedia=async()=>{throw new DOMException('x','NotAllowedError')}");await b.tap("[aria-label='Record a voice note']");ok("blocked microphone explained",await b.has("microphone is blocked"));
 await b.go("/f/saxena/chat");ok("sample has no microphone",!(await b.js("!!document.querySelector('[aria-label=\"Record a voice note\"]')")));const m0=await count("true");await say(b,"Only here");ok("sample saves nothing",await b.has("Only here")&&await count("true")===m0);await b.shot("c-sample-phone");
}catch(e){console.log("STOPPED",e.stack);fails++}finally{try{process.kill(-procs[1].pid)}catch{}procs[0].kill();procs[2].kill()}
console.log(fails?`${fails} problems`:"all good");process.exit(fails?1:0);
