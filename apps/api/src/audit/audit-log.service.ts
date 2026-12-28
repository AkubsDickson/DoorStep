import { Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';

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
export class AuditLogService {
  private readonly entries: AuditLogEntry[] = [];

  record(input: Omit<AuditLogEntry, 'id' | 'createdAtUtc'>): AuditLogEntry {
    const entry: AuditLogEntry = {
      id: randomUUID(),
      ...input,
      createdAtUtc: new Date().toISOString(),
    };
    this.entries.push(Object.freeze(entry));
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
