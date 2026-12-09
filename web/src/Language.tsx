import {createContext, useContext, useEffect, useMemo, useState, type ReactNode} from 'react';

export type Language = 'en'|'bn';

const translations: Record<string,string> = {
  'English':'ইংরেজি','বাংলা':'বাংলা',
  'Choose language':'ভাষা নির্বাচন করুন',
  'FleetTrack BD / Dealer workspace':'FleetTrack BD / ডিলার ওয়ার্কস্পেস',
  'FleetTrack BD / Owner workspace':'FleetTrack BD / মালিকের ওয়ার্কস্পেস',
  'Dealer workspace':'ডিলার ওয়ার্কস্পেস','Owner workspace':'মালিকের ওয়ার্কস্পেস',
  'Overview':'ওভারভিউ','My dashboard':'আমার ড্যাশবোর্ড',
  'Vehicle inventory':'গাড়ির তালিকা','My vehicles':'আমার যানবাহন',
  'Sales & ownership':'বিক্রয় ও মালিকানা','Sales & handovers':'বিক্রয় ও হস্তান্তর',
  'Customers':'গ্রাহকরা','Service bookings':'সার্ভিস বুকিং',
  'Book a service':'সার্ভিস বুক করুন','Roadside assistance':'রাস্তায় জরুরি সহায়তা',
  'Roadside dispatch':'রোডসাইড ডিসপ্যাচ','Roadside help':'রাস্তায় সহায়তা',
  'Service history':'সার্ভিসের ইতিহাস','Service booklet':'সার্ভিস বুকলেট',
  'Service centers':'সার্ভিস সেন্টার','My documents':'আমার কাগজপত্র',
  'Documents':'কাগজপত্র','Documents & expiry':'কাগজপত্র ও মেয়াদ',
  'Notifications':'নোটিফিকেশন','Locations map':'লোকেশন ম্যাপ',
  'Service locations':'সার্ভিস লোকেশন','Find a workshop':'ওয়ার্কশপ খুঁজুন',
  'WORKSPACE':'ওয়ার্কস্পেস','DEALERSHIP WORKSPACE':'ডিলারশিপ ওয়ার্কস্পেস',
  'CUSTOMER WORKSPACE':'গ্রাহক ওয়ার্কস্পেস',
  'Role-based access':'ভূমিকা অনুযায়ী প্রবেশাধিকার',
  'Sign out':'সাইন আউট','Switch to customer login':'গ্রাহক লগইনে যান',
  'Switch to dealer login':'ডিলার লগইনে যান',
  'Customer view':'গ্রাহক ভিউ','Dealer view':'ডিলার ভিউ',
  'Live sync':'লাইভ সিঙ্ক','Connecting':'সংযোগ হচ্ছে','Offline updates':'অফলাইন আপডেট',
  'Refresh records':'তথ্য আপডেট করুন',
  'Welcome to FleetTrack BD':'FleetTrack BD-তে স্বাগতম',
  'Your workspace awaits.':'আপনার ওয়ার্কস্পেস প্রস্তুত।',
  'Select your workspace and sign in with your own account.':'ওয়ার্কস্পেস বেছে নিয়ে নিজের অ্যাকাউন্টে লগইন করুন।',
  'Dealer':'ডিলার','Customer':'গ্রাহক',
  'Manage stock, sales and service operations.':'স্টক, বিক্রয় ও সার্ভিস পরিচালনা করুন।',
  'Access your vehicles, bookings and roadside help.':'নিজের যানবাহন, বুকিং ও জরুরি সহায়তা দেখুন।',
  'Email address':'ইমেইল ঠিকানা','Email':'ইমেইল','Password':'পাসওয়ার্ড',
  'Enter your password':'পাসওয়ার্ড লিখুন',
  'Continue as dealer':'ডিলার হিসেবে এগিয়ে যান','Continue as customer':'গ্রাহক হিসেবে এগিয়ে যান',
  'Signing in…':'লগইন হচ্ছে…',
  'Fill local demo credentials':'ডেমো অ্যাকাউন্টের তথ্য দিন',
  'Demo credentials filled':'ডেমোর তথ্য দেওয়া হয়েছে',
  'Protected by account permissions':'অ্যাকাউন্টের অনুমতি দ্বারা সুরক্ষিত',
  'Switching workspace changes the sign-in choice, not your access rights. Only the matching account can enter.':'ওয়ার্কস্পেস বদলালে অ্যাকাউন্টের অনুমতি বদলায় না। সঠিক অ্যাকাউন্ট দিয়েই প্রবেশ করতে হবে।',
  'Drive the future.':'ভবিষ্যতের পথে এগিয়ে চলুন।',
  'Manage every mile.':'প্রতিটি পথের হিসাব রাখুন।',
  'Inventory, ownership, service and roadside assistance—beautifully connected in one intelligent workspace.':'স্টক, মালিকানা, সার্ভিস ও জরুরি সহায়তা—সবকিছু একই ওয়ার্কস্পেসে।',
  'VEHICLE MANAGEMENT, REIMAGINED':'যানবাহন ব্যবস্থাপনার নতুন অভিজ্ঞতা',
  'DESIGNED FOR BANGLADESH · BUILT FOR REAL OPERATIONS':'বাংলাদেশের জন্য তৈরি · বাস্তব কাজের উপযোগী',
  'Secure access':'সুরক্ষিত প্রবেশ','Connected workflows':'সংযুক্ত কার্যক্রম',
  'FLEET / OPERATIONS':'ফ্লিট / কার্যক্রম',
  'Vehicles':'যানবাহন','Service':'সার্ভিস','Dispatch':'ডিসপ্যাচ',
  'View fleet':'তালিকা দেখুন','Open desk':'ডেস্ক খুলুন','Next steps':'পরবর্তী ধাপ',
  'Recent roadside requests':'সাম্প্রতিক জরুরি অনুরোধ',
  'Vehicles requiring attention':'যেসব যানবাহন নজরে রাখা দরকার',
  'Quick access to everyday operations':'দৈনন্দিন কাজের শর্টকাট',
  'Manage appointments':'অ্যাপয়েন্টমেন্ট পরিচালনা করুন',
  'Service center directory':'সার্ভিস সেন্টারের তালিকা',
  'Document reminders':'কাগজপত্রের রিমাইন্ডার',
  'Tracking policy':'লোকেশন ব্যবহারের নীতিমালা',
  'No live vehicle GPS feed is connected.':'কোনো লাইভ যানবাহন GPS সংযুক্ত নেই।',
  'GPS integration is not simulated as live.':'লাইভ GPS সংযোগের ভান করা হচ্ছে না।',
  'Vehicle location requires a connected device and explicit owner consent.':'গাড়ির লাইভ লোকেশনের জন্য GPS ডিভাইস ও মালিকের স্পষ্ট অনুমতি প্রয়োজন।',
  'Emergency GPS sharing is permission-based.':'জরুরি লোকেশন শেয়ারিং অনুমতিভিত্তিক।',
  'No pending service alerts':'কোনো বকেয়া সার্ভিস সতর্কতা নেই',
  'No roadside requests':'কোনো জরুরি অনুরোধ নেই',
  'Customer requests will appear here.':'গ্রাহকের অনুরোধ এখানে দেখা যাবে।',
  'Configured schedules will be monitored automatically.':'সংরক্ষিত সার্ভিস শিডিউল স্বয়ংক্রিয়ভাবে পর্যবেক্ষণ হবে।',
  'No records yet':'এখনো কোনো তথ্য নেই',
  'Records will appear after they are created.':'তথ্য যোগ করলে এখানে দেখা যাবে।',
  'Synchronizing records…':'তথ্য সিঙ্ক হচ্ছে…',
  'Fleet health overview':'যানবাহনের সামগ্রিক অবস্থা',
  'Total vehicles':'মোট যানবাহন','Registered customers':'নিবন্ধিত গ্রাহক',
  'Open bookings':'চলমান বুকিং','Active roadside cases':'চলমান জরুরি সহায়তা',
  'Filter saved records':'সংরক্ষিত তথ্য ফিল্টার করুন',
  'All':'সব','Car':'কার','Motorcycle':'মোটরসাইকেল','CNG':'সিএনজি',
  'Truck':'ট্রাক','Bus':'বাস',
  'Vehicle':'যানবাহন','Registration':'রেজিস্ট্রেশন','Odometer':'ওডোমিটার',
  'Service due':'সার্ভিসের সময়','Status':'অবস্থা','Action':'কাজ',
  'Name':'নাম','Phone':'ফোন','Date':'তারিখ','Location':'লোকেশন',
  'Center':'সেন্টার','Type':'ধরন','Price':'মূল্য',
  'Add vehicle':'যানবাহন যোগ করুন','Register vehicle':'যানবাহন নিবন্ধন করুন',
  'Cancel':'বাতিল','Save changes':'সংরক্ষণ করুন','Saving…':'সংরক্ষণ হচ্ছে…',
  'Create customer':'গ্রাহক যোগ করুন','Record vehicle sale':'গাড়ির বিক্রয় রেকর্ড করুন',
  'Book workshop service':'ওয়ার্কশপ সার্ভিস বুক করুন',
  'Update appointment':'অ্যাপয়েন্টমেন্ট আপডেট করুন',
  'Emergency roadside request':'জরুরি রোডসাইড অনুরোধ',
  'Manage roadside dispatch':'রোডসাইড ডিসপ্যাচ পরিচালনা',
  'Add service center':'সার্ভিস সেন্টার যোগ করুন','Add technician':'টেকনিশিয়ান যোগ করুন',
  'Record completed servicing':'সম্পন্ন সার্ভিস রেকর্ড করুন',
  'Record vehicle document':'যানবাহনের কাগজপত্র রেকর্ড করুন',
  'Renew / edit document':'কাগজপত্র নবায়ন / সম্পাদনা',
  'Update odometer':'ওডোমিটার আপডেট করুন',
  'Location sharing permission':'লোকেশন শেয়ারের অনুমতি',
  'Add service pricing':'সার্ভিসের মূল্য যোগ করুন',
  'Customer name':'গ্রাহকের নাম','Invoice number':'ইনভয়েস নম্বর',
  'Sale price (BDT)':'বিক্রয় মূল্য (টাকা)','Sale date':'বিক্রয়ের তারিখ',
  'Delivery date':'হস্তান্তরের তারিখ','In-stock vehicle':'স্টকে থাকা যানবাহন',
  'Registered customer':'নিবন্ধিত গ্রাহক','Select a vehicle':'যানবাহন নির্বাচন করুন',
  'Select a customer':'গ্রাহক নির্বাচন করুন',
  'Select vehicle':'যানবাহন নির্বাচন করুন','Select owner':'মালিক নির্বাচন করুন',
  'Manufacturer / Brand':'নির্মাতা / ব্র্যান্ড','Vehicle model':'গাড়ির মডেল',
  'Model year (optional)':'মডেল সাল (ঐচ্ছিক)',
  'Current odometer (km)':'বর্তমান ওডোমিটার (কিমি)',
  'Registration number (optional)':'রেজিস্ট্রেশন নম্বর (ঐচ্ছিক)',
  'Chassis/VIN number':'চেসিস / VIN নম্বর','Engine number':'ইঞ্জিন নম্বর',
  'Verified service interval (km)':'যাচাইকৃত সার্ভিসের ব্যবধান (কিমি)',
  'Verified interval (months)':'যাচাইকৃত ব্যবধান (মাস)',
  'Last service date':'শেষ সার্ভিসের তারিখ',
  'Odometer at last service (km)':'শেষ সার্ভিসের ওডোমিটার (কিমি)',
  'Cleaning reminder (days)':'পরিষ্কারের রিমাইন্ডার (দিন)',
  'Installed GPS device ID':'GPS ডিভাইস আইডি',
  'Change type':'ধরন পরিবর্তন করুন','Vehicle model & identity':'মডেল ও পরিচয়',
  'Maintenance & tracking (optional)':'রক্ষণাবেক্ষণ ও লোকেশন (ঐচ্ছিক)',
  'Select type':'ধরন বেছে নিন',
  'EXPLORE THE FLEET':'যানবাহনের ধরন দেখুন',
  'What are you registering today?':'আজ কোন ধরনের যানবাহন নিবন্ধন করবেন?',
  'Find your vehicle type':'আপনার যানবাহনের ধরন খুঁজুন',
  'Select a vehicle category, then enter its manufacturer, model and registration details.':'ধরন বেছে নিয়ে নির্মাতা, মডেল ও রেজিস্ট্রেশন তথ্য দিন।',
  'Choose a type to see only the vehicles registered to you.':'নিজের নিবন্ধিত যানবাহন দেখতে ধরন নির্বাচন করুন।',
  'Cars & SUVs':'কার ও এসইউভি','Two-wheelers':'দুই চাকার যানবাহন',
  'Three-wheelers':'তিন চাকার যানবাহন','Commercial fleet':'বাণিজ্যিক যানবাহন',
  'Passenger fleet':'যাত্রীবাহী যানবাহন',
  'Vehicle registration':'যানবাহন নিবন্ধন',
  'Only vehicles belonging to your account are shown.':'শুধু আপনার অ্যাকাউন্টের যানবাহন দেখানো হচ্ছে।',
  'Records stored in PostgreSQL':'PostgreSQL ডেটাবেসে সংরক্ষিত তথ্য',
  'Not registered':'নিবন্ধিত নয়','Year unspecified':'সাল দেওয়া হয়নি',
  'Set schedule':'শিডিউল দিন',
  'Service center locations':'সার্ভিস সেন্টারের লোকেশন',
  'Map tiles are unavailable':'ম্যাপ লোড হচ্ছে না',
  'Loading map…':'ম্যাপ লোড হচ্ছে…',
  'Open in Google Maps':'Google Maps-এ খুলুন',
  'Get directions':'দিকনির্দেশনা দেখুন',
  'Google Maps':'Google Maps','Interactive map':'ইন্টারঅ্যাকটিভ ম্যাপ',
  'Location directory':'লোকেশনের তালিকা',
  'Use my device location':'আমার ডিভাইসের লোকেশন দেখুন',
  'Your location':'আপনার লোকেশন',
  'Permission denied or location unavailable.':'অনুমতি দেওয়া হয়নি অথবা লোকেশন পাওয়া যায়নি।',
  'Location is not being shared with the dealer.':'এই লোকেশন ডিলারের সঙ্গে শেয়ার করা হচ্ছে না।',
  'Saved locations':'সংরক্ষিত লোকেশন','No saved coordinates yet':'এখনো কোনো লোকেশন সংরক্ষিত নেই',
  'Service center':'সার্ভিস সেন্টার','Roadside request':'জরুরি সহায়তার অনুরোধ',
  'Location data is saved only when you submit an authorized request.':'আপনি অনুমোদিত অনুরোধ জমা দিলেই কেবল লোকেশন সংরক্ষিত হবে।',
  'Map provider unavailable; use the Google Maps links below.':'ম্যাপ সার্ভার কাজ করছে না। নিচের Google Maps লিংক ব্যবহার করুন।',
  'Map display powered by OpenFreeMap.':'OpenFreeMap-এর ম্যাপ ব্যবহার করা হয়েছে।',
  'No live vehicle tracking':'লাইভ যানবাহন ট্র্যাকিং নেই',
  'Search saved locations':'সংরক্ষিত লোকেশন খুঁজুন',
  'Open all locations in Google Maps':'Google Maps-এ লোকেশন দেখুন',
  'Pending':'অপেক্ষমাণ','Confirmed':'নিশ্চিত','In Progress':'চলছে',
  'Completed':'সম্পন্ন','Cancelled':'বাতিল','Assigned':'দায়িত্ব দেওয়া হয়েছে',
  'On The Way':'পথে আছে','Arrived':'পৌঁছেছে','Accepted':'গৃহীত',
  'Sold':'বিক্রি হয়েছে','In Stock':'স্টকে আছে',
  'Upcoming':'সামনে আসছে','Overdue':'মেয়াদ পেরিয়েছে',
  'Scheduled':'নির্ধারিত','Unconfigured':'কনফিগার করা নেই',
  'Recent activity':'সাম্প্রতিক কার্যক্রম',
  'No live vehicle GPS feed is connected. Locations represent actual saved service-center coordinates or customer-shared assistance pins.':'কোনো লাইভ যানবাহন GPS সংযুক্ত নেই। দেখানো লোকেশনগুলো সংরক্ষিত সার্ভিস সেন্টার অথবা গ্রাহকের অনুমতি নিয়ে শেয়ার করা জরুরি লোকেশন।',
  'No available coordinates':'কোনো কোঅর্ডিনেট নেই',
  'Map data © OpenStreetMap contributors · Base map © OpenFreeMap; saved coordinates only':'ম্যাপ: © OpenStreetMap · © OpenFreeMap; শুধু সংরক্ষিত লোকেশন',
  'Internship implementation · PostgreSQL-backed prototype':'ইন্টার্নশিপ প্রজেক্ট · PostgreSQL-ভিত্তিক প্রোটোটাইপ'
};

