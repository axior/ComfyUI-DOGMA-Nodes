// Reconcile the UI with Comfy instead of treating a Stop acknowledgement as completion.
export const terminalStatus = new Set(['completed','failed','cancelled','missing']);
export function reconcileJob(job, record, queue, now=Date.now()) {
 const finish=(status,error)=>{job.status=status;job.finished ||= now;if(error)job.error=error;delete job.absentSince;};
 if(record){
  const output=record.outputs?.[job.output];
  if(output?.images?.length){Object.assign(job,output.dogma_records?.[0]||{images:output.images,status:'completed',finished:now});delete job.absentSince;return;}
  const messages=record.status?.messages||[],interrupted=messages.find(([name])=>name==='execution_interrupted'),failure=messages.find(([name])=>name==='execution_error');
  if(interrupted){finish('cancelled');return;}
  if(failure){const d=failure[1],own=String(d.node_id)===job.generator||String(d.node_id)===job.output;
   finish(own?'failed':'cancelled',own?d.exception_message:'Batch arrestato da Comfy. Nessun retry automatico.');job.errorVisibleUntil ||= now+5000;return;}
  if(record.status?.status_str==='error'){finish('failed','Comfy ha terminato il batch con un errore.');return;}
  if(record.status?.completed){finish('missing','Comfy non ha restituito questo output.');return;}
 }
 if(!queue||!job.promptId||job.imported)return;
 const running=queue.queue_running.some(row=>row[1]===job.promptId),pending=queue.queue_pending.some(row=>row[1]===job.promptId);
 if(running||pending){delete job.absentSince;if(terminalStatus.has(job.status)&&job.status!=='cancelled')return;delete job.finished;
  job.status=job.stopRequestedAt||job.status==='cancelled'?'stopping':running?(job.status==='repairing'?'repairing':'running'):'queued';return;}
 if(terminalStatus.has(job.status))return;
 job.absentSince ??= now;
 if(now-job.absentSince>=5000)finish('cancelled','Richiesta non più presente in Comfy. Puoi avviare un nuovo Run.');
}
