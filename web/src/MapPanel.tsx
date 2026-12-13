import {useMemo, useState} from 'react';
import {RasterFleetMap,type Place,type Coordinates} from './RasterFleetMap';
import {ExternalLink, LocateFixed, Map, MapPin, Navigation, Search, ShieldCheck} from 'lucide-react';
import './map-panel.css';
import './fleet-raster.css';
import type {Center,Roadside,VehicleCheckin,Vehicle} from './types';


function valid(lat:number|null,lng:number|null){
  return lat!=null&&lng!=null&&Number.isFinite(Number(lat))&&Number.isFinite(Number(lng))&&
    Math.abs(Number(lat))<=90&&Math.abs(Number(lng))<=180;
}
/** Official Google Maps URL scheme: no embedded Google API key or billing required. */
const mapsUrl=(lat:number,lng:number)=>
  'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(lat+','+lng);
const directionsUrl=(lat:number,lng:number)=>
  'https://www.google.com/maps/dir/?api=1&destination='+encodeURIComponent(lat+','+lng);

export function MapPanel({centers,requests=[],checkins=[],vehicles=[],dealer}:{centers:Center[];requests?:Roadside[];checkins?:VehicleCheckin[];vehicles?:Vehicle[];dealer:boolean}){
  const [mode,setMode]=useState<'map'|'list'>('map');
  const [moving,setMoving]=useState(true);
  const [playback,setPlayback]=useState(4);
  const [category,setCategory]=useState('all');
  const demo=vehicles.filter(v=>v.demo_route!=null);
  const tracked=demo.filter(v=>category==='all'||v.category===category);
  const [myPosition,setMyPosition]=useState<Coordinates|null>(null);
  const [geolocationStatus,setGeolocationStatus]=useState('');
  const [query,setQuery]=useState('');
  const places=useMemo<Place[]>(()=>[
    ...centers.filter(c=>valid(c.latitude,c.longitude)).map(c=>({
      id:c.id,lat:Number(c.latitude),lng:Number(c.longitude),kind:'workshop' as const,
      title:c.name,subtitle:c.address
    })),
    ...requests.filter(r=>valid(r.latitude,r.longitude)).map(r=>({
      id:r.id,lat:Number(r.latitude),lng:Number(r.longitude),kind:'roadside' as const,
      title:'Roadside request',subtitle:r.problem+' · '+r.status
    })),
    ...checkins.filter(c=>valid(c.latitude,c.longitude)&&Date.parse(c.shared_at)>Date.now()-86400000).map(c=>({
      id:c.vehicle_id,lat:Number(c.latitude),lng:Number(c.longitude),kind:'checkin' as const,missing:vehicles.some(v=>v.id===c.vehicle_id&&v.reported_missing),
      title:c.make+' '+c.model,subtitle:'Owner phone check-in'+' · '+new Date(c.shared_at).toLocaleString('en-BD',{timeZone:'Asia/Dhaka'})
    }))
  ],[centers,requests,checkins,vehicles]);
  const filtered=places.filter(p=>(p.title+' '+p.subtitle).toLocaleLowerCase().includes(query.toLocaleLowerCase()));
  const revealMine=()=>{
    if(!navigator.geolocation){setGeolocationStatus('Permission denied or location unavailable.');return;}
    setGeolocationStatus('');
    navigator.geolocation.getCurrentPosition(
      position=>{
        const lat=position.coords.latitude,lng=position.coords.longitude;
        if(valid(lat,lng))setMyPosition({lat,lng});
        else setGeolocationStatus('Permission denied or location unavailable.');
      },
      ()=>setGeolocationStatus('Permission denied or location unavailable.'),
      {enableHighAccuracy:false,timeout:12000,maximumAge:60000}
    );
  };

  return <section className="ft-map-experience" aria-label={'Saved locations'}>
    <div className="ft-map-controls">
      <div className="ft-map-tabs" role="group" aria-label={'Interactive map'}>
        <button type="button" aria-pressed={mode==='map'} onClick={()=>{setMode('map');}}>
          <Map size={16}/>{'Interactive map'}</button>
        <button type="button" aria-pressed={mode==='list'} onClick={()=>setMode('list')}>
          <MapPin size={16}/>{'Location directory'} ({places.length})</button>
      </div>
      <button type="button" className="ft-map-my-location" onClick={revealMine}>
        <LocateFixed size={16}/>{'Use my device location'}</button>
    </div>

    {myPosition&&<div className="ft-map-my-location-note">
      <ShieldCheck size={17}/>
      <span>{'Your location'}: {myPosition.lat.toFixed(5)}, {myPosition.lng.toFixed(5)}.
        {' '}{'Previewing your location keeps it on this device.'}</span>
      <a href={mapsUrl(myPosition.lat,myPosition.lng)} target="_blank" rel="noopener noreferrer">
        {'Open in Google Maps'} <ExternalLink size={14}/></a>
    </div>}
    {geolocationStatus&&<p className="ft-map-geolocation-error" role="status">{geolocationStatus}</p>}

    {demo.length>0&&<div className="ft-demo-toolbar">
      <div><strong>{dealer?'Fleet routes':'My routes'}</strong><small>{tracked.length} / {demo.length} · {'Simulated routes'}</small></div>
      <label>{'Vehicle type'} <select value={category} onChange={e=>setCategory(e.target.value)}><option value="all">{'All'}</option>{['Car','Motorcycle','CNG','Truck','Bus'].map(c=><option key={c} value={c}>{c}</option>)}</select></label>
      <label>{"Playback"} <select value={playback} onChange={e=>setPlayback(Number(e.target.value))}><option value={1}>1×</option><option value={4}>4×</option></select></label><button type="button" className="btn muted" onClick={()=>setMoving(x=>!x)}>{moving?'Pause simulation':'Resume simulation'}</button>
    </div>}
    {mode==='map'&&<div className="ft-map-panel"><RasterFleetMap places={places} vehicles={tracked} focus={myPosition} moving={moving} playback={playback}/></div>}
    {vehicles.some(v=>v.reported_missing)&&<div className="ft-missing-summary" role="status"><strong className="ft-missing-text">{'Reported missing'}: {vehicles.filter(v=>v.reported_missing).length}</strong> · {vehicles.filter(v=>v.reported_missing).map(v=>v.make+' '+v.model).join(', ')}</div>}
    {demo.length>0&&<div className="ft-demo-legend"><span className="ft-demo-key"/>{'Yellow vehicles: simulated GPS'} · {'Blue: workshop'} · {'Green: owner phone check-in'} · {'Orange: roadside assistance'} · {'Red pulse: reported missing'}</div>}

    <div className="ft-map-directory">
      <div className="ft-map-directory__title">
        <div><strong>{'Saved locations'}</strong>
          <span>{places.length} {'Service center'} / {'Roadside request'} / {'Owner phone check-in'}</span>
        </div>
        <label className="ft-map-search"><Search size={17}/><input type="search" value={query}
          onChange={e=>setQuery(e.target.value)} placeholder={'Search saved locations'}/></label>
      </div>
      {filtered.length?
        <div className="ft-map-directory__grid">{filtered.map(point=><article className="ft-map-place" key={point.kind+point.id}>
          <span className={'ft-map-place__icon '+(point.kind==='roadside'?'emergency':'')}><MapPin size={20}/></span>
          <div className="ft-map-place__copy">
            <strong>{point.title}</strong><p>{point.subtitle}</p>
            <small>{point.lat.toFixed(5)}, {point.lng.toFixed(5)}</small>
            <div className="ft-map-place__actions">
              <a href={mapsUrl(point.lat,point.lng)} target="_blank" rel="noopener noreferrer"><ExternalLink size={15}/>{'Open in Google Maps'}</a>
              <a href={directionsUrl(point.lat,point.lng)} target="_blank" rel="noopener noreferrer"><Navigation size={15}/>{'Get directions'}</a>
            </div>
          </div>
        </article>)}</div>:
        <p className="ft-map-empty">{'No saved coordinates yet'}</p>}
    </div>
    <p className="ft-map-policy"><ShieldCheck size={15}/>
      {'Yellow markers follow simulated routes.'}
      {' '}{'Previewing your location keeps it on this device.'}
    </p>
  </section>;
}
