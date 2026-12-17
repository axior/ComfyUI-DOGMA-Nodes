import {videoSource,hoverVideoCompare} from './dogma_api_video_compare.js?v=1.0.69';
import { icon } from './dogma_api_icons.js?v=1.0.57';
import {savedFilename} from './dogma_api_core.js?v=1.0.73';

export async function copyFullImage(url){
 if(!navigator.clipboard?.write||!globalThis.ClipboardItem)throw new Error('La copia immagini richiede HTTPS o localhost. Puoi scaricare il file a piena risoluzione.');
 const png=(async()=>{const response=await fetch(url);if(!response.ok)throw new Error('Immagine non disponibile.');const blob=await response.blob();if(blob.type==='image/png')return blob;const bitmap=await createImageBitmap(blob),canvas=document.createElement('canvas');canvas.width=bitmap.width;canvas.height=bitmap.height;canvas.getContext('2d').drawImage(bitmap,0,0);bitmap.close();return new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(new Error('Copia immagine non riuscita.')),'image/png'));})();
 await navigator.clipboard.write([new ClipboardItem({'image/png':png})]);
}

function viewerHeading(header,entry,other){
 const titles=header.querySelector('span');
 titles.className='dap-viewer-titles';titles.replaceChildren();
 const names=[];
 for(const [i,item] of (other?[entry,other]:[entry]).entries()){
  const {job,index=0}=item;
  const title=savedFilename(job,index)||job.label||'DOGMA';
  const prefix=other?(i?'B':'A')+' · ':'';
  const group=document.createElement('span'),name=document.createElement('span');
  group.className='dap-viewer-title';name.className='dap-viewer-name';
  name.textContent=prefix+title;name.title=title;group.append(name);
  const completed=Number(job.finished)>0;
  const stamp=Number(completed?job.finished:job.started);
  const date=new Date(stamp);
  if(stamp>0&&Number.isFinite(date.getTime())){
   const time=document.createElement('time');
   const clock=date.toLocaleTimeString('it-IT',{hour:'2-digit',minute:'2-digit',second:'2-digit',hour12:false});
   time.dateTime=date.toISOString();
   const day=date.toLocaleDateString('it-IT',{day:'2-digit',month:'2-digit',year:'numeric'});
   time.textContent=(completed?'':'Avvio ')+day+' · '+clock;
   const description=(completed?'Generazione completata il ':'Generazione avviata il ')+date.toLocaleDateString('it-IT')+' alle '+clock;
   time.setAttribute('aria-label',description);
   group.append(time);
  }
  titles.append(group);names.push(prefix+title);
 }
 return names.join(' / ');
}

// Both layouts share the same two players, timeline and audio.
function videoLayouts(ui,toolbar,stage,hint){
 const modes=document.createElement('div'),slider=document.createElement('div'),line=document.createElement('div');
 modes.className='dap-ab-layout';modes.setAttribute('role','group');modes.setAttribute('aria-label','Vista confronto A/B');
 slider.className='dap-ab-slider';slider.tabIndex=0;
 slider.setAttribute('role','slider');slider.setAttribute('aria-label','Posizione barra A/B');
 slider.setAttribute('aria-valuemin','0');slider.setAttribute('aria-valuemax','100');
 line.className='dap-compare-line';slider.append(line);
 let position=50;
 const setPosition=value=>{
  position=Math.min(100,Math.max(0,value));
  stage.style.setProperty('--dap-split',position+'%');
  slider.setAttribute('aria-valuenow',String(Math.round(position)));
  slider.setAttribute('aria-valuetext','A '+Math.round(position)+'%, B '+(100-Math.round(position))+'%');
 };
 const move=e=>{
  const r=slider.getBoundingClientRect();
  if(r.width)setPosition((e.clientX-r.left)*100/r.width);
 };
 slider.addEventListener('pointerdown',e=>{if(e.isPrimary){slider.setPointerCapture(e.pointerId);move(e);}});
 slider.addEventListener('pointermove',e=>{if(e.isPrimary)move(e);});
 slider.addEventListener('keydown',e=>{
  const step=e.shiftKey?10:1;
  const keys={ArrowLeft:position-step,ArrowRight:position+step,Home:0,End:100};
  if(!Object.hasOwn(keys,e.key))return;
  e.preventDefault();e.stopPropagation();setPosition(keys[e.key]);
 });
 const select=wipe=>{
  ui.videoWipe=wipe;
  stage.classList.toggle('dap-wipe',wipe);slider.hidden=!wipe;
  side.setAttribute('aria-pressed',String(!wipe));bar.setAttribute('aria-pressed',String(wipe));
  hint.textContent=wipe?'A a sinistra · B a destra · sposta il mouse per confrontare':'A / B · Riproduzione e posizione sincronizzate';
 };
 const side=document.createElement('button'),bar=document.createElement('button');
 side.type=bar.type='button';side.textContent='Affiancati';bar.textContent='Barra';
 side.onclick=()=>select(false);bar.onclick=()=>select(true);
 modes.append(side,bar);toolbar.append(modes);stage.append(slider);
 setPosition(50);select(!!ui.videoWipe);
}

