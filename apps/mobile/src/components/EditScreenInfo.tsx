import React from 'react';
import { Text, View, StyleSheet } from 'react-native';
import { Colors, ColorScheme } from '@/constants/Colors';
import { useColorScheme } from './useColorScheme';

export default function EditScreenInfo({ path }: { path: string }) {
  const colorScheme = (useColorScheme() ?? 'light') as ColorScheme;
  const colors = Colors[colorScheme];

  return (
    <View style={[styles.container, { backgroundColor: colors.card }]}>
      <Text style={[styles.text, { color: colors.text }]}>{path}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: 16,
    borderRadius: 8,
    marginVertical: 8,
  },
  text: {
    fontSize: 14,
  },
});