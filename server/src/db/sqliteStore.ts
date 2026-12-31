import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { DatabaseSync } from 'node:sqlite'
import { sha256Hex } from '../auth/crypto.js'

export type SyncEntityType =
  | 'note'
  | 'review'
  | 'task'
  | 'todo_habit'
  | 'focus_session'
  | 'bookmark'
  | 'attachment'
  | 'reading_progress'
  | 'template'
  | 'saved_filter'

export type SyncOpKind = 'upsert' | 'soft_delete' | 'purge'

export interface UserRecord {
  id: string
  email: string
  passwordHash: string
  displayName: string
  createdAt: string
}

export interface DeviceRecord {
  id: string
  userId: string
  deviceName: string
  platform: string
  refreshTokenHash: string
  lastSeenAt: string
  revokedAt: string | null
  createdAt: string
}

export interface IncomingSyncOp {
  opId: string
  entityType: SyncEntityType
  entityId: string
  op: SyncOpKind
  baseVersion: number
  payload: Record<string, unknown> | null
}

export interface SyncAcceptedItem {
  opId: string
  entityType: SyncEntityType
  entityId: string
  newVersion: number
  syncSeq: number
}

export interface SyncConflictItem {
  opId: string
  entityType: SyncEntityType
  entityId: string
  localVersion: number
  remoteVersion: number
  remotePayload: Record<string, unknown> | null
  remoteUpdatedAt: string
  remoteDeviceId: string
}

export interface SyncPullChange {
  seq: number
  entityType: SyncEntityType
  entityId: string
  spaceId: string
  op: SyncOpKind
  version: number
  payload: Record<string, unknown> | null
  updatedAt: string
  sourceDeviceId: string
}

export interface AttachmentBlobRecord {
  id: string
  userId: string
  sha256: string
  fileName: string
  mimeType: string
  sizeBytes: number
  storagePath: string
  createdAt: string
}

export class ZhijiSqliteStore {
  private db: DatabaseSync

  constructor(dbPath: string) {
    if (dbPath !== ':memory:') {
      const dir = path.dirname(path.resolve(dbPath))
      fs.mkdirSync(dir, { recursive: true })
    }
    this.db = new DatabaseSync(dbPath)
    this.db.exec('PRAGMA journal_mode = WAL;')
    this.db.exec('PRAGMA foreign_keys = ON;')
    this.migrate()
  }