function videoComparison(stage,first,second,ui,toolbar,onDispose,hint){
 stage.classList.add('dap-video-compare');stage.setAttribute('aria-label','Confronto A/B');
 const videos=[];
 for(const [i,item] of [first,second].entries()){
  const panel=document.createElement('div'),label=document.createElement('span');
  panel.className='dap-video-panel';label.textContent=i?'B':'A';
  const media=document.createElement(item.job.kind==='video'?'video':'img');
  if(media.tagName==='VIDEO'){
   media.muted=i>0;media.playsInline=true;media.preload='auto';videos.push(media);
  }
  media.src=ui.bridge.view(item.file);panel.append(media,label);stage.append(panel);
 }
 const controls=document.createElement('div'),play=document.createElement('button'),seek=document.createElement('input'),time=document.createElement('span');
 controls.className='dap-video-sync';
 play.type='button';play.textContent='Play / Pausa';play.disabled=true;
 seek.type='range';seek.min='0';seek.max='0';seek.step='.01';seek.value='0';seek.disabled=true;
 seek.setAttribute('aria-label','Posizione confronto video');
 controls.append(play,seek,time);stage.after(controls);
 hint.textContent='A / B · Riproduzione e posizione sincronizzate';
 if(videos.length===2)videoLayouts(ui,toolbar,stage,hint);

 // Use the longer clip as the clock. Hold the last frame of the shorter one.
 const events=new AbortController(),options={signal:events.signal};
 let master=null,frame=0,running=false,failed=false,revision=0;
 const display=()=>{
  seek.value=String(master.currentTime);
  time.textContent=master.currentTime.toFixed(2)+'s / '+master.duration.toFixed(2)+'s';
 };
 const sync=exact=>{
  if(!master)return;
  for(const v of videos){
   if(v===master)continue;
   const target=Math.min(master.currentTime,v.duration);
   if(!v.seeking&&Math.abs(v.currentTime-target)>(exact ? .002 : .045))v.currentTime=target;
   if(master.currentTime>=v.duration&&!v.paused)v.pause();
  }
 };
 const pause=()=>{
  running=false;revision++;cancelAnimationFrame(frame);
  for(const v of videos)v.pause();
  if(master){sync(true);display();}
 };
 const error=()=>{
  if(events.signal.aborted)return;
  failed=true;pause();play.disabled=seek.disabled=true;
  hint.textContent='Riproduzione non disponibile. Controlla i file video.';
 };
 const tick=()=>{
  if(!running)return;
  sync(false);display();frame=requestAnimationFrame(tick);
 };
 const start=()=>{
  const current=++revision;
  running=true;
  for(const v of videos)if(master.currentTime<v.duration&&v.paused){
   v.play().catch(e=>{if(current===revision&&e.name!=='AbortError')error();});
  }
  cancelAnimationFrame(frame);tick();
 };
 play.onclick=()=>{
  if(running){pause();return;}
  if(master.ended||master.currentTime>=master.duration)for(const v of videos)v.currentTime=0;
  sync(true);start();
 };
 seek.oninput=()=>{
  const t=Number(seek.value);
  for(const v of videos)v.currentTime=Math.min(t,v.duration);
  if(running)start();else display();
 };
 const ready=()=>{
  if(failed||master||!videos.every(v=>Number.isFinite(v.duration)&&v.duration>0))return;
  master=videos.reduce((a,b)=>b.duration>a.duration?b:a);
  seek.max=String(master.duration);play.disabled=seek.disabled=false;display();
  master.addEventListener('ended',pause,options);
 };
 for(const v of videos){
  v.addEventListener('error',error,options);v.addEventListener('loadedmetadata',ready,options);
  v.addEventListener('seeked',()=>{if(!running)sync(true);},options);
 }
 ready();
 onDispose(()=>{events.abort();pause();for(const v of videos){v.removeAttribute('src');v.load();}});
}

