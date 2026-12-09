import {useEffect,useState,useRef,type FormEvent} from 'react';
import {io} from 'socket.io-client';
import {api,post,patch,base} from './api';
import {useLanguage} from './Language';
import type {User} from './types';
import {MessageCircle,Send,Search,Package,Plus,Truck,RefreshCcw} from 'lucide-react';
import './commerce.css';

type Contact={id:string;full_name:string};
type Message={id:string;sender_id:string;sender_name:string;body:string;created_at:string};
type Part={id:string;sku:string;name:string;category:string;vehicle_types:string[];compatibility:string;price:number|string;stock:number;active:boolean};
type Order={id:string;part_id:string;part_name:string;customer_name:string;quantity:number;unit_price:number|string;delivery_address:string;contact_phone:string;fitment_note:string;status:string;created_at:string};
const categories=['Engine','Filters','Brakes','Electrical','Suspension','Tyres & wheels','Transmission','Lubricants','Body & lighting','Cooling','Air conditioning','Steering','Fuel system','Batteries','Accessories'];
const types=['Car','Motorcycle','CNG','Truck','Bus'];
const money=(n:number)=>'৳ '+n.toLocaleString('en-BD');
const date=(s:string)=>new Date(s).toLocaleString('en-BD',{timeZone:'Asia/Dhaka',dateStyle:'short',timeStyle:'short'});
function errorText(e:unknown){return e instanceof Error?e.message:'Request failed';}

function Conversation({user,contact}:{user:User;contact:Contact}){
 const {t}=useLanguage();
 const [messages,setMessages]=useState<Message[]>([]),[draft,setDraft]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false),[online,setOnline]=useState(false);
 const scroll=useRef<HTMLDivElement>(null);
 const generation=useRef(0);
 async function load(){
  const g=++generation.current;
  try{const rows=await api<Message[]>('/chat/'+contact.id);if(g===generation.current)setMessages(rows);}
  catch(e){if(g===generation.current)setError(errorText(e));}
 }
 useEffect(()=>{
  void load();
  const socket=io(base||window.location.origin,{withCredentials:true,path:'/socket.io'});
  socket.on('connect',()=>{setOnline(true);void load()});
  socket.on('disconnect',()=>setOnline(false));
  socket.on('connect_error',()=>setOnline(false));
  socket.on('chat:changed',(event:{customer_id:string})=>{if(event.customer_id===contact.id)void load()});
  const timer=window.setInterval(()=>void load(),15000);
  return()=>{generation.current++;socket.disconnect();clearInterval(timer)};
 },[contact.id]);
 useEffect(()=>{if(scroll.current)scroll.current.scrollTop=scroll.current.scrollHeight},[messages]);
 async function send(e:FormEvent){e.preventDefault();if(!draft.trim()||busy)return;setBusy(true);setError('');
  try{await post('/chat/'+contact.id,{body:draft.trim()});setDraft('');await load();}catch(e){setError(errorText(e))}finally{setBusy(false)}
 }
 return <section className="ft-conversation">
  <header><div className="ft-chat-avatar">{contact.full_name[0]}</div><div><strong>{contact.full_name}</strong><small>{t(online?'Live connection':'Reconnecting — messages refresh automatically')}</small></div><span className={'state-dot '+(online?'available':'busy')}/></header>
  <div className="ft-chat-history" ref={scroll} role="log" aria-live="polite">{messages.length?messages.map(m=><article key={m.id} className={'ft-chat-bubble '+(m.sender_id===user.id?'mine':'')}><small>{m.sender_id===user.id?t('You'):m.sender_name}</small><p>{m.body}</p><small>{date(m.created_at)}</small></article>):<p className="ft-commerce-empty">{t('Start a conversation about service, parts or roadside assistance.')}</p>}</div>
  {error&&<p className="error-notice" role="alert">{error}</p>}
  <form className="ft-chat-compose" onSubmit={send}><textarea aria-label={t('Message')} placeholder={t('Write a message…')} value={draft} onChange={e=>setDraft(e.target.value)} maxLength={2000} rows={2}/><button type="submit" className="btn primary" disabled={busy||!draft.trim()}><Send size={17}/>{t('Send')}</button></form>
 </section>
}
export function ChatPanel({user}:{user:User}){
 const {t}=useLanguage();const [contacts,setContacts]=useState<Contact[]>([]),[selected,setSelected]=useState(''),[search,setSearch]=useState(''),[error,setError]=useState('');
 useEffect(()=>{let active=true;api<Contact[]>('/chat/contacts').then(rows=>{if(active){setContacts(rows);setSelected(rows[0]?.id||'')}}).catch(e=>{if(active)setError(errorText(e))});return()=>{active=false}},[user.id]);
 const contact=contacts.find(c=>c.id===selected);
 return <section className="ft-chat-shell pane">
  {user.role==='dealer'&&<aside className="ft-chat-contacts"><h3>{t('Customer conversations')}</h3><label className="ft-commerce-search"><Search size={16}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder={t('Search customers')}/></label>{contacts.filter(c=>c.full_name.toLowerCase().includes(search.toLowerCase())).map(c=><button type="button" key={c.id} className={selected===c.id?'selected':''} onClick={()=>setSelected(c.id)}><span className="ft-chat-avatar">{c.full_name[0]}</span>{c.full_name}</button>)}</aside>}
  {error?<p className="error-notice">{error}</p>:contact?<Conversation key={contact.id} user={user} contact={contact}/>:<p className="ft-commerce-empty">{t('No conversations available')}</p>}
 </section>
}

