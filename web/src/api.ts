import type { User,Overview } from './types';
export const base=import.meta.env.VITE_API_URL || '';
export async function api<T>(path:string,options:RequestInit={}):Promise<T>{
  let response:Response;
  try {response=await fetch(`${base}/api${path}`,{credentials:'include',headers:{'Content-Type':'application/json',...options.headers},...options});}
  catch{throw new Error('Cannot reach the API. Start the backend server and check its port.');}
  const body=await response.json().catch(()=>({}));
  if(!response.ok)throw new Error(body.error || `Request failed (${response.status})`);
  return body as T;
}
export const post=<T>(path:string,data:unknown)=>api<T>(path,{method:'POST',body:JSON.stringify(data)});
export const patch=<T>(path:string,data:unknown)=>api<T>(path,{method:'PATCH',body:JSON.stringify(data)});
export const loadOverview=()=>api<Overview>('/overview');
export const loadMe=()=>api<{user:User}>('/me');
