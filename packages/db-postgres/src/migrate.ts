import { migrate } from 'drizzle-orm/postgres-js/migrator';
import { getPg, getDb } from './index.js';

async function runMigrations() {
  console.log('Running migrations...');
  
  try {
    const pg = await getPg();
    const db = await getDb();
    await migrate(db, { migrationsFolder: './drizzle' });
    console.log('Migrations completed successfully');
  } catch (error) {
    console.error('Migration failed:', error);
    throw error;
  } finally {
    const pg = await getPg();
    await pg.end();
  }
}

runMigrations();