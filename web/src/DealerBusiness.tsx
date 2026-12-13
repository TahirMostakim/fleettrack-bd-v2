import {useState} from 'react';
import {Activity, ArrowRight, CarFront, CheckCircle2, ClipboardList, FileText, LifeBuoy, MapPin, Users, Wrench, CalendarDays, Search, Plus} from 'lucide-react';
import type {LucideIcon} from 'lucide-react';
import type {Overview} from './types';

type BusinessPage='sold'|'earnings'|'registration'|'serviceHub';
type Destination=BusinessPage|'vehicles'|'sales'|'customers'|'bookings'|'roadside'|'services'|'centers'|'documents'|'map';
type Nav=(page:Destination)=>void;
const categories=['Car','Motorcycle','CNG','Truck','Bus'];
const number=(v:number|string|null|undefined)=>Number(v??0)||0;
const sum=(rows:Overview['revenue'],key:'sale_total'|'service_total'|'roadside_total')=>(rows??[]).reduce((total,r)=>total+number(r[key]),0);
const short=(v?:string|null)=>v?String(v).slice(0,10):'—';
const locale = 'en-BD';
const money = (value:number) => '৳ ' + value.toLocaleString(locale,{maximumFractionDigits:2});
export function DealerQuickView({data,onNavigate}:{data:Overview;onNavigate:Nav}){
 const registered=data.vehicles.filter(v=>Boolean(v.registration_number?.trim())).length;
 const total=data.revenue?sum(data.revenue,'sale_total')+sum(data.revenue,'service_total')+sum(data.revenue,'roadside_total'):null;
 const cards:{title:string;value:string|number;detail:string;page:Destination;icon:LucideIcon}[]=[
  {title:'Vehicles in stock',value:data.vehicles.filter(v=>v.status==='in_stock').length,detail:'Manage inventory',page:'vehicles',icon:CarFront},
  {title:'Sold vehicles',value:data.vehicles.filter(v=>v.status==='sold').length,detail:data.vehicles.filter(v=>v.status==='sold'&&v.category==='Motorcycle').length+' motorcycles sold',page:'sold',icon:CheckCircle2},
  {title:'Gross revenue',value:total===null?'—':money(total),detail:'Sales and completed services',page:'earnings',icon:Activity},
  {title:'Registrations',value:registered,detail:(data.vehicles.length-registered)+' without a number',page:'registration',icon:ClipboardList},
  {title:'Registered customers',value:data.customers.length,detail:'Manage customer accounts',page:'customers',icon:Users},
  {title:'Open bookings',value:data.bookings.filter(b=>!['completed','cancelled'].includes(b.status)).length,detail:'Active workshop bookings',page:'serviceHub',icon:Wrench}
 ];
 return <section className="ft-business-quick"><div className="ft-business-grid">{cards.map(c=><button type="button" className="ft-business-tile" key={c.page} onClick={()=>onNavigate(c.page)} data-kind={c.page}><span className="ft-business-icon"><c.icon size={22}/></span><span>{c.title}</span><strong>{c.value}</strong><small>{c.detail} <ArrowRight size={14}/></small></button>)}</div></section>;
}
export function DealerBusiness({page,data,onNavigate,onRegistration,onAddDocument,onSale}:{page:BusinessPage;data:Overview;onNavigate:Nav;onRegistration:(id:string)=>void;onAddDocument:()=>void;onSale:()=>void}){
 const [category,setCategory]=useState('all');
 const [query,setQuery]=useState('');
 const [month,setMonth]=useState('all');
 const [registrationFilter,setRegistrationFilter]=useState('all');
 const vehicleMap=new Map(data.vehicles.map(v=>[v.id,v]));
 const matches=(...values:(string|null|undefined)[])=>values.join(' ').toLowerCase().includes(query.trim().toLowerCase());
 const catMatches=(value?:string)=>category==='all'||value===category;
 const filter=<div className="ft-business-filter"><label><span>{'Vehicle type'}</span><select value={category} onChange={e=>setCategory(e.target.value)}><option value="all">{'All'}</option>{categories.map(c=><option key={c} value={c}>{c}</option>)}</select></label><label><span>{'Search records'}</span><div className="ft-business-search"><Search size={16}/><input type="search" value={query} onChange={e=>setQuery(e.target.value)} placeholder={'Model, number or owner…'}/></div></label></div>;
 const empty=<div className="ft-business-empty">{'No matching records.'}</div>;
 if(page==='sold'){
  const sales=data.sales.filter(s=>catMatches(vehicleMap.get(s.vehicle_id)?.category)&&matches(s.make,s.model,s.customer_name,s.invoice_number,vehicleMap.get(s.vehicle_id)?.registration_number,vehicleMap.get(s.vehicle_id)?.chassis_number));
  return <section className="ft-business-panel"><header><div><h3>{'Sold vehicles by category'}</h3><p>{'Actual invoices and ownership records, including sold motorcycles.'}</p></div><button className="btn primary" onClick={onSale}><Plus size={16}/>{'Record sale'}</button></header>
   <div className="ft-business-categories">{categories.map(c=><button type="button" key={c} aria-pressed={category===c} onClick={()=>setCategory(category===c?'all':c)}><span>{c}</span><strong>{data.vehicles.filter(v=>v.status==='sold'&&v.category===c).length}</strong></button>)}</div>
   {filter}<p className="ft-business-total">{sales.length} {'matching sales'} · {money(sales.reduce((n,s)=>n+number(s.sale_price),0))}</p>
   {sales.length?<div className="table-scroll"><table><thead><tr>{['Vehicle','Owner','Invoice','Sale date','Amount','Registration'].map(h=><th key={h}>{h}</th>)}</tr></thead><tbody>{sales.map(s=><tr key={s.id}><td><strong>{s.make} {s.model}</strong><small>{vehicleMap.get(s.vehicle_id)?.category??''}</small></td><td>{s.customer_name}</td><td>{s.invoice_number}</td><td>{short(s.sold_at)}</td><td>{money(number(s.sale_price))}</td><td>{vehicleMap.get(s.vehicle_id)?.registration_number||'—'}</td></tr>)}</tbody></table></div>:empty}</section>;
 }
 if(page==='earnings'){
  const all=data.revenue??[];
  const rows=all.filter(r=>month==='all'||r.month===month);
  const values=[sum(rows,'sale_total'),sum(rows,'service_total'),sum(rows,'roadside_total')];
  const total=values.reduce((n,v)=>n+v,0);
  const labels:string[]=['Vehicle sales','Workshop & other completed service','Roadside completed charges'];
  const monthLabel=(m:string)=>new Date(m+'-01T12:00:00Z').toLocaleDateString(locale,{month:'long',year:'numeric',timeZone:'UTC'});
  return <section className="ft-business-panel"><header><div><h3>{'Revenue report'}</h3><p>{'All recorded sales and completed charges; each service record counted once.'}</p></div><label className="ft-business-month"><span>{'Period'}</span><select value={month} onChange={e=>setMonth(e.target.value)}><option value="all">{'All time'}</option>{all.map(r=><option key={r.month} value={r.month}>{monthLabel(r.month)}</option>)}</select></label></header>
   {!data.revenue?<p className="ft-business-empty">{'Revenue data unavailable. Refresh records and check the updated API.'}</p>:<>
   <div className="ft-business-revenue"><span>{'Total recorded gross revenue'}</span><strong>{money(total)}</strong><p>{'Not net profit or confirmed cash received.'}</p></div>
   <div className="ft-business-breakdown">{values.map((v,i)=><div key={i}><span>{labels[i]}</span><strong>{money(v)}</strong><div className="ft-business-bar"><span style={{width:(total>0?Math.min(100,Math.max(0,v/total*100)):0)+'%'}}/></div></div>)}</div>
   {rows.length?<div className="table-scroll"><table><thead><tr>{['Month',...labels,'Total'].map(h=><th key={h}>{h}</th>)}</tr></thead><tbody>{rows.map(r=><tr key={r.month}><td>{monthLabel(r.month)}</td><td>{money(number(r.sale_total))}</td><td>{money(number(r.service_total))}</td><td>{money(number(r.roadside_total))}</td><td><strong>{money(number(r.sale_total)+number(r.service_total)+number(r.roadside_total))}</strong></td></tr>)}</tbody></table></div>:empty}</>}
   <p className="form-note">{'Expenses, inventory purchase costs, refunds, payment collection and net profit are not tracked here. Package estimates and pending bookings are excluded.'}</p></section>;
 }
 if(page==='registration'){
  const owners=new Map(data.customers.map(c=>[c.id,c.full_name]));
  const rows=data.vehicles.filter(v=>catMatches(v.category)&&matches(v.make,v.model,v.registration_number,v.chassis_number,owners.get(v.customer_id??''))&&(registrationFilter==='all'||(registrationFilter==='recorded')===Boolean(v.registration_number?.trim())));
  return <section className="ft-business-panel"><header><div><h3>{'Vehicle registration records'}</h3><p>{'Find missing registration numbers and save actually issued numbers.'}</p></div><button className="btn primary" onClick={onAddDocument}><Plus size={16}/>{'Add document'}</button></header>{filter}
   <div className="ft-business-categories">{[['all','All vehicles'],['recorded','Number recorded'],['missing','Number not recorded']].map(([id,label])=><button key={id} aria-pressed={registrationFilter===id} onClick={()=>setRegistrationFilter(id)}>{label}<strong>{id==='all'?data.vehicles.length:data.vehicles.filter(v=>Boolean(v.registration_number?.trim())===(id==='recorded')).length}</strong></button>)}</div>
   {rows.length?<div className="table-scroll"><table><thead><tr>{['Vehicle','Owner','Chassis / VIN','Registration','Action'].map(h=><th key={h}>{h}</th>)}</tr></thead><tbody>{rows.map(v=><tr key={v.id}><td><strong>{v.make} {v.model}</strong><small>{v.category}</small></td><td>{owners.get(v.customer_id??'')??'—'}</td><td>{v.chassis_number}</td><td>{v.registration_number||'Not recorded'}</td><td><button className="btn muted" onClick={()=>onRegistration(v.id)}>{'Update registration'}</button></td></tr>)}</tbody></table></div>:empty}
   <p className="form-note">{'Internal recordkeeping only: this does not submit BRTA applications or verify legal registration status.'}</p><button className="btn muted" onClick={()=>onNavigate('documents')}><FileText size={16}/>{'Documents'}<ArrowRight size={15}/></button></section>;
 }
 const services:{page:Destination;title:string;detail:string;count:number;icon:LucideIcon}[]=[
  {page:'bookings',title:'Workshop bookings',detail:'Confirm dates and service progress',count:data.bookings.filter(b=>!['completed','cancelled'].includes(b.status)).length,icon:CalendarDays},
  {page:'roadside',title:'Roadside dispatch',detail:'Review requests and technician assignments',count:data.requests.filter(r=>!['completed','cancelled'].includes(r.status)).length,icon:LifeBuoy},
  {page:'services',title:'Completed service history',detail:'Recent recorded maintenance and repairs',count:data.services.length,icon:Wrench},
  {page:'centers',title:'Workshops',detail:'Locations, service packages and prices',count:data.centers.length,icon:MapPin},
  {page:'documents',title:'Document services',detail:'Renewals and expiry records',count:data.documents.length,icon:FileText},
  {page:'earnings',title:'Revenue history',detail:'Monthly recorded sales and service charges',count:data.revenue?.length??0,icon:Activity}
 ];
 return <section className="ft-business-panel"><header><div><h3>{'After-sales service center'}</h3><p>{'Open a module to manage its real records.'}</p></div></header><div className="ft-business-grid">{services.map(s=><button type="button" key={s.page} className="ft-business-tile" data-kind={s.page} onClick={()=>onNavigate(s.page)}><span className="ft-business-icon"><s.icon size={22}/></span><span>{s.title}</span><strong>{s.count}</strong><small>{s.detail} <ArrowRight size={14}/></small></button>)}</div></section>;
}
