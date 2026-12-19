import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

const isWeb = Platform.OS === 'web';

const webStorage = {
  getItemAsync: async (key: string): Promise<string | null> => {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage.getItem(key);
    }
    return null;
  },
  setItemAsync: async (key: string, value: string): Promise<void> => {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(key, value);
    }
  },
  deleteItemAsync: async (key: string): Promise<void> => {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.removeItem(key);
    }
  },
};

export const storage = {
  getItemAsync: isWeb ? webStorage.getItemAsync : SecureStore.getItemAsync,
  setItemAsync: isWeb ? webStorage.setItemAsync : SecureStore.setItemAsync,
  deleteItemAsync: isWeb ? webStorage.deleteItemAsync : SecureStore.deleteItemAsync,
};