import axios, { AxiosInstance, AxiosRequestConfig, InternalAxiosRequestConfig } from 'axios';
import { storage } from '@/utils/storage';
import { Platform } from 'react-native';
import * as FileSystem from 'expo-file-system';
import Constants from 'expo-constants';

function getApiBaseUrl(): string {
  // Priority: env var > expo config > dev default > production default
  return Constants.expoConfig?.extra?.apiBaseUrl
    ?? process.env.EXPO_PUBLIC_API_BASE_URL
    ?? (__DEV__ ? 'http://localhost:3000/api' : 'https://api.yourdomain.com/api');
}

export const API_BASE_URL = getApiBaseUrl();

class ApiClient {
  private client: AxiosInstance;
  private accessToken: string | null = null;
  private refreshToken: string | null = null;
  private tenantId: string | null = null;
  private isRefreshing = false;
  private failedQueue: {
    resolve: (value: any) => void;
    reject: (reason: any) => void;
  }[] = [];
  private tokensLoaded = false;

  get accessTokenValue(): string | null {
    return this.accessToken;
  }

  constructor() {
    this.client = axios.create({
      baseURL: API_BASE_URL,
      headers: {
        'Content-Type': 'application/json',
      },
      timeout: 30000,
    });

    this.setupInterceptors();
    this.loadTokens();
  }

  private async loadTokens() {
    try {
      const [access, refresh, tenant] = await Promise.all([
        storage.getItemAsync('access_token'),
        storage.getItemAsync('refresh_token'),
        storage.getItemAsync('tenant_id'),
      ]);
      this.accessToken = access;
      this.refreshToken = refresh;
      this.tenantId = tenant;
      this.tokensLoaded = true;
    } catch (err) {
      console.warn('Failed to load tokens:', err);
      this.tokensLoaded = true;
    }
  }

  // Ensure tokens are loaded before making requests
  private async ensureTokensLoaded() {
    if (!this.tokensLoaded) {
      await this.loadTokens();
    }
  }

  private setupInterceptors() {
    // Request interceptor
    this.client.interceptors.request.use(
      async (config: InternalAxiosRequestConfig) => {
        if (this.accessToken) {
          config.headers.Authorization = `Bearer ${this.accessToken}`;
        }
        if (this.tenantId) {
          config.headers['X-Tenant-ID'] = this.tenantId;
        }
        return config;
      },
      (error) => Promise.reject(error)
    );

    // Response interceptor
    this.client.interceptors.response.use(
      (response) => response,
      async (error) => {
        const originalRequest = error.config;

        if (error.response?.status === 401 && !originalRequest._retry) {
          if (this.isRefreshing) {
            return new Promise((resolve, reject) => {
              this.failedQueue.push({ resolve, reject });
            }).then(() => this.client(originalRequest));
          }

          originalRequest._retry = true;
          this.isRefreshing = true;

          try {
            await this.refreshAccessToken();
            this.processQueue(null);
            return this.client(originalRequest);
          } catch (err) {
            this.processQueue(err);
            await this.logout();
            throw err;
          } finally {
            this.isRefreshing = false;
          }
        }

        return Promise.reject(error);
      }
    );
  }

  private processQueue(error: any) {
    this.failedQueue.forEach(({ resolve, reject }) => {
      if (error) reject(error);
      else resolve(null);
    });
    this.failedQueue = [];
  }

  private async refreshAccessToken(): Promise<void> {
    if (!this.refreshToken) throw new Error('No refresh token');

    const response = await axios.post(`${API_BASE_URL}/auth/refresh`, {
      refreshToken: this.refreshToken,
    });

    const { accessToken, refreshToken } = response.data;

    // Write to storage FIRST before updating memory (crash-safe)
    await Promise.all([
      storage.setItemAsync('access_token', accessToken),
      storage.setItemAsync('refresh_token', refreshToken),
    ]);

    this.accessToken = accessToken;
    this.refreshToken = refreshToken;
  }

