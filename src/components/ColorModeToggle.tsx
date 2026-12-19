'use client';

import { useColorScheme } from '@mui/material/styles';
import IconButton from '@mui/material/IconButton';
import Tooltip from '@mui/material/Tooltip';
import BrightnessAutoOutlinedIcon from '@mui/icons-material/BrightnessAutoOutlined';
import DarkModeOutlinedIcon from '@mui/icons-material/DarkModeOutlined';
import LightModeOutlinedIcon from '@mui/icons-material/LightModeOutlined';

type Mode = 'light' | 'dark' | 'system';

const NEXT: Record<Mode, Mode> = { system: 'light', light: 'dark', dark: 'system' };
const LABEL: Record<Mode, string> = { system: 'System', light: 'Light', dark: 'Dark' };

/** Cycles system, light and dark. The choice is stored by MUI in localStorage. */
export default function ColorModeToggle() {
  const { mode, setMode } = useColorScheme();
  const current: Mode = mode ?? 'system';
  const Icon = current === 'light' ? LightModeOutlinedIcon : current === 'dark' ? DarkModeOutlinedIcon : BrightnessAutoOutlinedIcon;

  return (
    <Tooltip title={`Theme: ${LABEL[current]}`}>
      <IconButton
        color="inherit"
        aria-label={`Theme: ${LABEL[current]}. Switch to ${LABEL[NEXT[current]]}`}
        onClick={() => setMode(NEXT[current])}
      >
        <Icon />
      </IconButton>
    </Tooltip>
  );
}
