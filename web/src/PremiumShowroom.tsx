import {useState} from 'react';
import {ArrowRight, BadgeCheck, CalendarDays, CarFront, ClipboardList, FileText,
  LifeBuoy, MapPin, Plus, ShieldCheck, SlidersHorizontal, Sparkles, Wrench} from 'lucide-react';
import type {Overview} from './types';
import {ThreeVehicleStage} from './ThreeVehicleStage';
import {VehicleCategoryIcon,vehicleCategories,type VehicleCategory} from './VehicleTypePicker';

export type ShowroomPage = 'overview'|'vehicles'|'sales'|'customers'|'bookings'|'roadside'|'services'|'centers'|'documents'|'notifications'|'map';
export type ShowroomAction = 'vehicle'|'sale'|'customer'|'booking'|'roadside'|'service'|'document'|'center';

type Props = {
  page:ShowroomPage;
  data:Overview;
  dealer:boolean;
  category:VehicleCategory;
  onCategory:(category:VehicleCategory)=>void;
  onNavigate:(page:ShowroomPage)=>void;
  onAction:(action:ShowroomAction)=>void;
};

const pageIdentity:Record<ShowroomPage,{eyebrow:string;headline:string;subline:string}> = {
  overview:{eyebrow:'YOUR FLEET, REIMAGINED',headline:'Control every journey.',subline:'A connected workspace for vehicles, service and ownership.'},
  vehicles:{eyebrow:'FLEET SHOWROOM',headline:'Explore your fleet in 3D.',subline:'Browse a category, inspect the concept model and manage real vehicle records.'},
  sales:{eyebrow:'SALES & HANDOVER',headline:'From showroom to owner.',subline:'Track stock, invoices and recorded vehicle transfers.'},
  customers:{eyebrow:'CUSTOMER EXPERIENCE',headline:'People behind every mile.',subline:'Manage real customer profiles and ownership relationships.'},
  bookings:{eyebrow:'WORKSHOP APPOINTMENTS',headline:'Better service, beautifully managed.',subline:'Review bookings, dates and service progress in one view.'},
  roadside:{eyebrow:'EMERGENCY SUPPORT',headline:'Help when the road gets tough.',subline:'Follow requests and verified technician dispatch updates.'},
  services:{eyebrow:'MAINTENANCE HISTORY',headline:'Every service has a story.',subline:'Review documented repairs, inspections and maintenance.'},
  centers:{eyebrow:'SERVICE NETWORK',headline:'Discover your service network.',subline:'See saved workshops, operating details and available services.'},
  documents:{eyebrow:'VEHICLE DOCUMENTS',headline:'Everything in order.',subline:'Keep registrations, insurance and renewal records close.'},
  notifications:{eyebrow:'FLEET ACTIVITY',headline:'Stay ahead of every update.',subline:'In-app alerts connected to your saved service records.'},
  map:{eyebrow:'LOCATION EXPLORER',headline:'See the journey, not a guess.',subline:'Real saved workshop coordinates and opt-in shared assistance pins.'}
};
const paintChoices=[
  {name:'Arctic white',hex:'#f2f5f8'},
  {name:'Crimson red',hex:'#b41c3d'},
  {name:'Electric blue',hex:'#288cdb'},
  {name:'Graphite',hex:'#363e49'},
  {name:'Emerald',hex:'#138f80'}
];
function countText(number:number,word:string){return number+' '+word+(number===1?'':'s');}

