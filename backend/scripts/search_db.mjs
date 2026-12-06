import { many, one } from '../src/db/schema.js';

async function search() {
  const tables = await many("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'");
  for (const t of tables) {
    const tableName = t.name;
    try {
      const sample = await one(`SELECT * FROM "${tableName}" LIMIT 1`);
      if (!sample) continue;
      const cols = Object.keys(sample);
      const whereClauses = cols.map(c => `"${c}" LIKE '%5752984570073289056%' OR "${c}" LIKE '%4348614214534720937%'`).join(' OR ');
      const rows = await many(`SELECT * FROM "${tableName}" WHERE ${whereClauses}`);
      if (rows && rows.length > 0) {
        console.log('=== FOUND IN TABLE:', tableName, '===');
        for (const r of rows) {
          console.log(JSON.stringify(r, null, 2));
        }
      }
    } catch (e) {
      // ignore
    }
  }
}

search().then(() => process.exit(0)).catch(err => {
  console.error(err);
  process.exit(1);
});
