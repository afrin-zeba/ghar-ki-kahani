import {spawn} from "node:child_process"; import {mkdtempSync,writeFileSync} from "node:fs"; import assert from "node:assert/strict";
// Walks through sign-in, the family, invites (003) in a hidden Chrome, against pretend services. Needs "npm run build --prefix scripts/journeys" first.
import {mkdirSync} from "node:fs"; import {tmpdir} from "node:os"; import {resolve} from "node:path"; import {pathToFileURL} from "node:url";
const H=import.meta.dirname,ROOT=resolve(H,"../.."),OUT=ROOT+"/private/journeys";mkdirSync(OUT,{recursive:true});
const CHROME=process.env.CHROME??"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const B="http://localhost:3100",F="http://localhost:54399";
const procs=[spawn("node",[H+"/fake.mjs"],{stdio:"inherit"}),spawn("npx",["next","start","-p","3100"],{cwd:ROOT,env:{...process.env,SUPABASE_URL:F,SUPABASE_PUBLISHABLE_KEY:"sb_publishable_test"},stdio:["ignore","ignore","inherit"],detached:true}),
spawn(CHROME,["--headless=new","--disable-backgrounding-occluded-windows","--disable-renderer-backgrounding","--hide-scrollbars","--remote-debugging-port=9335","--user-data-dir="+mkdtempSync(tmpdir()+"/chrome-"),"--use-angle=metal","about:blank"],{stdio:"ignore"})];
const wait=ms=>new Promise(d=>setTimeout(d,ms));let fails=0;const ok=(n,c,x="")=>{console.log(c?"ok  ":"FAIL",n,c?"":x);if(!c)fails++};
async function up(u){for(let i=0;i<60;i++){try{await fetch(u);return}catch{await wait(250)}}throw Error("not up "+u)}
async function person(w,h){const v=await(await fetch("http://127.0.0.1:9335/json/version")).json();const ws=new WebSocket(v.webSocketDebuggerUrl);await new Promise(d=>ws.onopen=d);let id=0;const p={};let sid;const dialogs=[];
 ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id)p[m.id](m.result??m);if(m.method==="Page.javascriptDialogOpening"){dialogs.push(m.params.message);send("Page.handleJavaScriptDialog",{accept:true})}};
 const send=(method,params={})=>new Promise(d=>{p[++id]=d;ws.send(JSON.stringify({id,method,params,...(sid&&{sessionId:sid})}))});
 const {browserContextId}=await send("Target.createBrowserContext");const {targetId}=await send("Target.createTarget",{url:"about:blank",browserContextId});sid=(await send("Target.attachToTarget",{targetId,flatten:true})).sessionId;await send("Page.enable");
 await send("Browser.grantPermissions",{browserContextId,permissions:["clipboardReadWrite","clipboardSanitizedWrite"]});
 await send("Emulation.setDeviceMetricsOverride",{width:w,height:h,deviceScaleFactor:1,mobile:false});
 const js=async x=>{const r=await send("Runtime.evaluate",{expression:x,returnByValue:true,awaitPromise:true,userGesture:true});return r.result?.value};
 const until=async(x,ms=7000)=>{for(let t=0;t<ms;t+=100){if(await js(x).catch(()=>0))return true;await wait(100)}return false};
 const has=(t,ms)=>until(`document.body?.innerText.toLowerCase().includes(${JSON.stringify(t.toLowerCase())})`,ms);
 const click=async t=>{const f=`[...document.querySelectorAll('button,a,summary,label')].filter(e=>e.offsetParent&&!e.disabled).find(e=>e.innerText.trim().startsWith(${JSON.stringify(t)}))`;if(!await until(`!!${f}`,4000)){ok("find "+t,false,await js("document.body.innerText.slice(0,300)"));return}await wait(120);const b=await js(`(()=>{const e=${f};e.scrollIntoView({block:'center'});const b=e.getBoundingClientRect();return [b.x+b.width/2,b.y+b.height/2]})()`);for(const type of ["mousePressed","mouseReleased"])await send("Input.dispatchMouseEvent",{type,x:b[0],y:b[1],button:"left",clickCount:1})};
 const type=async(n,t)=>{await until(`!!document.querySelector('[name=${n}],[type=${n}]')`);await js(`(()=>{const e=document.querySelector('[name=${n}],[type=${n}]');e.focus();e.select()})()`);await send("Input.insertText",{text:t})};
 const pick=(i,t)=>js(`(()=>{const e=document.querySelectorAll('select')[${i}];const o=[...e.options].find(o=>o.text.startsWith(${JSON.stringify(t)}));Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,'value').set.call(e,o.value);e.dispatchEvent(new Event('change',{bubbles:true}))})()`);
 const go=async u=>{await send("Page.navigate",{url:u.startsWith("http")?u:B+u});await wait(900)};
 const shot=async n=>{ok(n+" fits",await js("document.documentElement.scrollWidth<=innerWidth"),await js("document.documentElement.scrollWidth+'>'+innerWidth"));const r=await send("Page.captureScreenshot",{format:"jpeg",quality:70});writeFileSync(`${OUT}/${n}.jpg`,Buffer.from(r.data,"base64"))};
 return{send,js,until,has,click,type,pick,go,shot,dialogs}}
