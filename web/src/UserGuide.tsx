import {useState} from 'react';
import {ArrowRight, BookOpen, CarFront, Users, ClipboardList, CalendarDays, LifeBuoy, Wrench, MapPin, FileText, Bell, ShieldCheck, Search, LayoutDashboard} from 'lucide-react';
import type {LucideIcon} from 'lucide-react';
import {useLanguage} from './Language';

type Pair = readonly [string,string];
type Target = 'overview'|'vehicles'|'customers'|'sales'|'bookings'|'roadside'|'services'|'centers'|'documents'|'map'|'notifications'|'sold'|'earnings'|'registration'|'serviceHub';
type Topic = {page:Target;icon:LucideIcon;title:Pair;description:Pair;steps:Pair[]};
const dealerTopics:Topic[]=[
  {page:'sold',icon:CarFront,title:['Review sold vehicles','বিক্রি হওয়া যানবাহন দেখুন'],description:['Filter sales by vehicle category and customer.','ধরন ও গ্রাহক অনুযায়ী বিক্রয় দেখুন।'],steps:[['Open Sold vehicles and select Motorcycle, Car or another category.','বিক্রি হওয়া যানবাহন খুলে মোটরসাইকেল, কার বা অন্য ধরন বেছে নিন।'],['Review invoice, buyer, sale date and recorded price.','ইনভয়েস, ক্রেতা, তারিখ ও বিক্রয়মূল্য দেখুন।']]},
  {page:'earnings',icon:ClipboardList,title:['Review earnings and revenue','আয় ও রাজস্ব দেখুন'],description:['View actual recorded sales and completed service charges.','রেকর্ডকৃত বিক্রয় ও সম্পন্ন সার্ভিস চার্জ দেখুন।'],steps:[['Open Earnings & revenue and choose a month or all time.','আয় ও রাজস্ব খুলে মাস অথবা সব সময় বেছে নিন।'],['Totals are recorded gross amounts, not verified collections or net profit.','মোট হলো রেকর্ডকৃত স্থূল পরিমাণ, যাচাইকৃত আদায় বা নিট লাভ নয়।']]},
  {page:'registration',icon:FileText,title:['Manage registration records','রেজিস্ট্রেশন তথ্য পরিচালনা'],description:['Find missing registration numbers and update issued numbers.','নম্বরবিহীন যানবাহন খুঁজুন ও প্রকৃত নম্বর আপডেট করুন।'],steps:[['Open Registration management and choose a vehicle. Enter an actually issued number using Update registration.','রেজিস্ট্রেশন ব্যবস্থাপনা খুলে যানবাহন বেছে আপডেট রেজিস্ট্রেশনে প্রকৃত নম্বর দিন।'],['Save supporting documents in Documents. This app does not submit BRTA applications.','কাগজপত্রে সংশ্লিষ্ট তথ্য রাখুন। এই অ্যাপ BRTA আবেদন জমা দেয় না।']]},
  {page:'serviceHub',icon:Wrench,title:['Manage after-sales services','বিক্রয়োত্তর সার্ভিস পরিচালনা'],description:['Access workshop bookings, dispatch, completed work and pricing from one hub.','এক জায়গা থেকে বুকিং, ডিসপ্যাচ, সম্পন্ন কাজ ও মূল্য দেখুন।'],steps:[['Open Service management and choose the relevant service module.','সার্ভিস ব্যবস্থাপনা খুলে প্রয়োজনীয় সেকশন বেছে নিন।']]},
  {page:'vehicles',icon:CarFront,title:['Register a vehicle','যানবাহন নিবন্ধন'],description:['Build the dealership inventory before recording a sale.','বিক্রয়ের আগে ডিলারশিপের যানবাহনের তালিকা তৈরি করুন।'],steps:[
    ['Open Vehicle inventory and choose Car, Motorcycle, CNG, Truck or Bus.','যানবাহনের তালিকায় গিয়ে কার, মোটরসাইকেল, সিএনজি, ট্রাক বা বাস বেছে নিন।'],
    ['Enter the real brand, model, chassis/VIN, engine number and current odometer. Add verified maintenance intervals only if known.','প্রকৃত ব্র্যান্ড, মডেল, চেসিস, ইঞ্জিন নম্বর ও বর্তমান ওডোমিটার দিন। সার্ভিসের ব্যবধান জানা থাকলেই দিন।'],
    ['Select Register vehicle. The record is saved in inventory.','নিবন্ধন করুন। তথ্য যানবাহনের তালিকায় সংরক্ষিত হবে।']]},
  {page:'customers',icon:Users,title:['Create customer accounts','গ্রাহক অ্যাকাউন্ট তৈরি'],description:['Give buyers their own sign-in account.','ক্রেতাদের নিজস্ব লগইন অ্যাকাউন্ট দিন।'],steps:[
    ['Choose Customers → Add customer. Enter name, email and phone.','গ্রাহকরা → গ্রাহক যোগ করুন। নাম, ইমেইল ও ফোন দিন।'],
    ['Set a unique temporary password of at least 10 characters. Share credentials securely with that customer.','কমপক্ষে ১০ অক্ষরের আলাদা অস্থায়ী পাসওয়ার্ড দিন। নিরাপদে শুধু সেই গ্রাহককে লগইন তথ্য দিন।']]},
  {page:'sales',icon:ClipboardList,title:['Record a sale and transfer ownership','বিক্রয় ও মালিকানা হস্তান্তর'],description:['Connect an in-stock vehicle to a registered buyer.','স্টকে থাকা যানবাহন নিবন্ধিত ক্রেতার সঙ্গে যুক্ত করুন।'],steps:[
    ['Open Sales & ownership → Record sale. Select the in-stock vehicle and registered customer.','বিক্রয় ও মালিকানা → বিক্রয় রেকর্ড করুন। স্টকের যানবাহন ও নিবন্ধিত গ্রাহক বেছে নিন।'],
    ['Enter invoice number, sale price in BDT, sale date and delivery date if applicable. Save changes.','ইনভয়েস নম্বর, টাকায় বিক্রয়মূল্য, বিক্রয়ের তারিখ ও প্রযোজ্য হস্তান্তরের তারিখ দিয়ে সংরক্ষণ করুন।'],
    ['The vehicle becomes linked to the buyer. GPS permission is not granted automatically.','যানবাহন ক্রেতার সঙ্গে যুক্ত হবে। স্বয়ংক্রিয়ভাবে GPS অনুমতি দেওয়া হবে না।']]},
  {page:'centers',icon:MapPin,title:['Configure service centers and prices','সার্ভিস সেন্টার ও মূল্য নির্ধারণ'],description:['Set up workshops before receiving service requests.','সার্ভিস অনুরোধ পাওয়ার আগে ওয়ার্কশপের তথ্য দিন।'],steps:[
    ['Choose Service centers → Add center. Enter real address, phone, hours and optional coordinates.','সার্ভিস সেন্টার → সেন্টার যোগ করুন। প্রকৃত ঠিকানা, ফোন, সময় ও ঐচ্ছিক কোঅর্ডিনেট দিন।'],
    ['Use Add pricing to create category-specific labour and parts estimates.','মূল্য যোগ করুন থেকে যানবাহনের ধরন অনুযায়ী শ্রম ও যন্ত্রাংশের আনুমানিক খরচ দিন।']]},
  {page:'bookings',icon:CalendarDays,title:['Manage service appointments','সার্ভিস অ্যাপয়েন্টমেন্ট পরিচালনা'],description:['Review owner requests and record actual service progress.','মালিকের অনুরোধ দেখুন ও সার্ভিসের প্রকৃত অগ্রগতি লিখুন।'],steps:[
    ['Open Service bookings and choose Update on a pending appointment.','সার্ভিস বুকিং খুলে অপেক্ষমাণ অ্যাপয়েন্টমেন্টে আপডেট চাপুন।'],
    ['Confirm a date, move to In Progress when servicing starts, and complete after entering the actual final charge.','তারিখ নিশ্চিত করুন, সার্ভিস শুরু হলে চলমান করুন এবং প্রকৃত চূড়ান্ত খরচ দিয়ে সম্পন্ন করুন।']]},
  {page:'roadside',icon:LifeBuoy,title:['Handle roadside dispatch','রোডসাইড সহায়তা পরিচালনা'],description:['Coordinate customer requests and available technician teams.','গ্রাহকের অনুরোধ ও উপলব্ধ টেকনিশিয়ান দল সমন্বয় করুন।'],steps:[
    ['Add a technician/team under Roadside dispatch with supported vehicle categories and contact details.','রোডসাইড ডিসপ্যাচে সমর্থিত যানবাহনের ধরন ও যোগাযোগ দিয়ে টেকনিশিয়ান দল যোগ করুন।'],
    ['Review a request, accept it, assign an available team and enter the confirmed ETA if known.','অনুরোধ দেখুন, গ্রহণ করুন, উপলব্ধ দলকে দায়িত্ব দিন ও জানা থাকলে পৌঁছানোর আনুমানিক সময় লিখুন।'],
    ['Update On The Way, Arrived and Completed only when those events actually happen. Record work and charges.','বাস্তবে ঘটলেই পথে আছে, পৌঁছেছে ও সম্পন্ন অবস্থা দিন। কাজ ও খরচ রেকর্ড করুন।']]},
  {page:'services',icon:Wrench,title:['Maintain service history','সার্ভিস ইতিহাস রাখুন'],description:['Review completed bookings and record other completed maintenance.','সম্পন্ন বুকিং দেখুন ও অন্যান্য সম্পন্ন রক্ষণাবেক্ষণ রেকর্ড করুন।'],steps:[
    ['Open Service history → Record service. Select the vehicle and enter actual work, date, mileage and costs.','সার্ভিসের ইতিহাস → সার্ভিস রেকর্ড করুন। যানবাহন বেছে প্রকৃত কাজ, তারিখ, মাইলেজ ও খরচ দিন।'],
    ['Avoid recording a completed booking or roadside repair twice. Update odometer from inventory when needed.','সম্পন্ন বুকিং বা রোডসাইড মেরামত দ্বিতীয়বার রেকর্ড করবেন না। প্রয়োজনে যানবাহনের তালিকা থেকে ওডোমিটার আপডেট করুন।']]},
  {page:'documents',icon:FileText,title:['Manage documents and renewals','কাগজপত্র ও নবায়ন পরিচালনা'],description:['Keep expiry information for vehicle documents.','যানবাহনের কাগজপত্রের মেয়াদ সংরক্ষণ করুন।'],steps:[
    ['Choose Documents → Add document; enter the actual document type, reference and expiry date.','কাগজপত্র → কাগজপত্র যোগ করুন; প্রকৃত ধরন, নম্বর ও মেয়াদ দিন।'],
    ['Use Renew / edit after a real renewal. These records are not government verification.','প্রকৃত নবায়নের পরে নবায়ন / সম্পাদনা করুন। এই তথ্য সরকারি যাচাই নয়।']]}
];
const customerTopics:Topic[]=[
  {page:'vehicles',icon:CarFront,title:['View your own vehicles','নিজের যানবাহন দেখুন'],description:['Your account displays vehicles assigned to you through the dealer.','ডিলারের মাধ্যমে আপনার নামে যুক্ত যানবাহন এই অ্যাকাউন্টে দেখা যায়।'],steps:[
    ['Open My vehicles and choose a vehicle category or All.','আমার যানবাহন খুলে ধরন অথবা সব নির্বাচন করুন।'],
    ['Review registration, mileage and service due status. If a purchase is missing, contact your dealer to check ownership.','রেজিস্ট্রেশন, মাইলেজ ও সার্ভিসের অবস্থা দেখুন। কেনা যানবাহন না দেখালে ডিলারকে মালিকানা যাচাই করতে বলুন।']]},
  {page:'bookings',icon:CalendarDays,title:['Book a workshop service','ওয়ার্কশপ সার্ভিস বুক করুন'],description:['Request maintenance for an owned vehicle.','নিজের যানবাহনের রক্ষণাবেক্ষণের অনুরোধ করুন।'],steps:[
    ['Open Book a service → Book service. Select vehicle, service center and service type.','সার্ভিস বুক করুন খুলে যানবাহন, সার্ভিস সেন্টার ও সার্ভিসের ধরন বেছে নিন।'],
    ['Choose a preferred date, add symptoms or notes and submit. Wait for dealer confirmation.','পছন্দের তারিখ, সমস্যার বিবরণ বা নোট দিয়ে জমা দিন। ডিলারের নিশ্চিতকরণের অপেক্ষা করুন।'],
    ['Return to the booking list to see the confirmed appointment, progress and final charge when recorded.','নিশ্চিত অ্যাপয়েন্টমেন্ট, অগ্রগতি ও রেকর্ডকৃত চূড়ান্ত খরচ দেখতে বুকিং তালিকায় ফিরুন।']]},
  {page:'roadside',icon:LifeBuoy,title:['Request roadside assistance','রাস্তায় জরুরি সহায়তা চান'],description:['Report a breakdown and follow the dealer’s response.','যানবাহন বিকল হলে জানান ও ডিলারের প্রতিক্রিয়া দেখুন।'],steps:[
    ['If anyone is injured or in immediate danger, contact emergency services first.','কেউ আহত হলে বা তাৎক্ষণিক বিপদে থাকলে প্রথমে জরুরি সেবায় যোগাযোগ করুন।'],
    ['Open Roadside help → Request help, select your vehicle and problem, and describe what happened.','রাস্তায় সহায়তা → সহায়তা চান; যানবাহন ও সমস্যার ধরন বেছে কী ঘটেছে লিখুন।'],
    ['Use Share current location if you consent, or enter a road/landmark. Submit the request.','সম্মতি থাকলে বর্তমান লোকেশন দিন, অথবা রাস্তা/পরিচিত স্থানের নাম লিখে অনুরোধ জমা দিন।'],
    ['Check the assigned team, reported ETA and status. Submission alone does not guarantee a technician has been dispatched.','দায়িত্বপ্রাপ্ত দল, জানানো আনুমানিক সময় ও অবস্থা দেখুন। অনুরোধ জমা দিলেই টেকনিশিয়ান রওনা হয়েছেন এমন নয়।']]},
  {page:'services',icon:Wrench,title:['Read your service booklet','সার্ভিস বুকলেট দেখুন'],description:['Review completed servicing and roadside repairs.','সম্পন্ন সার্ভিস ও রোডসাইড মেরামতের তথ্য দেখুন।'],steps:[
    ['Open Service booklet to view saved work, dates, odometer and recorded charges.','সার্ভিস বুকলেটে সংরক্ষিত কাজ, তারিখ, ওডোমিটার ও খরচ দেখুন।'],
    ['Contact the dealer if information is missing or incorrect.','তথ্য না থাকলে বা ভুল হলে ডিলারের সঙ্গে যোগাযোগ করুন।']]},
  {page:'documents',icon:FileText,title:['Check document expiry','কাগজপত্রের মেয়াদ দেখুন'],description:['Stay aware of upcoming renewals.','আসন্ন নবায়নের সময় মনে রাখুন।'],steps:[
    ['Open My documents and check reference, expiry date and status.','আমার কাগজপত্র খুলে নম্বর, মেয়াদ ও অবস্থা দেখুন।'],
    ['Arrange renewals with the appropriate authority and ask your dealer to update records.','সংশ্লিষ্ট কর্তৃপক্ষের মাধ্যমে নবায়ন করে ডিলারকে তথ্য আপডেট করতে বলুন।']]},
  {page:'centers',icon:MapPin,title:['Find a service center','সার্ভিস সেন্টার খুঁজুন'],description:['Browse registered workshops and dealer-configured estimates.','নিবন্ধিত ওয়ার্কশপ ও ডিলারের নির্ধারিত আনুমানিক মূল্য দেখুন।'],steps:[
    ['Open Service centers to review address, phone, listed hours and packages.','সার্ভিস সেন্টার খুলে ঠিকানা, ফোন, সময় ও প্যাকেজ দেখুন।'],
    ['Call to confirm availability and actual charges before visiting.','যাওয়ার আগে ফোন করে সময় ও প্রকৃত খরচ নিশ্চিত করুন।']]}
];
const commonTopics:Topic[]=[
  {page:'map',icon:MapPin,title:['Maps, directions and device location','ম্যাপ, দিকনির্দেশনা ও ডিভাইস লোকেশন'],description:['Use saved coordinates rather than an imaginary live GPS feed.','কল্পিত লাইভ GPS নয়, সংরক্ষিত লোকেশন ব্যবহার করুন।'],steps:[
    ['Open the location map. If map tiles fail, use the location directory and Google Maps directions links.','লোকেশন ম্যাপ খুলুন। ম্যাপ লোড না হলে লোকেশনের তালিকা ও Google Maps-এর দিকনির্দেশনা ব্যবহার করুন।'],
    ['Use my device location only with browser permission. It is a local preview, not continuous vehicle tracking.','ব্রাউজারের অনুমতি নিয়ে ডিভাইস লোকেশন দেখুন। এটি স্থানীয় প্রিভিউ, অবিরাম যানবাহন ট্র্যাকিং নয়।']]},
  {page:'notifications',icon:Bell,title:['Check in-app notifications','অ্যাপের নোটিফিকেশন দেখুন'],description:['Review account and service updates.','অ্যাকাউন্ট ও সার্ভিসের আপডেট দেখুন।'],steps:[
    ['Click the bell at the top of the workspace. Read new updates and mark them read.','ওয়ার্কস্পেসের উপরের ঘণ্টা আইকনে চাপুন। নতুন আপডেট পড়ে পঠিত হিসেবে চিহ্নিত করুন।'],
    ['SMS, email and WhatsApp delivery are not automatically included.','SMS, ইমেইল ও WhatsApp-এ স্বয়ংক্রিয় বার্তা পাঠানো হয় না।']]}
];
const bookingStatuses:Pair[]=[['Pending — waiting for review','অপেক্ষমাণ — পর্যালোচনার অপেক্ষা'],['Confirmed — appointment accepted','নিশ্চিত — অ্যাপয়েন্টমেন্ট গৃহীত'],['In progress — service underway','চলমান — সার্ভিস চলছে'],['Completed — recorded work finished','সম্পন্ন — রেকর্ডকৃত কাজ শেষ'],['Cancelled — booking closed','বাতিল — বুকিং বন্ধ']];
const roadsideStatuses:Pair[]=[['Pending — request received','অপেক্ষমাণ — অনুরোধ এসেছে'],['Accepted — dealer accepted the request','গৃহীত — ডিলার অনুরোধ গ্রহণ করেছেন'],['Assigned — team allocated','বরাদ্দ — দলকে দায়িত্ব দেওয়া হয়েছে'],['On the way — team reported departure','পথে — দল রওনা হয়েছে বলে জানিয়েছে'],['Arrived — team reported arrival','পৌঁছেছে — দল পৌঁছানোর তথ্য দিয়েছে'],['Completed / Cancelled — case closed','সম্পন্ন / বাতিল — কেস বন্ধ']];
const faqs:{q:Pair;a:Pair}[]=[
  {q:['Why is my vehicle list empty?','যানবাহনের তালিকা খালি কেন?'],a:['Dealers must register vehicles; owners see a vehicle after a sale links it to their account. Check the category filter and refresh.','ডিলারকে যানবাহন নিবন্ধন করতে হবে। বিক্রয়ের মাধ্যমে অ্যাকাউন্টে যুক্ত হলে মালিক তা দেখতে পাবেন। ধরন ফিল্টার দেখে রিফ্রেশ করুন।']},
  {q:['Does FleetTrack track cars live?','FleetTrack কি লাইভ গাড়ি ট্র্যাক করে?'],a:['No connected GPS provider is currently available. A real feed needs installed hardware, an authorized provider and explicit owner consent. Google Maps links only display or navigate to known locations.','বর্তমানে কোনো GPS প্রদানকারী যুক্ত নেই। প্রকৃত ট্র্যাকিংয়ের জন্য ডিভাইস, অনুমোদিত প্রদানকারী ও মালিকের স্পষ্ট সম্মতি লাগবে। Google Maps শুধু জানা লোকেশন বা পথ দেখায়।']},
  {q:['Is my device location shared automatically?','ডিভাইস লোকেশন কি স্বয়ংক্রিয়ভাবে শেয়ার হয়?'],a:['No. The map preview stays on your device. Coordinates captured for roadside help are shared when you submit that request.','না। ম্যাপ প্রিভিউ ডিভাইসেই থাকে। রোডসাইড সহায়তার জন্য নেওয়া কোঅর্ডিনেট অনুরোধ জমা দিলে শেয়ার হয়।']},
  {q:['Can I change language or account type?','ভাষা বা অ্যাকাউন্টের ধরন বদলানো যাবে?'],a:['Use EN / বাংলা in the header. Use the workspace switch to sign out and log in with the correct role account. Switching does not grant additional permissions.','উপরে EN / বাংলা ব্যবহার করুন। ওয়ার্কস্পেস বদলাতে সাইন আউট করে সঠিক ভূমিকার অ্যাকাউন্টে লগইন করুন। এতে অতিরিক্ত অনুমতি পাওয়া যায় না।']}
];
export function UserGuide({dealer,onNavigate}:{dealer:boolean;onNavigate:(page:Target)=>void}){
  const {language}=useLanguage();
  const L=(pair:Pair)=>pair[language==='bn'?1:0];
  const [query,setQuery]=useState('');
  const topics=[...(dealer?dealerTopics:customerTopics),...commonTopics];
  const term=query.trim().toLowerCase();
  const shown=topics.filter(topic=>!term||[...topic.title,...topic.description,...topic.steps.flat()].join(' ').toLowerCase().includes(term));
  return <section className="ft-guide" aria-label={L(['User guide','ব্যবহার নির্দেশিকা'])}>
    <header className="ft-guide-intro">
      <div className="ft-guide-book"><BookOpen size={34}/></div>
      <div><span className="ft-guide-kicker">{L([dealer?'DEALER HANDBOOK':'OWNER HANDBOOK',dealer?'ডিলারের নির্দেশিকা':'মালিকের নির্দেশিকা'])}</span>
      <h2>{L([dealer?'Run your dealership with FleetTrack BD.':'Manage your vehicle with FleetTrack BD.',dealer?'FleetTrack BD দিয়ে ডিলারশিপ পরিচালনা করুন।':'FleetTrack BD দিয়ে নিজের যানবাহন পরিচালনা করুন।'])}</h2>
      <p>{L([dealer?'A connected system for inventory, ownership, workshop service, roadside requests and renewal records.':'Your personal portal for owned vehicles, service appointments, roadside help and document records.',dealer?'স্টক, মালিকানা, ওয়ার্কশপ সার্ভিস, জরুরি অনুরোধ ও নবায়নের তথ্য একই সিস্টেমে।':'নিজের যানবাহন, সার্ভিস অ্যাপয়েন্টমেন্ট, জরুরি সহায়তা ও কাগজপত্রের জন্য ব্যক্তিগত পোর্টাল।'])}</p></div>
    </header>
    <div className="ft-guide-toolbar"><h3>{L(['Explore your workspace','আপনার ওয়ার্কস্পেস ঘুরে দেখুন'])}</h3>
      <label className="ft-guide-search"><Search size={17}/><input type="search" value={query} onChange={e=>setQuery(e.target.value)} aria-label={L(['Search guide','নির্দেশিকা খুঁজুন'])} placeholder={L(['Search guide…','নির্দেশিকা খুঁজুন…'])}/></label></div>
    <div className="ft-guide-grid">{shown.map((topic)=>{
      const Icon=topic.icon;
      return <article className="ft-guide-card" key={topic.page} data-topic={topic.page}>
        <div className="ft-guide-card-head"><span className="ft-guide-icon"><Icon size={23}/></span><div><h3>{L(topic.title)}</h3><p>{L(topic.description)}</p></div></div>
        <ol>{topic.steps.map((step,i)=><li key={i}><span>{i+1}</span><p>{L(step)}</p></li>)}</ol>
        <button type="button" onClick={()=>onNavigate(topic.page)}>{L(['Open this section','এই সেকশন খুলুন'])}<ArrowRight size={16}/></button>
      </article>;
    })}</div>
    {!shown.length&&<p className="ft-guide-empty" role="status">{L(['No matching guide topics. Try another search.','মিল পাওয়া যায়নি। অন্যভাবে খুঁজুন।'])}</p>}
    <section className="ft-guide-status"><h3>{L(['Understand request statuses','অনুরোধের অবস্থা বুঝুন'])}</h3><div className="ft-guide-status-grid">
      <div><h4><CalendarDays size={19}/>{L(['Service bookings','সার্ভিস বুকিং'])}</h4><ol>{bookingStatuses.map(p=><li key={p[0]}>{L(p)}</li>)}</ol></div>
      <div><h4><LifeBuoy size={19}/>{L(['Roadside assistance','রোডসাইড সহায়তা'])}</h4><ol>{roadsideStatuses.map(p=><li key={p[0]}>{L(p)}</li>)}</ol></div></div></section>
    <div className="ft-guide-privacy"><ShieldCheck size={24}/><div><strong>{L(['Your location and privacy','আপনার লোকেশন ও গোপনীয়তা'])}</strong><p>{L(['Live sync refers to application updates, not live vehicle GPS. Customer location access must be authorized. Do not use the local demo password for a public account.','লাইভ সিঙ্ক বলতে অ্যাপের আপডেট বোঝায়, লাইভ যানবাহন GPS নয়। গ্রাহকের লোকেশন ব্যবহারে অনুমতি আবশ্যক। পাবলিক অ্যাকাউন্টে স্থানীয় ডেমো পাসওয়ার্ড ব্যবহার করবেন না।'])}</p></div></div>
    <section className="ft-guide-faq"><h3>{L(['Frequently asked questions','সচরাচর জিজ্ঞাসিত প্রশ্ন'])}</h3>{faqs.map(f=><details key={f.q[0]}><summary>{L(f.q)}</summary><p>{L(f.a)}</p></details>)}</section>
    <button className="btn primary" type="button" onClick={()=>onNavigate('overview')}><LayoutDashboard size={17}/>{L(['Back to dashboard','ড্যাশবোর্ডে ফিরুন'])}</button>
  </section>;
}
