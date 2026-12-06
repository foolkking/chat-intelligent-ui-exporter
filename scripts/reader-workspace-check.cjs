// Packaged extension in normal Chromium isolation. Only synthetic local data.
const fs=require("node:fs"),path=require("node:path"),http=require("node:http"),cp=require("node:child_process"),
  assert=require("node:assert/strict"),crypto=require("node:crypto");
const temp=process.env.TEMP,repo=path.resolve(process.env.READER_WORKSPACE_BASELINE||path.join(__dirname,".."));
assert.match(temp||"",/^E:\\chat-reader-temp\\|^C:\\Users\\86182\\Desktop\\wkkk\\/i);
const out=fs.mkdtempSync(path.join(temp,process.env.READER_WORKSPACE_BASELINE?"workspace-before-":"workspace-after-"));
const report={at:new Date().toISOString(),baseline:!!process.env.READER_WORKSPACE_BASELINE,
  boundary:"real packaged extension/Edge; synthetic archive, HTTP and receipts, not real ChatGPT/Reader acceptance",
  checks:[],geometry:[],errors:[],files:{}};
report.locale=process.env.READER_TEST_LOCALE||"zh-CN";
for(const name of ["center.js","center.css","center-projects.js","panel.js","panel-jobs.js"])
  report.files[name]=crypto.createHash("sha256").update(fs.readFileSync(path.join(repo,"reader",name))).digest("hex");
