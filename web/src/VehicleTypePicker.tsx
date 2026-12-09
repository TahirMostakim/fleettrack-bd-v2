import { ArrowRight, BusFront, CarFront, Gauge, Truck, Wrench } from 'lucide-react';
import type { Vehicle } from './types';

export type VehicleCategory = 'Car' | 'Motorcycle' | 'CNG' | 'Truck' | 'Bus';

export const vehicleCategories: {id: VehicleCategory; subtitle: string; emblem: string; hint: string}[] = [
  {id:'Car', subtitle:'Cars & SUVs', emblem:'🚙', hint:'Private cars, hatchbacks and SUVs'},
  {id:'Motorcycle', subtitle:'Two-wheelers', emblem:'🏍️', hint:'Motorcycles, scooters and bikes'},
  {id:'CNG', subtitle:'Three-wheelers', emblem:'🛺', hint:'CNG autorickshaws and three-wheelers'},
  {id:'Truck', subtitle:'Commercial fleet', emblem:'🚚', hint:'Cargo and logistics vehicles'},
  {id:'Bus', subtitle:'Passenger fleet', emblem:'🚌', hint:'Buses and passenger transport'}
];

export function VehicleCategoryIcon({category, size=20}: {category:VehicleCategory;size?:number}) {
  switch (category) {
    case 'Car': return <CarFront size={size}/>;
    case 'Motorcycle': return <Gauge size={size}/>;
    case 'CNG': return <Wrench size={size}/>;
    case 'Truck': return <Truck size={size}/>;
    case 'Bus': return <BusFront size={size}/>;
  }
}

export function VehicleTypePicker({
  vehicles, dealer, compact=false, active, onChoose
}: {
  vehicles: Vehicle[];
  dealer: boolean;
  compact?: boolean;
  active?: VehicleCategory | 'all';
  onChoose: (category: VehicleCategory) => void;
}) {
  return (
    <section className={`ft-vehicle-picker ${compact ? 'ft-vehicle-picker--compact' : ''}`}
      aria-label={dealer ? 'Choose a vehicle type to register' : 'Browse your vehicles by type'}>
      {!compact && <header className="ft-vehicle-picker__heading">
        <div><span className="ft-vehicle-picker__eyebrow">EXPLORE THE FLEET</span>
          <h3>{dealer ? 'What are you registering today?' : 'Find your vehicle type'}</h3>
          <p>{dealer ? 'Select a vehicle category, then enter its manufacturer, model and registration details.'
            : 'Choose a type to see only the vehicles registered to you.'}</p>
        </div>
        <span className="ft-vehicle-picker__total">{vehicles.length} registered</span>
      </header>}
      <div className="ft-vehicle-types">
        {vehicleCategories.map((type, index) => {
          const count = vehicles.filter(v => v.category === type.id).length;
          return (
            <button type="button" key={type.id} data-vehicle-type={type.id}
              className={`ft-vehicle-type ${active===type.id ? 'ft-vehicle-type--active' : ''}`}
              onClick={() => onChoose(type.id)}
              aria-pressed={!dealer ? active===type.id : undefined}
              aria-label={dealer ? `Register ${type.id}` : `Show my ${type.id} vehicles`}>
              <span className="ft-vehicle-type__top">
                <span className="ft-vehicle-type__symbol" aria-hidden="true"><VehicleCategoryIcon category={type.id}/></span>
                <span className="ft-vehicle-type__number">{String(index + 1).padStart(2, '0')}</span>
              </span>
              <span className="ft-vehicle-type__illustration" role="img" aria-label={type.id}>
                {type.emblem}
              </span>
              <span className="ft-vehicle-type__copy">
                <strong>{type.id}</strong><small>{type.subtitle}</small>
              </span>
              <span className="ft-vehicle-type__footer">
                <span>{compact ? 'Select type' : `${count} ${count===1?'vehicle':'vehicles'}`}</span>
                <span className="ft-vehicle-type__arrow" aria-hidden="true"><ArrowRight size={16}/></span>
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
