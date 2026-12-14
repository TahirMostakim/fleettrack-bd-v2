import type { Pool, PoolClient } from 'pg';

export const localDealerName = 'FleetTrack Motors';
const sampleTeamGroups = [
  {category: 'Motorcycle', label: 'Motorcycle', count: 4},
  {category: 'CNG', label: 'CNG', count: 4},
  {category: 'Car', label: 'Car', count: 3},
  {category: 'Truck', label: 'Truck', count: 3},
  {category: 'Bus', label: 'Bus', count: 3}
];

// Stable IDs make setup repeatable and keep earlier assignments intact.
const sampleTeams = sampleTeamGroups.flatMap(({category, label, count}, groupIndex) =>
  Array.from({length: count}, (_, index) => {
    const key = (groupIndex + 1) * 100 + index + 1;
    return {
      id: '77cce840-730f-4e39-8460-' + String(key).padStart(12, '0'),
      name: `${label} Response ${index + 1}`,
      phone: '01X-0000-' + String(key).padStart(4, '0'),
      category
    };
  })
);

export async function ensureLocalRoadsideRoster(db: Pool | PoolClient) {
  if (process.env.NODE_ENV === 'production') return;

  await db.query(`
    INSERT INTO technicians(id,name,phone,center_id,categories,specialty,mobile_team)
    SELECT sample.id,sample.name,sample.phone,center.id,ARRAY[sample.category],
           sample.category || ' roadside assistance',true
    FROM jsonb_to_recordset($1::jsonb) AS sample(id uuid,name text,phone text,category text)
    CROSS JOIN LATERAL (
      SELECT id FROM service_centers
      WHERE name IN ('FleetTrack Tejgaon Service Hub','FleetTrack Workshop (Demo)')
      ORDER BY (name = 'FleetTrack Tejgaon Service Hub') DESC, created_at, id
      LIMIT 1
    ) AS center
    WHERE NOT EXISTS (
      SELECT 1 FROM technicians t WHERE t.center_id = center.id AND t.name = sample.name
    )
    ON CONFLICT(id) DO NOTHING
  `, [JSON.stringify(sampleTeams)]);
}
