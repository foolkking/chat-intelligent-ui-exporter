// Real unpacked extension / Chromium / OPFS. Synthetic source, never a personal account.
const fs=require("node:fs"),path=require("node:path"),cp=require("node:child_process"),assert=require("node:assert/strict");
const {createHash}=require("node:crypto"),{unzipSync}=require("../reader/vendor/fflate-0.8.3.js");
const temp=process.env.TEMP;
process.env.PUPPETEER_TEST_EXPERIMENTAL_CHROME_FEATURES='true';
assert.match(temp||"",/^E:\\chat-reader-temp\\|^C:\\Users\\86182\\Desktop\\wkkk\\/i);
const repo=path.resolve(process.env.READER_STATIC_BASELINE||path.join(__dirname,".."));
const out=fs.mkdtempSync(path.join(temp,process.env.READER_STATIC_BASELINE?"static-before-":"static-after-"));
const report={at:new Date().toISOString(),repo,checks:[],errors:[],boundary:"Synthetic official export in a real unpacked extension, not ChatGPT account acceptance"};
const code=`const h=__dil.jsx; const [more]=DIL.useState(false,{key:"more"});
DIL.render(h("card",{},h("title",{},"交互卡片 · Tide study"),
 h("text",{},"当前水位 9.5 m"),h("row",{},h("button",{},"观察"),h("badge",{},"Stable")),
 h("text",{},more?"Hidden explanation 42":"Default explanation 17")));`;
