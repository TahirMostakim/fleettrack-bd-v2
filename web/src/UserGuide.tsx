import {useState} from 'react';
import {ArrowRight, BookOpen, CarFront, Users, ClipboardList, CalendarDays, LifeBuoy, Wrench, MapPin, FileText, Bell, ShieldCheck, Search, LayoutDashboard} from 'lucide-react';
import type {LucideIcon} from 'lucide-react';

type Target = 'overview'|'vehicles'|'customers'|'sales'|'bookings'|'roadside'|'services'|'centers'|'documents'|'map'|'notifications'|'sold'|'earnings'|'registration'|'serviceHub';
type Topic = {page:Target;icon:LucideIcon;title:string;description:string;steps:string[]};
const dealerTopics:Topic[]=[
  {page:'sold',icon:CarFront,title:'Review sold vehicles',description:'Filter sales by vehicle category and customer.',steps:['Open Sold vehicles and select Motorcycle, Car or another category.','Review invoice, buyer, sale date and recorded price.']},
  {page:'earnings',icon:ClipboardList,title:'Review earnings and revenue',description:'View actual recorded sales and completed service charges.',steps:['Open Earnings & revenue and choose a month or all time.','Totals are recorded gross amounts, not verified collections or net profit.']},
  {page:'registration',icon:FileText,title:'Manage registration records',description:'Find missing registration numbers and update issued numbers.',steps:['Open Registration management and choose a vehicle. Enter an actually issued number using Update registration.','Save supporting documents in Documents. This app does not submit BRTA applications.']},
  {page:'serviceHub',icon:Wrench,title:'Manage after-sales services',description:'Access workshop bookings, dispatch, completed work and pricing from one hub.',steps:['Open Service management and choose the relevant service module.']},
  {page:'vehicles',icon:CarFront,title:'Register a vehicle',description:'Build the dealership inventory before recording a sale.',steps:[
    'Open Vehicle inventory and choose Car, Motorcycle, CNG, Truck or Bus.',
    'Enter the real brand, model, chassis/VIN, engine number and current odometer. Add verified maintenance intervals only if known.',
    'Select Register vehicle. The record is saved in inventory.']},
  {page:'customers',icon:Users,title:'Create customer accounts',description:'Give buyers their own sign-in account.',steps:[
    'Choose Customers → Add customer. Enter name, email and phone.',
    'Set a unique temporary password of at least 10 characters. Share credentials securely with that customer.']},
  {page:'sales',icon:ClipboardList,title:'Record a sale and transfer ownership',description:'Connect an in-stock vehicle to a registered buyer.',steps:[
    'Open Sales & ownership → Record sale. Select the in-stock vehicle and registered customer.',
    'Enter invoice number, sale price in BDT, sale date and delivery date if applicable. Save changes.',
    'The vehicle becomes linked to the buyer. GPS permission is not granted automatically.']},
  {page:'centers',icon:MapPin,title:'Configure service centers and prices',description:'Set up workshops before receiving service requests.',steps:[
    'Choose Service centers → Add center. Enter real address, phone, hours and optional coordinates.',
    'Use Add pricing to create category-specific labour and parts estimates.']},
  {page:'bookings',icon:CalendarDays,title:'Manage service appointments',description:'Review owner requests and record actual service progress.',steps:[
    'Open Service bookings and choose Update on a pending appointment.',
    'Confirm a date, move to In Progress when servicing starts, and complete after entering the actual final charge.']},
  {page:'roadside',icon:LifeBuoy,title:'Handle roadside dispatch',description:'Coordinate customer requests and available technician teams.',steps:[
    'Add a technician/team under Roadside dispatch with supported vehicle categories and contact details.',
    'Review a request, accept it, assign an available team and enter the confirmed ETA if known.',
    'Update On The Way, Arrived and Completed only when those events actually happen. Record work and charges.']},
  {page:'services',icon:Wrench,title:'Maintain service history',description:'Review completed bookings and record other completed maintenance.',steps:[
    'Open Service history → Record service. Select the vehicle and enter actual work, date, mileage and costs.',
    'Avoid recording a completed booking or roadside repair twice. Update odometer from inventory when needed.']},
  {page:'documents',icon:FileText,title:'Manage documents and renewals',description:'Keep expiry information for vehicle documents.',steps:[
    'Choose Documents → Add document; enter the actual document type, reference and expiry date.',
    'Use Renew / edit after a real renewal. These records are not government verification.']}
];
const customerTopics:Topic[]=[
  {page:'vehicles',icon:CarFront,title:'View your own vehicles',description:'Your account displays vehicles assigned to you through the dealer.',steps:[
    'Open My vehicles and choose a vehicle category or All.',
    'Review registration, mileage and service due status. If a purchase is missing, contact your dealer to check ownership.']},
  {page:'bookings',icon:CalendarDays,title:'Book a workshop service',description:'Request maintenance for an owned vehicle.',steps:[
    'Open Book a service → Book service. Select vehicle, service center and service type.',
    'Choose a preferred date, add symptoms or notes and submit. Wait for dealer confirmation.',
    'Return to the booking list to see the confirmed appointment, progress and final charge when recorded.']},
  {page:'roadside',icon:LifeBuoy,title:'Request roadside assistance',description:'Report a breakdown and follow the dealer’s response.',steps:[
    'If anyone is injured or in immediate danger, contact emergency services first.',
    'Open Roadside help → Request help, select your vehicle and problem, and describe what happened.',
    'Use Share current location if you consent, or enter a road/landmark. Submit the request.',
    'Check the assigned team, reported ETA and status. Submission alone does not guarantee a technician has been dispatched.']},
  {page:'services',icon:Wrench,title:'Read your service booklet',description:'Review completed servicing and roadside repairs.',steps:[
    'Open Service booklet to view saved work, dates, odometer and recorded charges.',
    'Contact the dealer if information is missing or incorrect.']},
  {page:'documents',icon:FileText,title:'Check document expiry',description:'Stay aware of upcoming renewals.',steps:[
    'Open My documents and check reference, expiry date and status.',
    'Arrange renewals with the appropriate authority and ask your dealer to update records.']},
  {page:'centers',icon:MapPin,title:'Find a service center',description:'Browse registered workshops and dealer-configured estimates.',steps:[
    'Open Service centers to review address, phone, listed hours and packages.',
    'Call to confirm availability and actual charges before visiting.']}
];
const commonTopics:Topic[]=[
  {page:'map',icon:MapPin,title:'Maps, directions and device location',description:'Use saved coordinates rather than an imaginary live GPS feed.',steps:[
    'Open the location map. If map tiles fail, use the location directory and Google Maps directions links.',
    'Use my device location only with browser permission. It is a local preview, not continuous vehicle tracking.']},
  {page:'notifications',icon:Bell,title:'Check in-app notifications',description:'Review account and service updates.',steps:[
    'Click the bell at the top of the workspace. Read new updates and mark them read.',
    'SMS, email and WhatsApp delivery are not automatically included.']}
];
const bookingStatuses:string[]=['Pending — waiting for review','Confirmed — appointment accepted','In progress — service underway','Completed — recorded work finished','Cancelled — booking closed'];
const roadsideStatuses:string[]=['Pending — request received','Accepted — dealer accepted the request','Assigned — team allocated','On the way — team reported departure','Arrived — team reported arrival','Completed / Cancelled — case closed'];
const faqs:{q:string;a:string}[]=[
  {q:'Why is my vehicle list empty?',a:'Dealers must register vehicles; owners see a vehicle after a sale links it to their account. Check the category filter and refresh.'},
  {q:'Does FleetTrack track cars live?',a:'No connected GPS provider is currently available. A real feed needs installed hardware, an authorized provider and explicit owner consent. Google Maps links only display or navigate to known locations.'},
  {q:'Is my device location shared automatically?',a:'No. The map preview stays on your device. Coordinates captured for roadside help are shared when you submit that request.'},
  {q:'How do I sign out?',a:'Open the sidebar and select Sign out. Choose your account type on the sign-in page.'}
];
export function UserGuide({dealer,onNavigate}:{dealer:boolean;onNavigate:(page:Target)=>void}){
  const [query,setQuery]=useState('');
  const topics=[...(dealer?dealerTopics:customerTopics),...commonTopics];
  const term=query.trim().toLowerCase();
  const shown=topics.filter(topic=>!term||[topic.title,topic.description,...topic.steps].join(' ').toLowerCase().includes(term));
  return <section className="ft-guide" aria-label={'User guide'}>
    <header className="ft-guide-intro">
      <div className="ft-guide-book"><BookOpen size={34}/></div>
      <div><span className="ft-guide-kicker">{dealer?'DEALER HANDBOOK':'OWNER HANDBOOK'}</span>
      <h2>{dealer?'Run your dealership with FleetTrack BD.':'Manage your vehicle with FleetTrack BD.'}</h2>
      <p>{dealer?'A connected system for inventory, ownership, workshop service, roadside requests and renewal records.':'Your personal portal for owned vehicles, service appointments, roadside help and document records.'}</p></div>
    </header>
    <div className="ft-guide-toolbar"><h3>{'Explore your workspace'}</h3>
      <label className="ft-guide-search"><Search size={17}/><input type="search" value={query} onChange={e=>setQuery(e.target.value)} aria-label={'Search guide'} placeholder={'Search guide…'}/></label></div>
    <div className="ft-guide-grid">{shown.map((topic)=>{
      const Icon=topic.icon;
      return <article className="ft-guide-card" key={topic.page} data-topic={topic.page}>
        <div className="ft-guide-card-head"><span className="ft-guide-icon"><Icon size={23}/></span><div><h3>{topic.title}</h3><p>{topic.description}</p></div></div>
        <ol>{topic.steps.map((step,i)=><li key={i}><span>{i+1}</span><p>{step}</p></li>)}</ol>
        <button type="button" onClick={()=>onNavigate(topic.page)}>{'Open this section'}<ArrowRight size={16}/></button>
      </article>;
    })}</div>
    {!shown.length&&<p className="ft-guide-empty" role="status">{'No matching guide topics. Try another search.'}</p>}
    <section className="ft-guide-status"><h3>{'Understand request statuses'}</h3><div className="ft-guide-status-grid">
      <div><h4><CalendarDays size={19}/>{'Service bookings'}</h4><ol>{bookingStatuses.map(p=><li key={p}>{p}</li>)}</ol></div>
      <div><h4><LifeBuoy size={19}/>{'Roadside assistance'}</h4><ol>{roadsideStatuses.map(p=><li key={p}>{p}</li>)}</ol></div></div></section>
    <div className="ft-guide-privacy"><ShieldCheck size={24}/><div><strong>{'Your location and privacy'}</strong><p>{'Live sync refers to application updates, not live vehicle GPS. Customer location access must be authorized. '}</p></div></div>
    <section className="ft-guide-faq"><h3>{'Frequently asked questions'}</h3>{faqs.map(f=><details key={f.q}><summary>{f.q}</summary><p>{f.a}</p></details>)}</section>
    <button className="btn primary" type="button" onClick={()=>onNavigate('overview')}><LayoutDashboard size={17}/>{'Back to dashboard'}</button>
  </section>;
}
