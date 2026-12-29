import { join } from 'node:path';
import { DatabaseService } from './database.service';

async function main(): Promise<void> {
  const db = new DatabaseService();
  try {
    const migrationsDir = join(process.cwd(), 'migrations');
    const applied = await db.runMigrations(migrationsDir);
    console.log(
      JSON.stringify({
        event: 'db.migrations.complete',
        newlyApplied: applied,
        timestampUtc: new Date().toISOString(),
      }),
    );
  } finally {
    await db.onModuleDestroy();
  }
}

void main();
