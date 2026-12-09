import {useEffect,useMemo,useRef,useState,type PointerEvent} from 'react';
import {MapPin,Plus,Minus,LocateFixed} from 'lucide-react';
import type {Vehicle} from './types';
import {useLanguage} from './Language';
export type Coordinates={lat:number;lng:number};
export type Place={id:string;lat:number;lng:number;kind:'workshop'|'roadside'|'checkin';title:string;subtitle:string;missing?:boolean};
const DHAKA={lat:23.776,lng:90.404};
const SIZE=256;
const clamp=(n:number,a:number,b:number)=>Math.min(b,Math.max(a,n));
function project(p:Coordinates,z:number){const n=SIZE*2**z;const rad=clamp(p.lat,-85.0511,85.0511)*Math.PI/180;return {x:(p.lng+180)/360*n,y:(1-Math.asinh(Math.tan(rad))/Math.PI)/2*n};}
function unproject(x:number,y:number,z:number):Coordinates{const n=SIZE*2**z;return {lng:((x/n*360+540)%360+360)%360-180,lat:clamp(Math.atan(Math.sinh(Math.PI*(1-2*y/n)))*180/Math.PI,-85.0511,85.0511)};}
const template=import.meta.env.VITE_MAP_TILE_URL||'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
// Synthetic, repeatable trajectories; not navigation, routing, actual device telemetry or speed data.
export function demoPosition(route:number,time:number):Coordinates & {heading:number}{
 const row=Math.floor(route/5),col=route%5;
 // Wider geographic spread and a visible, slow ~20–40 km/h simulated movement.
 const phase=(time/1000)/(105+route%4*15)+route*.87;
 const a=.006+route%3*.0006,b=.006+route%4*.0005;
 return {lat:23.728+row*.033+Math.sin(phase)*a,lng:90.337+col*.034+Math.cos(phase)*b,heading:Math.atan2(-Math.sin(phase)*b,Math.cos(phase)*a)*180/Math.PI};
}
function VehicleIcon({category,heading}:{category:string;heading:number}){
 const narrow=category==='Motorcycle',long=category==='Truck'||category==='Bus',cng=category==='CNG';
 const width=narrow?9:long?16:cng?14:15;
 const length=long?31:narrow?26:25;
 const x=(32-width)/2,y=(36-length)/2;
 return <svg width="32" height="36" viewBox="0 0 32 36" aria-hidden="true" style={{transform:'rotate('+heading+'deg)',filter:'drop-shadow(0 2px 2px #0006)'}}>
  {narrow?<><rect x="13" y="2" width="6" height="32" rx="3" fill="#232833"/><rect x="12" y="9" width="8" height="17" rx="3" fill="#ffd33d" stroke="#242733"/><path d="M10 9h12" stroke="#242733" strokeWidth="2"/><rect x="14" y="15" width="4" height="8" rx="2" fill="#242733"/></>:
  <><rect x={x-1.5} y={y+4} width="4" height="6" rx="1" fill="#222733"/><rect x={x+width-2.5} y={y+4} width="4" height="6" rx="1" fill="#222733"/><rect x={x-1.5} y={y+length-9} width="4" height="6" rx="1" fill="#222733"/><rect x={x+width-2.5} y={y+length-9} width="4" height="6" rx="1" fill="#222733"/><rect x={x} y={y} width={width} height={length} rx={cng?5:3.5} fill="#ffd33d" stroke="#252833" strokeWidth="1.2"/><rect x={x+2} y={y+4} width={width-4} height={long?5:6} rx="1.5" fill="#263449"/>
  {category==='Truck'?<rect x={x+1.5} y={y+12} width={width-3} height={length-14} rx="1.5" fill="#e6aa25" stroke="#67551d"/>:<><rect x={x+2} y={y+length-9} width={width-4} height="5" rx="1.5" fill="#344355"/><path d={'M'+(x+2)+' '+(y+12)+'h'+(width-4)} stroke="#e6aa25" strokeWidth="1.3"/></>}
  </>}
 </svg>
}
export function RasterFleetMap({places,vehicles,focus,moving,playback=4}:{places:Place[];vehicles:Vehicle[];focus:Coordinates|null;moving:boolean;playback?:number}){
 const {t}=useLanguage();const root=useRef<HTMLDivElement>(null);
 const [size,setSize]=useState({w:0,h:0});
 const [center,setCenter]=useState<Coordinates>(DHAKA);const [zoom,setZoom]=useState(12);
 const fitted=useRef(false);
 const [time,setTime]=useState(Date.now());const [selected,setSelected]=useState<string|null>(null);
 const [failed,setFailed]=useState<Record<string,boolean>>({});const [loaded,setLoaded]=useState<Record<string,boolean>>({});const [retry,setRetry]=useState(0);const [timedOut,setTimedOut]=useState(false);
 const drag=useRef<{x:number;y:number;center:Coordinates}|null>(null);
 const demo=useMemo(()=>vehicles.filter(v=>v.demo_route!=null),[vehicles]);
 useEffect(()=>{if(!root.current)return;const el=root.current;const update=()=>setSize({w:el.clientWidth,h:el.clientHeight});const observer=new ResizeObserver(update);observer.observe(el);update();return()=>observer.disconnect()},[]);
 useEffect(()=>{if(focus){setCenter(focus);setZoom(15)}},[focus]);
 useEffect(()=>{if(fitted.current||focus||!demo.length||size.w<100)return;fitted.current=true;const ps=demo.map(v=>demoPosition(v.demo_route!,Date.now()));const latMin=Math.min(...ps.map(p=>p.lat)),latMax=Math.max(...ps.map(p=>p.lat)),lngMin=Math.min(...ps.map(p=>p.lng)),lngMax=Math.max(...ps.map(p=>p.lng));const midpoint={lat:(latMin+latMax)/2,lng:(lngMin+lngMax)/2};setCenter(midpoint);let z=14;while(z>9){const a=project({lat:latMin,lng:lngMin},z),b=project({lat:latMax,lng:lngMax},z);if(Math.abs(a.x-b.x)<size.w-110&&Math.abs(a.y-b.y)<size.h-110)break;z--}setZoom(z)},[demo,size.w,size.h,focus]);
 useEffect(()=>{if(!moving||!demo.length)return;let last=performance.now();const id=window.setInterval(()=>{const now=performance.now();const delta=Math.min(now-last,1000);last=now;setTime(t=>t+delta*playback)},200);return()=>window.clearInterval(id)},[moving,demo.length,playback]);
 const p=project(center,zoom),left=p.x-size.w/2,top=p.y-size.h/2;
 const tiles=useMemo(()=>{const result:{key:string;src:string;x:number;y:number}[]=[];const n=2**zoom;
  for(let x=Math.floor(left/SIZE);x<=Math.floor((left+size.w)/SIZE);x++)for(let y=Math.max(0,Math.floor(top/SIZE));y<=Math.min(n-1,Math.floor((top+size.h)/SIZE));y++){
   const wrapped=(x%n+n)%n;const key=zoom+'/'+wrapped+'/'+y;
   result.push({key:key+':'+x,src:template.replace('{z}',String(zoom)).replace('{x}',String(wrapped)).replace('{y}',String(y)),x:x*SIZE,y:y*SIZE});
  }return result},[left,top,size.w,size.h,zoom]);
 const screen=(p:Coordinates)=>{const q=project(p,zoom);const span=SIZE*2**zoom;let dx=q.x-project(center,zoom).x;if(dx>span/2)dx-=span;if(dx< -span/2)dx+=span;return {left:size.w/2+dx,top:q.y-top}};
 function down(e:PointerEvent<HTMLDivElement>){if(e.button!==0||(e.target as HTMLElement).closest('button,a'))return;drag.current={x:e.clientX,y:e.clientY,center};e.currentTarget.setPointerCapture(e.pointerId)}
 function move(e:PointerEvent<HTMLDivElement>){if(!drag.current)return;const q=project(drag.current.center,zoom);setCenter(unproject(q.x-(e.clientX-drag.current.x),q.y-(e.clientY-drag.current.y),zoom))}
 const allFailed=tiles.length>0&&tiles.every(t=>failed[t.key]);const anyLoaded=tiles.some(t=>loaded[t.key]);
 useEffect(()=>{setTimedOut(false);const timeout=window.setTimeout(()=>setTimedOut(true),12000);return()=>window.clearTimeout(timeout)},[zoom,retry,Math.floor(p.x/SIZE),Math.floor(p.y/SIZE)]);
 const demoPoints=demo.map(v=>({...v,...demoPosition(v.demo_route!,time)}));
 const chosen=demoPoints.find(v=>'demo:'+v.id===selected);const place=places.find(v=>v.kind+':'+v.id===selected);
 const reset=()=>{const ps=demo.map(v=>demoPosition(v.demo_route!,time));if(!ps.length){setCenter(DHAKA);setZoom(12)}else{const latMin=Math.min(...ps.map(p=>p.lat)),latMax=Math.max(...ps.map(p=>p.lat)),lngMin=Math.min(...ps.map(p=>p.lng)),lngMax=Math.max(...ps.map(p=>p.lng));setCenter({lat:(latMin+latMax)/2,lng:(lngMin+lngMax)/2});let z=14;while(z>9){const a=project({lat:latMin,lng:lngMin},z),b=project({lat:latMax,lng:lngMax},z);if(Math.abs(a.x-b.x)<size.w-110&&Math.abs(a.y-b.y)<size.h-110)break;z--}setZoom(z)}setSelected(null)};
 return <div ref={root} className="ft-map-raster" aria-label={t('Interactive map')} onPointerDown={down} onPointerMove={move} onPointerUp={()=>drag.current=null} onPointerCancel={()=>drag.current=null} onLostPointerCapture={()=>drag.current=null}>
  <div className="ft-map-tiles" aria-hidden="true">{tiles.map(tile=><img key={tile.key+':'+retry} src={tile.src} alt="" draggable={false} referrerPolicy="strict-origin-when-cross-origin" width={256} height={256} style={{left:tile.x-left,top:tile.y-top,visibility:failed[tile.key]?'hidden':'visible'}} onLoad={()=>setLoaded(s=>({...s,[tile.key]:true}))} onError={()=>setFailed(s=>({...s,[tile.key]:true}))}/>)}</div>
  <div className="ft-map-zoom"><button type="button" aria-label="Zoom in" onClick={()=>setZoom(z=>clamp(z+1,5,19))}><Plus size={18}/></button><button type="button" aria-label="Zoom out" onClick={()=>setZoom(z=>clamp(z-1,5,19))}><Minus size={18}/></button><button type="button" aria-label="Fit all vehicles" onClick={reset}><LocateFixed size={18}/></button></div>
  {places.map(p=><button type="button" key={p.kind+p.id} className={'ft-map-marker saved '+p.kind+(p.missing?' missing':'')} style={screen(p)} title={p.title} aria-label={p.title} onClick={()=>setSelected(p.kind+':'+p.id)}><MapPin size={18}/></button>)}
  {focus&&<span className="ft-map-device-dot" style={screen(focus)} title={t('Your location')}/>}
  {demoPoints.map(v=><button type="button" key={v.id} className={'ft-map-marker demo '+(selected==='demo:'+v.id?'selected':'')+(v.reported_missing?' missing':'')} style={screen(v)} title={v.make+' '+v.model+' — '+t('Simulated GPS')} aria-label={v.make+' '+v.model+' — '+t('Simulated GPS')} onClick={()=>setSelected('demo:'+v.id)}><VehicleIcon category={v.category} heading={v.heading}/>{v.reported_missing&&<span className="ft-missing-dot" aria-label={t('Reported missing')}>!</span>}</button>)}
  {(!anyLoaded||allFailed)&&<div className="ft-map-raster-note" role="status">{(allFailed||timedOut)?t('Map tiles unavailable — coordinate grid only'):t('Loading map tiles…')} {(allFailed||timedOut)&&<button type="button" onClick={()=>{setFailed({});setLoaded({});setRetry(n=>n+1)}}>{t('Retry')}</button>}</div>}
  {(chosen||place)&&<div className="ft-map-selection"><button type="button" className="ft-map-close" aria-label="Close" onClick={()=>setSelected(null)}>×</button>{chosen?<><strong>{chosen.make} {chosen.model}</strong><small>{chosen.category} · {t('Simulated GPS')}</small>{chosen.reported_missing&&<strong className="ft-missing-text">{t('Reported missing')}</strong>}<span>{chosen.lat.toFixed(5)}, {chosen.lng.toFixed(5)}</span><button type="button" onClick={()=>{setCenter({lat:chosen.lat,lng:chosen.lng});setZoom(15)}}>{t("Focus vehicle")}</button></>:place&&<><strong>{place.title}</strong><small>{place.subtitle}</small>{place.missing&&<strong className="ft-missing-text">{t('Reported missing')}</strong>}<a target="_blank" rel="noopener noreferrer" href={'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(place.lat+','+place.lng)}>{t('Open in Google Maps')}</a></>}</div>}
  {demo.length>0&&<div className="ft-map-clock" aria-live="off">{t(moving?'Simulation running':'Simulation paused')} · {new Date(time).toLocaleTimeString('en-BD',{timeZone:'Asia/Dhaka'})}</div>}
  <div className="ft-map-attribution"><a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap contributors</a> · <a href="https://www.openstreetmap.org/fixthemap" target="_blank" rel="noreferrer">Report a map issue</a></div>
 </div>
}
