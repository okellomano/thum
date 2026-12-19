import React from 'react';
import { SafeAreaView } from 'react-native';
import SongLibraryScreen from '@/screens/SongLibraryScreen';

export default function LibraryScreen() {
  return (
    <SafeAreaView style={{ flex: 1 }}>
      <SongLibraryScreen />
    </SafeAreaView>
  );
}