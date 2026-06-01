import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import * as XLSX from 'xlsx';
import {
  Box, Button, Chip, IconButton, Paper, Table, TableBody, TableCell,
  TableContainer, TableHead, TableRow, TextField, Typography, Dialog,
  DialogTitle, DialogContent, DialogActions, Pagination, Snackbar, Alert,
  CircularProgress, Tooltip,
  MenuItem, Select, FormControl, InputLabel,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import DeleteIcon from '@mui/icons-material/Delete';
import SendIcon from '@mui/icons-material/Send';
import ChatIcon from '@mui/icons-material/Chat';
import DownloadIcon from '@mui/icons-material/Download';
import EditNoteIcon from '@mui/icons-material/EditNote';
import api from '../api/client';
import { formatTimeIST } from '../utils/formatIST';
import type { Customer, Paginated } from '../types';
import { useAuth } from '../contexts/AuthContext';

const STATUS_COLORS: Record<string, 'default' | 'primary' | 'success' | 'warning' | 'error' | 'info'> = {
  pending: 'warning', sent: 'info', delivered: 'primary', read: 'success', replied: 'success', failed: 'error',
};

const FOLLOWUP_STATUS_COLORS: Record<string, 'default' | 'error' | 'warning' | 'success' | 'info'> = {
  follow_up_required:          'error',    // red
  no_reply_from_customer:      'warning',  // orange
  not_required:                'success',  // green
  agent_intervention_required: 'info',     // blue — human review needed
};

const FOLLOWUP_STATUS_LABELS: Record<string, string> = {
  follow_up_required:          'Follow-up Required',
  no_reply_from_customer:      'No Reply',
  not_required:                'Not Required',
  agent_intervention_required: 'Agent Intervention',
};

const AVAILABLE_TEMPLATES = ['patient_followup', 'follow_up_confirmation'];
const TEMPLATE_LANGUAGE   = 'en';

export default function CustomersPage() {
  const navigate = useNavigate();
  const [data, setData] = useState<Paginated<Customer> | null>(null);
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 20;
  const [search, setSearch] = useState('');

  // Filters
  const [filterDateFrom, setFilterDateFrom] = useState('');
  const [filterDateTo, setFilterDateTo] = useState('');
  const [filterFollowUpStatus, setFilterFollowUpStatus] = useState('');
  const [filterSpecialty, setFilterSpecialty] = useState('');

  // Add customer dialog
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    name: '', phone: '', email: '', follow_up_date: '', template_name: '',
    follow_up_status: '', follow_up_time: '',
    specialty: '', gender: '', age: '',
  });

  // Send WhatsApp dialog
  const [sendOpen, setSendOpen] = useState(false);
  const [sendCustomer, setSendCustomer] = useState<Customer | null>(null);
  const [sendLoading, setSendLoading] = useState(false);
  const [selectedTemplate, setSelectedTemplate] = useState(AVAILABLE_TEMPLATES[0]);

  // Update Follow-up Status dialog
  const [statusDialogOpen, setStatusDialogOpen] = useState(false);
  const [statusCustomer, setStatusCustomer] = useState<Customer | null>(null);
  const [newFollowUpStatus, setNewFollowUpStatus] = useState('');
  const [statusLoading, setStatusLoading] = useState(false);

  // Snackbar feedback
  const [snackbar, setSnackbar] = useState<{ open: boolean; message: string; severity: 'success' | 'error' }>({
    open: false, message: '', severity: 'success',
  });

  const { isManager } = useAuth();

  const buildParams = (overridePage?: number, overrideSize?: number) => ({
    page: overridePage ?? page,
    page_size: overrideSize ?? PAGE_SIZE,
    search: search || undefined,
    follow_up_status: filterFollowUpStatus || undefined,
    follow_up_date_from: filterDateFrom || undefined,
    follow_up_date_to: filterDateTo || undefined,
    specialty: filterSpecialty || undefined,
  });

  const fetchData = () => {
    api.get<Paginated<Customer>>('/customers', { params: buildParams() })
      .then((r) => setData(r.data));
  };

  useEffect(() => { fetchData(); }, [page, search, filterFollowUpStatus, filterDateFrom, filterDateTo, filterSpecialty]);

  const clearFilters = () => {
    setFilterDateFrom('');
    setFilterDateTo('');
    setFilterFollowUpStatus('');
    setFilterSpecialty('');
    setSearch('');
    setPage(1);
  };

  const handleExcelDownload = async () => {
    try {
      const res = await api.get<Paginated<Customer>>('/customers', {
        params: buildParams(1, 1000),
      });
      const rows = res.data.items.map((c) => ({
        Name: c.name,
        Phone: c.phone,
        Email: c.email || '',
        Age: c.age ?? '',
        Gender: c.gender || '',
        Specialty: c.specialty || '',
        'Policy Number': c.policy_number || '',
        'Follow-up Date': c.follow_up_date || '',
        Template: c.template_name || '',
        'WhatsApp Status': c.status,
        'Follow-up Status': FOLLOWUP_STATUS_LABELS[c.follow_up_status || ''] || c.follow_up_status || '',
      }));
      const ws = XLSX.utils.json_to_sheet(rows);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Customers');
      XLSX.writeFile(wb, `customers_${new Date().toISOString().slice(0, 10)}.xlsx`);
    } catch {
      setSnackbar({ open: true, message: 'Failed to export Excel', severity: 'error' });
    }
  };

  const handleCreate = async () => {
    const payload: Record<string, any> = {
      name: form.name,
      phone: form.phone,
      email: form.email || undefined,
      follow_up_date: form.follow_up_date || undefined,
      template_name: form.template_name || undefined,
      follow_up_status: form.follow_up_status || undefined,
      follow_up_time: form.follow_up_time || undefined,
      specialty: form.specialty || undefined,
      gender: form.gender || undefined,
      age: form.age ? parseInt(form.age, 10) : undefined,
    };
    await api.post('/customers', payload);
    setOpen(false);
    setForm({ name: '', phone: '', email: '', follow_up_date: '', template_name: '', follow_up_status: '', follow_up_time: '', specialty: '', gender: '', age: '' });
    fetchData();
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this customer?')) return;
    await api.delete(`/customers/${id}`);
    fetchData();
  };

  const openSendDialog = (customer: Customer) => {
    setSendCustomer(customer);
    setSelectedTemplate(AVAILABLE_TEMPLATES[0]);
    setSendOpen(true);
  };

  const openStatusDialog = (customer: Customer) => {
    setStatusCustomer(customer);
    setNewFollowUpStatus(customer.follow_up_status || '');
    setStatusDialogOpen(true);
  };

  const handleStatusUpdate = async () => {
    if (!statusCustomer || !newFollowUpStatus) return;
    setStatusLoading(true);
    try {
      await api.patch(`/customers/${statusCustomer.id}`, {
        follow_up_status: newFollowUpStatus,
      });
      setStatusDialogOpen(false);
      fetchData();
      setSnackbar({ open: true, severity: 'success', message: `Status updated for ${statusCustomer.name}` });
    } catch {
      setSnackbar({ open: true, severity: 'error', message: 'Failed to update status' });
    } finally {
      setStatusLoading(false);
    }
  };

  const handleSend = async () => {
    if (!sendCustomer) return;
    setSendLoading(true);
    try {
      const result = await api.post(`/customers/${sendCustomer.id}/send-whatsapp`, {
        message_type: 'template',
        template_name: selectedTemplate,
        language_code: TEMPLATE_LANGUAGE,
        template_params: [
          sendCustomer.name,
          sendCustomer.follow_up_date || 'your scheduled date',
        ],
      });
      if (result.data.status === 'failed') {
        setSnackbar({ open: true, severity: 'error', message: result.data.error_message || 'WhatsApp API rejected the message' });
      } else {
        setSnackbar({ open: true, message: `Follow-up sent to ${sendCustomer.name}!`, severity: 'success' });
        setSendOpen(false);
      }
      fetchData();
    } catch (err: any) {
      const msg = err?.response?.data?.detail || 'Failed to send. Check WhatsApp credentials.';
      setSnackbar({ open: true, message: msg, severity: 'error' });
    } finally {
      setSendLoading(false);
    }
  };

  const hasActiveFilters = !!(filterDateFrom || filterDateTo || filterFollowUpStatus || filterSpecialty || search);

  return (
    <Box sx={{ width: '100%' }}>
      {/* ── Top bar ── */}
      <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 2, flexWrap: 'wrap', gap: 1 }}>
        <Typography variant="h5" fontWeight={700}>Customers</Typography>
        <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
          <TextField
            size="small" placeholder="Search..."
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
          />
          <Button variant="contained" startIcon={<AddIcon />} onClick={() => setOpen(true)}>
            Add Customer
          </Button>
        </Box>
      </Box>

      {/* ── Filter bar ── */}
      <Box sx={{ display: 'flex', gap: 1.5, mb: 2, flexWrap: 'wrap', alignItems: 'center' }}>
        <TextField
          label="From Date" type="date" size="small"
          value={filterDateFrom}
          onChange={(e) => { setFilterDateFrom(e.target.value); setPage(1); }}
          InputLabelProps={{ shrink: true }}
          sx={{ width: 165 }}
        />
        <TextField
          label="To Date" type="date" size="small"
          value={filterDateTo}
          onChange={(e) => { setFilterDateTo(e.target.value); setPage(1); }}
          InputLabelProps={{ shrink: true }}
          sx={{ width: 165 }}
        />
        <FormControl size="small" sx={{ minWidth: 195 }}>
          <InputLabel>Follow-up Status</InputLabel>
          <Select
            value={filterFollowUpStatus}
            label="Follow-up Status"
            onChange={(e) => { setFilterFollowUpStatus(e.target.value); setPage(1); }}
          >
            <MenuItem value="">All Statuses</MenuItem>
            <MenuItem value="follow_up_required">Follow-up Required</MenuItem>
            <MenuItem value="no_reply_from_customer">No Reply</MenuItem>
            <MenuItem value="not_required">Not Required</MenuItem>
            <MenuItem value="agent_intervention_required">Agent Intervention Required</MenuItem>
          </Select>
        </FormControl>
        <TextField
          label="Specialty" size="small"
          value={filterSpecialty}
          onChange={(e) => { setFilterSpecialty(e.target.value); setPage(1); }}
          sx={{ width: 175 }}
          placeholder="e.g. Cardiology"
        />
        {hasActiveFilters && (
          <Button size="small" variant="outlined" onClick={clearFilters}>Clear Filters</Button>
        )}
        <Box sx={{ flexGrow: 1 }} />
        <Button
          variant="outlined" size="small"
          startIcon={<DownloadIcon />}
          onClick={handleExcelDownload}
        >
          Export Excel
        </Button>
      </Box>

      {/* ── Customers Table (full width) ── */}
      <TableContainer component={Paper} sx={{ width: '100%' }}>
        <Table size="small" sx={{ tableLayout: 'auto' }}>
          <TableHead>
            <TableRow sx={{ bgcolor: 'grey.50' }}>
              <TableCell><strong>Name</strong></TableCell>
              <TableCell><strong>Phone</strong></TableCell>
              <TableCell><strong>Specialty</strong></TableCell>
              <TableCell><strong>Age / Gender</strong></TableCell>
              <TableCell><strong>Follow-up Date</strong></TableCell>
              <TableCell><strong>WhatsApp Status</strong></TableCell>
              <TableCell><strong>Follow-up Status</strong></TableCell>
              <TableCell><strong>Actions</strong></TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {data?.items.map((c) => (
              <TableRow key={c.id} hover>
                <TableCell>{c.name}</TableCell>
                <TableCell>{c.phone}</TableCell>
                <TableCell>{c.specialty || <Typography variant="body2" color="text.disabled">—</Typography>}</TableCell>
                <TableCell>
                  {c.age || c.gender
                    ? <Typography variant="body2">{c.age ?? '?'} · {c.gender?.[0] ?? '?'}</Typography>
                    : <Typography variant="body2" color="text.disabled">—</Typography>}
                </TableCell>

                {/* Follow-up Date + Time (time only when follow_up_required) */}
                <TableCell>
                  {c.follow_up_status === 'follow_up_required' ? (
                    <Box>
                      <div>{c.follow_up_date || '—'}</div>
                      {c.follow_up_time && (
                        <div style={{ fontSize: '0.75rem', color: '#888' }}>
                          {formatTimeIST(c.follow_up_time)}
                        </div>
                      )}
                    </Box>
                  ) : (
                    c.follow_up_date || '—'
                  )}
                </TableCell>

                {/* WhatsApp send status with error tooltip */}
                <TableCell>
                  {c.status === 'failed' && c.last_error ? (
                    <Tooltip title={c.last_error} arrow placement="top">
                      <Chip label="failed" size="small" color="error" sx={{ cursor: 'help' }} />
                    </Tooltip>
                  ) : (
                    <Chip label={c.status} size="small" color={STATUS_COLORS[c.status] || 'default'} />
                  )}
                </TableCell>

                {/* Follow-up disposition status */}
                <TableCell>
                  {c.follow_up_status ? (
                    <Chip
                      label={FOLLOWUP_STATUS_LABELS[c.follow_up_status] || c.follow_up_status}
                      size="small"
                      color={FOLLOWUP_STATUS_COLORS[c.follow_up_status] || 'default'}
                    />
                  ) : (
                    <Typography variant="body2" color="text.disabled">—</Typography>
                  )}
                </TableCell>

                {/* Actions */}
                <TableCell>
                  <Tooltip title="Chat history">
                    <IconButton size="small" color="primary" onClick={() => navigate(`/customers/${c.id}/chat`)}>
                      <ChatIcon fontSize="small" />
                    </IconButton>
                  </Tooltip>
                  {isManager && (
                    <>
                      <Tooltip title="Update status">
                        <IconButton size="small" color="secondary" onClick={() => openStatusDialog(c)}>
                          <EditNoteIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>
                      <Tooltip title="Send WhatsApp">
                        <IconButton size="small" color="success" onClick={() => openSendDialog(c)}>
                          <SendIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>
                      <Tooltip title="Delete customer">
                        <IconButton size="small" color="error" onClick={() => handleDelete(c.id)}>
                          <DeleteIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>
                    </>
                  )}
                </TableCell>
              </TableRow>
            ))}
            {data?.items.length === 0 && (
              <TableRow>
                <TableCell colSpan={8} align="center" sx={{ py: 5, color: 'text.secondary' }}>
                  No customers found{hasActiveFilters ? ' matching your filters' : ''}.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </TableContainer>

      {/* ── Pagination ── */}
      {data && (
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mt: 2 }}>
          <Typography variant="body2" color="text.secondary">
            {data.total > 0
              ? `Showing ${((page - 1) * PAGE_SIZE) + 1}–${Math.min(page * PAGE_SIZE, data.total)} of ${data.total} patients`
              : '0 patients'}
          </Typography>
          {data.pages > 1 && (
            <Pagination
              count={data.pages} page={page}
              onChange={(_, p) => setPage(p)}
              color="primary" shape="rounded"
            />
          )}
        </Box>
      )}

      {/* ── Add Customer Dialog ── */}
      <Dialog open={open} onClose={() => setOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Add Customer</DialogTitle>
        <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, mt: 1 }}>
          <TextField label="Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
          <TextField label="Phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} required />
          <TextField label="Email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          <TextField
            label="Follow-up Date" type="date" value={form.follow_up_date}
            onChange={(e) => setForm({ ...form, follow_up_date: e.target.value })}
            InputLabelProps={{ shrink: true }}
          />
          <TextField
            label="Follow-up Time" type="datetime-local" value={form.follow_up_time}
            onChange={(e) => setForm({ ...form, follow_up_time: e.target.value })}
            InputLabelProps={{ shrink: true }}
            helperText="Only relevant when follow-up is required"
          />
          <FormControl fullWidth>
            <InputLabel>Follow-up Status (optional)</InputLabel>
            <Select
              value={form.follow_up_status}
              label="Follow-up Status (optional)"
              onChange={(e) => setForm({ ...form, follow_up_status: e.target.value })}
            >
              <MenuItem value="">— None —</MenuItem>
              <MenuItem value="follow_up_required">Follow-up Required</MenuItem>
              <MenuItem value="no_reply_from_customer">No Reply from Customer</MenuItem>
              <MenuItem value="not_required">Not Required</MenuItem>
              <MenuItem value="agent_intervention_required">Agent Intervention Required</MenuItem>
            </Select>
          </FormControl>
          <TextField
            label="Template Name" value={form.template_name}
            onChange={(e) => setForm({ ...form, template_name: e.target.value })}
          />
          <TextField
            label="Specialty (optional)" value={form.specialty}
            onChange={(e) => setForm({ ...form, specialty: e.target.value })}
            placeholder="e.g. Cardiology, Orthopedics"
          />
          <Box sx={{ display: 'flex', gap: 2 }}>
            <TextField
              label="Age (optional)" type="number" value={form.age}
              onChange={(e) => setForm({ ...form, age: e.target.value })}
              inputProps={{ min: 1, max: 150 }}
              sx={{ flex: 1 }}
            />
            <FormControl sx={{ flex: 1 }}>
              <InputLabel>Gender (optional)</InputLabel>
              <Select
                value={form.gender}
                label="Gender (optional)"
                onChange={(e) => setForm({ ...form, gender: e.target.value })}
              >
                <MenuItem value="">— None —</MenuItem>
                <MenuItem value="Male">Male</MenuItem>
                <MenuItem value="Female">Female</MenuItem>
                <MenuItem value="Other">Other</MenuItem>
              </Select>
            </FormControl>
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpen(false)}>Cancel</Button>
          <Button variant="contained" onClick={handleCreate}>Create</Button>
        </DialogActions>
      </Dialog>

      {/* ── Send WhatsApp Dialog ── */}
      <Dialog open={sendOpen} onClose={() => !sendLoading && setSendOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle sx={{ pb: 1 }}>
          📲 Send Follow-up WhatsApp
        </DialogTitle>
        <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 1 }}>

          {/* Recipient */}
          <Box sx={{ display: 'flex', gap: 1, alignItems: 'center' }}>
            <Typography variant="body2" color="text.secondary">To:</Typography>
            <Typography variant="body2" fontWeight={600}>{sendCustomer?.name}</Typography>
            <Typography variant="body2" color="text.secondary">({sendCustomer?.phone})</Typography>
          </Box>

          {/* Template selector */}
          <FormControl fullWidth size="small">
            <InputLabel>Template</InputLabel>
            <Select
              value={selectedTemplate}
              label="Template"
              onChange={(e) => setSelectedTemplate(e.target.value)}
            >
              {AVAILABLE_TEMPLATES.map((t) => (
                <MenuItem key={t} value={t}>{t}</MenuItem>
              ))}
            </Select>
          </FormControl>

          {/* Message preview */}
          <Box>
            <Typography variant="caption" color="text.secondary" sx={{ mb: 0.5, display: 'block', textTransform: 'uppercase', letterSpacing: 0.5 }}>
              Message that will be sent
            </Typography>
            <Box sx={{ bgcolor: '#f0f4f8', border: '1px solid', borderColor: 'divider', borderRadius: 2, p: 2, fontSize: '0.92rem', lineHeight: 1.75, color: 'text.secondary', fontFamily: 'inherit' }}>
              Template: <strong>{selectedTemplate}</strong> · Parameters: patient name + follow-up date
            </Box>
          </Box>

          <Typography variant="caption" color="text.secondary">
            To: <strong>{sendCustomer?.phone}</strong> · Template: <em>{selectedTemplate}</em>
          </Typography>

        </DialogContent>
        <DialogActions>
          <Button onClick={() => setSendOpen(false)} disabled={sendLoading}>Cancel</Button>
          <Button
            variant="contained"
            sx={{ bgcolor: '#1d2b6b', '&:hover': { bgcolor: '#16215a' } }}
            startIcon={sendLoading ? <CircularProgress size={16} color="inherit" /> : <SendIcon />}
            onClick={handleSend}
            disabled={sendLoading}
          >
            {sendLoading ? 'Sending…' : 'Send Now'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* ── Update Follow-up Status Dialog ── */}
      <Dialog open={statusDialogOpen} onClose={() => !statusLoading && setStatusDialogOpen(false)} maxWidth="xs" fullWidth>
        <DialogTitle>Update Follow-up Status</DialogTitle>
        <DialogContent sx={{ pt: 2 }}>
          <Typography variant="body2" sx={{ mb: 2 }}>
            Customer: <strong>{statusCustomer?.name}</strong>
          </Typography>
          <FormControl fullWidth size="small">
            <InputLabel>Follow-up Status</InputLabel>
            <Select
              value={newFollowUpStatus}
              label="Follow-up Status"
              onChange={(e) => setNewFollowUpStatus(e.target.value)}
            >
              <MenuItem value="follow_up_required">Follow-up Required</MenuItem>
              <MenuItem value="no_reply_from_customer">No Reply</MenuItem>
              <MenuItem value="not_required">Not Required</MenuItem>
              <MenuItem value="agent_intervention_required">Agent Intervention</MenuItem>
            </Select>
          </FormControl>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setStatusDialogOpen(false)} disabled={statusLoading}>Cancel</Button>
          <Button
            variant="contained"
            sx={{ bgcolor: '#1d2b6b', '&:hover': { bgcolor: '#16215a' } }}
            onClick={handleStatusUpdate}
            disabled={statusLoading || !newFollowUpStatus}
            startIcon={statusLoading ? <CircularProgress size={16} color="inherit" /> : null}
          >
            {statusLoading ? 'Saving…' : 'Update'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* ── Snackbar feedback ── */}
      <Snackbar
        open={snackbar.open} autoHideDuration={6000}
        onClose={() => setSnackbar({ ...snackbar, open: false })}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        <Alert severity={snackbar.severity} onClose={() => setSnackbar({ ...snackbar, open: false })} variant="filled">
          {snackbar.message}
        </Alert>
      </Snackbar>
    </Box>
  );
}
