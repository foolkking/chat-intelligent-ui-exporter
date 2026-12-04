// Real browser, synthetic virtual transcript. No personal account or credentials.
const fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
assert.match(process.env.TEMP||'',/^E:\\chat-reader-temp\\|^C:\\Users\\86182\\Desktop\\wkkk\\/i);
const repo=path.resolve(process.env.READER_STATIC_BASELINE||path.join(__dirname,'..'));
const out=fs.mkdtempSync(path.join(process.env.TEMP,process.env.READER_STATIC_BASELINE?'native-before-':'native-after-'));
const report={at:new Date().toISOString(),repo,checks:[],boundary:'Real Chromium with synthetic virtualization; not ChatGPT account acceptance'};
const check=(name,ok)=>{report.checks.push({name,pass:!!ok});assert(ok,name);};
let browser;
(async()=>{
 const build=path.join(out,'extension');
 const built=cp.spawnSync(process.execPath,[path.join(repo,'scripts/package-reader.cjs'),'https://reader.example.test',build],{encoding:'utf8'});assert.equal(built.status,0,built.stderr);
 const {default:puppeteer}=await import(pathToFileURL(require.resolve('puppeteer-core')));
 browser=await puppeteer.launch({executablePath:process.env.READER_BROWSER||'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
   headless:true,pipe:true,userDataDir:path.join(out,'profile'),ignoreDefaultArgs:['--disable-extensions'],
   args:['--disable-extensions-except='+build,'--load-extension='+build,'--no-first-run','--disable-background-networking']});
 report.browser=await browser.version();
 const worker=await browser.waitForTarget(t=>t.type()==='service_worker'),page=await browser.newPage();
 await page.goto(worker.url().replace(/background\.js$/,'center.html'));
 for(const file of ['source-dom.js','page-index.js','static-dom.js'])await page.addScriptTag({url:worker.url().replace(/background\.js$/,file)});
 const fixture=async(mode='remote')=>page.evaluate(mode=>{
   document.body.innerHTML='<main tabindex="0" data-app-action-timeline-scroll style="height:260px;width:600px;overflow:auto;scroll-behavior:auto"><div data-thread-find-target="conversation" data-current-node-id="branch-a">'+
     '<article data-turn-key="top" style="height:600px"><div data-message-id="top" data-message-author-role="user">Original reading anchor</div></article>'+
     '<div id="slot" style="height:800px"></div><article data-turn-key="end" style="height:600px"><div data-message-id="end" data-message-author-role="assistant">End anchor</div></article></div></main>';
   const root=document.querySelector('main'),slot=document.getElementById('slot');
   window.nativeTest={root,scrolls:0,wheels:[],mode};
   const row={id:'target',role:'assistant',nativeWidgets:[{index:0,kind:'TIDE'}]};
   const body='<section data-learning-block="true" data-conversation-learning-type="TIDE" style="position:relative;width:400px;height:160px;background:#e7f5ee"><h2>Native tide 19</h2><canvas width="200" height="50"></canvas><button>Adjust</button></section>';
   const paint=()=>{if(!slot.isConnected)return;slot.querySelector('[data-response-body]').innerHTML=body;
     const ctx=slot.querySelector('canvas').getContext('2d');ctx.fillStyle='#188879';ctx.fillRect(0,0,200,50);};
   root.addEventListener('wheel',e=>nativeTest.wheels.push({trusted:e.isTrusted,dy:e.deltaY}));
   root.addEventListener('scroll',()=>{
     nativeTest.scrolls++;
     if(mode!=='remote'||slot.childElementCount||root.scrollTop>1000||root.scrollTop<450)return;
     slot.innerHTML='<article data-turn-key="target" style="height:800px"><div data-message-id="target" data-message-author-role="assistant"><div data-response-body="target"><div data-learning-block="true" data-conversation-learning-type="TIDE" data-learning-block-pending="true" style="height:160px"></div></div></div></article>';
     // No target message or body existed before scrolling; then the placeholder
     // is replaced. A timer alone cannot make the old implementation pass.
     setTimeout(paint,100);
   });
   root.scrollTop=mode==='offset'?170:root.scrollHeight-root.clientHeight;
   ChatExportSourceDOM.remember(row);
   const control=new AbortController(),initial=root.scrollTop;
   const assertSource=ChatExportSourceDOM.verify({ids:new Set(['top','target','end'])});
   if(!assertSource)throw Error('Synthetic branch was not verified');
   let version=ReaderPageIndex.sample(true);
   const options={signal:control.signal,
     check:()=>{if(ReaderPageIndex.sample()!==version)throw Object.assign(Error('Source changed'),{code:'SOURCE_BRANCH_UNVERIFIED'});},
     order:()=>new Map([['top',0],['target',1],['end',2]])};
   // The released adapter has capture but no save session. Exercise that real
   // public path in the baseline, rather than fail on the newly added method.
   const session=ReaderStaticDOM.session?ReaderStaticDOM.session(ChatExportSourceDOM,options):
     {capture:row=>ReaderStaticDOM.capture(row,ChatExportSourceDOM,options),close:async()=>{}};
   Object.assign(nativeTest,{row,session,control,initial,paint,slot});
   if(mode==='offset'){
     slot.innerHTML='<article data-turn-key="target" style="height:800px"><div data-message-id="target" data-message-author-role="assistant"><div data-response-body="target"></div></div></article>';paint();
     nativeTest.offset=document.querySelector('[data-turn-key="top"]').getBoundingClientRect().top-root.getBoundingClientRect().top;
   }
   version=ReaderPageIndex.sample(true);
 },mode);
 await fixture();
 report.remote=await page.evaluate(async()=>{
   const t=nativeTest,start=performance.now(),shots=await t.session.capture(t.row),beforeRestore=t.root.scrollTop;
   await t.session.close();const blob=shots[0].blob;
   return {missing:shots[0].missing,bytes:blob?.size||0,png:blob?btoa(String.fromCharCode(...new Uint8Array(await blob.arrayBuffer()))):null,
     scrolls:t.scrolls,wheels:t.wheels,initial:t.initial,final:t.root.scrollTop,end:t.root.scrollHeight-t.root.clientHeight,beforeRestore,ms:performance.now()-start};
 });
 if(report.remote.png){fs.writeFileSync(path.join(out,'native.png'),Buffer.from(report.remote.png,'base64'));delete report.remote.png;}
 check('unmounted remote answer loads only after scrolling, then its replaced placeholder yields a PNG',report.remote.bytes>1000&&!report.remote.missing&&report.remote.scrolls>0);
 check('bottom reading position is restored after hydration',Math.abs(report.remote.final-report.remote.end)<=1&&report.remote.beforeRestore!==report.remote.initial);
 check('programmatic wheel notifications remain untrusted',report.remote.wheels.length>0&&report.remote.wheels.every(e=>!e.trusted));
 await fixture('offset');
 report.offset=await page.evaluate(async()=>{
   const t=nativeTest;const shots=await t.session.capture(t.row);
   const spacer=document.createElement('div');spacer.style.height='120px';t.root.firstElementChild.prepend(spacer);
   await t.session.close();return {bytes:shots[0].blob?.size||0,before:t.offset,after:document.querySelector('[data-turn-key="top"]').getBoundingClientRect().top-t.root.getBoundingClientRect().top,initial:t.initial,final:t.root.scrollTop};
 });
 check('restoration uses stable turn plus relative offset, not stale scrollTop',report.offset.bytes>1000&&Math.abs(report.offset.after-report.offset.before)<=1&&report.offset.final===report.offset.initial+120);
 await fixture('unavailable');
 await page.evaluate(()=>{nativeTest.root.focus();nativeTest.promise=(async()=>{try{return await nativeTest.session.capture(nativeTest.row);}finally{await nativeTest.session.close();}})();});
 await page.waitForFunction(()=>nativeTest.root.scrollTop!==nativeTest.initial);
 await page.keyboard.press('PageDown');
 report.user=await page.evaluate(async()=>{const t=nativeTest,shots=await t.promise;const top=t.root.scrollTop;await new Promise(r=>setTimeout(r,600));return {missing:shots[0].missing,bytes:shots[0].blob?.size||0,top,after:t.root.scrollTop};});
 check('trusted user input stops scanning and prevents later restoration from overriding the reader',report.user.missing&&!report.user.bytes&&Math.abs(report.user.top-report.user.after)<=1);
 await fixture('unavailable');
 report.cancel=await page.evaluate(async()=>{
   const t=nativeTest;setTimeout(()=>t.control.abort(),100);let name;
   try{await t.session.capture(t.row);}catch(e){name=e.name;}finally{await t.session.close();}
   const top=t.root.scrollTop;await new Promise(r=>setTimeout(r,300));return {name,top,after:t.root.scrollTop};
 });
 check('abort terminates the sweep and performs no later scroll',report.cancel.name==='AbortError'&&report.cancel.top===report.cancel.after);
 await fixture('unavailable');
 report.changed=await page.evaluate(async()=>{
   const t=nativeTest;setTimeout(()=>{document.querySelector('[data-current-node-id]').setAttribute('data-current-node-id','branch-b');},100);let code;
   try{await t.session.capture(t.row);}catch(e){code=e.code;}finally{try{await t.session.close();}catch{}}
   const top=t.root.scrollTop;await new Promise(r=>setTimeout(r,300));return {code,top,after:t.root.scrollTop};
 });
 check('branch change propagates instead of becoming a partial successful save',report.changed.code==='SOURCE_BRANCH_UNVERIFIED'&&report.changed.top===report.changed.after);
 await fixture('offset');
 report.dynamic=await page.evaluate(async()=>{
   const t=nativeTest;let counter=19,code;const timer=setInterval(()=>{
     const title=t.slot.querySelector('h2');if(title)title.firstChild.data='Native tide '+(++counter);
   },50);
   try{const shots=await t.session.capture(t.row);return {bytes:shots[0].blob?.size||0,missing:shots[0].missing};}
   catch(e){code=e.code;return {code};}
   finally{clearInterval(timer);try{await t.session.close();}catch(e){if(!code)throw e;}}
 });
 check('native animation text updates are render state, not a branch edit',report.dynamic.bytes>1000&&!report.dynamic.missing);
 await fixture('unavailable');
 report.prose=await page.evaluate(async()=>{
   const t=nativeTest;setTimeout(()=>{document.querySelector('[data-message-id="end"]').firstChild.data='Changed actual answer';},100);
   let code;try{await t.session.capture(t.row);}catch(e){code=e.code;}finally{try{await t.session.close();}catch{}}
   return {code};
 });
 check('ordinary answer edits still invalidate the capture',report.prose.code==='SOURCE_BRANCH_UNVERIFIED');
 await fixture('offset');
 report.repeated=await page.evaluate(async()=>{
   const t=nativeTest,owner=t.slot.querySelector('[data-response-body]'),first=owner.firstElementChild,second=first.cloneNode(true);
   second.querySelector('h2').textContent='Native tide 27';owner.append(second);
   const row={...t.row,nativeWidgets:[{index:0,kind:'TIDE'},{index:1,kind:'TIDE'}]};
   const shots=await ReaderStaticDOM.capture(row,ChatExportSourceDOM);
   second.remove();const missing=await ReaderStaticDOM.capture(row,ChatExportSourceDOM);
   owner.append(second,second.cloneNode(true));const extra=await ReaderStaticDOM.capture(row,ChatExportSourceDOM);
   await t.session.close();return {frames:shots.map(s=>({index:s.index,bytes:s.blob?.size||0,text:s.text,missing:s.missing})),
     partialRejected:missing.every(s=>s.missing&&!s.blob),extraRejected:extra.every(s=>s.missing&&!s.blob)};
 });
 check('repeated native kinds use verified complete in-message order, never a partial or extra list',
   report.repeated.frames.length===2&&report.repeated.frames.every(s=>s.bytes>1000&&!s.missing)&&
   report.repeated.frames[0].text.includes('19')&&report.repeated.frames[1].text.includes('27')&&report.repeated.partialRejected&&report.repeated.extraRejected);
 await fixture('offset');
 report.pending=await page.evaluate(async()=>{
   const t=nativeTest,owner=t.slot.querySelector('[data-response-body]');
   const loading=()=>{owner.innerHTML='<section data-learning-block="true" data-conversation-learning-type="TIDE" data-learning-block-pending="true" style="height:160px"></section>';};
   loading();const timer=setInterval(loading,80),deadlines=new Map(),started=performance.now();
   try{
     const a=await ReaderStaticDOM.capture(t.row,ChatExportSourceDOM,{deadlines});const first=performance.now()-started;
     const b=await ReaderStaticDOM.capture(t.row,ChatExportSourceDOM,{deadlines});
     return {first,second:performance.now()-started-first,missing:a[0].missing&&b[0].missing,bytes:(a[0].blob?.size||0)+(b[0].blob?.size||0)};
   }finally{clearInterval(timer);await t.session.close();}
 });
 check('replaced placeholders share one bounded wait and never supply a fake preview',report.pending.missing&&!report.pending.bytes&&report.pending.first<4000&&report.pending.second<250);
 if(process.env.READER_STATIC_UPSTREAM){
   const file=path.join(process.env.READER_STATIC_UPSTREAM,'extension/fast-content.js'),upstream=fs.readFileSync(file,'utf8');
   const begin=upstream.indexOf('  const SHOT_PROPS='),end=upstream.indexOf('  // The link under each exported ChatGPT animation',begin);
   assert(begin>=0&&end>begin,'reviewed upstream learningShot boundaries');
   const comparison=await browser.newPage();await comparison.goto('about:blank');
   await comparison.addScriptTag({content:upstream.slice(begin,end)+'\nglobalThis.upstreamLearningShot=learningShot;'});
   await comparison.addScriptTag({path:path.join(repo,'reader/static-dom.js')});
   report.comparison=await comparison.evaluate(async()=>{
     document.body.innerHTML='<style>.native::before{content:"";position:absolute;inset:0;background:#e7f5ee}.native>*{position:relative}</style>'+
       '<section class="native" style="position:relative;width:400px;height:160px"><h2>Native tide 19</h2><canvas width="200" height="50"></canvas><button>Adjust</button></section>';
     const block=document.querySelector('section'),ctx=block.querySelector('canvas').getContext('2d');ctx.fillStyle='#188879';ctx.fillRect(0,0,200,50);
     const blobs=[await upstreamLearningShot(block),(await ReaderStaticDOM.picture(block)).blob];
     const imgs=[];
     for(const blob of blobs){const image=new Image(),url=URL.createObjectURL(blob);image.src=url;await image.decode();
       const c=document.createElement('canvas');c.width=image.naturalWidth;c.height=image.naturalHeight;c.getContext('2d').drawImage(image,0,0);
       imgs.push({width:c.width,height:c.height,pixels:c.getContext('2d').getImageData(0,0,c.width,c.height).data,base64:btoa(String.fromCharCode(...new Uint8Array(await blob.arrayBuffer())))});URL.revokeObjectURL(url);}
     let changed=0;for(let i=0;i<imgs[0].pixels.length;i+=4)if([0,1,2,3].some(k=>imgs[0].pixels[i+k]!==imgs[1].pixels[i+k]))changed++;
     return {width:imgs[0].width,height:imgs[0].height,sameDimensions:imgs[0].width===imgs[1].width&&imgs[0].height===imgs[1].height,changedPixels:changed,
       upstream:imgs[0].base64,reader:imgs[1].base64};
   });
   for(const name of ['upstream','reader']){fs.writeFileSync(path.join(out,name+'.png'),Buffer.from(report.comparison[name],'base64'));delete report.comparison[name];}
   report.comparison.upstreamFileSHA256=require('node:crypto').createHash('sha256').update(fs.readFileSync(file)).digest('hex');
   check('same fixture preserves the upstream dimensions and complete native canvas',report.comparison.sameDimensions&&report.comparison.width===800&&report.comparison.height===320);
   await comparison.close();
 }
})().catch(e=>{report.failure=e.stack;process.exitCode=1;}).finally(async()=>{
 await browser?.close();fs.writeFileSync(path.join(out,'result.json'),JSON.stringify(report,null,2));console.log(out);console.log(JSON.stringify(report,null,2));
});
