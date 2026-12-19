import React from 'react';
import { SafeAreaView } from 'react-native';
import OfflineSyncScreen from '@/screens/OfflineSyncScreen';

export default function OfflineScreen() {
  return (
    <SafeAreaView style={{ flex: 1 }}>
      <OfflineSyncScreen />
    </SafeAreaView>
  );
}