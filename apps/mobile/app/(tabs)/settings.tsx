import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Switch, ScrollView, SafeAreaView } from 'react-native';
import { Link, router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/hooks/useAuth';
import { api } from '@/api/client';

export default function SettingsScreen() {
  const { user, tenant, tenants, logout, setTenant } = useAuth();
  const [darkMode, setDarkMode] = React.useState(false);

  const handleLogout = async () => {
    await logout();
    router.replace('/auth/login');
  };

  const handleSwitchTenant = (tenantId: string) => {
    setTenant(tenantId);
  };

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView style={styles.scrollView} contentContainerStyle={styles.content}>
        {/* User Profile */}
        <View style={styles.section}>
          <View style={styles.profileHeader}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>{user?.displayName?.charAt(0).toUpperCase()}</Text>
            </View>
            <View style={styles.profileInfo}>
              <Text style={styles.profileName}>{user?.displayName}</Text>
              <Text style={styles.profileEmail}>{user?.email}</Text>
            </View>
          </View>
        </View>

        {/* Current Tenant */}
        {tenant && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Current Choir</Text>
            <TouchableOpacity style={styles.tenantCard} onPress={() => router.push('/settings/tenant')}>
              <View style={styles.tenantInfo}>
                <Text style={styles.tenantName}>{tenant.name}</Text>
                {tenant.parish && <Text style={styles.tenantParish}>{tenant.parish}</Text>}
                <Text style={styles.tenantTradition}>{tenant.liturgicalTradition}</Text>
              </View>
              <Ionicons name="chevron-forward" size={20} color="#8E8E93" />
            </TouchableOpacity>
          </View>
        )}

        {/* Switch Tenant */}
        {tenants.length > 1 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Switch Choir</Text>
            <View style={styles.tenantList}>
              {tenants.map(t => (
                <TouchableOpacity
                  key={t.id}
                  style={[
                    styles.tenantItem,
                    tenant?.id === t.id && styles.tenantItemActive
                  ]}
                  onPress={() => handleSwitchTenant(t.id)}
                >
                  <Text style={[
                    styles.tenantItemName,
                    tenant?.id === t.id && styles.tenantItemNameActive
                  ]}>
                    {t.name}
                  </Text>
                  {tenant?.id === t.id && (
                    <Ionicons name="checkmark" size={20} color="#007AFF" />
                  )}
                </TouchableOpacity>
              ))}
            </View>
          </View>
        )}

        {/* Appearance */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Appearance</Text>
          <View style={styles.settingRow}>
            <View style={styles.settingInfo}>
              <Ionicons name="moon-outline" size={22} color="#8E8E93" style={styles.settingIcon} />
              <Text style={styles.settingLabel}>Dark Mode</Text>
            </View>
            <Switch
              value={darkMode}
              onValueChange={setDarkMode}
              trackColor={{ false: '#E5E5EA', true: '#007AFF' }}
              thumbColor={darkMode ? '#007AFF' : '#FFFFFF'}
            />
          </View>
        </View>

        {/* Data & Storage */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Data & Storage</Text>
          <TouchableOpacity style={styles.settingRow} onPress={() => router.push('/settings/storage')}>
            <View style={styles.settingInfo}>
              <Ionicons name="cloud-outline" size={22} color="#8E8E93" style={styles.settingIcon} />
              <Text style={styles.settingLabel}>Offline & Sync</Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color="#8E8E93" />
          </TouchableOpacity>
          <TouchableOpacity style={styles.settingRow} onPress={() => router.push('/settings/backup')}>
            <View style={styles.settingInfo}>
              <Ionicons name="archive-outline" size={22} color="#8E8E93" style={styles.settingIcon} />
              <Text style={styles.settingLabel}>Backup & Restore</Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color="#8E8E93" />
          </TouchableOpacity>
        </View>

        {/* About */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>About</Text>
          <TouchableOpacity style={styles.settingRow} onPress={() => router.push('/settings/about')}>
            <View style={styles.settingInfo}>
              <Ionicons name="information-circle-outline" size={22} color="#8E8E93" style={styles.settingIcon} />
              <Text style={styles.settingLabel}>About Choir App</Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color="#8E8E93" />
          </TouchableOpacity>
          <TouchableOpacity style={styles.settingRow} onPress={() => router.push('/settings/license')}>
            <View style={styles.settingInfo}>
              <Ionicons name="document-text-outline" size={22} color="#8E8E93" style={styles.settingIcon} />
              <Text style={styles.settingLabel}>Licenses</Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color="#8E8E93" />
          </TouchableOpacity>
        </View>

        {/* Danger Zone */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Danger Zone</Text>
          <TouchableOpacity style={[styles.settingRow, styles.dangerRow]} onPress={handleLogout}>
            <View style={styles.settingInfo}>
              <Ionicons name="log-out-outline" size={22} color="#FF3B30" style={styles.settingIcon} />
              <Text style={[styles.settingLabel, styles.dangerText]}>Sign Out</Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color="#FF3B30" />
          </TouchableOpacity>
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
    marginBottom: 8,
    paddingHorizontal: 4,
  },
  profileHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  avatar: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#007AFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 24,
    fontWeight: '600',
    color: 'white',
  },
  profileInfo: {
    flex: 1,
    gap: 4,
  },
  profileName: {
    fontSize: 20,
    fontWeight: '600',
    color: '#000000',
  },
  profileEmail: {
    fontSize: 14,
    color: '#8E8E93',
  },
  tenantCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    backgroundColor: '#F2F2F7',
    borderRadius: 10,
    gap: 12,
  },
  tenantInfo: {
    flex: 1,
    gap: 4,
  },
  tenantName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#000000',
  },
  tenantParish: {
    fontSize: 14,
    color: '#8E8E93',
  },
  tenantTradition: {
    fontSize: 13,
    color: '#8E8E93',
  },
  tenantList: {
    gap: 8,
  },
  tenantItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    backgroundColor: '#F2F2F7',
    borderRadius: 10,
  },
  tenantItemActive: {
    backgroundColor: '#E5F0FF',
    borderWidth: 2,
    borderColor: '#007AFF',
  },
  tenantItemName: {
    fontSize: 16,
    color: '#000000',
  },
  tenantItemNameActive: {
    color: '#007AFF',
    fontWeight: '600',
  },
  settingRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 14,
  },
  settingInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  settingIcon: {
    marginRight: 2,
  },
  settingLabel: {
    fontSize: 16,
    color: '#000000',
  },
  dangerRow: {
    paddingVertical: 14,
  },
  dangerText: {
    color: '#FF3B30',
  },
});