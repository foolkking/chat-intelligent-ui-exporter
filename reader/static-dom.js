// Native learning visualizations have no reconstructible program in the source.
// Copy only an unambiguous, already-rendered widget in the verified message.
// No page scrolling, synthetic input, full-page capture or browser permission.
globalThis.ReaderStaticDOM=(()=>{
  const properties=("display position top right bottom left width height min-width min-height max-width max-height "+
    "margin-top margin-right margin-bottom margin-left padding-top padding-right padding-bottom padding-left box-sizing "+
    "border-top border-right border-bottom border-left border-radius background-color background-image color font-family "+
    "font-size font-weight font-style line-height letter-spacing text-align text-transform white-space opacity transform "+
    "transform-origin visibility overflow z-index flex-direction flex-wrap flex-grow flex-shrink flex-basis align-items "+
    "justify-content align-self gap row-gap column-gap grid-template-columns grid-template-rows vertical-align fill stroke "+
    "stroke-width stroke-dasharray stroke-linecap stroke-linejoin fill-opacity stroke-opacity stop-color stop-opacity "+
    "text-anchor dominant-baseline box-shadow").split(" ");
  function blocks(row,source){
    const messages=source.mounted().filter(el=>source.idOf(el)===row.id&&source.roleOf(el)===row.role);
    if(messages.length!==1||source.pending(messages[0]))return [];
    return [...messages[0].querySelectorAll('[data-learning-block="true"]')]
      .filter(el=>source.visible(el)&&!el.matches('[data-learning-block-pending="true"]')&&
        !el.querySelector('[data-learning-block-pending="true"]')&&!el.closest('[inert],[hidden],[aria-hidden="true"]'));
  }
  async function picture(block,{check=()=>{},signal}={}){
    const guard=()=>{signal?.throwIfAborted();check();if(!block.isConnected)throw Error("Widget detached");};guard();
    const rect=block.getBoundingClientRect(),width=Math.ceil(rect.width),height=Math.ceil(rect.height);
    if(!(width>0&&height>0)||width*height*4>24000000)throw Error("Widget layout unavailable");
    const clone=block.cloneNode(true),from=[block,...block.querySelectorAll("*")],to=[clone,...clone.querySelectorAll("*")];
    let incomplete=false,last=performance.now();
    const localPaint=value=>/^url\(\s*(['"]?)#[\w:.-]+\1\s*\)$/i.test(value);
    const css=node=>{
      const result=getComputedStyle(node),out=[];
      for(const key of properties){
        const value=result.getPropertyValue(key);
        if(/url\s*\(/i.test(value)&&!localPaint(value)){incomplete=true;continue;}
        if(value)out.push(key+":"+value);
      }
      return out.join(";");
    };
    for(let i=0;i<from.length;i++){
      // Identity/branch validation at budget boundaries, not a full mounted
      // message scan for every styled descendant of a large visualization.
      signal?.throwIfAborted();if(!block.isConnected)throw Error("Widget detached");
      const el=from[i],copy=to[i];
      if(/^(SCRIPT|STYLE|IFRAME|OBJECT|EMBED|LINK|META|BASE)$/i.test(el.tagName)){copy.remove();incomplete=true;continue;}
      const style=css(el);
      // Do not serialize event handlers, executable links or external pixels.
      for(const attr of [...copy.attributes]){
        if(["href","xlink:href"].includes(attr.name)&&el.tagName.toLowerCase()==="use"&&/^#[\w:.-]+$/.test(attr.value))continue;
        if(/url\s*\(/i.test(attr.value)&&!localPaint(attr.value)){copy.removeAttribute(attr.name);incomplete=true;continue;}
        if(/^on/i.test(attr.name)||["src","srcset","href","xlink:href","action","formaction","class","style"].includes(attr.name)){
          if(el.tagName.toLowerCase()==="use"&&["href","xlink:href"].includes(attr.name))incomplete=true;
          copy.removeAttribute(attr.name);
        }
      }
      copy.setAttribute("style",style);
      if(el.tagName==="CANVAS"){
        const img=document.createElement("img");img.style.cssText=style;
        try{const url=el.toDataURL("image/png");if(!url.startsWith("data:image/png;base64,"))throw Error("Empty canvas");img.src=url;}
        catch{incomplete=true;img.alt="[Canvas unavailable]";}
        copy.replaceWith(img);
      }else if(el.tagName==="IMG"){
        if(/^data:image\/(?:png|jpeg|webp|gif);base64,/i.test(el.currentSrc||el.src))copy.setAttribute("src",el.currentSrc||el.src);
        else{copy.remove();incomplete=true;}
      }else if(/^(VIDEO|AUDIO)$/i.test(el.tagName)){copy.remove();incomplete=true;}
      else{
        if(el.tagName==="INPUT"){
          if(["checkbox","radio"].includes(el.type))el.checked?copy.setAttribute("checked",""):copy.removeAttribute("checked");
          else copy.setAttribute("value",el.value);
        }else if(el.tagName==="TEXTAREA")copy.textContent=el.value;
        else if(el.tagName==="OPTION")el.selected?copy.setAttribute("selected",""):copy.removeAttribute("selected");
      }
      if(performance.now()-last>8){await new Promise(r=>setTimeout(r,0));guard();last=performance.now();}
    }
    clone.style.margin="0";clone.style.position="relative";clone.style.left="0";clone.style.top="0";
    const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><foreignObject width="100%" height="100%"><div xmlns="http://www.w3.org/1999/xhtml">${new XMLSerializer().serializeToString(clone)}</div></foreignObject></svg>`;
    const image=new Image();
    await new Promise((resolve,reject)=>{
      let ended=false;
      const finish=error=>{if(ended)return;ended=true;clearTimeout(timer);signal?.removeEventListener("abort",cancel);image.onload=image.onerror=null;error?reject(error):resolve();};
      const cancel=()=>{finish(signal.reason);image.src="";};
      const timer=setTimeout(()=>finish(Error("Widget decode timed out")),3000);
      signal?.addEventListener("abort",cancel,{once:true});
      image.onload=()=>finish();image.onerror=()=>finish(Error("Widget decode failed"));
      image.src="data:image/svg+xml;charset=utf-8,"+encodeURIComponent(svg);
    });
    guard();const now=block.getBoundingClientRect();
    if(Math.abs(now.width-rect.width)>1||Math.abs(now.height-rect.height)>1)throw Error("Widget layout changed");
    const canvas=document.createElement("canvas");canvas.width=width*2;canvas.height=height*2;
    const ctx=canvas.getContext("2d");ctx.fillStyle="#fff";ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(image,0,0,canvas.width,canvas.height);
    const blob=await new Promise((resolve,reject)=>{
      const timer=setTimeout(()=>reject(Error("Widget encode timed out")),3000);
      canvas.toBlob(b=>{clearTimeout(timer);b?resolve(b):reject(Error("Widget image unavailable"));},"image/png");
    });
    guard();return {blob,incomplete,text:block.innerText||""};
  }
  async function capture(row,source,options={}){
    const refs=row.nativeWidgets||[],results=[];
    for(const ref of refs){
      options.signal?.throwIfAborted();options.check?.();
      const found=blocks(row,source);
      const matches=found.filter(el=>el.getAttribute("data-conversation-learning-type")===ref.kind);
      // Equal-looking demos are not interchangeable. Do not guess by DOM order.
      if(!ref.kind||matches.length!==1||refs.filter(r=>r.kind===ref.kind).length!==1){
        results.push({index:ref.index,missing:true});continue;
      }
      try{
        const widget=matches[0],shot=await picture(widget,{...options,check:()=>{
          options.check?.();
          if(widget.getAttribute("data-conversation-learning-type")!==ref.kind||!blocks(row,source).includes(widget))
            throw Error("Widget identity changed");
        }});
        options.check?.();
        if(!blocks(row,source).includes(widget))throw Error("Widget identity changed");
        results.push({index:ref.index,...shot,missing:shot.incomplete});
      }catch(e){
        options.signal?.throwIfAborted();options.check?.();results.push({index:ref.index,missing:true});
      }
    }
    return results;
  }
  return {capture,picture};
})();
