import React, { useState, useEffect } from 'react';
import { View, Text, FlatList, TouchableOpacity, StyleSheet, Alert, ActivityIndicator, ScrollView, RefreshControl } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { usePendingSync, useDownloadQueue, useSongs, useScores, useTracks } from '@/db/hooks';
import { syncService } from '@/api/sync';
import { useAuth } from '@/hooks/useAuth';

interface PendingChange {
  entity: string;
  id: string;
  action: string;
}

interface DownloadQueueItem {
  type: string;
  id: string;
  file_name?: string;
  download_progress?: number;
}

interface Song {
  id: string;
  title: string;
  composer?: string;
  status: string;
  local_path?: string;
  deleted?: boolean;
}

export default function OfflineSyncScreen() {
  const { tenantId } = useAuth();
  const [syncing, setSyncing] = useState(false);
  const [lastSync, setLastSync] = useState<string | null>(null);
  const [syncStatus, setSyncStatus] = useState<{ phase: string; progress: number; message: string } | null>(null);

  const { data: pendingChanges } = usePendingSync();
  const { data: downloadQueue } = useDownloadQueue();
  const { data: songs } = useSongs(tenantId || '');
  const { data: scores } = useScores('');
  const { data: tracks } = useTracks('');

  useEffect(() => {
    // Load last sync time
    loadLastSync();

    // Subscribe to sync status
    const unsubscribe = syncService.subscribe(setSyncStatus);
    return () => {
      unsubscribe();
    };
  }, []);

  const loadLastSync = async () => {
    // In a real implementation, read from sync metadata table
    setLastSync('Never');
  };

  const handleFullSync = async () => {
    if (!tenantId) return;
    setSyncing(true);
    try {
      const result = await syncService.fullSync(tenantId);
      if (result.success) {
        Alert.alert('Sync Complete', `Synced ${result.synced} items`);
        // Refresh data
      } else {
        Alert.alert('Sync Failed', result.errors.join('\n'));
      }
    } catch (error) {
      Alert.alert('Error', 'Sync failed');
    } finally {
      setSyncing(false);
    }
  };

  const handlePullOnly = async () => {
    if (!tenantId) return;
    setSyncing(true);
    try {
      const result = await syncService.pull(tenantId, lastSync === 'Never' ? null : lastSync);
      if (result.success) {
        Alert.alert('Pull Complete', `Pulled ${result.synced} items`);
      } else {
        Alert.alert('Pull Failed', result.errors.join('\n'));
      }
    } catch (error) {
      Alert.alert('Error', 'Pull failed');
    } finally {
      setSyncing(false);
    }
  };

  const handlePushOnly = async () => {
    if (!tenantId) return;
    setSyncing(true);
    try {
      const result = await syncService.push(tenantId);
      if (result.success) {
        Alert.alert('Push Complete', `Pushed ${result.synced} items`);
      } else {
        Alert.alert('Push Failed', result.errors.join('\n'));
      }
    } catch (error) {
      Alert.alert('Error', 'Push failed');
    } finally {
      setSyncing(false);
    }
  };

  const handleDownload = async (item: DownloadQueueItem) => {
    // Download file logic
    Alert.alert('Download', `Downloading ${item.file_name}...`);
  };

  const getTotalLocalSongs = () => {
    return (songs as Song[])?.filter((s) => !s.deleted && s.local_path).length || 0;
  };

  const getTotalLocalTracks = () => {
    return (tracks as Song[])?.filter((t) => !t.deleted && t.local_path).length || 0;
  };

  const getTotalLocalScores = () => {
    return (scores as Song[])?.filter((s) => !s.deleted && s.local_path).length || 0;
  };

  return (
    <ScrollView style={styles.container} refreshControl={
      <RefreshControl refreshing={syncing} onRefresh={handleFullSync} />
    }>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.title}>Offline & Sync</Text>
      </View>

      {/* Sync Status */}
      {syncStatus && (
        <View style={styles.syncStatusCard}>
          <View style={styles.syncProgressBar}>
            <View style={[styles.syncProgressFill, { width: `${syncStatus.progress * 100}%` }]} />
          </View>
          <Text style={styles.syncStatusText}>{syncStatus.message}</Text>
          <Text style={styles.syncPhaseText}>{syncStatus.phase.toUpperCase()} • {Math.round(syncStatus.progress * 100)}%</Text>
        </View>
      )}

      {/* Quick Stats */}
      <View style={styles.statsGrid}>
        <TouchableOpacity style={styles.statCard} onPress={handleFullSync} disabled={syncing}>
          <View style={styles.statIcon}>
            <Ionicons name="sync" size={28} color="#007AFF" />
          </View>
          <Text style={styles.statLabel}>Full Sync</Text>
          <Text style={styles.statValue}>{syncing ? 'Syncing...' : 'Tap to sync'}</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.statCard} onPress={handlePullOnly} disabled={syncing}>
          <View style={styles.statIcon}>
            <Ionicons name="cloud-download-outline" size={28} color="#34C759" />
          </View>
          <Text style={styles.statLabel}>Pull from Server</Text>
          <Text style={styles.statValue}>Get latest changes</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.statCard} onPress={handlePushOnly} disabled={syncing}>
          <View style={styles.statIcon}>
            <Ionicons name="cloud-upload-outline" size={28} color="#FF9F0A" />
          </View>
          <Text style={styles.statLabel}>Push to Server</Text>
          <Text style={styles.statValue}>Send local changes</Text>
        </TouchableOpacity>
      </View>

      {/* Last Sync */}
      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Last Sync</Text>
        </View>
        <View style={styles.lastSyncCard}>
          <View style={styles.lastSyncInfo}>
            <Text style={styles.lastSyncLabel}>Last full sync</Text>
            <Text style={styles.lastSyncTime}>{lastSync}</Text>
          </View>
          <Text style={styles.lastSyncStatus}>
            {syncing ? 'Syncing...' : 'Up to date'}
          </Text>
        </View>
      </View>

      {/* Storage Stats */}
      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Offline Storage</Text>
        </View>
        <View style={styles.storageStats}>
          <View style={styles.storageStat}>
            <Ionicons name="musical-notes-outline" size={24} color="#007AFF" />
            <Text style={styles.storageStatValue}>{getTotalLocalSongs()}</Text>
            <Text style={styles.storageStatLabel}>Songs</Text>
          </View>
          <View style={styles.storageStat}>
            <Ionicons name="document-text-outline" size={24} color="#34C759" />
            <Text style={styles.storageStatValue}>{getTotalLocalScores()}</Text>
            <Text style={styles.storageStatLabel}>Scores</Text>
          </View>
          <View style={styles.storageStat}>
            <Ionicons name="musical-notes-outline" size={24} color="#FF9F0A" />
            <Text style={styles.storageStatValue}>{getTotalLocalTracks()}</Text>
            <Text style={styles.storageStatLabel}>Tracks</Text>
          </View>
        </View>
      </View>

      {/* Pending Changes */}
      {pendingChanges && pendingChanges.length > 0 && (
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Pending Changes ({pendingChanges.length})</Text>
            <TouchableOpacity onPress={handlePushOnly} disabled={syncing}>
              <Text style={styles.pushButtonText}>Push All</Text>
            </TouchableOpacity>
          </View>
          <FlatList
            data={pendingChanges as PendingChange[]}
            keyExtractor={(item) => `${item.entity}-${item.id}`}
            renderItem={({ item }: { item: PendingChange }) => (
              <View style={styles.pendingItem}>
                <View style={styles.pendingIcon}>
                  <Ionicons
                    name={item.entity === 'song' ? 'musical-notes' : item.entity === 'score' ? 'document-text' : 'musical-notes'}
                    size={20}
                    color={item.action === 'delete' ? '#FF3B30' : '#007AFF'}
                  />
                </View>
                <View style={styles.pendingInfo}>
                  <Text style={styles.pendingEntity}>{item.entity.charAt(0).toUpperCase() + item.entity.slice(1)}</Text>
                  <Text style={styles.pendingAction}>
                    {item.action === 'delete' ? 'Will delete' : 'Will sync'}
                  </Text>
                </View>
                <View style={[styles.pendingActionBadge, { backgroundColor: item.action === 'delete' ? '#FF3B30' : '#007AFF' }]}>
                  <Text style={styles.pendingActionText}>{item.action.toUpperCase()}</Text>
                </View>
              </View>
            )}
          />
        </View>
      )}

      {/* Download Queue */}
      {downloadQueue && downloadQueue.length > 0 && (
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Download Queue ({downloadQueue.length})</Text>
          </View>
          <FlatList
            data={downloadQueue as DownloadQueueItem[]}
            keyExtractor={(item) => `${item.type}-${item.id}`}
            renderItem={({ item }: { item: DownloadQueueItem }) => (
              <TouchableOpacity style={styles.downloadItem} onPress={() => handleDownload(item)}>
                <View style={styles.downloadIcon}>
                  <Ionicons
                    name={item.type === 'score' ? 'document-text-outline' : 'musical-notes-outline'}
                    size={24}
                    color={item.type === 'score' ? '#007AFF' : '#FF9F0A'}
                  />
                </View>
                <View style={styles.downloadInfo}>
                  <Text style={styles.downloadFileName}>{item.file_name || 'Unknown'}</Text>
                  <Text style={styles.downloadMeta}>
                    {item.type === 'score' ? 'Score' : 'Track'} • {item.download_progress ? `${Math.round(item.download_progress * 100)}%` : 'Queued'}
                  </Text>
                </View>
                <View style={styles.downloadProgress}>
                  <View style={styles.progressBar}>
                    <View style={[styles.progressFill, { width: `${(item.download_progress || 0) * 100}%` }]} />
                  </View>
                </View>
              </TouchableOpacity>
            )}
          />
        </View>
      )}

      {/* Offline Songs */}
      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Available Offline</Text>
        </View>
        <FlatList
          data={(songs as Song[])?.filter((s) => s.local_path && !s.deleted) || []}
          keyExtractor={(item) => item.id}
          renderItem={({ item }: { item: Song }) => (
            <View style={styles.offlineItem}>
              <View style={styles.offlineIcon}>
                <Ionicons name="checkmark-circle" size={24} color="#34C759" />
              </View>
              <View style={styles.offlineInfo}>
                <Text style={styles.offlineTitle}>{item.title}</Text>
                <Text style={styles.offlineMeta}>{item.composer} • {item.status}</Text>
              </View>
              <Ionicons name="chevron-forward" size={20} color="#8E8E93" />
            </View>
          )}
          ListEmptyComponent={
            <View style={styles.emptyState}>
              <Ionicons name="cloud-offline-outline" size={48} color="#8E8E93" />
              <Text style={styles.emptyText}>No songs available offline</Text>
              <Text style={styles.emptySubtext}>Sync songs to make them available offline</Text>
            </View>
          }
        />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E5EA',
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
    color: '#000000',
  },
  syncStatusCard: {
    margin: 16,
    padding: 16,
    backgroundColor: '#E5F0FF',
    borderRadius: 12,
    gap: 8,
  },
  syncProgressBar: {
    height: 4,
    backgroundColor: '#C8E0FF',
    borderRadius: 2,
    overflow: 'hidden',
  },
  syncProgressFill: {
    height: '100%',
    backgroundColor: '#007AFF',
    borderRadius: 2,
  },
  syncStatusText: {
    fontSize: 14,
    fontWeight: '500',
    color: '#007AFF',
  },
  syncPhaseText: {
    fontSize: 12,
    color: '#8E8E93',
  },
  statsGrid: {
    flexDirection: 'row',
    padding: 16,
    gap: 12,
  },
  statCard: {
    flex: 1,
    padding: 16,
    backgroundColor: '#F2F2F7',
    borderRadius: 12,
    alignItems: 'center',
    gap: 8,
  },
  statIcon: {
    width: 48,
    height: 48,
    borderRadius: 12,
    backgroundColor: '#E5F0FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  statLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: '#000000',
    textAlign: 'center',
  },
  statValue: {
    fontSize: 12,
    color: '#8E8E93',
    textAlign: 'center',
  },
  section: {
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E5EA',
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#000000',
  },
  pushButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#007AFF',
  },
  lastSyncCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    backgroundColor: '#F2F2F7',
    borderRadius: 10,
  },
  lastSyncInfo: {
    gap: 4,
  },
  lastSyncLabel: {
    fontSize: 13,
    color: '#8E8E93',
  },
  lastSyncTime: {
    fontSize: 16,
    fontWeight: '600',
    color: '#000000',
  },
  lastSyncStatus: {
    fontSize: 13,
    color: '#34C759',
    fontWeight: '500',
  },
  storageStats: {
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  storageStat: {
    alignItems: 'center',
    gap: 4,
  },
  storageStatValue: {
    fontSize: 24,
    fontWeight: '700',
    color: '#000000',
  },
  storageStatLabel: {
    fontSize: 12,
    color: '#8E8E93',
  },
  pendingChanges: {
    padding: 16,
  },
  pendingItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    backgroundColor: '#F2F2F7',
    borderRadius: 10,
    marginBottom: 8,
    gap: 12,
  },
  pendingIcon: {
    width: 40,
    height: 40,
    borderRadius: 8,
    backgroundColor: '#E5F0FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pendingInfo: {
    flex: 1,
    gap: 2,
  },
  pendingEntity: {
    fontSize: 15,
    fontWeight: '500',
    color: '#000000',
  },
  pendingAction: {
    fontSize: 13,
    color: '#8E8E93',
  },
  pendingActionBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  pendingActionText: {
    fontSize: 10,
    fontWeight: '600',
    color: 'white',
  },
  downloadItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    backgroundColor: '#F2F2F7',
    borderRadius: 10,
    marginBottom: 8,
    gap: 12,
  },
  downloadIcon: {
    width: 44,
    height: 44,
    borderRadius: 8,
    backgroundColor: '#E5F0FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  downloadInfo: {
    flex: 1,
    gap: 2,
  },
  downloadFileName: {
    fontSize: 15,
    fontWeight: '500',
    color: '#000000',
  },
  downloadMeta: {
    fontSize: 13,
    color: '#8E8E93',
  },
  downloadProgress: {
    width: 80,
  },
  progressBar: {
    height: 4,
    backgroundColor: '#E5E5EA',
    borderRadius: 2,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: '#007AFF',
    borderRadius: 2,
  },
  offlineItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    backgroundColor: '#F2F2F7',
    borderRadius: 10,
    marginBottom: 8,
    gap: 12,
  },
  offlineIcon: {
    width: 44,
    height: 44,
    borderRadius: 8,
    backgroundColor: '#E5FFE5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  offlineInfo: {
    flex: 1,
    gap: 2,
  },
  offlineTitle: {
    fontSize: 15,
    fontWeight: '500',
    color: '#000000',
  },
  offlineMeta: {
    fontSize: 13,
    color: '#8E8E93',
  },
  emptyState: {
    alignItems: 'center',
    padding: 32,
    gap: 12,
  },
  emptyText: {
    fontSize: 16,
    color: '#8E8E93',
  },
  emptySubtext: {
    fontSize: 14,
    color: '#8E8E93',
    textAlign: 'center',
  },
});