export function hoverCompare(host,generated,original,enabled=()=>true){
 const a=document.createElement('img');a.src=generated;a.alt='Generata';a.draggable=false;a.className='dap-generated';host.append(a);host.classList.add('dap-compare-host');
 let cover=null,line=null;
 if(original){
  cover=document.createElement('div');cover.className='dap-original-cover';const b=document.createElement('img');b.src=original;b.alt='Image 1 / originale';b.draggable=false;cover.append(b);
  line=document.createElement('div');line.className='dap-compare-line';host.append(cover,line);
  const move=e=>{const active=enabled();host.classList.toggle('comparing',active);if(!active)return;const rect=host.getBoundingClientRect();const percent=Math.max(0,Math.min(100,(e.clientX-rect.left)/rect.width*100));cover.style.clipPath=`inset(0 ${100-percent}% 0 0)`;line.style.left=percent+'%';};
  host.addEventListener('pointerenter',move);host.addEventListener('pointermove',move);host.addEventListener('pointerleave',()=>host.classList.remove('comparing'));
 }
 return {image:a,cover,line};
}

export function openViewer(ui,item,other=null){
 const items=!other&&!item.preview&&item.job.id?(ui.galleryItems||[]).slice():[];
 let current=items.findIndex(entry=>entry.job.id===item.job.id&&entry.index===(item.index||0)),cleanups=[];
 const dialog=ui.modalBox('', 'dap-viewer-modal',!!item.preview),header=dialog.querySelector('header');
 const dispose=()=>{for(const cleanup of cleanups.splice(0))cleanup();};
 let previous=null,next=null;
 const render=entry=>{
  dispose();for(const child of [...dialog.children])if(child!==header&&child!==previous&&child!==next)child.remove();
  dialog.setAttribute('aria-label',viewerHeading(header,entry,other));
  renderViewer(ui,entry,other,dialog,cleanup=>cleanups.push(cleanup));
  if(previous){previous.disabled=current===0;next.disabled=current===items.length-1;}
 };
 const navigate=direction=>{
  const target=current+direction;if(current<0||target<0||target>=items.length)return;
  current=target;render(items[current]);dialog.focus({preventScroll:true});
 };
 if(current>=0&&items.length>1){
  const arrow=(direction,label)=>{const button=document.createElement('button');button.type='button';button.className='dap-viewer-nav '+(direction<0?'previous':'next');button.title=label;button.setAttribute('aria-label',label);button.append(icon('arrow'));button.onclick=()=>navigate(direction);dialog.append(button);return button;};
  previous=arrow(-1,'Elemento precedente');next=arrow(1,'Elemento successivo');
  dialog.addEventListener('keydown',e=>{
   if(e.defaultPrevented||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey||!['ArrowLeft','ArrowRight'].includes(e.key))return;
   if(e.target.closest('input:not([type="checkbox"]),textarea,select,[contenteditable="true"],[role="textbox"]'))return;
   e.preventDefault();e.stopPropagation();navigate(e.key==='ArrowLeft'?-1:1);
  },true);
 }
 render(item);dialog.addEventListener('close',dispose,{once:true});return dialog;
}