  // Public methods
  async login(email: string, password: string) {
    const response = await this.client.post('/auth/signin', { email, password });
    const { accessToken, refreshToken, user } = response.data;

    // Write to storage FIRST before updating memory (crash-safe)
    await Promise.all([
      storage.setItemAsync('access_token', accessToken),
      storage.setItemAsync('refresh_token', refreshToken),
    ]);

    this.accessToken = accessToken;
    this.refreshToken = refreshToken;

    return user;
  }

  async signup(email: string, password: string, displayName: string) {
    const response = await this.client.post('/auth/signup', { email, password, displayName });
    const { accessToken, refreshToken, user } = response.data;

    // Write to storage FIRST before updating memory (crash-safe)
    await Promise.all([
      storage.setItemAsync('access_token', accessToken),
      storage.setItemAsync('refresh_token', refreshToken),
    ]);

    this.accessToken = accessToken;
    this.refreshToken = refreshToken;

    return user;
  }

  async logout() {
    // Clear storage FIRST, then memory
    await Promise.all([
      storage.deleteItemAsync('access_token'),
      storage.deleteItemAsync('refresh_token'),
      storage.deleteItemAsync('tenant_id'),
    ]);

    this.accessToken = null;
    this.refreshToken = null;
    this.tenantId = null;
  }

  setTenant(tenantId: string) {
    this.tenantId = tenantId;
    storage.setItemAsync('tenant_id', tenantId);
  }

  getTenantId(): string | null {
    return this.tenantId;
  }

  isAuthenticated(): boolean {
    return !!this.accessToken;
  }

  setAccessToken(token: string) {
    this.accessToken = token;
  }

  setRefreshToken(token: string) {
    this.refreshToken = token;
  }

  getAccessToken(): string | null {
    return this.accessToken;
  }

  // Generic request method for sync service
  async request<T>(method: 'get' | 'post' | 'patch' | 'put' | 'delete', url: string, data?: any, params?: any): Promise<T> {
    const response = await this.client.request<T>({ method, url, data, params });
    return response.data;
  }

  // Auth endpoints
  async getMemberships() {
    const response = await this.client.get('/auth/memberships');
    return response.data;
  }

  async createTenant(data: { name: string; parish?: string; liturgicalTradition?: string }) {
    const response = await this.client.post('/auth/tenant', data);
    return response.data;
  }

  async createInvite(data: { tenantId: string; role: string; email?: string; maxUses?: number; expiresInDays?: number }) {
    const response = await this.client.post('/auth/invite', data);
    return response.data;
  }

  async acceptInvite(token: string) {
    const response = await this.client.post('/auth/invite/accept', { token });
    return response.data;
  }

  // Song endpoints
  async listSongs(params?: { status?: string; search?: string; tagIds?: string[]; slot?: string; season?: string; limit?: number; offset?: number }) {
    const response = await this.client.get('/songs', { params });
    return response.data;
  }

  async getSong(songId: string) {
    const response = await this.client.get(`/songs/${songId}`);
    return response.data;
  }

  async createSong(data: any) {
    const response = await this.client.post('/songs', data);
    return response.data;
  }

  async updateSong(songId: string, data: any) {
    const response = await this.client.patch(`/songs/${songId}`, data);
    return response.data;
  }

  async submitSong(songId: string) {
    const response = await this.client.post(`/songs/${songId}/submit`);
    return response.data;
  }

  async approveSong(songId: string, action: 'approve' | 'reject' | 'request_changes', comment?: string) {
    const response = await this.client.post(`/songs/${songId}/approve`, { action, comment });
    return response.data;
  }

  async deleteSong(songId: string) {
    const response = await this.client.delete(`/songs/${songId}`);
    return response.data;
  }

  // Tag endpoints
  async listTags() {
    const response = await this.client.get('/songs/tags');
    return response.data;
  }

  async createTag(data: { name: string; color?: string }) {
    const response = await this.client.post('/songs/tags', data);
    return response.data;
  }

