import {spawn} from "node:child_process"; import {mkdtempSync,readFileSync,writeFileSync} from "node:fs"; import assert from "node:assert/strict";
// Walks through the book (008), and prints it, in a hidden Chrome, against pretend services. "1" does stories and corrections, "2" long ones, limits and printing, nothing both. Needs "npm run build --prefix scripts/journeys" first.
import {mkdirSync} from "node:fs"; import {tmpdir} from "node:os"; import {resolve} from "node:path"; import {pathToFileURL} from "node:url";
const H=import.meta.dirname,ROOT=resolve(H,"../.."),OUT=ROOT+"/private/journeys";mkdirSync(OUT,{recursive:true});
const CHROME=process.env.CHROME??"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const PART=process.argv[2]??"",WEB=3142+ +PART,FAKE=54359+ +PART,DEBUG=9377+ +PART,B="http://localhost:"+WEB,F="http://localhost:"+FAKE;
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


const sql=async q=>(await fetch(F+"/sql",{method:"POST",body:q})).json(),mode=m=>fetch(F+"/mode?m="+m),calls=async()=>(await fetch(F+"/calls")).json();
const audio=readFileSync(ROOT+"/public/sample/radio.m4a"),until=async(fn,ms=15000)=>{for(let t=0;t<ms;t+=200){if(await fn())return true;await wait(200)}return false};
// The same short passage in every language the app offers.
const SCRIPTS={"hi-IN":"मेरी पहली तनख़्वाह नौ सौ रुपये थी।","ta-IN":"என் முதல் சம்பளம் தொள்ளாயிரம் ரூபாய்.","te-IN":"నా మొదటి జీతం తొమ్మిది వందల రూపాయలు.","kn-IN":"ನನ್ನ ಮೊದಲ ಸಂಬಳ ಒಂಬೈನೂರು ರೂಪಾಯಿ.","ml-IN":"എന്റെ ആദ്യ ശമ്പളം തൊള്ളായിരം രൂപ.","bn-IN":"আমার প্রথম বেতন নয়শো টাকা ছিল।","mr-IN":"माझा पहिला पगार नऊशे रुपये होता.","gu-IN":"મારો પહેલો પગાર નવસો રૂપિયા હતો.","pa-IN":"ਮੇਰੀ ਪਹਿਲੀ ਤਨਖ਼ਾਹ ਨੌਂ ਸੌ ਰੁਪਏ ਸੀ।","od-IN":"ମୋର ପ୍ରଥମ ଦରମା ନଅ ଶହ ଟଙ୍କା ଥିଲା।","ur-IN":"میری پہلی تنخواہ نو سو روپے تھی۔","en-IN":"My first salary was nine hundred rupees."};
try{
 await Promise.all([up(F),up(B),up("http://127.0.0.1:"+DEBUG+"/json/version")]);
 if((await(await fetch(B+"/start")).text()).includes("Sign-in is resting"))throw Error("Built without Supabase settings. Run: npm run build --prefix scripts/journeys");
 const a=await person(1280,800),b=await person(375,760);
 const signIn=async(x,mail)=>{await x.go("/start");await x.type("email",mail);await x.click("Send code");await x.has("Check your email");await x.type("code","12345678");await x.click("Continue");await x.has("Name your family")};
 await Promise.all([signIn(a,"ann@test.invalid"),signIn(b,"bob@test.invalid")]);
 await a.type("family","Testwala");await a.type("me","Ann");await a.click("Create family");await a.has("Step 3 of 4");
 const [{id:f}]=await sql("select id from families");const add=async(n,w)=>(await sql(`insert into people(family_id,name,family_name) values('${f}','${n}','${w}') returning id`))[0].id;
 const gran=await add("Kamla","Dadi"),bp=await add("Bob","Bhai"),long=await add("Lamba","Nana"),many=await add("Sab","Chacha");await sql(`insert into members select '${f}',id,'${bp}' from auth.users where email like 'bob%'`);
 const tell=async(who,title,parts,when="",lang="hi-IN")=>{const [{id}]=await sql(`insert into stories(family_id,question_id,person_id,recorded_by,seconds,bytes,status,language,title,summary,searchable) select '${f}','salary','${who}',id,15,1000,'uploading','${lang}','${title}','',true from auth.users where email like 'ann%' returning id`);
  await sql(`insert into segments select '${id}','${f}',(x->>'n')::int,case when x->>'p'='${who}' then '0' else '1' end,(x->>'p')::uuid,(x->>'n')::int*4,(x->>'n')::int*4+3,x->>'o',x->>'e' from jsonb_array_elements('${JSON.stringify(parts.map(([p,o,e],n)=>({n,p,o,e})))}') x`);
  if(when)await sql(`insert into events(story_id,family_id,n,title,date_text,place,segment) values('${id}','${f}',0,'It','${when}','Lucknow',0)`);
  await fetch(F+"/storage/v1/object/upload/sign/stories/"+f+"/"+id,{method:"PUT",headers:{"content-type":"audio/mp4"},body:audio});await sql(`update stories set status='ready' where id='${id}'`);return id};
 const page=w=>`/f/${f}/person/${w}`,book=w=>`/f/${f}/book/${w}`,heads=x=>x.js("[...document.querySelectorAll('article section h2')].map(e=>e.innerText).join('|')");
 const allDone=async()=>(await sql("select bool_and(done) d from chapters"))[0].d,lines=async()=>(await sql("select count(*)::int n from chapter_lines"))[0].n;
 if(PART!=="2"){
 // Too few stories for a book, but each is told as a story anyway. First with an invented reply
 await mode("invent");
 const s1=await tell(gran,"Pehli tankhwah",[[gran,"पहली तनख़्वाह मिली।","So, na, my first salary came in 1971."],[bp,"फिर?","So, na, and then?"],[gran,"साड़ी ली।","So, na, I bought a saree for Maa."],[gran,"हरी थी।","So, na, it was green."]],"1971");const s2=await tell(gran,"Aam",[[gran,"आम चुराए।","So, na, we stole mangoes."]],"1953");
 await a.go(page(gran));ok("says one more is needed",await a.has("One more story and Dadi can have a book"));await b.go(book(gran));ok("the address alone shows no book",await b.has("One more story"));
 const text=async()=>JSON.stringify(await sql("select text from chapter_lines order by story_id,n"));
 ok("A6 told without anyone doing anything",await until(allDone));let c=await calls(),t=await text();ok("A3 nothing invented is kept",!/Ramesh|gratitude/.test(t)&&await lines()===4,t);ok("A3 five tries as a story, three tidied, then the translated words",c.retell===15&&c.tidy===12&&t.includes("So, na, we stole"),JSON.stringify(c));
 const again=async()=>{await sql("delete from chapter_lines");await sql("update chapters set done=false,counted=false,claimed_at=null")};
 await mode("stumble");await again();await a.go(page(gran));ok("A3 stumbling is refused, and tidied instead",await until(allDone)&&(await text()).includes('"we stole mangoes')&&!/he was, he/.test(await text()),await text());
 // Told again, properly, and stopped on the way
 const s3=await tell(gran,"Barsaat",[[gran,"बारिश हुई।","So, na, it rained all night."]]);
 await again();await mode("llm500");await a.go(book(gran));ok("says it is writing, and shows the translated words",await a.has("Writing 3 more chapters")&&await a.has("So, na, we stole mangoes"));await a.shot("b-writing");await wait(1500);ok("nothing half saved",await lines()===0);
 await mode("");await sql("update chapters set claimed_at=null");const t0=(await calls()).retell;await b.go(page(gran));ok("A6 finishes later",await until(allDone,25000),JSON.stringify(await sql("select * from chapters")));c=await calls();ok("A6 nothing written twice, others' words left alone",c.retell-t0===4&&await lines()===5,String(c.retell-t0));ok("only a beginning sets the scene",c.begins.slice(-4).filter(x=>!x).length===1,JSON.stringify(c.begins.slice(-4)));
 const t1=c.retell;await a.go(book(gran));ok("A1 told as a story",await a.has("My first salary came in 1971")&&await a.has("I bought a saree for Maa.")&&!(await a.js("document.querySelector('article').innerText")).includes("So, na, my"));ok("order by year, then the rest",(await heads(a))==="Aam|Pehli tankhwah|Barsaat",await heads(a));
 ok("someone else is named, the teller is not",await a.has("Bhai: So, na, and then?")&&!(await a.js("[...document.querySelectorAll('article section > div:first-of-type')].map(e=>e.innerText).join()")).includes("Dadi:"));ok("cover and last page",await a.has("The Testwala family")&&await a.has("3 stories, 45 seconds of Dadi")&&await a.has("Told in 20"));ok("original beside it",await a.has("साड़ी ली"));await wait(1000);ok("opening again costs nothing",(await calls()).retell===t1);
 ok("nothing to correct or switch",!/Correct this|exact words/.test(await a.js("document.body.innerText")));
 await a.shot("b-cover");await a.js("document.querySelectorAll('article section')[1].scrollIntoView()");await wait(500);await a.shot("b-chapter");await b.go(book(gran));await b.shot("b-cover-phone");await b.js("document.querySelectorAll('article section')[1].scrollIntoView()");await wait(500);await b.shot("b-chapter-phone");
 await a.js("document.querySelectorAll('audio')[1].play()");ok("A8 its own recording",await a.until(`(()=>{const x=document.querySelectorAll('audio')[1];return x.currentTime>0&&x.src.includes('${s1}')})()`,9000));
 // The same words in the scrapbook, the spoken ones in Listen and search
 const q=`/f/${f}/q/salary`,faces=x=>x.js("[...document.querySelectorAll('dialog p')].map(e=>e.innerText).join(' | ')");
 await a.go(q+"?read="+s1);await wait(1500);let w=await faces(a);ok("A1 the scrapbook reads the same",w.includes("My first salary came in 1971.")&&w.includes("It was green.")&&!w.includes("So, na, my")&&w.includes("Bhai: So, na, and then?"),w);ok("and says who wrote it",w.includes("with help from Sarvam AI"));
 await a.go(q+"?play="+s1);await wait(1500);w=await a.js("document.querySelector('dialog').innerText");ok("A5 Listen keeps the words as spoken",w.includes("पहली तनख़्वाह मिली"),w.slice(0,300));
 // Left out, and back
 const press=(x,id)=>x.js(`[...document.querySelectorAll('[id="${id}"] button')].find(e=>e.innerText.startsWith('Leave this')).click()`);
 await b.go(book(gran));await press(b,s3);ok("left out",await b.has("Left out of the book"));await b.shot("b-out-phone");await a.go(book(gran));ok("left out for the other",(await heads(a))==="Aam|Pehli tankhwah",await heads(a));
 await a.click("Put it back");ok("and back",await a.until("document.querySelectorAll('article section').length===3")&&!(await a.has("Left out of the book",300)));
 // A corrected recording
 const t2=(await calls()).retell;await sql(`update segments set text_en='So, na, it was yellow.' where story_id='${s1}' and n=3`);await a.go(q);ok("A8 written again",await until(allDone));await a.go(book(gran));ok("A8 with the corrected word, and only that part",await a.has("It was yellow.")&&(await calls()).retell-t2===1,String((await calls()).retell-t2));
 // A new story joins, a deleted one goes
 const s4=await tell(gran,"Nayi",[[gran,"नया।","So, na, a new one."]]);await sql(`update stories set status='uploaded' where id='${s4}'`);await sql(`update stories set status='ready' where id='${s4}'`);await a.go(book(gran));ok("a new story joins",(await heads(a)).includes("Nayi")&&await until(allDone));await sql(`delete from stories where id='${s4}'`);await a.go(book(gran));ok("a deleted story goes",!(await heads(a)).includes("Nayi"));
 // A stray voice and a filler, third version
 const s5=await tell(gran,"Awaaz",[[gran,"बारिश हुई।","So, na, it rained."],[null,"अम्मा।","Amma."],[gran,"क्या कहते हैं? हम भागे।","What do you call it? So, na, we ran home."]]);const c5=(await calls()).retell;await a.go(q);ok("B1 written",await until(allDone));
 await a.go(q+"?read="+s5);await wait(1500);w=await faces(a);ok("B1 no stray voice, B4 no filler",w.includes("It rained.")&&w.includes("We ran home.")&&!/Amma|Another voice|What do you call/.test(w),w);ok("B2 told in one go",(await calls()).retell-c5===1&&(await sql(`select n,upto from chapter_lines where story_id='${s5}'`)).map(l=>l.n+"-"+l.upto).join()==="0-2");
 await a.go(q+"?play="+s5);await wait(1500);w=await a.js("document.querySelector('dialog').innerText");ok("B1 Listen still has it",w.includes("अम्मा")&&w.includes("क्या कहते हैं"),w.slice(0,300));
 await sql(`update segments set person_id='${bp}' where story_id='${s5}' and n=1`);await a.go(q);ok("B3 naming the voice writes it again",await until(allDone));await a.go(q+"?read="+s5);await wait(1500);w=await faces(a);ok("B3 and brings it back",w.includes("Bhai: Amma."),w);await sql(`delete from stories where id='${s5}'`);
 // Keyboard, another family, the sample
 await a.go(book(gran));ok("every control can be reached by keyboard",await a.js("[...document.querySelectorAll('main a,main button,main summary,main audio')].filter(e=>e.offsetParent).every(e=>e.tabIndex>=0)"));
 const e=await person(1280,800);await signIn(e,"eve@test.invalid");await e.go(book(gran));ok("A11 closed to others",await e.has("could not be found",3000)&&!(await e.js("document.body.innerText")).includes("Testwala"));
 }
 if(PART!=="1"){const q=`/f/${f}/q/salary`;
 // Long, and the daily limit
 for(let i=0;i<3;i++)await tell(long,"Lambi "+i,[...Array(i?1:100)].map((_,n)=>[long,"एक लंबी कहानी का हिस्सा।","So, na, part "+(n+1)+" of a long story that happened ages ago, and everybody laughed about it for years. ".repeat(3)]));
 await a.go(page(long));await a.click("Open Nana");await a.until(`location.pathname==='${book(long)}'`);ok("A5 a long story is complete",await until(allDone,60000)&&(await sql(`select sum(upto-n+1)::int n from chapter_lines l join stories s on s.id=l.story_id where s.person_id='${long}'`))[0].n===102);
 await a.go(book(long));ok("A5 to the last part",await a.has("part 100 of a long story"));
 const [{id:big}]=await sql(`select id from stories where title='Lambi 0'`);for(const [x,n] of [[a,"b-read"],[b,"b-read-phone"]]){await x.go(q+"?read="+big);await wait(1800);const r=await x.js("(()=>{const f=[...document.querySelectorAll('dialog p')].map(e=>e.innerText).join(' ');const p=[...document.querySelectorAll('dialog div')].filter(e=>getComputedStyle(e).overflowY==='auto'&&e.querySelector('p'));return {all:[...Array(100)].every((_,i)=>f.toLowerCase().includes('part '+(i+1)+' of a long')),pages:p.length,cut:p.filter(e=>e.scrollHeight>e.clientHeight+1).length}})()");ok("A7 "+n+" complete, no page too full",r.all&&r.pages>20&&!r.cut,JSON.stringify(r));for(let i=0;i<4;i++){await x.tap("[aria-label='Next page']");await wait(400)}await wait(1200);await x.shot(n)}
 for(const [lang,t] of Object.entries(SCRIPTS))await tell(many,lang,Array(4).fill([many,t,"So, na, my first salary was nine hundred rupees."]),"",lang);
 await sql(`update searches set chapters=40`);await a.go(book(many));ok("A10 waits for tomorrow, and says so",await a.has("12 chapters will be written tomorrow",12000));await a.shot("b-limit");
 await sql("update searches set chapters=0,day=day-1");await sql("update chapters set waits_on=waits_on-1 where waits_on is not null");await a.go(book(many));ok("A10 carries on the next day",await until(allDone,40000));
 // Printed
 await a.go(book(many));await wait(800);let n=await a.pdf("book-languages");ok("PDF: cover, contents, 12 chapters, last page",n>=15&&n<=17,n+" pages");await a.go(book(long));await wait(800);n=await a.pdf("book-long");ok("long PDF",n>10,n+" pages");
 await b.go(book(many));await b.js("document.querySelector('[lang=ur]').scrollIntoView({block:'center'})");await wait(500);await b.shot("b-urdu-phone");ok("Urdu runs right to left",await b.js("getComputedStyle(document.querySelector('[lang=ur] p')).direction==='rtl'"));
 for(const p of await a.js("fetch('/f/saxena/tree').then(r=>r.text()).then(t=>[...new Set(t.match(/\\/f\\/saxena\\/person\\/[\\w-]+/g))])")){await a.go(p);const l=await a.js("document.querySelector('a[href*=\"/book/\"]')?.getAttribute('href')");if(l){await a.shot("b-person-sample");await a.go(l);ok("sample book opens",await a.has("Contents")&&!(await a.has("Leave this out",300)));await a.shot("b-sample");ok("sample PDF",await a.pdf("book-sample")>=6);}}
 }
}catch(e){console.log("STOPPED",e.stack);fails++}finally{try{process.kill(-procs[1].pid)}catch{}procs[0].kill();procs[2].kill()}
console.log(fails?`${fails} problems`:"all good");process.exit(fails?1:0);
