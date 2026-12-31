import { useState } from 'react';
import { useTheme } from '../context/ThemeContext';
import Icon from './Icon';
import { Menu, Modal } from './ui';

export function ThemeDialog({ open, onClose }) {
  const { themeMode, changeTheme, themes, dark, toggleDark, snowEnabled, toggleSnow } = useTheme();
  return (
    <Modal open={open} onClose={onClose} title="Giao diện">
      <fieldset>
        <legend className="mb-2 text-sm font-semibold">Màu</legend>
        <div className="grid grid-cols-2 gap-2">
          {themes.map((theme) => (
            <button
              key={theme.id}
              type="button"
              aria-pressed={themeMode === theme.id}
              onClick={() => changeTheme(theme.id)}
              className="chip !min-h-[3.5rem] !justify-start"
            >
              <span className="h-6 w-6 shrink-0 rounded-full" style={{ background: theme.primary }} />
              <span className="min-w-0 text-left">
                <span className="block">{theme.name}</span>
                <span data-cut className="block text-xs font-normal soft">{theme.desc}</span>
              </span>
            </button>
          ))}
        </div>
      </fieldset>
      <div className="mt-5 grid gap-1">
        <label className="!flex min-h-11 items-center justify-between">
          <span>Nền tối</span>
          <input type="checkbox" role="switch" checked={dark} onChange={toggleDark} />
        </label>
        {themeMode === 'noel' && (
          <label className="!flex min-h-11 items-center justify-between">
            <span>Tuyết rơi</span>
            <input type="checkbox" role="switch" checked={snowEnabled} onChange={toggleSnow} />
          </label>
        )}
      </div>
    </Modal>
  );
}

export default function ThemeSelector() {
  const { dark, toggleDark } = useTheme();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Menu
        label="Giao diện"
        icon={dark ? 'moon' : 'sun'}
        items={[
          { label: dark ? 'Dùng nền sáng' : 'Dùng nền tối', icon: dark ? 'sun' : 'moon', onClick: toggleDark },
          { label: 'Chọn màu', icon: 'palette', onClick: () => setOpen(true) },
        ]}
      />
      <ThemeDialog open={open} onClose={() => setOpen(false)} />
    </>
  );
}
