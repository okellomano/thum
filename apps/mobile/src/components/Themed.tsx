import React from 'react';
import { Text, View, StyleProp, TextStyle, ViewStyle, TextProps, ViewProps } from 'react-native';
import { Colors, ColorScheme } from '@/constants/Colors';
import { useColorScheme } from './useColorScheme';

type ThemedTextProps = Omit<TextProps, 'ref' | 'style'> & { style?: StyleProp<TextStyle> };
type ThemedViewProps = Omit<ViewProps, 'ref' | 'style'> & { style?: StyleProp<ViewStyle> };

export const ThemedText = (props: ThemedTextProps): React.ReactElement => {
  const colorScheme = useColorScheme() ?? 'light';
  const colors = Colors[colorScheme as ColorScheme];
  const { style, children, ...restProps } = props;
  return (
    <Text style={[{ color: colors.text }, style] as StyleProp<TextStyle>} {...restProps}>
      {children}
    </Text>
  )
}

export const ThemedView = (props: ThemedViewProps): React.ReactElement => {
  const colorScheme = useColorScheme() ?? 'light';
  const colors = Colors[colorScheme as ColorScheme];
  const { style, ...restProps } = props;
  return (
    <View style={[{ backgroundColor: colors.card }, style] as StyleProp<ViewStyle>} {...restProps} />
  )
}

export { Text, View } from 'react-native';