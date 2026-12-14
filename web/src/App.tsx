import {lazy, Suspense, useEffect, useRef, useState, type FormEvent, type ReactNode} from 'react';
import {io, type Socket} from 'socket.io-client';
import {
  Activity, AlertTriangle, ArrowDownRight, ArrowRight, Bell, CalendarDays, CarFront, Check,
  CheckCircle2, ChevronRight, CircleHelp, ClipboardList, Clock3, Database, FileText,
  Gauge, LayoutDashboard, LifeBuoy, LogOut, MapPin, Menu, Pencil, Phone, Plus, Search, Wifi, WifiOff, RefreshCcw,
  ShieldCheck, Users, Wrench, X
} from 'lucide-react';
// Keep the interactive map separate from the critical login and dashboard bundle.
const MapPanel = lazy(() => import('./MapPanel').then(module => ({default: module.MapPanel})));
import {ScreenErrorBoundary} from './ScreenErrorBoundary';
import {BrandLogo} from './BrandLogo';
import {VehicleTypePicker, vehicleCategories, type VehicleCategory} from './VehicleTypePicker';
import {PageJourney} from './PageJourney';
import {UserGuide} from './UserGuide';
import {DealerBusiness,DealerQuickView} from './DealerBusiness';
import {AmbientParallax} from './AmbientParallax';
import {VehicleCheckins} from './VehicleCheckins';
import {ChatPanel,PartsPanel} from './Commerce';
import {MessageCircle,Package} from 'lucide-react';
import {api,post,patch,loadMe,loadOverview,base,bindAccount} from './api';
import {bangladeshDate} from './calendar';
import type {User,Overview,Vehicle,Booking,Roadside,Notice,Technician,Role} from './types';

type Page='chat'|'parts'|'overview'|'vehicles'|'sales'|'customers'|'bookings'|'roadside'|'services'|'centers'|'documents'|'notifications'|'map'|'guide'|'sold'|'earnings'|'registration'|'serviceHub';
type Dialog='intake'|'registrationEdit'|'documentUpdate'|'package'|'vehicle'|'sale'|'customer'|'booking'|'roadside'|'center'|'technician'|'service'|'document'|'mileage'|'dispatch'|'bookingUpdate'|'consent'|'dealerProfile'|null;
const blank:Overview={packages:[],vehicles:[],sales:[],customers:[],bookings:[],requests:[],services:[],documents:[],centers:[],technicians:[],notifications:[]};
const money=(n:number|null|undefined)=>`৳ ${Number(n??0).toLocaleString('en-BD')}`;
const short=(s?:string|null)=>s?String(s).slice(0,10):'—';
const display=(status:string)=>status.replaceAll('_',' ').replace(/\b\w/g,m=>m.toUpperCase());
const nextBooking:Record<string,string>={pending:'confirmed',confirmed:'in_progress',in_progress:'completed'};
const nextRoadside:Record<string,string>={pending:'accepted',accepted:'assigned',assigned:'on_the_way',on_the_way:'arrived',arrived:'completed'};
const dueFlag=(v:Vehicle)=>{
  if(!v.next_service_date&&!v.next_service_mileage)return 'unconfigured';
  const date=v.next_service_date?short(v.next_service_date):null;
  const today=bangladeshDate();
  if((date&&date<=today)||(v.next_service_mileage!=null&&v.mileage>=v.next_service_mileage))return 'overdue';
  const days=date?(Date.parse(date+'T00:00:00Z')-Date.parse(today+'T00:00:00Z'))/86400000:999;
  if(days<=30||(v.next_service_mileage!=null&&v.next_service_mileage-v.mileage<=500))return 'upcoming';
  return 'scheduled';
};
function Badge({status}:{status:string}){
  const tone:Record<string,string>={available:'green',busy:'amber',unavailable:'gray',overdue:'red',pending:'amber',cancelled:'gray',completed:'green',confirmed:'blue',assigned:'blue',in_progress:'blue',on_the_way:'blue',arrived:'green',accepted:'blue',upcoming:'amber',sold:'green',in_stock:'gray',scheduled:'green',unconfigured:'gray'};
  return <span className={'badge '+(tone[status]||'gray')}>{display(status)}</span>;
}
function Pane({title,sub,right,children,className=''}:{title:string;sub?:string;right?:ReactNode;children:ReactNode;className?:string}){
  return <section className={'pane '+className}><header className="pane-head"><div><h3>{title}</h3>{sub&&<p>{sub}</p>}</div>{right}</header>{children}</section>;
}
function Empty({label='No records yet',detail='Records will appear after they are created.'}:{label?:string;detail?:string}){
  return <div className="empty"><Database size={25}/><strong>{label}</strong><p>{detail}</p></div>;
}
function Button({children,onClick,variant='primary',disabled=false,type='button'}:{children:ReactNode;onClick?:()=>void;variant?:'primary'|'muted'|'danger'|'ghost';disabled?:boolean;type?:'button'|'submit'}){
  return <button className={'btn '+variant} type={type} onClick={onClick} disabled={disabled}>{children}</button>;
}
function Field({name,label,type='text',required=false,placeholder='',defaultValue,min,children,readOnly=false,step}:{name:string;label:string;type?:string;required?:boolean;placeholder?:string;defaultValue?:string|number|null;min?:string|number;children?:ReactNode;readOnly?:boolean;step?:string}){
  return <label className="field"><span>{label}{required&&<b> *</b>}</span>{children||<input name={name} type={type} required={required} placeholder={placeholder} defaultValue={defaultValue??''} min={min} step={step} readOnly={readOnly}/>}</label>;
}
function SelectField({name,label,children,required=false,defaultValue}:{name:string;label:string;children:ReactNode;required?:boolean;defaultValue?:string}){
  return <Field name={name} label={label} required={required}><select name={name} defaultValue={defaultValue||''} required={required}>{children}</select></Field>;
}
const opt=(a:{id:string;label:string}[])=>(a.map(x=><option value={x.id} key={x.id}>{x.label}</option>));
function dialablePhone(raw?:string|null){
  const phone=raw?.replace(/[\s()-]/g,'')??'';
  return /^\+?\d{7,15}$/.test(phone)?phone:'';
}
function RoadsideCustomerContact({request}:{request:Roadside}){
  const phone=dialablePhone(request.callback_phone)||dialablePhone(request.customer_phone);
  return <div className="roadside-customer-contact">
    <div><strong>{request.customer_name||'Customer'}</strong><small>{phone||'No callback number provided'}</small></div>
    {phone&&<a className="btn muted" href={'tel:'+phone} aria-label="Call now"><Phone size={16} aria-hidden="true"/>Call now</a>}
  </div>;
}
function RoadsideRequestFields({vehicles, hasVehicles}:{vehicles:Vehicle[];hasVehicles:boolean}){
  const [coords,setCoords]=useState<{latitude:number;longitude:number}|null>(null);
  const [locating,setLocating]=useState(false);
  const [feedback,setFeedback]=useState('');
  const locationAttempt=useRef(0);
  useEffect(()=>()=>{locationAttempt.current++;},[]);

  function requestLocation(){
    if(!navigator.geolocation){
      setFeedback('Location is unavailable in this browser. Enter an address or nearby landmark.');
      return;
    }
    const attempt=++locationAttempt.current;
    setLocating(true);
    setFeedback('Getting your location…');
    navigator.geolocation.getCurrentPosition(({coords})=>{
      if(attempt!==locationAttempt.current)return;
      setCoords({latitude:coords.latitude,longitude:coords.longitude});
      setLocating(false);
      setFeedback('Location captured. It will be sent when you submit this request.');
    },()=>{
      if(attempt!==locationAttempt.current)return;
      setLocating(false);
      setFeedback('Could not get your location. Enter an address or nearby landmark.');
    },{timeout:10000,maximumAge:0});
  }

  if(!vehicles.length)return <p className="form-note">{hasVehicles
    ? 'Your vehicles already have open roadside requests. Follow their progress under My emergency requests.'
    : 'You need a vehicle linked to your account before you can request roadside help.'}</p>;
  return <>
    <SelectField name="vehicle_id" label="My vehicle" required>
      <option value="">Select vehicle</option>
      {opt(vehicles.map(v=>({id:v.id,label:`${v.make} ${v.model} · ${v.registration_number||v.chassis_number}`})))}
    </SelectField>
    <Field name="problem" label="What happened?" placeholder="Flat tyre, battery failure, engine trouble…" required/>
    <Field name="details" label="Additional details" placeholder="Anything the response team should know"/>
    <label className="field">
      <span>Callback phone (optional)</span>
      <input name="callback_phone" type="tel" autoComplete="tel" maxLength={32} placeholder="Your reachable number" aria-describedby="roadside-callback-hint"/>
    </label>
    <p className="form-note" id="roadside-callback-hint">The dealer can call this number about your request. Leave it blank to use the number on your account.</p>
    <Field name="address" label="Address or nearby landmark" placeholder="Road, area, or a nearby landmark" required={!coords}/>
    <div className="action-cluster">
      <Button variant="muted" onClick={requestLocation} disabled={locating||!!coords}><MapPin size={16}/>Use my location</Button>
      {coords&&<Button variant="ghost" onClick={()=>{setCoords(null);setFeedback('Location removed. Enter an address or nearby landmark.');}}>Remove location</Button>}
    </div>
    {coords&&<>
      <input type="hidden" name="latitude" value={coords.latitude}/>
      <input type="hidden" name="longitude" value={coords.longitude}/>
    </>}
    {feedback&&<p className="form-note" role="status">{feedback}</p>}
  </>;
}
function Table({head,children}:{head:string[];children:ReactNode}){return <div className="table-scroll"><table><thead><tr>{head.map(h=><th key={h}>{h}</th>)}</tr></thead><tbody>{children}</tbody></table></div>}

