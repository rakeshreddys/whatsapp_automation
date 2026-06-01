import { useEffect, useState } from 'react';
import { Box, Card, CardContent, TextField, Button, Typography, Table, TableBody, TableCell, TableHead, TableRow } from '@mui/material';
import api from '../api/client';

interface Setting { key: string; value: string; description?: string }

export default function SettingsPage() {
  const [settings, setSettings] = useState<Setting[]>([]);
  const [editKey, setEditKey] = useState('');
  const [editValue, setEditValue] = useState('');

  useEffect(() => {
    api.get<Setting[]>('/settings').then((r) => setSettings(r.data));
  }, []);

  const save = async () => {
    await api.put(`/settings/${editKey}`, { value: editValue });
    setEditKey('');
    const { data } = await api.get<Setting[]>('/settings');
    setSettings(data);
  };

  return (
    <Box>
      <Typography variant="h5" fontWeight={700} mb={3}>Settings</Typography>
      <Card sx={{ mb: 3 }}>
        <CardContent>
          <Typography variant="h6" mb={2}>Add / Update Setting</Typography>
          <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap' }}>
            <TextField label="Key" value={editKey} onChange={(e) => setEditKey(e.target.value)} />
            <TextField label="Value" value={editValue} onChange={(e) => setEditValue(e.target.value)} sx={{ flex: 1 }} />
            <Button variant="contained" onClick={save} disabled={!editKey}>Save</Button>
          </Box>
        </CardContent>
      </Card>
      <Card>
        <Table>
          <TableHead><TableRow><TableCell>Key</TableCell><TableCell>Value</TableCell><TableCell>Description</TableCell></TableRow></TableHead>
          <TableBody>
            {settings.map((s) => (
              <TableRow key={s.key}>
                <TableCell>{s.key}</TableCell>
                <TableCell>{s.value}</TableCell>
                <TableCell>{s.description || '-'}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>
    </Box>
  );
}
