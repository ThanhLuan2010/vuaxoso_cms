import { create } from 'zustand';
import api from '../services/api';

const MASTER_ADMIN_PHONES = ['0955816728', 'admin'];

const isMasterAdminUser = (user: any): boolean => {
  if (!user) return false;
  if (user.name === 'Admin Master' || user.isMasterAdmin || MASTER_ADMIN_PHONES.includes(user.phone)) {
    return true;
  }
  if (user.role === 'admin' && (!user.permissions?.tabs || Object.keys(user.permissions.tabs).length === 0)) {
    return true;
  }
  return false;
};

const savedUserStr = localStorage.getItem('adminUser');
let initialUser = null;
try {
  if (savedUserStr) {
    initialUser = JSON.parse(savedUserStr);
    if (isMasterAdminUser(initialUser)) {
      initialUser.isMasterAdmin = true;
    }
  }
} catch (e) {
  initialUser = null;
}

interface AuthState {
  user: any;
  token: string | null;
  login: (phone: string, password: string) => Promise<{ success: boolean; message?: string, code?: string }>;
  logout: () => void;
  fetchProfile: () => Promise<void>;
  hasPermission: (tab: string, action?: 'view' | 'create' | 'update' | 'delete') => boolean;
  canViewField: (field: string) => boolean;
  isMasterAdmin: () => boolean;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  user: initialUser,
  token: localStorage.getItem('adminToken'),

  login: async (phone, password) => {
    try {
      const { data } = await api.post('/auth/login', { phone, password });
      if (data.role !== 'admin' && data.role !== 'staff') {
        return { success: false, message: 'Bạn không có quyền truy cập.' };
      }
      const isMaster = isMasterAdminUser(data);
      const userToStore = { ...data, isMasterAdmin: isMaster };
      localStorage.setItem('adminToken', data.token);
      localStorage.setItem('adminUser', JSON.stringify(userToStore));
      set({ user: userToStore, token: data.token });
      return { success: true };
    } catch (error: any) {
      return { 
        success: false, 
        message: error.response?.data?.message || 'Đăng nhập thất bại',
        code: error.response?.data?.code 
      };
    }
  },

  logout: () => {
    localStorage.removeItem('adminToken');
    localStorage.removeItem('adminUser');
    set({ user: null, token: null });
  },

  fetchProfile: async () => {
    try {
      const { data } = await api.get('/auth/profile');
      if (data) {
        const current = get().user;
        const isMaster = !!(current?.isMasterAdmin || isMasterAdminUser(data));
        const userToStore = { ...data, isMasterAdmin: isMaster };
        localStorage.setItem('adminUser', JSON.stringify(userToStore));
        set({ user: userToStore });
      }
    } catch (err) {
      console.error('Failed to fetch admin profile', err);
    }
  },

  isMasterAdmin: () => isMasterAdminUser(get().user),

  hasPermission: (tab: string, action: 'view' | 'create' | 'update' | 'delete' = 'view') => {
    const user = get().user;
    if (!user) return false;
    if (get().isMasterAdmin()) return true;

    const tabs = user.permissions?.tabs;
    if (!tabs || !tabs[tab]) return false;
    return !!tabs[tab][action];
  },

  canViewField: (field: string) => {
    const user = get().user;
    if (!user) return false;
    if (get().isMasterAdmin()) return true;

    const fields = user.permissions?.userFields;
    if (!fields) return false;
    return !!fields[field];
  }
}));

export default useAuthStore;

