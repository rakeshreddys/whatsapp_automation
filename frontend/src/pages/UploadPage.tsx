import { useState } from 'react';
import {
  Alert, Box, Button, Card, CardContent, LinearProgress, Typography, Table, TableBody,
  TableCell, TableHead, TableRow,
} from '@mui/material';
import CloudUploadIcon from '@mui/icons-material/CloudUpload';
import DownloadIcon from '@mui/icons-material/Download';
import * as XLSX from 'xlsx';
import api from '../api/client';

export default function UploadPage() {
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<{ message: string; batch: { valid_rows: number; invalid_rows: number; errors?: { row: number; error: string }[] } } | null>(null);
  const [error, setError] = useState('');

  const handleUpload = async () => {
    if (!file) return;
    setLoading(true);
    setError('');
    setResult(null);
    const formData = new FormData();
    formData.append('file', file);
    try {
      const { data } = await api.post('/customers/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setResult(data);
      setFile(null);
    } catch (e: unknown) {
      const err = e as { response?: { data?: { detail?: string } } };
      setError(err.response?.data?.detail || 'Upload failed');
    } finally {
      setLoading(false);
    }
  };

  const handleDownloadTemplate = () => {
    const rows = [
      {
        name: 'John Smith',
        phone: '9876543210',
        email: 'john@example.com',
        age: 45,
        gender: 'Male',
        specialty: 'Cardiology',
        policy_number: 'POL001',
        follow_up_date: '2026-06-15',
        template_name: 'patient_followup',
        notes: 'Post-surgery follow-up',
      },
      {
        name: 'Priya Sharma',
        phone: '9123456789',
        email: 'priya@example.com',
        age: 32,
        gender: 'Female',
        specialty: 'Orthopedics',
        policy_number: 'POL002',
        follow_up_date: '2026-06-20',
        template_name: 'patient_followup',
        notes: '',
      },
      {
        name: 'Arun Kumar',
        phone: '9988776655',
        email: '',
        age: 58,
        gender: 'Male',
        specialty: 'Neurology',
        policy_number: '',
        follow_up_date: '2026-06-25',
        template_name: '',
        notes: 'Diabetic patient',
      },
    ];
    const ws = XLSX.utils.json_to_sheet(rows);
    // Set column widths for readability
    ws['!cols'] = [
      { wch: 18 }, // name
      { wch: 14 }, // phone
      { wch: 24 }, // email
      { wch: 6  }, // age
      { wch: 8  }, // gender
      { wch: 16 }, // specialty
      { wch: 12 }, // policy_number
      { wch: 14 }, // follow_up_date
      { wch: 20 }, // template_name
      { wch: 28 }, // notes
    ];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Patients');
    XLSX.writeFile(wb, 'apollo_healthaxis_upload_template.xlsx');
  };

  return (
    <Box>
      <Typography variant="h5" fontWeight={700} mb={3}>Upload Customers</Typography>
      <Card>
        <CardContent>
          <Typography color="text.secondary" mb={1}>
            Upload Excel (.xlsx) or CSV file with the columns below.
          </Typography>
          <Box component="ul" sx={{ pl: 2.5, mb: 2, color: 'text.secondary' }}>
            <Typography component="li" variant="body2">
              <strong>Required:</strong> name, phone
            </Typography>
            <Typography component="li" variant="body2">
              <strong>Optional:</strong> email, age, gender, specialty, policy_number, follow_up_date, template_name, notes
            </Typography>
            <Typography component="li" variant="body2" sx={{ fontSize: '0.8rem', mt: 0.5, color: 'text.disabled' }}>
              gender: Male / Female / Other &nbsp;·&nbsp; age: number (1–150) &nbsp;·&nbsp; follow_up_date: YYYY-MM-DD
            </Typography>
          </Box>

          {/* Download sample template */}
          <Button
            variant="outlined"
            startIcon={<DownloadIcon />}
            onClick={handleDownloadTemplate}
            sx={{ mb: 2, borderColor: '#1d2b6b', color: '#1d2b6b', '&:hover': { bgcolor: '#f0f2fa', borderColor: '#1d2b6b' } }}
          >
            Download Sample Template
          </Button>

          {/* File selector */}
          <Box>
            <Button variant="outlined" component="label" startIcon={<CloudUploadIcon />}>
              Select File
              <input type="file" hidden accept=".xlsx,.xls,.csv" onChange={(e) => setFile(e.target.files?.[0] || null)} />
            </Button>
          </Box>

          {file && <Typography sx={{ mt: 1 }}>Selected: {file.name}</Typography>}
          {loading && <LinearProgress sx={{ mt: 2 }} />}

          {/* Upload & Validate — explicit white text on navy */}
          <Button
            variant="contained"
            sx={{
              mt: 2,
              display: 'block',
              bgcolor: '#1d2b6b',
              color: '#ffffff',
              '&:hover': { bgcolor: '#16215a' },
              '&.Mui-disabled': { bgcolor: '#b0b8d4', color: '#ffffff' },
            }}
            disabled={!file || loading}
            onClick={handleUpload}
          >
            Upload & Validate
          </Button>

          {error && <Alert severity="error" sx={{ mt: 2 }}>{error}</Alert>}
          {result && (
            <Alert severity="success" sx={{ mt: 2 }}>
              {result.message} — Valid: {result.batch.valid_rows}, Invalid: {result.batch.invalid_rows}
            </Alert>
          )}
          {result?.batch.errors && result.batch.errors.length > 0 && (
            <Table size="small" sx={{ mt: 2 }}>
              <TableHead><TableRow><TableCell>Row</TableCell><TableCell>Error</TableCell></TableRow></TableHead>
              <TableBody>
                {result.batch.errors.map((e, i) => (
                  <TableRow key={i}><TableCell>{e.row}</TableCell><TableCell>{e.error}</TableCell></TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </Box>
  );
}
