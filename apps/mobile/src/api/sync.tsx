import { useDatabase } from '../db/DatabaseProvider';
import { LOCAL_TABLES } from '../db/schema';
import { api, API_BASE_URL } from './client';
import type { SQLiteDatabase } from 'expo-sqlite';

interface SyncResult {
  success: boolean;
  synced: number;
  errors: string[];
  conflicts: SyncConflict[];
}

interface SyncConflict {
  entity: string;
  id: string;
  localVersion: any;
  serverVersion: any;
  resolution: 'local' | 'server' | 'manual';
}

interface ServerSong {
  id: string;
  tenantId: string;
  title: string;
  composer: string | null;
  arranger: string | null;
  lyricist: string | null;
  keySignature: string | null;
  timeSignature: string | null;
  tempo: string | null;
  language: string | null;
  copyright: string | null;
  ccliNumber: string | null;
  publisher: string | null;
  yearPublished: number | null;
  description: string | null;
  status: string;
  submittedBy: string;
  approvedBy: string | null;
  approvedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

interface SyncStatus {
  phase: 'pull' | 'push' | 'full' | 'idle' | 'error';
  progress: number; // 0-1
  message: string;
  synced?: number;
  total?: number;
}

class SyncService {
  private db: SQLiteDatabase | null = null;
  private isSyncing = false;
  private listeners: Set<(status: SyncStatus) => void> = new Set();
  private conflictResolver: ConflictResolver | null = null;

  setDatabase(db: SQLiteDatabase) {
    this.db = db;
  }

  setConflictResolver(resolver: ConflictResolver) {
    this.conflictResolver = resolver;
  }

  subscribe(listener: (status: SyncStatus) => void) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private notify(status: SyncStatus) {
    this.listeners.forEach((l) => l(status));
  }

  async pull(tenantId: string, lastSync: string | null): Promise<SyncResult> {
    if (!this.db) throw new Error('Database not initialized');
    if (this.isSyncing) throw new Error('Sync already in progress');

    this.isSyncing = true;
    this.notify({ phase: 'pull', progress: 0, message: 'Starting pull sync...' });

    const result: SyncResult = { success: false, synced: 0, errors: [], conflicts: [] };

    try {
      // Build query params
      const params = new URLSearchParams();
      if (lastSync) params.append('since', lastSync);
      params.append('tenantId', tenantId);

      // Fetch songs
      this.notify({ phase: 'pull', progress: 0.1, message: 'Fetching songs...' });
      const songsResponse = await api.request<{ songs: ServerSong[] }>('get', '/songs/sync', undefined, params);
      const serverSongs: ServerSong[] = songsResponse.songs || [];

      this.notify({ phase: 'pull', progress: 0.3, message: `Processing ${serverSongs.length} songs...` });

      for (const song of serverSongs) {
        const conflict = await this.upsertSong(song, 'server');
        if (conflict) result.conflicts.push(conflict);
      }
      result.synced += serverSongs.length;

      // Fetch scores, tracks, lyrics, etc.
      // These could be separate endpoints or included in the song response
      // For now, assume they're included in the song response or fetched separately

      this.notify({ phase: 'pull', progress: 0.9, message: 'Updating sync metadata...' });
      await this.updateLastSync();

      result.success = true;
      this.notify({ phase: 'pull', progress: 1, message: 'Pull complete' });
    } catch (error) {
      result.errors.push((error as Error).message);
      this.notify({ phase: 'error', progress: 0, message: `Pull failed: ${(error as Error).message}` });
    } finally {
      this.isSyncing = false;
    }

    return result;
  }

