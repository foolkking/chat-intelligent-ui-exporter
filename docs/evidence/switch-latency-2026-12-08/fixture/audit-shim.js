/* Audit only: original installed HTML/CSS/controllers, synthetic identities and
 * in-memory services. No Chrome profile, tokens, API or ChatGPT requests. */
(() => {
  if(globalThis.__audit)return;
  const runtimeListeners=[];
  if(globalThis.__audit)return;
  const query = new URLSearchParams(location.search);
  const stateName = query.get('state') || sessionStorage.getItem('popup-audit-state') || 'connected';
  Object.defineProperty(navigator, 'language', {value:'zh-CN', configurable:true});
  Object.defineProperty(navigator, 'languages', {value:['zh-CN'], configurable:true});
  sessionStorage.setItem('popup-audit-state', stateName);
  const origin = 'https://reader.example.test';
  const uuid = n => '00000000-0000-4000-8000-' + String(n).padStart(12,'0');
  const device = {id:uuid(1),user:'audit-user',email:'reader@example.test',origin};
  const connected = !stateName.startsWith('disconnected');
  const hasSource = !['disconnected','connected-no-source'].includes(stateName);
  const groupIds = ['project:audit-research','project:audit-notes','unclassified'];
  const titles = ['模型训练配置与评估记录','LIBERO 环境搭建','实验变量设计','长程执行实验：结果、指标与下一步计划','失败原因分析','后续验证方案','研究方向讨论','表格、公式和图表的整理','工作周报与待办事项'];
  const rows = Array.from({length:18},(_,i)=>({id:'audit-chat-'+i,title:titles[i%titles.length]+(i>8?'（补充记录）':''),group:groupIds[Math.floor(i/6)],updatedAt:1796630400000}));
  const source = {kind:'web',scope:'audit-scope',catalog:'audit-catalog',complete:false,rows,
    groups:{[groupIds[0]]:'科研实验',[groupIds[1]]:'学习笔记'},namesRevision:1};
  const data = {jobs:[],batchBacklog:[],batchMappings:[]};
  if(connected){data.device=device;data.destination={device:device.id,project:null,textOnly:false};}
  if(stateName==='tasks'){
    data.batchPlan={version:1,id:'audit-plan',device:device.id,user:device.user,origin,
      source:{kind:'web',scope:source.scope,catalog:source.catalog,tab:41},
      attachments:true,paused:true,userPaused:true,
      items:rows.slice(0,5).map((r,i)=>({...r,key:uuid(300+i),project:null,cancelled:false}))};
  }
  const changes=[];
  const clone=v=>v===undefined?undefined:structuredClone(v);
  const storage={async get(keys){return keys==null?clone(data):Object.fromEntries((Array.isArray(keys)?keys:[keys]).map(k=>[k,clone(data[k])]));},
    async set(patch){const c={};for(const[k,v]of Object.entries(patch)){c[k]={oldValue:clone(data[k]),newValue:clone(v)};data[k]=clone(v);}changes.forEach(f=>f(c,'local'));},
    async remove(keys){for(const k of Array.isArray(keys)?keys:[keys])delete data[k];}};
  const calls=[];
  const log=(kind,detail)=>{calls.push({kind,detail,time:Date.now()});parent.postMessage({audit:true,event:kind,detail},location.origin);};
  const jump=path=>{
    const u=new URL(path,location.href);log('new-tab',u.pathname);
    parent.postMessage({audit:true,open:u.pathname+u.search},location.origin);
  };
  globalThis.chrome={storage:{local:storage,session:storage,onChanged:{addListener:f=>changes.push(f)}},
    tabs:{create:async({url})=>jump(url)},
    runtime:{id:'synthetic-audit-extension',getURL:path=>location.origin+'/'+path,
      connect:()=>({onMessage:{addListener(){}},onDisconnect:{addListener(){}},disconnect(){}}),onMessage:{addListener:f=>runtimeListeners.push(f)},sendMessage:async m=>{
        log('runtime',m.kind);
        if(m.kind==='surface-tab') {if(m.view)sessionStorage.setItem('popup-audit-view',m.view);return {view:sessionStorage.getItem('popup-audit-view')||'library'};}
        if(m.kind==='frame-ticket'){const ticket=crypto.randomUUID();sessionStorage.setItem('popup-ticket:'+ticket,m.view);return {ticket};}
        if(m.kind==='surface-state'){sessionStorage.setItem('popup-view-state:'+m.view,JSON.stringify(m));dispatchEvent(new CustomEvent('audit-frame-state',{detail:m}));return {ok:true};}
        if(m.kind==='frame-ready'){return JSON.parse(sessionStorage.getItem('popup-view-state:'+globalThis.ReaderFrameContext?.view)||'{}');}
        if(m.kind==='frame-claim')return {ok:true,view:sessionStorage.getItem('popup-ticket:'+m.ticket),tab:41};
        if(m.kind==='frame-close'){parent.postMessage({audit:true,close:true},location.origin);return {};}
        if(m.kind==='source-state')return {state:connected?'save':'connect'};
        if(m.kind==='batch-tabs')return {tabs:hasSource?[{id:41,title:'审查用 ChatGPT 对话',active:true,sameWindow:true,preferred:true}]:[]};
        if(m.kind==='batch-discover'){await new Promise(resolve=>setTimeout(resolve,1500));
          if(stateName==='source-unavailable')return {error:'source-unavailable'};
          if(stateName==='loading')return new Promise(()=>{});
          return clone(source);
        }
        if(m.kind==='batch-project-names')return clone(source);
        if(m.kind==='open-center'||m.kind==='frame-view'){if(globalThis.ReaderFrameContext||location.pathname==='/c/audit-popup'){parent.postMessage({audit:true,view:m.view||'import'},location.origin);}else jump('/center.html?state='+stateName);return {ok:true};}
        if(['wake','observe-tasks','panel-host'].includes(m.kind))return {ok:true};
        return {};
      }}};
  Object.defineProperty(navigator.storage,'getDirectory',{value:async()=>({async removeEntry(){},async *[Symbol.asyncIterator](){}})});
  globalThis.READER_ORIGIN=origin;
  let pair=null,projectPermission=false;
  const projects=[{id:uuid(21),name:'科研实验'},{id:uuid(22),name:'学习笔记'}];
  globalThis.ReaderClient={trust:Promise.resolve(),json:(method,body)=>({method,body:JSON.stringify(body)}),
    pair:async action=>{log('pair',action);if(action==='start'||action==='reconnect')pair={code:'DEMO-1234'};if(action==='cancel')pair=null;return pair;},
    disconnect:async()=>storage.remove('device'),rememberSources:async()=>{},authorizeProjects:async()=>{log('synthetic-permission','explicit-approval');projectPermission=true;},
    request:async(id,path,opts={})=>{
      log('api',path);
      if(stateName==='expired')throw Object.assign(Error('audit auth expired'),{status:401});
      if(stateName==='offline')throw new TypeError('audit offline');
      let value={};
      if(path==='capabilities')value={protocol:1,import_profile:'reader-chat-v1',capture:true,resumable_capture:true,source_lookup:true,cleared_source_rebind:true,web_import_project:true,project_management:true,catalog_details:true,catalog_names:true,context_settings:true};
      else if(path==='projects')value=projects.filter(p=>!p.archived);
      else if(path==='project-management')value={allowed:projectPermission,items:projects.map(p=>({...p,version:p.version||'a'.repeat(64),archived:!!p.archived}))};
      else if(path==='project-management/access'&&opts.method==='DELETE')projectPermission=false;
      else if(path==='project-management/projects'&&opts.method==='POST'){const input=JSON.parse(opts.body);if(!projectPermission)throw Object.assign(Error(),{status:403});if(projects.some(p=>p.name===input.name))throw Object.assign(Error(),{status:409});projects.push({...input,version:'b'.repeat(64)});value=input;}
      else if(path.startsWith('project-management/projects/')&&opts.method==='PATCH'){if(!projectPermission)throw Object.assign(Error(),{status:403});const p=projects.find(p=>path.endsWith('/'+p.id));if(!p)throw Object.assign(Error(),{status:404});Object.assign(p,JSON.parse(opts.body));p.version='c'.repeat(64);value=p;}
      else if(path==='context/options')value={attachments:'include',continuation:'auto',preset_id:'audit-preset',revision:1};
      else if(path==='sources/status')value={conversation_id:null};
      else if(path.startsWith('conversations?'))value={items:stateName==='library-empty'?[]:rows.slice(0,9).map((r,i)=>({id:uuid(100+i),title:r.title,date:'2026-12-07T12:00:00Z',date_kind:'updated',project_id:projects[i%2].id,project_name:projects[i%2].name,attachment_count:i%4,pinned:false})),has_more:false,listing:'updated'};
      if(path.startsWith('conversations?') && sessionStorage.getItem('popup-new-row')==='yes')
        value.items.unshift({id:uuid(199),title:'刚从 Reader 新增的测试资料',date:'2026-12-08T04:00:00Z',attachment_count:0,pinned:false});
      return {ok:true,json:async()=>clone(value)};
    }};
  globalThis.__audit={calls,stateName,snapshot:()=>({state:stateName,savedTextOnly:data.destination?.textOnly,displayedTextOnly:document.getElementById('text-only')?.checked,catalogReads:calls.filter(c=>c.kind==='api'&&c.detail.startsWith('conversations?')).length,visibleNewRow:[...document.querySelectorAll('.row-title')].some(e=>e.textContent.includes('刚从 Reader 新增')),viewport:{width:innerWidth,height:innerHeight},page:location.pathname,
    scroll:{width:document.documentElement.scrollWidth,height:document.documentElement.scrollHeight},
    elements:[...document.querySelectorAll('header,main,#connection,#source-step,#selection-step,#target-step,#tasks-step,#project-browser,#project-groups,#conversation-pane,#source-rows,.target-options,.target-actions')].map(e=>{const r=e.getBoundingClientRect(),s=getComputedStyle(e);return {selector:e.id||e.tagName,hidden:e.hidden,display:s.display,overflow:s.overflow,box:{x:r.x,y:r.y,width:r.width,height:r.height},scrollWidth:e.scrollWidth,scrollHeight:e.scrollHeight};})})};
  addEventListener('message',e=>{if(e.origin===location.origin&&e.data==='audit-measure')parent.postMessage({audit:true,measure:__audit.snapshot()},location.origin);});
  addEventListener('error',e=>log('error',e.message));
  addEventListener('unhandledrejection',e=>log('unhandledrejection',String(e.reason)));
globalThis.__audit.deliver=m=>runtimeListeners.forEach(f=>f({...m,kind:'reader-surface-state'},{id:'synthetic-audit-extension'}));
})();
