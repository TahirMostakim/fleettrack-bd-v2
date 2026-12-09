import { VehicleCategoryIcon, type VehicleCategory } from './VehicleTypePicker';

const fleet: {type: VehicleCategory; label: string}[] = [
  {type:'Car',label:'Car'},
  {type:'Motorcycle',label:'Motorcycle'},
  {type:'CNG',label:'CNG three-wheeler'},
  {type:'Truck',label:'Truck'},
  {type:'Bus',label:'Bus'}
];

/**
 * Decorative, CSS-animated fleet silhouettes.
 * This uses existing vehicle icons, not an external autoplay video.
 */
export function SidebarFleetBackdrop() {
  return <div className="ft-sidebar-motion" aria-hidden="true">
    <div className="ft-sidebar-motion__aurora"/>
    <div className="ft-sidebar-motion__road ft-sidebar-motion__road--one"/>
    <div className="ft-sidebar-motion__road ft-sidebar-motion__road--two"/>
    {fleet.map((vehicle,i)=><div
      className={`ft-sidebar-motion__lane ft-sidebar-motion__lane--${i+1}`}
      key={vehicle.type}
      title={vehicle.label}>
      <span className="ft-sidebar-motion__vehicle">
        <VehicleCategoryIcon category={vehicle.type} size={33}/>
        <span className="ft-sidebar-motion__light"/>
      </span>
    </div>)}
    <div className="ft-sidebar-motion__horizon"/>
  </div>;
}