  async push(tenantId: string): Promise<SyncResult> {
    if (!this.db) throw new Error('Database not initialized');
    if (this.isSyncing) throw new Error('Sync already in progress');

    this.isSyncing = true;
    this.notify({ phase: 'push', progress: 0, message: 'Starting push sync...' });

    const result: SyncResult = { success: false, synced: 0, errors: [], conflicts: [] };

    try {
      // Get pending changes
      const pending = await this.getPendingChanges();
      this.notify({ phase: 'push', progress: 0.1, message: `Pushing ${pending.length} changes...` });

      for (let i = 0; i < pending.length; i++) {
        const change = pending[i];
        try {
          const conflict = await this.pushChange(change);
          if (conflict) result.conflicts.push(conflict);
          await this.markSynced(change);
          result.synced++;
        } catch (error) {
          result.errors.push(`${change.entity}/${change.id}: ${(error as Error).message}`);
        }
        this.notify({ phase: 'push', progress: 0.1 + (i / pending.length) * 0.8, message: `Pushed ${i + 1}/${pending.length}` });
      }

      this.notify({ phase: 'push', progress: 1, message: 'Push complete' });
      result.success = true;
    } catch (error) {
      result.errors.push((error as Error).message);
      this.notify({ phase: 'error', progress: 0, message: `Push failed: ${(error as Error).message}` });
    } finally {
      this.isSyncing = false;
    }

    return result;
  }

  async fullSync(tenantId: string): Promise<SyncResult> {
    this.notify({ phase: 'full', progress: 0, message: 'Starting full sync...' });

    const pushResult = await this.push(tenantId);
    this.notify({ phase: 'full', progress: 0.5, message: 'Push complete, starting pull...' });

    const pullResult = await this.pull(tenantId, await this.getLastSync());

    return {
      success: pushResult.success && pullResult.success,
      synced: pushResult.synced + pullResult.synced,
      errors: [...pushResult.errors, ...pullResult.errors],
      conflicts: [...pushResult.conflicts, ...pullResult.conflicts],
    };
  }

  private async upsertSong(song: ServerSong, source: 'server' | 'local'): Promise<SyncConflict | null> {
    if (!this.db) return null;

    const isLocal = source === 'local';

    // Check if song exists locally
    const existing = await this.db.getFirstAsync<{ id: string; server_updated_at: string; local_dirty: number; updated_at: string }>(
      `SELECT id, server_updated_at, local_dirty, updated_at FROM ${LOCAL_TABLES.SONGS} WHERE id = ?`,
      [song.id]
    );

    if (existing) {
      // Check for conflicts - both local and server changed
      const serverUpdated = new Date(song.updatedAt).getTime();
      const localUpdated = new Date(existing.updated_at).getTime();
      const serverKnown = new Date(existing.server_updated_at).getTime();

      if (existing.local_dirty && serverKnown !== serverUpdated) {
        // Conflict: both local and server changed since last sync
        const conflict: SyncConflict = {
          entity: 'song',
          id: song.id,
          localVersion: { ...song, updatedAt: existing.updated_at },
          serverVersion: song,
          resolution: 'server', // default: server wins
        };

        // Try to resolve with custom resolver if available
        if (this.conflictResolver) {
          const resolution = await this.conflictResolver.resolve(conflict);
          conflict.resolution = resolution;
        }

        // Apply resolution
        if (conflict.resolution === 'local') {
          // Keep local changes, don't update from server
          return conflict;
        }
        // Server wins (default)
      }

      // Update existing
      await this.db.runAsync(
        `UPDATE ${LOCAL_TABLES.SONGS} SET
          title = ?, composer = ?, arranger = ?, lyricist = ?,
          key_signature = ?, time_signature = ?, tempo = ?,
          language = ?, copyright = ?, ccli_number = ?,
          publisher = ?, year_published = ?, description = ?,
          status = ?, submitted_by = ?, approved_by = ?,
          approved_at = ?, updated_at = ?,
          server_updated_at = ?, local_dirty = 0
        WHERE id = ?`,
        [
          song.title, song.composer, song.arranger, song.lyricist,
          song.keySignature, song.timeSignature, song.tempo,
          song.language, song.copyright, song.ccliNumber,
          song.publisher, song.yearPublished, song.description,
          song.status, song.submittedBy, song.approvedBy,
          song.approvedAt, song.updatedAt,
          song.updatedAt, song.id
        ]
      );
    } else {
      // Insert new
      await this.db.runAsync(
        `INSERT INTO ${LOCAL_TABLES.SONGS} (
          id, tenant_id, title, composer, arranger, lyricist,
          key_signature, time_signature, tempo, language,
          copyright, ccli_number, publisher, year_published,
          description, status, submitted_by, approved_by,
          approved_at, created_at, updated_at,
          server_updated_at, local_dirty
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)`,
        [
          song.id, song.tenantId, song.title, song.composer, song.arranger, song.lyricist,
          song.keySignature, song.timeSignature, song.tempo,
          song.language, song.copyright, song.ccliNumber,
          song.publisher, song.yearPublished, song.description,
          song.status, song.submittedBy, song.approvedBy,
          song.approvedAt, song.createdAt, song.updatedAt,
          song.updatedAt
        ]
      );
    }

    return null;
  }

