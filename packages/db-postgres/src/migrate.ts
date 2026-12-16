import { migrate } from 'drizzle-orm/postgres-js/migrator';
import { db, pg } from './index.js';

async function runMigrations() {
  console.log('Running migrations...');
  
  try {
    await migrate(db, { migrationsFolder: './drizzle' });
    console.log('Migrations completed successfully');
  } catch (error) {
    console.error('Migration failed:', error);
    throw error;
  } finally {
    await pg.end();
  }
}

runMigrations();