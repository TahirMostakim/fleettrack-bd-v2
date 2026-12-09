import { MapContainer, TileLayer, Marker, Popup } from 'react-leaflet';
import type {LatLngExpression} from 'leaflet';
import 'leaflet/dist/leaflet.css';
import L from 'leaflet';
import type { Center,Roadside } from './types';
// Leaflet default marker images are resolved explicitly by Vite.
import marker2x from 'leaflet/dist/images/marker-icon-2x.png';
import marker from 'leaflet/dist/images/marker-icon.png';
import shadow from 'leaflet/dist/images/marker-shadow.png';
L.Icon.Default.mergeOptions({iconRetinaUrl:marker2x,iconUrl:marker,shadowUrl:shadow});
export function MapPanel({centers,requests=[],focus}:{centers:Center[];requests?:Roadside[];focus?:{lat:number;lng:number}}){
 const sites=centers.filter(c=>c.latitude!=null&&c.longitude!=null);
 const calls=requests.filter(r=>r.latitude!=null&&r.longitude!=null);
 const position:LatLngExpression=focus?[focus.lat,focus.lng] : sites.length?[Number(sites[0].latitude),Number(sites[0].longitude)]:[23.7806,90.4074];
 return <div className="mapbox"><MapContainer key={JSON.stringify(position)} center={position} zoom={12} scrollWheelZoom={false} style={{height:'100%',width:'100%'}}>
  <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'/>
  {sites.map(c=><Marker key={c.id} position={[Number(c.latitude),Number(c.longitude)]}><Popup><strong>{c.name}</strong><p>{c.address}</p></Popup></Marker>)}
  {calls.map(r=><Marker key={r.id} position={[Number(r.latitude),Number(r.longitude)]}><Popup><strong>Roadside request</strong><p>{r.problem} · {r.status}</p></Popup></Marker>)}
 </MapContainer></div>;
}
