// Durable plans contain selected references and fixed targets, never source bodies or credentials.
globalThis.ReaderBatch = (() => {
  const id=v=>typeof v==="string"&&/^[\w-]{1,128}$/.test(v);
  const uuid=v=>typeof v==="string"&&/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(v);
  const pending=j=>ReaderProgress.holdsSource(j);
  const success=j=>j?.phase==="done";
  function create({device,origin,source,rows,targets,attachments}){
    if(!device?.id||device.origin!==origin||!source||!["archive","web"].includes(source.kind)||!source.scope||!rows.length)throw Error("plan-invalid");
    const seen=new Set();
    const items=rows.map(row=>{
      if(!id(row.id)||seen.has(row.id)||!Object.hasOwn(targets,row.group))throw Error("plan-invalid");seen.add(row.id);
      const target=targets[row.group];if(target!==null&&!uuid(target))throw Error("plan-invalid");
      return {id:row.id,title:String(row.title||"ChatGPT").slice(0,512),group:row.group,project:target,key:crypto.randomUUID(),cancelled:false};
    });
    return {version:1,id:crypto.randomUUID(),device:device.id,user:device.user,origin,source:{...source},attachments:!!attachments,items,created:Date.now(),paused:true};
  }
  function owned(plan,device,origin){return plan?.version===1&&device?.origin===origin&&plan.origin===origin&&plan.device===device.id&&plan.user===device.user;}
  function candidates(plan,jobs,retry=false){
    return plan.items.filter(item=>{
      if(item.cancelled||item.skipped)return false;
      const j=jobs.find(j=>j.key===item.key&&j.device===plan.device);
      if(!j)return !retry;
      if(success(j)||j.replacedBy||j.review||["superseded","review","cancelled","result-unavailable","source-changed","append-ready","append-attention","append-complete","other-transfer"].includes(j.phase))return false;
      if(j.phase==="attention")return retry&&j.recoveryAction==="retry"||!retry&&ReaderProgress.canRecapture(j);
      if(["check","upload-unknown","reconnect"].includes(j.phase)&&!j.packageReady)return false;
      if(j.iid&&!j.active)return false;
      if(!retry&&["capture-interrupted","storage-full","upload-rejected","instance-limit","server-storage"].includes(j.phase))return false;
      return !retry||!j.active&&!["received","source-starting","queued","processing"].includes(j.phase);
    });
  }
  function plans(snapshot){return [snapshot.batchPlan,...(snapshot.batchBacklog||[])].filter(Boolean);}
  function patchPlan(snapshot,plan){
    return snapshot.batchPlan?.id===plan.id?{batchPlan:plan}:{batchBacklog:(snapshot.batchBacklog||[]).map(p=>p.id===plan.id?plan:p)};
  }
  function needsPlan(item,jobs){
    if(item.cancelled||item.skipped)return false;
    const job=jobs.find(j=>j.key===item.key);
    return !job||pending(job)||ReaderProgress.canRecapture(job)||job.recoveryAction==="retry"||
      ["capture-interrupted","storage-full","waiting-reader","source-busy"].includes(job.phase);
  }
  return {create,owned,pending,success,candidates,plans,patchPlan,needsPlan};
})();
