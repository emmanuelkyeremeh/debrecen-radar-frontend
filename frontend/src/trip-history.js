const DB='debrecen-radar-trips';
let connection;
function database(){return connection??=(new Promise((resolve,reject)=>{const request=indexedDB.open(DB,1);request.onupgradeneeded=()=>request.result.createObjectStore('trips',{keyPath:'id'});request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error);request.onblocked=()=>reject(new Error('Close other Radar tabs to enable saved chats.'));}));}
async function transact(mode,action){const db=await database();return new Promise((resolve,reject)=>{const tx=db.transaction('trips',mode);const request=action(tx.objectStore('trips'));let result;request.onsuccess=()=>{result=request.result;};tx.oncomplete=()=>resolve(result);tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error);});}
export const listTrips=()=>transact('readonly',store=>store.getAll()).then(rows=>rows.sort((a,b)=>b.updatedAt-a.updatedAt));
export const saveTrip=trip=>transact('readwrite',store=>store.put(trip));
export const deleteTrip=id=>transact('readwrite',store=>store.delete(id));
export const clearTrips=()=>transact('readwrite',store=>store.clear());
export function summarizePlan(result){return {id:crypto.randomUUID(),createdAt:Date.now(),date:result.date,...(result.tour?{tour:result.tour}:{}),options:result.options.map(option=>({totalSeconds:option.totalSeconds,departure:option.departure,arrival:option.arrival,transfers:option.transfers,walk:option.walk,lines:option.legs.filter(l=>l.type==='ride').map(l=>({name:l.route.name,mode:l.route.mode}))}))};}
