import type { Pool, PoolClient } from 'pg';
import { ensureLocalRoadsideRoster, localDealerName } from './roadsideRoster.js';

// Only the local fixture identifiers are eligible. Keep IDs and ownership links intact.
export async function upgradeFixtures(db: Pool | PoolClient) {
  if (process.env.NODE_ENV === 'production') return;

  await db.query(`
    UPDATE users SET full_name = $1
      WHERE role = 'dealer' AND full_name = 'Nafis Ahmed'
      AND email IN ('admin@gmail.com', 'admin@fleettrack.local')
  `, [localDealerName]);

  await db.query(`
    UPDATE users SET email = replace(email, 'demo-buyer-', 'buyer-')
      WHERE role = 'customer' AND email ~ '^demo-buyer-[1-3]@fleettrack[.]invalid$';

    UPDATE documents d
      SET reference_number = replace(reference_number, 'DEMO-INS-', 'INS-26-'),
          notes = CASE WHEN notes = 'Demo data: not verified' THEN '' ELSE notes END
      FROM vehicles v WHERE v.id = d.vehicle_id
        AND v.chassis_number IN ('DEMO-CHASSIS-001','DEMO-CHASSIS-002')
        AND d.reference_number IN ('DEMO-INS-001','DEMO-INS-002');

    UPDATE sales s SET invoice_number = replace(invoice_number, 'DEMO-INV-', 'INV-26-')
      FROM vehicles v WHERE s.vehicle_id = v.id AND v.demo_route BETWEEN 0 AND 7
        AND s.invoice_number = 'DEMO-INV-' || lpad((v.demo_route+1)::text, 3, '0');

    UPDATE vehicles SET
      chassis_number = replace(chassis_number, 'DEMO-CHASSIS-', 'FT26CH'),
      engine_number = replace(engine_number, 'DEMO-ENG-', 'FT26EN'),
      registration_number = CASE WHEN registration_number = 'DEMO-DHAKA-' || (101+demo_route)
        THEN 'DHAKA-' || (101+demo_route) ELSE registration_number END
      WHERE chassis_number = 'DEMO-CHASSIS-' || lpad((demo_route+1)::text, 3, '0');

    UPDATE sales s SET invoice_number = replace(invoice_number, 'INV-FT-SAMPLE-', 'INV-FT-26-')
      FROM vehicles v WHERE s.vehicle_id = v.id AND s.invoice_number = 'INV-' || v.chassis_number
        AND v.chassis_number ~ '^FT-SAMPLE-(CAR|MOTORCYCLE|CNG|TRUCK|BUS)-SOLD-[0-9]{2}$';

    UPDATE vehicles SET chassis_number = replace(chassis_number, 'FT-SAMPLE-', 'FT-26-'),
      engine_number = replace(engine_number, 'FT-SAMPLE-', 'FT-26-')
      WHERE chassis_number ~ '^FT-SAMPLE-(CAR|MOTORCYCLE|CNG|TRUCK|BUS)-(SOLD|IN_STOCK)-[0-9]{2}$';
  `);
  await ensureLocalRoadsideRoster(db);
}
