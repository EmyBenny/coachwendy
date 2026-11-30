import { useCallback, useEffect, useState } from 'react';
import { InAppNotification } from '../types/coach';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export function usePWAInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIOS, setIsIOS] = useState(false);

  useEffect(() => {
    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    setIsInstalled(isStandalone);

    const userAgent = window.navigator.userAgent.toLowerCase();
    setIsIOS(/iphone|ipad|ipod/.test(userAgent));

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const install = async () => {
    if (!deferredPrompt) return false;
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setIsInstalled(true);
      setDeferredPrompt(null);
      return true;
    }
    return false;
  };

  return {
    isInstallable: !!deferredPrompt,
    isInstalled,
    isIOS,
    install,
  };
}

export function useOnlineStatus() {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  return isOnline;
}

export function usePushNotifications(
  enabled: boolean,
  morningTime: string,
  eveningTime: string
) {
  const [permission, setPermission] = useState<NotificationPermission>(
    typeof Notification !== 'undefined' ? Notification.permission : 'default'
  );
  const [inAppAlerts, setInAppAlerts] = useState<InAppNotification[]>([]);

  const pushAlert = useCallback(async (title: string, body: string) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const timestamp = new Date().toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    });

    setInAppAlerts((prev) => [{ id, title, body, timestamp }, ...prev].slice(0, 4));

    if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
      try {
        if ('serviceWorker' in navigator) {
          const reg = await navigator.serviceWorker.getRegistration();
          if (reg) {
            await reg.showNotification(title, {
              body,
              icon: '/pwa-192x192.png',
              badge: '/pwa-192x192.png',
              tag: 'coach-wendy-reminder',
            });
            return;
          }
        }
        new Notification(title, {
          body,
          icon: '/pwa-192x192.png',
        });
      } catch {
        // In-app alert already shown as fallback
      }
    }
  }, []);

  const dismissAlert = useCallback((id: string) => {
    setInAppAlerts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const requestPushPermission = useCallback(async (): Promise<NotificationPermission> => {
    if (typeof Notification === 'undefined') {
      return 'denied';
    }
    const result = await Notification.requestPermission();
    setPermission(result);
    if (result === 'granted') {
      await pushAlert(
        'Coach Wendy Reminders Active',
        `Daily alerts set for ${morningTime} morning check-in and ${eveningTime} goal review.`
      );
    }
    return result;
  }, [eveningTime, morningTime, pushAlert]);

  // Check every 30s if current local HH:MM matches the user's scheduled reminder times
  useEffect(() => {
    if (!enabled) return;
    let lastSentMinute = '';

    const checkSchedule = () => {
      const now = new Date();
      const hh = String(now.getHours()).padStart(2, '0');
      const mm = String(now.getMinutes()).padStart(2, '0');
      const currentHHMM = `${hh}:${mm}`;

      if (currentHHMM === lastSentMinute) return;

      if (currentHHMM === morningTime) {
        lastSentMinute = currentHHMM;
        void pushAlert(
          'Morning Check-In · Coach Wendy',
          'Log your morning weight, hydrate with 500 ml water, and review today’s meal plan.'
        );
      } else if (currentHHMM === eveningTime) {
        lastSentMinute = currentHHMM;
        void pushAlert(
          'Evening Goal Update · Coach Wendy',
          'Sync your steps, finish your workout check-in, and keep your community streak alive.'
        );
      }
    };

    const timer = window.setInterval(checkSchedule, 30000);
    return () => window.clearInterval(timer);
  }, [enabled, morningTime, eveningTime, pushAlert]);

  return {
    permission,
    inAppAlerts,
    pushAlert,
    dismissAlert,
    requestPushPermission,
  };
}
