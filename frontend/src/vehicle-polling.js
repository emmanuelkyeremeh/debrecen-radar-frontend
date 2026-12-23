// Single-flight polling recovers from startup failures without requiring a page reload.
export function startVehiclePolling({request,onSnapshot,setTimer=setTimeout,clearTimer=clearTimeout,now=()=>Date.now(),events=globalThis,visibility=globalThis.document,timeoutMs=15000}){
 let stopped=false,busy=false,timer=null,controller=null,failures=0,lastGood=null;
 function schedule(delay){if(!stopped){clearTimer(timer);timer=setTimer(update,delay);}}
 async function update(){
  if(stopped||busy)return;clearTimer(timer);busy=true;controller=new AbortController();const timeout=timeoutMs?setTimer(()=>controller?.abort(),timeoutMs):null;let delay=20000;
  try{const snapshot=await request(controller.signal);if(!Array.isArray(snapshot?.vehicles))throw new Error('Invalid vehicle snapshot');if(stopped)return;failures=0;
   if(snapshot.vehicles.length)lastGood=snapshot;
   const keepLast=snapshot.enabled!==false&&!snapshot.vehicles.length&&lastGood&&now()/1000-lastGood.headerTimestamp<300;
   onSnapshot(keepLast?lastGood:snapshot);if(snapshot.refreshing||(!snapshot.vehicles.length&&snapshot.enabled!==false))delay=2000;
  }catch{failures++;delay=Math.min(10000,1000*2**Math.min(failures,4));}
  finally{clearTimer(timeout);busy=false;controller=null;schedule(delay);}
 }
 const resume=()=>{if(!visibility||visibility.visibilityState==='visible')update();};
 events?.addEventListener?.('online',resume);visibility?.addEventListener?.('visibilitychange',resume);update();
 return ()=>{stopped=true;clearTimer(timer);controller?.abort();events?.removeEventListener?.('online',resume);visibility?.removeEventListener?.('visibilitychange',resume);};
}
