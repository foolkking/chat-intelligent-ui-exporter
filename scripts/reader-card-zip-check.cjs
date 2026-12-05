// Actual upstream Markdown ZIP button (jsdom, raster stub) versus the real Reader
// archive adapter in Chromium. Fixtures only; not real ChatGPT account acceptance.
const fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process'),assert=require('node:assert/strict');
const {cases,conversation}=require('../tests/support/reader-card-cases.cjs');
const {unzipSync}=require('../reader/vendor/fflate-0.8.3.js');
const temp=process.env.TEMP;
process.env.PUPPETEER_TEST_EXPERIMENTAL_CHROME_FEATURES='true';
assert.match(temp||'',/^E:\\chat-reader-temp\\|^C:\\Users\\86182\\Desktop\\wkkk\\/i);
const upstream=process.env.READER_STATIC_UPSTREAM;
assert(upstream,'Pin READER_STATIC_UPSTREAM to the inspected source');
const repo=path.resolve(process.env.READER_ZIP_BASELINE||path.join(__dirname,'..'));
const out=fs.mkdtempSync(path.join(temp,process.env.READER_ZIP_BASELINE?'zip-cards-before-':'zip-cards-after-'));
const report={at:new Date().toISOString(),repo,upstream,checks:[],boundary:'Synthetic cards: actual upstream ZIP assembly (stub raster) plus independent real Chromium upstream/Reader pixel comparison. Actual Reader capture/host/upload wire with synthetic HTTP, not real ChatGPT or production committed.'};
let browser;
(async()=>{
  const build=path.join(out,'extension');
  const packaged=cp.spawnSync(process.execPath,[path.join(repo,'scripts/package-reader.cjs'),'https://reader.example.test',build],{encoding:'utf8'});
  assert.equal(packaged.status,0,packaged.stderr);
  const {default:puppeteer}=await import(require('node:url').pathToFileURL(require.resolve('puppeteer-core')));
  browser=await puppeteer.launch({executablePath:process.env.READER_BROWSER||'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    headless:true,pipe:true,userDataDir:path.join(out,'profile'),ignoreDefaultArgs:['--disable-extensions'],
    args:['--disable-extensions-except='+build,'--load-extension='+build,'--no-first-run','--disable-background-networking','--enable-features=IsolateSandboxedIframes']});
  report.browser=await browser.version();
  const worker=await browser.waitForTarget(t=>t.type()==='service_worker');
  const page=await browser.newPage();await page.goto(worker.url().replace(/background\.js$/,'center.html'));
  // Independent upstream rasterizer, real Chromium, synthetic programs only.
  // No extension APIs or network in this blank-page reference run.
  const drawing=await browser.newPage();await drawing.goto('about:blank');
  await drawing.setRequestInterception(true);drawing.on('request',r=>/^data:|^blob:/.test(r.url())?r.continue():r.abort());
  for(const name of ['locales/en.js','i18n.js','dil-render.js'])await drawing.addScriptTag({content:fs.readFileSync(path.join(upstream,'extension',name),'utf8')});
  await drawing.evaluate(()=>ChatExportI18n.setLocale('en'));
  for(const item of cases){
    const fixture=conversation(item),input=path.join(out,item.name+'.source.json');fs.writeFileSync(input,JSON.stringify(fixture));
    const original=cp.spawnSync(process.execPath,['-e',`
      const fs=require('node:fs');require(${JSON.stringify(path.join(upstream,'scripts/edge-harness.cjs'))}).runExport(JSON.parse(fs.readFileSync(process.argv[1])),{locale:'en',visible:true})
      .then(r=>fs.writeFileSync(process.argv[2],JSON.stringify({md:r.md,warnings:r.warnings,files:[...r.files.keys()],errors:r.errors})))
      .catch(e=>{console.error(e);process.exitCode=1;});`,input,path.join(out,item.name+'.upstream.json')],{encoding:'utf8',timeout:45000});
    assert.equal(original.status,0,original.stderr);
    const ref=JSON.parse(fs.readFileSync(path.join(out,item.name+'.upstream.json')));
    const actual=await page.evaluate(async({fixture,image})=>{
      const root=await (await navigator.storage.getDirectory()).getDirectoryHandle(fixture.id,{create:true});
      let input=new Blob([JSON.stringify([fixture])]),original=null;
      if(image){
        const canvas=new OffscreenCanvas(360,130),g=canvas.getContext('2d');g.fillStyle='#d9f0e8';g.fillRect(0,0,360,130);
        g.strokeStyle='#167a67';g.lineWidth=4;g.beginPath();g.moveTo(20,110);g.lineTo(90,65);g.lineTo(190,80);g.lineTo(330,20);g.stroke();
        const bytes=new Uint8Array(await (await canvas.convertToBlob({type:'image/png'})).arrayBuffer());original=Array.from(bytes);
        input=new Blob([fflate.zipSync({'conversations.json':new TextEncoder().encode(JSON.stringify([fixture])),
          'mnt/data/plot (1).png':bytes,'mnt/data/values.csv':new TextEncoder().encode('time,value\n1,42\n')})]);
      }
      const source=await ReaderLocalArchive.open(input,root);
      const steps=[];const result=await source.build(fixture.id,await root.getDirectoryHandle('out',{create:true}),{report:p=>steps.push(p)});
      const bytes=new Uint8Array(await result.file.arrayBuffer());let data='';
      for(let p=0;p<bytes.length;p+=8192)data+=String.fromCharCode(...bytes.subarray(p,p+8192));
      return {zip:btoa(data),partial:result.partial,losses:result.losses,original,steps};
    },{fixture,image:item.image});
    const zip=Buffer.from(actual.zip,'base64'),files=unzipSync(zip),md=Buffer.from(files['conversation.md']).toString();
    fs.writeFileSync(path.join(out,item.name+'.reader.zip'),zip);fs.writeFileSync(path.join(out,item.name+'.reader.md'),md);
    for(const [name,bytes] of Object.entries(files))if(name.endsWith('.png'))fs.writeFileSync(path.join(out,item.name+'-'+path.basename(name)),bytes);
    const words=s=>s.replace(/\\([*_\[\]$#])/g,'$1').replace(/[·\s]+/g,' ').trim();
    const missingUpstream=item.words.filter(word=>!words(ref.md).includes(words(word)));
    const missingReader=item.words.filter(word=>!words(md).includes(words(word)));
    const entry={name:item.name,upstreamErrors:ref.errors,upstreamMissing:missingUpstream,readerMissing:missingReader,
      upstreamPng:ref.files.filter(n=>n.endsWith('.png')).length,readerPng:Object.keys(files).filter(n=>n.endsWith('.png')).length,
      partial:actual.partial,losses:actual.losses,cardProgress:actual.steps.filter(p=>p.stage.startsWith('card-'))};
    if(!process.env.READER_ZIP_BASELINE){
      assert(entry.cardProgress.some(p=>p.stage==='card-text'),item.name+' text progress');
      if(entry.readerPng)assert(entry.cardProgress.some(p=>p.stage==='card-render'&&p.done===p.total),item.name+' completed drawing count');
      if(item.image)assert(entry.cardProgress.some(p=>p.stage==='card-images'&&p.done===p.total),item.name+' image preparation count');
    }
    if(item.name==='alternate-structure')entry.mathDelimiters=(md.match(/^\s*(?:> )?\$\$/gm)||[]).length;
    if(item.image){entry.originalRetained=Object.values(files).some(b=>Buffer.from(b).equals(Buffer.from(actual.original)));
      entry.csvRetained=Object.values(files).some(b=>Buffer.from(b).toString()==='time,value\n1,42\n');}
    const png=Object.entries(files).find(([name])=>name.includes('-interaction-1.png'))?.[1];
    if(png){
      const compared=await drawing.evaluate(async({dil,actual,original})=>{
        const r=ChatExportDilRender,images={};
        if(original){let binary='';for(const b of original)binary+=String.fromCharCode(b);images[dil.constants.chart]='data:image/png;base64,'+btoa(binary);}
        const tree=r.withImages(r.evaluate(dil,(code,scope)=>Function(...Object.keys(scope),code)(...Object.values(scope))),images);
        const segment=r.segments(tree).find(s=>s.kind==='card');if(!segment)return null;
        const out=await r.snapshotPng(segment.tree,document),bytes=new Uint8Array(out.png);
        const read=async(blob)=>{const bitmap=await createImageBitmap(blob),canvas=new OffscreenCanvas(bitmap.width,bitmap.height),ctx=canvas.getContext('2d');ctx.drawImage(bitmap,0,0);bitmap.close();return {w:canvas.width,h:canvas.height,data:ctx.getImageData(0,0,canvas.width,canvas.height).data};};
        const a=await read(new Blob([Uint8Array.from(atob(actual),c=>c.charCodeAt(0))])),b=await read(new Blob([bytes]));let changed=0;
        if(a.w===b.w&&a.h===b.h){for(let p=0;p<a.data.length;p+=4)if(a.data.subarray(p,p+4).some((v,i)=>v!==b.data[p+i]))changed++;}
        else changed=null;
        let binary='';for(let p=0;p<bytes.length;p+=8192)binary+=String.fromCharCode(...bytes.subarray(p,p+8192));
        return {png:btoa(binary),sameDimensions:a.w===b.w&&a.h===b.h,width:a.w,height:a.h,changedPixels:changed};
      },{dil:item.dil,actual:Buffer.from(png).toString('base64'),original:actual.original});
      if(compared){fs.writeFileSync(path.join(out,item.name+'.upstream-real.png'),Buffer.from(compared.png,'base64'));
        const {png,...measurement}=compared;entry.raster=measurement;}
    }
    entry.pass=!missingUpstream.length&&!missingReader.length&&(!entry.upstreamPng||entry.readerPng>0)&&
      (item.name!=='alternate-structure'||entry.mathDelimiters===4)&&(!item.image||entry.originalRetained&&entry.csvRetained&&!actual.partial&&entry.readerPng>=2)&&
      (!entry.raster||entry.raster.sameDimensions&&entry.raster.changedPixels===0);
    report.checks.push(entry);
  }
  if(!process.env.READER_ZIP_BASELINE){
    const {capture}=require('../tests/support/reader-wire.cjs');report.wires=[];
    let liveProgress=()=>{};
    await page.exposeFunction('readerTestCardProgress',p=>liveProgress(p));
    const specimen=cases.find(c=>c.image),original=fs.readFileSync(path.join(out,'sandbox-picture-1-plot__1_.png'));
    for(const mode of ['single','append','batch','text-only']){
      const downloads=[];
      const run=await capture({image:false,text:'Question',card:specimen.dil,
        ...(mode==='append'?{excerptCount:2,hostExtended:true}:mode==='batch'?{batch:true}:mode==='text-only'?{textOnly:true}:{}),
        media:async(input)=>{
          if(input.includes('/interpreter/download')){const name=new URL(input).searchParams.get('sandbox_path');
            return Response.json({download_url:'https://files.oaiusercontent.com/'+(name.endsWith('.csv')?'values.csv':'plot.png')});}
          if(input.startsWith('https://files.oaiusercontent.com/')){downloads.push(input);const csv=input.endsWith('.csv'),bytes=csv?Buffer.from('time,value\n1,42\n'):original;
            return new Response(bytes,{headers:{'Content-Type':csv?'text/csv':'image/png','Content-Length':String(bytes.length)}});}
        },renderStatic:async(row,options)=>{
          liveProgress=options.progress;
          const pictures=[];for(const [src,path] of options.pictures)pictures.push({src,path,bytes:Array.from(new Uint8Array(await (await options.readImage(path)).arrayBuffer()))});
          const rendered=await page.evaluate(async({row,pictures,textOnly})=>{
            const saved=[],value=await ReaderStatic.capture(row,{textOnly,progress:p=>void readerTestCardProgress(p),pictures:pictures.map(p=>[p.src,p.path]),readImage:async path=>new Blob([Uint8Array.from(pictures.find(p=>p.path===path).bytes)]),
              store:async(path,bytes)=>saved.push({path,bytes:Array.from(bytes)})});return {value,saved};
          },{row,pictures,textOnly:options.textOnly});
          for(const asset of rendered.saved)await options.store(asset.path,Uint8Array.from(asset.bytes));
          return rendered.value;
        }});
      const files=unzipSync(run.bytes),manifest=JSON.parse(Buffer.from(files['manifest.json'])),md=Buffer.from(files['conversation.md']).toString();
      assert.equal(manifest.partial,false,mode);assert.equal(manifest.assets.length,mode==='text-only'?0:3,mode);
      assert.equal(downloads.length,mode==='text-only'?0:2,mode);assert(!md.includes('sandbox:'));
      assert(md.includes('Original values'));if(mode!=='text-only')assert(Object.values(files).some(b=>Buffer.from(b).equals(original)));
      const stages=[...new Set(run.steps.map(p=>p.stage))];
      for(const stage of ['card-text','card-states','package','upload',...(mode==='text-only'?[]:['card-images','card-render'])])assert(stages.includes(stage),mode+': '+stage);
      if(mode==='text-only')assert(!stages.includes('card-render'));
      fs.writeFileSync(path.join(out,'wire-'+mode+'.zip'),run.bytes);
      report.wires.push({mode,pass:true,assets:manifest.assets.length,downloads:downloads.length,receipt:run.jobs[0].phase,stages,
        caveat:'Actual package/capture/host/uploader with synthetic HTTP receipts; actual Chromium renderer, not production committed'});
    }
  }
  if(!process.env.READER_ZIP_BASELINE)assert(report.checks.every(x=>x.pass),'Reader must keep all content represented by the original ZIP');
  if(!process.env.READER_ZIP_BASELINE){
    // The real compact control, with synthetic runtime receipts only. Keep the
    // screenshots separate from account acceptance and the raster comparison.
    const ui=await browser.newPage();await ui.goto('about:blank');
    await ui.evaluate(()=>{
      Object.defineProperty(navigator,'language',{value:'zh-CN'});
      const attach=Element.prototype.attachShadow;
      Element.prototype.attachShadow=function(){return attach.call(this,{mode:'open'});};
      globalThis.progressFixture={state:'saving',taskPhase:'reading',step:{stage:'card-render',done:1,total:3},stats:{sourceBytes:1048576}};
      globalThis.progressWatch=[];
      globalThis.chrome={runtime:{getManifest:()=>({version:'synthetic'}),onMessage:{addListener(){}},
        sendMessage:async()=>progressFixture,connect:()=>({onMessage:{addListener:f=>progressWatch.push(f)},onDisconnect:{addListener(){}},disconnect(){}})}};
      globalThis.ReaderPageIndex={sample:()=>1,observeLayout:f=>f({bottom:16,edge:780,top:0})};
    });
    for(const name of ['glyphs.js','progress.js','source-control.js'])await ui.addScriptTag({content:fs.readFileSync(path.join(build,name),'utf8')});
    await ui.evaluate(()=>ReaderSourceControl({pathId:()=> 'synthetic',capture(){throw Error('No network');},cancel(){}}));
    report.progressViews=[];
    for(const theme of ['light','dark'])for(const width of [375,900]){
      await ui.setViewport({width,height:812});await ui.emulateMediaFeatures([{name:'prefers-color-scheme',value:theme}]);
      const state=await ui.evaluate(()=>{const root=[...document.querySelectorAll('body>div')].find(n=>n.shadowRoot),p=root.shadowRoot.querySelector('.read-progress');
        return {text:p.textContent,visible:!p.hidden,width:p.getBoundingClientRect().width,overflow:document.documentElement.scrollWidth>innerWidth};});
      assert(state.visible&&!state.overflow&&state.width<=width);assert.match(state.text,/渲染本条回答的卡片.*1 \/ 3/);
      await ui.screenshot({path:path.join(out,`progress-${theme}-${width}.png`)});
      report.progressViews.push({theme,viewport:width,...state});
    }
    await ui.close();
  }
})().catch(e=>{report.failure=e.stack;process.exitCode=1;}).finally(async()=>{
  await browser?.close();fs.writeFileSync(path.join(out,'result.json'),JSON.stringify(report,null,2));console.log(out);console.log(JSON.stringify(report,null,2));
});
