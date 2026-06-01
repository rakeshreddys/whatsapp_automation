import { useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  FormControl,
  InputLabel,
  MenuItem,
  Select,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from '@mui/material';
import CampaignIcon from '@mui/icons-material/Campaign';
import SendIcon from '@mui/icons-material/Send';
import api from '../api/client';

interface ApprovedTemplate {
  name: string;
  language: string;
  status: string;
}

interface BulkSendResultItem {
  customer_name: string;
  phone: string;
  status: string;
  error_message?: string;
}

interface BulkSendResponse {
  total: number;
  success_count: number;
  failed_count: number;
  results: BulkSendResultItem[];
}

export default function BulkMessagesPage() {
  const [followUpDate, setFollowUpDate] = useState('');
  const [patientCount, setPatientCount] = useState<number | null>(null);
  const [countLoading, setCountLoading] = useState(false);

  const [templates, setTemplates] = useState<ApprovedTemplate[]>([]);
  const [templatesLoading, setTemplatesLoading] = useState(true);
  const [selectedTemplate, setSelectedTemplate] = useState<ApprovedTemplate | null>(null);

  const [sending, setSending] = useState(false);
  const [result, setResult] = useState<BulkSendResponse | null>(null);
  const [sendError, setSendError] = useState('');

  // Load approved templates on mount
  useEffect(() => {
    const fetchTemplates = async () => {
      setTemplatesLoading(true);
      try {
        const res = await api.get<ApprovedTemplate[]>('/customers/approved-templates');
        setTemplates(res.data);
      } catch {
        setTemplates([]);
      } finally {
        setTemplatesLoading(false);
      }
    };
    fetchTemplates();
  }, []);

  // Fetch patient count whenever date changes
  useEffect(() => {
    if (!followUpDate) {
      setPatientCount(null);
      return;
    }
    const fetch = async () => {
      setCountLoading(true);
      try {
        const res = await api.get('/customers', {
          params: {
            follow_up_date_from: followUpDate,
            follow_up_date_to: followUpDate,
            page_size: 1,
            page: 1,
          },
        });
        setPatientCount(res.data.total ?? 0);
      } catch {
        setPatientCount(null);
      } finally {
        setCountLoading(false);
      }
    };
    fetch();
  }, [followUpDate]);

  const canSend =
    !!followUpDate &&
    !!selectedTemplate &&
    (patientCount ?? 0) > 0 &&
    !sending;

  const handleSend = async () => {
    if (!canSend || !selectedTemplate) return;
    setSending(true);
    setSendError('');
    setResult(null);
    try {
      const res = await api.post<BulkSendResponse>('/customers/bulk-send-whatsapp', {
        follow_up_date: followUpDate,
        template_name: selectedTemplate.name,
        language_code: selectedTemplate.language,
      });
      setResult(res.data);
    } catch (err: unknown) {
      const e = err as { response?: { data?: { detail?: string } } };
      setSendError(e?.response?.data?.detail || 'Bulk send failed. Please try again.');
    } finally {
      setSending(false);
    }
  };

  return (
    <Box sx={{ maxWidth: 800 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 3 }}>
        <CampaignIcon sx={{ color: '#1d2b6b', fontSize: 30 }} />
        <Typography variant="h5" fontWeight={700}>
          Bulk WhatsApp Messages
        </Typography>
      </Box>

      <Card>
        <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>

          {/* ── Step 1: Date ── */}
          <Box>
            <Typography variant="subtitle2" fontWeight={700} color="text.secondary"
              textTransform="uppercase" letterSpacing={1} mb={1}>
              Step 1 — Select Follow-up Date
            </Typography>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, flexWrap: 'wrap' }}>
              <TextField
                label="Follow-up Date"
                type="date"
                size="small"
                value={followUpDate}
                onChange={(e) => {
                  setFollowUpDate(e.target.value);
                  setResult(null);
                  setSendError('');
                }}
                InputLabelProps={{ shrink: true }}
                sx={{ width: 200 }}
              />
              {countLoading && <CircularProgress size={20} />}
              {!countLoading && patientCount !== null && (
                <Chip
                  label={
                    patientCount === 0
                      ? 'No patients due this day'
                      : `${patientCount} patient${patientCount !== 1 ? 's' : ''} due this day`
                  }
                  variant="outlined"
                  sx={{
                    fontWeight: 600,
                    bgcolor: '#ffffff',
                    borderColor: patientCount > 0 ? '#1d2b6b' : '#9e9e9e',
                    color:       patientCount > 0 ? '#1d2b6b' : '#757575',
                  }}
                />
              )}
            </Box>
          </Box>

          {/* ── Step 2: Template ── */}
          <Box>
            <Typography variant="subtitle2" fontWeight={700} color="text.secondary"
              textTransform="uppercase" letterSpacing={1} mb={1}>
              Step 2 — Select Template
            </Typography>
            {templatesLoading ? (
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <CircularProgress size={18} />
                <Typography variant="body2" color="text.secondary">Loading approved templates…</Typography>
              </Box>
            ) : templates.length === 0 ? (
              <Alert severity="warning">
                No approved WhatsApp templates found. Please create and get a template approved in Meta Business Manager.
              </Alert>
            ) : (
              <FormControl size="small" sx={{ minWidth: 320 }}>
                <InputLabel>Template</InputLabel>
                <Select
                  value={selectedTemplate?.name ?? ''}
                  label="Template"
                  onChange={(e) => {
                    const t = templates.find((x) => x.name === e.target.value) || null;
                    setSelectedTemplate(t);
                    setResult(null);
                    setSendError('');
                  }}
                >
                  {templates.map((t) => (
                    <MenuItem key={t.name} value={t.name}>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <span>{t.name}</span>
                        <Chip label={t.language} size="small" sx={{ fontSize: '0.7rem', height: 18 }} />
                      </Box>
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            )}
            {selectedTemplate && (
              <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.75 }}>
                Parameters will be auto-filled: <strong>{'{{1}}'}</strong> = patient name &nbsp;·&nbsp;
                <strong>{'{{2}}'}</strong> = follow-up date
              </Typography>
            )}
          </Box>

          {/* ── Send button ── */}
          <Box>
            <Button
              variant="contained"
              size="large"
              startIcon={sending ? <CircularProgress size={18} color="inherit" /> : <SendIcon />}
              onClick={handleSend}
              disabled={!canSend}
              sx={{
                bgcolor: '#1d2b6b',
                color: '#ffffff',
                px: 4,
                '&:hover': { bgcolor: '#16215a' },
                '&.Mui-disabled': { bgcolor: '#b0b8d4', color: '#ffffff' },
              }}
            >
              {sending
                ? 'Sending…'
                : `Send to ${patientCount ?? 0} Patient${patientCount !== 1 ? 's' : ''}`}
            </Button>
            {patientCount === 0 && followUpDate && (
              <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.75 }}>
                No patients have a follow-up date set to {followUpDate}.
              </Typography>
            )}
          </Box>

          {/* ── Error ── */}
          {sendError && <Alert severity="error">{sendError}</Alert>}

          {/* ── Results ── */}
          {result && (
            <Box>
              <Box sx={{ display: 'flex', gap: 2, mb: 1.5, flexWrap: 'wrap' }}>
                <Chip
                  label={`✅ ${result.success_count} sent`}
                  color="success"
                  variant="outlined"
                  sx={{ fontWeight: 700 }}
                />
                {result.failed_count > 0 && (
                  <Chip
                    label={`❌ ${result.failed_count} failed`}
                    color="error"
                    variant="outlined"
                    sx={{ fontWeight: 700 }}
                  />
                )}
                <Chip
                  label={`Total: ${result.total}`}
                  variant="outlined"
                />
              </Box>

              <Table size="small">
                <TableHead>
                  <TableRow sx={{ '& th': { fontWeight: 700, bgcolor: '#f5f7fa' } }}>
                    <TableCell>Patient</TableCell>
                    <TableCell>Phone</TableCell>
                    <TableCell>Status</TableCell>
                    <TableCell>Note</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {result.results.map((row, i) => (
                    <TableRow key={i} hover>
                      <TableCell>{row.customer_name}</TableCell>
                      <TableCell sx={{ fontFamily: 'monospace' }}>{row.phone}</TableCell>
                      <TableCell>
                        <Chip
                          label={row.status}
                          size="small"
                          color={row.status === 'sent' ? 'success' : 'error'}
                          variant="outlined"
                        />
                      </TableCell>
                      <TableCell sx={{ color: 'error.main', fontSize: '0.78rem' }}>
                        {row.error_message || ''}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </Box>
          )}

        </CardContent>
      </Card>
    </Box>
  );
}
