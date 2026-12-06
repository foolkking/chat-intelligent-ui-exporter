// Completion, transport progress and completeness are different facts.
function policyText(p){
  if(!p)return "";
  return [p.attachments==="include"?L("包含附件文件","Includes attachment files"):L("仅附件信息","Attachment metadata only"),
    p.continuation==="auto"?L("自动纳入接续信息","Includes available continuation"):L("不含接续信息","No continuation"),
    L("可含个人批注和笔记","May include personal notes")].join(" · ");
}
function jobLabel(j){
  if(j.phase==="superseded")return L("未重复提交，已核对原任务","Original task checked; not submitted again");
  if(j.recoveryAction==="manual-resume")return L("Reader 已暂停，原文件已保留","Paused in Reader; the original file is retained");
  if(j.receiptIssue?.category==="permission"||j.phase==="access-denied")return L("Reader 未允许此操作，请核对账户权限","Reader has not allowed this action. Check account permissions.");
  if(j.receiptIssue)return j.receiptIssue.category==="auth"?L("连接 Reader 后可继续","Reconnect to Reader to continue"):L("等待 Reader 确认结果","Waiting for Reader to confirm");
  if(ReaderProgress.scheduledCheck(j))return L("等待自动核对收据","Receipt check scheduled");
  if(j.active){const measured=ReaderProgress.currentText(j,zh);if(measured)return measured;}
  const r=j.result;
  if(j.mode==="append"&&j.phase==="append-ready")return L("所选消息已接收 · 等待确认追加","Selected messages received · review append");
  if(j.mode==="append"&&j.phase==="append-complete"){
    const r=j.appendResult;
    return r?L(`已追加 ${r.added} 条 · 跳过 ${r.skipped} 条`,`Appended ${r.added} · skipped ${r.skipped}`)+
      (r.partial||incomplete(j)?L(" · 部分内容"," · partial content"):""):L("追加已处理 · 无结果明细","Append processed · no outcome details");
  }
  if(j.mode==="append"&&j.phase==="append-attention")return L("追加需要核对","Append needs attention");
  if(j.phase==="done"){
    if(r?.completeness==="partial"||j.partial||Object.values(j.losses||{}).some(Number))return L("部分已保存","Partially saved");
    if(!r||r.completeness!=="complete")return L("已处理，完整性待核对","Processed · completeness unverified");
    return {created:L("已新建对话","Conversation saved"),unchanged:L("已存在，未作更改","Already saved · no changes"),
      appended:L(`已追加 ${r.added_messages} 条消息`,`${r.added_messages} new message${r.added_messages===1?"":"s"} appended`),
      separate_copy:L("已另存副本，原件未改","Copy saved · original unchanged")}[r.action]||L("已处理，请在 Reader 核对","Processed · check in Reader");
  }
  return {reading:L("正在读取当前对话","Reading conversation"),uploading:L("正在上传","Uploading"),received:L("已接收，等待处理","Received · waiting"),
    processing:L("正在保存…","Saving…"),queued:L("正在保存…","Saving…"),"resource-wait":L("已接收，等待可用内存","Received · waiting for memory"),
    review:L("保存前需确认","Review before saving"),"capture-interrupted":L("读取中断，未发送","Capture interrupted · not sent"),
    "storage-full":L("临时空间不足，未发送","Storage full · not sent"),"capture-limit":L("旧版采集限制，请更新插件后重试","Previous capture limit · update the extension and retry"),"upload-unknown":L("上传结果待核对","Upload receipt unconfirmed"),
    "upload-paused":L("上传暂停，可以继续","Upload paused · resume available"),
    "instance-limit":L("超过此 Reader 的导入配额","Reader import allowance exceeded"),
    "server-storage":L("Reader 空间不足，导入包已保留","Reader storage full · package retained"),
    "other-transfer":L("已排队，上一项上传后继续","Queued behind another upload"),
    "upload-rejected":L("上传被拒绝，未导入","Upload rejected · not saved"),reconnect:L("请重新连接 Reader","Reconnect to Reader"),
    attention:L("上次未能导入","Last import did not finish"),cancelled:L("上次导入已取消","Last import cancelled"),
    "result-unavailable":L("已处理，原对话不可用","Processed · conversation unavailable"),check:L("状态待核对","Status unconfirmed")}[j.phase]||L("等待处理","Pending");
}
function incomplete(j){return j.result?.completeness==="partial"||j.partial||Object.values(j.losses||{}).some(Number);}
function warn(j){return incomplete(j)||!!j.review||!j.active&&!ReaderProgress.scheduledCheck(j)&&!["superseded","done","cancelled","append-ready","append-complete"].includes(j.phase);}
const mustResolve=j=>ReaderProgress.holdsSource(j)&&!j.replacedBy;
function boxFor(copy,iconName,warning,key){
  const box=node("details","job"),sum=node("summary"),body=node("div","job-body");box.dataset.key=key;box.dataset.tone=warning?"warning":"plain";
  sum.append(glyph(iconName),node("span","",copy),glyph("chevron"));box.append(sum,body);return {box,body};
}
function lossText(loss){
  const out=[];for(const [k,cn,en] of [["files","文件提示","file warnings"],["interactions","交互","interactions"],["links","外链","links"]]){
    if(loss?.[k]>0)out.push(L(`${cn} ${loss[k]}`,`${loss[k]} ${en}`));}
  return out.join(" · ");
}
function taskBox(j){
  const r=j.result,current=r?.current_project,where=current?projectName(current):"";
  const {box,body}=boxFor(jobLabel(j)+(where?" · "+where:""),warn(j)?"warning":j.phase==="done"?"ok":"clock",warn(j),j.key);
  if(j.phase==="superseded")return box;
  if(j.replacedBy){body.append(node("p","",L("已另行重新读取，原任务保留在历史中。","A new capture was started. This is the original task.")));return box;}
  if(j.receiptIssue){
    const auth=j.receiptIssue.category==="auth";
    body.append(btn(auth?L("核对 Reader 授权","Check Reader access"):L("重新核对","Check again"),
      auth?async()=>{await session();await chrome.tabs.create({url:READER_ORIGIN+"/extension/devices"});}:()=>cmd({op:"observe",key:j.key})));
  }else if(j.packageReady&&!j.active){
    if(!ReaderProgress.scheduledCheck(j)&&!["other-transfer","source-changed"].includes(j.phase))body.append(btn(L("继续上传","Resume upload"),()=>cmd({op:"check",key:j.key})));
    body.append(btn(L("取消未接收的上传","Cancel unreceived upload"),()=>cmd({op:"discard",key:j.key})));
  }else
  if(j.mode==="append"&&uuid(j.iid)&&["append-ready","append-attention","append-complete"].includes(j.phase)){
    body.append(btn(j.phase==="append-complete"?L("查看追加结果","View append result"):L("在 Reader 核对","Review in Reader"),async()=>{
      await session();const {jobs=[],device:current}=await storage.get(["jobs","device"]);
      if(current?.id!==j.device||!jobs.some(x=>x.key===j.key&&x.device===current.id&&x.mode==="append"&&x.iid===j.iid))throw Error(L("设备已切换","Device changed"));
      await chrome.tabs.create({url:READER_ORIGIN+"/append-imports/"+j.iid});
    }));
    if(j.phase!=="append-complete")body.append(btn(L("核对任务状态","Check task status"),()=>cmd({op:"observe",key:j.key})));
  }else if(j.phase==="done"&&j.cid){
    if(incomplete(j))body.append(node("p","",L("只存入了可用内容。","Only available content was saved.")+
      (lossText(j.losses)?" "+lossText(j.losses):"")+" "+L("可从原页面重新检查。","You can check again on the source page.")));
    if(r&&incomplete(j)){
      const action={created:L("已新建对话","New conversation"),unchanged:L("原件未改","Original unchanged"),
        appended:L(`已追加 ${r.added_messages} 条消息`,`${r.added_messages} messages appended`),separate_copy:L("已另存副本","Saved as a copy")}[r.action];
      if(action)body.append(node("p","",action));
    }
    if(r?.saved_project&&current&&JSON.stringify(r.saved_project)!==JSON.stringify(current))
      body.append(node("p","",L("保存时：","Saved to: ")+projectName(r.saved_project)+L("；现在："," · Now: ")+where));
    body.append(link(j.title||L("打开 Reader 对话","Open conversation in Reader"),j.cid));
  }else if(j.review){
    const v=j.review,policy=ReaderProgress.reviewPolicy(j,v),separate=v.action==="conflict"&&!policy.rebind;
    const reasons=ReaderProgress.reviewReasons(j,zh);if(reasons.length)body.append(node("p","",reasons.join(" · ")));
    if(v.conversation_id)body.append(link(L("查看原件","View original"),v.conversation_id));
    if(separate&&v.targets?.length&&(!j.approval||policy.bound)){
      const label=node("label","source-update-target",L("更新哪一份","Which saved copy to update")),select=node("select");
      select.append(new Option(L("选择已存对话…","Choose saved conversation…"),""));
      for(const t of v.targets)if(uuid(t.id))select.append(new Option(ReaderProgress.updateTargetLabel(t,zh),t.id));
      label.append(select);body.append(label);
      const update=btn(v.partial?L("追加可用内容","Append available content"):L("追加更新","Append updates"),()=>{
        const t=v.targets.find(t=>t.id===select.value);if(!t)return;
        return cmd({op:"target",key:j.key,target:t.id,proof:t.proof,receipt:v.receipt,accept_partial:v.partial,accept_share:v.live_share});
      });update.disabled=true;select.onchange=()=>{update.disabled=!select.value;};body.append(update);
    }
    if(!j.approval||policy.bound)body.append(btn(separate?L("另存一份","Save separate copy"):v.partial?L("保存可用内容","Save available content"):L("确认保存","Confirm save"),
      ()=>cmd({op:"check",key:j.key,decision:{...policy.decision,accept_partial:v.partial,accept_share:v.live_share,separate}})));
  }else if(["storage-full","capture-interrupted","upload-rejected","capture-limit","attention","cancelled"].includes(j.phase)&&!["retry","manual-resume"].includes(j.recoveryAction)){
    const path=j.sourcePath;
    if(j.diagnostic?.recovery==="free_storage")body.append(node("p","",L("请先释放 Reader 空间。","Free up space in Reader first.")));
    else if(j.diagnostic?.code==="READER_PACKAGE_INVALID")body.append(node("p","",L("此包不能导入，请重新选择来源。","This package cannot be imported. Choose the source again.")));
    if(path&&/^\/(?:g\/[\w-]+\/)?c\/[\w-]{1,128}\/?$/.test(path))body.append(btn(L("返回原对话","Open original conversation"),async()=>{await session();await chrome.tabs.create({url:"https://chatgpt.com"+path});}));
    else body.append(btn(L("重新选择来源","Choose source again"),()=>chrome.runtime.sendMessage({kind:"open-center"})));
  }else if(j.phase==="reconnect"){body.append(btn(L("打开设置","Open settings"),()=>{if(!$("settings").open)settings($("settings-label"));}));}
  else if(!j.active&&!ReaderProgress.scheduledCheck(j)&&!["cancelled","result-unavailable"].includes(j.phase)){
    const recovery=ReaderProgress.diagnostic(j.diagnostic)?.recovery;
    if((recovery==="retry_existing"||["retry","manual-resume"].includes(j.recoveryAction))&&caps.import_retry&&j.mode!=="append")
      body.append(btn(L("继续原导入","Resume original import"),()=>cmd({op:"retry",key:j.key})));
    else body.append(btn(L("重新核对","Check again"),()=>cmd({op:"observe",key:j.key})));
  }
  else if(j.active){body.append(node("p","",j.phase==="reading"?L("请保留来源标签页，正在读取正文和附件。","Keep the source tab open while messages and files are read."):L("可以关闭资料库，任务会继续。","You can close the library; the task continues.")));}
  if(warn(j)&&!mustResolve(j))body.append(btn(L("收起提醒","Dismiss notice"),async()=>{
    await session();const {seenWarnings=[]}=await storage.get("seenWarnings");
    await storage.set({seenWarnings:[...seenWarnings.filter(k=>k!==j.key),j.key+":"+(j.changedAt||j.settledAt||j.finishedAt||j.startedAt||0)].slice(-16)});
    focus($("history").open?$("history").querySelector(".dismiss"):$("settings-label"));
  }));
  return box;
}
function exportBox(ex){
  const {box,body}=boxFor(ex.aid?L("上下文包已生成","Context package ready"):L("正在生成上下文包","Preparing context package"),"download",false,"export");
  if(ex.policy)body.append(node("p","",policyText(ex.policy)));
  if(ex.aid){
    const d=ex.delivery;
    if(d)body.append(node("p","",L(`实际附件文件 ${d.files} 个`,`${d.files} files included`)+(d.partial?L("（部分未包含）"," (some not included)"):"")+" · "+
      ([d.current?"Current":"",d.index?"Index":""].filter(Boolean).join(" + ")||(d.continuation==="unavailable"?L("交接文件不可用","Handoff unavailable"):L("未含交接文件","No handoff files")))));
    body.append(btn(L("下载上下文包","Download context package"),()=>download(ex.aid)));
    if(caps.context_settings)body.append(btn(L("下载接续 Skill","Download acquisition Skill"),()=>cmd({op:"skill",aid:ex.aid,locale:zh?"zh-CN":"en"})));
  }
  else if(!ex.id)body.append(btn(L("核对导出请求","Check export request"),()=>startExport(ex.cid)));
  body.append(btn(L("收起","Dismiss"),()=>storage.remove("exportJob")));return box;
}
function updateBoxes(el,items,make,signature,keyFor){
  if(el._signature===signature)return;
  const existing=new Map([...el.querySelectorAll(":scope > details")].map(d=>[d.dataset.key,d]));
  const prev=document.activeElement,owned=el.contains(prev),key=owned&&prev.closest("details")?.dataset.key;
  const boxes=items.map(item=>{
    const old=existing.get(keyFor(item)),stamp=JSON.stringify([item,caps.import_retry,caps.context_settings]);
    if(old?._itemSignature===stamp)return old;
    const box=make(item);box._itemSignature=stamp;box.open=old?.open||false;
    // Poll bookkeeping is not a new decision. A changed receipt, target proof,
    // approval or owner is: never carry a selected target across that boundary.
    box._choiceSignature=JSON.stringify([item.device,item.mode,item.sourceKey,item.phase,item.active,item.review,item.approval,item.blockedReceipt]);
    const select=box.querySelector("select"),prior=old?.querySelector("select");
    if(select&&prior&&old._choiceSignature===box._choiceSignature&&[...select.options].some(o=>o.value===prior.value)){
      select.value=prior.value;select.dispatchEvent(new Event("change"));
    }
    return box;
  });
  const keep=new Set(boxes);for(const child of [...el.children])if(!keep.has(child))child.remove();
  // Clear an earlier empty-history message, without detaching retained rows.
  for(const child of [...el.childNodes])if(child.nodeType===Node.TEXT_NODE)child.remove();
  let next=el.firstElementChild;for(const box of boxes){if(box!==next)el.insertBefore(box,next);next=box.nextElementSibling;}
  el._signature=signature;
  if(owned&&document.activeElement!==prev){const b=boxes.find(v=>v.dataset.key===key);
    focus((prev.tagName==="SELECT"?b?.querySelector("select"):null)||b?.querySelector("summary")||$("settings-label"));}
}
let jobsRender=0;
async function renderJobs(history=false){
  const seq=++jobsRender,owner=device;const {jobs=[],exportJob,seenWarnings=[]}=await storage.get(["jobs","exportJob","seenWarnings"]);if(!sameOwner(owner,device)||seq!==jobsRender)return;
  const time=j=>j.changedAt||j.settledAt||j.finishedAt||j.startedAt||0;
  const ex=exportJob?.device===device.id?exportJob:null;
  const all=[...jobs.filter(j=>j.device===device.id).reverse(),...(ex?[ex]:[])].sort((a,b)=>time(b)-time(a));
  const top=all.find(j=>j===ex?!ex.id&&!ex.aid:!j.replacedBy&&(!j.active||!!j.review)&&!ReaderProgress.scheduledCheck(j)&&
    !["done","superseded","cancelled","append-complete","result-unavailable","waiting-reader","other-transfer"].includes(j.phase)&&
    (j.review||j.phase==="append-ready"||warn(j)&&(!["attention","capture-interrupted","append-attention"].includes(j.phase)||["retry","manual-resume"].includes(j.recoveryAction)))&&(mustResolve(j)||!seenWarnings.includes(j.key)&&!seenWarnings.includes(j.key+":"+time(j))));
  const current=top?[top]:[],make=j=>j===ex?exportBox(j):taskBox(j),keyFor=j=>j===ex?"export":j.key;
  const signature=items=>JSON.stringify([items,caps.import_retry,caps.context_settings]);
  updateBoxes($("jobs"),current,make,signature(current),keyFor);
  if(history||$("history").open){updateBoxes($("past"),all,make,signature(all),keyFor);
    if(!all.length)$("past").textContent=L("还没有任务。","No tasks yet.");}
}
