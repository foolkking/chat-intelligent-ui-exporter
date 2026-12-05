// Actual packaged extension pages and Chromium. Synthetic API/account/archive;
// no real Reader grant or ChatGPT session. Baseline mode observes the same tasks.
const fs=require("node:fs"),path=require("node:path"),http=require("node:http"),
  cp=require("node:child_process"),assert=require("node:assert/strict"),crypto=require("node:crypto");
const temp=process.env.TEMP;
assert.match(temp||"",/^E:\\chat-reader-temp\\|^C:\\Users\\86182\\Desktop\\wkkk\\/i);
const repo=path.resolve(process.env.READER_LAYOUT_BASELINE||path.join(__dirname,"..")),baseline=!!process.env.READER_LAYOUT_BASELINE;
const out=fs.mkdtempSync(path.join(temp,baseline?"layout-before-":"layout-after-"));
const report={at:new Date().toISOString(),baseline,checks:[],geometry:[],errors:[],source:{},
  boundary:"real unpacked extension; synthetic HTTP, local archive and authorization only"};
for(const name of ["panel.html","panel.css","panel.js","client.js","center.html","center.css","center.js"])
  report.source[name]=crypto.createHash("sha256").update(fs.readFileSync(path.join(repo,"reader",name))).digest("hex");
