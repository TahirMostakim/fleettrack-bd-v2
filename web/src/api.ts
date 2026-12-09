import type { User,Overview } from './types';

export const base = import.meta.env.VITE_API_URL || '';
let accountKey:string|null=null;
export function bindAccount(user:User|null){accountKey=user?user.id+':'+user.role:null;}
export class ApiError extends Error { constructor(message:string,public status:number){super(message);} }

function apiUnavailable(): string {
  return import.meta.env.DEV
    ? 'Backend is not running. In Codespaces, stop the frontend server (Ctrl+C), then run npm run demo in the project root. The database and API must be running for login.'
    : 'The FleetTrack server is temporarily unavailable. Please try again later.';
}

export async function api<T>(path:string,options:RequestInit={}):Promise<T>{
  let response: Response;
  const expected=path==='/auth/login'?null:accountKey;
  try {
    response = await fetch(`${base}/api${path}`, {
      ...options,
      credentials:'include',cache:'no-store',
      headers:{'Content-Type':'application/json',...(expected?{'X-FleetTrack-Account':expected}:{}),...options.headers}
    });
  } catch {
    throw new Error(apiUnavailable());
  }

  // When Vite is running without Express, the proxy produces a 500 HTML
  // response. Do not display that as an invalid-password error.
  const contentType = response.headers.get('content-type') || '';
  const body: Record<string,unknown> = contentType.includes('application/json')
    ? await response.json().catch(()=>({}))
    : {};
  if (!response.ok) {
    if(response.status===401&&expected&&accountKey===expected){bindAccount(null);window.dispatchEvent(new Event('fleettrack-session-ended'));}
    if (typeof body.error==='string') {
      if (response.status>=500 && import.meta.env.DEV)
        throw new Error(body.error+' Check your API/database terminal, or restart with npm run demo.');
      throw new ApiError(body.error,response.status);
    }
    if (response.status>=500) throw new Error(apiUnavailable());
    throw new Error(`Request failed (${response.status})`);
  }
  if (!contentType.includes('application/json'))
    throw new Error('Unexpected response from the API. Check the backend process.');
  return body as T;
}
export const post=<T>(path:string,data:unknown)=>api<T>(path,{method:'POST',body:JSON.stringify(data)});
export const patch=<T>(path:string,data:unknown)=>api<T>(path,{method:'PATCH',body:JSON.stringify(data)});
export const loadOverview=()=>api<Overview & {account:{id:string;role:User['role']}}>('/overview');
export const loadMe=()=>api<{user:User}>('/me');
