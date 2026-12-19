import React, { useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, SafeAreaView, TextInput, Alert, ScrollView, FlatList } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { usePracticeList, usePracticeItems, useSongs, useDatabase, PracticeList } from '@/db/hooks';
import { LOCAL_TABLES } from '@/db/schema';
import type { SQLiteDatabase } from 'expo-sqlite';

interface PracticeItem {
  id: string;
  title: string;
  composer: string;
  key_signature: string;
  progress?: number;
  personal_notes?: string;
  song_id: string;
  position: number;
}

interface Song {
  id: string;
  title: string;
  composer?: string;
  keySignature?: string;
  status: string;
}

export default function EditPracticeListScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: practiceList } = usePracticeList(id || '') as { data: PracticeList | null };
  const { data: items } = usePracticeItems(id || '');
  const { data: allSongs } = useSongs('');
  const db = useDatabase();

  const [listName, setListName] = useState(practiceList?.name ?? '');
  const [showAddSongs, setShowAddSongs] = useState(false);

  const executeTransaction = async (operation: (tx: SQLiteDatabase) => Promise<void>) => {
    if (!db) throw new Error('Database not initialized');
    await db.withTransactionAsync(async () => {
      await operation(db);
    });
  };

  const handleSave = async () => {
    if (!listName.trim()) {
      Alert.alert('Error', 'List name cannot be empty');
      return;
    }
    try {
      await executeTransaction(async (tx) => {
        await tx.runAsync(
          `UPDATE ${LOCAL_TABLES.PRACTICE_LISTS} SET name = ?, updated_at = datetime('now') WHERE id = ?`,
          [listName, id]
        );
      });
      Alert.alert('Saved', 'Practice list updated');
      router.back();
    } catch (error) {
      Alert.alert('Error', 'Failed to save');
    }
  };

  const handleReorder = async (fromIndex: number, toIndex: number) => {
    const newItems = [...(items as PracticeItem[] || [])];
    const [moved] = newItems.splice(fromIndex, 1);
    newItems.splice(toIndex, 0, moved);

    try {
      await executeTransaction(async (tx) => {
        for (let i = 0; i < newItems.length; i++) {
          await tx.runAsync(
            `UPDATE ${LOCAL_TABLES.PRACTICE_ITEMS} SET position = ? WHERE id = ?`,
            [i, newItems[i].id]
          );
        }
      });
    } catch (error) {
      Alert.alert('Error', 'Failed to reorder');
    }
  };

  const handleRemoveItem = async (itemId: string) => {
    Alert.alert('Remove Song', 'Remove this song from the practice list?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: async () => {
          try {
            await executeTransaction(async (tx) => {
              await tx.runAsync(
                `UPDATE ${LOCAL_TABLES.PRACTICE_ITEMS} SET deleted = 1, updated_at = datetime('now') WHERE id = ?`,
                [itemId]
              );
            });
          } catch (error) {
            Alert.alert('Error', 'Failed to remove');
          }
        },
      },
    ]);
  };

  const handleAddSong = async (song: Song) => {
    const maxPosition = Math.max(...(items as PracticeItem[] || []).map(i => i.position), -1);
    try {
      await executeTransaction(async (tx) => {
        await tx.runAsync(
          `INSERT INTO ${LOCAL_TABLES.PRACTICE_ITEMS} (song_id, practice_list_id, position, created_at, updated_at) VALUES (?, ?, ?, datetime('now'), datetime('now'))`,
          [song.id, id, maxPosition + 1]
        );
      });
      setShowAddSongs(false);
    } catch (error) {
      Alert.alert('Error', 'Failed to add song');
    }
  };

  if (!practiceList) {
    return (
      <SafeAreaView style={styles.container}>
        <Text style={styles.loadingText}>Loading...</Text>
      </SafeAreaView>
    );
  }

  const list = practiceList;
  const availableSongs = (allSongs as Song[] || []).filter(
    (s: Song) => !(items as PracticeItem[] || []).some((i: PracticeItem) => i.song_id === s.id)
  );

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Ionicons name="chevron-back" size={28} color="#007AFF" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Edit List</Text>
        <TouchableOpacity onPress={handleSave} style={styles.saveButton}>
          <Text style={styles.saveButtonText}>Save</Text>
        </TouchableOpacity>
      </View>

      <ScrollView style={styles.scrollView} contentContainerStyle={styles.content}>
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>List Name</Text>
          <TextInput
            style={styles.nameInput}
            value={listName}
            onChangeText={setListName}
            placeholder="Enter list name"
            autoFocus
          />
        </View>

        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Songs ({(items as PracticeItem[] || []).length})</Text>
            {availableSongs.length > 0 && (
              <TouchableOpacity onPress={() => setShowAddSongs(true)} style={styles.addButton}>
                <Ionicons name="add" size={20} color="#007AFF" />
              </TouchableOpacity>
            )}
          </View>

          {(items as PracticeItem[] || []).length === 0 ? (
            <View style={styles.emptyState}>
              <Ionicons name="add-circle-outline" size={48} color="#8E8E93" />
              <Text style={styles.emptyText}>No songs in this list</Text>
              {availableSongs.length > 0 && (
                <TouchableOpacity onPress={() => setShowAddSongs(true)} style={styles.addSongsButton}>
                  <Text style={styles.addSongsText}>Add Songs</Text>
                </TouchableOpacity>
              )}
            </View>
          ) : (
            <View style={styles.listContainer}>
              {(items as PracticeItem[] || []).map((item, index) => (
                <TouchableOpacity
                  key={item.id}
                  style={styles.practiceItem}
                  onLongPress={() => handleRemoveItem(item.id)}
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
                  <TouchableOpacity onPress={() => handleRemoveItem(item.id)} style={styles.removeButton}>
                    <Ionicons name="remove-circle-outline" size={24} color="#FF3B30" />
                  </TouchableOpacity>
                </TouchableOpacity>
              ))}
            </View>
          )}
        </View>

        {showAddSongs && availableSongs.length > 0 && (
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Add Songs</Text>
              <TouchableOpacity onPress={() => setShowAddSongs(false)} style={styles.closeButton}>
                <Ionicons name="close" size={20} color="#8E8E93" />
              </TouchableOpacity>
            </View>
            <FlatList
              data={availableSongs}
              keyExtractor={item => item.id}
              renderItem={({ item }: { item: Song }) => (
                <TouchableOpacity
                  style={styles.addSongItem}
                  onPress={() => handleAddSong(item)}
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
            />
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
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
  backButton: {
    padding: 8,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#000000',
  },
  saveButton: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    backgroundColor: '#007AFF',
    borderRadius: 8,
  },
  saveButtonText: {
    color: 'white',
    fontWeight: '600',
  },
  scrollView: {
    flex: 1,
  },
  content: {
    paddingBottom: 32,
  },
  section: {
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E5EA',
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '600',
    color: '#8E8E93',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 12,
    paddingHorizontal: 4,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  nameInput: {
    height: 44,
    borderWidth: 1,
    borderColor: '#E5E5EA',
    borderRadius: 8,
    paddingHorizontal: 12,
    fontSize: 16,
    color: '#000000',
    backgroundColor: '#FFFFFF',
  },
  addButton: {
    padding: 8,
  },
  closeButton: {
    padding: 8,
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
  listContainer: {
    gap: 8,
  },
  practiceItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    backgroundColor: '#F2F2F7',
    borderRadius: 10,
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
  removeButton: {
    padding: 8,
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
  loadingText: {
    fontSize: 16,
    color: '#8E8E93',
    textAlign: 'center',
    marginTop: 50,
  },
});