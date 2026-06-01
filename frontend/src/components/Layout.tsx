import { useState } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  AppBar, Box, Drawer, IconButton, List, ListItemButton, ListItemIcon,
  ListItemText, Toolbar, Typography, Menu, MenuItem, Divider, Tooltip,
  useTheme, Avatar,
} from '@mui/material';
import MenuIcon from '@mui/icons-material/Menu';
import DashboardIcon from '@mui/icons-material/Dashboard';
import PeopleIcon from '@mui/icons-material/People';
import UploadFileIcon from '@mui/icons-material/UploadFile';
import CampaignIcon from '@mui/icons-material/Campaign';
import LogoutIcon from '@mui/icons-material/Logout';
import AccountCircleIcon from '@mui/icons-material/AccountCircle';
import { useAuth } from '../contexts/AuthContext';

const DRAWER_WIDTH = 260;
const MINI_WIDTH = 64;

// Apollo HealthAxis brand navy
const APOLLO_NAVY = '#1d2b6b';
const APOLLO_NAV_SELECTED_BG = '#e8ecf7';
const APOLLO_NAV_SELECTED_COLOR = '#1d2b6b';

const navItems = [
  { path: '/', label: 'Dashboard', icon: <DashboardIcon /> },
  { path: '/customers', label: 'Customers', icon: <PeopleIcon /> },
  { path: '/upload', label: 'Upload', icon: <UploadFileIcon /> },
  { path: '/bulk-messages', label: 'Bulk Messages', icon: <CampaignIcon /> },
];

