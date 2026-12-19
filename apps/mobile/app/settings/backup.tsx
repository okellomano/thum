import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, SafeAreaView, ScrollView, Alert } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

export default function BackupSettingsScreen() {
  const handleBackup = () => {
    Alert.alert('Backup', 'Backup functionality will be implemented.');
  };

  const handleRestore = () => {
    Alert.alert('Restore', 'Restore functionality will be implemented.');
  };

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView style={styles.scrollView} contentContainerStyle={styles.content}>
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Backup & Restore</Text>
          <View style={styles.infoCard}>
            <Ionicons name="archive-outline" size={48} color="#007AFF" style={styles.infoIcon} />
            <Text style={styles.infoTitle}>Data Backup</Text>
            <Text style={styles.infoText}>
              Create a complete backup of your songs, scores, practice lists, and settings.
              Backups can be restored on any device.
            </Text>
          </View>
          <TouchableOpacity style={styles.actionButton} onPress={handleBackup}>
            <View style={styles.buttonRow}>
              <Ionicons name="download-outline" size={20} color="white" />
              <Text style={styles.buttonText}>Create Backup</Text>
            </View>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.actionButton, styles.secondaryButton]} onPress={handleRestore}>
            <View style={styles.buttonRow}>
              <Ionicons name="cloud-upload-outline" size={20} color="#007AFF" />
              <Text style={[styles.buttonText, styles.secondaryButtonText]}>Restore from Backup</Text>
            </View>
          </TouchableOpacity>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Auto Backup</Text>
          <View style={styles.infoCard}>
            <Ionicons name="sync-outline" size={48} color="#007AFF" style={styles.infoIcon} />
            <Text style={styles.infoTitle}>Automatic Backups</Text>
            <Text style={styles.infoText}>
              Enable automatic daily backups to iCloud/Google Drive.
              This ensures your data is always safe.
            </Text>
          </View>
          <View style={styles.toggleRow}>
            <Text style={styles.toggleLabel}>Auto Backup</Text>
            <View style={styles.toggleTrack}>
              <View style={styles.toggleThumb} />
            </View>
          </View>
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
  actionButton: {
    marginTop: 8,
    paddingVertical: 14,
    paddingHorizontal: 24,
    backgroundColor: '#007AFF',
    borderRadius: 8,
    alignItems: 'center',
  },
  secondaryButton: {
    backgroundColor: '#F2F2F7',
  },
  buttonRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  buttonText: {
    fontSize: 16,
    fontWeight: '600',
    color: 'white',
  },
  secondaryButtonText: {
    color: '#007AFF',
  },
  toggleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 8,
    paddingHorizontal: 8,
  },
  toggleLabel: {
    fontSize: 16,
    color: '#000000',
  },
  toggleTrack: {
    width: 52,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#E5E5EA',
  },
  toggleThumb: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: '#FFFFFF',
    marginLeft: 2,
  },
});