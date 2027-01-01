import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Pool, type QueryResult, type QueryResultRow } from 'pg';

@Injectable()
export class DatabaseService implements OnModuleDestroy {
  private readonly pool: Pool | null;

  constructor() {
    const url = process.env.DATABASE_URL?.trim();
    const appEnv = process.env.APP_ENV?.trim();
    if (!url && (appEnv === 'staging' || appEnv === 'production')) {
      throw new Error(
        `DATABASE_URL is required when APP_ENV=${appEnv}. In-memory fallback is only allowed in local/test.`,
      );
    }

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

  async query<T extends QueryResultRow = QueryResultRow>(
    text: string,
    params?: unknown[],
  ): Promise<QueryResult<T>> {
    if (!this.pool) {
      throw new Error('DATABASE_URL is not configured.');
    }
    return this.pool.query<T>(text, params);
  }

  /**
   * Persists a domain record durably into PostgreSQL when DATABASE_URL is configured.
   */
  async upsertState(namespace: string, recordKey: string, payload: unknown): Promise<void> {
    if (!this.pool) return;
    await this.pool.query(
      `INSERT INTO app_state_records (namespace, record_key, payload_json, updated_at)
       VALUES ($1, $2, $3::jsonb, NOW())
       ON CONFLICT (namespace, record_key)
       DO UPDATE SET payload_json = EXCLUDED.payload_json, updated_at = NOW()`,
      [namespace, recordKey, JSON.stringify(payload)],
    );
  }

  async deleteState(namespace: string, recordKey: string): Promise<void> {
    if (!this.pool) return;
    await this.pool.query(
      'DELETE FROM app_state_records WHERE namespace = $1 AND record_key = $2',
      [namespace, recordKey],
    );
  }

  async loadStateNamespace<T>(namespace: string): Promise<Array<{ key: string; payload: T }>> {
    if (!this.pool) return [];
    try {
      const res = await this.pool.query<{ record_key: string; payload_json: T }>(
        'SELECT record_key, payload_json FROM app_state_records WHERE namespace = $1 ORDER BY updated_at ASC',
        [namespace],
      );
      return res.rows.map((r) => ({ key: r.record_key, payload: r.payload_json }));
    } catch {
      return [];
    }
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
