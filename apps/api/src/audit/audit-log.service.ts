import { Injectable, OnModuleInit, Optional } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { DatabaseService } from '../database/database.service';

export interface AuditLogEntry {
  id: string;
  actorId: string;
  actorRole: string;
  action: string;
  targetType: string;
  targetId: string;
  reason: string;
  beforeJson: Record<string, unknown> | null;
  afterJson: Record<string, unknown> | null;
  createdAtUtc: string;
}

@Injectable()
export class AuditLogService implements OnModuleInit {
  private readonly entries: AuditLogEntry[] = [];

  constructor(@Optional() private readonly databaseService?: DatabaseService) {}

  async onModuleInit(): Promise<void> {
    if (!this.databaseService?.isConfigured()) return;
    try {
      const res = await this.databaseService.query<{
        id: string;
        actor_id: string;
        actor_role: string;
        action: string;
        target_type: string;
        target_id: string;
        reason: string;
        before_json: Record<string, unknown> | null;
        after_json: Record<string, unknown> | null;
        created_at: Date;
      }>(
        'SELECT id, actor_id, actor_role, action, target_type, target_id, reason, before_json, after_json, created_at FROM audit_logs ORDER BY created_at ASC LIMIT 2000',
      );
      for (const r of res.rows) {
        this.entries.push(
          Object.freeze({
            id: r.id,
            actorId: r.actor_id,
            actorRole: r.actor_role,
            action: r.action,
            targetType: r.target_type,
            targetId: r.target_id,
            reason: r.reason,
            beforeJson: r.before_json,
            afterJson: r.after_json,
            createdAtUtc: new Date(r.created_at).toISOString(),
          }),
        );
      }
    } catch {
      // Table may not exist yet
    }
  }

  record(input: Omit<AuditLogEntry, 'id' | 'createdAtUtc'>): AuditLogEntry {
    const entry: AuditLogEntry = {
      id: randomUUID(),
      ...input,
      createdAtUtc: new Date().toISOString(),
    };
    this.entries.push(Object.freeze(entry));

    if (this.databaseService?.isConfigured()) {
      void this.databaseService
        .query(
          `INSERT INTO audit_logs (id, actor_id, actor_role, action, target_type, target_id, reason, before_json, after_json, created_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb, $9::jsonb, $10)`,
          [
            entry.id,
            entry.actorId,
            entry.actorRole,
            entry.action,
            entry.targetType,
            entry.targetId,
            entry.reason,
            entry.beforeJson ? JSON.stringify(entry.beforeJson) : null,
            entry.afterJson ? JSON.stringify(entry.afterJson) : null,
            entry.createdAtUtc,
          ],
        )
        .catch(() => {});
    }

    return entry;
  }

  list(filter?: { targetType?: string; targetId?: string; limit?: number }): AuditLogEntry[] {
    let result = [...this.entries].reverse();
    if (filter?.targetType) {
      result = result.filter((e) => e.targetType === filter.targetType);
    }
    if (filter?.targetId) {
      result = result.filter((e) => e.targetId === filter.targetId);
    }
    const limit = filter?.limit ?? 100;
    return result.slice(0, limit);
  }
}
