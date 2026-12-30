import React,{useEffect,useRef,useState} from 'react';
import AssistantMessage from './AssistantMessage.jsx';
import {progressLabel,friendlyNotice} from './chat-progress.js';
function Progress({progress,language}){
 const [now,setNow]=useState(Date.now());
 useEffect(()=>{const timer=setInterval(()=>setNow(Date.now()),1000);return()=>clearInterval(timer);},[]);
 const elapsed=Math.max(0,Math.floor((now-(progress?.startedAt||now))/1000));
 const recent=(progress?.history||[]).filter(event=>!['queued','model','reviewing'].includes(event.stage)).slice(-2);
 return <div className="chat-progress-panel">
  {!!recent.length&&<ul className="progress-history" aria-label={language==='hu'?'Eddigi lépések':'Recent activity'}>{recent.map((event,i)=><li key={event.at+'-'+i}>{progressLabel(event,language)}</li>)}</ul>}
  <div className="chat-progress" role="status" aria-live="polite"><span className="typing-dots" aria-hidden="true"><i/><i/><i/></span><span>{progressLabel(progress?.current,language)}</span><small aria-hidden="true">{elapsed>0?`${elapsed}s`:''}</small></div>
 </div>;
}
export default function TripConversation({messages,language,busy,progress,renderPlan,transient,renderDraft}){
 const log=useRef(null),follow=useRef(true);
 useEffect(()=>{if(follow.current||messages.at(-1)?.role==='user')log.current?.scrollTo({top:log.current.scrollHeight});},[messages,busy,progress?.current,transient]);
 return <div className="conversation-history" ref={log} role="log" aria-label={language==='hu'?'Beszélgetés':'Trip conversation'} onScroll={()=>{const e=log.current;follow.current=e.scrollHeight-e.scrollTop-e.clientHeight<100;}}>
  {!messages.length&&<div className="chat-welcome"><span className="eyebrow">YOUR CITY, YOUR WAY</span><h1>{language==='hu'?'Hová indulunk?':'Where are we going?'}</h1><p>{language==='hu'?'Írd le az utad, majd finomítsd a beszélgetésben.':'Tell me your trip. We can refine it together.'}</p></div>}
  {messages.map((message,i)=><div className={'conversation-turn '+message.role} key={message.id||i}>
   <span>{message.role==='user'?(language==='hu'?'Te':'You'):'Radar'}</span>
   <div id={i===messages.length-1?'trip-question':undefined}>{message.role==='assistant'?<AssistantMessage text={message.text} hideTables={!!message.plan}/>:<p>{message.text}</p>}</div>
   {message.notices?.map((notice,j)=><p role="status" className="conversation-notice" key={j}><span aria-hidden="true">ⓘ</span> {friendlyNotice(notice,language)}</p>)}
   {message.plan&&renderPlan(message.plan)}
  </div>)}
  {busy&&(transient?.text||transient?.snapshot)&&<div className="conversation-turn assistant draft-turn" aria-busy="true"><span>Radar</span>{transient.text&&<AssistantMessage text={transient.text} hideTables={!!transient.snapshot}/>} {transient.snapshot&&renderDraft(transient.snapshot)}</div>}
  {busy&&<Progress progress={progress} language={language}/>}
 </div>;
}
