// Real Chromium rendering, synthetic page and runtime. No account or Reader access.
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),cp=require('node:child_process');
const assert=require('node:assert/strict'),crypto=require('node:crypto'),puppeteer=require('puppeteer-core');
const root=path.resolve(__dirname,'..'),out=path.resolve(process.argv[2]||''),baseline=process.argv.includes('--baseline');
assert.match(out,/^E:\\chat-reader-temp\\|^C:\\Users\\86182\\Desktop\\wkkk\\/i);
fs.mkdirSync(out,{recursive:true});process.env.TEMP=process.env.TMP=out;
const scripts=['glyphs','progress','source-control'].map(name=>({name,code:baseline?
  cp.execFileSync('git',['show',`c01b80c1fef7dfb401c329bb3425cd8e909f1a4b:reader/${name}.js`],{cwd:root,encoding:'utf8'}):
  fs.readFileSync(path.join(root,'reader',name+'.js'),'utf8')}));
const report={at:new Date().toISOString(),baseline,boundary:'Synthetic source/runtime; real Chromium clicks and rendering. Not ChatGPT account acceptance.',
  files:Object.fromEntries(scripts.map(s=>[s.name,crypto.createHash('sha256').update(s.code).digest('hex')])),cases:[],errors:[]};
const server=http.createServer((req,res)=>{res.setHeader('content-type','text/html;charset=utf-8');res.end(`<!doctype html><html lang="zh-CN"><meta charset="utf-8"><style>
  html{color-scheme:light dark}body{font:16px/1.8 system-ui;margin:0;background:#faf9f6;color:#27332e}main{max-width:680px;margin:auto;padding:32px 20px}
  @media(prefers-color-scheme:dark){body{background:#21251f;color:#ecede7}}h1{font-size:20px}p{margin:28px 0}</style>
  <main><h1>合成验收对话</h1><p>Reader 中的整理和修订应保留。来源产生新消息后，只追加未保存的部分。</p><p>这是隔离界面样例，不包含真实账号或对话数据。</p></main></html>`);});
(async()=>{let browser;
  await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
  try{
    browser=await puppeteer.launch({executablePath:process.env.EDGE_PATH||'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
      headless:true,pipe:true,userDataDir:path.join(out,'profile'),args:['--no-first-run','--disable-sync','--disable-background-networking']});
    report.browser=await browser.version();
    for(const width of [320,1024])for(const dark of [false,true])for(const state of ['save','update','current','connect','append-ready']){
      const page=await browser.newPage();page.on('pageerror',e=>report.errors.push(e.message));
      await page.setViewport({width,height:720});await page.emulateMediaFeatures([{name:'prefers-color-scheme',value:dark?'dark':'light'}]);
      await page.setRequestInterception(true);page.on('request',r=>r.url().startsWith(origin)?r.continue():r.abort());
      await page.goto(origin+'/c/synthetic');
      await page.evaluate(state=>{
        Object.defineProperty(navigator,'language',{value:'zh-CN'});const attach=Element.prototype.attachShadow;
        Element.prototype.attachShadow=function(o){return globalThis.root=attach.call(this,o);};
        globalThis.chrome={runtime:{sendMessage:async m=>m.kind==='source-state'?{state}:{ok:true},onMessage:{addListener(){}},
          connect:()=>({onMessage:{addListener(){}},onDisconnect:{addListener(){}},disconnect(){}})}};
        globalThis.ReaderPageIndex={sample:()=>1,observeLayout(){}};
      },state);
      for(const s of scripts)await page.addScriptTag({content:s.code});
      await page.evaluate(()=>ReaderSourceControl({pathId:()=> 'synthetic',capture:async()=>{},cancel(){}}));
      await page.waitForFunction(()=>!root.querySelector('.main').disabled);
      const toggle=await page.evaluateHandle(()=>root.querySelector('.toggle'));await toggle.click();
      const result=await page.evaluate(()=>{const menu=root.querySelector('.menu'),r=menu.getBoundingClientRect();return {
        labels:[...menu.querySelectorAll('button')].map(b=>b.textContent),height:r.height,within:r.x>=0&&r.right<=innerWidth&&r.y>=0&&r.bottom<=innerHeight,
        buttons:[...menu.querySelectorAll('button')].map(b=>b.getBoundingClientRect().height),focused:menu.contains(root.activeElement),
        overflow:document.documentElement.scrollWidth>innerWidth};});
      report.cases.push({width,dark,state,...result});
      assert(result.within&&!result.overflow&&result.focused);assert(result.buttons.every(h=>h>=44));
      if(!baseline){assert(!result.labels.some(s=>/查找已存|在资料库|隐藏按钮|增量更新/.test(s)));
        assert(result.labels.includes('批量导入…'));if(state==='append-ready')assert(result.labels.includes('保存或更新当前对话'));}
      await page.screenshot({path:path.join(out,`${width}-${dark?'dark':'light'}-${state}.png`)});
      await page.keyboard.press('Escape');assert(await page.evaluate(()=>root.querySelector('.menu').hidden&&root.activeElement===root.querySelector('.toggle')));
      await page.close();
    }
    assert.deepEqual(report.errors,[]);report.pass=true;
  }catch(e){report.pass=false;report.failure=e.stack;process.exitCode=1;}
  finally{if(browser)await browser.close();await new Promise(r=>server.close(r));fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2));
    console.log(JSON.stringify({pass:report.pass,cases:report.cases.length,output:out,failure:report.failure}));}
})();
