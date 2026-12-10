// Reorder visible slots only: hidden modes and each reference's settings stay intact.
export function reorderReferences(references,visible,order){
 if(order.length!==visible.length||new Set(order).size!==visible.length||order.some(i=>!Number.isInteger(i)||i<0||i>=visible.length))return references;
 const selected=new Set(visible);let at=0;
 return references.map(ref=>selected.has(ref)?visible[order[at++]]:ref);
}

export function referenceReorder(container,saveOrder){
 let active=null,frame=0,suppressClick=false,scroller=null;
 const tiles=()=>[...container.children].filter(e=>e.matches('.dap-ref'));
 const inside=()=>{
  const r=container.getBoundingClientRect(),s=scroller.getBoundingClientRect();
  return active.x>=r.left&&active.x<=r.right&&active.y>=Math.max(r.top,s.top)&&active.y<=Math.min(r.bottom,s.bottom);
 };
 const place=()=>{
  if(!inside())return;
  const rows=tiles(),target=rows.find(row=>{const r=row.getBoundingClientRect();return active.x>=r.left&&active.x<=r.right&&active.y>=r.top&&active.y<=r.bottom;});
  if(!target||target===active.row)return;
  container.insertBefore(active.row,rows.indexOf(active.row)<rows.indexOf(target)?target.nextElementSibling:target);
 };
 const scroll=()=>{
  if(!active?.dragging)return;
  if(!container.isConnected){finish(false);return;}
  const r=scroller.getBoundingClientRect();
  if(active.x>=r.left&&active.x<=r.right){
   const delta=active.y<r.top+36?-Math.min(12,(r.top+36-active.y)/3):active.y>r.bottom-36?Math.min(12,(active.y-r.bottom+36)/3):0;
   if(delta){scroller.scrollTop+=delta;place();}
  }
  frame=requestAnimationFrame(scroll);
 };
 const finish=(commit=false)=>{
  if(!active)return;
  const {row,original,dragging,pointerId}=active;active=null;
  cancelAnimationFrame(frame);row.classList.remove('dap-ref-dragging');
  document.removeEventListener('pointermove',move);document.removeEventListener('pointerup',up);document.removeEventListener('pointercancel',cancel);
  document.removeEventListener('keydown',key,true);window.removeEventListener('blur',cancel);
  if(container.hasPointerCapture(pointerId))container.releasePointerCapture(pointerId);
  if(!dragging)return;
  suppressClick=true;setTimeout(()=>suppressClick=false,0);
  if(!commit){container.append(...original);return;}
  const order=tiles().map(row=>Number(row.dataset.ref)),before=original.filter(e=>e.matches('.dap-ref')).map(row=>Number(row.dataset.ref));
  if(order.some((value,i)=>value!==before[i]))saveOrder(order);
 };
 const move=e=>{
  if(!active||e.pointerId!==active.pointerId)return;
  active.x=e.clientX;active.y=e.clientY;
  if(!active.dragging){
   if(Math.hypot(active.x-active.startX,active.y-active.startY)<6)return;
   active.dragging=true;container.setPointerCapture(e.pointerId);active.row.classList.add('dap-ref-dragging');frame=requestAnimationFrame(scroll);
  }
  e.preventDefault();place();
 };
 const up=e=>{if(active&&e.pointerId===active.pointerId){active.x=e.clientX;active.y=e.clientY;if(active.dragging)e.preventDefault();finish(inside());}};
 const cancel=()=>finish(false);
 const key=e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();cancel();}};
 const down=e=>{
  if(e.button!==0||e.pointerType==='touch'||active||e.target.closest('button,input,select,textarea,label,a,audio'))return;
  const row=e.target.closest('.dap-ref');if(!row||row.parentElement!==container)return;
  scroller=container.closest('.dap-side');if(!scroller)return;
  active={row,original:[...container.children],pointerId:e.pointerId,startX:e.clientX,startY:e.clientY,x:e.clientX,y:e.clientY,dragging:false};
  document.addEventListener('pointermove',move,{passive:false});document.addEventListener('pointerup',up);document.addEventListener('pointercancel',cancel);
  document.addEventListener('keydown',key,true);window.addEventListener('blur',cancel);
 };
 const click=e=>{if(suppressClick){e.preventDefault();e.stopPropagation();}};
 const nativeDrag=e=>{if(active)e.preventDefault();};
 container.addEventListener('pointerdown',down);container.addEventListener('click',click,true);container.addEventListener('dragstart',nativeDrag);container.classList.add('dap-refs-sortable');
 return ()=>{finish(false);container.removeEventListener('pointerdown',down);container.removeEventListener('click',click,true);container.removeEventListener('dragstart',nativeDrag);container.classList.remove('dap-refs-sortable');};
}
