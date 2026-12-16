// Цвета зон: персиковый, лаймовый, голубой + запасные спокойные цвета.
export const ZONE_COLORS = ['#F6B48F', '#B9DC6A', '#8CC4EE', '#C9A7EB', '#F2D16B', '#8FD5C4', '#F0A3B5', '#BDB6AA']

export const DEFAULT_ZONES = [
  { name: 'Семья', color: '#F6B48F' },
  { name: 'Спорт', color: '#B9DC6A' },
  { name: 'Работа', color: '#8CC4EE' },
]

export const newId = (): string =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
        const r = (Math.random() * 16) | 0
        return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16)
      })
