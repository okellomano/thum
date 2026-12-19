import React, { useState, useEffect } from 'react';
import { View, Text, FlatList, TouchableOpacity, ActivityIndicator, RefreshControl, StyleSheet, Alert, TextInput, ScrollView } from 'react-native';
import { Link, router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSongs, useTags } from '@/db/hooks';
import { useAuth } from '@/hooks/useAuth';

interface Song {
  id: string;
  title: string;
  composer?: string;
  arranger?: string;
  keySignature?: string;
  status: string;
}

interface Tag {
  id: string;
  name: string;
  color?: string;
}

export default function SongLibraryScreen() {
  const { tenantId, user } = useAuth();
  const [selectedTagIds, setSelectedTagIds] = useState<string[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'approved' | 'pending' | 'draft'>('all');
  const [showFilters, setShowFilters] = useState(false);

  const { data: songs, loading, error, refetch } = useSongs(tenantId || '', {
    status: statusFilter === 'all' ? undefined : statusFilter,
    search: searchQuery || undefined,
  });

  const { data: tags } = useTags(tenantId || '');

  const handleRefresh = () => {
    refetch();
  };

  const toggleTag = (tagId: string) => {
    setSelectedTagIds(prev =>
      prev.includes(tagId) ? prev.filter(id => id !== tagId) : [...prev, tagId]
    );
  };

  const clearFilters = () => {
    setSelectedTagIds([]);
    setSearchQuery('');
    setStatusFilter('all');
  };

  if (error) {
    return (
      <View style={styles.errorContainer}>
        <Text style={styles.errorText}>Error loading songs: {error.message}</Text>
        <TouchableOpacity style={styles.retryButton} onPress={refetch}>
          <Text style={styles.retryButtonText}>Retry</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <Text style={styles.title}>Song Library</Text>
        </View>
        <View style={styles.headerRight}>
          <TouchableOpacity
            style={[styles.filterButton, showFilters && styles.filterButtonActive]}
            onPress={() => setShowFilters(!showFilters)}
          >
            <Ionicons name="funnel" size={24} color="#007AFF" />
          </TouchableOpacity>
          <Link href="/song/create" asChild>
            <TouchableOpacity style={styles.addButton}>
              <Ionicons name="add" size={24} color="white" />
            </TouchableOpacity>
          </Link>
        </View>
      </View>

      {/* Filter Bar */}
      {showFilters && (
        <View style={styles.filterBar}>
          <View style={styles.searchContainer}>
            <Ionicons name="search" size={20} color="#8E8E93" style={styles.searchIcon} />
            <TextInput
              style={styles.searchInput}
              placeholder="Search songs..."
              value={searchQuery}
              onChangeText={setSearchQuery}
              placeholderTextColor="#8E8E93"
            />
          </View>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.tagScroll}>
            {tags?.map(tag => (
              <TouchableOpacity
                key={tag.id}
                style={[
                  styles.tagChip,
                  selectedTagIds.includes(tag.id) && styles.tagChipSelected
                ]}
                onPress={() => toggleTag(tag.id)}
              >
                <View style={[
                  styles.tagColor,
                  { backgroundColor: tag.color || '#007AFF' }
                ]} />
                <Text style={[
                  styles.tagText,
                  selectedTagIds.includes(tag.id) && styles.tagTextSelected
                ]}>
                  {tag.name}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>

          <View style={styles.statusFilter}>
            {(['all', 'approved', 'pending', 'draft'] as const).map(status => (
              <TouchableOpacity
                key={status}
                style={[
                  styles.statusChip,
                  statusFilter === status && styles.statusChipSelected
                ]}
                onPress={() => setStatusFilter(status)}
              >
                <Text style={[
                  styles.statusChipText,
                  statusFilter === status && styles.statusChipTextSelected
                ]}>
                  {status.charAt(0).toUpperCase() + status.slice(1)}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          {(selectedTagIds.length > 0 || searchQuery || statusFilter !== 'all') && (
            <TouchableOpacity style={styles.clearFiltersButton} onPress={clearFilters}>
              <Text style={styles.clearFiltersText}>Clear Filters</Text>
            </TouchableOpacity>
          )}
        </View>
      )}

      {/* Song List */}
      <FlatList<Song>
        data={songs as Song[]}
        keyExtractor={item => item.id}
        renderItem={({ item }: { item: Song }) => (
          <TouchableOpacity
            style={styles.songItem}
            onPress={() => router.push(`/song/${item.id}`)}
          >
            <View style={styles.songItemLeft}>
              <View style={[
                styles.statusBadge,
                { backgroundColor: getStatusColor(item.status) }
              ]}>
                <Text style={styles.statusBadgeText}>{item.status}</Text>
              </View>
              <View style={styles.songInfo}>
                <Text style={styles.songTitle}>{item.title}</Text>
                <Text style={styles.songMeta}>
                  {item.composer && `${item.composer}`}
                  {item.arranger && ` • Arr. ${item.arranger}`}
                  {item.keySignature && ` • ${item.keySignature}`}
                </Text>
              </View>
            </View>
            <Ionicons name="chevron-forward" size={20} color="#8E8E93" />
          </TouchableOpacity>
        )}
        refreshControl={
          <RefreshControl refreshing={loading} onRefresh={handleRefresh} />
        }
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Ionicons name="musical-notes" size={64} color="#8E8E93" />
            <Text style={styles.emptyText}>
              {searchQuery || selectedTagIds.length > 0 || statusFilter !== 'all'
                ? 'No songs match your filters'
                : 'No songs yet. Tap + to add your first song.'}
            </Text>
          </View>
        }
      />
    </View>
  );
}

function getStatusColor(status: string): string {
  switch (status) {
    case 'approved': return '#34C759';
    case 'pending': return '#FF9F0A';
    case 'draft': return '#8E8E93';
    case 'rejected': return '#FF3B30';
    case 'archived': return '#8E8E93';
    default: return '#8E8E93';
  }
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
  headerLeft: {
    flex: 1,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
    color: '#000000',
  },
  filterButton: {
    padding: 8,
  },
  filterButtonActive: {
    backgroundColor: '#E5F0FF',
    borderRadius: 8,
  },
  addButton: {
    backgroundColor: '#007AFF',
    padding: 10,
    borderRadius: 10,
  },
  filterBar: {
    padding: 16,
    gap: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E5EA',
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F2F2F7',
    borderRadius: 10,
    paddingHorizontal: 12,
    height: 40,
  },
  searchIcon: {
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 16,
    color: '#000000',
  },
  tagScroll: {
    paddingVertical: 4,
  },
  tagChip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    backgroundColor: '#F2F2F7',
    borderRadius: 16,
    marginRight: 8,
    gap: 6,
  },
  tagChipSelected: {
    backgroundColor: '#E5F0FF',
  },
  tagColor: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  tagText: {
    fontSize: 13,
    color: '#000000',
  },
  tagTextSelected: {
    color: '#007AFF',
    fontWeight: '600',
  },
  statusFilter: {
    flexDirection: 'row',
    gap: 8,
  },
  statusChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    backgroundColor: '#F2F2F7',
    borderRadius: 16,
  },
  statusChipSelected: {
    backgroundColor: '#007AFF',
  },
  statusChipText: {
    fontSize: 13,
    color: '#000000',
  },
  statusChipTextSelected: {
    color: 'white',
    fontWeight: '600',
  },
  clearFiltersButton: {
    alignSelf: 'flex-start',
    paddingVertical: 8,
  },
  clearFiltersText: {
    color: '#FF3B30',
    fontWeight: '600',
  },
  songItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E5EA',
  },
  songItemLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 4,
    minWidth: 70,
    alignItems: 'center',
  },
  statusBadgeText: {
    fontSize: 11,
    fontWeight: '600',
    color: 'white',
    textTransform: 'capitalize',
  },
  songInfo: {
    gap: 2,
  },
  songTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#000000',
  },
  songMeta: {
    fontSize: 13,
    color: '#8E8E93',
  },
  emptyContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
    gap: 16,
  },
  emptyText: {
    fontSize: 16,
    color: '#8E8E93',
    textAlign: 'center',
  },
  errorContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
    gap: 16,
  },
  errorText: {
    color: '#FF3B30',
    textAlign: 'center',
  },
  retryButton: {
    paddingHorizontal: 24,
    paddingVertical: 12,
    backgroundColor: '#007AFF',
    borderRadius: 8,
  },
  retryButtonText: {
    color: 'white',
    fontWeight: '600',
  },
});