const commonPages:Page[]=['chat','parts','overview','vehicles','bookings','roadside','services','centers','documents','notifications','map','guide'];
function rolePages(role:Role):Set<Page>{return new Set<Page>(role==='dealer'?[...commonPages,'sales','customers','sold','earnings','registration','serviceHub']:commonPages);}
function roleDialogs(role:Role):Set<NonNullable<Dialog>>{return new Set<NonNullable<Dialog>>(role==='dealer'?['intake','registrationEdit','documentUpdate','package','vehicle','sale','customer','center','technician','service','document','mileage','dispatch','bookingUpdate','dealerProfile']:['booking','roadside','consent']);}

function CustomerDashboard({data,user,navigate,open}:{data:Overview;user:User;navigate:(p:Page)=>void;open:(d:Dialog,id?:string)=>void}){
 const upcoming=data.bookings.filter(b=>!['completed','cancelled'].includes(b.status));
 const active=data.requests.filter(r=>!['completed','cancelled'].includes(r.status));
 return <>
   <div className="dashboard-actions">
     <h2>Welcome, {user.full_name}</h2>
     <div className="quick-actions">
       <Button onClick={()=>open('booking')} disabled={!data.vehicles.length}><CalendarDays size={16}/>Book a service</Button>
       <Button variant="muted" onClick={()=>open('roadside')} disabled={!data.vehicles.length}><LifeBuoy size={16}/>Request help</Button>
     </div>
   </div>
   <div className="metrics">
     <div className="metric"><div className="metric-icon"><CarFront size={21}/></div><span>{'My vehicles'}</span><strong>{data.vehicles.length}</strong><small>{'Registered to your account'}</small></div>
     <div className="metric"><div className="metric-icon blue"><CalendarDays size={21}/></div><span>{'My appointments'}</span><strong>{upcoming.length}</strong><small>{'Open bookings'}</small></div>
     <div className="metric"><div className="metric-icon orange"><Wrench size={21}/></div><span>{'Service alerts'}</span><strong>{data.vehicles.filter(v=>['overdue','upcoming'].includes(dueFlag(v))).length}</strong><small>{'Upcoming and overdue'}</small></div>
     <div className="metric"><div className="metric-icon red"><LifeBuoy size={21}/></div><span>{'Roadside help'}</span><strong>{active.length}</strong><small>{'Active requests'}</small></div>
   </div>
   <Pane title="My vehicles" right={<Button variant="muted" onClick={()=>navigate('vehicles')}>{'View my vehicles'}<ArrowRight size={15}/></Button>}>
     {data.vehicles.length?data.vehicles.map(v=><div className="compact-row" key={v.id}><div className="mini-icon"><CarFront size={20}/></div><div className="row-grow"><strong>{v.make} {v.model}</strong><small>{v.registration_number||v.chassis_number} · {v.mileage.toLocaleString()} km</small></div><Badge status={dueFlag(v)}/></div>):<Empty label="No vehicles linked to your account" detail="Contact your dealership to link your purchased vehicle."/>}
   </Pane>
   <div className="overview-columns">
     <Pane title="My appointments" right={<Button variant="muted" onClick={()=>navigate('bookings')}>{'View bookings'}</Button>}>
       {upcoming.length?upcoming.slice(0,5).map(b=><div className="compact-row" key={b.id}><div className="row-grow"><strong>{b.service_type}</strong><small>{b.make} {b.model} · {short(b.confirmed_date||b.requested_date)}</small></div><Badge status={b.status}/></div>):<Empty label="No upcoming appointments"/>}
     </Pane>
     <Pane title="My documents" right={<Button variant="muted" onClick={()=>navigate('documents')}>{'View documents'}</Button>}>
       {data.documents.length?data.documents.slice(0,5).map(d=><div className="compact-row" key={d.id}><div className="mini-icon"><FileText size={17}/></div><div className="row-grow"><strong>{d.document_type}</strong><small>{d.make} {d.model} · {short(d.expires_on)}</small></div></div>):<Empty label="No documents on file"/>}
     </Pane>
   </div>
   <Pane title="Helpful services"><div className="link-grid">
     <button onClick={()=>navigate('services')}><Wrench/><span>{'Service booklet'}</span><ChevronRight size={16}/></button>
     <button onClick={()=>navigate('map')}><MapPin/><span>{'Find a workshop'}</span><ChevronRight size={16}/></button>
     <button onClick={()=>navigate('roadside')}><LifeBuoy/><span>{'Roadside help'}</span><ChevronRight size={16}/></button>
   </div></Pane>
 </>;
}

function SignIn({onLogin,initialRole}:{onLogin:(u:User)=>void;initialRole:Role}){
  const [error,setError]=useState('');const [busy,setBusy]=useState(false);
  const [role,setRole]=useState<Role>(initialRole);
  const changeRole=(next:Role)=>{setRole(next);setError('')};
  async function submit(e:FormEvent<HTMLFormElement>){e.preventDefault();setBusy(true);setError('');const f=new FormData(e.currentTarget);
    try{const r=await post<{user:User}>('/auth/login',{email:f.get('email'),password:f.get('password'),role});const session=await loadMe();if(session.user.id!==r.user.id||session.user.role!==role)throw new Error('Session could not be verified. Please sign in again.');onLogin(session.user)}catch(err){setError((err as Error).message)}finally{setBusy(false)}
  }
  return <main className="sign-in">
    <div className="login-form-card">
      <BrandLogo placement="login"/>
      <h1>Sign in to FleetTrack BD</h1>
      <div className="role-switch" role="group" aria-label="Account type"><button type="button" className={role==='dealer'?'selected':''} aria-pressed={role==='dealer'} onClick={()=>changeRole('dealer')}><ShieldCheck size={19}/><span>{"Dealer"}</span></button><button type="button" className={role==='customer'?'selected':''} aria-pressed={role==='customer'} onClick={()=>changeRole('customer')}><CarFront size={19}/><span>{"Customer"}</span></button></div>
      <p className="role-helper">{role==='dealer'?'Manage stock, sales and service operations.':'Access your vehicles, bookings and roadside help.'}</p>
      <form key={role} onSubmit={submit} className="stack gap-lg">
        <Field name="email" label="Email address" type="email" required placeholder="you@example.com"/>
        <Field name="password" label="Password" type="password" required placeholder="Enter your password"/>
        {error&&<p className="form-error" role="alert">{error}</p>}
        <Button type="submit" disabled={busy}>{busy?'Signing in…':'Sign in'}<ArrowRight size={17}/></Button>
      </form>
    </div>
  </main>;
}

export default function App(){
 const [user,setUser]=useState<User|null>(null);
 const [checking,setChecking]=useState(true);
 const [loginRole,setLoginRole]=useState<Role>('dealer');
 function accept(user:User){bindAccount(user);setUser(user);}
 function clear(role:Role){bindAccount(null);setUser(null);setLoginRole(role);}
 useEffect(()=>{
   let active=true;
   bindAccount(null);
   loadMe().then(x=>{if(active)accept(x.user)}).catch(()=>{}).finally(()=>{if(active)setChecking(false)});
   return()=>{active=false};
 },[]);
 useEffect(()=>{
   const ended=()=>clear(user?.role??'dealer');
   window.addEventListener('fleettrack-session-ended',ended);
   return()=>window.removeEventListener('fleettrack-session-ended',ended);
 },[user?.id,user?.role]);
 if(checking)return <div className="boot">{"Loading FleetTrack BD…"}</div>;
 if(!user)return <SignIn key={loginRole} initialRole={loginRole} onLogin={accept}/>;
 return <Workspace key={user.id+':'+user.role} user={user} onLogout={clear} onProfileChange={accept}/>;
}

