// Слой платформы: всё, что зависит от устройства, живёт здесь.
// Экраны обращаются только к этим функциям. Для Android/iOS (Capacitor) позже
// добавится своя реализация, а экраны менять не придётся.

export interface KeyValueStorage {
  get(key: string): string | null
  set(key: string, value: string): void
  remove(key: string): void
}

export interface Haptics {
  tap(): void
  success(): void
}

export interface FileSaver {
  save(filename: string, content: string, mime: string): void
}

/** Интерфейсы, которые реализуются на следующих этапах (push — этап 2, календарь — этап 2). */
export interface PushNotifications {
  isSupported(): boolean
  requestPermission(): Promise<'granted' | 'denied' | 'default'>
}

export interface Platform {
  name: 'web' | 'ios' | 'android'
  isStandalone(): boolean
  isIOS(): boolean
  storage: KeyValueStorage
  haptics: Haptics
  files: FileSaver
  push: PushNotifications
}

const memory = new Map<string, string>()

const webStorage: KeyValueStorage = {
  get(key) {
    try {
      return localStorage.getItem(key)
    } catch {
      return memory.get(key) ?? null
    }
  },
  set(key, value) {
    try {
      localStorage.setItem(key, value)
    } catch {
      memory.set(key, value)
    }
  },
  remove(key) {
    try {
      localStorage.removeItem(key)
    } catch {
      memory.delete(key)
    }
  },
}

const vibrate = (pattern: number | number[]) => {
  try {
    navigator.vibrate?.(pattern)
  } catch {
    /* iOS Safari не поддерживает вибрацию из веба — молча пропускаем */
  }
}

export const platform: Platform = {
  name: 'web',
  isStandalone: () =>
    typeof window !== 'undefined' &&
    (window.matchMedia?.('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true),
  isIOS: () => typeof navigator !== 'undefined' && /iPad|iPhone|iPod/.test(navigator.userAgent),
  storage: webStorage,
  haptics: { tap: () => vibrate(8), success: () => vibrate([10, 40, 10]) },
  files: {
    save(filename, content, mime) {
      const blob = new Blob([content], { type: mime })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = filename
      document.body.appendChild(a)
      a.click()
      a.remove()
      setTimeout(() => URL.revokeObjectURL(url), 1000)
    },
  },
  push: {
    isSupported: () => typeof window !== 'undefined' && 'Notification' in window && 'serviceWorker' in navigator,
    requestPermission: async () => (typeof Notification === 'undefined' ? 'denied' : Notification.requestPermission()),
  },
}
