export const Colors = {
  light: {
    text: '#11181C',
    background: '#FFFFFF',
    tint: '#007AFF',
    icon: '#687076',
    tabIconDefault: '#8E8E93',
    tabIconSelected: '#007AFF',
    card: '#FFFFFF',
    border: '#E5E5EA',
    notification: '#FF3B30',
    warning: '#FF9F0A',
    success: '#34C759',
    tabBarBackground: '#FFFFFF',
  },
  dark: {
    text: '#ECEDEE',
    background: '#151718',
    tint: '#0A84FF',
    icon: '#9BA1A6',
    tabIconDefault: '#8E8E93',
    tabIconSelected: '#0A84FF',
    card: '#1C1C1E',
    border: '#2C2C2E',
    notification: '#FF453A',
    warning: '#FF9F0A',
    success: '#30D158',
    tabBarBackground: '#151718',
  },
} as const;

export type ColorsType = typeof Colors;
export type ColorScheme = keyof typeof Colors;
export type ColorValue = (typeof Colors)[ColorScheme][keyof (typeof Colors)[ColorScheme]];

export default Colors;