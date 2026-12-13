import { create } from 'zustand';

export interface AppNotification {
  id: string;
  title: string;
  body: string;
  kind: 'reminder' | 'streak' | 'unlock' | 'social' | 'budget' | 'info';
  read: boolean;
  createdAt: string;
  actionRoute?: string;
}

interface NotificationState {
  items: AppNotification[];
  pushPermission: NotificationPermission | 'unsupported';
  fcmRegistered: boolean;
  pushNotification: (item: Omit<AppNotification, 'id' | 'read' | 'createdAt'>) => void;
  markRead: (id: string) => void;
  markAllRead: () => void;
  clearAll: () => void;
  setPushPermission: (permission: NotificationPermission | 'unsupported') => void;
  setFcmRegistered: (registered: boolean) => void;
}

function getInitialPermission(): NotificationPermission | 'unsupported' {
  if (typeof window === 'undefined' || typeof Notification === 'undefined') {
    return 'unsupported';
  }
  return Notification.permission;
}

export const useNotificationStore = create<NotificationState>((set) => ({
  items: [],
  pushPermission: getInitialPermission(),
  fcmRegistered: false,

  pushNotification: (item) =>
    set((state) => ({
      items: [
        {
          ...item,
          id: crypto.randomUUID(),
          read: false,
          createdAt: new Date().toISOString(),
        },
        ...state.items,
      ].slice(0, 40),
    })),

  markRead: (id) =>
    set((state) => ({
      items: state.items.map((n) => (n.id === id ? { ...n, read: true } : n)),
    })),

  markAllRead: () =>
    set((state) => ({
      items: state.items.map((n) => ({ ...n, read: true })),
    })),

  clearAll: () => set({ items: [] }),

  setPushPermission: (pushPermission) => set({ pushPermission }),

  setFcmRegistered: (fcmRegistered) => set({ fcmRegistered }),
}));