export function translate(value:string,language:Language='en'):string {
  if(language==='en')return value;
  const match=value.match(/^(\\s*)(.*?)(\\s*)$/s);
  const key=match?.[2]??value;
  const direct=translations[key];if(direct)return (match?.[1]??'')+direct+(match?.[3]??'');
  // Dynamic labels use normalised tokens; never translate user-entered strings.
  const count=value.match(/^(\d+) (registered|vehicle|vehicles)$/);
  if(count)return count[1]+' '+(count[2]==='registered'?'নিবন্ধিত':'যানবাহন');
  return value;
}

type ContextValue = {language:Language;setLanguage:(language:Language)=>void;t:(value:string)=>string};
const Context=createContext<ContextValue>({language:'en',setLanguage:()=>{},t:s=>s});
export function LanguageProvider({children}:{children:ReactNode}){
  const [language,setLanguage]=useState<Language>(()=>{
    try{return localStorage.getItem('fleettrack-language')==='bn'?'bn':'en';}catch{return 'en';}
  });
  useEffect(()=>{
    document.documentElement.lang=language;
    try{localStorage.setItem('fleettrack-language',language);}catch{/* Private session storage may be disabled. */}
  },[language]);
  const value=useMemo(()=>({language,setLanguage,t:(s:string)=>translate(s,language)}),[language]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}
export const useLanguage=()=>useContext(Context);

export function LanguageSwitch({compact=false}:{compact?:boolean}){
  const {language,setLanguage,t}=useLanguage();
  return <div className={'ft-language-switch '+(compact?'ft-language-switch--compact':'')}
    role="group" aria-label={t('Choose language')}>
    <button type="button" lang="en" aria-pressed={language==='en'} onClick={()=>setLanguage('en')}>EN</button>
    <button type="button" lang="bn" aria-pressed={language==='bn'} onClick={()=>setLanguage('bn')}>বাংলা</button>
  </div>;
}
