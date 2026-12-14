// Compare an edit against its own source, never the currently selected reference.
export function restoreVideoReference(job,prompt){
 if(job.kind!=='video'||job.baseReference?.kind==='video')return false;
 const node=prompt?.[job.generator],inputs=node?.inputs||{};
 const link=node?.class_type==='Flux31ReferenceToVideoNode'?inputs['videos.video_1']:
  node?.class_type==='HappyWanVideoEditApi'?inputs['model.video']:
  node?.class_type==='ByteDance2ReferenceNodeV2'&&inputs['model.task_type']==='edit'?inputs['model.reference_videos.video_1']:null;
 const loader=Array.isArray(link)?prompt?.[link[0]]:null;
 if(loader?.class_type!=='LoadVideo'||typeof loader.inputs?.file!=='string')return false;
 const file=loader.inputs.file,original=job.mediaPreparation?.find(v=>v.file===file)?.original||file;
 job.videoEdit=true;job.baseReference={kind:'video',file:original};return true;
}

export function videoSource(job){
 return job.kind==='video'&&job.videoEdit&&job.baseReference?.kind==='video'?job.baseReference.file:null;
}

export function hoverVideoCompare(host,video,original,enabled,root){
 const cover=document.createElement('div'),source=document.createElement('video'),line=document.createElement('div');
 cover.className='dap-original-cover';line.className='dap-compare-line';
 source.muted=true;source.playsInline=true;source.preload='metadata';source.setAttribute('aria-label','Video originale');
 source.style.pointerEvents='none';cover.append(source);host.append(cover,line);host.classList.add('dap-compare-host','dap-video-hover');
 const events=new AbortController();let hovered=false,loaded=false,failed=false,disposed=false,frame=0,position=50;
 const listen=(target,name,fn)=>target?.addEventListener(name,fn,{signal:events.signal});
 const active=()=>!disposed&&hovered&&enabled()&&!failed;
 const stop=()=>{cancelAnimationFrame(frame);frame=0;source.pause();};
 const sync=(force=false)=>{
  if(!loaded)return;
  const end=Math.max(0,source.duration-.001),time=Math.min(video.currentTime,end);
  if(!source.seeking&&(force||Math.abs(source.currentTime-time)>.045))source.currentTime=time;
  source.playbackRate=video.playbackRate;
  if(video.currentTime>=end||video.paused||video.ended||!active())source.pause();
  else if(source.paused)source.play().catch(()=>{});
 };
 const tick=()=>{frame=0;if(!active()||video.paused)return;sync();frame=requestAnimationFrame(tick);};
 const refresh=()=>{
  if(active()&&!source.getAttribute('src'))source.src=original;
  host.classList.toggle('comparing',active()&&loaded);
  if(!active()){stop();return;}
  sync(true);if(!video.paused&&!frame)frame=requestAnimationFrame(tick);
 };
 const move=e=>{const r=host.getBoundingClientRect();if(r.width)position=Math.max(0,Math.min(100,(e.clientX-r.left)/r.width*100));cover.style.clipPath=`inset(0 ${100-position}% 0 0)`;line.style.left=position+'%';};
 cover.style.clipPath='inset(0 50% 0 0)';line.style.left='50%';
 listen(host,'pointerenter',e=>{hovered=true;move(e);refresh();});listen(host,'pointermove',move);
 listen(host,'pointerleave',()=>{hovered=false;refresh();});listen(root,'dap-compare-change',refresh);
 listen(source,'loadeddata',()=>{loaded=true;refresh();});
 listen(source,'error',()=>{failed=true;host.classList.remove('comparing');host.title='Video originale non disponibile per il confronto.';stop();});
 listen(video,'play',refresh);listen(video,'pause',()=>{sync(true);stop();});
 listen(video,'seeking',()=>sync(true));listen(video,'seeked',()=>sync(true));listen(video,'ratechange',()=>sync(true));listen(video,'ended',stop);
 return {source,refresh,dispose(){disposed=true;events.abort();stop();source.removeAttribute('src');source.load();cover.remove();line.remove();host.classList.remove('comparing');}};
}
