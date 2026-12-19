import React from 'react';
import { View, Text, StyleSheet, SafeAreaView, ScrollView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

const licenses = [
  { name: 'Expo', license: 'MIT', url: 'https://github.com/expo/expo' },
  { name: 'React Native', license: 'MIT', url: 'https://github.com/facebook/react-native' },
  { name: 'React Navigation', license: 'MIT', url: 'https://github.com/react-navigation/react-navigation' },
  { name: 'Expo Router', license: 'MIT', url: 'https://github.com/expo/expo-router' },
  { name: 'Expo SQLite', license: 'MIT', url: 'https://github.com/expo/expo-sqlite' },
  { name: 'Expo SecureStore', license: 'MIT', url: 'https://github.com/expo/expo' },
  { name: 'Expo FileSystem', license: 'MIT', url: 'https://github.com/expo/expo' },
  { name: 'Axios', license: 'MIT', url: 'https://github.com/axios/axios' },
  { name: 'React Native Reanimated', license: 'MIT', url: 'https://github.com/software-mansion/react-native-reanimated' },
  { name: 'React Native Gesture Handler', license: 'MIT', url: 'https://github.com/software-mansion/react-native-gesture-handler' },
  { name: 'Ionicons', license: 'MIT', url: 'https://ionicons.com/' },
  { name: 'Expo Vector Icons', license: 'MIT', url: 'https://github.com/expo/expo' },
  { name: 'Date-fns', license: 'MIT', url: 'https://github.com/date-fns/date-fns' },
  { name: 'Zustand', license: 'MIT', url: 'https://github.com/pmndrs/zustand' },
];

export default function LicenseSettingsScreen() {
  return (
    <SafeAreaView style={styles.container}>
      <ScrollView style={styles.scrollView} contentContainerStyle={styles.content}>
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Open Source Licenses</Text>
          <Text style={styles.introText}>
            This app is built on the shoulders of giants. Thank you to all the open source
            maintainers and contributors who make these libraries available.
          </Text>
          <View style={styles.licenseList}>
            {licenses.map((lib, index) => (
              <View key={lib.name} style={styles.licenseItem}>
                <Text style={styles.licenseName}>{lib.name}</Text>
                <Text style={styles.licenseType}>{lib.license} License</Text>
              </View>
            ))}
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Our License</Text>
          <Text style={styles.licenseText}>
            MIT License

            Copyright (c) 2024 Choir App

            Permission is hereby granted, free of charge, to any person obtaining a copy
            of this software and associated documentation files (the "Software"), to deal
            in the Software without restriction, including without limitation the rights
            to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
            copies of the Software, and to permit persons to whom the Software is
            furnished to do so, subject to the following conditions:

            The above copyright notice and this permission notice shall be included in all
            copies or substantial portions of the Software.

            THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
            IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
            FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
            AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
            LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
            OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
            SOFTWARE.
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
  introText: {
    fontSize: 14,
    color: '#8E8E93',
    lineHeight: 22,
    marginBottom: 16,
  },
  licenseList: {
    gap: 8,
  },
  licenseItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 4,
    borderBottomWidth: 1,
    borderBottomColor: '#F2F2F7',
  },
  licenseName: {
    fontSize: 16,
    fontWeight: '500',
    color: '#000000',
  },
  licenseType: {
    fontSize: 13,
    color: '#8E8E93',
  },
  licenseText: {
    fontSize: 13,
    color: '#8E8E93',
    lineHeight: 20,
    fontFamily: 'monospace',
  },
});