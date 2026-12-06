import { create } from 'zustand';
import { persist } from 'zustand/middleware';
interface Preferences {
  fontSize: number;
  setFontSize: (size: number) => void;
}
const clamp = (size: number) =>
  Number.isFinite(size) ? Math.min(28, Math.max(16, Math.round(size))) : 19;
export const usePreferences = create<Preferences>()(
  persist(
    (set) => ({
      fontSize: 19,
      setFontSize: (size) => set({ fontSize: clamp(size) }),
    }),
    {
      name: 'easyreading-reader',
      partialize: ({ fontSize }) => ({ fontSize }),
      merge: (persisted, current) => {
        const value = persisted as Partial<Preferences> | undefined;
        return {
          ...current,
          fontSize: clamp(value?.fontSize ?? 19),
        };
      },
    },
  ),
);
