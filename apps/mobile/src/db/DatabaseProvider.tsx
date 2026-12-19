import React, { createContext, useContext, ReactNode, useEffect, useState } from 'react';
import { SQLiteDatabase, openDatabaseAsync } from 'expo-sqlite';
import { CREATE_TABLES_SQL } from './schema';

interface DatabaseContextType {
  db: SQLiteDatabase | null;
  loading: boolean;
  error: Error | null;
}

export const DatabaseContext = createContext<DatabaseContextType | null>(null);

export function useDatabase(): SQLiteDatabase | null {
  const context = useContext(DatabaseContext);
  if (!context) {
    return null;
  }
  return context.db;
}

export function useDatabaseOrThrow(): SQLiteDatabase {
  const context = useContext(DatabaseContext);
  if (!context) {
    throw new Error('useDatabase must be used within DatabaseProvider');
  }
  if (context.loading) {
    throw new Error('Database not initialized yet');
  }
  if (!context.db) {
    throw new Error('Database failed to initialize');
  }
  return context.db;
}

async function initializeDatabase(db: SQLiteDatabase) {
  // Enable WAL mode and foreign keys
  await db.execAsync('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');

  const version = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  if (version === null) {
    throw new Error('Could not read the database schema version');
  }
  const currentVersion = 1; // Increment this when schema changes
  if (version.user_version > currentVersion) {
    throw new Error('Database schema is newer than this app supports');
  }
  if (version.user_version === currentVersion) {
    return;
  }

  await db.withTransactionAsync(async () => {
    if (version.user_version < 1) {
      await db.execAsync(CREATE_TABLES_SQL);
    }
    await db.execAsync(`PRAGMA user_version = ${1}`);
  });
}

export function DatabaseProvider({ children }: { children: React.ReactNode }) {
  const [db, setDb] = useState<SQLiteDatabase | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    let mounted = true;
    openDatabaseAsync('app.db')
      .then(async (database) => {
        await initializeDatabase(database);
        if (mounted) {
          setDb(database);
          setLoading(false);
        }
      })
      .catch((err) => {
        if (mounted) {
          setError(err);
          setLoading(false);
        }
      });
    return () => {
      mounted = false;
    };
  }, []);

  return (
    <DatabaseContext.Provider value={{ db, loading, error }}>
      {children}
    </DatabaseContext.Provider>
  );
}