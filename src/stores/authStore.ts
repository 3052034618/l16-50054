import { create } from 'zustand';
import api from '../utils/api';
import type { User } from '../../shared/types.js';

interface AuthState {
  token: string | null;
  user: User | null;
  login: (username: string, password: string, role: 'REVIEWER' | 'ADMIN') => Promise<void>;
  logout: () => Promise<void>;
  init: () => Promise<void>;
  isAdmin: () => boolean;
  isReviewer: () => boolean;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  token: localStorage.getItem('auth_token'),
  user: null,

  login: async (username, password, role) => {
    const res = await api.login({ username, password, role });
    localStorage.setItem('auth_token', res.token);
    set({ token: res.token, user: res.user });
  },

  logout: async () => {
    try {
      await api.logout();
    } catch {}
    localStorage.removeItem('auth_token');
    set({ token: null, user: null });
  },

  init: async () => {
    const { token } = get();
    if (!token) return;
    try {
      const user = await api.me();
      set({ user });
    } catch {
      localStorage.removeItem('auth_token');
      set({ token: null });
    }
  },

  isAdmin: () => get().user?.role === 'ADMIN',
  isReviewer: () => get().user?.role === 'REVIEWER',
}));
