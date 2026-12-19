'use client';

import Link from 'next/link';
import { AppBar, Box, Button, Chip, IconButton, Toolbar, Tooltip, Typography } from '@mui/material';
import SettingsOutlinedIcon from '@mui/icons-material/SettingsOutlined';
import { useAuth } from '@/context/AuthContext';
import ColorModeToggle from './ColorModeToggle';

/** Top bar shared by the dashboard and the settings page. */
export default function AppHeader() {
  const { user, logout } = useAuth();

  return (
    <AppBar position="sticky" elevation={0} color="primary">
      <Toolbar sx={{ gap: 1.5, flexWrap: 'wrap' }}>
        <Typography variant="h6" component="h1" sx={{ flexGrow: 1, minWidth: 0 }}>
          <Link href="/" style={{ color: 'inherit', textDecoration: 'none' }}>
            Freelance Dashboard
          </Link>
        </Typography>
        {user && (
          <Chip label={`${user.name} · ${user.role}`} size="small" sx={{ color: 'inherit', borderColor: 'currentColor' }} variant="outlined" />
        )}
        <Tooltip title="AI settings and usage">
          <IconButton component={Link} href="/settings" color="inherit" aria-label="AI settings and usage">
            <SettingsOutlinedIcon />
          </IconButton>
        </Tooltip>
        <ColorModeToggle />
        <Box>
          <Button color="inherit" onClick={logout}>
            Log out
          </Button>
        </Box>
      </Toolbar>
    </AppBar>
  );
}
