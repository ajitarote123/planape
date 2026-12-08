import axios, { type InternalAxiosRequestConfig } from 'axios';
import { firebaseAuth } from './firebase';

const baseURL = import.meta.env.VITE_API_BASE_URL || '/api/v1';

export const api = axios.create({
  baseURL,
  headers: {
    Accept: 'application/json',
    'Content-Type': 'application/json',
  },
  timeout: 15000,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('planape_sanctum_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

interface RetryableConfig extends InternalAxiosRequestConfig {
  _retried?: boolean;
}

let refreshPromise: Promise<string | null> | null = null;

async function refreshSanctumFromFirebase(): Promise<string | null> {
  if (refreshPromise) return refreshPromise;

  refreshPromise = (async () => {
    try {
      const fbUser = firebaseAuth.currentUser;
      if (!fbUser) return null;

      const idToken = await fbUser.getIdToken(true);
      const res = await axios.post(`${baseURL}/auth/firebase`, { id_token: idToken });
      const token = (res.data as { token?: string })?.token;
      if (token) {
        localStorage.setItem('planape_sanctum_token', token);
        return token;
      }
      return null;
    } catch {
      return null;
    } finally {
      refreshPromise = null;
    }
  })();

  return refreshPromise;
}

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const config = error?.config as RetryableConfig | undefined;
    if (
      error?.response?.status === 401 &&
      config &&
      !config._retried &&
      !config.url?.includes('/auth/firebase')
    ) {
      config._retried = true;
      const freshToken = await refreshSanctumFromFirebase();
      if (freshToken) {
        config.headers.Authorization = `Bearer ${freshToken}`;
        return api(config);
      }
      localStorage.removeItem('planape_sanctum_token');
    }

    return Promise.reject(error);
  },
);
