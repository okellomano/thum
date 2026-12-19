import React from 'react';
import { View, Text, StyleSheet, SafeAreaView, ScrollView, Linking, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

export default function AboutSettingsScreen() {
  const openUrl = (url: string) => Linking.openURL(url);

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView style={styles.scrollView} contentContainerStyle={styles.content}>
        <View style={styles.headerSection}>
          <View style={styles.appIconContainer}>
            <Ionicons name="musical-notes-outline" size={80} color="#007AFF" />
          </View>
          <Text style={styles.appName}>Choir App</Text>
          <Text style={styles.appVersion}>Version 1.0.0</Text>
          <Text style={styles.appDescription}>
            A comprehensive choir management and practice application
            for liturgical musicians.
          </Text>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Links</Text>
          <TouchableOpacity style={styles.linkRow} onPress={() => openUrl('https://github.com')}>
            <Ionicons name="logo-github" size={24} color="#8E8E93" style={styles.linkIcon} />
            <Text style={styles.linkText}>GitHub Repository</Text>
            <Ionicons name="chevron-forward" size={20} color="#8E8E93" />
          </TouchableOpacity>
          <TouchableOpacity style={styles.linkRow} onPress={() => openUrl('https://example.com/privacy')}>
            <Ionicons name="shield-outline" size={24} color="#8E8E93" style={styles.linkIcon} />
            <Text style={styles.linkText}>Privacy Policy</Text>
            <Ionicons name="chevron-forward" size={20} color="#8E8E93" />
          </TouchableOpacity>
          <TouchableOpacity style={styles.linkRow} onPress={() => openUrl('https://example.com/terms')}>
            <Ionicons name="document-text-outline" size={24} color="#8E8E93" style={styles.linkIcon} />
            <Text style={styles.linkText}>Terms of Service</Text>
            <Ionicons name="chevron-forward" size={20} color="#8E8E93" />
          </TouchableOpacity>
          <TouchableOpacity style={styles.linkRow} onPress={() => openUrl('mailto:support@example.com')}>
            <Ionicons name="mail-outline" size={24} color="#8E8E93" style={styles.linkIcon} />
            <Text style={styles.linkText}>Contact Support</Text>
            <Ionicons name="chevron-forward" size={20} color="#8E8E93" />
          </TouchableOpacity>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Acknowledgments</Text>
          <Text style={styles.ackText}>
            Built with Expo, React Native, and love for liturgical music.
            Icons by Ionicons. Special thanks to all choir directors and musicians
            who inspired this project.
          </Text>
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
  headerSection: {
    alignItems: 'center',
    padding: 32,
    gap: 16,
  },
  appIconContainer: {
    backgroundColor: '#E5F0FF',
    borderRadius: 24,
    width: 120,
    height: 120,
    alignItems: 'center',
    justifyContent: 'center',
  },
  appName: {
    fontSize: 28,
    fontWeight: '700',
    color: '#000000',
  },
  appVersion: {
    fontSize: 16,
    color: '#8E8E93',
  },
  appDescription: {
    fontSize: 15,
    color: '#8E8E93',
    textAlign: 'center',
    marginHorizontal: 16,
    lineHeight: 22,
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
  linkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    gap: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F2F2F7',
  },
  linkIcon: {
    width: 28,
    textAlign: 'center',
  },
  linkText: {
    flex: 1,
    fontSize: 16,
    color: '#000000',
  },
  ackText: {
    fontSize: 14,
    color: '#8E8E93',
    lineHeight: 22,
    paddingVertical: 8,
  },
});