  async updateTag(tagId: string, data: { name?: string; color?: string }) {
    const response = await this.client.patch(`/songs/tags/${tagId}`, data);
    return response.data;
  }

  async deleteTag(tagId: string) {
    const response = await this.client.delete(`/songs/tags/${tagId}`);
    return response.data;
  }

  // Upload endpoints
  async getPresignedUploadUrl(data: { fileName: string; fileSize: number; mimeType: string; fileType: string; songId?: string; voicePart?: string; isPrimary?: boolean }) {
    const response = await this.client.post('/songs/upload/presigned', data);
    return response.data;
  }

  async completeUpload(data: { storageKey: string; fileName: string; fileSize: number; mimeType: string; checksum: string; fileType: string; songId?: string; voicePart?: string; isPrimary?: boolean }) {
    const response = await this.client.post('/songs/upload/complete', data);
    return response.data;
  }

  // Global catalogue
  async searchGlobalSongs(query: string, limit = 20) {
    const response = await this.client.get('/songs/global/search', { params: { q: query, limit } });
    return response.data;
  }

  async importGlobalSong(globalSongId: string, overrideFields?: any) {
    const response = await this.client.post('/songs/global/import', { globalSongId, overrideFields });
    return response.data;
  }

  // RBAC endpoints
  async listPermissionGroups() {
    const response = await this.client.get('/rbac/groups');
    return response.data;
  }

  async createPermissionGroup(data: { name: string; description?: string; grants?: any[] }) {
    const response = await this.client.post('/rbac/groups', data);
    return response.data;
  }

  async getPermissionGroup(groupId: string) {
    const response = await this.client.get(`/rbac/groups/${groupId}`);
    return response.data;
  }

  async updatePermissionGroup(groupId: string, data: { name?: string; description?: string }) {
    const response = await this.client.patch(`/rbac/groups/${groupId}`, data);
    return response.data;
  }

  async deletePermissionGroup(groupId: string) {
    const response = await this.client.delete(`/rbac/groups/${groupId}`);
    return response.data;
  }

  async grantPermission(groupId: string, area: string, action: string) {
    const response = await this.client.post(`/rbac/groups/${groupId}/grants`, { area, action });
    return response.data;
  }

  async revokePermission(groupId: string, area: string, action: string) {
    const response = await this.client.delete(`/rbac/groups/${groupId}/grants`, { data: { area, action } });
    return response.data;
  }

  async assignGroupMember(groupId: string, userId: string) {
    const response = await this.client.post(`/rbac/groups/${groupId}/members`, { userId });
    return response.data;
  }

  async removeGroupMember(groupId: string, userId: string) {
    const response = await this.client.delete(`/rbac/groups/${groupId}/members/${userId}`);
    return response.data;
  }

  async getMyPermissions() {
    const response = await this.client.get('/rbac/my-permissions');
    return response.data;
  }

  async checkPermission(area: string, action: string) {
    const response = await this.client.post('/rbac/check-permission', { area, action });
    return response.data;
  }

  async getAuditLog(limit = 100, offset = 0) {
    const response = await this.client.get('/rbac/audit-log', { params: { limit, offset } });
    return response.data;
  }

  async verifyAuditLog() {
    const response = await this.client.get('/rbac/audit-log/verify');
    return response.data;
  }

  // File upload to S3-compatible storage
  async uploadFile(presignedUrl: string, file: { uri: string; name: string; type: string }, onProgress?: (progress: number) => void) {
    const formData = new FormData();
    formData.append('file', {
      uri: file.uri,
      name: file.name,
      type: file.type,
    } as any);

    return axios.put(presignedUrl, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      onUploadProgress: (progressEvent) => {
        if (onProgress && progressEvent.total) {
          onProgress(Math.round((progressEvent.loaded * 100) / progressEvent.total));
        }
      },
    });
  }
}

export const api = new ApiClient();
export default api;