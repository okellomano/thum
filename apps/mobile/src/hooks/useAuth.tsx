import { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { storage } from '@/utils/storage';
import { api } from '@/api/client';

interface User {
  id: string;
  email: string;
  displayName: string;
}

interface Tenant {
  id: string;
  name: string;
  parish?: string;
  liturgicalTradition: string;
}

interface AuthContextType {
  user: User | null;
  tenant: Tenant | null;
  tenants: Tenant[];
  isLoading: boolean;
  tenantId: string | null;
  login: (email: string, password: string) => Promise<void>;
  signup: (email: string, password: string, displayName: string) => Promise<void>;
  logout: () => Promise<void>;
  setTenant: (tenantId: string) => Promise<void>;
  refreshTenants: () => Promise<Tenant[]>;
  api: {
    getMemberships: () => Promise<unknown>;
    createTenant: (data: { name: string; parish?: string; liturgicalTradition?: string }) => Promise<unknown>;
    createInvite: (data: { tenantId: string; role: string; email?: string; maxUses?: number; expiresInDays?: number }) => Promise<unknown>;
    acceptInvite: (token: string) => Promise<unknown>;
  };
}

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [tenant, setTenant] = useState<Tenant | null>(null);
  const [tenants, setTenants] = useState<Tenant[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const loadAuth = async () => {
    try {
      const [accessToken, refreshToken, tenantId, savedTenants] = await Promise.all([
        storage.getItemAsync('access_token'),
        storage.getItemAsync('refresh_token'),
        storage.getItemAsync('tenant_id'),
        storage.getItemAsync('tenants'),
      ]);

      if (accessToken && refreshToken) {
        api.setAccessToken(accessToken);
        api.setRefreshToken(refreshToken);

        if (tenantId) {
          api.setTenant(tenantId);
          const tenantData = tenants.find(t => t.id === tenantId) || await fetchTenant(tenantId);
          if (tenantData) setTenant(tenantData);
        }

        if (savedTenants) {
          setTenants(JSON.parse(savedTenants));
        } else {
          await refreshTenants();
        }
      }
    } catch (error) {
      console.error('Failed to load auth:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const fetchTenant = async (tenantId: string): Promise<Tenant | null> => {
    try {
      const response = await api.request('get', `/auth/tenant/${tenantId}`);
      return response as Tenant;
    } catch {
      return null;
    }
  };

  const refreshTenants = async (): Promise<Tenant[]> => {
    try {
      const memberships = await api.getMemberships();
      const tenantList = (memberships as Array<{ tenantId: string; tenantName: string; liturgicalTradition: string }>).map((m) => ({
        id: m.tenantId,
        name: m.tenantName,
        liturgicalTradition: m.liturgicalTradition,
      }));
      setTenants(tenantList);
      await storage.setItemAsync('tenants', JSON.stringify(tenantList));
      return tenantList;
    } catch (error) {
      console.error('Failed to refresh tenants:', error);
      return [];
    }
  };

  useEffect(() => {
    loadAuth();
  }, []);

  const login = async (email: string, password: string) => {
    setIsLoading(true);
    try {
      const userData = await api.login(email, password);
      setUser(userData);
      await refreshTenants();
    } finally {
      setIsLoading(false);
    }
  };

  const signup = async (email: string, password: string, displayName: string) => {
    setIsLoading(true);
    try {
      const userData = await api.signup(email, password, displayName);
      setUser(userData);
      await refreshTenants();
    } finally {
      setIsLoading(false);
    }
  };

  const logout = async () => {
    await api.logout();
    setUser(null);
    setTenant(null);
    setTenants([]);
  };

  const setTenantId = async (tenantId: string) => {
    api.setTenant(tenantId);
    await storage.setItemAsync('tenant_id', tenantId);
    const tenantData = tenants.find(t => t.id === tenantId) || await fetchTenant(tenantId);
    if (tenantData) setTenant(tenantData);
  };

  // Helper to access api methods
  const apiWithAuth = {
    getMemberships: () => api.getMemberships(),
    createTenant: (data: { name: string; parish?: string; liturgicalTradition?: string }) => api.createTenant(data),
    createInvite: (data: { tenantId: string; role: string; email?: string; maxUses?: number; expiresInDays?: number }) => api.createInvite(data),
    acceptInvite: (token: string) => api.acceptInvite(token),
  };

  const value: AuthContextType = {
    user,
    tenant,
    tenants,
    isLoading,
    tenantId: tenant?.id ?? null,
    login,
    signup,
    logout,
    setTenant: setTenantId,
    refreshTenants,
    api: apiWithAuth,
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextType {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return context;
}