const device="00000000-0000-4000-8000-000000000011",project="00000000-0000-4000-8000-000000000010";
const email="long.reader.account.for.layout@example.test";
let browser,server,failed=false;
const check=(name,condition)=>{report.checks.push({name,pass:!!condition});assert(condition,name);};
(async()=>{
  server=http.createServer((req,res)=>{
    res.setHeader("Access-Control-Allow-Origin","*");res.setHeader("Access-Control-Allow-Headers","*");
    if(req.method==="OPTIONS"){res.end();return;}
    res.setHeader("Content-Type","application/json");
    if(failed){res.statusCode=503;res.end("{}");return;}
    const url=new URL(req.url,"http://localhost"),p=url.pathname.replace("/api/extension/v1/","");
    res.end(JSON.stringify(p==="capabilities"?{protocol:1,import_profile:"reader-chat-v1",capture:true,resumable_capture:true,catalog_names:true,catalog_details:true,context_settings:true}:
      p==="projects"?[{id:project,name:"阅读与研究 · Research notes"}]:p==="context/options"?{attachments:"include",continuation:"auto"}:
      p==="conversations"?{items:[],has_more:false}:{}));
  });
  await new Promise(r=>server.listen(0,"127.0.0.1",r));
  const origin="http://127.0.0.1:"+server.address().port,build=path.join(out,"extension");
  const pack=cp.spawnSync(process.execPath,[path.join(repo,"scripts/package-reader.cjs"),origin,build],{encoding:"utf8"});
  assert.equal(pack.status,0,pack.stderr);
  const {default:puppeteer}=await import("puppeteer-core");
  browser=await puppeteer.launch({executablePath:"C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
    headless:true,pipe:true,userDataDir:path.join(out,"profile"),ignoreDefaultArgs:["--disable-extensions"],
    args:["--disable-extensions-except="+build,"--load-extension="+build,"--no-first-run","--disable-background-networking"]});
  report.browser=await browser.version();
  const target=await browser.waitForTarget(t=>t.type()==="service_worker"),worker=await target.worker();
  const base=target.url().replace(/background\.js$/,"");
  await worker.evaluate(async({origin,device,email})=>{
    await ReaderClient.trust;
    await chrome.storage.local.set({device:{origin,id:device,user:"synthetic-owner",name:"Administrator",email,refresh:"synthetic-refresh"},
      destination:{device,project:null}});
    await chrome.storage.session.set({access:{origin,device,token:"synthetic-access",until:Date.now()+300000}});
  },{origin,device,email});
  const page=await browser.newPage();page.on("pageerror",e=>report.errors.push(e.message));
  await page.evaluateOnNewDocument(()=>Object.defineProperty(navigator,"language",{get:()=>"zh-CN"}));
  await page.goto(base+"panel.html");
  await page.waitForFunction(()=>!document.querySelector("#library").hidden);
  await page.click("#settings-label");
  if(!baseline)check("only email in account identity",await page.$eval("#identity",e=>e.textContent)===email);
  for(const width of [320,375,960])for(const theme of ["light","dark"]){
    await page.setViewport({width,height:800});
    await page.emulateMediaFeatures([{name:"prefers-color-scheme",value:theme}]);
    const geometry=await page.evaluate(()=>{
      const dialog=document.querySelector("#settings"),r=dialog.getBoundingClientRect();
      return {width:innerWidth,theme:matchMedia("(prefers-color-scheme:dark)").matches?"dark":"light",surface:"settings",
        top:r.top,bottom:r.bottom,scroll:dialog.scrollHeight,height:dialog.clientHeight,
        fits:r.left>=0&&r.right<=innerWidth&&dialog.scrollWidth<=dialog.clientWidth};
    });
    report.geometry.push(geometry);check(`${width} ${theme} settings no horizontal clipping`,geometry.fits);
    await page.screenshot({path:path.join(out,`settings-${width}-${theme}.png`)});
  }
  await page.keyboard.press("Escape");
  check("settings close restores its opener",await page.$eval("#settings-label",e=>e===document.activeElement));
  if(!baseline){
    await page.evaluate(()=>{
      const box=taskBox({key:"synthetic-choice",phase:"review",active:false,mode:"save",review:{
        action:"conflict",reason:"other_source_record",receipt:"a".repeat(64),partial:false,live_share:false,
        targets:[{id:"00000000-0000-4000-8000-000000000021",title:"研究记录 · 保留的原件 · "+ "很长的标题".repeat(12),messages:155,proof:"b".repeat(64)},
          {id:"00000000-0000-4000-8000-000000000022",title:"研究记录 · 另存的副本",messages:153,proof:"c".repeat(64)}]}});
      box.open=true;document.querySelector("#jobs").replaceChildren(box);
    });
    check("ambiguous target is not preselected",await page.$eval(".source-update-target select",e=>e.value===""));
    check("update disabled until a choice",await page.$$eval("#jobs button",xs=>xs.find(e=>e.textContent==="追加更新").disabled));
    for(const width of [320,375,960])for(const theme of ["light","dark"]){
      await page.setViewport({width,height:800});await page.emulateMediaFeatures([{name:"prefers-color-scheme",value:theme}]);
      check(`${width} ${theme} target selector fits`,await page.$eval(".source-update-target select",e=>{
        const r=e.getBoundingClientRect();return r.width>0&&r.left>=0&&r.right<=innerWidth&&document.documentElement.scrollWidth<=innerWidth;
      }));
      await page.screenshot({path:path.join(out,`update-target-${width}-${theme}.png`)});
    }
    await page.$eval(".source-update-target select",e=>e.focus());await page.keyboard.press("ArrowDown");await page.keyboard.press("Enter");
    check("target selection accessible by keyboard",await page.$$eval("#jobs button",xs=>!xs.find(e=>e.textContent==="追加更新").disabled));
  }
  const rows=Array.from({length:100},(_,i)=>({id:"synthetic-"+i,title:`研究记录 ${i} · 可核对的长标题与下一步阅读资料`,
    project_id:"project-"+Math.floor(i/25),current_node:"a",mapping:{
      q:{parent:null,children:["a"],message:{id:"q"+i,author:{role:"user"},content:{content_type:"text",parts:["Question"]}}},
      a:{parent:"q",children:[],message:{id:"a"+i,author:{role:"assistant"},content:{content_type:"text",parts:["Answer"]}}}}}));
  const file=path.join(out,"conversations.json");fs.writeFileSync(file,JSON.stringify(rows));
  await page.setViewport({width:960,height:850});await page.goto(base+"center.html");
  await (await page.$("#source-file")).uploadFile(file);
  await page.waitForFunction(()=>!document.querySelector("#selection-step").hidden);
  await page.click('#project-groups li[data-group=""] input');
  await page.waitForFunction(()=>document.querySelectorAll("#target-mappings select").length===4);
  for(let i=0;i<4;i++)await page.select(`#mapping-${i}`,project);
  await page.waitForFunction(()=>!document.querySelector("#confirm-import").disabled);
  for(const width of [320,375,960])for(const theme of ["light","dark"]){
    await page.setViewport({width,height:800});await page.emulateMediaFeatures([{name:"prefers-color-scheme",value:theme}]);
    const g=await page.evaluate(()=>{
      const list=document.querySelector("#source-rows"),catalogue=document.querySelector("#selection-step").getBoundingClientRect(),
        action=document.querySelector("#confirm-import").getBoundingClientRect(),target=document.querySelector("#target-step").getBoundingClientRect();
      return {surface:"import",width:innerWidth,theme:matchMedia("(prefers-color-scheme:dark)").matches?"dark":"light",
        catalogueHeight:catalogue.height,listHeight:list.clientHeight,targetHeight:target.height,actionTop:action.top,actionBottom:action.bottom,
        actionVisible:action.top>=0&&action.bottom<=innerHeight,overflow:document.documentElement.scrollWidth>innerWidth};
    });
    report.geometry.push(g);
    check(`${width} ${theme} import no document overflow`,!g.overflow);
    if(!baseline)check(`${width} ${theme} import button remains visible with 4 mappings`,g.actionVisible);
    await page.screenshot({path:path.join(out,`import-${width}-${theme}.png`)});
  }
  if(!baseline){
    await page.$eval("#confirm-import",e=>e.focus());check("import action keyboard reachable",await page.$eval("#confirm-import",e=>document.activeElement===e));
    await page.click("#destination-options-label");
    check("secondary project actions remain accessible",await page.$eval("#destination-options",e=>e.open&&!!e.querySelector("#clear-map")));
    check("task list still opt-in",await page.$eval("#tasks-step",e=>e.hidden));
    await page.setViewport({width:375,height:480});
    await page.$eval("#confirm-import",e=>e.scrollIntoView({block:"center"}));
    check("short window can scroll to the primary action",await page.$eval("#confirm-import",e=>{
      const r=e.getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight;
    }));
    await page.screenshot({path:path.join(out,"import-short-window.png")});
  }
  failed=true;await page.goto(base+"panel.html");
  await page.waitForFunction(()=>!document.querySelector("#boot-retry").hidden);await page.click("#settings-label");
  check("temporary network failure retains reconnect and disconnect",await page.$eval("#disconnect",e=>!e.hidden)&&await page.$eval("#auth-action",e=>!!e.textContent));
  await page.screenshot({path:path.join(out,"settings-offline.png")});
  failed=false;await worker.evaluate(async()=>chrome.storage.local.remove("device"));
  await page.waitForFunction(()=>!document.querySelector("#connect").hidden);
  check("not connected still offers login",await page.$eval("#connect",e=>!!e.textContent));
  check("no browser script errors",report.errors.length===0);
})().catch(e=>{report.fatal={message:e.message,stack:e.stack};process.exitCode=1;}).finally(async()=>{
  if(browser)await browser.close();if(server)await new Promise(r=>server.close(r));
  fs.writeFileSync(path.join(out,"report.json"),JSON.stringify(report,null,2));console.log(JSON.stringify({out,checks:report.checks,fatal:report.fatal},null,2));
});
