import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, SafeAreaView, ScrollView } from 'react-native';
import { Link, router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/hooks/useAuth';

export default function TenantSettingsScreen() {
  const { tenant, tenants, setTenant } = useAuth();

  const handleSwitchTenant = (tenantId: string) => {
    setTenant(tenantId);
    router.back();
  };

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView style={styles.scrollView} contentContainerStyle={styles.content}>
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Choose Choir</Text>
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
                <View style={styles.tenantItemLeft}>
                  <Text style={[
                    styles.tenantItemName,
                    tenant?.id === t.id && styles.tenantItemNameActive
                  ]}>
                    {t.name}
                  </Text>
                  {t.parish && (
                    <Text style={styles.tenantItemParish}>{t.parish}</Text>
                  )}
                  <Text style={styles.tenantItemTradition}>{t.liturgicalTradition}</Text>
                </View>
                {tenant?.id === t.id && (
                  <Ionicons name="checkmark" size={20} color="#007AFF" />
                )}
              </TouchableOpacity>
            ))}
          </View>
        </View>

        <View style={styles.section}>
          <Link href="/auth/signup" asChild>
            <TouchableOpacity style={styles.createTenantButton}>
              <Ionicons name="add-circle-outline" size={20} color="#007AFF" style={styles.buttonIcon} />
              <Text style={styles.createTenantText}>Create New Choir</Text>
            </TouchableOpacity>
          </Link>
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
  tenantItemLeft: {
    flex: 1,
    gap: 4,
  },
  tenantItemName: {
    fontSize: 16,
    color: '#000000',
  },
  tenantItemNameActive: {
    color: '#007AFF',
    fontWeight: '600',
  },
  tenantItemParish: {
    fontSize: 14,
    color: '#8E8E93',
  },
  tenantItemTradition: {
    fontSize: 13,
    color: '#8E8E93',
  },
  createTenantButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    backgroundColor: '#F2F2F7',
    borderRadius: 10,
    gap: 8,
  },
  buttonIcon: {
    marginRight: 2,
  },
  createTenantText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#007AFF',
  },
});