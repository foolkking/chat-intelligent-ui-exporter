// Save-only adapter. Programs go to a disposable opaque sandbox, never to Reader.
// Navigation still uses ReaderVisible and does not execute or rasterize history.
globalThis.ReaderStatic=(()=>{
  const aborted=()=>new DOMException("Static capture cancelled","AbortError");
  const failure=()=>Error("Static preview unavailable");
  function request(dil,{textOnly=false,signal,check=()=>{},timeout=15000}={}){
    check();signal?.throwIfAborted();
    return new Promise((resolve,reject)=>{
      const frame=document.createElement("iframe"),channel=new MessageChannel();
      const parts=[];let ended=false,loaded=false,timer;
      frame.dataset.readerStatic="";frame.tabIndex=-1;frame.setAttribute("aria-hidden","true");
      frame.style.cssText="position:fixed;left:0;top:0;width:760px;height:600px;border:0;opacity:0;pointer-events:none;z-index:-1";
      const finish=(error,value)=>{
        if(ended)return;ended=true;clearTimeout(timer);clearInterval(clock);
        signal?.removeEventListener("abort",cancel);channel.port1.close();channel.port2.close();frame.remove();
        error?reject(error):resolve(value);
      };
      const cancel=()=>finish(signal?.reason||aborted());
      const deadline=()=>{clearTimeout(timer);timer=setTimeout(()=>parts.length?
        finish(null,{parts,missing:true}):finish(failure()),timeout);};
      deadline();
      const clock=setInterval(()=>{try{check();}catch(e){finish(e);}},100);
      signal?.addEventListener("abort",cancel,{once:true});
      channel.port1.onmessage=event=>{
        const value=event.data;
        if(value?.part){
          parts.push(value.part);deadline();return;
        }
        if(value?.done===true)finish(null,{parts,missing:!!value.missing});
        else finish(failure());
      };
      channel.port1.onmessageerror=()=>finish(failure());
      frame.onload=()=>{
        // A sandbox navigating itself must not acquire a second request/port.
        if(loaded||ended)return;loaded=true;
        try{frame.contentWindow.postMessage({type:"reader-static",dil,textOnly},"*",[channel.port2]);}
        catch{finish(failure());}
      };
      frame.onerror=()=>finish(failure());
      try{frame.src=chrome.runtime.getURL("static-sandbox.html");document.documentElement.append(frame);}
      catch{finish(failure());}
    });
  }
  function png(value){
    if(!(value instanceof ArrayBuffer)||value.byteLength<33)return null;
    const bytes=new Uint8Array(value),v=new DataView(value);
    if([137,80,78,71,13,10,26,10].some((b,i)=>bytes[i]!==b)||v.getUint32(8)!==13||v.getUint32(12)!==0x49484452)return null;
    const width=v.getUint32(16),height=v.getUint32(20);
    return width>0&&height>0&&width<=32767&&height<=32767&&width*height<=24000000?bytes:null;
  }
  async function capture(row,{textOnly=false,signal,check=()=>{},store,render=request}={}){
    if(!row.dil)return null;
    const guard=()=>{signal?.throwIfAborted();check();};guard();
    // Send only the compiler's input data, not the whole message/account/target.
    const input={};
    for(const key of ["code","constants","appData","requiredComponents","clientDefinedWidgets"])
      if(Object.hasOwn(row.dil,key))input[key]=row.dil[key];
    input.contentReferences=row.contentReferences||[];
    let result;
    try{result=await render(input,{textOnly,signal,check:guard});}
    catch(e){guard();if(e.name==="AbortError")throw e;result={missing:true};}
    guard();
    const parts=Array.isArray(result?.parts)?result.parts:[],body=[],assets=[];
    let missing=result?.missing===true||!parts.length,bytes=0,index=0;
    const hash=await crypto.subtle.digest("SHA-256",new TextEncoder().encode("reader-static-v1\n"+row.id));
    const prefix=Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,"0")).join("").slice(0,20);
    for(const part of parts){
      guard();index++;
      if(!["md","card","app"].includes(part?.kind)){missing=true;continue;}
      if(part?.kind==="card"||part?.kind==="app"){
        if(!textOnly){
          const data=png(part.png);
          if(data){
            const path=`assets/${prefix}-interaction-${index}.png`;
            // Storage/IO failures are not rendering failures. Never silently drop a
            // PNG that failed to persist or swallow cancellation/changed source.
            await store(path,data);guard();assets.push(path);bytes+=data.byteLength;
            body.push(`![Interactive ${part.kind==="app"?"app":"card"}](${path})`);
          }else{missing=true;body.push("[Interactive preview unavailable]");}
        }
      }
      if(typeof part?.md==="string"&&part.md.trim())body.push(part.md);
      if(part?.missing)missing=true;
    }
    const text=parts.some(p=>["md","card","app"].includes(p?.kind)&&typeof p?.md==="string"&&p.md.trim());
    if((!text||missing)&&typeof row.dil.fallbackMarkdown==="string"&&row.dil.fallbackMarkdown.trim()&&
        !body.join("\n\n").includes(row.dil.fallbackMarkdown.trim()))body.push(row.dil.fallbackMarkdown);
    if(!body.length)body.push("[Interactive content unavailable]");
    return {body:body.join("\n\n"),missing,assets,images:assets,bytes};
  }
  return {capture,png};
})();
