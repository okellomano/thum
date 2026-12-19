import React, { useCallback, useEffect, useState } from 'react';
import { useDatabase, DatabaseContext } from './DatabaseProvider';
export { useDatabase } from './DatabaseProvider';
import type { SQLiteDatabase, SQLiteRunResult, SQLiteBindValue } from 'expo-sqlite';
import { LOCAL_TABLES } from './schema';


export interface PracticeList {
  id: string;
  name: string;
  color?: string;
  song_count?: number;
  total_duration?: number;
}

export interface Song {
  id: string;
  title: string;
  composer?: string;
  arranger?: string;
  keySignature?: string;
  status: string;
}

type BindParams = SQLiteBindValue[];

/**
 * Generic query hooks
 */
export function useQuery<T>(sql: string, params: BindParams = [], deps: unknown[] = []) {
  const db = useDatabase();
  const [data, setData] = useState<T[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  const paramsKey = JSON.stringify(params);
  const fetch = useCallback(async () => {
    if (!db) return;
    try {
      setLoading(true);
      const result = await db.getAllAsync<T>(sql, params);
      setData(result);
      setError(null);
    } catch (err) {
      setError(err as Error);
    } finally {
      setLoading(false);
    }
  }, [db, sql, paramsKey]);

  const dep0 = deps[0];
  const dep1 = deps[1];
  const dep2 = deps[2];
  const dep3 = deps[3];
  const dep4 = deps[4];
  useEffect(() => {
    // Defer the fetch to avoid synchronous setState in effect
    const timer = setTimeout(() => {
      fetch();
    }, 0);
    return () => clearTimeout(timer);
  }, [fetch, dep0, dep1, dep2, dep3, dep4]);

  return { data, loading, error, refetch: fetch };
}

export function useOptionalQuery<T>(sql: string, params: BindParams = [], deps: unknown[] = []) {
  const context = React.useContext(DatabaseContext);
  const [data, setData] = useState<T[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  const paramsKey = JSON.stringify(params);
  const fetch = useCallback(async () => {
    if (!context?.db) return;
    try {
      setLoading(true);
      const result = await context.db.getAllAsync<T>(sql, params);
      setData(result);
      setError(null);
    } catch (err) {
      setError(err as Error);
    } finally {
      setLoading(false);
    }
  }, [context?.db, sql, paramsKey]);

  const dep0 = deps[0];
  const dep1 = deps[1];
  const dep2 = deps[2];
  const dep3 = deps[3];
  const dep4 = deps[4];
  useEffect(() => {
    const timer = setTimeout(() => {
      fetch();
    }, 0);
    return () => clearTimeout(timer);
  }, [fetch, dep0, dep1, dep2, dep3, dep4]);

  return { data, loading, error, refetch: fetch };
}

export function useQueryFirst<T>(sql: string, params: BindParams = [], deps: unknown[] = []) {
  const db = useDatabase();
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  const fetch = useCallback(async () => {
    if (!db) return;
    try {
      setLoading(true);
      const result = await db.getFirstAsync<T>(sql, params);
      setData(result);
      setError(null);
    } catch (err) {
      setError(err as Error);
    } finally {
      setLoading(false);
    }
  }, [db, sql]);

  const dep0 = deps[0];
  const dep1 = deps[1];
  const dep2 = deps[2];
  const dep3 = deps[3];
  const dep4 = deps[4];
  useEffect(() => {
    // Defer the fetch to avoid synchronous setState in effect
    const timer = setTimeout(() => {
      fetch();
    }, 0);
    return () => clearTimeout(timer);
  }, [fetch, dep0, dep1, dep2, dep3, dep4]);

  return { data, loading, error, refetch: fetch };
}

export function useMutation(sql: string) {
  const db = useDatabase();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  const execute = useCallback(
    async (params: BindParams = []): Promise<SQLiteRunResult> => {
      if (!db) throw new Error('Database not initialized');
      try {
        setLoading(true);
        setError(null);
        const result = await db.runAsync(sql, params);
        return result;
      } catch (err) {
        setError(err as Error);
        throw err;
      } finally {
        setLoading(false);
      }
    },
    [db, sql]
  );

  return { execute, loading, error };
}

/**
 * Song-specific hooks
 */
export function useSongs(tenantId: string, options?: { status?: string; search?: string }) {
  const db = useDatabase();

  let sql = `SELECT * FROM ${LOCAL_TABLES.SONGS} WHERE tenant_id = ?`;
  const params: any[] = [tenantId];

  if (options?.status) {
    sql += ` AND status = ?`;
    params.push(options.status);
  }
  if (options?.search) {
    sql += ` AND (title LIKE ? OR composer LIKE ? OR arranger LIKE ?)`;
    params.push(`%${options.search}%`, `%${options.search}%`, `%${options.search}%`);
  }

  sql += ` ORDER BY updated_at DESC`;

  return useQuery<Song>(sql, params, [options?.status, options?.search]);
}

export function useSong<T = any>(songId: string) {
  const db = useDatabase();

  const sql = `
    SELECT s.*,
      (SELECT json_group_array(json_object('id', sc.id, 'file_type', sc.file_type, 'storage_key', sc.storage_key, 'file_name', sc.file_name, 'file_size', sc.file_size, 'mime_type', sc.mime_type, 'checksum', sc.checksum, 'page_count', sc.page_count, 'is_primary', sc.is_primary, 'local_path', sc.local_path))
       FROM ${LOCAL_TABLES.SCORES} sc WHERE sc.song_id = s.id AND sc.deleted = 0) as scores,
      (SELECT json_group_array(json_object('id', tr.id, 'voice_part', tr.voice_part, 'storage_key', tr.storage_key, 'file_name', tr.file_name, 'file_size', tr.file_size, 'mime_type', tr.mime_type, 'checksum', tr.checksum, 'duration', tr.duration, 'local_path', tr.local_path))
       FROM ${LOCAL_TABLES.TRACKS} tr WHERE tr.song_id = s.id AND tr.deleted = 0) as tracks,
      (SELECT json_object('id', l.id, 'full_text', l.full_text, 'verses', l.verses, 'language', l.language)
       FROM ${LOCAL_TABLES.LYRICS} l WHERE l.song_id = s.id AND l.deleted = 0) as lyrics,
      (SELECT json_group_array(json_object('id', t.id, 'name', t.name, 'color', t.color))
       FROM ${LOCAL_TABLES.TAG_LINKS} tl
       JOIN ${LOCAL_TABLES.TAGS} t ON t.id = tl.tag_id AND t.deleted = 0
       WHERE tl.song_id = s.id AND tl.deleted = 0) as tags,
      (SELECT json_group_array(json_object('id', sm.id, 'slot', sm.slot, 'season', sm.season, 'feast_day', sm.feast_day, 'is_default', sm.is_default))
       FROM ${LOCAL_TABLES.SLOT_MAPPINGS} sm WHERE sm.song_id = s.id AND sm.deleted = 0) as slot_mappings
    FROM ${LOCAL_TABLES.SONGS} s
    WHERE s.id = ?
  `;

  return useQueryFirst<T>(sql, [songId]);
}

export function useSongMutation() {
  const db = useDatabase();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  const execute = useCallback(
    async (operation: (tx: SQLiteDatabase) => Promise<unknown>): Promise<unknown> => {
      if (!db) throw new Error('Database not initialized');
      try {
        setLoading(true);
        setError(null);
        await db.withTransactionAsync(async () => {
          await operation(db);
        });
        return undefined;
      } catch (err) {
        setError(err as Error);
        throw err;
      } finally {
        setLoading(false);
      }
    },
    [db]
  );

  return { execute, loading, error };
}

/**
 * Score hooks
 */
export function useScores<T = any>(songId: string) {
  const db = useDatabase();

  const sql = `SELECT * FROM ${LOCAL_TABLES.SCORES} WHERE song_id = ? AND deleted = 0 ORDER BY is_primary DESC, created_at ASC`;
  return useQuery<T>(sql, [songId]);
}

export function usePrimaryScore<T = any>(songId: string) {
  const db = useDatabase();

  const sql = `SELECT * FROM ${LOCAL_TABLES.SCORES} WHERE song_id = ? AND is_primary = 1 AND deleted = 0 LIMIT 1`;
  return useQueryFirst<T>(sql, [songId]);
}

/**
 * Track hooks
 */
export function useTracks<T = any>(songId: string) {
  const db = useDatabase();

  const sql = `SELECT * FROM ${LOCAL_TABLES.TRACKS} WHERE song_id = ? AND deleted = 0 ORDER BY voice_part`;
  return useQuery<T>(sql, [songId]);
}

export function useTrack<T = any>(songId: string, voicePart: string) {
  const db = useDatabase();

  const sql = `SELECT * FROM ${LOCAL_TABLES.TRACKS} WHERE song_id = ? AND voice_part = ? AND deleted = 0 LIMIT 1`;
  return useQueryFirst<T>(sql, [songId, voicePart]);
}

/**
 * Lyrics hooks
 */
export function useLyrics<T = any>(songId: string) {
  const db = useDatabase();

  const sql = `SELECT * FROM ${LOCAL_TABLES.LYRICS} WHERE song_id = ? AND deleted = 0 LIMIT 1`;
  return useQueryFirst<T>(sql, [songId]);
}

/**
 * Tag hooks
 */
export function useTags<T = any>(tenantId: string) {
  const db = useDatabase();

  const sql = `SELECT * FROM ${LOCAL_TABLES.TAGS} WHERE tenant_id = ? AND deleted = 0 ORDER BY name`;
  return useQuery<T>(sql, [tenantId]);
}

export function useSongTags<T = any>(songId: string) {
  const db = useDatabase();

  const sql = `
    SELECT t.* FROM ${LOCAL_TABLES.TAGS} t
    JOIN ${LOCAL_TABLES.TAG_LINKS} tl ON tl.tag_id = t.id
    WHERE tl.song_id = ? AND t.deleted = 0 AND tl.deleted = 0
    ORDER BY t.name
  `;
  return useQuery<T>(sql, [songId]);
}

/**
 * Slot mapping hooks
 */
export function useSlotMappings<T = any>(songId: string) {
  const db = useDatabase();

  const sql = `SELECT * FROM ${LOCAL_TABLES.SLOT_MAPPINGS} WHERE song_id = ? AND deleted = 0 ORDER BY slot`;
  return useQuery<T>(sql, [songId]);
}

/**
 * Annotation hooks
 */
export function useAnnotations<T = any>(songId: string, scoreId?: string, pageNumber?: number) {
  const db = useDatabase();

  let sql = `SELECT * FROM ${LOCAL_TABLES.ANNOTATIONS} WHERE song_id = ? AND deleted = 0`;
  const params: any[] = [songId];

  if (scoreId) {
    sql += ` AND score_id = ?`;
    params.push(scoreId);
  }
  if (pageNumber !== undefined) {
    sql += ` AND page_number = ?`;
    params.push(pageNumber);
  }

  sql += ` ORDER BY created_at DESC`;
  return useQuery<T>(sql, params);
}

/**
 * Practice list hooks
 */
export function usePracticeLists(tenantId: string, userId: string) {
  const db = useDatabase();

  const sql = `SELECT * FROM ${LOCAL_TABLES.PRACTICE_LISTS} WHERE tenant_id = ? AND user_id = ? AND deleted = 0 ORDER BY updated_at DESC`;
  return useQuery<PracticeList>(sql, [tenantId, userId]);
}

export function usePracticeList(listId: string) {
  const db = useDatabase();

  const sql = `SELECT * FROM ${LOCAL_TABLES.PRACTICE_LISTS} WHERE id = ? AND deleted = 0 LIMIT 1`;
  return useQueryFirst<PracticeList>(sql, [listId]);
}

export function usePracticeItems<T = any>(listId: string) {
  const db = useDatabase();

  const sql = `
    SELECT pi.*, s.title, s.composer, s.key_signature
    FROM ${LOCAL_TABLES.PRACTICE_ITEMS} pi
    JOIN ${LOCAL_TABLES.SONGS} s ON s.id = pi.song_id
    WHERE pi.practice_list_id = ? AND pi.deleted = 0
    ORDER BY pi.position
  `;
  return useQuery<T>(sql, [listId]);
}

/**
 * Download management hooks
 */
export function useDownloadQueue<T = any>() {
  const db = useDatabase();

  const sql = `
    SELECT 'score' as type, id, song_id, storage_key, local_path, download_progress
    FROM ${LOCAL_TABLES.SCORES}
    WHERE local_path IS NULL OR download_progress < 1
    UNION ALL
    SELECT 'track' as type, id, song_id, storage_key, local_path, download_progress
    FROM ${LOCAL_TABLES.TRACKS}
    WHERE local_path IS NULL OR download_progress < 1
    ORDER BY type, song_id
  `;
  return useQuery<T>(sql, []);

}

export function usePendingSync<T = any>() {
  const db = useDatabase();

  const sql = `
    SELECT 'song' as entity, id, tenant_id, 'update' as action
    FROM ${LOCAL_TABLES.SONGS}
    WHERE local_dirty = 1 AND deleted = 0
    UNION ALL
    SELECT 'song' as entity, id, tenant_id, 'delete' as action
    FROM ${LOCAL_TABLES.SONGS}
    WHERE deleted = 1
    UNION ALL
    SELECT 'score' as entity, id, tenant_id, 'update' as action
    FROM ${LOCAL_TABLES.SCORES}
    WHERE local_dirty = 1 AND deleted = 0
    UNION ALL
    SELECT 'score' as entity, id, tenant_id, 'delete' as action
    FROM ${LOCAL_TABLES.SCORES}
    WHERE deleted = 1
    UNION ALL
    SELECT 'track' as entity, id, tenant_id, 'update' as action
    FROM ${LOCAL_TABLES.TRACKS}
    WHERE local_dirty = 1 AND deleted = 0
    UNION ALL
    SELECT 'track' as entity, id, tenant_id, 'delete' as action
    FROM ${LOCAL_TABLES.TRACKS}
    WHERE deleted = 1
    UNION ALL
    SELECT 'annotation' as entity, id, tenant_id, 'update' as action
    FROM ${LOCAL_TABLES.ANNOTATIONS}
    WHERE local_dirty = 1 AND deleted = 0
    UNION ALL
    SELECT 'annotation' as entity, id, tenant_id, 'delete' as action
    FROM ${LOCAL_TABLES.ANNOTATIONS}
    WHERE deleted = 1
    UNION ALL
    SELECT 'practice_list' as entity, id, tenant_id, 'update' as action
    FROM ${LOCAL_TABLES.PRACTICE_LISTS}
    WHERE local_dirty = 1 AND deleted = 0
    UNION ALL
    SELECT 'practice_list' as entity, id, tenant_id, 'delete' as action
    FROM ${LOCAL_TABLES.PRACTICE_LISTS}
    WHERE deleted = 1
  `;
  return useQuery(sql, []);
}