import {useEffect,useMemo,useRef,useState,type PointerEvent} from 'react';
import {CarFront,Bike,Truck,BusFront,MapPin,Plus,Minus,LocateFixed} from 'lucide-react';
import type {Vehicle} from './types';
import {useLanguage} from './Language';
export type Coordinates={lat:number;lng:number};
export type Place={id:string;lat:number;lng:number;kind:'workshop'|'roadside'|'checkin';title:string;subtitle:string};
const DHAKA={lat:23.7806,lng:90.4074};
const SIZE=256;
const clamp=(n:number,a:number,b:number)=>Math.min(b,Math.max(a,n));
function project(p:Coordinates,z:number){const n=SIZE*2**z;const rad=clamp(p.lat,-85.0511,85.0511)*Math.PI/180;return {x:(p.lng+180)/360*n,y:(1-Math.asinh(Math.tan(rad))/Math.PI)/2*n};}
function unproject(x:number,y:number,z:number):Coordinates{const n=SIZE*2**z;return {lng:((x/n*360+540)%360+360)%360-180,lat:clamp(Math.atan(Math.sinh(Math.PI*(1-2*y/n)))*180/Math.PI,-85.0511,85.0511)};}
const template=import.meta.env.VITE_MAP_TILE_URL||'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
// Synthetic, repeatable trajectories; not navigation, routing, actual device telemetry or speed data.
export function demoPosition(route:number,time:number):Coordinates & {heading:number}{
 const row=Math.floor(route/6),col=route%6;
 const phase=time/24000+route*.87;
 const a=.0022+route%3*.00055,b=.0015+route%4*.00025;
 return {lat:23.748+row*.023+Math.sin(phase)*a,lng:90.367+col*.014+Math.cos(phase)*b,heading:Math.atan2(-Math.sin(phase)*b,Math.cos(phase)*a)*180/Math.PI};
}
function VehicleIcon({category}:{category:string}){switch(category){case 'Motorcycle':return <Bike size={19}/>;case 'Truck':return <Truck size={19}/>;case 'Bus':return <BusFront size={19}/>;case 'CNG':return <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M5 16V9l3-5h8l3 5v7M5 10h14M4 16h16M9 5v5M15 5v5"/><circle cx="7" cy="18" r="2"/><circle cx="17" cy="18" r="2"/></svg>;default:return <CarFront size={19}/>;}}
export function RasterFleetMap({places,vehicles,focus,moving}:{places:Place[];vehicles:Vehicle[];focus:Coordinates|null;moving:boolean}){
 const {t}=useLanguage();const root=useRef<HTMLDivElement>(null);
 const [size,setSize]=useState({w:800,h:440});
 const [center,setCenter]=useState<Coordinates>(DHAKA);const [zoom,setZoom]=useState(12);
 const [time,setTime]=useState(Date.now());const [selected,setSelected]=useState<string|null>(null);
 const [failed,setFailed]=useState<Record<string,boolean>>({});const [loaded,setLoaded]=useState<Record<string,boolean>>({});const [retry,setRetry]=useState(0);
 const drag=useRef<{x:number;y:number;center:Coordinates}|null>(null);
 const demo=useMemo(()=>vehicles.filter(v=>v.demo_route!=null),[vehicles]);
 useEffect(()=>{if(!root.current)return;const el=root.current;const update=()=>setSize({w:el.clientWidth,h:el.clientHeight});const observer=new ResizeObserver(update);observer.observe(el);update();return()=>observer.disconnect()},[]);
 useEffect(()=>{if(focus){setCenter(focus);setZoom(15)}},[focus]);
 useEffect(()=>{if(!moving||!demo.length)return;const id=window.setInterval(()=>setTime(Date.now()),250);return()=>window.clearInterval(id)},[moving,demo.length]);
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
 const demoPoints=demo.map(v=>({...v,...demoPosition(v.demo_route!,time)}));
 const chosen=demoPoints.find(v=>v.id===selected);const place=places.find(v=>v.id===selected);
 const reset=()=>{setCenter(DHAKA);setZoom(12);setSelected(null)};
 return <div ref={root} className="ft-map-raster" aria-label={t('Interactive map')} onPointerDown={down} onPointerMove={move} onPointerUp={()=>drag.current=null} onPointerCancel={()=>drag.current=null} onLostPointerCapture={()=>drag.current=null}>
  <div className="ft-map-tiles" aria-hidden="true">{tiles.map(tile=><img key={tile.key+':'+retry} src={tile.src} alt="" draggable={false} referrerPolicy="strict-origin-when-cross-origin" width={256} height={256} style={{left:tile.x-left,top:tile.y-top,visibility:failed[tile.key]?'hidden':'visible'}} onLoad={()=>setLoaded(s=>({...s,[tile.key]:true}))} onError={()=>setFailed(s=>({...s,[tile.key]:true}))}/>)}</div>
  <div className="ft-map-zoom"><button type="button" aria-label="Zoom in" onClick={()=>setZoom(z=>clamp(z+1,5,19))}><Plus size={18}/></button><button type="button" aria-label="Zoom out" onClick={()=>setZoom(z=>clamp(z-1,5,19))}><Minus size={18}/></button><button type="button" aria-label="Reset map to Dhaka" onClick={reset}><LocateFixed size={18}/></button></div>
  {places.map(p=><button type="button" key={p.kind+p.id} className={'ft-map-marker saved '+p.kind} style={screen(p)} title={p.title} aria-label={p.title} onClick={()=>setSelected(p.id)}><MapPin size={18}/></button>)}
  {focus&&<span className="ft-map-device-dot" style={screen(focus)} title={t('Your location')}/>}
  {demoPoints.map(v=><button type="button" key={v.id} className={'ft-map-marker demo '+(selected===v.id?'selected':'')} style={screen(v)} title={v.make+' '+v.model+' — '+t('Simulated GPS')} aria-label={v.make+' '+v.model+' — '+t('Simulated GPS')} onClick={()=>setSelected(v.id)}><VehicleIcon category={v.category}/></button>)}
  {(!anyLoaded||allFailed)&&<div className="ft-map-raster-note" role="status">{allFailed?t('Map tiles unavailable — coordinate grid only'):t('Loading map tiles…')} {allFailed&&<button type="button" onClick={()=>{setFailed({});setLoaded({});setRetry(n=>n+1)}}>{t('Retry')}</button>}</div>}
  {(chosen||place)&&<div className="ft-map-selection"><button type="button" className="ft-map-close" aria-label="Close" onClick={()=>setSelected(null)}>×</button>{chosen?<><strong>{chosen.make} {chosen.model}</strong><small>{chosen.category} · {t('Simulated GPS')}</small><span>{chosen.lat.toFixed(5)}, {chosen.lng.toFixed(5)}</span></>:place&&<><strong>{place.title}</strong><small>{place.subtitle}</small><a target="_blank" rel="noopener noreferrer" href={'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(place.lat+','+place.lng)}>{t('Open in Google Maps')}</a></>}</div>}
  <div className="ft-map-attribution"><a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap contributors</a> · <a href="https://www.openstreetmap.org/fixthemap" target="_blank" rel="noreferrer">Report a map issue</a></div>
 </div>
}
