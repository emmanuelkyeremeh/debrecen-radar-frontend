// A single streamed HTTP response carries factual progress and the final reply.
// Progress never includes model-private reasoning or unfiltered model text.
export async function readChatStream(response,{onProgress=()=>{}}={}){
 if(!response.body)throw Error('The reply stream is unavailable. Please try again.');
 const reader=response.body.getReader(),decoder=new TextDecoder();let buffer='',result,ended=false;
 const frame=line=>{
  if(!line.trim())return;
  const event=JSON.parse(line);
  if(event.type==='progress')onProgress(event.data);
  else if(event.type==='result'){result=event.data;ended=true;}
  else if(event.type==='error')throw Object.assign(Error(event.error||'The assistant could not finish this reply.'),{status:event.status,retryAt:event.retryAt,quota:event.quota});
 };
 try{
  for(;;){const {value,done}=await reader.read();buffer+=decoder.decode(value,{stream:!done});if(buffer.length>8*1024*1024)throw Error('The reply was too large. Please try a shorter request.');let newline;while((newline=buffer.indexOf('\n'))>=0){const line=buffer.slice(0,newline);buffer=buffer.slice(newline+1);frame(line);}if(done)break;}
  if(buffer.trim())frame(buffer);
  if(!ended)throw Error('The connection ended before the reply finished. Please try again.');
  return result;
 }finally{await reader.cancel().catch(()=>{});reader.releaseLock();}
}
