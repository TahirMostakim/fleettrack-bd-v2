import {
  ArrowRight, Bell, CalendarDays, CheckCircle2, ClipboardList, Clock3,
  FileText, LifeBuoy, MapPin, Plus, ShieldCheck, Users, Wrench
} from 'lucide-react';
import type { Overview } from './types';
import {bangladeshDate} from './calendar';

export type JourneyPage = 'sales'|'customers'|'bookings'|'roadside'|'services'|'centers'|'documents'|'notifications'|'map';

type CreateAction = 'sale'|'customer'|'booking'|'roadside'|'service'|'center'|'document';
type NavTarget = 'vehicles'|'customers'|'map';
type Props = {
  page: JourneyPage;
  data: Overview;
  dealer: boolean;
  onCreate: (action: CreateAction) => void;
  onNavigate: (page: NavTarget) => void;
};
const totalMoney = (n:number) => `৳ ${n.toLocaleString('en-BD')}`;
const getLatest = (items:{completed_on:string}[]) => items.length
  ? [...items].sort((a,b)=>b.completed_on.localeCompare(a.completed_on))[0].completed_on.slice(0,10)
  : 'No records yet';
const calculateExpiry = (raw:string|null, today:string) => raw
  ? Math.round((Date.parse(raw.slice(0,10)+'T00:00:00Z')-Date.parse(today+'T00:00:00Z'))/86400000)
  : null;