export default function Layout() {
  const [open, setOpen] = useState(true);
  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const theme = useTheme();

  const drawerWidth = open ? DRAWER_WIDTH : MINI_WIDTH;

  return (
    <Box sx={{ display: 'flex', minHeight: '100vh' }}>
      {/* ── AppBar ── */}
      <AppBar
        position="fixed"
        elevation={0}
        sx={{
          zIndex: theme.zIndex.drawer + 1,
          bgcolor: APOLLO_NAVY,
          borderBottom: '1px solid rgba(255,255,255,0.08)',
          transition: theme.transitions.create(['width', 'margin'], {
            easing: theme.transitions.easing.sharp,
            duration: open
              ? theme.transitions.duration.enteringScreen
              : theme.transitions.duration.leavingScreen,
          }),
        }}
      >
        <Toolbar sx={{ gap: 1.5 }}>
          <IconButton color="inherit" onClick={() => setOpen(!open)} edge="start">
            <MenuIcon />
          </IconButton>

          {/* Apollo logo + brand name */}
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, flexGrow: 1 }}>
            <img
              src="/apollo-logo.png"
              alt="Apollo HealthAxis"
              style={{ height: 34, objectFit: 'contain', filter: 'brightness(0) invert(1)' }}
            />
            <Box>
              <Typography variant="subtitle1" fontWeight={800} lineHeight={1.1} noWrap>
                Apollo HealthAxis
              </Typography>
              <Typography variant="caption" sx={{ opacity: 0.75, letterSpacing: 0.5 }} noWrap>
                Patient Follow-up Platform
              </Typography>
            </Box>
          </Box>

          {/* User menu */}
          <Tooltip title="Account">
            <IconButton color="inherit" onClick={(e) => setAnchorEl(e.currentTarget)} size="small">
              <Avatar sx={{ width: 32, height: 32, bgcolor: 'rgba(255,255,255,0.2)', fontSize: 14 }}>
                {user?.full_name?.charAt(0)?.toUpperCase() || <AccountCircleIcon fontSize="small" />}
              </Avatar>
            </IconButton>
          </Tooltip>

          <Menu
            anchorEl={anchorEl}
            open={Boolean(anchorEl)}
            onClose={() => setAnchorEl(null)}
            transformOrigin={{ horizontal: 'right', vertical: 'top' }}
            anchorOrigin={{ horizontal: 'right', vertical: 'bottom' }}
            PaperProps={{ sx: { mt: 1, minWidth: 220 } }}
          >
            <Box sx={{ px: 2, py: 1.5 }}>
              <Typography variant="subtitle2" fontWeight={700}>{user?.full_name}</Typography>
              <Typography variant="caption" color="text.secondary">{user?.email}</Typography>
              <Box mt={0.5}>
                <Typography variant="caption" sx={{
                  bgcolor: '#e8ecf7', color: APOLLO_NAVY, px: 1, py: 0.25, borderRadius: 1,
                  fontWeight: 600, textTransform: 'capitalize',
                }}>
                  {user?.role}
                </Typography>
              </Box>
            </Box>
            <Divider />
            <MenuItem onClick={() => { logout(); navigate('/login'); }} sx={{ gap: 1, color: 'error.main' }}>
              <LogoutIcon fontSize="small" /> Logout
            </MenuItem>
          </Menu>
        </Toolbar>
      </AppBar>

      {/* ── Mini sidebar drawer ── */}
      <Drawer
        variant="permanent"
        sx={{
          width: drawerWidth,
          flexShrink: 0,
          whiteSpace: 'nowrap',
          boxSizing: 'border-box',
          '& .MuiDrawer-paper': {
            width: drawerWidth,
            overflowX: 'hidden',
            boxSizing: 'border-box',
            mt: '64px',
            borderRight: '1px solid #e8ecf7',
            bgcolor: '#fafbff',
            transition: theme.transitions.create('width', {
              easing: theme.transitions.easing.sharp,
              duration: open
                ? theme.transitions.duration.enteringScreen
                : theme.transitions.duration.leavingScreen,
            }),
          },
        }}
      >
        <List sx={{ pt: 1.5 }}>
          {navItems.map((item) => {
            const isSelected = location.pathname === item.path;
            return (
              <Tooltip key={item.path} title={!open ? item.label : ''} placement="right" arrow>
                <ListItemButton
                  component={Link}
                  to={item.path}
                  selected={isSelected}
                  sx={{
                    minHeight: 48,
                    justifyContent: open ? 'initial' : 'center',
                    px: 2.5,
                    mx: 1,
                    borderRadius: 2,
                    mb: 0.5,
                    '&.Mui-selected': {
                      bgcolor: APOLLO_NAV_SELECTED_BG,
                      color: APOLLO_NAV_SELECTED_COLOR,
                      '& .MuiListItemIcon-root': { color: APOLLO_NAV_SELECTED_COLOR },
                      '&:hover': { bgcolor: APOLLO_NAV_SELECTED_BG },
                    },
                    '&:hover': { bgcolor: '#f0f3ff' },
                  }}
                >
                  <ListItemIcon
                    sx={{
                      minWidth: 0,
                      mr: open ? 2 : 'auto',
                      justifyContent: 'center',
                      color: isSelected ? APOLLO_NAV_SELECTED_COLOR : 'text.secondary',
                    }}
                  >
                    {item.icon}
                  </ListItemIcon>
                  {open && (
                    <ListItemText
                      primary={item.label}
                      primaryTypographyProps={{
                        fontSize: 14,
                        fontWeight: isSelected ? 700 : 500,
                        color: isSelected ? APOLLO_NAV_SELECTED_COLOR : 'text.primary',
                      }}
                    />
                  )}
                </ListItemButton>
              </Tooltip>
            );
          })}
        </List>

        {/* Bottom branding when expanded */}
        {open && (
          <Box sx={{ position: 'absolute', bottom: 16, left: 0, right: 0, px: 2.5 }}>
            <Typography variant="caption" color="text.disabled" fontSize={10}>
              © 2025 Apollo HealthAxis
            </Typography>
          </Box>
        )}
      </Drawer>

      {/* ── Main content ── */}
      <Box
        component="main"
        sx={{
          flexGrow: 1,
          p: 3,
          mt: 8,
          minWidth: 0,
          overflow: 'hidden',
          transition: theme.transitions.create('margin', {
            easing: theme.transitions.easing.sharp,
            duration: open
              ? theme.transitions.duration.enteringScreen
              : theme.transitions.duration.leavingScreen,
          }),
        }}
      >
        <Outlet />
      </Box>
    </Box>
  );
}
