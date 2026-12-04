const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),os=require("node:os"),cp=require("node:child_process");
require("../reader/static-capture.js");
const Fast=require("../extension/fast-text.js");
const pixel=()=>Uint8Array.from(Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jPdsAAAAASUVORK5CYII=","base64")).buffer;
const row={id:"synthetic-card",dil:{code:"secret-program",fallbackMarkdown:"Safe fallback",constants:{value:17},privateUnknown:"not-an-input"},contentReferences:[]};
const render=async()=>({parts:[{kind:"card",md:"Value **17**",png:pixel()}],missing:false});
test("static save retains PNG and searchable text, not compiled input; stable paths do not depend on canvas bytes",async()=>{
 const saved=[];const result=await ReaderStatic.capture(row,{store:async(p,b)=>saved.push([p,b]),render:async(input,options)=>{
   assert(!("privateUnknown" in input));assert(!("fallbackMarkdown" in input));assert.equal(options.textOnly,false);return render();}});
 assert.equal(result.missing,false);assert.equal(saved.length,1);assert.equal(result.bytes,saved[0][1].byteLength);
 assert.deepEqual(result.assets,result.images);assert.match(result.body,/!\[Interactive card\]\(assets\/[a-f0-9]{20}-interaction-1\.png\)/);
 assert.match(result.body,/Value \*\*17\*\*/);assert.doesNotMatch(result.body,/secret-program|model_dil/);
 assert.deepEqual((await ReaderStatic.capture(row,{store:async()=>{},render})).assets,result.assets);
});
test("ordinary navigation/text rows do not invoke the static renderer",async()=>{
 assert.equal(await ReaderStatic.capture({id:"plain"},{render:()=>{throw Error("must not run");}}),null);
});
test("a failed renderer preserves fallback and signals an incomplete interaction",async()=>{
 const result=await ReaderStatic.capture(row,{render:async()=>{throw Error("bad compiled code");},store:()=>assert.fail()});
 assert.equal(result.body,"Safe fallback");assert(result.missing);assert.deepEqual(result.assets,[]);
});
test("text-only captures keep recovered dynamic text without requiring a PNG",async()=>{
 const result=await ReaderStatic.capture(row,{textOnly:true,render:async(_,opts)=>{
   assert(opts.textOnly);return {parts:[{kind:"card",md:"Computed value 17"}],missing:false};},store:()=>assert.fail()});
 assert.equal(result.body,"Computed value 17");assert.equal(result.missing,false);assert.equal(result.bytes,0);
});
test("invalid/oversized PNG does not become an asset or a false success",async()=>{
 const tooLarge=pixel();new DataView(tooLarge).setUint32(16,100000);
 for(const png of [new ArrayBuffer(3),tooLarge]){
   const result=await ReaderStatic.capture(row,{render:async()=>({parts:[{kind:"card",md:"Preserved",png}]}),store:()=>assert.fail()});
   assert(result.missing);assert.match(result.body,/Preserved/);assert.deepEqual(result.assets,[]);
 }
});
test("failed OPFS writes and branch cancellation are not swallowed as render fallbacks",async()=>{
 await assert.rejects(ReaderStatic.capture(row,{render,store:async()=>{throw Object.assign(Error("quota"),{name:"QuotaExceededError"});}}),{name:"QuotaExceededError"});
 const controller=new AbortController();
 await assert.rejects(ReaderStatic.capture(row,{signal:controller.signal,render:async()=>{controller.abort();return render();},store:()=>assert.fail()}),{name:"AbortError"});
 let changed=false;
 await assert.rejects(ReaderStatic.capture(row,{check:()=>{if(changed)throw Error("branch-changed");},
   render:async()=>{changed=true;throw Error("render-failed");},store:()=>assert.fail()}),/branch-changed/);
});
test("compiler-only messages remain in the full and lightweight source indexes",()=>{
 const message={id:"compiled-only",author:{role:"assistant"},content:{content_type:"text",parts:[]},metadata:{model_dil_v2:{code:"DIL.render('visible')"}}};
 const parsed=Fast.records([message]);assert.equal(parsed.messages.length,1);assert.equal(parsed.messages[0].id,message.id);
 assert.equal(parsed.messages[0].dil.code,message.metadata.model_dil_v2.code);
 assert.equal(Fast.navigationHint(message),undefined); // ambiguous falls back to the canonical converter
});
test("private package includes a non-web-accessible, no-network opaque sandbox, without broadening privileges",()=>{
 const out=path.join(fs.mkdtempSync(path.join(os.tmpdir(),"reader-static-contract-")),"extension");
 const p=cp.spawnSync(process.execPath,[path.join(__dirname,"../scripts/package-reader.cjs"),"https://reader.example.test",out],{encoding:"utf8"});
 assert.equal(p.status,0,p.stderr);
 const m=JSON.parse(fs.readFileSync(path.join(out,"manifest.json")));
 assert.deepEqual(m.sandbox.pages,["static-sandbox.html"]);
 assert.match(m.content_security_policy.sandbox,/connect-src 'none'/);
 assert.match(m.content_security_policy.sandbox,/sandbox allow-scripts;/);
 assert(!m.content_security_policy.sandbox.includes("allow-same-origin"));
 assert(!m.content_security_policy.extension_pages.includes("unsafe-eval"));
 assert.deepEqual(m.web_accessible_resources[0].resources,["frame.html"]);
 assert(!m.content_scripts.flatMap(s=>s.js).some(s=>/static-capture|static-sandbox|dil-render/.test(s)));
 for(const file of ["static-capture.js","static-sandbox.html","static-sandbox.js","dil-render.js"])assert(fs.existsSync(path.join(out,file)));
});
test("real live-save/append wire stages the selected PNG, binds it to its message and measures bytes once",async()=>{
 const {capture}=require("./support/reader-wire.cjs"),fflate=require("../reader/vendor/fflate-0.8.3.js");
 for(const excerptCount of [0,2]){
   let calls=0;
   const run=await capture({image:false,text:"Question",excerptCount,hostExtended:true,card:row.dil,
     renderStatic:async(m,options)=>{calls++;return ReaderStatic.capture(m,{...options,render});}});
   const files=fflate.unzipSync(run.bytes),manifest=JSON.parse(Buffer.from(files["manifest.json"]));
   const index=Buffer.from(files["reader/source.jsonl"]).toString().trim().split("\n").map(JSON.parse);
   assert.equal(calls,1);assert.equal(manifest.partial,false);assert.equal(manifest.assets.length,1);
   assert.deepEqual(index[0].assets,[]);assert.equal(index[1].assets.length,1);
   assert.deepEqual(Buffer.from(files[index[1].assets[0]]),Buffer.from(pixel()));
   assert.equal(run.jobs[0].stats.assetBytes,Buffer.from(pixel()).byteLength);
   assert.equal(run.jobs[0].stats.filesSucceeded,1);assert.equal(run.trace.filter(x=>x==="static").length,1);
   assert.doesNotMatch(Buffer.from(files["conversation.md"]).toString(),/secret-program/);
 }
});
test("live text-only and failed capture finish coherently without silent missing pictures",async()=>{
 const {capture}=require("./support/reader-wire.cjs"),fflate=require("../reader/vendor/fflate-0.8.3.js");
 for(const mode of ["text-only","failure"]){
   const run=await capture({image:false,text:"Question",card:row.dil,textOnly:mode==="text-only",
     renderStatic:(m,options)=>ReaderStatic.capture(m,{...options,render:mode==="failure"?async()=>{throw Error("raster");}:render})});
   assert.equal(run.finish.partial,mode==="failure");
   assert.equal(run.finish.losses.interactions,mode==="failure"?1:0);
   const files=fflate.unzipSync(run.bytes);assert(!Object.keys(files).some(p=>p.endsWith(".png")));
 }
});
test("multi-megabyte card compiler input crosses the real runtime wire in bounded chunks, never as an archive member",async()=>{
 const {capture}=require("./support/reader-wire.cjs"),code="Compiled 🪐\n".repeat(220000),body="Recovered 潮汐 🪐\n".repeat(180000);
 const run=await capture({image:false,text:"Question",card:{...row.dil,code},
   renderStatic:async(m,options)=>{assert.equal(m.dil.code,code);return ReaderStatic.capture(m,{...options,render:async()=>({parts:[{kind:"md",md:body}]})});}});
 assert(run.trace.filter(op=>op==="static-data").length>30);assert.equal(run.trace.filter(op=>op==="static").length,1);
 const files=require("../reader/vendor/fflate-0.8.3.js").unzipSync(run.bytes);
 assert.deepEqual(Object.keys(files).filter(p=>!p.endsWith(".png")).sort(),["conversation.md","manifest.json","reader/source.jsonl"]);
 assert(Buffer.from(files["conversation.md"]).toString().includes(body.trim()));
});
test("native visualizations retain explicit identity and description rather than vanishing with a private marker",()=>{
 const ref={category:"learning_block",matched_text:"\uE200viz\uE201",data:{matched_type:"TIDE",content_type:"canonical_formula",content:"h=1"}};
 const m={id:"native",author:{role:"assistant"},content:{content_type:"text",parts:[ref.matched_text]},metadata:{content_references:[ref]}};
 const result=Fast.records([m]).messages[0];assert.match(result.md,/TIDE/);assert.match(result.md,/h=1/);
 assert.deepEqual(result.nativeWidgets,[{index:0,kind:"TIDE"}]);
});
test("source cancellation interrupts the in-flight static host operation instead of waiting for its deadline",async()=>{
 const {capture}=require("./support/reader-wire.cjs");let cancelled=false;
 await assert.rejects(capture({image:false,text:"Question",card:row.dil,cancelDuringStatic:true,
   renderStatic:async(m,{signal})=>new Promise((resolve,reject)=>{
     signal.addEventListener("abort",()=>{cancelled=true;reject(signal.reason);},{once:true});
   })}),/cancelled|closed|interrupted/i);
 assert(cancelled);
});