const fixture={id:"synthetic-static",title:"Synthetic interactive preservation",current_node:"a",mapping:{
 q:{parent:null,children:["a"],message:{id:"question",author:{role:"user"},content:{content_type:"text",parts:["Compare the tide."]}}},
 a:{parent:"q",children:[],message:{id:"answer",author:{role:"assistant"},content:{content_type:"text",parts:["fallback text only"]},
   metadata:{model_dil_v2:{code,fallbackMarkdown:"fallback text only"}}}}
}};
const check=(name,value)=>{report.checks.push({name,pass:!!value});assert(value,name);};
let browser,probeServer,probeRequests=0;
(async()=>{
 probeServer=require("node:http").createServer((req,res)=>{probeRequests++;res.setHeader("Access-Control-Allow-Origin","*");res.end("no private data");});
 await new Promise(resolve=>probeServer.listen(0,"127.0.0.1",resolve));
 const probeURL="http://127.0.0.1:"+probeServer.address().port+"/network-probe";
 const build=path.join(out,"extension");
 const built=cp.spawnSync(process.execPath,[path.join(repo,"scripts/package-reader.cjs"),"https://reader.example.test",build],{encoding:"utf8"});
 assert.equal(built.status,0,built.stderr);
 const {default:puppeteer}=await import(require("node:url").pathToFileURL(require.resolve("puppeteer-core")));
 browser=await puppeteer.launch({executablePath:process.env.READER_BROWSER||"C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
   headless:true,pipe:true,userDataDir:path.join(out,"profile"),ignoreDefaultArgs:["--disable-extensions"],
   args:["--disable-extensions-except="+build,"--load-extension="+build,"--no-first-run","--disable-background-networking","--enable-features=IsolateSandboxedIframes"]});
 report.browser=await browser.version();
 const worker=await browser.waitForTarget(t=>t.type()==="service_worker");
 const page=await browser.newPage();page.on("pageerror",e=>report.errors.push(e.message));
 await page.goto(worker.url().replace(/background\.js$/,"center.html"));
 const result=await page.evaluate(async fixture=>{
   const dir=await (await navigator.storage.getDirectory()).getDirectoryHandle("static-check",{create:true});
   const source=await ReaderLocalArchive.open(new Blob([JSON.stringify([fixture])]),dir);
   const built=await source.build(fixture.id,await dir.getDirectoryHandle("output",{create:true}));
   const bytes=new Uint8Array(await built.file.arrayBuffer());let raw="";
   for(let p=0;p<bytes.length;p+=8192)raw+=String.fromCharCode(...bytes.subarray(p,p+8192));
   return {zip:btoa(raw),partial:built.partial,losses:built.losses};
 },fixture);
 const zip=Buffer.from(result.zip,"base64"),files=unzipSync(zip),md=Buffer.from(files["conversation.md"]).toString();
 report.package={sha256:createHash("sha256").update(zip).digest("hex"),partial:result.partial,losses:result.losses,members:Object.keys(files)};
 fs.writeFileSync(path.join(out,"synthetic.zip"),zip);fs.writeFileSync(path.join(out,"conversation.md"),md);
 const pngs=Object.keys(files).filter(name=>/\.png$/.test(name));
 for(const name of pngs)fs.writeFileSync(path.join(out,path.basename(name)),files[name]);
 check("interactive card has an actual PNG in sealed ZIP",pngs.length===1);
 check("visible and alternate-state text remain searchable",md.includes("当前水位 9.5 m")&&md.includes("Hidden explanation 42"));
 check("compiled program never appears in Markdown",!md.includes("DIL.render")&&!md.includes("model_dil_v2"));
 check("complete card is not marked partial",!result.partial);
 report.nativeArchives=await page.evaluate(async()=>{
   const refs=[{category:"learning_block",matched_text:"Native description",data:{widget_type:"learning_viz",matched_type:"TIDE",content_type:"placeholder"}}];
   const dir=await (await navigator.storage.getDirectory()).getDirectoryHandle("native-local-check",{create:true}),results=[];
   for(const dil of [false,true])for(const attachments of [false,true]){
     const message={id:"native",author:{role:"assistant"},content:{content_type:"text",parts:["Before\n\nNative description\n\nAfter"]},metadata:{content_references:refs,
       ...(dil?{model_dil_v2:{code:'DIL.render(__dil.jsx(__dil.Fragment,null,__dil.jsx("text",{},"Before"),__dil.jsx("__chatgptClientDefinedWidget",{invocationId:"v"}),__dil.jsx("text",{},"After")))',clientDefinedWidgets:{v:{refIndex:0}}}}:{})}};
     const fixture={id:"native-local",title:"Native local sample",current_node:"a",mapping:{a:{parent:null,children:[],message}}};
     const src=await ReaderLocalArchive.open(new Blob([JSON.stringify([fixture])]),dir);
     const value=await src.build(fixture.id,await dir.getDirectoryHandle(`out-${dil}-${attachments}`,{create:true}),{attachments});
     const files=fflate.unzipSync(new Uint8Array(await value.file.arrayBuffer()));
     results.push({dil,attachments,partial:value.partial,losses:value.losses,body:new TextDecoder().decode(files["conversation.md"]),images:Object.keys(files).filter(x=>x.endsWith(".png"))});
   }
   return results;
 });
 check("local source with no native pixels is partial only when pictures were requested",report.nativeArchives.every(r=>r.partial===r.attachments&&r.images.length===0));
 check("local DIL and plain imports resolve native slots in place, including text-only",report.nativeArchives.every(r=>!r.body.includes("learning:")&&
   (r.attachments?/Before[\s\S]*Interactive visualization unavailable[\s\S]*After/.test(r.body):/Before[\s\S]*After/.test(r.body))));
 report.remainingFrames=await page.evaluate(()=>document.querySelectorAll('iframe[data-reader-static]').length);
 check("render frames released after capture",report.remainingFrames===0);
 const cases=await page.evaluate(async({code,probeURL})=>{
   const results=[];
   async function run(name,dil,options={}){
     const saved=[],start=performance.now(),row={id:name,dil,contentReferences:options.refs||[]};
     const value=await ReaderStatic.capture(row,{...options,store:async(path,data)=>saved.push({path,length:data.length})});
     results.push({name,...value,saved,ms:Math.round(performance.now()-start)});
   }
   await run("text-only",{code,fallbackMarkdown:"fallback"},{textOnly:true});
   await run("compiler-only",{code});
   await run("unknown",{code:'DIL.render(__dil.jsx("FuturePanel",{label:"Recovered future words"}));'});
   await run("svg-event",{code:'DIL.render(__dil.jsx("svg",{width:80,height:40,onload:"while(true){}"},__dil.jsx("text",{x:3,y:20},"Safe SVG")));'});
   await run("broken",{code:"throw Error('private-error-do-not-persist')",fallbackMarkdown:"Fallback retained"});
   await run("loop",{code:"while(true){}",fallbackMarkdown:"Loop fallback"});
   const app={widget_type:"app_block",app_block_id:"demo",title:"Canvas preview",content:
     '<h2>Canvas demo 潮汐</h2><canvas id="plot" width="320" height="100"></canvas><script>const c=document.getElementById("plot").getContext("2d");c.fillStyle="#188879";c.fillRect(0,0,320,100);</script>'};
   const appDil={code:'DIL.render(__dil.jsx("__chatgptClientDefinedWidget",{invocationId:"demo"}))',
     fallbackMarkdown:"App fallback",clientDefinedWidgets:{demo:{refIndex:0}}};
   await run("app",appDil,{refs:[{data:{...app,content:'<h2>Static app 潮汐</h2><div style="background:#188879;height:100px;color:white">Visible result 19</div>'}}]});
   await run("scripted-app",appDil,{refs:[{data:app}]});
   await run("blocked-app",appDil,{refs:[{data:{...app,content:`<p>Remote module required</p><script src="${probeURL}"></script><img src="${probeURL}"><iframe src="${probeURL}"></iframe>`}}]});
   await run("network",{code:`fetch(${JSON.stringify(probeURL)}).catch(()=>{});DIL.render(__dil.jsx("card",{},__dil.jsx("text",{},typeof chrome==="undefined"?"No extension API":"opaque")));`});
   const controller=new AbortController(),start=performance.now(),timer=setTimeout(()=>controller.abort(),80);
   let cancel;
   try{await ReaderStatic.capture({id:"cancel",dil:{code:"while(true){}"}},{signal:controller.signal,store:()=>{throw Error("must not save");}});}
   catch(e){cancel=e.name;}finally{clearTimeout(timer);}
   results.push({name:"cancel",cancel,ms:Math.round(performance.now()-start)});
   return {results,frames:document.querySelectorAll("iframe[data-reader-static]").length};
 },{code,probeURL});
 report.cases=cases;
 const item=name=>cases.results.find(x=>x.name===name);
 check("text-only retains dynamic text without files",item("text-only").assets.length===0&&!item("text-only").missing&&item("text-only").body.includes("9.5"));
 check("compiled-only card recovers text and PNG",item("compiler-only").assets.length===1&&!item("compiler-only").missing);
 check("unknown components preserve words without false complete content",item("unknown").missing&&item("unknown").body.includes("Recovered future words"));
 check("literal SVG event code is removed before UI-thread rasterization",item("svg-event").missing&&item("svg-event").assets.length===1&&item("svg-event").ms<6000);
 check("compiler failure retains fallback as partial",item("broken").missing&&item("broken").body==="Fallback retained");
 check("infinite compiler loop is terminated, not a frozen page",item("loop").missing&&item("loop").ms<6000);
 check("script-free app preserves PNG and searchable text",item("app").assets.length===1&&item("app").body.includes("Static app")&&!item("app").missing);
 check("script-dependent app cannot claim a complete preview",item("scripted-app").missing&&!item("scripted-app").body.includes("getContext"));
 check("blocked app dependencies are not false completeness",item("blocked-app").missing);
 check("sandbox code has neither network egress nor extension APIs",probeRequests===0&&item("network").body.includes("No extension API"));
 check("cancellation releases sandbox before timeout",item("cancel").cancel==="AbortError"&&item("cancel").ms<1500&&cases.frames===0);
 // Exercise the actual offscreen document used by live single/batch/append saves.
 const sw=await worker.worker();
 await sw.evaluate(async()=>{await chrome.offscreen.createDocument({url:"host.html",reasons:["BLOBS","IFRAME_SCRIPTING","WORKERS"],justification:"Synthetic static-capture regression"});});
 const host=await browser.waitForTarget(t=>t.url().endsWith("/host.html")),session=await host.createCDPSession();
 const offscreen=await session.send("Runtime.evaluate",{expression:`(async()=>{const saved=[];const r=await ReaderStatic.capture({id:"offscreen",dil:{code:${JSON.stringify(code)}}},{store:async(p,b)=>saved.push(b.length)});return {...r,saved};})()`,awaitPromise:true,returnByValue:true});
 report.offscreen=offscreen.result.value;check("offscreen host rasterizes without a foreground source tab",offscreen.result.value?.assets?.length===1&&!offscreen.result.value.missing);
 await sw.evaluate(()=>chrome.offscreen.closeDocument());
 // Source-owned native widget: preserve actual canvas without scrolling or execution.
 await page.addScriptTag({url:worker.url().replace(/background\.js$/,"static-dom.js")});
 const native=await page.evaluate(async()=>{
   const container=document.createElement("div");container.innerHTML='<section data-learning-block="true" data-conversation-learning-type="TIDE" style="width:400px;height:160px;background:#e7f5ee"><h2>Native tide 19</h2><canvas width="200" height="50"></canvas></section>';
   document.body.append(container);const block=container.firstChild,ctx=block.querySelector("canvas").getContext("2d");ctx.fillStyle="#188879";ctx.fillRect(0,0,200,50);
   const row={id:"native",role:"assistant",nativeWidgets:[{index:0,kind:"TIDE"}]};
   const source={mounted:()=>[container],idOf:()=>"native",roleOf:()=>"assistant",pending:()=>false,visible:()=>true};
   const before=scrollY,shots=await ReaderStaticDOM.capture(row,source);
   const ambiguous=await ReaderStaticDOM.capture(row,{...source,mounted:()=>[container,container]});
   const png=shots[0].blob?btoa(String.fromCharCode(...new Uint8Array(await shots[0].blob.arrayBuffer()))):null;
   const result={missing:shots[0].missing,bytes:shots[0].blob?.size,text:shots[0].text,png,noScroll:scrollY===before,ambiguous:ambiguous[0].missing};container.remove();return result;
 });
 if(native.png)fs.writeFileSync(path.join(out,"native-widget.png"),Buffer.from(native.png,"base64"));
 delete native.png;report.native=native;
 check("native canvas snapshot uses the verified message, with no scrolling",native.bytes>1000&&!native.missing&&native.noScroll&&native.ambiguous);
 await page.addScriptTag({url:worker.url().replace(/background\.js$/,"source-dom.js")});
 report.recovery=await page.evaluate(async()=>{
   const src=ChatExportSourceDOM,row={id:"verified-answer",role:"assistant",nativeWidgets:[{index:0,kind:"TIDE"}]};
   const timeline=document.createElement("main");timeline.setAttribute("data-app-action-timeline-scroll","");
   const region=document.createElement("div");region.setAttribute("data-thread-find-target","conversation");timeline.append(region);document.body.append(timeline);
   const visual='<section data-learning-block="true" data-conversation-learning-type="TIDE" style="width:210px;height:80px;background:#167a67">Tide gauge 42</section>';
   const read=async(options)=>{const [shot]=await ReaderStaticDOM.capture(row,src,options);return {bytes:shot?.blob?.size||0,missing:shot?.missing,text:shot?.text};};
   const before=scrollY,native={};
   try{
     for(const attr of ["data-response-body","data-dil-message-id","data-chatgpt-selection-message-id"]){
       region.innerHTML=`<div ${attr}="verified-answer">${visual}</div>`;
       native[attr]=await read();
     }
     region.innerHTML=`<div data-response-body="verified-answer"><div data-dil-message-id="other">${visual}</div></div>`;
     native.foreign=await read();
     region.innerHTML=`<div data-response-body="verified-answer" data-message-author-role="user">${visual}</div>`;
     native.wrongRole=await read();
     region.innerHTML=`<div data-response-body="verified-answer">${visual}</div>`.repeat(2);
     native.duplicate=await read();
     const loading=`<div data-response-body="verified-answer"><div data-learning-block="true" data-conversation-learning-type="TIDE" data-learning-block-pending="true"></div></div>`;
     region.innerHTML=loading;
     const owner=region.firstElementChild;
     const ready=setTimeout(()=>{owner.innerHTML=visual;},100);
     try{native.delayed=await read();}finally{clearTimeout(ready);}
     region.innerHTML=loading;
     const controller=new AbortController(),cancel=setTimeout(()=>controller.abort(),60);
     try{await read({signal:controller.signal});native.cancelled=false;}catch(e){native.cancelled=e.name==="AbortError";}finally{clearTimeout(cancel);}
     native.noScroll=scrollY===before;
   }finally{timeline.remove();}
   const app={id:"app-source",contentReferences:[{data:{widget_type:"app_block",title:"Gauge",content:"<p>Static fallback gauge 51</p>"}}],
     dil:{fallbackMarkdown:"Original fallback retained.",clientDefinedWidgets:{g:{refIndex:0}}}};
   async function staticRow(m){
     const stored=[];
     const value=await ReaderStatic.capture(m,{store:async(_name,bytes)=>stored.push(bytes.length)});
     return {files:stored,missing:value.missing,body:value.body};
   }
   const fallbackApp=await staticRow(app);
   const lateError=await staticRow({id:"late-error",dil:{code:'DIL.render(__dil.jsx("card",{},__dil.jsx("text",{},"Rendered gauge 19")));throw Error("unsupported finalizer");',fallbackMarkdown:"Source fallback."}});
   return {native,fallbackApp,lateError};
 });
 const {native:surfaces,fallbackApp,lateError}=report.recovery;
 for(const attr of ["data-response-body","data-dil-message-id","data-chatgpt-selection-message-id"])
   check("mounted widget located by exact "+attr,surfaces[attr].bytes>100&&surfaces[attr].text==="Tide gauge 42"&&!surfaces[attr].missing);
 check("foreign, duplicate and wrong-role widget owners cannot supply a PNG",[surfaces.foreign,surfaces.duplicate,surfaces.wrongRole].every(s=>s.missing&&s.bytes===0));
 check("replaced pending widget is read when ready",surfaces.delayed.bytes>100&&!surfaces.delayed.missing);
 check("native wait cancels without scrolling",surfaces.cancelled&&surfaces.noScroll);
 check("static app survives missing outer program while retaining partial and source fallback",fallbackApp.files[0]>100&&fallbackApp.missing&&fallbackApp.body.includes("gauge 51")&&fallbackApp.body.includes("Original fallback retained."));
 check("usable frame survives unsupported post-render operation",lateError.files[0]>100&&lateError.missing&&lateError.body.includes("Rendered gauge 19")&&lateError.body.includes("Source fallback."));
 if(process.env.READER_APP_LOOP_PROBE==="1"){
   const started=Date.now();let watchdog;
   try{
     report.appLoop=await Promise.race([page.evaluate(async()=>{
       const ctl=new AbortController();setTimeout(()=>ctl.abort(),250);
       try{await ReaderStatic.capture({id:"app-loop",dil:{code:'DIL.render(__dil.jsx("__chatgptClientDefinedWidget",{invocationId:"loop"}))',clientDefinedWidgets:{loop:{refIndex:0}}},
         contentReferences:[{data:{widget_type:"app_block",title:"Loop",content:"<script>while(true){}</script>"}}]},
         {signal:ctl.signal,store:()=>{throw Error("Unexpected image");}});return {cancelled:false};}
       catch(e){return {cancelled:e.name==="AbortError"};}
     }),new Promise((_,reject)=>{watchdog=setTimeout(()=>reject(Error("AppBlock froze its parent renderer")),7000);})]);
     report.appLoop.ms=Date.now()-started;
     check("looping AppBlock cannot block parent cancellation",report.appLoop.cancelled&&report.appLoop.ms<1500);
   }catch(e){browser.process()?.kill();throw e;}finally{clearTimeout(watchdog);}
 }
})().catch(e=>{report.failure=e.stack;process.exitCode=1;}).finally(async()=>{
 await browser?.close();await new Promise(resolve=>probeServer?probeServer.close(resolve):resolve());
 report.probeRequests=probeRequests;
 fs.writeFileSync(path.join(out,"result.json"),JSON.stringify(report,null,2));console.log(out);console.log(JSON.stringify(report,null,2));
});