// Original vector category illustrations. These are generic part-family pictures, not fitment photographs.
function PartArt({category}:{category:string}){
 const metal='#a5b4c8',dark='#35445a',accent='#4e8ad3';
 return <svg viewBox="0 0 240 132" role="img" aria-label={category+' illustration'} className="ft-part-art">
  <defs><linearGradient id="part-metal" x2="1" y2="1"><stop stopColor="#e1e8f1"/><stop offset="1" stopColor="#879bb5"/></linearGradient></defs>
  <ellipse cx="120" cy="112" rx="65" ry="8" fill="#3d5076" opacity=".15"/>
  <g stroke={dark} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round">
   {category==='Engine'?<><rect x="75" y="26" width="90" height="63" rx="9" fill={metal}/><rect x="85" y="18" width="70" height="21" rx="6" fill={dark}/><path d="M93 54h54v31H93zM101 85v19m38-19v19" fill="#e2e8f0"/><path d="M92 43h55M92 49h55" fill="none"/><circle cx="120" cy="70" r="13" fill={accent}/></>:
   category==='Filters'?<><path d="M79 33h82v62c0 18-82 18-82 0z" fill="#e7b15d"/><ellipse cx="120" cy="33" rx="41" ry="15" fill="#ced9e8"/><ellipse cx="120" cy="33" rx="19" ry="7" fill={dark}/>{[89,99,109,119,129,139,149].map(x=><path key={x} d={'M'+x+' 48v48'} stroke="#976523"/>)}</>:
   category==='Brakes'?<><circle cx="111" cy="66" r="47" fill={metal}/><circle cx="111" cy="66" r="33" fill="#dbe3ee"/><circle cx="111" cy="66" r="13" fill={dark}/>{[0,60,120,180,240,300].map(a=><circle key={a} cx={111+25*Math.cos(a*Math.PI/180)} cy={66+25*Math.sin(a*Math.PI/180)} r="3" fill={dark}/>)}<path d="M140 30q35 0 37 34v20h-27l-8-21z" fill="#e57662"/></>:
   (category==='Electrical'||category==='Batteries')?<><rect x="64" y="39" width="112" height="66" rx="9" fill={dark}/><rect x="75" y="29" width="90" height="19" rx="4" fill={metal}/><rect x="82" y="19" width="14" height="12" rx="2" fill="#e95f58"/><rect x="144" y="19" width="14" height="12" rx="2" fill={metal}/><rect x="79" y="58" width="82" height="33" rx="5" fill="#dee7f3"/><path d="M121 59l-12 16h12l-5 16 20-22h-14z" fill="#e8af43" stroke="none"/></>:
   category==='Suspension'?<><path d="M120 14v105" strokeWidth="10" stroke={dark}/><rect x="108" y="56" width="24" height="50" rx="7" fill={metal}/><path d="M120 25q-42 5-25 13l50 8q16 8-25 13t-25 13l50 8q16 8-25 13" stroke={accent} strokeWidth="8" fill="none"/><circle cx="120" cy="16" r="7" fill="#dbe3ee"/></>:
   category==='Tyres & wheels'?<><circle cx="120" cy="66" r="51" fill="#303b4b"/><circle cx="120" cy="66" r="34" fill={metal}/><circle cx="120" cy="66" r="28" fill="#e3eaf3"/>{[0,72,144,216,288].map(a=><path key={a} d="M120 66l-8-26h16z" fill={dark} transform={'rotate('+a+' 120 66)'}/>)}<circle cx="120" cy="66" r="9" fill={metal}/></>:
   category==='Transmission'?<><circle cx="103" cy="66" r="40" fill={metal}/><circle cx="103" cy="66" r="27" fill="#e6edf5"/><circle cx="103" cy="66" r="12" fill={dark}/>{Array.from({length:12},(_,i)=><rect key={i} x="97" y="20" width="12" height="12" rx="2" fill={metal} transform={'rotate('+i*30+' 103 66)'}/>)}<circle cx="159" cy="87" r="23" fill={accent}/><circle cx="159" cy="87" r="9" fill={dark}/></>:
   category==='Lubricants'?<><path d="M98 18h37v21l25 21v45H80V51l18-14z" fill={accent}/><rect x="100" y="11" width="33" height="16" rx="3" fill={dark}/><rect x="93" y="61" width="54" height="34" rx="4" fill="#e5edf7"/><path d="M120 67q-21 19 0 25 21-6 0-25z" fill="#dea549" stroke="none"/></>:
   category==='Body & lighting'?<><path d="M60 45q65-27 121 10l-10 39H74z" fill={metal}/><path d="M73 52q50-19 95 6l-7 24H81z" fill="#e6f0fa"/><ellipse cx="103" cy="66" rx="14" ry="12" fill="#ffe0a2"/><ellipse cx="144" cy="67" rx="14" ry="12" fill="#ffe0a2"/><path d="M78 88h83" stroke={accent} strokeWidth="5"/></>:
   category==='Air conditioning'?<><rect x="69" y="30" width="102" height="72" rx="9" fill={metal}/><circle cx="120" cy="66" r="30" fill={dark}/>{[0,90,180,270].map(a=><path key={a} d="M120 66q-7-23 4-24 18 5 4 24Z" fill="#dceaf7" transform={'rotate('+a+' 120 66)'}/>)}<circle cx="120" cy="66" r="7" fill={accent}/><path d="M69 45H50V20M171 90h20v22" strokeWidth="8" fill="none"/></>:
   category==='Steering'?<><circle cx="120" cy="65" r="45" fill="none" stroke={dark} strokeWidth="13"/><circle cx="120" cy="65" r="13" fill={metal}/><path d="M120 52V20M108 72L83 90M132 72l25 18" strokeWidth="10" fill="none"/><circle cx="120" cy="65" r="7" fill={accent}/></>:
   category==='Fuel system'?<><rect x="98" y="25" width="44" height="74" rx="6" fill={metal}/><rect x="105" y="17" width="30" height="18" rx="4" fill={dark}/><path d="M113 99v14h14V99M106 48h28M106 55h28" fill="none" strokeWidth="4"/><path d="M120 12v-6M142 39h23v20" fill="none" strokeWidth="6"/></>:
   category==='Accessories'?<><rect x="68" y="42" width="104" height="62" rx="8" fill={accent}/><path d="M102 42V28h36v14" fill="none" strokeWidth="6"/><rect x="103" y="59" width="34" height="28" rx="5" fill="#e3edf8"/><path d="M120 64v18m-9-9h18" stroke="#e66b62" strokeWidth="5"/></>:
   <><rect x="66" y="29" width="108" height="75" rx="6" fill={metal}/><rect x="77" y="37" width="86" height="59" fill={dark}/>{Array.from({length:12},(_,i)=><path key={i} d={'M'+(81+i*7)+' 40v53'} stroke="#b4c5da"/>)}<path d="M66 46H51V20M174 88h15v25" fill="none" strokeWidth="9"/><circle cx="120" cy="66" r="24" fill="#dae4f1"/><path d="M120 45v42m-21-21h42m-36-15 30 30m0-30-30 30" stroke={accent} strokeWidth="5"/></>}
  </g>
 </svg>
}
const orderNext:Record<string,string>={requested:'confirmed',preorder:'confirmed',confirmed:'dispatched',dispatched:'delivered'};
export function PartsPanel({user}:{user:User}){
 const {t}=useLanguage();const dealer=user.role==='dealer';
 const [parts,setParts]=useState<Part[]>([]),[orders,setOrders]=useState<Order[]>([]),[category,setCategory]=useState('all'),[vehicle,setVehicle]=useState('all'),[search,setSearch]=useState(''),[tab,setTab]=useState<'catalog'|'orders'>('catalog');
 const [selected,setSelected]=useState<Part|null>(null),[adding,setAdding]=useState(false),[error,setError]=useState(''),[success,setSuccess]=useState(''),[busy,setBusy]=useState(false),[quantity,setQuantity]=useState(1);
 const request=useRef(0);
 async function load(){const n=++request.current;try{const r=await api<{parts:Part[];orders:Order[]}>('/parts');if(n===request.current){setParts(r.parts);setOrders(r.orders)}}catch(e){if(n===request.current)setError(errorText(e))}}
 useEffect(()=>{void load();const socket=io(base||window.location.origin,{withCredentials:true,path:'/socket.io'});socket.on('connect',()=>void load());socket.on('parts:changed',()=>void load());const timer=window.setInterval(()=>void load(),20000);return()=>{request.current++;socket.disconnect();clearInterval(timer)}},[]);
 async function act(fn:()=>Promise<unknown>,message:string){if(busy)return;setBusy(true);setError('');setSuccess('');try{await fn();setSelected(null);setAdding(false);setSuccess(message);await load()}catch(e){setError(errorText(e))}finally{setBusy(false)}}
 const filtered=parts.filter(p=>(category==='all'||p.category===category)&&(vehicle==='all'||p.vehicle_types.includes(vehicle))&&(p.name+' '+p.sku).toLowerCase().includes(search.toLowerCase()));
 const current=selected?parts.find(p=>p.id===selected.id)||selected:null;
 function submit(e:FormEvent<HTMLFormElement>){e.preventDefault();const f=new FormData(e.currentTarget);const val=(key:string)=>String(f.get(key)||'');
  if(adding){void act(()=>post('/parts',{sku:val('sku'),name:val('name'),category:val('category'),vehicle_types:f.getAll('vehicle_types').map(String),compatibility:val('compatibility'),price:Number(val('price')),stock:Number(val('stock'))}),t('Part added'));return;}
  if(!current)return;
  if(dealer)void act(()=>patch('/parts/'+current.id,{stock:Number(val('stock')),price:Number(val('price')),active:f.get('active')==='on'}),t('Stock updated'));
  else void act(()=>post('/part-orders',{part_id:current.id,quantity,delivery_address:val('address'),contact_phone:val('phone'),fitment_note:val('fitment'),allow_preorder:f.get('allow_preorder')==='on'}),t('Order submitted'));
 }
 return <section className="ft-parts">
  <div className="ft-commerce-toolbar"><button className={'btn '+(tab==='catalog'?'primary':'muted')} onClick={()=>setTab('catalog')}><Package size={17}/>{t('Parts catalog')}</button><button className={'btn '+(tab==='orders'?'primary':'muted')} onClick={()=>setTab('orders')}><Truck size={17}/>{t(dealer?'Delivery orders':'My orders')} ({orders.length})</button><button className="btn muted" onClick={()=>void load()} aria-label={t('Refresh records')}><RefreshCcw size={16}/></button>{dealer&&<button className="btn primary" onClick={()=>{setSelected(null);setAdding(true);setError('')}}><Plus size={16}/>{t('Add part')}</button>}</div>
  {error&&<p className="error-notice" role="alert">{error}</p>}{success&&<p className="success-notice" role="status">{success}</p>}
  {tab==='catalog'&&<>
   <div className="ft-commerce-categories">{['all',...categories].map(c=><button key={c} className={category===c?'selected':''} onClick={()=>setCategory(c)}>{t(c==='all'?'All categories':c)}</button>)}</div>
   <div className="ft-commerce-toolbar"><label className="ft-commerce-search"><Search size={17}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder={t('Search parts or SKU')}/></label><select aria-label={t('Vehicle type')} value={vehicle} onChange={e=>setVehicle(e.target.value)}><option value="all">{t('All vehicle types')}</option>{types.map(v=><option key={v}>{v}</option>)}</select></div>
   <div className="ft-part-grid">{filtered.map(p=><article className="ft-part-card" key={p.id}><div className="ft-part-image"><PartArt category={p.category}/><span>{t(p.category)}</span></div><div className="ft-part-info"><small>{p.sku}</small><h3>{p.name}</h3><p>{p.vehicle_types.join(' · ')}</p><strong>{money(Number(p.price))}</strong><small className={p.stock?'ft-stock':'ft-preorder'}>{!p.active?t('Hidden'):p.stock?p.stock+' '+t('in stock'):t('Preorder available')}</small><button type="button" className="btn primary" onClick={()=>{setQuantity(1);setError('');setSelected(p);setAdding(false)}}>{t(dealer?'Manage stock':p.stock?'Order part':'Preorder')}</button></div></article>)}</div>
   {!filtered.length&&<p className="ft-commerce-empty">{t('No matching parts')}</p>}
  </>}
  {tab==='orders'&&<div className="ft-order-grid">{orders.length?orders.map(o=><article className="ft-order-card" key={o.id}><div><strong>{o.part_name}</strong><span className="ft-order-status">{t(o.status)}</span></div><small>{o.id.slice(0,8).toUpperCase()} · {date(o.created_at)}</small>{dealer&&<p>{o.customer_name}</p>}<p>{o.quantity} × {money(Number(o.unit_price))} = <strong>{money(o.quantity*Number(o.unit_price))}</strong></p><p><strong>{t('Delivery address')}:</strong> {o.delivery_address}</p><p>{o.contact_phone} · {o.fitment_note}</p><div className="ft-commerce-toolbar">{dealer&&orderNext[o.status]&&<button disabled={busy} className="btn primary" onClick={()=>void act(()=>patch('/part-orders/'+o.id,{status:orderNext[o.status]}),t('Order updated'))}>{t(orderNext[o.status])}</button>}{(dealer?['requested','preorder','confirmed']:['requested','preorder']).includes(o.status)&&<button className="btn danger" disabled={busy} onClick={()=>{if(window.confirm(t('Cancel this order?')))void act(()=>patch('/part-orders/'+o.id,{status:'cancelled'}),t('Order cancelled'))}}>{t('Cancel')}</button>}</div></article>):<p className="ft-commerce-empty">{t('No orders yet')}</p>}</div>}
  {(current||adding)&&<div className="dialog-mask" onMouseDown={()=>{if(!busy){setSelected(null);setAdding(false)}}}><div className="dialog" onMouseDown={e=>e.stopPropagation()}><div className="dialog-top"><h2>{adding?t('Add part'):current?.name}</h2><button type="button" onClick={()=>{setSelected(null);setAdding(false)}} disabled={busy}>×</button></div><form className="dialog-form" onSubmit={submit}>
    {adding&&<><label className="field"><span>SKU</span><input name="sku" required maxLength={60}/></label><label className="field"><span>{t('Part name')}</span><input name="name" required maxLength={160}/></label><label className="field"><span>{t('Category')}</span><select name="category">{categories.map(c=><option key={c}>{c}</option>)}</select></label><fieldset className="field"><legend>{t('Vehicle types')}</legend>{types.map(v=><label key={v}><input type="checkbox" name="vehicle_types" value={v}/> {v}</label>)}</fieldset><label className="field"><span>{t('Compatibility')}</span><textarea name="compatibility" maxLength={400}/></label></>}
    {dealer?<><label className="field"><span>{t('Price (BDT)')}</span><input name="price" type="number" min="0" step=".01" defaultValue={current?.price??0} required/></label><label className="field"><span>{t('Available stock')}</span><input name="stock" type="number" min="0" step="1" defaultValue={current?.stock??0} required/></label>{!adding&&<label><input type="checkbox" name="active" defaultChecked={current?.active}/> {t('Visible in shop')}</label>}</>:current&&<><p className="form-note">{current.compatibility}</p><label className="field"><span>{t('Quantity')}</span><input type="number" min="1" max="100" value={quantity} onChange={e=>setQuantity(Number(e.target.value))} required/></label><label className="field"><span>{t('Vehicle make, model, year / part number')}</span><input name="fitment" required minLength={3} maxLength={400}/></label><label className="field"><span>{t('Delivery address')}</span><textarea name="address" required minLength={8} maxLength={500} placeholder="House, road, area, district"/></label><label className="field"><span>{t('Contact phone')}</span><input type="tel" name="phone" required maxLength={24}/></label>{quantity>current.stock&&<label className="form-note"><input type="checkbox" name="allow_preorder" required/> {t('Preorder — wait for restock before confirmation')}</label>}<p className="form-note">{t('Estimated parts total')}: {money(quantity*Number(current.price))}. {t('Delivery fee and fitment must be confirmed by the dealer. No online payment is collected.')}</p></>}
    {error&&<p className="error-notice" role="alert">{error}</p>}<button type="submit" className="btn primary" disabled={busy}>{t(busy?'Saving…':dealer?'Save':quantity>(current?.stock??0)?'Submit preorder':'Submit order')}</button>
  </form></div></div>}
 </section>
}
