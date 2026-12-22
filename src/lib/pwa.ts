import { useSyncExternalStore } from "react";

interface InstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

export type InstallState = "installed" | "available" | "ios" | "manual";

let deferred: InstallPromptEvent | null = null;
let installed =
  window.matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  deferred = e as InstallPromptEvent;
  emit();
});
window.addEventListener("appinstalled", () => {
  deferred = null;
  installed = true;
  emit();
});

function installState(): InstallState {
  if (installed) return "installed";
  if (deferred) return "available";
  if (/iphone|ipad|ipod/i.test(navigator.userAgent)) return "ios";
  return "manual";
}

export const useInstall = () =>
  useSyncExternalStore((l) => {
    listeners.add(l);
    return () => {
      listeners.delete(l);
    };
  }, installState);

export async function promptInstall() {
  if (!deferred) return;
  await deferred.prompt();
  await deferred.userChoice;
  deferred = null;
  emit();
}

export function registerServiceWorker() {
  if (!import.meta.env.PROD || !("serviceWorker" in navigator)) return;
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(() => {
      /* offline support unavailable on this host */
    });
  });
}

export const notificationsSupported = () => "Notification" in window;

export async function requestNotifications(): Promise<boolean> {
  if (!notificationsSupported()) return false;
  const result = Notification.permission === "default" ? await Notification.requestPermission() : Notification.permission;
  return result === "granted";
}

export async function notify(title: string, body: string, tag: string) {
  if (!notificationsSupported() || Notification.permission !== "granted") return;
  const options = { body, tag, icon: "./icons/icon-192.png" };
  try {
    const reg = await navigator.serviceWorker?.getRegistration();
    if (reg) await reg.showNotification(title, options);
    else new Notification(title, options);
  } catch {
    /* some browsers only allow service-worker notifications */
  }
}
