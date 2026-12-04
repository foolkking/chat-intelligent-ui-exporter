// Opaque origin, no extension APIs, no network. Only a private one-shot channel.
// Compiled DIL runs in a terminable Worker, not on the source/extension UI thread.
(()=>{
  "use strict";
  const render=globalThis.ChatExportDilRender;
  ChatExportI18n.setLocale("en");
  function evaluateWorker(){
    const send=postMessage.bind(globalThis),evaluate=ChatExportDilRender.evaluate;
    onmessage=({data:{dil,words,variants}})=>{
      globalThis.ChatExportI18n={
        t(key,...args){
          let value=words.words[key]??key;
          if(typeof value==="object")value=value[new Intl.PluralRules("en").select(args.find(a=>typeof a==="number")??0)]??value.other;
          return String(value).replace(/\{(\d+)\}/g,(all,i)=>args[i]===undefined?all:String(args[i]));
        },cjkFonts:()=>words.fonts
      };
      const execute=(code,scope)=>Function(...Object.keys(scope),code)(...Object.values(scope));
      try{
        if(variants)send({variants:ChatExportDilRender.stateVariants(dil,execute)});
        else{
          // An unsupported operation after DIL.render must not discard the
          // frame already produced. evaluate itself still rejects an empty tree.
          let missing=false;
          const tree=evaluate(dil,(code,scope)=>{try{execute(code,scope);}catch{missing=true;}});
          send({tree,missing});
        }
      }catch{send({failed:true});}
    };
  }
  function evaluate(dil,variants=false){
    return new Promise(resolve=>{
      const url=URL.createObjectURL(new Blob([render.source(),`\n(${evaluateWorker})();`],{type:"text/javascript"}));
      let done=false,worker,timer;
      const finish=value=>{if(done)return;done=true;clearTimeout(timer);worker?.terminate();URL.revokeObjectURL(url);resolve(value);};
      try{
        worker=new Worker(url);timer=setTimeout(()=>finish({failed:true}),2000);
        worker.onmessage=e=>finish(e.data);worker.onerror=e=>{e.preventDefault();finish({failed:true});};
        worker.postMessage({dil,words:render.pageText(),variants});
      }catch{finish({failed:true});}
    });
  }
  // Never load external pixels in the sandbox or let an SVG/CSS URL bypass the
  // source's authenticated attachment pipeline. Unsupported media stay explicit.
  function prepareTree(tree){
    let missing=false,hasImages=false;
    const walk=node=>{
      if(!node||typeof node!=="object")return node;
      if(Array.isArray(node))return node.map(walk);
      if(node.type==="image"&&!/^data:image\/(?:png|jpeg|webp|gif);base64,/i.test(node.props?.data||node.props?.src||"")){
        missing=true;return {type:"text",props:{},children:["[Image unavailable]"]};
      }
      if(node.type==="image"){
        hasImages=true;return {...node,props:{...node.props,data:node.props.data||node.props.src},children:[]};
      }
      // This slot is resolved against the source page (or reported missing by
      // the local-package adapter), never painted as an empty card.
      if(node.type==="learning-image")return node;
      if(node.type==="map-image"){
        missing=true;return {type:"text",props:{},children:["[Interactive image unavailable]"]};
      }
      return {...node,children:(node.children||[]).map(walk)};
    };
    const result=walk(tree);return {tree:result,missing,hasImages};
  }
  function staticApp(block){
    // An opaque iframe is a privilege boundary, not a CPU boundary: Chromium
    // may run srcdoc JS on the parent's thread. Never run authored AppBlock JS.
    const doc=new DOMParser().parseFromString(block.content,"text/html");
    let missing=false;
    for(const node of doc.querySelectorAll("script,iframe,object,embed,link,meta,base,video,audio,canvas")){
      missing=true;node.remove();
    }
    for(const el of doc.querySelectorAll("*"))for(const attr of [...el.attributes]){
      if(/^on/i.test(attr.name)||["srcdoc","action","formaction","href","xlink:href","srcset"].includes(attr.name)||
          attr.name==="src"&&!/^data:image\/(?:png|jpeg|webp|gif);base64,/i.test(attr.value)){
        missing=true;el.removeAttribute(attr.name);
      }
    }
    return {block:{...block,content:doc.documentElement.outerHTML},missing};
  }
  async function snapshot(dil,textOnly,publish){
    const blocks=render.appBlocks(dil,dil.contentReferences);
    const evaluated=dil.code?await evaluate(dil):null;
    let missing=!evaluated?.tree||!!evaluated.missing,cards=false;
    // A widget's source is not prose; neither compiled JS nor AppBlock HTML is exported.
    const widget=id=>blocks.some(b=>b.invocationId===id)?"":"[Interactive widget unavailable]";
    for(const segment of render.segments(evaluated?.tree)){
      const safe=prepareTree(segment.tree),part={kind:safe.hasImages?"card":segment.kind,
        md:render.toMarkdown(safe.tree,{widget}).replace(/!\[([^\]]*)\]\(data:image\/[^)]*\)/gi,"$1")};
      part.missing=!textOnly&&safe.missing;
      if(part.md.includes("[Interactive widget unavailable]"))part.missing=true;
      if(part.kind==="card"&&!textOnly){
        // As upstream redrawCards does, retry a transient drawing failure up to
        // three times. Reuse the same tree: never replace a good frame with one
        // from a different execution/state, and keep every finished segment.
        for(let attempt=0;attempt<3;attempt++){
          try{Object.assign(part,await render.snapshotPng(safe.tree,document,{maxPixels:24000000}));break;}
          catch{if(attempt===2)part.missing=true;else await new Promise(r=>setTimeout(r,100));}
        }
      }
      missing||=part.missing;cards||=part.kind==="card";publish(part);
    }
    if(cards){
      const extra=await evaluate(dil,true);
      if(Array.isArray(extra?.variants)){
        for(const item of extra.variants){
          if(typeof item.md!=="string"||!item.md.trim())continue;
          const md=item.md.replace(/!\[[^\]]*\]\((?:https?:|data:)[^)]*\)/gi,()=>{
            missing||=!textOnly;return textOnly?"[Image: text only]":"[Image unavailable]";
          });
          publish({kind:"md",md});
        }
      }else missing=true;
    }
    for(const block of blocks){
      const part={kind:"app",md:""};
      if(textOnly){part.md="[Interactive app: "+String(block.title).replace(/[\r\n]/g," ")+"]";part.missing=true;}
      else try{
        const safe=staticApp(block),shot=await render.appBlockPreview(safe.block,document,{staticOnly:true});Object.assign(part,shot);
        part.md=shot.text||"";part.missing=!!(safe.missing||shot.cropped||shot.incomplete);
      }catch{part.missing=true;}
      missing||=part.missing;publish(part);
    }
    return {missing};
  }
  let used=false;
  addEventListener("message",async e=>{
    if(used||e.source!==parent||e.data?.type!=="reader-static"||!e.ports?.[0])return;
    used=true;const port=e.ports[0];
    try{
      const result=await snapshot(e.data.dil,!!e.data.textOnly,p=>{
        // Completed segments extend the wait budget; an unusually long answer
        // isn't rejected merely for containing many individually healthy cards.
        // Only static text/PNGs cross the private port, never trees or programs.
        const part={kind:p.kind,md:p.md,missing:!!p.missing,...(p.png?{png:p.png}:{})};
        port.postMessage({part},p.png?[p.png]:[]);
      });
      port.postMessage({done:true,missing:result.missing});
    }catch{port.postMessage({done:true,missing:true});}
    finally{port.close();}
  });
})();