const check=(name,pass)=>report.checks.push({name,pass:!!pass});
const uid=n=>"00000000-0000-4000-8000-"+String(n).padStart(12,"0"),device=uid(1),project=uid(2);
let browser,server;
(async()=>{
  server=http.createServer((req,res)=>{
    res.setHeader("Access-Control-Allow-Origin","*");res.setHeader("Access-Control-Allow-Headers","*");
    if(req.method==="OPTIONS"){res.end();return;}res.setHeader("Content-Type","application/json");
    const p=new URL(req.url,"http://localhost").pathname.replace("/api/extension/v1/","");
    res.end(JSON.stringify(p==="capabilities"?{protocol:1,import_profile:"reader-chat-v1",capture:true,resumable_capture:true,
      catalog_names:true,catalog_details:true}:p==="projects"?[{id:project,name:"合成阅读项目 · Synthetic reading"}]:
      p==="conversations"?{items:[],has_more:false}:{}));
  });
  await new Promise(r=>server.listen(0,"127.0.0.1",r));
  const origin="http://127.0.0.1:"+server.address().port,build=path.join(out,"extension");
  const packed=cp.spawnSync(process.execPath,[path.join(repo,"scripts/package-reader.cjs"),origin,build],{encoding:"utf8"});
  assert.equal(packed.status,0,packed.stderr);
  const {default:puppeteer}=await import("puppeteer-core");
  browser=await puppeteer.launch({executablePath:"C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
    headless:true,pipe:true,userDataDir:path.join(out,"profile"),ignoreDefaultArgs:["--disable-extensions"],
    args:["--disable-extensions-except="+build,"--load-extension="+build,"--no-first-run","--disable-background-networking"]});
  report.browser=await browser.version();
  const target=await browser.waitForTarget(t=>t.type()==="service_worker"),worker=await target.worker(),base=target.url().replace(/background\.js$/,"");
  await worker.evaluate(async({origin,device})=>{
    await ReaderClient.trust;await chrome.storage.local.set({device:{origin,id:device,user:"synthetic-owner",email:"reader@example.test",refresh:"synthetic"},
      destination:{device,project:null}});
    await chrome.storage.session.set({access:{origin,device,token:"synthetic",until:Date.now()+300000}});
  },{origin,device});
  const page=await browser.newPage();page.on("pageerror",e=>report.errors.push(e.message));
  await page.evaluateOnNewDocument(locale=>{
    Object.defineProperty(navigator,"language",{get:()=>locale});
    // This UI test owns its synthetic ledger; host receipt processing has its
    // own contract tests. Opening history must not mutate these fixture jobs.
    const send=chrome.runtime.sendMessage.bind(chrome.runtime);
    chrome.runtime.sendMessage=(m,...args)=>m?.kind==="observe-tasks"?Promise.resolve({ok:true}):send(m,...args);
  },report.locale);
  await page.setViewport({width:375,height:800});
  const source=path.join(out,"conversations.json");
  fs.writeFileSync(source,JSON.stringify(Array.from({length:150},(_,i)=>({id:"synthetic-"+i,title:`研究记录 ${i} · 长标题与阅读资料`,
    project_id:"project-"+Math.floor(i/50),current_node:"a",mapping:{
      q:{parent:null,children:["a"],message:{id:"q"+i,author:{role:"user"},content:{content_type:"text",parts:["Question"]}}},
      a:{parent:"q",children:[],message:{id:"a"+i,author:{role:"assistant"},content:{content_type:"text",parts:["Answer"]}}}
    }}))));
  await page.goto(base+"center.html");
  await (await page.$("#source-file")).uploadFile(source);
  await page.waitForFunction(()=>!document.querySelector("#selection-step").hidden);
  await page.click('#project-groups li[data-group=""] input');
  await page.waitForFunction(()=>document.querySelectorAll("#target-mappings select").length===3);
  for(let i=0;i<3;i++)await page.select("#mapping-"+i,project);
  await page.waitForFunction(()=>!document.querySelector("#confirm-import").disabled);
  for(const width of [320,375,960])for(const theme of ["light","dark"]){
    await page.setViewport({width,height:800});await page.emulateMediaFeatures([{name:"prefers-color-scheme",value:theme}]);
    await page.waitForFunction(()=>document.querySelector(".catalogue-layout").dataset.wide===String(matchMedia("(min-width:661px)").matches));
    const g=await page.evaluate(()=>{
      const rect=id=>document.getElementById(id).getBoundingClientRect(),list=rect("source-rows"),action=rect("confirm-import"),
        next=rect("source-more"),projectList=rect("project-groups");
      return {width:innerWidth,theme:matchMedia("(prefers-color-scheme:dark)").matches?"dark":"light",
        listHeight:list.height,listTop:list.top,targetHeight:rect("target-step").height,
        projectSelectVisible:rect("source-group").height>0,actionVisible:action.top>=0&&action.bottom<=innerHeight,
        duplicateCreateButtons:[...document.querySelectorAll('.mapping-target>button')].filter(b=>b.getBoundingClientRect().height>0).length,
        paginationVisible:next.top>=0&&next.bottom<=innerHeight&&(innerWidth>660||next.bottom<=projectList.bottom),
        overflow:document.documentElement.scrollWidth>innerWidth};
    });report.geometry.push(g);
    check(`${width} ${theme} primary action and no horizontal overflow`,g.actionVisible&&!g.overflow);
    check(`${width} ${theme} no duplicate project navigation`,!g.projectSelectVisible);
    check(`${width} ${theme} conversation pagination is not clipped by projects`,g.paginationVisible);
    check(`${width} ${theme} mapped rows have no redundant create buttons`,g.duplicateCreateButtons===0);
    await page.screenshot({path:path.join(out,`import-${width}-${theme}.png`)});
  }
  await page.setViewport({width:375,height:800});
  await page.$eval("#source-rows",e=>e.scrollTop=e.scrollHeight);
  await page.click("#source-more");
  await page.waitForFunction(()=>document.querySelector("#source-rows li")?.dataset.id==="synthetic-50");
  check("next source page starts at the top",await page.$eval("#source-rows",e=>e.scrollTop===0));
  check("paging retains all 150 choices",await page.$eval("#selected-count",e=>e.textContent.includes("150")));
  await page.$eval("#source-rows",e=>e.scrollTop=e.scrollHeight);
  await page.$eval("#chat-query",e=>{e.dispatchEvent(new CompositionEvent("compositionstart"));e.value="never";
    e.dispatchEvent(new InputEvent("input",{isComposing:true}));});
  check("IME composition does not clear or rebuild results",await page.$eval("#source-rows",e=>e.children.length===50));
  await page.$eval("#chat-query",e=>{e.value="研究记录 100";e.dispatchEvent(new CompositionEvent("compositionend"));e.dispatchEvent(new InputEvent("input"));});
  await page.waitForFunction(()=>document.querySelector("#source-rows li")?.dataset.id==="synthetic-100");
  check("committed search preserves choices and shows its result",await page.$eval("#source-rows",e=>e.children.length===1)&&
    await page.$eval("#selected-count",e=>e.textContent.includes("150")));
  const jobs=[{key:uid(3),device,phase:"review",active:false,mode:"save",changedAt:20,
    review:{receipt:"a".repeat(64),action:"conflict",reason:"other_source_record",partial:false,live_share:false,
      targets:[{id:uid(5),title:"合成副本 · 请确认追加目标",proof:"b".repeat(64)}]}},
    {key:uid(4),device,phase:"uploading",active:true,changedAt:10,stats:{bytesSent:10}}];
  await worker.evaluate(async jobs=>chrome.storage.local.set({jobs}),jobs);
  await page.goto(base+"panel.html");await page.waitForFunction(()=>!document.querySelector("#library").hidden);
  await page.click("#settings-label");await page.click("#history-link");
  await page.click(`#past [data-key="${uid(3)}"] summary`);
  await page.$eval("#past select",e=>e.focus());await page.keyboard.press("ArrowDown");await page.keyboard.press("Enter");
  await page.evaluate(()=>{globalThis.__choice=document.querySelector("#past select");});
  jobs[1].stats.bytesSent=99;await worker.evaluate(async jobs=>chrome.storage.local.set({jobs}),jobs);
  await page.waitForFunction(()=>{
    const snapshot=JSON.parse(document.querySelector("#past")._signature),items=Array.isArray(snapshot[0])?snapshot[0]:snapshot;
    return items[1].stats.bytesSent===99;
  });
  check("sibling progress preserves actual selected control and keyboard focus",await page.evaluate(()=>
    __choice===document.querySelector("#past select")&&__choice===document.activeElement&&!!__choice.value));
  await page.screenshot({path:path.join(out,"history-progress.png")});
  jobs[0].review.receipt="c".repeat(64);await worker.evaluate(async jobs=>chrome.storage.local.set({jobs}),jobs);
  await page.waitForFunction(()=>document.querySelector("#past select")!==__choice);
  check("new receipt invalidates the old choice",await page.$eval("#past select",e=>e.value===""));
  check("runtime has no page errors",report.errors.length===0);
})().catch(e=>{report.fatal={message:e.message,stack:e.stack};}).finally(async()=>{
  if(browser)await browser.close();if(server)await new Promise(r=>server.close(r));
  fs.writeFileSync(path.join(out,"report.json"),JSON.stringify(report,null,2));
  console.log(JSON.stringify({out,checks:report.checks,fatal:report.fatal},null,2));
  if(report.fatal||report.checks.some(c=>!c.pass))process.exitCode=1;
});
