export type Role='dealer'|'customer';
export interface User { id:string;full_name:string;role:Role; }
export interface Vehicle {demo_route?:number|null;id:string; make:string;model:string;category:string;year:number|null;registration_number:string|null;chassis_number:string;engine_number:string;mileage:number;status:'in_stock'|'sold'; customer_id:string|null;service_interval_km:number|null;service_interval_months:number|null;next_service_date:string|null;next_service_mileage:number|null; last_service_date:string|null;last_cleaned_at:string|null;gps_device_id:string|null;gps_consent:boolean;reported_missing:boolean;}
export interface Customer {id:string;full_name:string;email:string;phone:string;}
export interface Center {id:string;name:string;address:string;phone:string;opening_hours:string;latitude:number|null;longitude:number|null;}
export interface Technician {id:string;name:string;phone:string;center_id:string;center_name:string;categories:string[];enabled:boolean;busy:boolean;}
export interface Booking {id:string;vehicle_id:string;customer_id:string;center_id:string;center_name:string;make:string;model:string;service_type:string;requested_date:string;confirmed_date:string|null;status:string;notes:string;final_charge:number|null;created_at:string;}
export interface Roadside {id:string;vehicle_id:string;customer_id:string;problem:string;details:string;address:string;latitude:number|null;longitude:number|null;status:string;technician_id:string|null;technician_name:string|null;technician_phone:string|null;eta_minutes:number|null;estimated_charge:number|null;labour_cost:number;parts_cost:number;travel_cost:number;service_performed:string;resolution_notes:string;make:string;model:string;created_at:string;}
export interface ServiceRecord {id:string;vehicle_id:string;make:string;model:string;completed_on:string;service_type:string;mileage:number;cost:number;notes:string;}
export interface DocumentRecord {id:string;vehicle_id:string;make:string;model:string;document_type:string;reference_number:string;expires_on:string|null;notes:string;}
export interface Sale {id:string;vehicle_id:string;customer_id:string;customer_name:string;make:string;model:string;invoice_number:string;sale_price:number;sold_at:string;delivered_at:string;}
export interface Notice {id:string;event_key:string;title:string;body:string;is_read:boolean;created_at:string;}
export interface RevenueMonth {month:string;sale_total:number|string;service_total:number|string;roadside_total:number|string;sale_count:number|string;service_count:number|string;}
export interface VehicleCheckin {vehicle_id:string;make:string;model:string;latitude:number;longitude:number;accuracy_m:number;shared_at:string;}
export interface Overview {checkins?:VehicleCheckin[];revenue?:RevenueMonth[];packages:ServicePackage[];vehicles:Vehicle[];customers:Customer[];sales:Sale[];centers:Center[];technicians:Technician[];bookings:Booking[];requests:Roadside[];services:ServiceRecord[];documents:DocumentRecord[];notifications:Notice[];}
export interface ServicePackage {id:string;center_id:string;center_name:string;name:string;category:string;labour_cost:number;parts_estimate:number;}