export default function PremiumShowroom({page,data,dealer,category,onCategory,onNavigate,onAction}:Props) {
  const [paint,setPaint]=useState(paintChoices[0]);
  const [tab,setTab]=useState<'preview'|'records'>('preview');
  const info=pageIdentity[page];
  const scoped=data.vehicles.filter(v=>v.category===category);
  const vehicle= scoped[0];
  const activeBookings=data.bookings.filter(b=>!['cancelled','completed'].includes(b.status));
  const activeCases=data.requests.filter(r=>!['cancelled','completed'].includes(r.status));
  const pendingDocs=data.documents.filter(d=>d.expires_on && d.expires_on.slice(0,10)<=new Date(Date.now()+30*86400000).toISOString().slice(0,10));
  const pageMetric:Record<ShowroomPage,{number:number;label:string;detail:string}> = {
    overview:{number:data.vehicles.length,label:'Vehicles in your workspace',detail:countText(activeBookings.length,'active booking')},
    vehicles:{number:scoped.length,label:countText(scoped.length,category.toLowerCase()+' record'),detail:'Only actual database records'},
    sales:{number:data.sales.length,label:'Recorded sales',detail:countText(data.vehicles.filter(v=>v.status==='in_stock').length,'in-stock vehicle')},
    customers:{number:data.customers.length,label:'Registered customers',detail:countText(data.vehicles.filter(v=>v.customer_id).length,'assigned vehicle')},
    bookings:{number:data.bookings.length,label:'Service appointments',detail:countText(activeBookings.length,'active appointment')},
    roadside:{number:activeCases.length,label:'Active assistance cases',detail:countText(data.requests.length,'total request')},
    services:{number:data.services.length,label:'Completed services',detail:'From actual service records'},
    centers:{number:data.centers.length,label:'Service centers',detail:countText(data.packages.length,'configured package')},
    documents:{number:data.documents.length,label:'Documents on file',detail:countText(pendingDocs.length,'expired or upcoming document')},
    notifications:{number:data.notifications.filter(n=>!n.is_read).length,label:'Unread updates',detail:countText(data.notifications.length,'total notification')},
    map:{number:data.centers.filter(c=>c.latitude!=null&&c.longitude!=null).length,label:'Mapped service centers',detail:countText(data.requests.filter(r=>r.latitude!=null&&r.longitude!=null).length,'shared assistance pin')}
  };
  const metric=pageMetric[page];
  const primary: {label:string;action?:ShowroomAction} = dealer
    ? page==='sales' ? {label:'Record sale',action:'sale'}
    : page==='customers' ? {label:'Add customer',action:'customer'}
    : page==='centers' ? {label:'Add workshop',action:'center'}
    : page==='services' ? {label:'Record service',action:'service'}
    : page==='documents' ? {label:'Add document',action:'document'}
    : ['bookings','roadside','notifications','map'].includes(page) ? {label:'View '+(page==='roadside'?'dispatch queue':page==='map'?'location map':page==='bookings'?'appointments':'updates')}
    : {label:'Register vehicle',action:'vehicle'}
    : page==='roadside' ? {label:'Request roadside help',action:'roadside'}
    : ['vehicles','documents','notifications','map','centers'].includes(page) ? {label:'View '+(page==='vehicles'?'my vehicles':page==='documents'?'my documents':page==='map'?'workshop map':page==='centers'?'service centers':'updates')}
    : {label:'Book service',action:'booking'};
  function runPrimary(){
    if(primary.action){onAction(primary.action);return;}
    const element=document.querySelector('.ft-journey, .ft-vehicle-picker, .metrics, .overview-columns, .pane');
    element?.scrollIntoView({behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'start'});
  }

  return <section className={'ft-showroom ft-showroom--'+page} aria-label="FleetTrack interactive 3D showroom">
    <div className="ft-showroom__sky" aria-hidden="true"/>
    <div className="ft-showroom__header">
      <div className="ft-showroom__title">
        <span className="ft-showroom__eyebrow"><Sparkles size={14}/>{info.eyebrow}</span>
        <h2>{info.headline}</h2>
        <p>{info.subline}</p>
      </div>
      <div className="ft-showroom__meta"><span className="ft-showroom__live-dot"/> CONNECTED WORKSPACE <span className="ft-showroom__meta-sep">/</span> BD</div>
    </div>

    <div className="ft-showroom__switcher" aria-label="Browse vehicle categories">
      {vehicleCategories.map(v=><button type="button" key={v.id} className={category===v.id?'selected':''}
        aria-pressed={category===v.id} onClick={()=>onCategory(v.id)}>
        <VehicleCategoryIcon category={v.id} size={18}/><span>{v.id}</span></button>)}
    </div>

    <div className="ft-showroom__layout">
      <div className="ft-showroom__visual">
        <div className="ft-showroom__modes" role="group" aria-label="Vehicle presentation">
          <button type="button" className={tab==='preview'?'on':''} aria-pressed={tab==='preview'} onClick={()=>setTab('preview')}>3D concept</button>
          <button type="button" className={tab==='records'?'on':''} aria-pressed={tab==='records'} onClick={()=>setTab('records')}>Saved vehicles</button>
        </div>
        <ThreeVehicleStage category={category} color={paint.hex} compact={page!=='overview'&&page!=='vehicles'}/>
        <div className="ft-showroom__scene-label">
          <span>CONCEPT 3D · {category.toUpperCase()}</span>
          <span>ROTATE · ZOOM · EXPLORE</span>
        </div>
        {tab==='records'&&<div className="ft-showroom__record-panel" role="region" aria-label={'Saved '+category+' vehicles'}>
          <div className="ft-showroom__record-heading"><strong>{category} records</strong>
            <button type="button" aria-label="Close records view" onClick={()=>setTab('preview')}>Close</button></div>
          {scoped.length?
            <div className="ft-showroom__record-list">{scoped.slice(0,5).map(v=><div key={v.id}>
              <strong>{v.make} {v.model}</strong>
              <span>{v.registration_number||v.chassis_number} · {v.mileage.toLocaleString()} km</span>
            </div>)}</div>:
            <p>No {category.toLowerCase()} records are assigned to this workspace.</p>}
          <button type="button" className="ft-showroom__record-link" onClick={()=>onNavigate('vehicles')}>
            Open all vehicle records <ArrowRight size={15}/></button>
        </div>}
      </div>

      <aside className="ft-showroom__panel" aria-label="Vehicle showroom controls">
        <div className="ft-showroom__panel-heading">
          <span className="ft-showroom__panel-icon"><SlidersHorizontal size={19}/></span>
          <div><span>FLEET INSIGHTS</span><strong>{category} collection</strong></div>
        </div>
        <div className="ft-showroom__metric">
          <span>{metric.label}</span><strong>{metric.number}</strong><small>{metric.detail}</small>
        </div>
        <div className="ft-showroom__divider"/>
        <div className="ft-showroom__colors">
          <div className="ft-showroom__colors-heading"><span>CONCEPT PAINT</span><small>Preview only</small></div>
          <div className="ft-showroom__swatches">{paintChoices.map(p=><button type="button" key={p.name}
            aria-label={p.name} title={p.name} aria-pressed={paint.hex===p.hex}
            className={paint.hex===p.hex?'selected':''} onClick={()=>setPaint(p)}
            style={{backgroundColor:p.hex}}/>)}</div>
          <small>{paint.name} · The selected color does not change saved vehicle data.</small>
        </div>
        <div className="ft-showroom__divider"/>
        <div className="ft-showroom__vehicle-info">
          <span><BadgeCheck size={16}/> VERIFIED RECORDS</span>
          {vehicle?<><strong>{vehicle.make} {vehicle.model}</strong>
              <small>{vehicle.registration_number||vehicle.chassis_number}</small>
              <small>{vehicle.mileage.toLocaleString()} km · {vehicle.status.replaceAll('_',' ')}</small></>:
            <p>No {category.toLowerCase()} vehicle recorded yet. The 3D model is a generic design illustration.</p>}
        </div>
        <p className="ft-showroom__disclosure"><ShieldCheck size={14}/> Concept 3D model, not a scan of an actual vehicle. No live GPS hardware is connected.</p>
      </aside>
    </div>

    <div className="ft-showroom__dock">
      <div className="ft-showroom__dock-identity"><CarFront size={21}/>
        <div><strong>FleetTrack BD</strong><small>{dealer?'Dealer command center':'Owner control panel'}</small></div>
      </div>
      <div className="ft-showroom__dock-actions">
        <button type="button" onClick={()=>onNavigate('vehicles')}><CarFront size={16}/> Vehicles</button>
        <button type="button" onClick={()=>onNavigate('services')}><Wrench size={16}/> Service</button>
        <button type="button" onClick={()=>onNavigate('documents')}><FileText size={16}/> Documents</button>
        <button type="button" onClick={()=>onNavigate('map')}><MapPin size={16}/> Locations</button>
        <button type="button" className="ft-showroom__dock-primary" onClick={runPrimary}>
          {primary.action==='roadside'?<LifeBuoy size={17}/>:primary.action==='booking'?<CalendarDays size={17}/>:primary.action?<Plus size={17}/>:<ClipboardList size={17}/>}
          {primary.label} <ArrowRight size={16}/>
        </button>
      </div>
    </div>
  </section>;
}