try{
 await Promise.all([up(F),up(B),up("http://127.0.0.1:9335/json/version")]);
 if((await(await fetch(B+"/start")).text()).includes("Sign-in is resting"))throw Error("Built without Supabase settings. Run: npm run build --prefix scripts/journeys");
 const a=await person(1280,800),b=await person(375,760),c=await person(1280,800);
 const signIn=async(x,mail)=>{await x.type("email",mail);await x.click("Send code");await x.has("Check your email");await x.type("code","12345678");await x.click("Continue")};
 await a.go("/start");await a.type("email","ann@test.invalid");await a.click("Send code");ok("code screen",await a.has("sent to ann@test.invalid"));await a.shot("code");
 await a.type("code","99999999");await a.click("Continue");ok("wrong code message",await a.has("wrong or too old"));
 ok("resend waits",await a.has("Send a new code in"));
 await a.click("Change email");ok("email kept",await a.js("document.querySelector('[type=email]').value")==="ann@test.invalid");await a.click("Send code");ok("too soon message",await a.has("sent a moment ago"));
 await fetch(F+"/unwait");await a.click("Send code");await a.has("Check your email");await a.type("code","12345678");await a.click("Continue");ok("signed in",await a.has("Name your family"));
 await a.type("family","Testwala");await a.type("me","Ann Testwala");await a.shot("name");await a.click("Create family");ok("family made",await a.has("Who is in the Testwala family"));
 const add=async(n,k,r,of,box)=>{await a.pick(0,r);await wait(80);await a.pick(1,of);await wait(80);await a.type("name",n);await a.type("called",k);if(box!==undefined)ok(`asks about ${k}`,await a.has(box));await a.click("Add person");ok("added "+k,await a.until(`[...document.querySelectorAll('li')].some(l=>l.innerText.startsWith(${JSON.stringify(k)}))`));await wait(250)};
 await a.pick(0,"brother or sister");await a.type("name","Too Early");await a.click("Add person");ok("sibling needs parent",await a.has("parents first"));ok("name kept after refusal",await a.js("document.querySelector('[name=name]').value")==="Too Early");
 await add("Meena","Mummy","mother","Ann");await add("Suresh","Papa","father","Ann","They are Mummy’s husband or wife");await add("Kamla","Dadi","mother","Papa");await add("Raghu","Dada","father","Papa","Dadi’s husband");await add("Bua ji","Bua","brother or sister","Papa");await add("Ravi","Ravi","husband or wife","Ann");await add("Baby","Tara","child","Ann","Ravi is also their parent");await a.shot("people");
 await a.click("Continue");await a.click("Copy invite link");ok("link copied",await a.has("Link copied"));const link=await a.js("navigator.clipboard.readText()");ok("link looks right",/\/join\/[0-9a-f]{64}$/.test(link),link);await a.shot("invite");
 await a.click("Go to the first question");ok("first question",await a.has("The First Salary"));const fam=await a.js("location.pathname");await a.shot("line");
 await a.go(fam+"/tree");ok("tree has all",await a.until("document.querySelectorAll('li:not(details li)').length===8"));await wait(1500);await a.shot("tree");
 // signed-out visitor and stranger
 await c.go(fam+"/tree");ok("signed-out is sent to start",await c.until("location.pathname==='/start'"));
 await c.go(link);ok("invite before sign-in",await c.has("Join the Testwala family"));ok("no names before sign-in",!(await c.js("document.documentElement.outerHTML")).includes("Kamla"));
 await c.go("/join/made-up");ok("made-up link",await c.has("This invite has ended"));
 await c.go("/start");await signIn(c,"cat@test.invalid");await c.has("Name your family");await c.type("family","Cats");await c.type("me","Cat");await c.click("Create family");ok("anyone signed in can start a family",await c.has("Step 3 of 4"));
 await c.go(fam+"/tree");ok("stranger gets not found",await c.has("404"));await c.go("/start?f="+fam.slice(3));ok("stranger cannot edit",await c.has("404"));
 // second member on a phone
 await b.go(link);await b.shot("join-signin");await signIn(b,"bob@test.invalid");ok("asked who",await b.has("Which one are you?"));ok("Ann not offered",!(await b.js("document.querySelector('fieldset').innerText")).includes("Ann"));ok("no birth years, no stories on the join page",!/birth|stories yet/i.test(await b.js("document.documentElement.outerHTML")));await b.shot("join-phone");await b.click("Papa");await b.click("Ask to join as Papa");ok("waits for a yes",await b.has("Waiting for a yes"));await b.shot("join-waiting-phone");await b.go(fam);ok("waiting opens nothing",await b.has("404"));await b.go(link);await a.go(fam+"/tree");ok("Ann sees who asks",await a.has("Papa wants to join")&&await a.has("bob@test.invalid"));await a.shot("asking");await a.click("Approve");ok("answered",await a.until("!document.body.innerText.includes('wants to join')"));await b.click("Check again");ok("joined",await b.until(`location.pathname==='${fam}'`));
 await b.go(fam+"/tree");ok("sees same tree",await b.until("document.querySelectorAll('li:not(details li)').length===8"));await b.shot("tree-phone");
 await b.click("Dadi");ok("person page",await b.has("Kamla"));await b.click("Edit");await b.type("born","1943");await b.type("died","1900");await b.click("Save");ok("bad years refused",await b.has("before the year they were born"));await b.shot("edit-phone");await b.type("died","2014");await b.type("called","Dadiji");await b.click("Save");ok("edit saved",await b.has("1943 to 2014"));
 await a.go(fam+"/tree");ok("Ann sees the edit",await a.has("Dadiji"));
 for(const w of [1280,1800]){await a.send("Emulation.setDeviceMetricsOverride",{width:w,height:800,deviceScaleFactor:1,mobile:false});await wait(300);ok("the buttons are in the top right corner at "+w,await a.js("(()=>{const r=document.querySelector('header > :last-child').getBoundingClientRect();return innerWidth-r.right<=41&&r.top<=40})()"));await a.shot("tree-"+w)}await a.send("Emulation.setDeviceMetricsOverride",{width:1280,height:800,deviceScaleFactor:1,mobile:false});
 await b.click("Edit");await b.type("called"," ");await b.click("Save");ok("the family's name for someone may be empty",await b.until("document.querySelector('h1').innerText==='Kamla'"));await b.click("Edit");await b.type("called","Dadiji");await b.click("Save");await b.until("document.querySelector('h1').innerText==='Dadiji'");
 await a.click("Papa");await a.has("Suresh");await a.click("Edit");await wait(300);ok("joined person has no Remove",!(await a.js("[...document.querySelectorAll('button')].some(x=>x.innerText==='Remove')")));await a.shot("edit");
 await a.go(fam+"/tree");await a.click("Bua");await a.has("Bua ji");await a.click("Edit");await a.click("Remove");ok("removed",await a.until("location.pathname.endsWith('/tree')&&document.querySelectorAll('li:not(details li)').length===7"),await a.js("location.pathname+document.querySelectorAll('li:not(details li)').length"));ok("asked first",a.dialogs.some(d=>d.includes("Bua")));
 await b.go(fam+"/chat");ok("chat is ready",await b.has("It is quiet in here")&&!(await b.js("document.body.innerText")).includes("still being built"));await b.shot("chat-phone");await b.go(fam+"/record");ok("record says where it goes",await b.has("Sent to Sarvam AI"));await b.shot("record-phone");
 await b.go("/start");ok("returning goes to family",await b.until(`location.pathname==='${fam}'`));await b.go(link);ok("old invite goes to family",await b.until(`location.pathname==='${fam}'`));
 await fetch(F+"/expire");await c.go(link);ok("expired link",await c.has("This invite has ended"));
 // session renewal
 await fetch(F+"/ttl?s=95");await fetch(F+"/unwait");await a.go(fam+"/tree");await a.click("Sign out");ok("signed out",await a.until("location.pathname==='/'")&&await a.has("Start your family"));await a.go(fam);ok("locked after sign out",await a.until("location.pathname==='/start'"));
 await signIn(a,"ann@test.invalid");ok("back in family",await a.until(`location.pathname==='${fam}'`));await wait(6500);await a.go(fam+"/tree");ok("old session renewed",await a.has("Testwala"));await a.go(fam+"/tree");ok("still in after renewal",await a.has("Testwala"));
 // offline
 await c.send("Network.clearBrowserCookies");await c.go("/start");await signIn(c,"dan@test.invalid");await c.has("Name your family");await c.type("family","Kept");await c.type("me","Me");await c.send("Network.enable");await c.send("Network.emulateNetworkConditions",{offline:true,latency:0,downloadThroughput:0,uploadThroughput:0});await c.click("Create family");ok("offline message",await c.has("No connection"));ok("offline keeps text",await c.js("document.querySelector('[name=family]').value")==="Kept");
 const h=await fetch(B+fam+"/tree",{redirect:"manual"});ok("private page not cacheable",/no-store/.test(h.headers.get("cache-control")??""),h.headers.get("cache-control"));
 const x=await person(375,760);for(const u of ["/f/saxena","/f/saxena/tree","/f/saxena/person/kamla","/f/saxena/q/salary","/f/saxena/chat","/f/saxena/record","/join","/"]){await x.go(u);ok("open to all "+u,!(await x.has("404",300))&&(await x.js("document.body.innerText.length"))>40&&await x.js("document.documentElement.scrollWidth<=innerWidth"))}
 ok("sample has no edit",!(await(async()=>{await x.go("/f/saxena/person/kamla");return x.js("!!document.querySelector('details')")})()));
}catch(e){console.log("STOPPED",e.message);fails++}finally{try{process.kill(-procs[1].pid)}catch{}procs[0].kill();procs[2].kill()}
console.log(fails?`${fails} problems`:"all good");process.exit(fails?1:0);