  private migrate(): void {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY,
        email TEXT NOT NULL UNIQUE,
        password_hash TEXT NOT NULL,
        display_name TEXT NOT NULL,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS devices (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        device_name TEXT NOT NULL,
        platform TEXT NOT NULL,
        refresh_token_hash TEXT NOT NULL,
        last_seen_at TEXT NOT NULL,
        revoked_at TEXT,
        created_at TEXT NOT NULL,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      );

      CREATE INDEX IF NOT EXISTS idx_devices_user ON devices(user_id);

      CREATE TABLE IF NOT EXISTS sync_entities (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        space_id TEXT NOT NULL,
        entity_type TEXT NOT NULL,
        entity_id TEXT NOT NULL,
        version INTEGER NOT NULL DEFAULT 1,
        sync_seq INTEGER NOT NULL DEFAULT 0,
        payload_json TEXT,
        content_hash TEXT NOT NULL,
        encrypted_envelope TEXT,
        updated_by_device TEXT NOT NULL,
        deleted_at TEXT,
        purged_at TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        UNIQUE(user_id, space_id, entity_type, entity_id),
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      );

      CREATE INDEX IF NOT EXISTS idx_sync_entities_cursor ON sync_entities(user_id, space_id, sync_seq);

      CREATE TABLE IF NOT EXISTS sync_changes (
        seq INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id TEXT NOT NULL,
        space_id TEXT NOT NULL,
        entity_type TEXT NOT NULL,
        entity_id TEXT NOT NULL,
        operation TEXT NOT NULL,
        version INTEGER NOT NULL,
        payload_json TEXT,
        source_device_id TEXT NOT NULL,
        changed_at TEXT NOT NULL,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      );

      CREATE INDEX IF NOT EXISTS idx_sync_changes_pull ON sync_changes(user_id, space_id, seq);

      CREATE TABLE IF NOT EXISTS attachment_blobs (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        sha256 TEXT NOT NULL,
        file_name TEXT NOT NULL,
        mime_type TEXT NOT NULL,
        size_bytes INTEGER NOT NULL,
        storage_path TEXT NOT NULL,
        created_at TEXT NOT NULL,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      );

      CREATE INDEX IF NOT EXISTS idx_att_blobs_user_sha ON attachment_blobs(user_id, sha256);

      CREATE TABLE IF NOT EXISTS timer_transfers (
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        id TEXT NOT NULL,
        sender TEXT NOT NULL,
        receiver TEXT,
        payload TEXT,
        PRIMARY KEY (user_id,id)
      );
      CREATE UNIQUE INDEX IF NOT EXISTS idx_timer_pending ON timer_transfers(user_id) WHERE payload IS NOT NULL;
    `)
  }

  close(): void {
    this.db.close()
  }

  // 每个账号同一时刻最多有一项待接收。确认落盘后清除正文，仅保留已处理 ID，避免超时重试重复提交。
  offerTimer(user:string,device:string,id:string,timer:unknown) {
    this.db.prepare('INSERT OR IGNORE INTO timer_transfers(user_id,id,sender,payload) VALUES(?,?,?,?)')
      .run(user,id,device,JSON.stringify(timer))
    return !!this.db.prepare('SELECT 1 FROM timer_transfers WHERE user_id=? AND id=? AND sender=?').get(user,id,device)
  }

  pendingTimer(user:string,device:string) {
    const row=this.db.prepare('SELECT id,sender,receiver,payload FROM timer_transfers WHERE user_id=? AND payload IS NOT NULL')
      .get(user) as {id:string;sender:string;receiver:string|null;payload:string}|undefined
    if (!row || (row.receiver && row.receiver!==device)) return null
    const timer=JSON.parse(row.payload)
    return { id:row.id, sender:row.sender, deviceName:this.findDeviceById(row.sender)?.deviceName,
      title:timer.activeTaskText, todoId:timer.todoId, seconds:timer.accumulatedSec, startedAt:timer.sessionStartedAt }
  }

  claimTimer(user:string,device:string,id:string) {
    const row=this.db.prepare(`UPDATE timer_transfers SET receiver=? WHERE user_id=? AND id=?
      AND payload IS NOT NULL AND (receiver IS NULL OR receiver=?) RETURNING payload`)
      .get(device,user,id,device) as {payload:string}|undefined
    return row ? JSON.parse(row.payload) : null
  }

  acknowledgeTimer(user:string,device:string,id:string) {
    return !!this.db.prepare('UPDATE timer_transfers SET payload=NULL WHERE user_id=? AND id=? AND receiver=? RETURNING id')
      .get(user,id,device)
  }

  createUser(email: string, passwordHash: string, displayName: string): UserRecord {
    const id = `usr_${crypto.randomUUID()}`
    const now = new Date().toISOString()
    this.db
      .prepare(
        'INSERT INTO users (id, email, password_hash, display_name, created_at) VALUES (?, ?, ?, ?, ?)'
      )
      .run(id, email.toLowerCase(), passwordHash, displayName, now)
    return { id, email: email.toLowerCase(), passwordHash, displayName, createdAt: now }
  }

  findUserByEmail(email: string): UserRecord | null {
    const row = this.db
      .prepare('SELECT id, email, password_hash, display_name, created_at FROM users WHERE email = ?')
      .get(email.toLowerCase()) as
      | { id: string; email: string; password_hash: string; display_name: string; created_at: string }
      | undefined
    if (!row) return null
    return {
      id: row.id,
      email: row.email,
      passwordHash: row.password_hash,
      displayName: row.display_name,
      createdAt: row.created_at
    }
  }

  findUserById(userId: string): UserRecord | null {
    const row = this.db
      .prepare('SELECT id, email, password_hash, display_name, created_at FROM users WHERE id = ?')
      .get(userId) as
      | { id: string; email: string; password_hash: string; display_name: string; created_at: string }
      | undefined
    if (!row) return null
    return {
      id: row.id,
      email: row.email,
      passwordHash: row.password_hash,
      displayName: row.display_name,
      createdAt: row.created_at
    }
  }

  upsertDevice(input: {
    deviceId: string
    userId: string
    deviceName: string
    platform: string
    refreshTokenHash: string
  }): DeviceRecord {
    const now = new Date().toISOString()
    const existing = this.findDeviceById(input.deviceId)
    if (existing && existing.userId === input.userId) {
      this.db
        .prepare(
          'UPDATE devices SET device_name = ?, platform = ?, refresh_token_hash = ?, last_seen_at = ?, revoked_at = NULL WHERE id = ?'
        )
        .run(input.deviceName, input.platform, input.refreshTokenHash, now, input.deviceId)
      return {
        ...existing,
        deviceName: input.deviceName,
        platform: input.platform,
        refreshTokenHash: input.refreshTokenHash,
        lastSeenAt: now,
        revokedAt: null
      }
    }
    const id = existing ? `${input.deviceId}_${crypto.randomBytes(3).toString('hex')}` : input.deviceId
    this.db
      .prepare(
        'INSERT INTO devices (id, user_id, device_name, platform, refresh_token_hash, last_seen_at, revoked_at, created_at) VALUES (?, ?, ?, ?, ?, ?, NULL, ?)'
      )
      .run(id, input.userId, input.deviceName, input.platform, input.refreshTokenHash, now, now)
    return {
      id,
      userId: input.userId,
      deviceName: input.deviceName,
      platform: input.platform,
      refreshTokenHash: input.refreshTokenHash,
      lastSeenAt: now,
      revokedAt: null,
      createdAt: now
    }
  }

  findDeviceById(deviceId: string): DeviceRecord | null {
    const row = this.db
      .prepare(
        'SELECT id, user_id, device_name, platform, refresh_token_hash, last_seen_at, revoked_at, created_at FROM devices WHERE id = ?'
      )
      .get(deviceId) as
      | {
          id: string
          user_id: string
          device_name: string
          platform: string
          refresh_token_hash: string
          last_seen_at: string
          revoked_at: string | null
          created_at: string
        }
      | undefined
    if (!row) return null
    return {
      id: row.id,
      userId: row.user_id,
      deviceName: row.device_name,
      platform: row.platform,
      refreshTokenHash: row.refresh_token_hash,
      lastSeenAt: row.last_seen_at,
      revokedAt: row.revoked_at,
      createdAt: row.created_at
    }
  }

  listDevices(userId: string): DeviceRecord[] {
    const rows = this.db
      .prepare(
        'SELECT id, user_id, device_name, platform, refresh_token_hash, last_seen_at, revoked_at, created_at FROM devices WHERE user_id = ? ORDER BY last_seen_at DESC'
      )
      .all(userId) as Array<{
      id: string
      user_id: string
      device_name: string
      platform: string
      refresh_token_hash: string
      last_seen_at: string
      revoked_at: string | null
      created_at: string
    }>
    return rows.map(r => ({
      id: r.id,
      userId: r.user_id,
      deviceName: r.device_name,
      platform: r.platform,
      refreshTokenHash: r.refresh_token_hash,
      lastSeenAt: r.last_seen_at,
      revokedAt: r.revoked_at,
      createdAt: r.created_at
    }))
  }

  rotateDeviceRefreshToken(deviceId: string, newRefreshTokenHash: string): void {
    const now = new Date().toISOString()
    this.db
      .prepare('UPDATE devices SET refresh_token_hash = ?, last_seen_at = ? WHERE id = ?')
      .run(newRefreshTokenHash, now, deviceId)
  }

  touchDevice(deviceId: string): void {
    this.db
      .prepare('UPDATE devices SET last_seen_at = ? WHERE id = ?')
      .run(new Date().toISOString(), deviceId)
  }

  revokeDevice(userId: string, deviceId: string): boolean {
    const now = new Date().toISOString()
    const info = this.db
      .prepare('UPDATE devices SET revoked_at = ? WHERE id = ? AND user_id = ? AND revoked_at IS NULL')
      .run(now, deviceId, userId)
    return Number(info.changes) > 0
  }

  getLatestSeq(userId: string, spaceId: string): number {
    const row = this.db
      .prepare('SELECT COALESCE(MAX(seq), 0) AS max_seq FROM sync_changes WHERE user_id = ? AND space_id = ?')
      .get(userId, spaceId) as { max_seq: number }
    return Number(row?.max_seq ?? 0)
  }

  /**
   * 事务级批量推送同步变更，内置严格乐观锁冲突检测（绝不静默覆盖）
   */
  pushSyncOps(input: {
    userId: string
    deviceId: string
    spaceId: string
    ops: IncomingSyncOp[]
  }): { accepted: SyncAcceptedItem[]; conflicts: SyncConflictItem[]; latestSeq: number } {
    const accepted: SyncAcceptedItem[] = []
    const conflicts: SyncConflictItem[] = []
    const now = new Date().toISOString()

    this.db.exec('BEGIN IMMEDIATE;')
    try {
      for (const op of input.ops) {
        const existing = this.db
          .prepare(
            `SELECT id, version, payload_json, updated_at, updated_by_device, deleted_at, purged_at
             FROM sync_entities
             WHERE user_id = ? AND space_id = ? AND entity_type = ? AND entity_id = ?`
          )
          .get(input.userId, input.spaceId, op.entityType, op.entityId) as
          | {
              id: string
              version: number
              payload_json: string | null
              updated_at: string
              updated_by_device: string
              deleted_at: string | null
              purged_at: string | null
            }
          | undefined

        // 冲突检测：若远端已存在且版本高于客户端声称的 baseVersion，则拒绝覆盖并返回远端快照供三方裁决
        if (existing && existing.version !== op.baseVersion) {
          conflicts.push({
            opId: op.opId,
            entityType: op.entityType,
            entityId: op.entityId,
            localVersion: op.baseVersion,
            remoteVersion: existing.version,
            remotePayload: existing.payload_json ? (JSON.parse(existing.payload_json) as Record<string, unknown>) : null,
            remoteUpdatedAt: existing.updated_at,
            remoteDeviceId: existing.updated_by_device
          })
          continue
        }

        const nextVersion = existing ? existing.version + 1 : 1
        const payloadStr = op.op === 'purge' ? null : JSON.stringify(op.payload ?? {})
        const contentHash = sha256Hex(payloadStr ?? `purge:${op.entityId}`)

        const changeInfo = this.db
          .prepare(
            `INSERT INTO sync_changes (user_id, space_id, entity_type, entity_id, operation, version, payload_json, source_device_id, changed_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
          )
          .run(
            input.userId,
            input.spaceId,
            op.entityType,
            op.entityId,
            op.op,
            nextVersion,
            payloadStr,
            input.deviceId,
            now
          )
        const syncSeq = Number(changeInfo.lastInsertRowid)

        const deletedAt = op.op === 'soft_delete' ? now : op.op === 'upsert' ? null : existing?.deleted_at ?? now
        const purgedAt = op.op === 'purge' ? now : null

        if (existing) {
          this.db
            .prepare(
              `UPDATE sync_entities
               SET version = ?, sync_seq = ?, payload_json = ?, content_hash = ?, updated_by_device = ?,
                   deleted_at = ?, purged_at = ?, updated_at = ?
               WHERE id = ?`
            )
            .run(nextVersion, syncSeq, payloadStr, contentHash, input.deviceId, deletedAt, purgedAt, now, existing.id)
        } else {
          this.db
            .prepare(
              `INSERT INTO sync_entities
               (id, user_id, space_id, entity_type, entity_id, version, sync_seq, payload_json, content_hash,
                updated_by_device, deleted_at, purged_at, created_at, updated_at)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
            )
            .run(
              `ent_${crypto.randomUUID()}`,
              input.userId,
              input.spaceId,
              op.entityType,
              op.entityId,
              nextVersion,
              syncSeq,
              payloadStr,
              contentHash,
              input.deviceId,
              deletedAt,
              purgedAt,
              now,
              now
            )
        }

        accepted.push({
          opId: op.opId,
          entityType: op.entityType,
          entityId: op.entityId,
          newVersion: nextVersion,
          syncSeq
        })
      }

      this.db.exec('COMMIT;')
    } catch (err) {
      this.db.exec('ROLLBACK;')
      throw err
    }

    return {
      accepted,
      conflicts,
      latestSeq: this.getLatestSeq(input.userId, input.spaceId)
    }
  }

  pullSyncChanges(input: {
    userId: string
    spaceId: string
    sinceSeq: number
    limit: number
  }): { changes: SyncPullChange[]; nextSeq: number; hasMore: boolean } {
    const safeLimit = Math.min(Math.max(1, input.limit), 500)
    const rows = this.db
      .prepare(
        `SELECT seq, entity_type, entity_id, space_id, operation, version, payload_json, source_device_id, changed_at
         FROM sync_changes
         WHERE user_id = ? AND space_id = ? AND seq > ?
         ORDER BY seq ASC
         LIMIT ?`
      )
      .all(input.userId, input.spaceId, input.sinceSeq, safeLimit + 1) as Array<{
      seq: number
      entity_type: SyncEntityType
      entity_id: string
      space_id: string
      operation: SyncOpKind
      version: number
      payload_json: string | null
      source_device_id: string
      changed_at: string
    }>

    const hasMore = rows.length > safeLimit
    const slice = hasMore ? rows.slice(0, safeLimit) : rows
    const changes: SyncPullChange[] = slice.map(r => ({
      seq: Number(r.seq),
      entityType: r.entity_type,
      entityId: r.entity_id,
      spaceId: r.space_id,
      op: r.operation,
      version: Number(r.version),
      payload: r.payload_json ? (JSON.parse(r.payload_json) as Record<string, unknown>) : null,
      updatedAt: r.changed_at,
      sourceDeviceId: r.source_device_id
    }))
    const nextSeq = changes.length ? changes[changes.length - 1].seq : input.sinceSeq
    return { changes, nextSeq, hasMore }
  }

  findAttachmentByUserSha(userId: string, sha256: string): AttachmentBlobRecord | null {
    const row = this.db
      .prepare(
        `SELECT id, user_id, sha256, file_name, mime_type, size_bytes, storage_path, created_at
         FROM attachment_blobs WHERE user_id = ? AND sha256 = ? LIMIT 1`
      )
      .get(userId, sha256) as
      | {
          id: string
          user_id: string
          sha256: string
          file_name: string
          mime_type: string
          size_bytes: number
          storage_path: string
          created_at: string
        }
      | undefined
    if (!row) return null
    return {
      id: row.id,
      userId: row.user_id,
      sha256: row.sha256,
      fileName: row.file_name,
      mimeType: row.mime_type,
      sizeBytes: Number(row.size_bytes),
      storagePath: row.storage_path,
      createdAt: row.created_at
    }
  }

  findAttachmentById(userId: string, id: string): AttachmentBlobRecord | null {
    const row = this.db
      .prepare(
        `SELECT id, user_id, sha256, file_name, mime_type, size_bytes, storage_path, created_at
         FROM attachment_blobs WHERE user_id = ? AND id = ? LIMIT 1`
      )
      .get(userId, id) as
      | {
          id: string
          user_id: string
          sha256: string
          file_name: string
          mime_type: string
          size_bytes: number
          storage_path: string
          created_at: string
        }
      | undefined
    if (!row) return null
    return {
      id: row.id,
      userId: row.user_id,
      sha256: row.sha256,
      fileName: row.file_name,
      mimeType: row.mime_type,
      sizeBytes: Number(row.size_bytes),
      storagePath: row.storage_path,
      createdAt: row.created_at
    }
  }

  createAttachmentBlob(input: {
    userId: string
    sha256: string
    fileName: string
    mimeType: string
    sizeBytes: number
    storagePath: string
  }): AttachmentBlobRecord {
    const id = `att_${crypto.randomUUID()}`
    const now = new Date().toISOString()
    this.db
      .prepare(
        `INSERT INTO attachment_blobs (id, user_id, sha256, file_name, mime_type, size_bytes, storage_path, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(id, input.userId, input.sha256, input.fileName, input.mimeType, input.sizeBytes, input.storagePath, now)
    return {
      id,
      userId: input.userId,
      sha256: input.sha256,
      fileName: input.fileName,
      mimeType: input.mimeType,
      sizeBytes: input.sizeBytes,
      storagePath: input.storagePath,
      createdAt: now
    }
  }
}
