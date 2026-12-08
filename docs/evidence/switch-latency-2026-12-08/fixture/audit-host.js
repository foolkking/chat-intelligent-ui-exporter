const params=new URLSearchParams(location.search),complete=params.get('partial')!=='1',rows=[];
const source=document.getElementById('audit-source'),fragment=document.createDocumentFragment();
for(let i=0;i<300;i++)for(const role of ['user','assistant']){
 const id=(role==='user'?'q':'a')+i,row={id,role,title:'合成实验记录 '+i};rows.push(row);
 const node=document.createElement('article');node.dataset.messageId=id;node.dataset.messageAuthorRole=role;
 const body=document.createElement('div');body.className='markdown';body.innerHTML=role==='user'?`<p>第 ${i+1} 次实验应如何记录？</p>`:`<h2>实验 ${i+1}</h2>`+Array.from({length:12},(_,j)=>`<p>合成段落 ${j+1}：记录测试输入、结果和对照，核对正文布局、章节位置、页面滚动。<strong>保持记录完整</strong>。<code>sample_${i}_${j}</code></p>`).join('');
 node.append(body);fragment.append(node);
}
source.append(fragment);
for(const key of ['sample','visible','currentSection','layout','domRows','localHeadings'])wrap(ReaderPageIndex,key,'index.');
let reads=0,chapterReads=0;
ReaderOverlay({busy:()=>false,read:async ctl=>{reads++;await new Promise(r=>setTimeout(r,100));ctl.signal.throwIfAborted();return {rows,complete,loadBody:async()=>'',loadChapters:async()=>{chapterReads++;return [{text:'章节',level:2}];}};}});
ReaderSourceControl({pathId:()=>ReaderRoutes.chat(location.pathname),capture:async()=>{},cancel(){}});
const nav=auditRoots[0],out=document.getElementById('audit-metrics');
document.getElementById('audit-open').onclick=()=>ReaderOpenLibrary();
document.getElementById('audit-nav').onclick=()=>ReaderOpenWorkspace('outline');
document.getElementById('audit-scroll').onclick=()=>document.querySelector('[data-message-id=a150]').scrollIntoView();
let activeRecord;
nav.querySelector('.modes').addEventListener('click',e=>{
 const button=e.target.closest('[role=tab]');if(!button)return;
 const record={view:button.id,at:performance.now(),hidden:document.hidden,focused:document.hasFocus(),start:structuredClone(costs),reads,chapterReads};activeRecord=record;
 requestAnimationFrame(()=>{record.rafMs=performance.now()-record.at;record.rafHidden=document.hidden;setTimeout(()=>{
  record.paintOpportunityMs=performance.now()-record.at;
  record.costs=Object.fromEntries(Object.entries(costs).map(([k,v])=>[k,{calls:v.calls-(record.start[k]?.calls||0),ms:v.ms-(record.start[k]?.ms||0)}]));
  delete record.start;record.readsAfter=reads;record.chapterReadsAfter=chapterReads;records.push(record);
  out.textContent=JSON.stringify(records.map(r=>({view:r.view,paint:r.paintOpportunityMs,reads:r.readsAfter,ms:r.costs['index.visible']?.ms})),null,2);
 },0);});
},{capture:true});
nav.querySelector('.modes').addEventListener('click',()=>{if(activeRecord)activeRecord.handlerMs=performance.now()-activeRecord.at;});
document.getElementById('audit-clear').onclick=()=>{records.length=longTasks.length=0;for(const k of Object.keys(costs))delete costs[k];out.textContent='测量已开始';};
document.getElementById('audit-measure').onclick=async()=>{const value={version:location.port,at:new Date().toISOString(),complete,reads,chapterReads,records,longTasks,costs,frames:nav.querySelectorAll('iframe').length,selected:nav.querySelector('[aria-selected=true]')?.id};out.textContent=JSON.stringify({saved:records.length,reads,chapterReads},null,2);await fetch('/audit-measure',{method:'POST',body:JSON.stringify(value)});};
addEventListener('audit-frame-state',e=>{for(const f of nav.querySelectorAll('iframe'))if(f.dataset.view===e.detail.view)f.contentWindow.__audit?.deliver(e.detail);});
addEventListener('message',e=>{if(e.origin!==location.origin||!e.data?.audit)return;if(e.data.close)ReaderCloseOverlay();if(e.data.view)ReaderOpenWorkspace(e.data.view);});