  private async getPendingChanges(): Promise<any[]> {
    if (!this.db) return [];

    // Query all tables for local_dirty = 1 or deleted = 1
    const tables = [
      LOCAL_TABLES.SONGS,
      LOCAL_TABLES.SCORES,
      LOCAL_TABLES.TRACKS,
      LOCAL_TABLES.LYRICS,
      LOCAL_TABLES.TAGS,
      LOCAL_TABLES.TAG_LINKS,
      LOCAL_TABLES.SLOT_MAPPINGS,
      LOCAL_TABLES.ANNOTATIONS,
      LOCAL_TABLES.PRACTICE_LISTS,
      LOCAL_TABLES.PRACTICE_ITEMS,
    ];

    const changes: any[] = [];

    for (const table of tables) {
      const rows = await this.db.getAllAsync<{ id: string; local_dirty: number; deleted: number }>(
        `SELECT id, local_dirty, deleted FROM ${table} WHERE local_dirty = 1 OR deleted = 1`
      );
      for (const row of rows) {
        changes.push({
          entity: table,
          id: row.id,
          action: row.deleted ? 'delete' : 'update',
        });
      }
    }

    return changes;
  }

  private async pushChange(change: any): Promise<SyncConflict | null> {
    if (!this.db) return null;

    // Push a single change to the server
    // Implementation depends on the API endpoints
    // For now, return null (no conflict)
    return null;
  }

  private async markSynced(change: any) {
    if (!this.db) return;
    // Mark the change as synced (local_dirty = 0, update server_updated_at)
    await this.db.runAsync(
      `UPDATE ${change.entity} SET local_dirty = 0, server_updated_at = ? WHERE id = ?`,
      [new Date().toISOString(), change.id]
    );
  }

  private async getLastSync(): Promise<string | null> {
    if (!this.db) return null;
    const result = await this.db.getFirstAsync<{ value: string }>(
      `SELECT value FROM ${LOCAL_TABLES.SYNC_METADATA} WHERE key = 'last_sync'`
    );
    return result?.value || null;
  }

  private async updateLastSync() {
    if (!this.db) return;
    const now = new Date().toISOString();
    await this.db.runAsync(
      `INSERT OR REPLACE INTO ${LOCAL_TABLES.SYNC_METADATA} (key, value, updated_at) VALUES ('last_sync', ?, ?)`,
      [now, now]
    );
  }

  // Download management
  async downloadFile(storageKey: string, localPath: string, onProgress?: (progress: number) => void): Promise<string> {
    const response = await fetch(`${API_BASE_URL}/files/${storageKey}`, {
      headers: {
        Authorization: `Bearer ${api.accessTokenValue || ''}`,
      },
    });

    if (!response.ok) {
      throw new Error(`Download failed: ${response.statusText}`);
    }

    // In a real implementation, you'd use expo-file-system to download
    // For now, return the local path
    return localPath;
  }
}

// Conflict resolver interface for custom conflict resolution
export interface ConflictResolver {
  resolve(conflict: SyncConflict): Promise<'local' | 'server' | 'manual'>;
}

// Default conflict resolver: last-write-wins based on updated_at
export class LastWriteWinsResolver implements ConflictResolver {
  async resolve(conflict: SyncConflict): Promise<'local' | 'server' | 'manual'> {
    const localTime = new Date(conflict.localVersion.updatedAt || 0).getTime();
    const serverTime = new Date(conflict.serverVersion.updatedAt || 0).getTime();
    return serverTime >= localTime ? 'server' : 'local';
  }
}

export const syncService = new SyncService();
export default syncService;