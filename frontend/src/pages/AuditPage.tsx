import { useEffect, useState } from 'react';
import { Box, Paper, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Typography, Pagination } from '@mui/material';
import api from '../api/client';
import { formatDateTimeIST } from '../utils/formatIST';

interface AuditLog {
  id: string;
  action: string;
  resource_type: string;
  resource_id?: string;
  ip_address?: string;
  created_at: string;
}

interface Paginated<T> { items: T[]; total: number; pages: number }

export default function AuditPage() {
  const [data, setData] = useState<Paginated<AuditLog> | null>(null);
  const [page, setPage] = useState(1);

  useEffect(() => {
    api.get<Paginated<AuditLog>>('/audit', { params: { page } }).then((r) => setData(r.data));
  }, [page]);

  return (
    <Box>
      <Typography variant="h5" fontWeight={700} mb={3}>Audit Logs</Typography>
      <TableContainer component={Paper}>
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>Time</TableCell>
              <TableCell>Action</TableCell>
              <TableCell>Resource</TableCell>
              <TableCell>IP</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {data?.items.map((log) => (
              <TableRow key={log.id}>
                <TableCell>{formatDateTimeIST(log.created_at)}</TableCell>
                <TableCell>{log.action}</TableCell>
                <TableCell>{log.resource_type} / {log.resource_id || '-'}</TableCell>
                <TableCell>{log.ip_address || '-'}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
      {data && data.pages > 1 && <Pagination count={data.pages} page={page} onChange={(_, p) => setPage(p)} sx={{ mt: 2 }} />}
    </Box>
  );
}
