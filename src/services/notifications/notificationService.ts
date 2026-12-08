import type { AppNotification } from '@/domain/entities';

export type NotificationListener = (notifications: AppNotification[]) => void;

export interface NotificationSubscriptionAdapter {
  subscribe(recipientId: string, listener: NotificationListener): () => void;
  publish(notifications: AppNotification[]): void;
}

class LocalNotificationBus implements NotificationSubscriptionAdapter {
  private listeners = new Map<string, Set<NotificationListener>>();

  subscribe(recipientId: string, listener: NotificationListener): () => void {
    const set = this.listeners.get(recipientId) ?? new Set<NotificationListener>();
    set.add(listener);
    this.listeners.set(recipientId, set);
    return () => {
      const current = this.listeners.get(recipientId);
      if (current) {
        current.delete(listener);
        if (current.size === 0) {
          this.listeners.delete(recipientId);
        }
      }
    };
  }

  publish(notifications: AppNotification[]): void {
    const byRecipient = new Map<string, AppNotification[]>();
    for (const n of notifications) {
      const arr = byRecipient.get(n.recipientId) ?? [];
      arr.push(n);
      byRecipient.set(n.recipientId, arr);
    }

    for (const [recipientId, items] of byRecipient.entries()) {
      const set = this.listeners.get(recipientId);
      if (set) {
        for (const fn of set) {
          fn(items);
        }
      }
    }
  }
}

export const localNotificationBus = new LocalNotificationBus();
