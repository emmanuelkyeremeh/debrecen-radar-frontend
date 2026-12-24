// A direct browser geolocation request, invoked by the rider's button click.
// A previously blocked permission cannot be re-prompted by application code.
export function requestCurrentLocation({geolocation=globalThis.navigator?.geolocation,secure=globalThis.isSecureContext}={}){
 if(secure===false)return Promise.reject({kind:'secure'});
 if(!geolocation)return Promise.reject({kind:'unsupported'});
 return new Promise((resolve,reject)=>{try{geolocation.getCurrentPosition(position=>resolve({lat:position.coords.latitude,lon:position.coords.longitude,name:'My location'}),reject,{enableHighAccuracy:true,maximumAge:0,timeout:12000});}catch(error){reject(error);}});
}
export function locationFeedback(error){
 if(error.kind==='secure')return 'Location requires a secure connection. Use HTTPS or localhost, or search for a starting point.';
 if(error.kind==='unsupported')return 'This browser does not support location. Search for a starting point instead.';
 if(error.code===1||error.name==='SecurityError')return 'Location access was not allowed. Enable it in this site’s browser permissions and your device’s Location Services, or search for a starting point.';
 if(error.code===3)return 'Finding your location took too long. Try again or search for a starting point.';
 return 'Your device could not determine a location. Check Location Services or search for a starting point.';
}
