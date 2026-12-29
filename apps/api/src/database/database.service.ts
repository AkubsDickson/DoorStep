import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Pool } from 'pg';

@Injectable()
export class DatabaseService implements OnModuleDestroy {
  private readonly pool: Pool | null;

  constructor() {
    const url = process.env.DATABASE_URL?.trim();
    if (url) {
      this.pool = new Pool({
        connectionString: url,
        max: 10,
        idleTimeoutMillis: 30_000,
        connectionTimeoutMillis: 5_000,
      });
    } else {
      this.pool = null;
    }
  }

  isConfigured(): boolean {
    return this.pool !== null;
  }

  async ping(): Promise<'ok' | 'degraded' | 'unconfigured'> {
    if (!this.pool) return 'unconfigured';
    try {
      await this.pool.query('SELECT 1');
      return 'ok';
    } catch {
      return 'degraded';
    }
  }

  listMigrationFiles(migrationsDir = join(__dirname, '..', '..', 'migrations')): string[] {
    return readdirSync(migrationsDir)
      .filter((name) => name.endsWith('.sql'))
      .sort();
  }

  /**
   * Idempotently applies all SQL migrations in apps/api/migrations/*.sql.
   */
  async runMigrations(migrationsDir = join(__dirname, '..', '..', 'migrations')): Promise<string[]> {
    if (!this.pool) {
      throw new Error('DATABASE_URL is not configured; cannot run SQL migrations.');
    }

    await this.pool.query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        filename TEXT PRIMARY KEY,
        applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);

    const appliedRes = await this.pool.query<{ filename: string }>(
      'SELECT filename FROM schema_migrations',
    );
    const applied = new Set(appliedRes.rows.map((r) => r.filename));
    const files = this.listMigrationFiles(migrationsDir);
    const newlyApplied: string[] = [];

    for (const file of files) {
      if (applied.has(file)) continue;
      const sql = readFileSync(join(migrationsDir, file), 'utf8');
      const client = await this.pool.connect();
      try {
        await client.query('BEGIN');
        await client.query(sql);
        await client.query('INSERT INTO schema_migrations (filename) VALUES ($1)', [file]);
        await client.query('COMMIT');
        newlyApplied.push(file);
      } catch (err) {
        await client.query('ROLLBACK');
        throw err;
      } finally {
        client.release();
      }
    }

    return newlyApplied;
  }

  async onModuleDestroy(): Promise<void> {
    if (this.pool) {
      await this.pool.end();
    }
  }
}