function Workspace({user,onLogout,onProfileChange}:{user:User;onLogout:(role:Role)=>void;onProfileChange:(user:User)=>void}){
 const [data,setData]=useState<Overview>(blank);
 const mounted=useRef(true);
 const [page,setPage]=useState<Page>('overview'),[dialog,setDialog]=useState<Dialog>(null),[selected,setSelected]=useState<string>('');
 const [error,setError]=useState(''),[flash,setFlash]=useState(''),[loading,setLoading]=useState(false),[busy,setBusy]=useState(false),[nav,setNav]=useState(false);
 const [syncError,setSyncError]=useState('');
 const refreshAttempt=useRef(0);
 const [vehicleCategory,setVehicleCategory]=useState<VehicleCategory|null>(null);
 const [vehicleFilter,setVehicleFilter]=useState<VehicleCategory|'all'>('all');
 const [connection,setConnection]=useState<'connecting'|'connected'|'offline'>('connecting');
 const [lastSynced,setLastSynced]=useState<Date|null>(null);
 async function refresh(){const attempt=++refreshAttempt.current;setLoading(true);try{
   const overview=await loadOverview();
   if(!mounted.current||attempt!==refreshAttempt.current)return;
   if(overview.account?.id!==user.id||overview.account?.role!==user.role){onLogout(user.role);return;}
   setData(overview);setLastSynced(new Date());setSyncError('');
 }catch(e){if(mounted.current&&attempt===refreshAttempt.current)setSyncError((e as Error).message)}
 finally{if(mounted.current&&attempt===refreshAttempt.current)setLoading(false)}}
 const allowedPages=rolePages(user.role);
 const allowedDialogs=roleDialogs(user.role);
 useEffect(()=>{mounted.current=true;void refresh();setConnection('connecting');let socket:Socket|undefined;
  try{socket=io(base||window.location.origin,{withCredentials:true,path:'/socket.io'});
    socket.on('connect',()=>{setConnection('connected');void refresh()});
    socket.on('disconnect',()=>setConnection('offline'));
    socket.on('connect_error',()=>setConnection('offline'));
    socket.on('records:changed',()=>void refresh());
  }catch{setConnection('offline')}
  const fallback=window.setInterval(()=>void refresh(),60000);
  return()=>{mounted.current=false;socket?.disconnect();window.clearInterval(fallback)};
 },[user?.id]);
 function navigate(p:Page){if(!allowedPages.has(p))return;setPage(p);setNav(false);setDialog(null)}
 function open(d:Dialog,id=''){if(d&&!allowedDialogs.has(d))return;if(d==='dispatch'){const r=data.requests.find(x=>x.id===id);setDispatchStatus(r?(nextRoadside[r.status]||r.status):'accepted');}if(d==='technician')setAddMobileTeam(page==='roadside');setSelected(id);if(d==='vehicle')setVehicleCategory(null);setError('');setDialog(d)}
 function registerVehicle(category:VehicleCategory){open('vehicle');setVehicleCategory(category);}
 async function perform(fn:()=>Promise<unknown>,success:string){setBusy(true);setError('');try{await fn();setDialog(null);setFlash(success);await refresh();setTimeout(()=>setFlash(''),4800)}catch(e){setError((e as Error).message)}finally{setBusy(false)}}
 async function signOut(){
   if(busy)return;
   setBusy(true);
   try{await api('/auth/logout',{method:'POST'});if(mounted.current)onLogout(user.role);}
   catch(e){setError((e as Error).message);}
   finally{setBusy(false);}
 }
 const dealer=user.role==='dealer';
 const unread=data.notifications.filter(n=>!n.is_read).length;
 const pendingRequests=data.requests.filter(r=>r.status==='pending').length;
 const pendingBookings=data.bookings.filter(b=>b.status==='pending').length;
 const alerts=data.vehicles.filter(v=>['overdue','upcoming'].includes(dueFlag(v))).length;
 const activeRequests=data.requests.filter(r=>!['completed','cancelled'].includes(r.status));
 const roadsideVehicles=data.vehicles.filter(v=>!activeRequests.some(r=>r.vehicle_id===v.id));
 const now=bangladeshDate();
 const selectedVehicle=data.vehicles.find(v=>v.id===selected);
 const visibleVehicles=vehicleFilter==='all'?data.vehicles:data.vehicles.filter(v=>v.category===vehicleFilter);
 async function toggleMissing(v:Vehicle){const next=!v.reported_missing;if(!window.confirm(next?`Report ${v.make} ${v.model} missing? This does NOT contact police or activate a GPS tracker.`:`Clear missing-vehicle report for ${v.make} ${v.model}?`))return;await perform(()=>patch(`/vehicles/${v.id}/missing`,{reported_missing:next}),next?'Missing-vehicle report recorded':'Report cleared');}
 const selectedRoadside=data.requests.find(r=>r.id===selected);
 const [dispatchStatus,setDispatchStatus]=useState('accepted');
 const [addMobileTeam,setAddMobileTeam]=useState(false);
 const [teamCategory,setTeamCategory]=useState<VehicleCategory>('Motorcycle');
 const roadsideVehicle=data.vehicles.find(v=>v.id===selectedRoadside?.vehicle_id);
 const selectedBooking=data.bookings.find(b=>b.id===selected);
 const selectedDocument=data.documents.find(d=>d.id===selected);
 const vehicleOptions=opt(data.vehicles.map(v=>({id:v.id,label:`${v.make} ${v.model} · ${v.chassis_number}`})));
 const customerOptions=opt(data.customers.map(c=>({id:c.id,label:`${c.full_name} · ${c.phone}`})));
 const centerOptions=opt(data.centers.map(c=>({id:c.id,label:c.name})));
 const availableTechs=data.technicians.filter(t=>t.enabled&&(t.mobile_team||t.id===selectedRoadside?.technician_id)&&(!t.busy||t.id===selectedRoadside?.technician_id)&&(!roadsideVehicle||t.categories.includes(roadsideVehicle.category)));
 const responseTeams=data.technicians.filter(t=>t.mobile_team);
 const selectedResponseTeams=responseTeams.filter(t=>t.categories.includes(teamCategory));
 const dispatchNeedsTeam=dialog==='dispatch'&&['assigned','on_the_way','arrived'].includes(dispatchStatus);
 const bookingVehicle=data.vehicles.find(v=>v.id===selectedBooking?.vehicle_id);
 const availableMechanics=data.technicians.filter(t=>t.enabled&&(!t.mobile_team||t.id===selectedBooking?.technician_id)&&t.center_id===selectedBooking?.center_id&&(!t.busy||t.id===selectedBooking?.technician_id)&&(!bookingVehicle||t.categories.includes(bookingVehicle.category)));
 const pageVisuals: Record<Page, {icon: ReactNode; description: string}> = {
  chat:{icon:<MessageCircle size={22}/>,description:'Direct messages between customers and the dealership.'},
  parts:{icon:<Package size={22}/>,description:dealer?'Manage spare parts, stock and delivery orders.':'Browse, order or preorder spare parts for your vehicle.'},
  overview: {icon:<LayoutDashboard size={22}/>, description: 'Your fleet and service operations at a glance.'},
  vehicles: {icon:<CarFront size={22}/>, description: dealer?'Organize, inspect and manage every vehicle in your inventory.':'View your owned vehicles and their latest records.'},
  sales: {icon:<ClipboardList size={22}/>, description: 'Record purchases, ownership handovers and invoices.'},
  customers: {icon:<Users size={22}/>, description: 'Keep customer details and vehicle relationships organized.'},
  bookings: {icon:<CalendarDays size={22}/>, description: dealer?'Review service appointments and update workshop progress.':'Schedule and follow your vehicle service appointments.'},
  roadside: {icon:<LifeBuoy size={22}/>, description: dealer?'Coordinate roadside jobs and technician dispatch.':'Request help and follow your roadside assistance status.'},
  services: {icon:<Wrench size={22}/>, description: 'Review completed work, maintenance and service history.'},
  centers: {icon:<MapPin size={22}/>, description: dealer?'Manage workshop locations and available services.':'Find registered service centers and workshop details.'},
  documents: {icon:<FileText size={22}/>, description: 'Track insurance, registrations and document expiry.'},
  notifications: {icon:<Bell size={22}/>, description: 'Keep up with important account and service updates.'},
  map: {icon:<MapPin size={22}/>, description: 'Explore verified service center locations and shared assistance pins.'},
  sold: {icon:<CarFront size={22}/>,description:'Review sold vehicles by category and buyer.'},
  earnings:{icon:<Activity size={22}/>,description:'Recorded sales and completed service charges.'},
  registration:{icon:<ClipboardList size={22}/>,description:'Manage recorded registration numbers and documents.'},
  serviceHub:{icon:<Wrench size={22}/>,description:'Manage every after-sales service from one place.'},
  guide: {icon:<CircleHelp size={22}/>, description: 'Learn how to use your workspace, step by step.'}
 };
 const title:Record<Page,string>={chat:'Messages',parts:dealer?'Parts & orders':'Spare parts shop',overview:dealer?'Overview':'My dashboard',vehicles:dealer?'Vehicle inventory':'My vehicles',sales:'Sales & handovers',customers:'Customers',bookings:'Service bookings',roadside:'Roadside assistance',services:'Service history',centers:'Service centers',documents:'Documents & expiry',notifications:'Notifications',map:dealer?'Fleet tracking map':'My vehicle locations',guide:'User Guide',sold:'Sold vehicles',earnings:'Earnings & revenue',registration:'Registration management',serviceHub:'Service management'};
 const pages:{key:Page;label:string;icon:ReactNode;flag?:number}[] = dealer?[
   {key:'overview',label:'Overview',icon:<LayoutDashboard size={18}/>},
   {key:'vehicles',label:'Vehicle inventory',icon:<CarFront size={18}/>},
   {key:'sales',label:'Sales & ownership',icon:<ClipboardList size={18}/>},
   {key:'sold',label:'Sold vehicles',icon:<CheckCircle2 size={18}/>},
   {key:'earnings',label:'Earnings & revenue',icon:<Activity size={18}/>},
   {key:'registration',label:'Registration management',icon:<FileText size={18}/>},
   {key:'customers',label:'Customers',icon:<Users size={18}/>},
   {key:'serviceHub',label:'Service management',icon:<Wrench size={18}/>},
   {key:'bookings',label:'Service bookings',icon:<CalendarDays size={18}/>,flag:pendingBookings},
   {key:'roadside',label:'Roadside dispatch',icon:<LifeBuoy size={18}/>,flag:pendingRequests},
   {key:'services',label:'Service history',icon:<Wrench size={18}/>},
   {key:'centers',label:'Service centers',icon:<MapPin size={18}/>},
   {key:'documents',label:'Documents',icon:<FileText size={18}/>},
   {key:'map',label:'Fleet tracking map',icon:<MapPin size={18}/>},
   {key:'chat',label:'Messages',icon:<MessageCircle size={18}/>},
   {key:'parts',label:dealer?'Parts & orders':'Spare parts shop',icon:<Package size={18}/>},
   {key:'guide',label:'User Guide',icon:<CircleHelp size={18}/>}]:[
   {key:'overview',label:'My dashboard',icon:<LayoutDashboard size={18}/>},
   {key:'vehicles',label:'My vehicles',icon:<CarFront size={18}/>},
   {key:'bookings',label:'Book a service',icon:<CalendarDays size={18}/>},
   {key:'roadside',label:'Roadside help',icon:<LifeBuoy size={18}/>},
   {key:'services',label:'Service booklet',icon:<Wrench size={18}/>},
   {key:'documents',label:'My documents',icon:<FileText size={18}/>},
   {key:'centers',label:'Service centers',icon:<MapPin size={18}/>},
   {key:'map',label:'My vehicle locations',icon:<MapPin size={18}/>},
   {key:'chat',label:'Messages',icon:<MessageCircle size={18}/>},
   {key:'parts',label:dealer?'Parts & orders':'Spare parts shop',icon:<Package size={18}/>},
   {key:'guide',label:'User Guide',icon:<CircleHelp size={18}/>}
  ];
 async function submitForm(e:FormEvent<HTMLFormElement>){e.preventDefault();if(!dialog||!allowedDialogs.has(dialog))return;const f=new FormData(e.currentTarget);
  const s=(k:string)=>String(f.get(k)||'').trim(),n=(k:string)=>s(k)===''?null:Number(s(k));
  switch(dialog){
   case 'dealerProfile':return perform(async()=>{
    const {user}=await patch<{user:User}>('/me/profile',{full_name:s('full_name')});
    onProfileChange(user);
   },'Dealer display name updated');
   case 'customer':return perform(()=>post('/customers',{full_name:s('full_name'),email:s('email'),phone:s('phone'),password:s('password')}),'Customer account created');
   case 'vehicle':return perform(()=>post('/vehicles',{gps_device_id:s('gps_device_id'),make:s('make'),model:s('model'),category:s('category'),year:n('year')||undefined,registration_number:s('registration_number'),chassis_number:s('chassis_number'),engine_number:s('engine_number'),mileage:n('mileage')||0,service_interval_km:n('service_interval_km'),service_interval_months:n('service_interval_months'),cleaning_interval_days:n('cleaning_interval_days'),last_service_date:s('last_service_date')||null,last_service_mileage:n('last_service_mileage')??undefined}),'Vehicle added to inventory');
   case 'sale':return perform(()=>post(`/vehicles/${s('vehicle_id')}/sale`,{customer_id:s('customer_id'),invoice_number:s('invoice_number'),sale_price:n('sale_price'),sold_at:s('sold_at'),delivered_at:s('delivered_at')||null}),'Vehicle sold and assigned to customer');
   case 'center':return perform(()=>post('/centers',{name:s('name'),address:s('address'),phone:s('phone'),opening_hours:s('opening_hours'),latitude:n('latitude')??undefined,longitude:n('longitude')??undefined}),'Service center created');
   case 'package':return perform(()=>post('/packages',{center_id:s('center_id'),name:s('name'),category:s('category'),labour_cost:n('labour_cost')||0,parts_estimate:n('parts_estimate')||0}),'Service package saved');
   case 'technician':{
    const categories=f.getAll('categories').map(String);
    if(!categories.length){setError('Select at least one supported vehicle category.');return;}
    return perform(()=>post('/technicians',{
     name:s('name'),phone:s('phone'),center_id:s('center_id'),categories,
     specialty:s('specialty')||(addMobileTeam?'Roadside assistance':'General maintenance'),mobile_team:addMobileTeam
    }),addMobileTeam?'Response team added':'Mechanic added');
   }
   case 'booking':return perform(()=>post('/bookings',{vehicle_id:s('vehicle_id'),center_id:s('center_id'),service_type:s('service_type'),requested_date:s('requested_date'),requested_mileage:n('requested_mileage'),notes:s('notes')}),'Service booking requested');
   case 'intake':return perform(()=>post('/workshop/intake',{vehicle_id:s('vehicle_id'),center_id:s('center_id'),service_type:s('service_type'),notes:s('notes'),intake_mileage:n('intake_mileage')}),'Vehicle checked in');
   case 'bookingUpdate':return perform(()=>patch(`/bookings/${selected}`,{status:s('status'),confirmed_date:s('confirmed_date')||null,final_charge:n('final_charge'),notes:s('notes'),technician_id:s('technician_id')||null,check_in:f.get('check_in')==='on',...(n('intake_mileage')===null?{}:{intake_mileage:n('intake_mileage')}),quality_checked:f.get('quality_checked')==='on'}),'Workshop job updated');
   case 'roadside':{
    const latitude=n('latitude'),longitude=n('longitude');
    const location=latitude!==null&&longitude!==null?{latitude,longitude}:{};
    return perform(()=>post('/roadside',{
     vehicle_id:s('vehicle_id'),problem:s('problem'),details:s('details'),address:s('address'),callback_phone:s('callback_phone'),...location
    }),'Roadside request sent to dealership');
   }
   case 'dispatch':return perform(()=>patch(`/roadside/${selected}`,{status:dispatchStatus,technician_id:['pending','accepted','cancelled'].includes(dispatchStatus)?null:s('technician_id')||selectedRoadside?.technician_id||null,eta_minutes:n('eta_minutes'),estimated_charge:n('estimated_charge'),service_performed:s('service_performed'),resolution_notes:s('resolution_notes'),labour_cost:n('labour_cost')||0,parts_cost:n('parts_cost')||0,travel_cost:n('travel_cost')||0}),'Roadside request updated');
   case 'service':return perform(()=>post('/services',{vehicle_id:s('vehicle_id'),completed_on:s('completed_on'),mileage:n('mileage'),service_type:s('service_type'),center_id:s('center_id')||undefined,cost:n('cost')||0,notes:s('notes')}),'Service record saved');
   case 'document':return perform(()=>post('/documents',{vehicle_id:s('vehicle_id'),document_type:s('document_type'),reference_number:s('reference_number'),expires_on:s('expires_on')||null,notes:s('notes')}),'Document saved');
   case 'documentUpdate':return perform(()=>patch(`/documents/${selected}`,{reference_number:s('reference_number'),expires_on:s('expires_on')||null,notes:s('notes')}),'Document renewal saved');
   case 'registrationEdit':return perform(()=>patch(`/vehicles/${selected}/registration`,{registration_number:s('registration_number')}),'Registration number saved');
   case 'mileage':return perform(()=>patch(`/vehicles/${selected}/mileage`,{mileage:n('mileage')}),'Odometer updated');
   case 'consent':return perform(()=>patch(`/vehicles/${selected}/consent`,{consent:s('consent')==='true'}),'Owner GPS consent preference updated');
  }
 }
 return <div className="app ft-themed-app" data-page={page} data-role={user.role}>
   {nav&&<button className="mobile-scrim" aria-label="Close navigation" onClick={()=>setNav(false)}/>}
   <aside className={'sidebar '+(nav?'shown':'')}>

     <div className="brand ft-sidebar-brand"><BrandLogo placement="sidebar"/></div>
     <div className="sidebar-divider"/>
     <nav className="nav-links">{pages.map(x=><button key={x.key} aria-current={page===x.key?"page":undefined} className={page===x.key?'on':''} onClick={()=>navigate(x.key)}>{x.icon}<span>{x.label}</span>{!!x.flag&&<em>{x.flag}</em>}</button>)}</nav>
     <div className="sidebar-bottom">
       <button onClick={()=>void signOut()} disabled={busy}><LogOut size={17}/>Sign out</button>
     </div>
   </aside>
   <div className="body">
     <AmbientParallax/>
     <div className="topbar"><div className="topbar-start"><button className="mobile-menu" onClick={()=>setNav(true)} aria-label="Open menu"><Menu size={22}/></button><div className="ft-topbar-brand"><BrandLogo placement="topbar"/></div><div className="ft-page-title"><span className="ft-topbar-page-icon" aria-hidden="true">{pageVisuals[page].icon}</span><div><h1>{title[page]}</h1></div></div></div><div className="topbar-actions"><div className={'live-pill '+connection} title={connection==='connected'?'Real-time notifications connected':`Real-time channel ${connection}`}><span className="live-indicator"/>{connection==='connected'?'Live sync':connection==='connecting'?'Connecting':'Reconnecting'}</div><button className="sync-button" onClick={()=>void refresh()} disabled={loading} aria-label="Refresh records" title={lastSynced?`Last synced ${lastSynced.toLocaleTimeString()}`:'Refresh records'}><RefreshCcw size={16}/></button>{dealer
       ? <button type="button" className="dealer-profile-trigger" aria-label="Edit dealer profile" title="Edit dealer profile" onClick={()=>open('dealerProfile')}>
           <span className="user-chip">{user.full_name.charAt(0).toUpperCase()}</span>
           <span className="greeting">{user.full_name}</span><Pencil size={13} aria-hidden="true"/>
         </button>
       : <><span className="user-chip">{user.full_name.charAt(0).toUpperCase()}</span><span className="greeting">{user.full_name}</span></>}<button className="alert-trigger" onClick={()=>navigate('notifications')} title="Notifications"><Bell size={19}/>{unread>0&&<b>{unread}</b>}</button></div></div>
     <main className="content content-enter" key={page}>
       {error&&!dialog&&<div className="error-notice"><AlertTriangle size={17}/>{error}<button onClick={()=>setError('')}><X size={16}/></button></div>}
       {syncError&&<div className="error-notice" role="alert"><AlertTriangle size={17}/>{syncError}<Button variant="muted" onClick={()=>void refresh()} disabled={loading}>Retry</Button></div>}
       {flash&&<div className="success-notice"><CheckCircle2 size={18}/>{flash}</div>}
       {loading&&<div className="sync-caption">{"Synchronizing records…"}</div>}
       {page!=='overview'&&<section className="ft-page-banner" aria-labelledby="ft-page-banner-title">
         <div className="ft-page-banner__icon" aria-hidden="true">{pageVisuals[page].icon}</div>
         <div className="ft-page-banner__copy">
           <h2 id="ft-page-banner-title">{title[page]}</h2><p>{pageVisuals[page].description}</p></div>
         <span className="ft-page-banner__decoration" aria-hidden="true"><CarFront size={34}/></span>
       </section>}
       {page!=='overview'&&page!=='vehicles'&&page!=='guide'&&page!=='sold'&&page!=='earnings'&&page!=='registration'&&page!=='serviceHub'&&page!=='chat'&&page!=='parts'&&
         <PageJourney page={page} data={data} dealer={dealer}
           onNavigate={destination=>navigate(destination)}
           onCreate={action=>open(action)}/>}
       {dealer&&(page==='sold'||page==='earnings'||page==='registration'||page==='serviceHub')&&<DealerBusiness page={page} data={data} onNavigate={navigate} onRegistration={id=>open('registrationEdit',id)} onAddDocument={()=>open('document')} onSale={()=>open('sale')}/>}
       {page==='guide'&&<UserGuide dealer={dealer} onNavigate={destination=>{navigate(destination);window.scrollTo(0,0);}}/>}
       {page==='overview'&&!dealer&&<CustomerDashboard data={data} user={user} navigate={navigate} open={open}/>}
       {page==='overview'&&dealer&&<>
         <div className="dashboard-actions">
           <h2>Welcome, {user.full_name}</h2>
           <div className="quick-actions">
             <Button variant="muted" onClick={()=>open('sale')}>Record sale</Button>
             <Button onClick={()=>open('vehicle')}><Plus size={16}/>Add vehicle</Button>
           </div>
         </div>
         {dealer&&<DealerQuickView data={data} onNavigate={navigate}/>}
         <div className="metrics">
           <div className="metric"><div className="metric-icon"><CarFront size={21}/></div><span>{dealer?'Total vehicles':'My vehicles'}</span><strong>{data.vehicles.length}</strong><small>{data.vehicles.filter(v=>v.status==='sold').length} sold</small></div>
           <div className="metric"><div className="metric-icon blue"><CalendarDays size={21}/></div><span>{"Service bookings"}</span><strong>{data.bookings.length}</strong><small>{pendingBookings} pending</small></div>
           <div className="metric"><div className="metric-icon orange"><Wrench size={21}/></div><span>{"Service alerts"}</span><strong>{alerts}</strong><small>{"Upcoming and overdue"}</small></div>
           <div className="metric"><div className="metric-icon red"><LifeBuoy size={21}/></div><span>{"Roadside requests"}</span><strong>{activeRequests.length}</strong><small>{pendingRequests} waiting for review</small></div>
         </div>
         <div className="overview-columns">
           <Pane title="Vehicles requiring attention" right={<button className="text-action" onClick={()=>navigate('vehicles')}>{"View fleet "}<ArrowRight size={15}/></button>}>
             {data.vehicles.filter(v=>['overdue','upcoming'].includes(dueFlag(v))).slice(0,5).map(v=><div className="compact-row" key={v.id}><div className="mini-icon"><CarFront size={18}/></div><div className="row-grow"><strong>{v.make} {v.model}</strong><small>{v.registration_number||v.chassis_number} · {v.mileage.toLocaleString()} km</small></div><Badge status={dueFlag(v)}/></div>)}
             {!alerts&&<Empty label="No services due" detail="All scheduled services are up to date."/>}
           </Pane>
           <Pane title="Recent roadside requests" right={<button className="text-action" onClick={()=>navigate('roadside')}>{"View requests "}<ArrowRight size={15}/></button>}>
             {data.requests.slice(0,5).map(r=><div className="compact-row" key={r.id}><div className="mini-icon coral"><LifeBuoy size={17}/></div><div className="row-grow"><strong>{r.problem}</strong><small>{r.make} {r.model} · {r.address||'Shared map pin'}</small></div><Badge status={r.status}/></div>)}
             {!data.requests.length&&<Empty label="No roadside requests" detail="Customer requests will appear here."/>}
           </Pane>
         </div>
       </>}
       {page==='vehicles'&&<>
         {dealer&&<VehicleTypePicker vehicles={data.vehicles} dealer={true} active={vehicleFilter} onChoose={registerVehicle}/>}
         {dealer&&<div className="ft-vehicle-filter" aria-label="Filter vehicle records">
           <span className="ft-vehicle-filter__label">{"Filter saved records"}</span>
           <button type="button" aria-pressed={vehicleFilter==='all'} onClick={()=>setVehicleFilter('all')}>{"All"} ({data.vehicles.length})</button>
           {vehicleCategories.map(type=><button type="button" key={type.id} aria-pressed={vehicleFilter===type.id}
             onClick={()=>setVehicleFilter(type.id)}>{type.id} ({data.vehicles.filter(v=>v.category===type.id).length})</button>)}
         </div>}
         <Pane title={dealer?'Vehicle inventory':'Vehicles registered to you'} sub="Records stored in PostgreSQL" right={dealer&&<Button onClick={()=>open('vehicle')}><Plus size={15}/>{" Add vehicle"}</Button>}>
         {visibleVehicles.length?<Table head={['Vehicle','Registration','Odometer','Service due','Status','Action']}>
           {visibleVehicles.map(v=><tr key={v.id}><td><strong>{v.make} {v.model}</strong><small>{v.category} · {v.year||'Year unspecified'}<br/>VIN {v.chassis_number}</small></td><td>{v.registration_number||'Not registered'}</td><td>{v.mileage.toLocaleString()} km</td><td><Badge status={dueFlag(v)}/><small>{v.next_service_date?`Date ${short(v.next_service_date)}`:v.next_service_mileage?`${v.next_service_mileage} km`:'Set schedule'}</small></td><td><Badge status={v.status}/>{v.reported_missing&&<small className="missing-flag">{"Reported missing"}</small>}</td><td><div className="action-cluster">{dealer?<Button variant="muted" onClick={()=>open('mileage',v.id)}>{"Update mileage"}</Button>:<Button variant="muted" onClick={()=>open('consent',v.id)}>{"GPS consent"}</Button>}<Button variant={v.reported_missing?'danger':'muted'} onClick={()=>toggleMissing(v)}>{v.reported_missing?'Clear report':'Report missing'}</Button></div></td></tr>)}
         </Table>:<Empty label={vehicleFilter==='all'?'No vehicles registered yet':`No ${vehicleFilter.toLowerCase()} records yet`} detail={dealer?'Choose a vehicle type above to register your first vehicle.':'No vehicles found.'}/>}
       </Pane><VehicleCheckins vehicles={visibleVehicles} checkins={data.checkins??[]} dealer={dealer} refresh={refresh}/></>}
       {page==='sales'&&dealer&&<Pane title="Sales & ownership history" sub="Every sale links a stock vehicle with a registered customer" right={<Button onClick={()=>open('sale')}><Plus size={15}/>{" Record sale"}</Button>}>
         {data.sales.length?<Table head={['Vehicle','Owner','Invoice','Sale date','Amount']}>
           {data.sales.map(s=><tr key={s.id}><td><strong>{s.make} {s.model}</strong></td><td>{s.customer_name}</td><td>{s.invoice_number}</td><td>{short(s.sold_at)}</td><td><strong>{money(s.sale_price)}</strong></td></tr>)}
         </Table>:<Empty label="No sales recorded"/>}
       </Pane>}
       {page==='customers'&&dealer&&<Pane title="Customer accounts" sub="Registered owners with their own secure login" right={<Button onClick={()=>open('customer')}><Plus size={15}/>{" Add customer"}</Button>}>
         {data.customers.length?<Table head={['Customer','Email','Phone','Vehicles']}>
           {data.customers.map(c=><tr key={c.id}><td><strong>{c.full_name}</strong></td><td>{c.email}</td><td>{c.phone}</td><td>{data.vehicles.filter(v=>v.customer_id===c.id).length}</td></tr>)}
         </Table>:<Empty/>}
       </Pane>}
       {page==='bookings'&&<>
         {dealer&&<Pane title="Workshop mechanic team" sub="Availability includes workshop jobs and roadside assignments" right={<Button onClick={()=>open('technician')}><Plus size={15}/>{'Add mechanic'}</Button>}>
           <div className="metrics"><div className="metric"><span>{'Mechanics'}</span><strong>{data.technicians.filter(m=>!m.mobile_team).length}</strong></div><div className="metric"><span>{'Available'}</span><strong>{data.technicians.filter(m=>!m.mobile_team&&m.enabled&&!m.busy).length}</strong></div><div className="metric"><span>{'Busy'}</span><strong>{data.technicians.filter(m=>!m.mobile_team&&m.busy).length}</strong></div></div>
           <div className="team-grid">{data.technicians.filter(m=>!m.mobile_team).map(m=><div className="team-card" key={m.id}><span className={'state-dot '+(m.busy?'busy':'available')}/><strong>{m.name}</strong><small>{m.specialty||'General maintenance'} · {m.center_name}</small><small>{m.categories.map(c=>c).join(', ')}</small><small>{'Phone'}: {m.phone||'—'}</small><Badge status={!m.enabled?'cancelled':m.busy?'in_progress':'scheduled'}/><small>{!m.enabled?'Unavailable':m.busy?'Busy':'Available'}</small>{data.bookings.filter(b=>b.technician_id===m.id&&!['completed','cancelled'].includes(b.status)).map(b=><small key={b.id}>{b.make} {b.model} · {b.service_type}</small>)}</div>)}</div>
         </Pane>}
         <Pane title={dealer?'Workshop job cards':'My service appointments'} sub={dealer?'Check in, assign a mechanic, start work and complete the quality check':'Follow the progress of your service request'} right={dealer?<Button onClick={()=>open('intake')}><Plus size={15}/>{'Check in vehicle'}</Button>:<Button onClick={()=>open('booking')}><Plus size={15}/>{'Book service'}</Button>}>
           {data.bookings.length?<Table head={['Vehicle','Workshop','Appointment','Mechanic','Progress','Charge','Action']}>
             {data.bookings.map(b=><tr key={b.id}><td><strong>{b.make} {b.model}</strong><small>{b.service_type}</small></td><td>{b.center_name}</td><td>{short(b.confirmed_date||b.requested_date)}{b.checked_in_at&&<small>{'Checked in'}</small>}{b.requested_mileage!=null&&<small>{'Reported mileage'}: {b.requested_mileage.toLocaleString()} km</small>}{b.intake_mileage!=null&&<small>{'Intake mileage'}: {b.intake_mileage.toLocaleString()} km</small>}</td><td>{b.technician_name||'Not assigned'}</td><td><Badge status={b.status}/>{b.finished_at&&<small>{'Finished'} · {short(b.finished_at)}</small>}{b.quality_checked&&<small>{'Quality checked'}</small>}</td><td>{b.final_charge==null?'—':money(b.final_charge)}</td><td>{dealer&&nextBooking[b.status]?<Button variant="muted" onClick={()=>open('bookingUpdate',b.id)}>{'Manage job'}</Button>:'—'}</td></tr>)}
           </Table>:<Empty label="No service appointments yet"/>}
         </Pane>
       </>}
       {page==='roadside'&&<>
         <div className="page-intro slim"><div><p className="eyebrow">{"ASSISTANCE DESK"}</p><h2>{dealer?'Roadside dispatch':'Request roadside support'}</h2><p>{dealer?'Assign an available mobile team and update the owner at each stage.':'Share your location or type a nearby landmark to request support.'}</p></div>{!dealer&&<Button variant="danger" onClick={()=>open('roadside')}><LifeBuoy size={16}/>{" Request help"}</Button>}</div>
         <Pane title={dealer?'Emergency request queue':'My emergency requests'} sub="Status history and customer notifications are saved to the database">
           {data.requests.length?<div className="request-grid">{data.requests.map(r=>{
             const phone=dialablePhone(r.technician_phone);
             const next=nextRoadside[r.status];
             return <div className="case-card" key={r.id}>
             <div className="case-header"><div><span className="case-id">CASE {r.id.slice(0,8).toUpperCase()}</span><h3>{r.problem}</h3></div><Badge status={r.status}/></div>
             <p className="case-vehicle"><CarFront size={15}/>{r.make} {r.model}</p><p className="case-address"><MapPin size={15}/>{r.address||'GPS location shared'}</p>
             {r.details&&<p>{r.details}</p>}
             {dealer&&next&&<RoadsideCustomerContact request={r}/>}
             <div className="case-meta"><div><small>{"Assigned team"}</small><strong>{r.technician_name||'Awaiting assignment'}</strong></div><div><small>{"Confirmed ETA"}</small><strong>{r.eta_minutes?`${r.eta_minutes} minutes`:'Not confirmed'}</strong></div></div>
             <div className="case-foot">
               <span>Submitted {short(r.created_at)}</span>
               {dealer&&next
                 ? <Button onClick={()=>open('dispatch',r.id)} variant="muted">
                     {r.status==='pending'?'Review request':r.status==='accepted'?'Assign rescue team':'Manage'}<ChevronRight size={15}/>
                   </Button>
                 : !dealer&&next&&phone&&<a href={'tel:'+phone} className="text-action">Call team <ArrowRight size={15}/></a>}
             </div>
             {r.latitude!=null&&r.longitude!=null&&<a className="case-maplink" target="_blank" rel="noreferrer" href={`https://www.google.com/maps/search/?api=1&query=${r.latitude},${r.longitude}`}>{"Open customer-shared map pin "}<ArrowRight size={14}/></a>}
           </div>})}</div>:<Empty label="No roadside cases" detail={dealer?'Requests will appear after an owner submits one.':'Use Request help to start a new case.'}/>}
         </Pane>
         {dealer&&<Pane title="Roadside response teams" sub="Browse available teams and choose who to assign." right={<Button onClick={()=>open('technician')}><Plus size={15}/>Add response team</Button>}>
           <div className="ft-vehicle-filter" role="group" aria-label="Response team vehicle category">
             {vehicleCategories.map(({id})=>{
               const count=responseTeams.filter(team=>team.categories.includes(id)).length;
               return <button key={id} type="button" aria-pressed={teamCategory===id} onClick={()=>setTeamCategory(id)}>
                 {id} ({count})
               </button>;
             })}
           </div>
           {selectedResponseTeams.length
             ? <div className="team-grid">{selectedResponseTeams.map(team=><div className="team-card" key={team.id}>
                 <strong>{team.name}</strong>
                 <small>{team.center_name}</small>
                 <Badge status={team.enabled?(team.busy?'busy':'available'):'unavailable'}/>
                 <small>{team.categories.join(' · ')}</small>
               </div>)}</div>
             : <Empty label={`No ${teamCategory} response teams`} detail="Add a team and select the vehicle categories it covers."/>}
         </Pane>}
         <p className="disclaimer"><ShieldCheck size={15}/>{" This system records support requests; it does not automatically dispatch a real vehicle or track technician movement."}</p>
       </>}
       {page==='services'&&<Pane title="Digital service history" sub="Completed servicing and roadside repairs" right={dealer&&<Button onClick={()=>open('service')}><Plus size={15}/>{" Record service"}</Button>}>
         {data.services.length?<Table head={['Vehicle','Service type','Completed','Mileage','Cost']}>
           {data.services.map(r=><tr key={r.id}><td><strong>{r.make} {r.model}</strong></td><td>{r.service_type}<small>{r.notes}</small></td><td>{short(r.completed_on)}</td><td>{r.mileage.toLocaleString()} km</td><td>{money(r.cost)}</td></tr>)}
         </Table>:<Empty label="No servicing completed yet"/>}
       </Pane>}
       {page==='centers'&&<>
         <Pane title="Dealer-owned service centers" sub="Workshop locations, operating hours and customer contact" right={dealer&&<div className="quick-actions"><Button variant="muted" onClick={()=>open('package')}><Plus size={15}/>{" Add pricing"}</Button><Button onClick={()=>open('center')}><Plus size={15}/>{" Add center"}</Button></div>}>
          {data.centers.length?<div className="center-grid">{data.centers.map(c=><div className="center-card" key={c.id}><div className="center-graphic"><Wrench size={22}/></div><h3>{c.name}</h3><p><MapPin size={14}/>{c.address}</p><p><Clock3 size={14}/>{c.opening_hours||'Hours not listed'}</p>{data.packages.filter(p=>p.center_id===c.id).map(p=><div className="price-detail" key={p.id}><span>{p.name} · {p.category}</span><strong>{money(Number(p.labour_cost)+Number(p.parts_estimate))}</strong></div>)}<div className="center-foot"><a href={'tel:'+c.phone}>Call {c.phone}</a>{c.latitude!=null&&c.longitude!=null&&<a target="_blank" rel="noreferrer" href={`https://www.google.com/maps/search/?api=1&query=${c.latitude},${c.longitude}`}>{"Directions "}<ArrowRight size={15}/></a>}</div></div>)}</div>:<Empty label="No service centers"/>}
         </Pane>
       </>}
       {page==='documents'&&<Pane title="Documents and renewal dates" sub="Dealer-recorded documents; not government-verified" right={dealer&&<Button onClick={()=>open('document')}><Plus size={15}/>{" Add document"}</Button>}>
         {data.documents.length?<Table head={['Vehicle','Document','Reference','Expiry','Status','Action']}>
           {data.documents.map(d=>{const exp=short(d.expires_on);const days=exp==='—'?999:(Date.parse(exp+'T00:00:00Z')-Date.parse(now+'T00:00:00Z'))/86400000;return <tr key={d.id}><td><strong>{d.make} {d.model}</strong></td><td>{d.document_type}<small>{d.notes}</small></td><td>{d.reference_number||'—'}</td><td>{exp}</td><td><Badge status={days<0?'overdue':days<=30?'upcoming':'scheduled'}/></td><td>{dealer?<Button variant="muted" onClick={()=>open('documentUpdate',d.id)}>{"Renew / edit"}</Button>:'—'}</td></tr>})}
         </Table>:<Empty/>}
       </Pane>}
       {page==='notifications'&&<Pane title="In-app notifications" sub="No SMS, email or WhatsApp messages are sent automatically" right={<span className="subtle">{unread} unread</span>}>
         {data.notifications.length?data.notifications.map(n=><div className={'notice '+(!n.is_read?'new':'')} key={n.id}><div className="mini-icon"><Bell size={17}/></div><div className="row-grow"><strong>{n.title}</strong><p>{n.body}</p><small>{new Date(n.created_at).toLocaleString()}</small></div>{!n.is_read&&<Button variant="muted" onClick={()=>perform(()=>patch(`/notifications/${n.id}/read`,{}),'Notification marked read')}>{"Mark read"}</Button>}</div>):<Empty label="All caught up"/>}
       </Pane>}
       {page==='chat'&&<ChatPanel user={user}/>}
       {page==='parts'&&<PartsPanel user={user}/>}
       {page==='map'&&<Pane title={dealer?"Fleet tracking map":"My vehicle locations"} sub="Map data © OpenStreetMap contributors">
         <ScreenErrorBoundary context="map"><Suspense fallback={<div className="mapbox" role="status" style={{display:'grid',placeItems:'center'}}>{"Loading service locations map…"}</div>}><MapPanel centers={data.centers} requests={data.requests} checkins={data.checkins??[]} vehicles={data.vehicles} dealer={dealer}/></Suspense></ScreenErrorBoundary>
       </Pane>}
     </main>
   </div>
   {dialog&&allowedDialogs.has(dialog)&&<div className="dialog-mask" onMouseDown={()=>!busy&&setDialog(null)}><div className="dialog" role="dialog" aria-modal="true" aria-labelledby="workspace-dialog-title" onMouseDown={e=>e.stopPropagation()}>
     <div className="dialog-top"><div><p className="eyebrow">FLEETTRACK BD</p><h2 id="workspace-dialog-title">{({dealerProfile:'Dealer profile',intake:'Check in vehicle',registrationEdit:'Update registration number',package:'Add service pricing',vehicle:'Register vehicle',customer:'Create customer',sale:'Record vehicle sale',booking:'Book workshop service',bookingUpdate:'Manage workshop job',roadside:'Emergency roadside request',dispatch:'Manage roadside dispatch',center:'Add service center',technician:addMobileTeam?'Add response team':'Add mechanic',service:'Record completed servicing',document:'Record vehicle document',documentUpdate:'Renew / edit document',mileage:'Update odometer',consent:'Location sharing permission'} as Record<NonNullable<Dialog>,string>)[dialog]}</h2></div><button aria-label="Close" onClick={()=>setDialog(null)} disabled={busy}><X size={19}/></button></div>
     <form onSubmit={submitForm} className="dialog-form">
       {dialog==='dealerProfile'&&<label className="field">
         <span>Company or dealer name</span>
         <input name="full_name" required minLength={2} maxLength={80} defaultValue={user.full_name}/>
       </label>}
       {dialog==='customer'&&<><Field name="full_name" label="Customer name" required/><Field name="email" label="Email" type="email" required/><Field name="phone" label="Phone" required/><Field name="password" label="Temporary login password (10+ characters)" type="password" required/></>}
       {dialog==='vehicle'&&(!vehicleCategory?
         <><p className="ft-vehicle-wizard-intro">{"Step 1 of 2 — choose the type of vehicle you want to add. You will enter its actual manufacturer, model and documents next."}</p>
           <VehicleTypePicker compact dealer vehicles={data.vehicles} onChoose={setVehicleCategory}/></>:
         <>
           <div className="ft-vehicle-wizard-head">
             <span className="ft-vehicle-wizard-head__icon" role="img" aria-label={vehicleCategory}>{vehicleCategories.find(item=>item.id===vehicleCategory)?.emblem}</span>
             <div className="ft-vehicle-wizard-head__text"><strong>{vehicleCategory} registration</strong>
               <span>{"Step 2 of 2 — enter the actual model, vehicle identity and optional service details."}</span></div>
             <button type="button" onClick={()=>setVehicleCategory(null)}>{"Change type"}</button>
           </div>
           <input type="hidden" name="category" value={vehicleCategory}/>
           <p className="ft-vehicle-form-group">{"Vehicle model & identity"}</p>
           <div className="form-two">
             <Field name="make" label="Manufacturer / Brand" required placeholder={vehicleCategory==='Car'?'e.g. Toyota':vehicleCategory==='Motorcycle'?'e.g. Honda':vehicleCategory==='CNG'?'e.g. Bajaj':vehicleCategory==='Truck'?'e.g. Tata':'e.g. Hino'}/>
             <Field name="model" label="Vehicle model" required placeholder="Enter exact model"/>
           </div>
           <div className="form-two">
             <Field name="year" label="Model year (optional)" type="number" min={1950} placeholder="e.g. 2025"/>
             <Field name="mileage" label="Current odometer (km)" type="number" min={0} required placeholder="Actual current mileage"/>
           </div>
           <Field name="registration_number" label="Registration number (optional)" placeholder="Registered number, if available"/>
           <div className="form-two">
             <Field name="chassis_number" label="Chassis/VIN number" required placeholder="As printed on vehicle documents"/>
             <Field name="engine_number" label="Engine number" required placeholder="As printed on vehicle documents"/>
           </div>
           <p className="ft-vehicle-form-group">{"Maintenance & tracking (optional)"}</p>
           <div className="form-two">
             <Field name="service_interval_km" label="Verified service interval (km)" type="number" min={1} placeholder="If known"/>
             <Field name="service_interval_months" label="Verified interval (months)" type="number" min={1} placeholder="If known"/>
           </div>
           <div className="form-two">
             <Field name="last_service_date" label="Last service date" type="date"/>
             <Field name="last_service_mileage" label="Odometer at last service (km)" type="number" min={0}/>
           </div>
           <Field name="cleaning_interval_days" label="Cleaning reminder (days)" type="number" min={1} placeholder="Optional"/>
           <Field name="gps_device_id" label="Installed GPS device ID" placeholder="Optional — no live tracking feed is connected"/>
           <p className="form-note">{"Leave intervals blank if the service schedule is unknown. The GPS device ID is a reference, not live GPS tracking."}</p>
         </>)}
       {dialog==='sale'&&<><SelectField name="vehicle_id" label="In-stock vehicle" required><option value="">{data.vehicles.some(v=>v.status==='in_stock')?'Select a vehicle':'No in-stock vehicles available'}</option>{opt(data.vehicles.filter(v=>v.status==='in_stock').map(v=>({id:v.id,label:`${v.make} ${v.model} · ${v.registration_number||v.chassis_number}`})))}</SelectField>{!data.vehicles.some(v=>v.status==='in_stock')&&<p className="field-help field-help--warning">{"There are no available vehicles to sell. Add a vehicle under Vehicle inventory first."}</p>}<SelectField name="customer_id" label="Registered customer" required><option value="">{data.customers.length?'Select a customer':'No customers registered'}</option>{customerOptions}</SelectField>{!data.customers.length&&<p className="field-help field-help--warning">{"Register a customer under Customers before recording a sale."}</p>}<Field name="invoice_number" label="Invoice number" required placeholder="e.g. INV-2026-001"/><Field name="sale_price" label="Sale price (BDT)" required type="number" min={0} step="0.01" placeholder="Enter sale amount in BDT"/><div className="form-two"><Field name="sold_at" label="Sale date" type="date" required defaultValue={now}/><Field name="delivered_at" label="Delivery date" type="date" defaultValue={now}/></div><p className="form-note">{"Ownership transfers without automatically granting dealer GPS access."}</p></>}
       {dialog==='center'&&<><Field name="name" label="Service center name" required/><Field name="address" label="Address" required/><Field name="phone" label="Phone" required/><Field name="opening_hours" label="Opening hours" placeholder="Sat–Thu, 9 AM–6 PM"/><div className="form-two"><Field name="latitude" label="Latitude (optional)" type="number" step="any"/><Field name="longitude" label="Longitude (optional)" type="number" step="any"/></div></>}
       {dialog==='package'&&<><SelectField name="center_id" label="Service center" required><option value="">{"Choose center"}</option>{centerOptions}</SelectField><Field name="name" label="Service package name" required/><SelectField name="category" label="Vehicle category" required>{['Car','Motorcycle','CNG','Truck','Bus'].map(x=><option key={x}>{x}</option>)}</SelectField><div className="form-two"><Field name="labour_cost" label="Labour estimate (BDT)" type="number" min={0} step="0.01" required defaultValue={0}/><Field name="parts_estimate" label="Parts estimate (BDT)" type="number" min={0} step="0.01" required defaultValue={0}/></div><p className="form-note">{"These are dealer-configured estimates, not market-wide fixed charges."}</p></>}
       {dialog==='technician'&&<>
         <Field name="name" label={addMobileTeam?'Team name':'Mechanic name'} required/>
         <label className="form-note"><input type="checkbox" name="mobile_team" checked={addMobileTeam} onChange={e=>setAddMobileTeam(e.target.checked)}/> Roadside mobile response team</label>
         <Field name="specialty" label="Specialty (optional)" placeholder="Engine, electrical, tyres…"/>
         <Field name="phone" label="Phone" type="tel" required/>
         <SelectField name="center_id" label="Service center" required defaultValue={data.centers.length===1?data.centers[0].id:undefined}>
           <option value="">Choose center</option>{centerOptions}
         </SelectField>
         <fieldset className="team-category-fields" key={String(addMobileTeam)}>
           <legend>Supported vehicle categories</legend>
           <div className="checks">{vehicleCategories.map(({id})=><label key={id}>
             <input name="categories" type="checkbox" value={id} defaultChecked={addMobileTeam||id==='Car'}/>{id}
           </label>)}</div>
         </fieldset>
       </>}
       {dialog==='booking'&&<><SelectField name="vehicle_id" label="My vehicle" required><option value="">{"Select vehicle"}</option>{vehicleOptions}</SelectField><SelectField name="center_id" label="Service center" required><option value="">{"Select center"}</option>{centerOptions}</SelectField><SelectField name="service_type" label="Service type" required>{['Regular service','Brake inspection','Engine oil & filter','Battery service','Tyre repair','Vehicle cleaning','Diagnostic inspection'].map(c=><option key={c}>{c}</option>)}</SelectField><Field name="requested_date" label="Preferred date" type="date" required min={now}/><Field name="requested_mileage" label="Current mileage (km)" type="number" min={0} required placeholder="Enter the odometer reading"/><p className="form-note">{"Enter the actual odometer reading. The mechanic will verify mileage at check-in."}</p><Field name="notes" label="Additional notes" placeholder="Symptoms, preferred time…"/></>}
       {dialog==='intake'&&<><SelectField name="vehicle_id" label="Vehicle" required><option value="">{'Select vehicle'}</option>{opt(data.vehicles.filter(v=>v.status==='sold'&&v.customer_id).map(v=>({id:v.id,label:v.make+' '+v.model+' · '+v.mileage+' km'})))}</SelectField><SelectField name="center_id" label="Service center" required><option value="">{'Select center'}</option>{centerOptions}</SelectField><Field name="service_type" label="Service type" required placeholder="Regular service, brake repair…"/><Field name="intake_mileage" label="Current mileage (km)" type="number" min={0} required/><Field name="notes" label="Customer concern / inspection notes"/><p className="form-note">{'Create a job card for a vehicle that has arrived without an appointment.'}</p></>}
       {dialog==='bookingUpdate'&&selectedBooking&&<><p className="form-note">{selectedBooking.make} {selectedBooking.model} · {selectedBooking.service_type}</p><SelectField name="status" label="Update status" defaultValue={selectedBooking.status} required><option value={selectedBooking.status}>{'Keep current status'} · {display(selectedBooking.status)}</option>{nextBooking[selectedBooking.status]&&<option value={nextBooking[selectedBooking.status]}>{display(nextBooking[selectedBooking.status])}</option>}<option value="cancelled">{'Cancelled'}</option></SelectField><Field name="confirmed_date" label="Confirmed appointment date" type="date" defaultValue={short(selectedBooking.confirmed_date)==='—'?'':short(selectedBooking.confirmed_date)}/>{!selectedBooking.checked_in_at&&<><label className="form-note"><input type="checkbox" name="check_in"/> {'Vehicle has arrived — check in'}</label><Field name="intake_mileage" label="Current mileage (km)" type="number" min={bookingVehicle?.mileage??0} defaultValue={Math.max(bookingVehicle?.mileage??0,selectedBooking.requested_mileage??0)}/></>}{selectedBooking.checked_in_at&&<p className="form-note">{'Checked in'} · {selectedBooking.intake_mileage??'—'} km</p>}<SelectField name="technician_id" label="Assign mechanic" defaultValue={selectedBooking.technician_id||''}><option value="">{'Not assigned'}</option>{opt(availableMechanics.map(m=>({id:m.id,label:m.name+' · '+(m.specialty||'General maintenance')})))}</SelectField><Field name="final_charge" label="Final charge (BDT, required to complete)" type="number" min={0} step="0.01" defaultValue={selectedBooking.final_charge}/><label className="form-note"><input type="checkbox" name="quality_checked" defaultChecked={selectedBooking.quality_checked}/> {'Final quality check passed'}</label><Field name="notes" label="Customer concern / inspection notes" defaultValue={selectedBooking.notes}/><p className="form-note">{'Confirm the booking, check in the vehicle, assign an available mechanic, then start work. Complete after quality check and final charge.'}</p></>}
       {dialog==='dispatch'&&selectedRoadside&&<>
         <p className="form-note">{selectedRoadside.make} {selectedRoadside.model} · {selectedRoadside.problem}</p>
         <RoadsideCustomerContact request={selectedRoadside}/>
         <label className="field">
           <span>Case status</span>
           <select name="status" value={dispatchStatus} onChange={e=>setDispatchStatus(e.target.value)} required>
             <option value={selectedRoadside.status}>Keep current status · {display(selectedRoadside.status)}</option>
             {nextRoadside[selectedRoadside.status]&&<option value={nextRoadside[selectedRoadside.status]}>{display(nextRoadside[selectedRoadside.status])}</option>}
             <option value="cancelled">Cancel request</option>
           </select>
         </label>
         {dispatchNeedsTeam
           ? <fieldset className="dispatch-team-list">
               <legend>Choose a rescue team</legend>
               {availableTechs.length
                 ? <div className="dispatch-team-options">{availableTechs.map(team=><label className="dispatch-team-option" key={team.id}>
                     <input type="radio" name="technician_id" value={team.id} defaultChecked={team.id===selectedRoadside.technician_id} required/>
                     <span><strong>{team.name}</strong><small>{team.center_name} · {team.id===selectedRoadside.technician_id?'Currently assigned':'Available'}</small></span>
                   </label>)}</div>
                 : <p className="field-help field-help--warning" role="status">No available team covers this vehicle. Add a response team or wait for one to become available.</p>}
             </fieldset>
           : <p className="form-note">{['pending','accepted'].includes(dispatchStatus)
               ? 'Accept the request first. Then choose a response team.'
               : 'The existing team assignment is retained in the case history.'}</p>}
         <div className="form-two">
           <Field name="eta_minutes" label="Confirmed ETA (minutes)" type="number" min={1} defaultValue={selectedRoadside.eta_minutes}/>
           <Field name="estimated_charge" label="Estimated charge (BDT)" type="number" min={0} step="0.01" defaultValue={selectedRoadside.estimated_charge}/>
         </div>
         <Field name="service_performed" label="Service performed (required to complete)" defaultValue={selectedRoadside.service_performed} required={dispatchStatus==='completed'}/>
         <div className="form-two">
           <Field name="labour_cost" label="Labour charge" type="number" min={0} step="0.01" defaultValue={selectedRoadside.labour_cost}/>
           <Field name="parts_cost" label="Parts cost" type="number" min={0} step="0.01" defaultValue={selectedRoadside.parts_cost}/>
         </div>
         <Field name="travel_cost" label="Travel / towing" type="number" min={0} step="0.01" defaultValue={selectedRoadside.travel_cost}/>
         <Field name="resolution_notes" label="Technician notes" defaultValue={selectedRoadside.resolution_notes}/>
       </>}
       {dialog==='service'&&<><SelectField name="vehicle_id" label="Vehicle" required><option value="">{"Select vehicle"}</option>{vehicleOptions}</SelectField><Field name="completed_on" label="Completed date" type="date" required defaultValue={now}/><Field name="mileage" label="Current mileage (km)" type="number" required min={0}/><SelectField name="service_type" label="Service type" required>{['Regular servicing','Brake inspection','Oil & filter replacement','Battery service','Diagnostics','Vehicle cleaning','Roadside repair'].map(x=><option key={x}>{x}</option>)}</SelectField><SelectField name="center_id" label="Service center"><option value="">{"Not specified"}</option>{centerOptions}</SelectField><Field name="cost" label="Total charge (BDT)" type="number" min={0} step="0.01" required defaultValue={0}/><Field name="notes" label="Service notes"/></>}
       {dialog==='document'&&<><SelectField name="vehicle_id" label="Vehicle" required><option value="">{"Select vehicle"}</option>{vehicleOptions}</SelectField><SelectField name="document_type" label="Document type" required>{['Registration record','Tax token','Insurance','Fitness certificate','Route permit','Warranty','Ownership copy'].map(x=><option key={x}>{x}</option>)}</SelectField><Field name="reference_number" label="Document/reference number"/><Field name="expires_on" label="Expiry date (if applicable)" type="date"/><Field name="notes" label="Record notes"/><p className="form-note">{"Dealer-recorded information. No government verification is performed."}</p></>}
       {dialog==='documentUpdate'&&selectedDocument&&<><p className="form-note">{selectedDocument.document_type} · {selectedDocument.make} {selectedDocument.model}</p><Field name="reference_number" label="Reference number" defaultValue={selectedDocument.reference_number}/><Field name="expires_on" label="New expiry date" type="date" defaultValue={short(selectedDocument.expires_on)==='—'?'':short(selectedDocument.expires_on)}/><Field name="notes" label="Notes" defaultValue={selectedDocument.notes}/></>}
       {dialog==='registrationEdit'&&dealer&&selectedVehicle&&<><p className="form-note">{selectedVehicle.make} {selectedVehicle.model} · {selectedVehicle.chassis_number}</p><Field name="registration_number" label="Registration number" required defaultValue={selectedVehicle.registration_number}/><p className="form-note">{'Record only an actually issued registration number. This does not register a vehicle with BRTA.'}</p></>}
       {dialog==='mileage'&&selectedVehicle&&<><p className="form-note">{selectedVehicle.make} {selectedVehicle.model}</p><p className="form-note">{"Mileage is the total distance driven, recorded from the vehicle odometer. It helps schedule maintenance and oil changes."}</p><Field name="mileage" label="Current odometer (km)" type="number" min={selectedVehicle.mileage} required defaultValue={selectedVehicle.mileage}/></>}
       {dialog==='consent'&&selectedVehicle&&<><p className="form-note">{selectedVehicle.make} {selectedVehicle.model}. Enable permission before sharing a phone check-in. Revoking permission removes the saved check-in. No GPS provider is connected.</p><SelectField name="consent" label="Permit dealer access to phone check-ins" defaultValue={String(selectedVehicle.gps_consent)}><option value="false">{"Do not permit"}</option><option value="true">{"Permit access"}</option></SelectField></>}
       {dialog==='roadside'&&<RoadsideRequestFields vehicles={roadsideVehicles} hasVehicles={data.vehicles.length>0}/>}
       {error&&<div className="form-error" role="alert">{error}</div>}
       <div className="form-actions"><Button variant="muted" onClick={()=>setDialog(null)} disabled={busy}>{"Cancel"}</Button>{(dialog!=='vehicle'||vehicleCategory)&&(dialog!=='roadside'||roadsideVehicles.length>0)&&<Button type="submit" disabled={busy||(dispatchNeedsTeam&&!availableTechs.length)}>{busy?'Saving…':dialog==='vehicle'?'Register vehicle':dialog==='roadside'?'Send request':dialog==='dispatch'&&selectedRoadside?.status==='pending'&&dispatchStatus==='accepted'?'Accept request':dialog==='dispatch'&&selectedRoadside?.status==='accepted'&&dispatchStatus==='assigned'?'Assign rescue team':'Save changes'}<ArrowRight size={15}/></Button>}</div>
     </form>
   </div></div>}
 </div>;
}
