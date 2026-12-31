import { createContext, useContext, useEffect, useState } from 'react';
import { apiUrl } from '../lib/api';

const ThemeContext = createContext(null);

export const THEMES = [
  {
    id: 'noel',
    name: '🎄 Giáng Sinh Mùa Đông',
    tag: 'Noel 2026',
    primary: '#DC2626',
    bg: '#fcfaf7',
    desc: 'Không khí lễ hội Giáng Sinh ấm áp, tuyết rơi & săn quà mùa đông',
  },
  {
    id: 'emerald',
    name: 'Xanh Lục',
    tag: 'Emerald',
    primary: '#10B981',
    bg: '#f6f8f4',
    desc: 'Bản sắc CashZone thanh lịch & uy tín',
  },
  {
    id: 'sapphire',
    name: 'Xanh Lam',
    tag: 'Sapphire',
    primary: '#2563EB',
    bg: '#f4f7fb',
    desc: 'Hiện đại, công nghệ sắc nét & tin cậy',
  },
  {
    id: 'sunset',
    name: 'Cam Săn Deal',
    tag: 'Orange',
    primary: '#EA580C',
    bg: '#fff9f5',
    desc: 'Năng động, rực rỡ, đậm chất mua sắm',
  },
];

const VALID_IDS = THEMES.map((t) => t.id);

export function ThemeProvider({ children }) {
  const [themeMode, setThemeMode] = useState(() => {
    const saved = localStorage.getItem('theme_mode_noel_v1');
    return VALID_IDS.includes(saved) ? saved : 'noel';
  });

  const [isDark, setIsDark] = useState(() => {
    const saved = localStorage.getItem('theme_dark');
    return saved === 'true';
  });

  const [snowEnabled, setSnowEnabled] = useState(() => {
    const saved = localStorage.getItem('theme_snow_enabled');
    return saved !== 'false';
  });

  // Sync global default theme from Admin Settings (/api/public/config)
  useEffect(() => {
    fetch(apiUrl('/api/public/config'))
      .then((r) => (r.ok ? r.json() : null))
      .then((cfg) => {
        if (!cfg) return;
        const rawAdminTheme = String(cfg.themeColor || '').trim().toLowerCase();
        // Map legacy hex or theme ID to valid theme ID
        let serverTheme = null;
        if (VALID_IDS.includes(rawAdminTheme)) {
          serverTheme = rawAdminTheme;
        } else if (rawAdminTheme === '#10b981') {
          serverTheme = 'emerald';
        } else if (rawAdminTheme === '#2563eb') {
          serverTheme = 'sapphire';
        } else if (rawAdminTheme === '#ea580c' || rawAdminTheme === '#ee4d2d') {
          serverTheme = 'noel';
        }

        if (serverTheme) {
          const prevAdminSynced = localStorage.getItem('admin_synced_theme');
          const userOverrode = localStorage.getItem('user_custom_theme');
          // Apply if Admin just changed the global default theme OR user hasn't manually picked a personal theme
          if (prevAdminSynced !== serverTheme || !userOverrode) {
            setThemeMode(serverTheme);
            localStorage.setItem('admin_synced_theme', serverTheme);
            localStorage.removeItem('user_custom_theme');
          }
        }

        if (cfg.defaultTheme === 'dark' || cfg.defaultTheme === 'light') {
          const prevDarkSynced = localStorage.getItem('admin_synced_dark');
          if (prevDarkSynced !== cfg.defaultTheme) {
            setIsDark(cfg.defaultTheme === 'dark');
            localStorage.setItem('admin_synced_dark', cfg.defaultTheme);
          }
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    const root = document.documentElement;

    // Remove all old/legacy theme classes
    ['noel', 'emerald', 'sapphire', 'sunset', 'amethyst', 'latte', 'midnight', 'beige', 'sage'].forEach((id) => {
      root.classList.remove(`theme-${id}`);
    });

    // Add current theme class
    root.classList.add(`theme-${themeMode}`);

    // Apply dark class
    if (isDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }

    localStorage.setItem('theme_mode_noel_v1', themeMode);
    localStorage.setItem('theme_mode', themeMode);
    localStorage.setItem('theme_dark', isDark ? 'true' : 'false');
    localStorage.setItem('theme', isDark ? 'dark' : 'light');
  }, [themeMode, isDark]);

  useEffect(() => {
    localStorage.setItem('theme_snow_enabled', snowEnabled ? 'true' : 'false');
  }, [snowEnabled]);

  function changeTheme(mode, isAdminGlobal = false) {
    if (VALID_IDS.includes(mode)) {
      setThemeMode(mode);
      if (isAdminGlobal) {
        localStorage.setItem('admin_synced_theme', mode);
        localStorage.removeItem('user_custom_theme');
      } else {
        localStorage.setItem('user_custom_theme', mode);
      }
    }
  }

  function toggleDark() {
    setIsDark((prev) => !prev);
  }

  function toggleSnow() {
    setSnowEnabled((prev) => !prev);
  }

  return (
    <ThemeContext.Provider
      value={{
        dark: isDark,
        isDark,
        themeMode,
        changeTheme,
        toggleDark,
        toggle: toggleDark,
        snowEnabled,
        toggleSnow,
        themes: THEMES,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    return {
      dark: false,
      isDark: false,
      themeMode: 'noel',
      changeTheme: () => {},
      toggleDark: () => {},
      toggle: () => {},
      snowEnabled: true,
      toggleSnow: () => {},
      themes: THEMES,
    };
  }
  return ctx;
}