function renderViewer(ui,item,other,dialog,onDispose){
 const {job,file,index=0}=item,bridge=ui.bridge;
 const toolbar=document.createElement('div');toolbar.className='dap-viewer-tools';
 const stage=document.createElement('div');stage.className='dap-viewer-stage';stage.setAttribute('aria-label','Immagine ingrandita: rotella per zoom, trascina per spostare');stage.tabIndex=0;
 const surface=document.createElement('div');surface.className='dap-viewer-surface';stage.append(surface);
 const button=(name,label,fn)=>{const b=document.createElement('button');b.type='button';b.title=label;b.setAttribute('aria-label',label);b.append(icon(name));b.onclick=fn;return b;};
 let scale=1,fitScale=1,x=0,y=0,width=0,height=0,drag=null,pinch=null;const points=new Map();
 const zoom=document.createElement('input');zoom.type='number';zoom.min='1';zoom.max='1600';zoom.setAttribute('aria-label','Zoom percentuale');
 const percent=document.createElement('label');percent.className='dap-zoom-value';percent.append(zoom,document.createTextNode('%'));
 const update=()=>{surface.style.transform=`translate(${x}px,${y}px) scale(${scale})`;zoom.value=String(Math.round(scale*100));stage.classList.toggle('zoomed',scale>fitScale*1.01);};
 const at=(next,cx=stage.clientWidth/2,cy=stage.clientHeight/2)=>{next=Math.max(Math.min(fitScale,.1)*.5,Math.min(16,next));const ratio=next/scale;x=cx-(cx-x)*ratio;y=cy-(cy-y)*ratio;scale=next;update();};
 const fit=()=>{if(!width)return;fitScale=Math.min((stage.clientWidth-30)/width,(stage.clientHeight-30)/height);scale=fitScale;x=(stage.clientWidth-width*scale)/2;y=(stage.clientHeight-height*scale)/2;update();};
 toolbar.append(button('zoomOut','Riduci zoom',()=>at(scale/1.3)),percent,button('zoomIn','Aumenta zoom',()=>at(scale*1.3)),button('fit','Adatta alla finestra',fit));
 const one=button('single','Dimensione reale 100%',()=>at(1));one.append(document.createTextNode('100%'));toolbar.append(one);
 if(job.id){const folder=button('folder','Mostra nella cartella',()=>ui.openOutput(job,index));folder.append(document.createTextNode('Mostra nella cartella'));toolbar.append(folder);}
 const download=button('download','Scarica file',()=>ui.downloadImage(file));toolbar.append(download);
 const hint=document.createElement('p');hint.className='dap-viewer-hint';hint.textContent='Rotella: zoom sul punto · Trascina: sposta · Doppio clic: 100% · Esc o clic nel vuoto: chiudi';
 dialog.append(toolbar,stage,hint);
 if(job.prompt)toolbar.append(button('prompt','Leggi e copia prompt',()=>ui.showPrompt(job)));
 if(job.kind!=='video'){const copy=button('copy','Copia immagine a piena risoluzione',async()=>{try{await copyFullImage(bridge.view(file));hint.textContent='Immagine copiata alla risoluzione originale.';}catch(e){hint.textContent=e.message;}});toolbar.append(copy);}
 if(other&&(job.kind==='video'||other.job.kind==='video')){surface.remove();toolbar.querySelectorAll('button').forEach(b=>{if(b.title.includes('zoom')||b.title.includes('100%')||b.title.includes('Adatta'))b.remove();});percent.remove();videoComparison(stage,item,other,ui,toolbar,onDispose,hint);return;}
 if(job.kind==='video'){
  const video=document.createElement('video');video.src=bridge.view(file);video.controls=true;video.autoplay=true;video.playsInline=true;video.className='dap-viewer-video';
  const original=videoSource(job);let comparison=null;
  if(original){
   // Keep the native timeline outside the overlay so seeking remains accessible.
   video.controls=false;const host=document.createElement('div');host.className='dap-viewer-video-host';host.append(video);stage.append(host);
   comparison=hoverVideoCompare(host,video,bridge.view(original),()=>ui.state.compareEnabled!==false,ui.root);
   const controls=document.createElement('div');controls.className='dap-video-sync';
   const play=document.createElement('button');play.textContent='Play / Pausa';play.onclick=()=>{if(video.paused){if(video.ended)video.currentTime=0;video.play().catch(()=>{hint.textContent='Riproduzione non disponibile.';});}else video.pause();};
   const seek=document.createElement('input');seek.type='range';seek.min='0';seek.max='0';seek.step='.01';seek.value='0';seek.setAttribute('aria-label','Posizione confronto video');
   const time=document.createElement('span'),sound=document.createElement('button');sound.textContent='Audio ON';sound.onclick=()=>{video.muted=!video.muted;sound.textContent=video.muted?'Audio OFF':'Audio ON';};
   const update=()=>{seek.max=String(Number.isFinite(video.duration)?video.duration:0);seek.value=String(video.currentTime);time.textContent=`${video.currentTime.toFixed(1)}s / ${Number(seek.max).toFixed(1)}s`;};
   seek.oninput=()=>{video.currentTime=Number(seek.value);};video.addEventListener('loadedmetadata',update);video.addEventListener('timeupdate',update);
   controls.append(play,seek,time,sound);stage.after(controls);hint.textContent='Compare: originale a sinistra, risultato a destra · sposta il mouse per confrontare · riproduzione sincronizzata';
  }else{stage.append(video);hint.textContent='Esc o clic nel vuoto per chiudere';}
  toolbar.append(ui.compareToggle(!!original));surface.remove();stage.setAttribute('aria-label','Video ingrandito');
  toolbar.querySelectorAll('button').forEach(b=>{if(b.title.includes('zoom')||b.title.includes('100%')||b.title.includes('Adatta'))b.remove();});percent.remove();
  onDispose(()=>{comparison?.dispose();video.pause();video.removeAttribute('src');video.load();});return;
 }

 const original=other?bridge.view(other.file):job.imageEdit&&job.baseReference?(job.baseReference.comparePreview||bridge.view(job.baseReference.processedPreview||job.baseReference.file)):null;
 toolbar.append(ui.compareToggle(!!original));
 const compare=hoverCompare(surface,bridge.view(file),original,()=>ui.state.compareEnabled!==false);
 compare.image.onload=()=>{width=compare.image.naturalWidth;height=compare.image.naturalHeight;surface.style.width=width+'px';surface.style.height=height+'px';fit();};
 if(compare.image.complete&&compare.image.naturalWidth)compare.image.onload();
 compare.image.onerror=()=>{hint.textContent='File non disponibile. Potrebbe essere stato spostato.';};
 zoom.onchange=()=>{const value=Number(zoom.value);if(Number.isFinite(value)&&value>0)at(value/100);};
 stage.addEventListener('wheel',e=>{e.preventDefault();const r=stage.getBoundingClientRect();at(scale*Math.exp(-e.deltaY*.0017),e.clientX-r.left,e.clientY-r.top);},{passive:false});
 stage.addEventListener('dblclick',e=>{const r=stage.getBoundingClientRect();if(Math.abs(scale-1)<.02)fit();else at(1,e.clientX-r.left,e.clientY-r.top);});
 stage.addEventListener('pointerdown',e=>{
  const rect=surface.getBoundingClientRect();const inImage=e.clientX>=rect.left&&e.clientX<=rect.right&&e.clientY>=rect.top&&e.clientY<=rect.bottom;
  if(!inImage&&e.target===stage){drag={blank:true,startX:e.clientX,startY:e.clientY};return;}
  stage.setPointerCapture(e.pointerId);points.set(e.pointerId,{x:e.clientX,y:e.clientY});drag={startX:e.clientX,startY:e.clientY,x,y};
  if(points.size===2){const [a,b]=[...points.values()];pinch={distance:Math.hypot(a.x-b.x,a.y-b.y),scale};}
 });
 stage.addEventListener('pointermove',e=>{
  if(points.has(e.pointerId))points.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(points.size===2&&pinch){const [a,b]=[...points.values()],r=stage.getBoundingClientRect();at(pinch.scale*Math.hypot(a.x-b.x,a.y-b.y)/pinch.distance,(a.x+b.x)/2-r.left,(a.y+b.y)/2-r.top);return;}
  if(drag&&!drag.blank&&points.size===1){x=drag.x+e.clientX-drag.startX;y=drag.y+e.clientY-drag.startY;update();}
 });
 const up=e=>{if(drag?.blank&&Math.hypot(e.clientX-drag.startX,e.clientY-drag.startY)<5)dialog.close();points.delete(e.pointerId);drag=null;pinch=null;};
 stage.addEventListener('pointerup',up);stage.addEventListener('pointercancel',up);
 stage.addEventListener('keydown',e=>{if(e.key==='+'||e.key==='='){e.preventDefault();at(scale*1.3);}if(e.key==='-'){e.preventDefault();at(scale/1.3);}if(e.key==='0'){e.preventDefault();fit();}});
 const observer=new ResizeObserver(()=>{if(Math.abs(scale-fitScale)<.01)fit();});observer.observe(stage);onDispose(()=>{observer.disconnect();compare.image.onload=null;compare.image.onerror=null;compare.image.removeAttribute('src');});
}
