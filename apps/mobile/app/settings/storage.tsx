import React from 'react';
import { View, Text, StyleSheet, SafeAreaView, ScrollView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

export default function StorageSettingsScreen() {
  return (
    <SafeAreaView style={styles.container}>
      <ScrollView style={styles.scrollView} contentContainerStyle={styles.content}>
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Offline & Sync</Text>
          <View style={styles.infoCard}>
            <Ionicons name="cloud-outline" size={48} color="#007AFF" style={styles.infoIcon} />
            <Text style={styles.infoTitle}>Offline Storage</Text>
            <Text style={styles.infoText}>
              Songs, scores, and audio tracks are stored locally for offline access.
              Data syncs automatically when you're back online.
            </Text>
          </View>
          <View style={styles.infoRow}>
            <View style={styles.infoStat}>
              <Text style={styles.statValue}>~50 MB</Text>
              <Text style={styles.statLabel}>Used</Text>
            </View>
            <View style={styles.infoStat}>
              <Text style={styles.statValue}>124</Text>
              <Text style={styles.statLabel}>Songs Cached</Text>
            </View>
            <View style={styles.infoStat}>
              <Text style={styles.statValue}>38</Text>
              <Text style={styles.statLabel}>Scores</Text>
            </View>
          </View>
          <View style={styles.actionButton} />
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Sync Status</Text>
          <View style={styles.statusRow}>
            <View style={[styles.statusDot, styles.statusSynced]} />
            <Text style={styles.statusText}>All data synced</Text>
          </View>
          <Text style={styles.statusSubtext}>Last sync: 2 minutes ago</Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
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
    marginBottom: 16,
    paddingHorizontal: 4,
  },
  infoCard: {
    backgroundColor: '#F2F2F7',
    borderRadius: 12,
    padding: 20,
    gap: 12,
    alignItems: 'center',
  },
  infoIcon: {
    marginBottom: 4,
  },
  infoTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#000000',
  },
  infoText: {
    fontSize: 14,
    color: '#8E8E93',
    textAlign: 'center',
    marginHorizontal: 16,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginTop: 8,
  },
  infoStat: {
    alignItems: 'center',
  },
  statValue: {
    fontSize: 20,
    fontWeight: '700',
    color: '#000000',
  },
  statLabel: {
    fontSize: 12,
    color: '#8E8E93',
    marginTop: 2,
  },
  actionButton: {
    marginTop: 8,
    paddingVertical: 12,
    paddingHorizontal: 24,
    backgroundColor: '#007AFF',
    borderRadius: 8,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    backgroundColor: '#F2F2F7',
    borderRadius: 10,
    paddingHorizontal: 16,
  },
  statusDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  statusSynced: {
    backgroundColor: '#34C759',
  },
  statusText: {
    fontSize: 16,
    color: '#000000',
  },
  statusSubtext: {
    fontSize: 13,
    color: '#8E8E93',
    marginTop: 8,
    marginLeft: 4,
  },
});