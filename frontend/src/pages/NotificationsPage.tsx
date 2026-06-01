import { useEffect, useState } from 'react';
import { Box, Button, Card, CardContent, List, ListItem, ListItemText, Typography, Chip } from '@mui/material';
import api from '../api/client';
import type { Notification, Paginated } from '../types';

export default function NotificationsPage() {
  const [data, setData] = useState<Paginated<Notification> | null>(null);

  const fetch = () => api.get<Paginated<Notification>>('/notifications').then((r) => setData(r.data));
  useEffect(() => { fetch(); }, []);

  const markRead = async (id: string) => {
    await api.patch(`/notifications/${id}/read`);
    fetch();
  };

  const markAllRead = async () => {
    await api.post('/notifications/read-all');
    fetch();
  };

  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 3 }}>
        <Typography variant="h5" fontWeight={700}>Notifications</Typography>
        <Button variant="outlined" onClick={markAllRead}>Mark All Read</Button>
      </Box>
      <Card>
        <List>
          {data?.items.map((n) => (
            <ListItem key={n.id} sx={{ bgcolor: n.is_read ? 'transparent' : 'action.hover' }}>
              <ListItemText
                primary={<>{n.title} <Chip label={n.notification_type} size="small" sx={{ ml: 1 }} /></>}
                secondary={n.message}
              />
              {!n.is_read && <Button size="small" onClick={() => markRead(n.id)}>Mark Read</Button>}
            </ListItem>
          ))}
          {!data?.items.length && (
            <ListItem><ListItemText primary="No notifications" /></ListItem>
          )}
        </List>
      </Card>
    </Box>
  );
}
