import {useState} from 'react';
import {LocateFixed,MapPin,ShieldCheck} from 'lucide-react';
import type {Vehicle,VehicleCheckin} from './types';
import {api,patch,post} from './api';
import {useLanguage} from './Language';

export function VehicleCheckins({vehicles,checkins,dealer,refresh}:{vehicles:Vehicle[];checkins:VehicleCheckin[];dealer:boolean;refresh:()=>Promise<void>}){
  const {t,language}=useLanguage();
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState('');
  const [error,setError]=useState('');
  async function action(work:()=>Promise<unknown>,success:string){
    setBusy(true);setError('');setMessage('');
    try{await work();await refresh();setMessage(t(success));}
    catch(e){setError(t((e as Error).message));}
    finally{setBusy(false);}
  }
  function share(v:Vehicle){
    if(!navigator.geolocation){setError(t('Permission denied or location unavailable.'));return;}
    if(!window.confirm(t('Share your current phone location with the dealer for up to 24 hours?')))return;
    void action(async()=>{
      const p=await new Promise<GeolocationPosition>((resolve,reject)=>navigator.geolocation.getCurrentPosition(resolve,()=>reject(new Error('Permission denied or location unavailable.')),{enableHighAccuracy:true,maximumAge:0,timeout:15000}));
      await post('/vehicles/'+v.id+'/checkin',{latitude:p.coords.latitude,longitude:p.coords.longitude,accuracy_m:p.coords.accuracy});
    },'Phone location shared');
  }
  const owned=vehicles.filter(v=>v.status==='sold'&&v.customer_id);
  return <section className="pane">
    <header className="pane-head"><div><h3>{t('Owner phone check-ins')}</h3><p>{t('One-time location sharing, not live vehicle tracking. Check-ins expire after 24 hours.')}</p></div><MapPin size={20}/></header>
    {error&&<p className="form-error" role="alert">{error}</p>}
    {message&&<p role="status">{message}</p>}
    {!owned.length&&<p className="subtle">{t('No sold vehicles with owners')}</p>}
    {owned.map(v=>{
      const c=checkins.find(x=>x.vehicle_id===v.id&&Date.parse(x.shared_at)>Date.now()-86400000);
      return <div className="notice" key={v.id}><div className="mini-icon"><LocateFixed size={17}/></div><div className="row-grow">
        <strong>{v.make} {v.model}</strong>
        <p>{t(v.gps_consent?'Sharing permitted':'Sharing disabled')}</p>
        {c&&v.gps_consent?<><p>{new Date(c.shared_at).toLocaleString(language==='bn'?'bn-BD':'en-BD',{timeZone:'Asia/Dhaka'})} · ±{Math.round(c.accuracy_m)} m</p>
        <a target="_blank" rel="noopener noreferrer" href={'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(c.latitude+','+c.longitude)}>{t('Open in Google Maps')}</a></>:<p>{t('No current phone check-in')}</p>}
        {!dealer&&<div className="action-cluster">
          <button className="btn muted" disabled={busy} onClick={()=>void action(()=>patch('/vehicles/'+v.id+'/consent',{consent:!v.gps_consent}),v.gps_consent?'Sharing disabled':'Sharing permitted')}>{t(v.gps_consent?'Revoke permission':'Enable sharing')}</button>
          <button className="btn primary" disabled={busy||!v.gps_consent} onClick={()=>share(v)}>{t('Share current phone location')}</button>
          {c&&<button className="btn muted" disabled={busy} onClick={()=>void action(()=>api('/vehicles/'+v.id+'/checkin',{method:'DELETE'}),'Check-in removed')}>{t('Remove check-in')}</button>}
        </div>}
      </div></div>;
    })}
    <p className="disclaimer"><ShieldCheck size={15}/>{t('Only the owner can share or revoke permission. No automatic tracking or location history.')}</p>
  </section>;
}
