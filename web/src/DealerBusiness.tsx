import {useState} from 'react';
import {Activity, ArrowRight, CarFront, CheckCircle2, ClipboardList, FileText, LifeBuoy, MapPin, Users, Wrench, CalendarDays, Search, Plus} from 'lucide-react';
import type {LucideIcon} from 'lucide-react';
import type {Overview} from './types';
import {useLanguage} from './Language';

type Pair=readonly [string,string];
type BusinessPage='sold'|'earnings'|'registration'|'serviceHub';
type Destination=BusinessPage|'vehicles'|'sales'|'customers'|'bookings'|'roadside'|'services'|'centers'|'documents'|'map';
type Nav=(page:Destination)=>void;
const categories=['Car','Motorcycle','CNG','Truck','Bus'];
const number=(v:number|string|null|undefined)=>Number(v??0)||0;
const sum=(rows:Overview['revenue'],key:'sale_total'|'service_total'|'roadside_total')=>(rows??[]).reduce((total,r)=>total+number(r[key]),0);
const short=(v?:string|null)=>v?String(v).slice(0,10):'—';
function useLabels(){
 const {language,t}=useLanguage();
 return {t,L:(p:Pair)=>p[language==='bn'?1:0],money:(v:number)=>'৳ '+v.toLocaleString(language==='bn'?'bn-BD':'en-BD',{maximumFractionDigits:2}),locale:language==='bn'?'bn-BD':'en-BD'};
}
export function DealerQuickView({data,onNavigate}:{data:Overview;onNavigate:Nav}){
 const {L,money}=useLabels();
 const registered=data.vehicles.filter(v=>Boolean(v.registration_number?.trim())).length;
 const total=data.revenue?sum(data.revenue,'sale_total')+sum(data.revenue,'service_total')+sum(data.revenue,'roadside_total'):null;
 const cards:{title:Pair;value:string|number;detail:Pair;page:Destination;icon:LucideIcon}[]=[
  {title:['Vehicles in stock','স্টকে থাকা যানবাহন'],value:data.vehicles.filter(v=>v.status==='in_stock').length,detail:['Manage inventory','স্টক পরিচালনা করুন'],page:'vehicles',icon:CarFront},
  {title:['Sold vehicles','বিক্রি হওয়া যানবাহন'],value:data.vehicles.filter(v=>v.status==='sold').length,detail:[data.vehicles.filter(v=>v.status==='sold'&&v.category==='Motorcycle').length+' motorcycles sold',data.vehicles.filter(v=>v.status==='sold'&&v.category==='Motorcycle').length+' মোটরসাইকেল বিক্রি'],page:'sold',icon:CheckCircle2},
  {title:['Recorded gross revenue','রেকর্ডকৃত মোট রাজস্ব'],value:total===null?'—':money(total),detail:['Sales + completed service charges','বিক্রয় + সম্পন্ন সার্ভিস চার্জ'],page:'earnings',icon:Activity},
  {title:['Registration numbers recorded','রেজিস্ট্রেশন নম্বর সংরক্ষিত'],value:registered,detail:[(data.vehicles.length-registered)+' without a number',(data.vehicles.length-registered)+' নম্বরবিহীন'],page:'registration',icon:ClipboardList},
  {title:['Registered customers','নিবন্ধিত গ্রাহক'],value:data.customers.length,detail:['Manage customer accounts','গ্রাহক অ্যাকাউন্ট পরিচালনা'],page:'customers',icon:Users},
  {title:['After-sales services','বিক্রয়োত্তর সার্ভিস'],value:data.bookings.filter(b=>!['completed','cancelled'].includes(b.status)).length,detail:['Active workshop bookings','চলমান ওয়ার্কশপ বুকিং'],page:'serviceHub',icon:Wrench}
 ];
 return <section className="ft-business-quick"><h3>{L(['Dealership business overview','ডিলারশিপ ব্যবসার সারসংক্ষেপ'])}</h3><div className="ft-business-grid">{cards.map(c=><button type="button" className="ft-business-tile" key={c.page} onClick={()=>onNavigate(c.page)} data-kind={c.page}><span className="ft-business-icon"><c.icon size={22}/></span><span>{L(c.title)}</span><strong>{c.value}</strong><small>{L(c.detail)} <ArrowRight size={14}/></small></button>)}</div></section>;
}
export function DealerBusiness({page,data,onNavigate,onRegistration,onAddDocument,onSale}:{page:BusinessPage;data:Overview;onNavigate:Nav;onRegistration:(id:string)=>void;onAddDocument:()=>void;onSale:()=>void}){
 const {L,t,money,locale}=useLabels();
 const [category,setCategory]=useState('all');
 const [query,setQuery]=useState('');
 const [month,setMonth]=useState('all');
 const [registrationFilter,setRegistrationFilter]=useState('all');
 const vehicleMap=new Map(data.vehicles.map(v=>[v.id,v]));
 const matches=(...values:(string|null|undefined)[])=>values.join(' ').toLowerCase().includes(query.trim().toLowerCase());
 const catMatches=(value?:string)=>category==='all'||value===category;
 const filter=<div className="ft-business-filter"><label><span>{L(['Vehicle type','যানবাহনের ধরন'])}</span><select value={category} onChange={e=>setCategory(e.target.value)}><option value="all">{t('All')}</option>{categories.map(c=><option key={c} value={c}>{t(c)}</option>)}</select></label><label><span>{L(['Search records','তথ্য খুঁজুন'])}</span><div className="ft-business-search"><Search size={16}/><input type="search" value={query} onChange={e=>setQuery(e.target.value)} placeholder={L(['Model, number or owner…','মডেল, নম্বর বা মালিক…'])}/></div></label></div>;
 const empty=<div className="ft-business-empty">{L(['No matching records.','মিল পাওয়া যায়নি।'])}</div>;
 if(page==='sold'){
  const sales=data.sales.filter(s=>catMatches(vehicleMap.get(s.vehicle_id)?.category)&&matches(s.make,s.model,s.customer_name,s.invoice_number,vehicleMap.get(s.vehicle_id)?.registration_number,vehicleMap.get(s.vehicle_id)?.chassis_number));
  return <section className="ft-business-panel"><header><div><h3>{L(['Sold vehicles by category','ধরন অনুযায়ী বিক্রি হওয়া যানবাহন'])}</h3><p>{L(['Actual invoices and ownership records, including sold motorcycles.','বিক্রি হওয়া মোটরসাইকেলসহ প্রকৃত ইনভয়েস ও মালিকানার তথ্য।'])}</p></div><button className="btn primary" onClick={onSale}><Plus size={16}/>{t('Record sale')}</button></header>
   <div className="ft-business-categories">{categories.map(c=><button type="button" key={c} aria-pressed={category===c} onClick={()=>setCategory(category===c?'all':c)}><span>{t(c)}</span><strong>{data.vehicles.filter(v=>v.status==='sold'&&v.category===c).length}</strong></button>)}</div>
   {filter}<p className="ft-business-total">{sales.length} {L(['matching sales','মিলযুক্ত বিক্রয়'])} · {money(sales.reduce((n,s)=>n+number(s.sale_price),0))}</p>
   {sales.length?<div className="table-scroll"><table><thead><tr>{['Vehicle','Owner','Invoice','Sale date','Amount','Registration'].map(h=><th key={h}>{t(h)}</th>)}</tr></thead><tbody>{sales.map(s=><tr key={s.id}><td><strong>{s.make} {s.model}</strong><small>{t(vehicleMap.get(s.vehicle_id)?.category??'')}</small></td><td>{s.customer_name}</td><td>{s.invoice_number}</td><td>{short(s.sold_at)}</td><td>{money(number(s.sale_price))}</td><td>{vehicleMap.get(s.vehicle_id)?.registration_number||'—'}</td></tr>)}</tbody></table></div>:empty}</section>;
 }
 if(page==='earnings'){
  const all=data.revenue??[];
  const rows=all.filter(r=>month==='all'||r.month===month);
  const values=[sum(rows,'sale_total'),sum(rows,'service_total'),sum(rows,'roadside_total')];
  const total=values.reduce((n,v)=>n+v,0);
  const labels:Pair[]=[['Vehicle sales','যানবাহন বিক্রয়'],['Workshop & other completed service','ওয়ার্কশপ ও অন্যান্য সম্পন্ন সার্ভিস'],['Roadside completed charges','সম্পন্ন রোডসাইড চার্জ']];
  const monthLabel=(m:string)=>new Date(m+'-01T12:00:00Z').toLocaleDateString(locale,{month:'long',year:'numeric',timeZone:'UTC'});
  return <section className="ft-business-panel"><header><div><h3>{L(['Revenue report','রাজস্ব প্রতিবেদন'])}</h3><p>{L(['All recorded sales and completed charges; each service record counted once.','সব রেকর্ডকৃত বিক্রয় ও সম্পন্ন চার্জ; প্রতিটি সার্ভিস একবার গণনা করা হয়।'])}</p></div><label className="ft-business-month"><span>{L(['Period','সময়কাল'])}</span><select value={month} onChange={e=>setMonth(e.target.value)}><option value="all">{L(['All time','সব সময়'])}</option>{all.map(r=><option key={r.month} value={r.month}>{monthLabel(r.month)}</option>)}</select></label></header>
   {!data.revenue?<p className="ft-business-empty">{L(['Revenue data unavailable. Refresh records and check the updated API.','রাজস্ব তথ্য পাওয়া যাচ্ছে না। আপডেটকৃত API পরীক্ষা করে রিফ্রেশ করুন।'])}</p>:<>
   <div className="ft-business-revenue"><span>{L(['Total recorded gross revenue','রেকর্ডকৃত মোট স্থূল রাজস্ব'])}</span><strong>{money(total)}</strong><p>{L(['Not net profit or confirmed cash received.','নিট লাভ বা নিশ্চিত নগদ আদায় নয়।'])}</p></div>
   <div className="ft-business-breakdown">{values.map((v,i)=><div key={i}><span>{L(labels[i])}</span><strong>{money(v)}</strong><div className="ft-business-bar"><span style={{width:(total>0?Math.min(100,Math.max(0,v/total*100)):0)+'%'}}/></div></div>)}</div>
   {rows.length?<div className="table-scroll"><table><thead><tr>{[L(['Month','মাস']),...labels.map(L),L(['Total','মোট'])].map(h=><th key={h}>{h}</th>)}</tr></thead><tbody>{rows.map(r=><tr key={r.month}><td>{monthLabel(r.month)}</td><td>{money(number(r.sale_total))}</td><td>{money(number(r.service_total))}</td><td>{money(number(r.roadside_total))}</td><td><strong>{money(number(r.sale_total)+number(r.service_total)+number(r.roadside_total))}</strong></td></tr>)}</tbody></table></div>:empty}</>}
   <p className="form-note">{L(['Expenses, inventory purchase costs, refunds, payment collection and net profit are not tracked here. Package estimates and pending bookings are excluded.','এখানে ব্যয়, স্টকের ক্রয়মূল্য, ফেরত, টাকা আদায় ও নিট লাভ হিসাব করা হয় না। আনুমানিক প্যাকেজ মূল্য ও অপেক্ষমাণ বুকিং বাদ দেওয়া হয়েছে।'])}</p></section>;
 }
 if(page==='registration'){
  const owners=new Map(data.customers.map(c=>[c.id,c.full_name]));
  const rows=data.vehicles.filter(v=>catMatches(v.category)&&matches(v.make,v.model,v.registration_number,v.chassis_number,owners.get(v.customer_id??''))&&(registrationFilter==='all'||(registrationFilter==='recorded')===Boolean(v.registration_number?.trim())));
  return <section className="ft-business-panel"><header><div><h3>{L(['Vehicle registration records','যানবাহনের রেজিস্ট্রেশন তথ্য'])}</h3><p>{L(['Find missing registration numbers and save actually issued numbers.','নম্বরবিহীন যানবাহন খুঁজে প্রকৃত ইস্যুকৃত নম্বর সংরক্ষণ করুন।'])}</p></div><button className="btn primary" onClick={onAddDocument}><Plus size={16}/>{t('Add document')}</button></header>{filter}
   <div className="ft-business-categories">{[['all',L(['All vehicles','সব যানবাহন'])],['recorded',L(['Number recorded','নম্বর সংরক্ষিত'])],['missing',L(['Number not recorded','নম্বর সংরক্ষিত নেই'])]].map(([id,label])=><button key={id} aria-pressed={registrationFilter===id} onClick={()=>setRegistrationFilter(id)}>{label}<strong>{id==='all'?data.vehicles.length:data.vehicles.filter(v=>Boolean(v.registration_number?.trim())===(id==='recorded')).length}</strong></button>)}</div>
   {rows.length?<div className="table-scroll"><table><thead><tr>{[t('Vehicle'),t('Owner'),L(['Chassis / VIN','চেসিস / VIN']),t('Registration'),t('Action')].map(h=><th key={h}>{h}</th>)}</tr></thead><tbody>{rows.map(v=><tr key={v.id}><td><strong>{v.make} {v.model}</strong><small>{t(v.category)}</small></td><td>{owners.get(v.customer_id??'')??'—'}</td><td>{v.chassis_number}</td><td>{v.registration_number||L(['Not recorded','সংরক্ষিত নেই'])}</td><td><button className="btn muted" onClick={()=>onRegistration(v.id)}>{L(['Update registration','রেজিস্ট্রেশন আপডেট'])}</button></td></tr>)}</tbody></table></div>:empty}
   <p className="form-note">{L(['Internal recordkeeping only: this does not submit BRTA applications or verify legal registration status.','শুধু অভ্যন্তরীণ তথ্য সংরক্ষণ: এটি BRTA আবেদন জমা দেয় না বা আইনগত নিবন্ধন যাচাই করে না।'])}</p><button className="btn muted" onClick={()=>onNavigate('documents')}><FileText size={16}/>{t('Documents')}<ArrowRight size={15}/></button></section>;
 }
 const services:{page:Destination;title:Pair;detail:Pair;count:number;icon:LucideIcon}[]=[
  {page:'bookings',title:['Workshop bookings','ওয়ার্কশপ বুকিং'],detail:['Confirm dates and service progress','তারিখ ও অগ্রগতি নিশ্চিত করুন'],count:data.bookings.filter(b=>!['completed','cancelled'].includes(b.status)).length,icon:CalendarDays},
  {page:'roadside',title:['Roadside dispatch','রোডসাইড ডিসপ্যাচ'],detail:['Review requests and technician assignments','অনুরোধ ও টেকনিশিয়ান বরাদ্দ দেখুন'],count:data.requests.filter(r=>!['completed','cancelled'].includes(r.status)).length,icon:LifeBuoy},
  {page:'services',title:['Completed service history','সম্পন্ন সার্ভিসের ইতিহাস'],detail:['Recent recorded maintenance and repairs','সাম্প্রতিক রক্ষণাবেক্ষণ ও মেরামত'],count:data.services.length,icon:Wrench},
  {page:'centers',title:['Workshops','ওয়ার্কশপ'],detail:['Locations, service packages and prices','লোকেশন, সার্ভিস প্যাকেজ ও মূল্য'],count:data.centers.length,icon:MapPin},
  {page:'documents',title:['Document services','কাগজপত্র সেবা'],detail:['Renewals and expiry records','নবায়ন ও মেয়াদের তথ্য'],count:data.documents.length,icon:FileText},
  {page:'earnings',title:['Revenue history','রাজস্বের ইতিহাস'],detail:['Monthly recorded sales and service charges','মাসিক বিক্রয় ও সার্ভিস চার্জ'],count:data.revenue?.length??0,icon:Activity}
 ];
 return <section className="ft-business-panel"><header><div><h3>{L(['After-sales service center','বিক্রয়োত্তর সার্ভিস কেন্দ্র'])}</h3><p>{L(['Open a module to manage its real records.','প্রকৃত তথ্য পরিচালনার জন্য সেকশন খুলুন।'])}</p></div></header><div className="ft-business-grid">{services.map(s=><button type="button" key={s.page} className="ft-business-tile" data-kind={s.page} onClick={()=>onNavigate(s.page)}><span className="ft-business-icon"><s.icon size={22}/></span><span>{L(s.title)}</span><strong>{s.count}</strong><small>{L(s.detail)} <ArrowRight size={14}/></small></button>)}</div></section>;
}
