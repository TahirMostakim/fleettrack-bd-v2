import {useEffect, useMemo, useRef, useState} from 'react';
import * as maplibregl from 'maplibre-gl';
import {ExternalLink, LocateFixed, Map, MapPin, Navigation, Search, ShieldCheck} from 'lucide-react';
import 'maplibre-gl/dist/maplibre-gl.css';
import './map-panel.css';
import type {Center,Roadside,VehicleCheckin} from './types';
import {useLanguage} from './Language';

type Coordinates={lat:number;lng:number};
type Place={id:string;lat:number;lng:number;kind:'workshop'|'roadside'|'checkin';title:string;subtitle:string};
const STYLE='https://tiles.openfreemap.org/styles/liberty';
const DHAKA={lat:23.7806,lng:90.4074};

function valid(lat:number|null,lng:number|null){
  return lat!=null&&lng!=null&&Number.isFinite(Number(lat))&&Number.isFinite(Number(lng))&&
    Math.abs(Number(lat))<=90&&Math.abs(Number(lng))<=180;
}
/** Official Google Maps URL scheme: no embedded Google API key or billing required. */
const mapsUrl=(lat:number,lng:number)=>
  'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(lat+','+lng);
const directionsUrl=(lat:number,lng:number)=>
  'https://www.google.com/maps/dir/?api=1&destination='+encodeURIComponent(lat+','+lng);

function MapCanvas({places,focus,onError,onReady}:{places:Place[];focus:Coordinates|null;onError:()=>void;onReady:()=>void;}){
  const root=useRef<HTMLDivElement>(null);
  const {t}=useLanguage();
  const stable=JSON.stringify({places,focus});
  useEffect(()=>{
    if(!root.current)return;
    let map:maplibregl.Map|undefined;let disposed=false;
    const markers:maplibregl.Marker[]=[];
    try{
      const initial=focus??places[0]??DHAKA;
      map=new maplibregl.Map({container:root.current,style:STYLE,
        center:[initial.lng,initial.lat],zoom:11,attributionControl:false});
      map.addControl(new maplibregl.NavigationControl({showCompass:false}),'top-left');
      map.addControl(new maplibregl.AttributionControl({
        compact:false,customAttribution:'© OpenStreetMap contributors · © OpenFreeMap'
      }),'bottom-right');
      map.on('load',()=>{
        if(disposed||!map)return;
        onReady();
        for(const point of places){
          const card=document.createElement('div');
          const title=document.createElement('strong');title.textContent=point.title;
          const subtitle=document.createElement('p');subtitle.textContent=point.subtitle;
          const link=document.createElement('a');link.href=mapsUrl(point.lat,point.lng);link.target='_blank';link.rel='noopener noreferrer';
          link.textContent='Google Maps';
          card.append(title,subtitle,link);
          markers.push(new maplibregl.Marker({color:point.kind==='workshop'?'#297cc4':point.kind==='checkin'?'#19b88d':'#ee7b48'})
            .setLngLat([point.lng,point.lat])
            .setPopup(new maplibregl.Popup({offset:22}).setDOMContent(card)).addTo(map));
        }
        if(focus) markers.push(new maplibregl.Marker({color:'#19b88d'}).setLngLat([focus.lng,focus.lat]).addTo(map));
        if(!focus&&places.length>1){
          const bounds=new maplibregl.LngLatBounds();
          for(const p of places)bounds.extend([p.lng,p.lat]);
          map.fitBounds(bounds,{padding:48,maxZoom:14,duration:0});
        }
      });
      map.on('error',(event)=>{console.warn('Map tiles blocked/unavailable',event.error);if(!disposed)onError();});
    }catch(err){console.warn('Map display could not initialize',err);onError();}
    return()=>{disposed=true;for(const marker of markers)marker.remove();map?.remove();};
  },[stable]);
  return <div ref={root} className="ft-map-canvas" aria-label={t('Interactive map')}/>;
}

