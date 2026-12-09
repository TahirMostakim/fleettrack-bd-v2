export const bookingTransitions: Record<string,string[]> = {
  pending: ['confirmed','cancelled'], confirmed: ['in_progress','cancelled'],
  in_progress: ['completed','cancelled'], completed: [], cancelled: []
};
export const roadsideTransitions: Record<string,string[]> = {
  pending: ['accepted','cancelled'], accepted: ['assigned','cancelled'],
  assigned: ['on_the_way','cancelled'], on_the_way: ['arrived','cancelled'],
  arrived: ['completed','cancelled'], completed: [], cancelled: []
};
export function validTransition(table: Record<string,string[]>, from: string, to: string) {
  return from === to || (table[from] || []).includes(to);
}
// Calendar-safe clipping: Jan 31 + 1 month -> Feb 28 or 29, never March.
export function addMonthsSafe(input: string, months: number): string {
  const [year, month, day] = input.slice(0,10).split('-').map(Number);
  const first = new Date(Date.UTC(year, month - 1 + months, 1));
  const lastDay = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth()+1, 0)).getUTCDate();
  const result = new Date(Date.UTC(first.getUTCFullYear(),first.getUTCMonth(), Math.min(day,lastDay)));
  return result.toISOString().slice(0,10);
}
export function nextService(date: string, mileage: number, months: number | null, km: number | null) {
  return { nextServiceDate: months && months > 0 ? addMonthsSafe(date, months) : null,
    nextServiceMileage: km && km > 0 ? mileage + km : null };
}
export function serviceFlag(v: {
  next_service_date?: string | null; next_service_mileage?: number | null; mileage: number;
}, now: string) {
  const dueDate = v.next_service_date ? v.next_service_date.slice(0,10) : null;
  const dateOverdue = dueDate ? dueDate <= now : false;
  const mileageOverdue = v.next_service_mileage != null && v.mileage >= v.next_service_mileage;
  if (dateOverdue || mileageOverdue) return 'overdue';
  if (dueDate) {
    const days = (Date.parse(dueDate+'T00:00:00Z') - Date.parse(now+'T00:00:00Z')) / 86400000;
    if (days <= 30) return 'upcoming';
  }
  if (v.next_service_mileage != null && v.next_service_mileage - v.mileage <= 500) return 'upcoming';
  return 'ok';
}

export function bangladeshDate(now: Date = new Date()): string {
  return new Intl.DateTimeFormat('sv-SE', {timeZone:'Asia/Dhaka',year:'numeric',month:'2-digit',day:'2-digit'}).format(now);
}
export function canShareCheckin(user: {id:string;role:string}, vehicle: {customer_id:string|null;gps_consent:boolean}) {
  return user.role==='customer' && vehicle.customer_id===user.id && vehicle.gps_consent===true;
}
