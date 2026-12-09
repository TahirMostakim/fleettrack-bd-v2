import { ArrowRight, BusFront, CarFront, Truck } from 'lucide-react';
import type { Vehicle } from './types';
import {useLanguage} from './Language';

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
    case 'Motorcycle': return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="5" cy="18" r="3"/><circle cx="19" cy="18" r="3"/>
      <path d="M8 18l4-7 4 7M12 11l-2-3H7m9 3 3-4h2M8 18h8m-4-7h4"/>
    </svg>;
    case 'CNG': return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 17V10c0-2.3 1.5-4 4-4h8c2.5 0 4 1.7 4 4v7M4 12h16M8 6l1-3h6l1 3M7 15h2m6 0h2M8 18h8"/>
      <circle cx="6" cy="19" r="1.7"/><circle cx="18" cy="19" r="1.7"/>
    </svg>;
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
  const {t}=useLanguage();
  return (
    <section className={`ft-vehicle-picker ${compact ? 'ft-vehicle-picker--compact' : ''}`}
      aria-label={t(dealer ? 'Choose a vehicle type to register' : 'Browse your vehicles by type')}>
      {!compact && <header className="ft-vehicle-picker__heading">
        <div><span className="ft-vehicle-picker__eyebrow">{t("EXPLORE THE FLEET")}</span>
          <h3>{t(dealer ? 'What are you registering today?' : 'Find your vehicle type')}</h3>
          <p>{t(dealer ? 'Select a vehicle category, then enter its manufacturer, model and registration details.'
            : 'Choose a type to see only the vehicles registered to you.')}</p>
        </div>
        <span className="ft-vehicle-picker__total">{t(vehicles.length+' registered')}</span>
      </header>}
      <div className="ft-vehicle-types">
        {vehicleCategories.map((type, index) => {
          const count = vehicles.filter(v => v.category === type.id).length;
          return (
            <button type="button" key={type.id} data-vehicle-type={type.id}
              className={`ft-vehicle-type ${active===type.id ? 'ft-vehicle-type--active' : ''}`}
              onClick={() => onChoose(type.id)}
              aria-pressed={!dealer ? active===type.id : undefined}
              aria-label={dealer ? `${t("Register vehicle")}: ${t(type.id)}` : `${t("My vehicles")}: ${t(type.id)}`}>
              <span className="ft-vehicle-type__top">
                <span className="ft-vehicle-type__symbol" aria-hidden="true"><VehicleCategoryIcon category={type.id}/></span>
                <span className="ft-vehicle-type__number">{String(index + 1).padStart(2, '0')}</span>
              </span>
              <span className="ft-vehicle-type__illustration" role="img" aria-label={type.id}>
                {type.emblem}
              </span>
              <span className="ft-vehicle-type__copy">
                <strong>{t(type.id)}</strong><small>{t(type.subtitle)}</small>
              </span>
              <span className="ft-vehicle-type__footer">
                <span>{compact ? t('Select type') : t(`${count} ${count===1?'vehicle':'vehicles'}`)}</span>
                <span className="ft-vehicle-type__arrow" aria-hidden="true"><ArrowRight size={16}/></span>
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