export function MapPanel({centers,requests=[],checkins=[]}:{centers:Center[];requests?:Roadside[];checkins?:VehicleCheckin[]}){
  const {t}=useLanguage();
  const [mode,setMode]=useState<'map'|'list'>('map');
  const [hasError,setHasError]=useState(false);
  const [mapReady,setMapReady]=useState(false);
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
      title:t('Roadside request'),subtitle:r.problem+' · '+r.status
    })),
    ...checkins.filter(c=>valid(c.latitude,c.longitude)&&Date.parse(c.shared_at)>Date.now()-86400000).map(c=>({
      id:c.vehicle_id,lat:Number(c.latitude),lng:Number(c.longitude),kind:'checkin' as const,
      title:c.make+' '+c.model,subtitle:t('Owner phone check-in')+' · '+new Date(c.shared_at).toLocaleString('en-BD',{timeZone:'Asia/Dhaka'})
    }))
  ],[centers,requests,checkins,t]);
  const filtered=places.filter(p=>(p.title+' '+p.subtitle).toLocaleLowerCase().includes(query.toLocaleLowerCase()));
  const revealMine=()=>{
    if(!navigator.geolocation){setGeolocationStatus(t('Permission denied or location unavailable.'));return;}
    setGeolocationStatus('');
    navigator.geolocation.getCurrentPosition(
      position=>{
        const lat=position.coords.latitude,lng=position.coords.longitude;
        if(valid(lat,lng))setMyPosition({lat,lng});
        else setGeolocationStatus(t('Permission denied or location unavailable.'));
      },
      ()=>setGeolocationStatus(t('Permission denied or location unavailable.')),
      {enableHighAccuracy:false,timeout:12000,maximumAge:60000}
    );
  };

  return <section className="ft-map-experience" aria-label={t('Saved locations')}>
    <div className="ft-map-controls">
      <div className="ft-map-tabs" role="group" aria-label={t('Interactive map')}>
        <button type="button" aria-pressed={mode==='map'} onClick={()=>{setMode('map');setHasError(false);setMapReady(false);}}>
          <Map size={16}/>{t('Interactive map')}</button>
        <button type="button" aria-pressed={mode==='list'} onClick={()=>setMode('list')}>
          <MapPin size={16}/>{t('Location directory')} ({places.length})</button>
      </div>
      <button type="button" className="ft-map-my-location" onClick={revealMine}>
        <LocateFixed size={16}/>{t('Use my device location')}</button>
    </div>

    {myPosition&&<div className="ft-map-my-location-note">
      <ShieldCheck size={17}/>
      <span>{t('Your location')}: {myPosition.lat.toFixed(5)}, {myPosition.lng.toFixed(5)}.
        {' '}{t('Location is not being shared with the dealer.')}</span>
      <a href={mapsUrl(myPosition.lat,myPosition.lng)} target="_blank" rel="noopener noreferrer">
        {t('Open in Google Maps')} <ExternalLink size={14}/></a>
    </div>}
    {geolocationStatus&&<p className="ft-map-geolocation-error" role="status">{geolocationStatus}</p>}

    {mode==='map'&&!hasError&&<div className="mapbox ft-map-panel">
      <MapCanvas places={places} focus={myPosition} onReady={()=>setMapReady(true)} onError={()=>setHasError(true)}/>
      {!mapReady&&<div className="ft-map-loading" role="status">{t('Loading map…')}</div>}
    </div>}
    {mode==='map'&&hasError&&<div className="ft-map-provider-fallback" role="alert">
      <MapPin size={30}/><strong>{t('Map tiles are unavailable')}</strong>
      <span>{t('Map provider unavailable; use the Google Maps links below.')}</span>
      <button type="button" onClick={()=>{setHasError(false);setMapReady(false);}}>Retry interactive map</button>
    </div>}

    <div className="ft-map-directory">
      <div className="ft-map-directory__title">
        <div><strong>{t('Saved locations')}</strong>
          <span>{places.length} {t('Service center')} / {t('Roadside request')} / {t('Owner phone check-in')}</span>
        </div>
        <label className="ft-map-search"><Search size={17}/><input type="search" value={query}
          onChange={e=>setQuery(e.target.value)} placeholder={t('Search saved locations')}/></label>
      </div>
      {filtered.length?
        <div className="ft-map-directory__grid">{filtered.map(point=><article className="ft-map-place" key={point.kind+point.id}>
          <span className={'ft-map-place__icon '+(point.kind==='roadside'?'emergency':'')}><MapPin size={20}/></span>
          <div className="ft-map-place__copy">
            <strong>{point.title}</strong><p>{point.subtitle}</p>
            <small>{point.lat.toFixed(5)}, {point.lng.toFixed(5)}</small>
            <div className="ft-map-place__actions">
              <a href={mapsUrl(point.lat,point.lng)} target="_blank" rel="noopener noreferrer"><ExternalLink size={15}/>{t('Open in Google Maps')}</a>
              <a href={directionsUrl(point.lat,point.lng)} target="_blank" rel="noopener noreferrer"><Navigation size={15}/>{t('Get directions')}</a>
            </div>
          </div>
        </article>)}</div>:
        <p className="ft-map-empty">{t('No saved coordinates yet')}</p>}
    </div>
    <p className="ft-map-policy"><ShieldCheck size={15}/>
      {t('Map pins include saved workshops, assistance requests and unexpired owner-shared phone check-ins. No live vehicle GPS feed is connected.')}
      {' '}{t('Location is not being shared with the dealer.')}
    </p>
  </section>;
}
