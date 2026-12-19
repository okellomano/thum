import React, { useEffect, useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, StyleSheet, Alert, ActivityIndicator, Image, RefreshControl } from 'react-native';
import { Link, router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSong, useScores, useTracks, useLyrics, useSongTags, useSlotMappings } from '@/db/hooks';
import { api } from '@/api/client';
import { useAuth } from '@/hooks/useAuth';

interface Song {
  id: string;
  title: string;
  composer?: string;
  arranger?: string;
  keySignature?: string;
  timeSignature?: string;
  tempo?: string;
  status: string;
}

interface Score {
  id: string;
  file_name: string;
  file_size: number;
  file_type: string;
  mime_type: string;
  page_count?: number;
  is_primary: number;
  local_path?: string;
}

interface Track {
  id: string;
  voice_part: string;
  file_name: string;
  file_size: number;
  mime_type: string;
  duration?: number;
  local_path?: string;
}

interface Lyrics {
  id: string;
  full_text?: string;
  verses?: Array<{ number: string; text: string }>;
}

interface Tag {
  tagId: string;
  tagName: string;
  tagColor?: string;
}

interface SlotMapping {
  id: string;
  slot: string;
  season?: string;
  feast_day?: string;
  is_default: number;
}

export default function SongDetailScreen() {
  const { songId } = useLocalSearchParams<{ songId: string }>();
  const { tenantId } = useAuth();

  const { data: song, loading, error, refetch } = useSong<Song>(songId || '');
  const { data: scores } = useScores<Score>(songId || '');
  const { data: tracks } = useTracks<Track>(songId || '');
  const { data: lyrics } = useLyrics<Lyrics>(songId || '');
  const { data: tags } = useSongTags<Tag>(songId || '');
  const { data: slotMappings } = useSlotMappings<SlotMapping>(songId || '');

  const [downloading, setDownloading] = useState<string | null>(null);

  const primaryScore = scores?.find(s => s.is_primary) || scores?.[0];

  const handleDownloadScore = async (score: any) => {
    if (score.local_path) {
      Alert.alert('Already Downloaded', 'This score is already available offline.');
      return;
    }
    setDownloading(score.id);
    try {
      const presigned = await api.getPresignedUploadUrl({
        fileName: score.file_name,
        fileSize: score.file_size,
        mimeType: score.mime_type,
        fileType: score.file_type,
        songId: song?.id,
      });
      // In a real implementation, download the file using expo-file-system
      // For now, just simulate
      setTimeout(() => {
        Alert.alert('Downloaded', `${score.file_name} is now available offline.`);
        setDownloading(null);
        refetch();
      }, 2000);
    } catch (error) {
      Alert.alert('Error', 'Failed to download score');
      setDownloading(null);
    }
  };

  const handleDownloadTrack = async (track: any) => {
    if (track.local_path) {
      Alert.alert('Already Downloaded', 'This track is already available offline.');
      return;
    }
    setDownloading(track.id);
    try {
      const presigned = await api.getPresignedUploadUrl({
        fileName: track.file_name,
        fileSize: track.file_size,
        mimeType: track.mime_type,
        fileType: 'audio',
        songId: song?.id,
        voicePart: track.voice_part,
      });
      // Simulate download
      setTimeout(() => {
        Alert.alert('Downloaded', `${track.file_name} is now available offline.`);
        setDownloading(null);
        refetch();
      }, 2000);
    } catch (error) {
      Alert.alert('Error', 'Failed to download track');
      setDownloading(null);
    }
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#007AFF" />
        <Text style={styles.loadingText}>Loading song...</Text>
      </View>
    );
  }

  if (error || !song) {
    return (
      <View style={styles.errorContainer}>
        <Text style={styles.errorText}>Song not found</Text>
        <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
          <Text style={styles.backButtonText}>Back to Library</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} refreshControl={
      <RefreshControl refreshing={false} onRefresh={refetch} />
    }>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
            <Ionicons name="chevron-back" size={28} color="#007AFF" />
          </TouchableOpacity>
        </View>
        <View style={styles.headerRight}>
          <TouchableOpacity onPress={() => router.push(`/song/${song.id}/edit`)} style={styles.editButton}>
            <Ionicons name="create-outline" size={24} color="#007AFF" />
          </TouchableOpacity>
          <TouchableOpacity onPress={() => Alert.alert('Delete Song', 'Are you sure?', [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Delete', style: 'destructive', onPress: () => { /* delete */ } },
          ])} style={styles.deleteButton}>
            <Ionicons name="trash-outline" size={24} color="#FF3B30" />
          </TouchableOpacity>
        </View>
      </View>

      {/* Song Title & Status */}
      <View style={styles.titleSection}>
        <View style={styles.statusBadgeContainer}>
          <View style={[styles.statusBadge, { backgroundColor: getStatusColor(song.status) }]}>
            <Text style={styles.statusBadgeText}>{song.status}</Text>
          </View>
        </View>
        <Text style={styles.songTitle}>{song.title}</Text>
        <View style={styles.metaRow}>
          {song.composer && (
            <Text style={styles.metaText}>
              <Ionicons name="person-outline" size={14} color="#8E8E93" style={styles.metaIcon} />
              {song.composer}
            </Text>
          )}
          {song.arranger && (
            <Text style={styles.metaText}>
              <Ionicons name="musical-notes-outline" size={14} color="#8E8E93" style={styles.metaIcon} />
              Arr. {song.arranger}
            </Text>
          )}
          {song.keySignature && (
            <Text style={styles.metaText}>
              <Ionicons name="key-outline" size={14} color="#8E8E93" style={styles.metaIcon} />
              {song.keySignature}
            </Text>
          )}
          {song.timeSignature && (
            <Text style={styles.metaText}>
              <Ionicons name="time-outline" size={14} color="#8E8E93" style={styles.metaIcon} />
              {song.timeSignature}
            </Text>
          )}
          {song.tempo && (
            <Text style={styles.metaText}>
              <Ionicons name="timer-outline" size={14} color="#8E8E93" style={styles.metaIcon} />
              {song.tempo}
            </Text>
          )}
        </View>
      </View>

      {/* Scores */}
      {scores && scores.length > 0 && (
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Scores ({scores.length})</Text>
          </View>
          <View style={styles.scoreList}>
            {scores.map(score => (
              <TouchableOpacity key={score.id} style={styles.scoreCard} onPress={() => handleDownloadScore(score)}>
                <View style={styles.scoreIcon}>
                  <Ionicons name={score.file_type === 'pdf' ? 'document-text-outline' : 'document-outline'} size={24} color="#007AFF" />
                </View>
                <View style={styles.scoreInfo}>
                  <Text style={styles.scoreFileName}>{score.file_name}</Text>
                  <Text style={styles.scoreMeta}>
                    {formatFileSize(score.file_size)} • {score.page_count ? `${score.page_count} pages` : 'Unknown pages'}
                    {score.is_primary && ' • Primary'}
                  </Text>
                </View>
                <View style={styles.scoreActions}>
                  {downloading === score.id ? (
                    <ActivityIndicator size="small" color="#007AFF" />
                  ) : score.local_path ? (
                    <Ionicons name="checkmark-circle" size={24} color="#34C759" />
                  ) : (
                    <TouchableOpacity onPress={(e) => { e.stopPropagation(); handleDownloadScore(score); }} style={styles.downloadButton}>
                      <Ionicons name="download-outline" size={20} color="#007AFF" />
                    </TouchableOpacity>
                  )}
                </View>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      )}

      {/* Audio Tracks */}
      {tracks && tracks.length > 0 && (
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Voice Parts ({tracks.length})</Text>
          </View>
          <View style={styles.trackList}>
            {tracks.map(track => (
              <TouchableOpacity key={track.id} style={styles.trackCard} onPress={() => handleDownloadTrack(track)}>
                <View style={styles.trackIcon}>
                  <Ionicons name="musical-notes-outline" size={24} color="#FF9F0A" />
                </View>
                <View style={styles.trackInfo}>
                  <View style={styles.trackTopRow}>
                    <Text style={styles.trackVoicePart}>{formatVoicePart(track.voice_part)}</Text>
                    <View style={[styles.voicePartBadge, { backgroundColor: getVoicePartColor(track.voice_part) }]}>
                      <Text style={styles.voicePartBadgeText}>{track.voice_part.charAt(0).toUpperCase()}</Text>
                    </View>
                  </View>
                  <Text style={styles.trackMeta}>
                    {formatFileSize(track.file_size)} • {track.duration ? formatDuration(track.duration) : 'Unknown duration'}
                  </Text>
                </View>
                <View style={styles.trackActions}>
                  {downloading === track.id ? (
                    <ActivityIndicator size="small" color="#FF9F0A" />
                  ) : track.local_path ? (
                    <Ionicons name="checkmark-circle" size={24} color="#34C759" />
                  ) : (
                    <TouchableOpacity onPress={(e) => { e.stopPropagation(); handleDownloadTrack(track); }} style={styles.downloadButton}>
                      <Ionicons name="download-outline" size={20} color="#FF9F0A" />
                    </TouchableOpacity>
                  )}
                </View>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      )}

      {/* Lyrics */}
      {lyrics && (
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Lyrics</Text>
          </View>
          <View style={styles.lyricsContainer}>
            {lyrics.verses ? (
              (lyrics.verses as any[]).map((verse, index) => (
                <View key={index} style={styles.verse}>
                  <Text style={styles.verseLabel}>{verse.number === 'refrain' ? 'Refrain' : `Verse ${verse.number}`}</Text>
                  <Text style={styles.verseText}>{verse.text}</Text>
                </View>
              ))
            ) : (
              <Text style={styles.lyricsText}>{lyrics.full_text}</Text>
            )}
          </View>
        </View>
      )}

      {/* Tags */}
      {tags && tags.length > 0 && (
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Tags ({tags.length})</Text>
          </View>
          <View style={styles.tagCloud}>
            {tags.map(tag => (
              <View key={tag.tagId} style={[styles.tagBubble, { backgroundColor: tag.tagColor || '#E5F0FF' }]}>
                <Text style={[styles.tagBubbleText, { color: tag.tagColor ? '#007AFF' : '#007AFF' }]}>{tag.tagName}</Text>
              </View>
            ))}
          </View>
        </View>
      )}

      {/* Liturgical Slot Mappings */}
      {slotMappings && slotMappings.length > 0 && (
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Liturgical Slots ({slotMappings.length})</Text>
          </View>
          <View style={styles.slotList}>
            {slotMappings.map(mapping => (
              <View key={mapping.id} style={styles.slotItem}>
                <View style={[styles.slotBadge, { backgroundColor: getSlotColor(mapping.slot) }]}>
                  <Text style={styles.slotBadgeText}>{formatSlot(mapping.slot)}</Text>
                </View>
                <View style={styles.slotInfo}>
                  <Text style={styles.slotSeason}>{mapping.season || 'All Seasons'}</Text>
                  {mapping.feast_day && <Text style={styles.slotFeast}>{mapping.feast_day}</Text>}
                  {mapping.is_default && <Text style={styles.slotDefault}>Default for this slot</Text>}
                </View>
              </View>
            ))}
          </View>
        </View>
      )}
    </ScrollView>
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

function formatVoicePart(part: string): string {
  const parts: Record<string, string> = {
    soprano: 'Soprano',
    alto: 'Alto',
    tenor: 'Tenor',
    bass: 'Bass',
    other: 'Other',
  };
  return parts[part] || part;
}

function getVoicePartColor(part: string): string {
  const colors: Record<string, string> = {
    soprano: '#FF3B30',
    alto: '#FF9F0A',
    tenor: '#34C759',
    bass: '#007AFF',
    other: '#8E8E93',
  };
  return colors[part] || '#8E8E93';
}

function getSlotColor(slot: string): string {
  const colors: Record<string, string> = {
    entrance: '#FF3B30',
    kyrie: '#FF9500',
    gloria: '#FFCC00',
    responsorial_psalm: '#34C759',
    gospel_acclamation: '#5AC8FA',
    credo: '#007AFF',
    offertory: '#5856D6',
    sanctus: '#AF52DE',
    memorial_acclamation: '#FF2D55',
    agnus_dei: '#BF5AF2',
    communion: '#FF9F0A',
    recessional: '#8E8E93',
    other: '#8E8E93',
  };
  return colors[slot] || '#8E8E93';
}

function formatSlot(slot: string): string {
  return slot.split('_').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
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
  errorContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
    gap: 16,
  },
  errorText: {
    fontSize: 18,
    color: '#FF3B30',
  },
  backButton: {
    paddingHorizontal: 24,
    paddingVertical: 12,
    backgroundColor: '#007AFF',
    borderRadius: 8,
  },
  backButtonText: {
    color: 'white',
    fontWeight: '600',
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
    gap: 12,
  },
  editButton: {
    padding: 8,
  },
  deleteButton: {
    padding: 8,
  },
  titleSection: {
    padding: 16,
    gap: 12,
  },
  statusBadgeContainer: {
    alignSelf: 'flex-start',
  },
  statusBadge: {
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 6,
  },
  statusBadgeText: {
    fontSize: 12,
    fontWeight: '600',
    color: 'white',
    textTransform: 'capitalize',
  },
  songTitle: {
    fontSize: 28,
    fontWeight: '700',
    color: '#000000',
  },
  metaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 16,
  },
  metaText: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    fontSize: 14,
    color: '#8E8E93',
  },
  metaIcon: {
    marginRight: 2,
  },
  section: {
    padding: 16,
    borderTopWidth: 1,
    borderTopColor: '#E5E5EA',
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
  scoreList: {
    gap: 8,
  },
  scoreCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    backgroundColor: '#F2F2F7',
    borderRadius: 10,
    gap: 12,
  },
  scoreIcon: {
    width: 44,
    height: 44,
    borderRadius: 8,
    backgroundColor: '#E5F0FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  scoreInfo: {
    flex: 1,
    gap: 2,
  },
  scoreFileName: {
    fontSize: 15,
    fontWeight: '500',
    color: '#000000',
  },
  scoreMeta: {
    fontSize: 13,
    color: '#8E8E93',
  },
  scoreActions: {
    alignItems: 'flex-end',
  },
  downloadButton: {
    padding: 8,
  },
  trackList: {
    gap: 8,
  },
  trackCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    backgroundColor: '#F2F2F7',
    borderRadius: 10,
    gap: 12,
  },
  trackIcon: {
    width: 44,
    height: 44,
    borderRadius: 8,
    backgroundColor: '#FFF4E5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  trackInfo: {
    flex: 1,
    gap: 2,
  },
  trackTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  trackVoicePart: {
    fontSize: 15,
    fontWeight: '500',
    color: '#000000',
  },
  voicePartBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 4,
  },
  voicePartBadgeText: {
    fontSize: 10,
    fontWeight: '600',
    color: 'white',
  },
  trackMeta: {
    fontSize: 13,
    color: '#8E8E93',
  },
  trackActions: {
    alignItems: 'flex-end',
  },
  lyricsContainer: {
    padding: 4,
  },
  verse: {
    marginBottom: 16,
    gap: 4,
  },
  verseLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: '#007AFF',
    textTransform: 'uppercase',
  },
  verseText: {
    fontSize: 15,
    color: '#000000',
    lineHeight: 22,
  },
  lyricsText: {
    fontSize: 15,
    color: '#000000',
    lineHeight: 22,
  },
  tagCloud: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  tagBubble: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
  },
  tagBubbleText: {
    fontSize: 13,
    fontWeight: '500',
  },
  slotList: {
    gap: 8,
  },
  slotItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    backgroundColor: '#F2F2F7',
    borderRadius: 10,
    gap: 12,
  },
  slotBadge: {
    width: 44,
    height: 44,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  slotBadgeText: {
    fontSize: 11,
    fontWeight: '600',
    color: 'white',
    textAlign: 'center',
  },
  slotInfo: {
    flex: 1,
    gap: 2,
  },
  slotSeason: {
    fontSize: 14,
    fontWeight: '500',
    color: '#000000',
  },
  slotFeast: {
    fontSize: 13,
    color: '#8E8E93',
  },
  slotDefault: {
    fontSize: 12,
    color: '#007AFF',
    fontWeight: '500',
  },
});