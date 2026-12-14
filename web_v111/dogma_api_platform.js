import { app } from '../../scripts/app.js';
import { api } from '../../scripts/api.js';
import { PlatformUI } from './dogma_api_ui.js?v=1.0.69';
import { ALL_FAMILIES,copy,migrateState,activeReferences,inputSpec,viewParameters,parameterSpecs,modelValues,modelType,modelParameters,parameterKey,happywanMediaInputs,fluxVideoInputs,mediaKind } from './dogma_api_core.js?v=1.0.69';
const ROOT=new URL('.',import.meta.url);
const css=document.createElement('link');css.rel='stylesheet';css.href=new URL('dogma_api_platform.css?v=1.0.69',ROOT);document.head.append(css);
let opened=null,queueLock=false;
const cachedSchemas=fetch(new URL('dogma_api_schemas.json?v=1.0.69',ROOT)).then(r=>r.json()).catch(()=>({}));

class ComfyBridge {
 constructor(node){this.node=node;this.preview=false;this.pricingNodes=new Map();}
 get widget(){return this.node.widgets.find(w=>w.name==='config');}
 load(){const s=JSON.parse(this.widget.value||'{}');if(!s.models)throw new Error('Apri DOGMA_API_PLATFORM_V5.json.');return migrateState(s);}
 async initialize(state){
  const [defaults,catalog,cached]=await Promise.all([(await fetch(new URL('dogma_api_defaults.json?v=1.0.69',ROOT))).json(),this.request('/catalog'),cachedSchemas]);
  for(const [key,value] of Object.entries(defaults.models))state.models[key] ||= copy(value);
  this.catalog=catalog;this.defs=cached;
  const live=await Promise.allSettled(Object.keys(cached).map(async type=>{const r=await api.fetchApi('/object_info/'+encodeURIComponent(type));if(!r.ok)throw new Error(type);const d=await r.json();return [type,d[type]];}));
  for(const r of live)if(r.status==='fulfilled'&&r.value[1])this.defs[r.value[0]]=r.value[1];
  if(state.workspace){try{await this.workspace(state.workspace);}catch(e){this.workspaceError=e.message;}}
  try{
   const script=[...document.querySelectorAll('script[type=module][src]')].find(x=>x.src.includes('/assets/'));
   const base=script?.src||new URL('/assets/index.js',location.href).href;
   const names=this.catalog.frontend;
   if(names.billing&&names.credits){
    const [billing,credits]=await Promise.all([import(new URL(names.billing.file,base).href),import(new URL(names.credits.file,base).href)]);
    this.billing=billing[names.billing.context]();this.nativePricing=billing[names.billing.pricing]();this.formatCredits=credits[names.credits.format];
   }
  }catch(e){console.warn('DOGMA: servizi crediti/prezzi non disponibili in questo frontend.');}
 }
 save(s){this.widget.value=JSON.stringify(s);this.node.setDirtyCanvas?.(true,true);clearTimeout(this.saveTimer);this.saveTimer=setTimeout(()=>{if(this.node.graph===app.graph)app.graph.change?.();},250);}
 loadingLogo(){return new URL('./dogma_api_assets/dogma-loading.mp4',ROOT).href;}
 explorer(path){return this.request('/explorer',{path});}
 logo(){return new URL('dogma_api_logo.png',ROOT).href;}
 view(file){if(file?.workspace&&file?.relative)return api.apiURL('/dogma/api/v2/workspace-media?'+new URLSearchParams({workspace:file.workspace,relative:file.relative}));if(file?.url)return file.url;return api.apiURL('/view?'+new URLSearchParams(viewParameters(file)));}
 async request(path,body,signal){const headers={};if(this.catalog?.access?.token)headers['X-Dogma-Access']=this.catalog.access.token;if(body!==undefined)headers['Content-Type']='application/json';const response=await api.fetchApi('/dogma/api/v2'+path,{signal,method:body===undefined?'GET':'POST',headers,...(body!==undefined?{body:JSON.stringify(body)}:{})});if(!response.ok)throw new Error((await response.text()).slice(0,800));return response.json();}
 async upload(file){const body=new FormData();body.append('image',file,file.name);body.append('type','input');body.append('subfolder','DOGMA_API');body.append('overwrite','false');const r=await api.fetchApi('/upload/image',{method:'POST',body});if(!r.ok)throw new Error('Caricamento non riuscito.');const d=await r.json();return {file:[d.subfolder,d.name].filter(Boolean).join('/'),kind:mediaKind(file)};}
 async workspace(path){return this.request('/workspace',{path});}
 async chooseFolder(){return {browse:true};}
 async mkdir(path,name){return this.request('/mkdir',{path,name});}
 async folders(path){return this.request('/folders?'+new URLSearchParams({path:path||''}));}
 async library(){return (await this.request('/library')).records;}
 async previewReference(ref,settings){return this.request('/reference-preview',{file:ref.file,settings});}
 async openOutput(id,index){return this.request('/open-output',{id,index});}
 async credits(){
  if(!this.billing||!this.formatCredits)return {text:'CREDITS —',title:'Saldo non disponibile. Apri l’account Comfy.'};
  try{await this.billing.fetchBalance();const raw=this.billing.balance,b=raw&&'value' in raw?raw.value:raw;const amount=b?.effectiveBalanceMicros??b?.amountMicros;if(!Number.isFinite(amount))return {text:'ACCEDI A COMFY',title:'Accedi all’account da Comfy per vedere i crediti.'};return {text:this.formatCredits({cents:amount,locale:'it-IT',numberOptions:{minimumFractionDigits:0,maximumFractionDigits:2}})+' CREDITS LEFT',title:'Saldo dello stesso account e workspace di Comfy'};}catch{return {text:'CREDITS —',title:'Saldo temporaneamente non disponibile. Clicca per aggiornare.'};}
 }
 inputSpec(state,f,key){return inputSpec(this.defs?.[modelType(state,f)],modelParameters(state,f),key);}
 parameterSpecs(state,f){return parameterSpecs(this.defs?.[modelType(state,f)],modelParameters(state,f));}
 changeModel(state,f){const m=state.models[f.key],key=parameterKey(state,f);m[key]=modelValues(this.defs?.[modelType(state,f)],m[key]);}
 price(state,f){
  if(!this.nativePricing||!this.defs)return '';
  const m=state.models[f.key],frames=f.key==='seedance'&&m.engine==='frames',type=modelType(state,f),def=this.defs[type];if(!def)return '';
  let n=this.pricingNodes.get(type);if(!n){n={constructor:{nodeData:def},inputs:[],widgets:[],isInputConnected:i=>!!n.inputs[i]?.link};this.pricingNodes.set(type,n);}
  const refs=activeReferences(state),images=refs.filter(r=>r.kind==='image'),videos=refs.filter(r=>r.kind==='video');
  const values=modelParameters(state,f);n.widgets=Object.entries(values).map(([name,value])=>({name,value}));
  n.inputs=[];
  if(f.key==='fluxvideo'){const wrap=ref=>({ref,link:1});n.inputs=Object.keys(fluxVideoInputs(state,images.map(wrap),videos.map(wrap),refs.filter(r=>r.kind==='audio').map(wrap))).map(name=>({name,link:1}));}
  else if(f.key==='happywan'){const wrap=r=>({ref:r,link:1});n.inputs=Object.keys(happywanMediaInputs(state,images.map(wrap),videos.map(wrap),refs.filter(r=>r.kind==='audio').map(wrap))).map(name=>({name,link:1}));}
  else if(f.key==='nano'){if(type==='GeminiNanoBanana3')images.forEach((r,i)=>n.inputs.push({name:`images.image_${i+1}`,link:1}));else if(images.length)n.inputs.push({name:'images',link:1});}
  else if(f.key==='seedance'&&frames){for(const r of images)n.inputs.push({name:r.role==='last'?'last_frame':'first_frame',link:1});}
  else if(f.key==='seedance'){images.forEach((r,i)=>n.inputs.push({name:`model.reference_images.image_${i+1}`,link:1}));videos.forEach((r,i)=>n.inputs.push({name:`model.reference_videos.video_${i+1}`,link:1}));}
  else images.forEach((r,i)=>n.inputs.push({name:`${f.key==='flux'?'':'model.'}images.image_${i+1}`,link:1}));
  try{return this.nativePricing.getNodeDisplayPrice(n,new Map(Object.entries(values)))||'';}catch{return '';}
 }
 async check(state,compiled){
  const types=[...new Set(Object.values(compiled.output).map(n=>n.class_type))];
  const available=await Promise.all(types.map(async type=>{const r=await api.fetchApi('/object_info/'+encodeURIComponent(type));return r.ok&&(await r.json())[type]?type:null;}));
  const missing=types.filter(t=>!available.includes(t));if(missing.some(type=>type.startsWith('Flux31')&&type.endsWith('VideoNode')))throw new Error('FLUX 3.1 Video richiede i nuovi nodi API BFL. Aggiorna ComfyUI e riavvialo.');if(missing.length)throw new Error('Nodi mancanti: '+missing.join(', '));
  await Promise.all(activeReferences(state).flatMap(ref=>[ref.file,ref.process?.maskFile].filter(Boolean)).map(async file=>{const r=await fetch(this.view(file),{method:'HEAD'});if(!r.ok)throw new Error('Reference assente: '+file+'. Ricaricala dal pannello.');}));
 }
 async prepareVideos(compiled){
  const generators=Object.values(compiled.output).filter(n=>n.class_type.startsWith('HappyWan'));
  const ids=[...new Set(generators.flatMap(n=>Object.values(n.inputs).filter(v=>Array.isArray(v)&&compiled.output[v[0]]?.class_type==='LoadVideo').map(v=>v[0])))];
  if(!ids.length)return [];
  this.mediaController=new AbortController();
  try{
   const data=await this.request('/prepare-happywan-videos',{files:ids.map(id=>compiled.output[id].inputs.file)},this.mediaController.signal);
   const replacements=new Map(),converted=data.videos.filter(v=>v.converted);
   for(const [i,id] of ids.entries())if(data.videos[i].converted){const replacement='happywan_video_'+i;compiled.output[replacement]=copy(compiled.output[id]);compiled.output[replacement].inputs.file=data.videos[i].file;replacements.set(id,replacement);}
   for(const n of generators)for(const [key,value] of Object.entries(n.inputs))if(Array.isArray(value)&&replacements.has(value[0]))n.inputs[key]=[replacements.get(value[0]),value[1]];
   for(const job of compiled.jobs.filter(j=>j.family==='happywan')){job.mediaPreparation=converted;job.mediaNotice=converted.map(v=>v.notice).join(' ');const output=compiled.output[job.output];output.inputs.metadata=JSON.stringify({...JSON.parse(output.inputs.metadata),mediaPreparation:converted,mediaNotice:job.mediaNotice});}
   return converted.map(v=>v.notice);
  }finally{this.mediaController=null;}
 }
 cancelPreparation(){this.mediaController?.abort();}
 async queueState(){const r=await api.fetchApi('/queue',{signal:AbortSignal.timeout(10000)});if(!r.ok)throw new Error('Coda Comfy non disponibile.');return r.json();}
 async queue(compiled,batch,state){
  if(queueLock||app.processingQueue||app.queueItems?.length)throw new Error('Comfy sta già inviando una richiesta. Riprova tra un momento.');
  queueLock=true;let result=null,used=false,queueError=null,build,capture;
  const nativeBuild=app.graphToPrompt,nativeQueue=api.queuePrompt;
  try{
   const workflow=copy(app.graph.serialize());workflow.extra ||= {};workflow.extra.dogma_api_batch={session:state.session,id:batch,jobs:copy(compiled.jobs)};
   build=function(...args){if(used)return nativeBuild.apply(this,args);used=true;return Promise.resolve({workflow,output:compiled.output});};
   capture=async function(...args){try{const r=await nativeQueue.apply(this,args);if(args[1]?.workflow===workflow)result=r;return r;}catch(e){if(args[1]?.workflow===workflow)queueError=e;throw e;}};
   app.graphToPrompt=build;api.queuePrompt=capture;
   await app.queuePrompt(0,1);if(queueError)throw queueError;
   if(!result?.prompt_id)throw new Error('Comfy non ha accettato il batch. Controlla accesso e messaggi di Comfy.');return result.prompt_id;
  }finally{if(build&&app.graphToPrompt===build)app.graphToPrompt=nativeBuild;if(capture&&api.queuePrompt===capture)api.queuePrompt=nativeQueue;queueLock=false;}
 }
 subscribe(handler){const controller=new AbortController();for(const name of ['execution_start','executing','executed','execution_success','execution_error','execution_interrupted','progress','progress_state','dogma_video_repair','dogma_image_download'])api.addEventListener(name,e=>{let d=e.detail;if(name==='execution_start')this.activePrompt=d.prompt_id;if(name==='executing'){if(typeof d==='string'||d===null)d={node:d,prompt_id:this.activePrompt};else if(d&&!d.prompt_id)d={...d,prompt_id:this.activePrompt};}handler(name,d);},{signal:controller.signal});return ()=>controller.abort();}
 async history(){const r=await api.fetchApi('/history?max_items=200',{signal:AbortSignal.timeout(10000)});if(!r.ok)throw new Error('Cronologia non disponibile.');return r.json();}
 async cancel(id){const r=await api.fetchApi('/jobs/'+encodeURIComponent(id)+'/cancel',{method:'POST',signal:AbortSignal.timeout(10000)});if(r.ok)return r.json();if(r.status!==404)throw new Error('Interruzione non riuscita.');await api.fetchApi('/queue',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({delete:[id]})});const stopped=await api.fetchApi('/interrupt',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({prompt_id:id})});if(!stopped.ok)throw new Error('Interruzione non riuscita.');}
 download(state){this.save(state);const url=URL.createObjectURL(new Blob([JSON.stringify(app.graph.serialize(),null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='DOGMA_API_PLATFORM_SESSION.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
 close(){opened=null;}
}
app.registerExtension({name:'DOGMA.APIPlatform.2',async beforeRegisterNodeDef(type,data){if(data.name!=='DOGMAAPIPlatformV1')return;const previous=type.prototype.onNodeCreated;type.prototype.onNodeCreated=function(...args){const result=previous?.apply(this,args),config=this.widgets?.find(w=>w.name==='config');if(config){config.type='hidden';config.computeSize=()=>[0,-4];}this.addWidget('button','APRI DOGMA / API PLATFORM',null,()=>{if(opened){opened.root?.focus();return;}try{opened=new PlatformUI(new ComfyBridge(this));opened.open().catch(e=>{opened?.close();opened=null;app.ui.dialog.show(e.message);});}catch(e){opened=null;app.ui.dialog.show(e.message);}},{serialize:false});this.size=[390,110];return result;};}});
