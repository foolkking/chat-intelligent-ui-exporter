// Actual extension panel scripts, synthetic HTTP and DOM. Not a rendering test.
const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const {JSDOM}=require("jsdom");
const dir=path.join(__dirname,"../reader"),pid="00000000-0000-4000-8000-000000000001";
async function settle(check){for(let i=0;i<80;i++){if(check())return;await new Promise(r=>setTimeout(r,5));}assert.ok(check());}
async function fixture(account={}){
  const dom=new JSDOM(fs.readFileSync(path.join(dir,"panel.html"),"utf8"),{url:"https://extension.example.test/panel.html",runScripts:"outside-only",pretendToBeVisual:true}),w=dom.window;
  const device={id:"device",user:"synthetic-user",name:"Test",origin:"https://reader.example.test",...account};
  const saved={device,destination:{device:"device",project:null}};
  const items=[{id:"00000000-0000-4000-8000-000000000002",title:"Example",project_id:pid,project_name:pid}];
  const storage={async get(keys){return Object.fromEntries((Array.isArray(keys)?keys:[keys]).map(k=>[k,saved[k]]));},async set(p){Object.assign(saved,p);},async remove(k){delete saved[k];}};
  w.READER_ORIGIN=device.origin; w.setInterval=()=>0;
  const matches=w.Element.prototype.matches;
  w.Element.prototype.matches=function(s){return s===":popover-open"?false:matches.call(this,s);};
  w.HTMLDialogElement.prototype.showModal=function(){this.open=true;};
  w.HTMLDialogElement.prototype.close=function(){this.open=false;};
  const requests=[];
  w.ReaderClient={trust:Promise.resolve(),request:async(d,p)=>{
    requests.push(p);
    return {json:async()=>p==="capabilities"?{capture:true,catalog_names:true,context_settings:true}:
      p==="projects"?[{id:pid,name:pid}]:p==="context/options"?{attachments:"include",continuation:"auto"}:{items,has_more:false}};
  }};
  let onChanged;
  w.chrome={runtime:{getURL:f=>"chrome-extension://test/"+f,sendMessage:async()=>({ok:true})},
    storage:{local:storage,onChanged:{addListener(listener){onChanged=listener;}}}};
  w.eval(["routes.js","glyphs.js","progress.js","panel-export.js","panel-jobs.js","panel.js"]
    .map(n=>fs.readFileSync(path.join(dir,n),"utf8")).join("\n"));
  try{await settle(()=>w.document.querySelector("#rows").children.length===1);}
  catch(e){const message=w.document.querySelector("#boot-status").textContent+" "+w.document.querySelector("#status").textContent;w.close();throw Error(message,{cause:e});}
  return {w,items,saved,requests,changed:(...args)=>onChanged(...args),close:()=>w.close()};
}
test("settings show only the verified email; same-device grant refresh updates it without losing the current form",async()=>{
  const f=await fixture({name:"Administrator",email:"reader@example.test"});try{
    const d=f.w.document;assert.equal(d.querySelector("#identity").textContent,"reader@example.test");
    assert.equal(d.querySelector("#settings-instance").textContent,"reader.example.test");
    d.querySelector("#text-only").checked=true;
    f.changed({device:{newValue:{...f.saved.device,email:"renamed@example.test"}}},"local");
    assert.equal(d.querySelector("#identity").textContent,"renamed@example.test");
    assert.equal(d.querySelector("#text-only").checked,true);
    assert.ok(d.querySelector("#auth-action").closest(".settings-group").contains(d.querySelector("#disconnect")));
  }finally{f.close();}
});
test("an old server without email does not present an email-shaped display name as verified identity",async()=>{
  const f=await fixture({name:"arbitrary@example.test"});try{
    assert.equal(f.w.document.querySelector("#identity").textContent,"Connected");
  }finally{f.close();}
});
test("library and settings display a missing project name without treating it as unclassified or exposing its ID",async()=>{
  const f=await fixture();try{
    const d=f.w.document;
    assert.match(d.querySelector("#rows .project").textContent,/name unavailable/);
    for(const id of ["filter","target"]){
      const o=[...d.getElementById(id).options].find(x=>x.value===pid);
      assert.ok(o);assert.match(o.textContent,/Unnamed project/);assert.ok(!o.textContent.includes(pid));
    }
    d.querySelector("#settings-label").onclick();await settle(()=>!d.querySelector("#ai-options").hidden);
    assert.equal(d.querySelector("#ai-options").tagName,"DETAILS");assert.equal(d.querySelector("#ai-options").open,false);
    assert.equal(d.querySelector("#ai-heading").tagName,"SUMMARY");
    assert.ok(!d.querySelector("#settings").textContent.includes(pid));
  }finally{f.close();}
});
test("the explicit project filter removes repeated row metadata but retains unavailable-project warnings",async()=>{
  const f=await fixture();try{
    const d=f.w.document,filter=d.querySelector("#filter");filter.value=pid;filter.onchange();
    await settle(()=>d.querySelector("#rows li")&&!d.querySelector("#rows .project"));
    assert.ok(f.requests.some(p=>p.includes("project_id="+pid)));
    f.items[0].project_unavailable=true;filter.onchange();
    await settle(()=>d.querySelector("#rows .project")?.textContent==="Project unavailable");
    filter.value="";filter.onchange();
    await settle(()=>d.querySelector("#rows .project")?.textContent==="Project unavailable");
  }finally{f.close();}
});
test("failed and cancelled imports go to history without a permanent diagnostic card, and history is observation-only",async()=>{
  const f=await fixture();try{
    const {w,saved}=f,d=w.document,calls=[];
    saved.jobs=[{key:"synthetic",device:"device",phase:"attention",active:false,
      diagnostic:{category:"server",stage:"commit",code:"TASK_FAILED",recovery:"system_support",message:"PRIVATE_ERROR"}}];
    w.chrome.runtime.sendMessage=async m=>{calls.push(m);return {ok:true};};
    await d.querySelector("#history-link").onclick();
    assert.equal(d.querySelector("#jobs").children.length,0);
    assert.match(d.querySelector("#past").textContent,/Last import did not finish.*Choose source again/);
    assert.doesNotMatch(d.body.textContent,/Copy diagnostics|processing diagnostics|TASK_FAILED|PRIVATE_ERROR|system_support/);
    assert.deepEqual(calls.map(m=>m.kind),["observe-tasks"]);
    saved.jobs[0].phase="cancelled";await w.eval("renderJobs(true)");
    assert.match(d.querySelector("#past").textContent,/Last import cancelled/);assert.equal(d.querySelector("#jobs").children.length,0);
    assert.doesNotMatch(w.eval('problem(Error("PRIVATE_CONNECTION_STRING"))'),/PRIVATE/);
  }finally{f.close();}
});

test('only the newest actionable state appears; polling does not reorder history and resolution removes its notice',async()=>{
 const f=await fixture();try{const {w,saved}=f,d=w.document;const a={key:'a',device:'device',phase:'reconnect',active:false,changedAt:90},b={key:'b',device:'device',phase:'reconnect',active:false,changedAt:40};saved.jobs=[a,b];
 await w.eval('renderJobs(true)');assert.equal(d.querySelector('#jobs details').dataset.key,'a');assert.deepEqual([...d.querySelectorAll('#past details')].map(x=>x.dataset.key),['a','b']);
 assert.equal(w.ReaderProgress.stateTime(a,{percent:99,nextCheckAt:12345},200),90);assert.equal(w.ReaderProgress.stateTime(a,{phase:'done'},200),200);
 a.phase='done';a.changedAt=200;await w.eval('renderJobs(true)');assert.equal(d.querySelector('#jobs details').dataset.key,'b');b.phase='cancelled';await w.eval('renderJobs(true)');assert.equal(d.querySelector('#jobs').children.length,0);
 }finally{f.close();}});