export function PageJourney({page,data,dealer,onCreate,onNavigate}:Props) {
  const today=bangladeshDate();
  const validDocs=data.documents.map(d=>calculateExpiry(d.expires_on,today));
  const expired=validDocs.filter(d=>d!=null&&d<0).length;
  const expiring=validDocs.filter(d=>d!=null&&d>=0&&d<=30).length;
  const vehicleSold=data.vehicles.filter(v=>v.status==='sold').length;

  if(page==='sales'&&dealer)return <section className="ft-journey ft-journey--sales" aria-label="Sales workflow">
    <div className="ft-journey__intro"><span>{"FROM SHOWROOM TO OWNER"}</span><strong>{"Three steps to complete a sale"}</strong></div>
    <div className="ft-sales-steps">
      <button type="button" onClick={()=>onNavigate('vehicles')}><span className="ft-step-index">01</span><span className="ft-step-main"><strong>{data.vehicles.filter(v=>v.status==='in_stock').length} vehicles</strong><small>{"Ready in stock"}</small></span><ArrowRight size={18}/></button>
      <button type="button" onClick={()=>onNavigate('customers')}><span className="ft-step-index">02</span><span className="ft-step-main"><strong>{data.customers.length} customers</strong><small>{"Registered buyers"}</small></span><ArrowRight size={18}/></button>
      <button type="button" onClick={()=>onCreate('sale')}><span className="ft-step-index">03</span><span className="ft-step-main"><strong>{data.sales.length} recorded sales</strong><small>{"Record handover"}</small></span><Plus size={18}/></button>
    </div>
  </section>;

  if(page==='customers'&&dealer)return <section className="ft-journey ft-journey--customers" aria-label="Customer directory highlights">
    <div className="ft-journey__intro"><span>{"YOUR CUSTOMER COMMUNITY"}</span><strong>{"People behind the vehicles"}</strong></div>
    <div className="ft-customer-spotlight">
      <div className="ft-customer-count"><Users size={25}/><strong>{data.customers.length}</strong><span>{"registered owners"}</span></div>
      <div className="ft-customer-count"><ClipboardList size={25}/><strong>{vehicleSold}</strong><span>{"vehicles assigned"}</span></div>
      <div className="ft-customer-avatars">
        {data.customers.slice(0,3).map(c=><div key={c.id} className="ft-customer-preview"><span aria-hidden="true">{c.full_name.slice(0,1).toUpperCase()}</span><div><strong>{c.full_name}</strong><small>{data.vehicles.filter(v=>v.customer_id===c.id).length} vehicles</small></div></div>)}
        {!data.customers.length&&<p>{"No customers yet. Create an account to link ownership to a vehicle."}</p>}
      </div>
    </div>
  </section>;

  if(page==='bookings')return <section className="ft-journey ft-journey--bookings" aria-label="Service booking stages">
    <div className="ft-journey__intro"><span>{dealer?"YOUR WORKSHOP PIPELINE":"MY SERVICE APPOINTMENTS"}</span><strong>{"From request to completed service"}</strong></div>
    <div className="ft-booking-timeline">
      {[
        ['pending','Requested'],['confirmed','Confirmed'],['in_progress','In service'],['completed','Completed']
      ].map(([status,title],i)=><div className="ft-booking-step" key={status}>
        <span className="ft-booking-step__track">{i===3?<CheckCircle2 size={18}/>:<span>{i+1}</span>}</span>
        <strong>{data.bookings.filter(b=>b.status===status).length}</strong><small>{title}</small>
      </div>)}
      {!dealer&&<button className="ft-journey-action" type="button" onClick={()=>onCreate('booking')}><CalendarDays size={17}/> Book a service <Plus size={16}/></button>}
    </div>
  </section>;

  if(page==='roadside')return <section className="ft-journey ft-journey--roadside" aria-label="Roadside assistance status">
    <div className="ft-journey__intro"><span>{dealer?"EMERGENCY RESPONSE DESK":"MY ROADSIDE HELP"}</span><strong>{"Every request. One clear status."}</strong></div>
    <div className="ft-roadside-status">
      <div><Clock3 size={23}/><strong>{data.requests.filter(r=>r.status==='pending').length}</strong><span>{"Awaiting review"}</span></div>
      <div><LifeBuoy size={23}/><strong>{data.requests.filter(r=>!['pending','completed','cancelled'].includes(r.status)).length}</strong><span>{"Active cases"}</span></div>
      <div><CheckCircle2 size={23}/><strong>{data.requests.filter(r=>r.status==='completed').length}</strong><span>{"Completed assistance"}</span></div>
      {!dealer&&<button type="button" className="ft-journey-action" onClick={()=>onCreate('roadside')}>Request roadside help <ArrowRight size={18}/></button>}
    </div>
  </section>;

  if(page==='services')return <section className="ft-journey ft-journey--services" aria-label="Service history summary">
    <div className="ft-journey__intro"><span>{"DIGITAL SERVICE BOOKLET"}</span><strong>{"Documented maintenance, at a glance"}</strong></div>
    <div className="ft-service-summary">
      <div><Wrench size={24}/><span>{"Completed services"}</span><strong>{data.services.length}</strong></div>
      <div><CalendarDays size={24}/><span>{"Latest service date"}</span><strong>{getLatest(data.services)}</strong></div>
      <div><ClipboardList size={24}/><span>{"Recorded service charges"}</span><strong>{totalMoney(data.services.reduce((acc,s)=>acc+Number(s.cost||0),0))}</strong></div>
      {dealer&&<button type="button" onClick={()=>onCreate('service')}><Plus size={19}/> Record service</button>}
    </div>
  </section>;

  if(page==='centers')return <section className="ft-journey ft-journey--centers" aria-label="Service network">
    <div className="ft-journey__intro"><span>{"WORKSHOP NETWORK"}</span><strong>{"Service where it matters"}</strong></div>
    <div className="ft-center-network">
      <div className="ft-center-network__badge"><MapPin size={28}/><strong>{data.centers.length}</strong><span>{"workshops"}</span></div>
      <div className="ft-center-network__badge"><Wrench size={28}/><strong>{data.packages.length}</strong><span>{"service packages"}</span></div>
      <p>{dealer?'Manage your own workshops and the services they offer.':'Browse dealership service centers and contact them for an appointment.'}</p>
      <button type="button" onClick={()=>onNavigate('map')}>Explore locations <ArrowRight size={17}/></button>
    </div>
  </section>;

  if(page==='documents')return <section className="ft-journey ft-journey--documents" aria-label="Document expiry summary">
    <div className="ft-journey__intro"><span>{dealer?"DOCUMENT CONTROL":"MY DOCUMENTS"}</span><strong>{"Keep renewals in sight"}</strong></div>
    <div className="ft-document-monitor">
      <div className="ft-doc-stat ft-doc-stat--red"><FileText size={23}/><strong>{expired}</strong><span>{"Past due"}</span></div>
      <div className="ft-doc-stat ft-doc-stat--amber"><CalendarDays size={23}/><strong>{expiring}</strong><span>{"Due within 30 days"}</span></div>
      <div className="ft-doc-stat"><ShieldCheck size={23}/><strong>{data.documents.length}</strong><span>{"On file"}</span></div>
      {dealer&&<button type="button" className="ft-journey-action" onClick={()=>onCreate('document')}>Add a document <Plus size={17}/></button>}
    </div>
  </section>;

  if(page==='notifications')return <section className="ft-journey ft-journey--notifications" aria-label="Notification inbox summary">
    <div className="ft-journey__intro"><span>{"YOUR ACTIVITY INBOX"}</span><strong>{"Stay on top of what changed"}</strong></div>
    <div className="ft-notice-summary">
      <div className="ft-notice-bubble"><Bell size={25}/><strong>{data.notifications.filter(n=>!n.is_read).length}</strong><span>{"Unread"}</span></div>
      <div className="ft-notice-total"><CheckCircle2 size={22}/><strong>{data.notifications.length-data.notifications.filter(n=>!n.is_read).length}</strong><span>{"Read notifications"}</span></div>
      <p>{"These are in-app updates from your saved FleetTrack workflows. No external SMS or email delivery is implied."}</p>
    </div>
  </section>;

  if(page==='map')return <section className="ft-journey ft-journey--map" aria-label="Saved map locations">
    <div className="ft-journey__intro"><span>{"LOCATION EXPLORER"}</span><strong>{"Only saved and shared locations"}</strong></div>
    <div className="ft-location-overview">
      <div><MapPin size={23}/><strong>{data.centers.filter(c=>c.latitude!=null&&c.longitude!=null).length}</strong><span>{"Located workshops"}</span></div>
      <div><LifeBuoy size={23}/><strong>{data.requests.filter(r=>r.latitude!=null&&r.longitude!=null).length}</strong><span>{"Shared assistance pins"}</span></div>
      <p><ShieldCheck size={18}/> No real-time vehicle location feed is connected.</p>
    </div>
  </section>;

  return null;
}
