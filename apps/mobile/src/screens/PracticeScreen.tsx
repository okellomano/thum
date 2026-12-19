import React, { useState, useEffect } from 'react';
import { View, Text, FlatList, TouchableOpacity, StyleSheet, Alert, ActivityIndicator, ScrollView, RefreshControl } from 'react-native';
import { Link, router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { usePracticeLists, usePracticeList, usePracticeItems, useSongs } from '@/db/hooks';
import { useAuth } from '@/hooks/useAuth';

interface PracticeList {
  id: string;
  name: string;
  color?: string;
  song_count?: number;
  total_duration?: number;
}

interface PracticeItem {
  id: string;
  title: string;
  composer: string;
  key_signature: string;
  progress?: number;
  personal_notes?: string;
  song_id: string;
}

interface Song {
  id: string;
  title: string;
  composer?: string;
  keySignature?: string;
  status: string;
}

export default function PracticeScreen() {
  const { tenantId, user } = useAuth();
  const [selectedListId, setSelectedListId] = useState<string | null>(null);
  const [showCreateList, setShowCreateList] = useState(false);
  const [newListName, setNewListName] = useState('');

  const { data: lists, loading: listsLoading, refetch: refetchLists } = usePracticeLists(tenantId || '', user?.id || '');
  const { data: selectedList } = usePracticeList(selectedListId || '');
  const { data: items, loading: itemsLoading } = usePracticeItems(selectedListId || '');
  const { data: allSongs } = useSongs(tenantId || '');

  const handleCreateList = async () => {
    if (!newListName.trim()) return;
    try {
      // In a real implementation, call the API
      Alert.alert('Created', `Practice list "${newListName}" created!`);
      setNewListName('');
      setShowCreateList(false);
      refetchLists();
    } catch (error) {
      Alert.alert('Error', 'Failed to create list');
    }
  };

  const handleAddSongToList = (songId: string) => {
    if (!selectedListId) return;
    // In a real implementation, call the API
    Alert.alert('Added', 'Song added to practice list!');
  };

  const handleDeleteList = (listId: string) => {
    Alert.alert('Delete List', 'Are you sure?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => { /* delete */ } },
    ]);
  };

  if (listsLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#007AFF" />
        <Text style={styles.loadingText}>Loading practice lists...</Text>
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} refreshControl={
      <RefreshControl refreshing={listsLoading} onRefresh={refetchLists} />
    }>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.title}>Practice</Text>
        <TouchableOpacity onPress={() => setShowCreateList(true)} style={styles.addButton}>
          <Ionicons name="add" size={24} color="white" />
        </TouchableOpacity>
      </View>

      {/* Practice Lists */}
      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>My Practice Lists ({(lists as PracticeList[])?.length || 0})</Text>
        </View>
        {(lists as PracticeList[])?.length === 0 ? (
          <View style={styles.emptyState} key="empty">
            <Ionicons name="list-outline" size={48} color="#8E8E93" />
            <Text style={styles.emptyText}>No practice lists yet</Text>
            <Text style={styles.emptySubtext}>Create a list to organize your practice sessions</Text>
            <TouchableOpacity onPress={() => setShowCreateList(true)} style={styles.createFirstButton}>
              <Text style={styles.createFirstText}>Create Your First List</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View key="list">
            <FlatList<PracticeList>
              data={lists as PracticeList[]}
              keyExtractor={item => item.id}
              renderItem={({ item }: { item: PracticeList }) => (
                <TouchableOpacity
                  style={[
                    styles.listCard,
                    selectedListId === item.id && styles.listCardSelected
                  ]}
                  onPress={() => setSelectedListId(selectedListId === item.id ? null : item.id)}
                  onLongPress={() => handleDeleteList(item.id)}
                >
                  <View style={styles.listCardLeft}>
                    <View style={[styles.listColorIndicator, { backgroundColor: item.color || '#007AFF' }]} />
                    <View style={styles.listInfo}>
                      <Text style={styles.listName}>{item.name}</Text>
                      <Text style={styles.listMeta}>
                        {item.song_count || 0} songs • {item.total_duration || 0} min
                      </Text>
                    </View>
                  </View>
                  <Ionicons name={selectedListId === item.id ? 'chevron-up' : 'chevron-down'} size={20} color="#8E8E93" />
                </TouchableOpacity>
              )}
            />
          </View>
        )} as React.ReactNode
      </View>

      {/* Selected List Details */}
      {selectedListId && selectedList && (
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>{(selectedList as PracticeList).name}</Text>
            <TouchableOpacity onPress={() => router.push(`/practice/list/${selectedListId}/edit`)}>
              <Ionicons name="create-outline" size={20} color="#007AFF" />
            </TouchableOpacity>
          </View>

          {items?.length === 0 ? (
            <View style={styles.emptySongsState}>
              <Ionicons name="add-circle-outline" size={48} color="#8E8E93" />
              <Text style={styles.emptyText}>No songs in this list</Text>
              <Text style={styles.emptySubtext}>Add songs to start practicing</Text>
              <Link href="/songs" asChild>
                <TouchableOpacity style={styles.addSongsButton}>
                  <Text style={styles.addSongsText}>Browse Songs</Text>
                </TouchableOpacity>
              </Link>
            </View>
          ) : (
            <FlatList
              data={items as PracticeItem[]}
              keyExtractor={item => item.id}
              renderItem={({ item, index }: { item: PracticeItem; index: number }) => (
                <TouchableOpacity
                  style={styles.practiceItem}
                  onPress={() => router.push(`/song/${item.song_id}`)}
                >
                  <View style={styles.practiceItemNumber}>
                    <Text style={styles.practiceNumber}>{index + 1}</Text>
                  </View>
                  <View style={styles.practiceItemInfo}>
                    <Text style={styles.practiceSongTitle}>{item.title}</Text>
                    <Text style={styles.practiceSongMeta}>
                      {item.composer} • {item.key_signature} • {item.progress || 0}% complete
                    </Text>
                    {item.personal_notes && (
                      <Text style={styles.practiceNotes}>{item.personal_notes}</Text>
                    )}
                  </View>
                  <View style={styles.practiceActions}>
                    <TouchableOpacity onPress={() => router.push(`/song/${item.song_id}/practice`)}>
                      <Ionicons name="play-circle-outline" size={28} color="#34C759" />
                    </TouchableOpacity>
                    <TouchableOpacity onPress={() => Alert.alert('Remove', 'Remove from list?', [
                      { text: 'Cancel', style: 'cancel' },
                      { text: 'Remove', style: 'destructive' },
                    ])}>
                      <Ionicons name="remove-circle-outline" size={24} color="#FF3B30" />
                    </TouchableOpacity>
                  </View>
                </TouchableOpacity>
              )}
            />
          )}
        </View>
      )}

      {/* Available Songs to Add */}
      {selectedListId && allSongs && allSongs.length > 0 && (
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Add Songs to Practice</Text>
          </View>
          <FlatList
            data={(allSongs as Song[]).filter((s: Song) => !(items as PracticeItem[])?.some((i: PracticeItem) => i.song_id === s.id))}
            keyExtractor={item => item.id}
            renderItem={({ item }: { item: Song }) => (
              <TouchableOpacity
                style={styles.addSongItem}
                onPress={() => handleAddSongToList(item.id)}
              >
                <View style={styles.addSongInfo}>
                  <Text style={styles.addSongTitle}>{item.title}</Text>
                  <Text style={styles.addSongMeta}>
                    {item.composer} • {item.keySignature} • {item.status}
                  </Text>
                </View>
                <Ionicons name="add-circle-outline" size={24} color="#34C759" />
              </TouchableOpacity>
            )}
            ListEmptyComponent={
              <View style={styles.emptyState}>
                <Ionicons name="checkmark-circle-outline" size={48} color="#34C759" />
                <Text style={styles.emptyText}>All songs already in list</Text>
              </View>
            }
          />
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
  },
  loadingText: {
    color: '#8E8E93',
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
  addButton: {
    backgroundColor: '#007AFF',
    padding: 10,
    borderRadius: 10,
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
    marginHorizontal: 32,
  },
  createFirstButton: {
    marginTop: 8,
    paddingHorizontal: 24,
    paddingVertical: 12,
    backgroundColor: '#007AFF',
    borderRadius: 8,
  },
  createFirstText: {
    color: 'white',
    fontWeight: '600',
  },
  listCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    backgroundColor: '#F2F2F7',
    borderRadius: 10,
    marginBottom: 8,
    gap: 12,
  },
  listCardLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: 12,
  },
  listCardSelected: {
    backgroundColor: '#E5F0FF',
    borderWidth: 2,
    borderColor: '#007AFF',
  },
  listColorIndicator: {
    width: 4,
    height: 44,
    borderRadius: 2,
  },
  listInfo: {
    flex: 1,
    gap: 4,
  },
  listName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#000000',
  },
  listMeta: {
    fontSize: 13,
    color: '#8E8E93',
  },
  emptySongsState: {
    alignItems: 'center',
    padding: 32,
    gap: 12,
  },
  addSongsButton: {
    marginTop: 8,
    paddingHorizontal: 24,
    paddingVertical: 12,
    backgroundColor: '#007AFF',
    borderRadius: 8,
  },
  addSongsText: {
    color: 'white',
    fontWeight: '600',
  },
  practiceItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    backgroundColor: '#F2F2F7',
    borderRadius: 10,
    marginBottom: 8,
    gap: 12,
  },
  practiceItemNumber: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#E5F0FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  practiceNumber: {
    fontSize: 14,
    fontWeight: '600',
    color: '#007AFF',
  },
  practiceItemInfo: {
    flex: 1,
    gap: 4,
  },
  practiceSongTitle: {
    fontSize: 15,
    fontWeight: '500',
    color: '#000000',
  },
  practiceSongMeta: {
    fontSize: 13,
    color: '#8E8E93',
  },
  practiceNotes: {
    fontSize: 12,
    color: '#007AFF',
    fontStyle: 'italic',
  },
  practiceActions: {
    flexDirection: 'row',
    gap: 12,
  },
  addSongItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    backgroundColor: '#F2F2F7',
    borderRadius: 10,
    marginBottom: 8,
    gap: 12,
  },
  addSongInfo: {
    flex: 1,
    gap: 2,
  },
  addSongTitle: {
    fontSize: 15,
    fontWeight: '500',
    color: '#000000',
  },
  addSongMeta: {
    fontSize: 13,
    color: '#8E8E93',
  },
});