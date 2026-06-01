import { Box, Button, Card, CardContent, Typography, Stack } from '@mui/material';
import DownloadIcon from '@mui/icons-material/Download';

const API_BASE = import.meta.env.VITE_API_URL || '/api/v1';

function download(format: string) {
  const token = localStorage.getItem('access_token');
  const url = `${API_BASE}/reports/customers/${format}`;
  fetch(url, { headers: { Authorization: `Bearer ${token}` } })
    .then((r) => r.blob())
    .then((blob) => {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `customers_report.${format === 'excel' ? 'xlsx' : format}`;
      a.click();
    });
}

export default function ReportsPage() {
  return (
    <Box>
      <Typography variant="h5" fontWeight={700} mb={3}>Reports</Typography>
      <Card>
        <CardContent>
          <Typography mb={2}>Export customer follow-up data</Typography>
          <Stack direction="row" spacing={2}>
            <Button variant="contained" startIcon={<DownloadIcon />} onClick={() => download('excel')}>Excel</Button>
            <Button variant="outlined" startIcon={<DownloadIcon />} onClick={() => download('csv')}>CSV</Button>
            <Button variant="outlined" startIcon={<DownloadIcon />} onClick={() => download('pdf')}>PDF</Button>
          </Stack>
        </CardContent>
      </Card>
    </Box>
  );
}
