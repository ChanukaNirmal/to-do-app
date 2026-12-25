export type PermissionState = NotificationPermission | "unsupported";

export function notificationPermission(): PermissionState {
  if (typeof window === "undefined" || !("Notification" in window)) return "unsupported";
  return Notification.permission;
}

export function notificationsSupported(): boolean {
  return typeof window !== "undefined" && "Notification" in window;
}

export async function requestNotificationPermission(): Promise<PermissionState> {
  if (!notificationsSupported()) return "unsupported";
  if (Notification.permission === "granted") return "granted";
  if (Notification.permission === "denied") return "denied";
  try {
    return await Notification.requestPermission();
  } catch {
    return Notification.permission;
  }
}

async function getRegistration(timeoutMs = 1500): Promise<ServiceWorkerRegistration | null> {
  if (!("serviceWorker" in navigator)) return null;
  try {
    const existing = await navigator.serviceWorker.getRegistration();
    if (existing) return existing;
    return await Promise.race([
      navigator.serviceWorker.ready,
      new Promise<null>((resolve) => window.setTimeout(() => resolve(null), timeoutMs)),
    ]);
  } catch {
    return null;
  }
}

export async function showBrowserNotification(
  title: string,
  body: string,
  tag: string,
  url = "/",
): Promise<boolean> {
  if (!notificationsSupported() || Notification.permission !== "granted") return false;
  const options: NotificationOptions & { vibrate?: number[] } = {
    body,
    icon: "/icons/icon-192.png",
    badge: "/icons/badge-72.png",
    tag,
    data: { url },
    vibrate: [90, 50, 90],
  };
  try {
    const reg = await getRegistration();
    if (reg) {
      await reg.showNotification(title, options);
      return true;
    }
  } catch {
    // fall through to Notification constructor where supported
  }
  try {
    new Notification(title, options);
    return true;
  } catch {
    return false;
  }
}

export async function sendTestNotification(): Promise<boolean> {
  return showBrowserNotification(
    "DailyWin මතක් කිරීම් සක්‍රීයයි! ✅",
    "වේලාවට වැඩත් Routine කොටසුත් මතක් කරගන්න DailyWin දැන් සූදානම්.",
    `dailywin-test-${Date.now()}`,
  );
}
