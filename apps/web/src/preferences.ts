import { create } from 'zustand';
import { persist } from 'zustand/middleware';
interface Preferences {
  fontSize: number;
  theme: 'light' | 'dark';
  setFontSize: (size: number) => void;
  setTheme: (theme: 'light' | 'dark') => void;
}
const clamp = (size: number) =>
  Number.isFinite(size) ? Math.min(28, Math.max(16, Math.round(size))) : 20;
export const usePreferences = create<Preferences>()(
  persist(
    (set) => ({
      fontSize: 20,
      theme: 'light',
      setFontSize: (size) => set({ fontSize: clamp(size) }),
      setTheme: (theme) => set({ theme }),
    }),
    {
      name: 'easyreading-reader',
      partialize: ({ fontSize, theme }) => ({ fontSize, theme }),
      merge: (persisted, current) => {
        const value = persisted as Partial<Preferences> | undefined;
        return {
          ...current,
          fontSize: clamp(value?.fontSize ?? 20),
          theme: value?.theme === 'dark' ? 'dark' : 'light',
        };
      },
    },
  ),
);
