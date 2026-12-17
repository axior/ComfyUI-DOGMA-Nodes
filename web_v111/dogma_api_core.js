export const copy=x=>JSON.parse(JSON.stringify(x));
export const FAMILIES=[
 {key:'nano',name:'Nanobanana',short:'NB',type:'GeminiImage2Node'},
 {key:'gpt',name:'GPT Image',short:'GPT',type:'OpenAIGPTImageNodeV2'},
 {key:'flux',name:'Flux 3',short:'F3',type:'Flux3ImageNode'},
 {key:'seedream',name:'Seedream',short:'SD',type:'ByteDanceSeedreamNodeV3'},
];
export const VIDEO_FAMILIES=[{key:'seedance',name:'Seedance',short:'V',type:'ByteDance2ReferenceNodeV2'},{key:'happywan',name:'HappyWan',short:'HW',type:'HappyWanReferenceToVideoApi'},{key:'fluxvideo',name:'FLUX 3.1 Video',short:'F31V',type:'Flux31ReferenceToVideoNode'}];
const FLUX_VIDEO_DEFAULT={enabled:false,outputAudio:true,expanded:false,quantity:1,parameters:{mode:'quality',aspect_ratio:'auto',duration:'5',resolution:'720p',safety_tolerance:4,seed:42}};
export function fluxVideoType(s){
 if(videoEngine(s)==='frames')return 'Flux31ImageToVideoNode';
 return activeReferences(s).length?'Flux31ReferenceToVideoNode':'Flux31TextToVideoNode';
}
export function fluxVideoInputs(s,images,videos,audios){
 if(videoEngine(s)==='frames')return images.length?{start_frame:images[0].link}:{};
 const links={};
 for(const [kind,items] of Object.entries({image:images,video:videos,audio:audios}))
  items.forEach((item,i)=>{links[kind+'s.'+kind+'_'+(i+1)]=item.link;});
 return links;
}
const HAPPYWAN_DEFAULT={"enabled":false,"expanded":false,"quantity":1,"task":"reference","parameters":{"model":"happywan","model.resolution":"720P","model.ratio":"adaptive","model.duration":"5","model.audio":true,"model.seed":42,"model.watermark":false},"frames":{"model":"happywan","model.resolution":"720P","model.ratio":"adaptive","model.duration":"5","model.audio":true,"model.seed":42,"model.watermark":false},"edit":{"model":"happywan","model.resolution":"720P","model.audio":true,"model.seed":42,"model.watermark":false},"extend":{"model":"happywan","model.resolution":"720P","model.duration":"5","model.audio":true,"model.seed":42,"model.watermark":false}};
export const NANO_MODELS=['Nano Banana 3','gemini-3-pro-image-preview','Nano Banana 2 (Gemini 3.1 Flash Image)'];
const NANO3_DEFAULT={"resolution":"2K","resolution.aspect_ratio":"auto","background":"auto","thinking_level":"MEDIUM","seed":42,"response_modalities":"IMAGE","system_prompt":"Follow the user prompt and the assigned roles of the reference images precisely."};
export function selectNanoModel(s,value){const m=s.models.nano;m.engine=value===NANO_MODELS[0]?'nano3':'legacy';if(m.engine==='legacy')m.parameters.model=value;}
export const videoEngine=s=>s.models.seedance?.engine||'reference';
export const parameterKey=(s,f)=>f.key==='nano'&&s.models.nano.engine==='nano3'?'nano3':f.key==='happywan'?(videoEngine(s)==='frames'?'frames':s.models.happywan.task==='edit'?'edit':s.models.happywan.task==='extend'?'extend':'parameters'):(s.models[f.key].engine==='frames'?'frames':'parameters');
export const modelParameters=(s,f)=>s.models[f.key][parameterKey(s,f)];
export const modelType=(s,f)=>f.key==='fluxvideo'?fluxVideoType(s):f.key==='nano'&&s.models.nano.engine==='nano3'?'GeminiNanoBanana3':f.key==='happywan'?({frames:'HappyWanImageToVideoApi',edit:'HappyWanVideoEditApi',extend:'HappyWanVideoExtendApi',parameters:f.type}[parameterKey(s,f)]):(parameterKey(s,f)==='frames'?'ByteDance2FirstLastFrameNode':f.type);
export const ALL_FAMILIES=[...FAMILIES,...VIDEO_FAMILIES];
export const families=s=>s.mode==='video'?VIDEO_FAMILIES:FAMILIES;
export function orderedFamilies(s){
 const available=families(s),order=Array.isArray(s.modelOrder)?s.modelOrder:[];
 return [...new Set([...order,...available.map(f=>f.key)])].map(key=>available.find(f=>f.key===key)).filter(Boolean);
}
export const safeName=s=>String(s||'').trim().replace(/[^\p{L}\p{N}_.-]+/gu,'_').replace(/^\.+/,'').slice(0,100);
export function inputSpec(def,values,name){
 const parts=name.split('.');let inputs=def?.input;
 for(let i=0;i<parts.length;i++){
  const spec=inputs?.required?.[parts[i]]||inputs?.optional?.[parts[i]];if(!spec)return null;
  if(i===parts.length-1)return spec;
  if(spec[0]==='COMFY_DYNAMICCOMBO_V3'){const key=values[parts.slice(0,i+1).join('.')];inputs=spec[1].options.find(o=>o.key===key)?.inputs;}else return null;
 }
 return null;
}
export function viewParameters(file){
 if(typeof file!=='string')return {filename:file.filename,subfolder:file.subfolder||'',type:file.type||'output'};
 const parts=file.replaceAll('\\','/').split('/');return {filename:parts.pop(),subfolder:parts.join('/'),type:'input'};
}
export function choicesFor(spec){if(!spec)return null;if(Array.isArray(spec[0]))return spec[0];if(spec[0]==='COMBO')return spec[1].options;if(spec[0]==='COMFY_DYNAMICCOMBO_V3')return spec[1].options.map(o=>o.key);return null;}
export function parameterSpecs(def,values){
 const result={};const walk=(inputs,prefix='')=>{for(const [key,spec] of Object.entries({...inputs?.required,...inputs?.optional})){
  const name=prefix+key;const choices=choicesFor(spec);
  if(choices||['INT','FLOAT','BOOLEAN','STRING'].includes(spec[0]))result[name]=spec;
  if(spec[0]==='COMFY_DYNAMICCOMBO_V3')walk(spec[1].options.find(o=>o.key===values[name])?.inputs,name+'.');
 }};walk(def?.input);return result;
}
export function modelValues(def,values){
 const specs=parameterSpecs(def,values),next={};for(const [key,spec] of Object.entries(specs)){
  const choices=choicesFor(spec),value=values[key];next[key]=value!==undefined&&(!choices||choices.includes(value))?value:spec[1]?.default??choices?.[0]??(spec[0]==='BOOLEAN'?false:spec[0]==='STRING'?'':0);
 }return next;
}
export function sortedChoices(key,values){
 const list=[...new Set(values.map(String))];if(!/resolution|size_preset|size$/.test(key))return list;
 const score=v=>{if(key==='model.size_preset'){const tier=v.match(/([\d.]+)K/i);return tier?+tier[1]:Infinity;}const dims=v.match(/(\d+)x(\d+)/);if(dims)return +dims[1]*+dims[2];const k=v.match(/([\d.]+)\s*[kK]/);if(k)return +k[1]*1000;const p=v.match(/(\d+)p/i);if(p)return +p[1];return Infinity;};return list.sort((a,b)=>score(a)-score(b));
}
export function todayCode(){const parts=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Rome',day:'2-digit',month:'2-digit',year:'2-digit'}).formatToParts(new Date());return ['day','month','year'].map(k=>parts.find(p=>p.type===k).value).join('');}
export function titleParts(s){return [s.project,s.scene,s.filename||'DOGMA',s.appendDate?(s.dateMode==='today'?todayCode():s.date||todayCode()):''].map(safeName).filter(Boolean);}
export function prefix(s,f){return ['DOGMA/API',safeName(s.project),safeName(s.scene),titleParts(s).join('_')+'_'+f.short].filter(Boolean).join('/');}
export function migrateState(raw){
 const s=copy(raw);s.schema=4;s.session ||= crypto.randomUUID();s.prompts ||= {image:s.prompt||'',video:''};s.mode ||= 'image';s.imageEdit ??= true;s.appendDate ??= false;s.date ||= todayCode();s.runCount ||= 1;
 s.dateMode ||= raw.schema===1?'manual':'today';if(s.dateMode==='today')s.date=todayCode();
 s.workspace ||= '';s.library ||= [];s.results ||= [];s.references ||= [];s.filters ||= {models:[],project:'*',scene:'*',kind:'all',workspace:'*'};s.density ??= 45;s.workExpanded ??= false;
 for(const m of Object.values(s.models||{})){m.parameters ||= m.variants?.[0]||{};delete m.variants;delete m.editVariant;delete m.seedMode;}
 s.models.happywan ||= copy(HAPPYWAN_DEFAULT);
 s.models.fluxvideo ||= copy(FLUX_VIDEO_DEFAULT);
 s.models.fluxvideo.outputAudio ??= true;
 s.models.nano.nano3 ||= copy(NANO3_DEFAULT);
 s.filters.hideErrors ??= false;s.videoRepair ??= false;s.compareEnabled ??= true;
 s.modelOrder=[...new Set([...(Array.isArray(s.modelOrder)?s.modelOrder:[]),...ALL_FAMILIES.map(f=>f.key)])].filter(key=>ALL_FAMILIES.some(f=>f.key===key));
 for(const [i,r] of s.references.entries()){r.kind ||= 'image';r.role ||= 'reference';const legacyMask=raw.schema===1&&i===0&&!!raw.maskEnabled;r.process ||= {enabled:legacyMask,mask:legacyMask,maskMode:'edit',invert:false,flip:false,crop:false,resizeMpx:false,megapixels:1,expand:0,blur:0,fillHoles:false,targetWidth:0,targetHeight:0,source:'paint',prompt:'',segment:0,background:'#ff00ff'};}
 if(raw.schema<3)for(const r of [...s.references])if(r.kind==='image'&&r.modes?.includes('video')&&['first','last'].includes(r.role))s.references.push({...copy(r),role:'reference'});
 for(const r of s.results)r.kind ||= 'image';
 return s;
}
export function plannedJobs(s){const repeats=Number(s.runCount??1);if(!Number.isInteger(repeats)||repeats<1||repeats>64)throw new Error('Run deve essere da 1 a 64.');const counts={};return Array.from({length:repeats},(_,repeat)=>families(s).flatMap(f=>{const m=s.models[f.key];if(!m?.enabled)return[];const n=Number(m.quantity);if(!Number.isInteger(n)||n<1||n>64)throw new Error('Quantity deve essere da 1 a 64.');return Array.from({length:n},()=>({family:f.key,index:(counts[f.key]=(counts[f.key]||0)+1)-1,repeat,kind:s.mode==='video'?'video':'image'}));})).flat();}
export const preparedMask=ref=>!!ref.process?.maskFile&&ref.process.samSource===ref.file&&ref.process.samPrompt===ref.process.prompt&&Number(ref.process.samSegment)===Number(ref.process.segment||0);
export function visibleReferences(s){return s.references.filter(r=>(!r.modes||r.modes.includes(s.mode))&&(s.mode==='video'?(videoEngine(s)==='frames'?r.kind==='image'&&['first','last'].includes(r.role):r.role!=='first'&&r.role!=='last'):r.kind==='image'));}
export function activeReferences(s){return visibleReferences(s).filter(r=>r.enabled);}
export function mediaKind(file){
 if(file.type?.startsWith('image/'))return 'image';if(file.type?.startsWith('video/'))return 'video';if(file.type?.startsWith('audio/'))return 'audio';
 if(file.type&&file.type!=='application/octet-stream')return null;
 if(/\.(png|jpe?g|webp|avif|gif|bmp|tiff?)$/i.test(file.name||''))return 'image';
 if(/\.(mp4|mov|m4v|webm|mkv|avi)$/i.test(file.name||''))return 'video';if(/\.(mp3|wav|flac|ogg|m4a|aac)$/i.test(file.name||''))return 'audio';return null;
}
function dimensionError(f,fields,message){return Object.assign(new Error(`${f.name}: ${message}`),{family:f.key,fields});}
const presetSize=label=>String(label).match(/(\d+)\s*[x×]\s*(\d+)/i);
function seedreamMaxPixels(is55,proFlash,presets,widthSpec){
 if(!is55)return proFlash?4624220:16777216;
 // Early 5.5 nodes exposed a 2K catalogue and a narrower Custom range.
 // New nodes include the full 3840 × 2160 area in their own preset list.
 const has4K=presets?.some(label=>/\(4K\)/i.test(label));
 const maxWidth=widthSpec?.[1]?.max;
 return has4K||maxWidth>=11520||(!presets?.length&&maxWidth!==8594)?8294400:4624220;
}
function validateDimensions(f,p,specFor){
 if(f.key==='nano'&&Object.hasOwn(p,'thinking_level')){
  if(p.resolution!=='custom')return;
  for(const key of ['resolution.width','resolution.height']){const n=Number(p[key]),info=specFor?.(f,key)?.[1]||{},min=info.min??512,max=info.max??5632;if(!Number.isInteger(n)||n<min||n>max)throw dimensionError(f,[key],`${key.split('.').at(-1).toUpperCase()} = ${p[key]}. Inserisci un intero da ${min} a ${max}.`);}
  const w=Number(p['resolution.width']),h=Number(p['resolution.height']),fields=['resolution.width','resolution.height'];
  if(w*h>2048*2048)throw dimensionError(f,fields,`Nano Banana 3: ${w} × ${h} supera il limite Custom di 4.19 MP.`);
  if(Math.max(w,h)>8*Math.min(w,h))throw dimensionError(f,fields,'Nano Banana 3: il rapporto Custom massimo è 8:1.');
  return;
 }
 const seedream=f.key==='seedream',model=String(p.model||'').toLowerCase();
 const is55=seedream&&/5[.-]5/.test(model),proFlash=seedream&&/5[.-]0.*(?:pro|flash)/.test(model);
 const label=p['model.size_preset'],preset=seedream&&label&&label!=='Custom';
 const presets=seedream?choicesFor(specFor?.(f,'model.size_preset')):null;
 if(preset&&presets?.length){
  if(!presets.includes(label))throw dimensionError(f,['model.size_preset'],p.model+' non offre '+label+' in questa versione di ComfyUI. Scegli un altro preset o aggiorna ComfyUI.');
  // The selected native preset takes precedence over saved Custom values.
  return;
 }
 if(!preset)for(const [k,v] of Object.entries(p))if(/(?:width|height)$/.test(k)){
  const info=specFor?.(f,k)?.[1]||{},n=Number(v);
  const min=info.min??(seedream&&!is55?1024:f.key==='gpt'?480:240);
  const max=info.max??(seedream?(is55?11520:proFlash?4514:k.endsWith('width')?6240:4992):f.key==='gpt'?3840:8594);
  // Seedream's step=2 is a widget increment, not a server-side divisibility rule.
  const step=seedream?1:f.key==='gpt'?16:2,label=k.split('.').at(-1).toUpperCase();
  if(!Number.isInteger(n)||n<min||n>max||n%step)throw dimensionError(f,[k],`${label} = ${v}. Inserisci un intero da ${min} a ${max}${step>1?`, multiplo di ${step}`:''}.`);
 }
 if(!seedream)return;
 const match=preset&&presetSize(label);
 // Presets retain native precedence over the unused Custom width and height.
 const w=Number(match?match[1]:p['model.width']),h=Number(match?match[2]:p['model.height']);
 if(preset&&!match)return;
 const fields=preset?['model.size_preset']:['model.width','model.height'];
 const pixels=w*h,min=is55||proFlash||/4[.-]0/.test(model)?921600:3686400;
 const max=seedreamMaxPixels(is55,proFlash,presets,specFor?.(f,'model.width'));
 if(!Number.isInteger(w)||!Number.isInteger(h))throw dimensionError(f,fields,'Inserisci WIDTH e HEIGHT.');
 if(pixels<min||pixels>max)throw dimensionError(f,fields,`${p.model}: ${w} × ${h} = ${(pixels/1e6).toFixed(2)} MP. Il modello richiede da ${(min/1e6).toFixed(2)} a ${(max/1e6).toFixed(2)} MP. Correggi ${preset?'SIZE PRESET':'WIDTH / HEIGHT'} e premi Run.`);
 if(is55&&(w/h<1/16||w/h>16))throw dimensionError(f,fields,`${w} × ${h}: rapporto consentito da 1:16 a 16:1. Correggi ${preset?'SIZE PRESET':'WIDTH / HEIGHT'} e premi Run.`);
}
export function validateState(s,specFor){
 if(!s.prompts[s.mode]?.trim())throw new Error('Scrivi un prompt.');
 if(!plannedJobs(s).length)throw new Error('Attiva almeno un modello.');
 const refs=activeReferences(s),imgs=refs.filter(r=>r.kind==='image'),videos=refs.filter(r=>r.kind==='video'),audios=refs.filter(r=>r.kind==='audio');
 if(refs.some(r=>!r.file))throw new Error('Ricarica le reference mancanti.');
 if(s.mode==='image'){
  if(s.imageEdit&&!imgs.length)throw new Error('Image Edit richiede Image 1.');
  const limits={nano:14,gpt:16,flux:10,seedream:10},max=Math.min(...FAMILIES.filter(f=>s.models[f.key]?.enabled).map(f=>limits[f.key]));if(imgs.length>max)throw new Error(`I modelli attivi supportano fino a ${max} reference.`);
 }else {
  const frames=videoEngine(s)==='frames';
  if(frames&&imgs.length>2)throw new Error('Usa al massimo un First frame e un Last frame.');
  if(frames&&['first','last'].some(role=>imgs.filter(r=>r.role===role).length>1))throw new Error('Assegna un solo First frame e un solo Last frame.');
  if(frames&&!imgs.length)throw new Error('Aggiungi almeno un frame immagine.');
  if(s.models.seedance?.enabled){
   const m=s.models.seedance,p=frames?m.frames:m.parameters;
   if(audios.length)throw new Error('Le reference audio sono supportate da HappyWan e FLUX 3.1 Video. Disattiva Seedance o le reference audio.');
   if(!frames&&!refs.length)throw new Error('Seedance richiede una reference immagine o video.');
   if(!frames&&['edit','extend'].includes(p['model.task_type'])&&!videos.length)throw new Error('Seedance: Video Edit ed Extend richiedono un video sorgente.');
   if(imgs.length>30||videos.length>10)throw new Error('Troppe reference per Seedance 2.5.');
  }
  if(s.models.fluxvideo?.enabled){
   if(frames&&(imgs.length!==1||imgs[0].role!=='first'))throw new Error('FLUX 3.1 Video accetta solo il First frame. Disattiva il Last frame o passa a Ref → Video.');
   if(refs.length>8)throw new Error('FLUX 3.1 Video accetta al massimo 8 reference attive tra immagini, video e audio.');
   if([...s.prompts.video].length>32768)throw new Error('FLUX 3.1 Video accetta fino a 32768 caratteri.');
   if(!frames){
    const count={image:imgs.length,video:videos.length,audio:audios.length};
    for(const entry of s.prompts.video.matchAll(/(?:^|[^a-z0-9_])@(image|video|audio)(\d*)(?!\w)/gi)){
     const i=Number(entry[2]||1);
     if(i<1||i>count[entry[1].toLowerCase()])throw new Error('FLUX 3.1 Video richiede una reference attiva per @'+entry[1]+entry[2]+'.');
    }
   }
  }
  if(s.models.happywan?.enabled&&!frames){
   const task=s.models.happywan.task;
   if(['edit','extend'].includes(task)&&!videos.length)throw new Error('HappyWan: Edit ed Extend richiedono un video sorgente.');
   if(task==='extend'&&(videos.length!==1||imgs.length||audios.length))throw new Error('HappyWan Extend usa un solo video. Disattiva le altre reference.');
   if(imgs.length>50||videos.length>10||audios.length>10)throw new Error('HappyWan accetta fino a 50 immagini, 10 video e 10 audio.');
  }
 }
 for(const f of families(s)){
  const m=s.models[f.key];if(!m.enabled)continue;const p=modelParameters(s,f);
  validateDimensions(f,p,specFor);
 }
}
export function compileBatch(s,jobs,baseSeed,specFor){
 validateState(s,specFor);const output={},refs=activeReferences(s),images=[],videos=[],audios=[];
 refs.forEach((ref,i)=>{
  const id=String(9000+i*10);
  if(ref.kind==='audio'){output[id]={class_type:'LoadAudio',inputs:{audio:ref.file}};audios.push({ref,link:[id,0]});return;}
 output[id]={class_type:ref.kind==='video'?'LoadVideo':'LoadImage',inputs:{[ref.kind==='video'?'file':'image']:ref.file}};
  if(ref.kind==='video'){videos.push({ref,link:[id,0]});return;}
  let link=[id,0];const p=ref.process;
  if(p?.enabled){
   let mask=[id,1];
   if(p.maskFile){const mid=String(9001+i*10);output[mid]={class_type:'LoadImage',inputs:{image:p.maskFile}};const tid=String(9002+i*10);output[tid]={class_type:'ImageToMask',inputs:{image:[mid,0],channel:'red'}};mask=[tid,0];}
   if(p.source==='prompt'&&p.mask&&!preparedMask(ref)){const sid=String(9003+i*10);output[sid]={class_type:'SAM3Segment',inputs:{image:[id,0],prompt:p.prompt,output_mode:'Merged',confidence_threshold:.5,max_segments:0,segment_pick:Number(p.segment||0),mask_blur:0,mask_offset:0,device:'Auto',invert_output:false,unload_model:false,background:'Alpha',background_color:'#222222'}};mask=[sid,1];}
   const pid=String(9004+i*10);output[pid]={class_type:'DOGMAAPIReferenceV2',inputs:{image:[id,0],mask,settings:JSON.stringify(p)}};link=[pid,0];
  }
  images.push({ref,link});
 });
 let nanoBatch=null;
 if(s.mode==='image'&&s.models.nano?.enabled&&s.models.nano.engine!=='nano3'&&images.length){nanoBatch=images[0].link;images.slice(1).forEach((img,i)=>{const id=String(9800+i);output[id]={class_type:'ImageBatch',inputs:{image1:nanoBatch,image2:img.link}};nanoBatch=[id,0];});}
 jobs.forEach((job,i)=>{
  const f=ALL_FAMILIES.find(f=>f.key===job.family),m=s.models[f.key],inputs=copy(modelParameters(s,f));
  if(f.key==='seedream'&&inputs['model.size_preset']&&inputs['model.size_preset']!=='Custom'){
   // Comfy validates the two INT sockets even when a preset overrides them.
   // Only change the request copy so the user's Custom size survives a switch.
   const dims=presetSize(inputs['model.size_preset']);
   const names=['model.width','model.height'];
   const info=names.map(name=>specFor?.(f,name)?.[1]||{});
   // Some native presets include a side outside the Custom slider range.
   // In that case the sockets take defaults; the preset still sets API size.
   const fits=dims&&info.every((s,i)=>+dims[i+1]>=(s.min??1024)&&+dims[i+1]<=(s.max??4514));
   names.forEach((name,i)=>{inputs[name]=fits?Number(dims[i+1]):(info[i].default??2048);});
  }
  for(const k of Object.keys(inputs))if(k.startsWith('control_after_generate')||k==='n')delete inputs[k];
  const seed=(Number(baseSeed)+i)%2147483647;inputs[['seedream','happywan'].includes(f.key)?'model.seed':'seed']=seed;
  const prompt=s.prompts[s.mode];inputs[s.mode==='video'&&f.key!=='fluxvideo'?'model.prompt':'prompt']=prompt;
  let type=modelType(s,f);
  if(f.key==='fluxvideo'){
   Object.assign(inputs,fluxVideoInputs(s,images,videos,audios));
  }else if(f.key==='happywan'){
   Object.assign(inputs,happywanMediaInputs(s,images,videos,audios));
  }else if(s.mode==='video'){
   if(m.engine==='frames'){
    type='ByteDance2FirstLastFrameNode';
    const first=images.find(x=>x.ref.role==='first')||images.find(x=>x.ref.role!=='last');const last=images.find(x=>x.ref.role==='last')||images.filter(x=>x!==first)[0];
    if(first)inputs.first_frame=first.link;if(last)inputs.last_frame=last.link;
   }else{images.forEach((x,j)=>inputs[`model.reference_images.image_${j+1}`]=x.link);videos.forEach((x,j)=>inputs[`model.reference_videos.video_${j+1}`]=x.link);}
  }else if(f.key==='nano'){if(type==='GeminiNanoBanana3')images.forEach((x,j)=>inputs[`images.image_${j+1}`]=x.link);else if(nanoBatch)inputs.images=nanoBatch;}
  else{if(f.key==='gpt')inputs.n=1;images.forEach((x,j)=>inputs[`${f.key==='flux'?'':'model.'}images.image_${j+1}`]=x.link);}
  const gen=String(10000+i*10),save=String(10001+i*10);
  const videoEdit=s.mode==='video'&&(type==='Flux31ReferenceToVideoNode'&&videos.length>0||type==='HappyWanVideoEditApi'||type==='ByteDance2ReferenceNodeV2'&&inputs['model.task_type']==='edit');
  Object.assign(job,{seed,generator:gen,output:save,videoEdit,videoRepair:s.mode==='video'&&['seedance','fluxvideo','happywan'].includes(f.key)&&!!s.videoRepair,modelType:type,project:s.project||'',scene:s.scene||'',workspace:s.workspace||'',filename:titleParts(s).join('_'),imageEdit:s.mode==='image'&&s.imageEdit,baseReference:videoEdit&&videos.length?copy(videos[0].ref):s.mode==='image'&&s.imageEdit&&images.length?copy(images[0].ref):null,prompt,parameters:copy(inputs)});
  if(job.baseReference)delete job.baseReference.editorDraft;
  output[gen]={class_type:type,inputs,_meta:{title:`${f.name} ${job.index+1}`}};
  const metadata={...copy(job),session:s.session,prefix:prefix(s,f),date:s.dateMode==='today'?todayCode():s.date,appendDate:s.appendDate};delete metadata.images;delete metadata.parameters;
  if(s.mode==='image')metadata.boundedDownload=true;
  if(f.key==='fluxvideo')metadata.outputAudio=m.outputAudio!==false;
  output[save]={class_type:s.mode==='video'?'DOGMAAPIVideoOutputV2':'DOGMAAPIImageOutputV2',inputs:{[s.mode==='video'?'video':'images']:[gen,0],metadata:JSON.stringify(metadata)}};
 });
 return {output,jobs};
}
export function orderResults(results){const groups=new Map();for(const r of results){const key=r.batch||r.id;groups.set(key,Math.max(groups.get(key)||0,r.batchStarted||r.started||r.finished||0));}return [...results].sort((a,b)=>{const ga=a.batch||a.id,gb=b.batch||b.id;return groups.get(gb)-groups.get(ga)||(ga===gb?(a.ordinal??a.index??0)-(b.ordinal??b.index??0):String(gb).localeCompare(String(ga)))||String(a.id).localeCompare(String(b.id));});}
export function filterResults(results,filters,now=Date.now()){return results.filter(r=>(!filters.models?.length||filters.models.includes(r.family))&&(filters.project==='*'||(r.project||'')===filters.project)&&(filters.scene==='*'||(r.scene||'')===filters.scene)&&(filters.workspace==='*'||(r.workspace||'')===filters.workspace)&&(filters.kind==='all'||r.kind===filters.kind)&&(!filters.hideErrors||!['failed','missing'].includes(r.status)||(r.errorVisibleUntil||0)>now));}
export function savedFilename(job,index=0){return job.exported?.[index]?.split(/[\\/]/).at(-1)||job.images?.[index]?.filename||job.filename||'';}

export function happywanMediaInputs(s,images,videos,audios){
 const inputs={},task=videoEngine(s)==='frames'?'frames':s.models.happywan.task;
 if(task==='frames'){
  const first=images.find(x=>x.ref.role==='first')||images.find(x=>x.ref.role!=='last');
  const last=images.find(x=>x.ref.role==='last')||images.filter(x=>x!==first)[0];
  if(first)inputs['model.first_frame']=first.link;if(last)inputs['model.last_frame']=last.link;
 }else if(task==='extend'){if(videos[0])inputs['model.video']=videos[0].link;}
 else{
  images.forEach((x,i)=>inputs[`model.reference_images.image${i+1}`]=x.link);
  audios.forEach((x,i)=>inputs[`model.reference_audios.audio${i+1}`]=x.link);
  videos.forEach((x,i)=>inputs[task==='edit'&&i===0?'model.video':`model.reference_videos.video${i+1}`]=x.link);
 }
 return inputs;
}
