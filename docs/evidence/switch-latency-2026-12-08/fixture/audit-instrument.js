// Isolated synthetic benchmark only; no private source or credentials.
const costs={},records=[],longTasks=[];
const wrap=(obj,n,prefix)=>{const fn=obj[n];if(typeof fn!=="function")return;obj[n]=function(...args){const t=performance.now();try{return fn.apply(this,args);}finally{const v=costs[prefix+n]||={calls:0,ms:0};v.calls++;v.ms+=performance.now()-t;}};};
for(const key of ["mounted","visible","composer","timeline","surface","pending"])wrap(ChatExportSourceDOM,key,"source.");
new PerformanceObserver(list=>{longTasks.push(...list.getEntries().map(x=>({at:x.startTime,ms:x.duration})));}).observe({type:"longtask",buffered:true});
const auditRoots=[],attach=Element.prototype.attachShadow;
Element.prototype.attachShadow=function(o){const r=attach.call(this,o);auditRoots.push(r);return r;};
