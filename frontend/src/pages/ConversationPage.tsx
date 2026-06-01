import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Alert, Box, CircularProgress, IconButton, Paper, Snackbar, TextField, Typography,
} from '@mui/material';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import SendIcon from '@mui/icons-material/Send';
import api from '../api/client';
import { formatDateTimeIST } from '../utils/formatIST';

interface Message {
  id: string;
  direction: 'inbound' | 'outbound';
  content: string;
  message_type: string;
  created_at: string;
}

interface CustomerBasic {
  name: string;
  phone: string;
}

const TWENTY_FOUR_HOURS_MS = 24 * 60 * 60 * 1000;

export default function ConversationPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [messages, setMessages] = useState<Message[]>([]);
  const [customer, setCustomer] = useState<CustomerBasic | null>(null);
  const [loading, setLoading] = useState(true);

  // Send from chat
  const [inputText, setInputText] = useState('');
  const [sending, setSending] = useState(false);
  const [snackbar, setSnackbar] = useState<{ open: boolean; message: string; severity: 'success' | 'error' }>({
    open: false, message: '', severity: 'success',
  });

  const bottomRef = useRef<HTMLDivElement>(null);

  const loadMessages = async () => {
    if (!id) return;
    const res = await api.get<Message[]>(`/conversations/customer/${id}`);
    setMessages(res.data);
  };

  useEffect(() => {
    if (!id) return;
    const load = async () => {
      setLoading(true);
      try {
        const [custRes] = await Promise.all([
          api.get<CustomerBasic>(`/customers/${id}`),
          loadMessages(),
        ]);
        setCustomer(custRes.data);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [id]);

  // Auto-scroll to bottom whenever messages change
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Determine if the 24-hour customer service window is open
  const lastInbound = [...messages].reverse().find((m) => m.direction === 'inbound');
  const isWithin24h = lastInbound
    ? Date.now() - new Date(lastInbound.created_at).getTime() < TWENTY_FOUR_HOURS_MS
    : false;

  const handleSend = async () => {
    const text = inputText.trim();
    if (!text || !isWithin24h || !id) return;
    setSending(true);
    try {
      await api.post(`/customers/${id}/send-whatsapp`, {
        message_type: 'text',
        text_body: text,
      });
      setInputText('');
      await loadMessages();
    } catch (err: any) {
      const msg = err?.response?.data?.detail || 'Failed to send message';
      setSnackbar({ open: true, message: msg, severity: 'error' });
    } finally {
      setSending(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const formatTime = (iso: string) => formatDateTimeIST(iso);

  return (
    <Box sx={{ maxWidth: 750, mx: 'auto', display: 'flex', flexDirection: 'column', height: 'calc(100vh - 110px)' }}>
      {/* ── Header ── */}
      <Box sx={{ display: 'flex', alignItems: 'center', mb: 1.5, gap: 1 }}>
        <IconButton onClick={() => navigate('/customers')}>
          <ArrowBackIcon />
        </IconButton>
        <Box>
          <Typography variant="h6" fontWeight={700}>
            {customer ? customer.name : 'Chat History'}
          </Typography>
          {customer && (
            <Typography variant="caption" color="text.secondary">
              {customer.phone}
            </Typography>
          )}
        </Box>
      </Box>

      {/* ── Messages ── */}
      <Paper
        variant="outlined"
        sx={{
          flex: 1,
          p: 2,
          backgroundColor: '#f0f4f8',
          overflowY: 'auto',
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        {loading ? (
          <Box sx={{ display: 'flex', justifyContent: 'center', mt: 8 }}>
            <CircularProgress />
          </Box>
        ) : messages.length === 0 ? (
          <Box sx={{ textAlign: 'center', mt: 8, color: 'text.secondary' }}>
            <Typography>No messages yet.</Typography>
          </Box>
        ) : (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
            {messages.map((msg) => {
              const isOutbound = msg.direction === 'outbound';
              return (
                <Box
                  key={msg.id}
                  sx={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: isOutbound ? 'flex-end' : 'flex-start',
                  }}
                >
                  <Box
                    sx={{
                      maxWidth: '72%',
                      px: 2,
                      py: 1,
                      borderRadius: isOutbound
                        ? '18px 18px 4px 18px'
                        : '18px 18px 18px 4px',
                      backgroundColor: isOutbound ? '#dde8ff' : '#ffffff',
                      color: 'text.primary',
                      boxShadow: '0 1px 2px rgba(0,0,0,0.15)',
                      wordBreak: 'break-word',
                    }}
                  >
                    <Typography variant="body2">{msg.content}</Typography>
                  </Box>
                  <Typography
                    variant="caption"
                    sx={{ mt: 0.25, color: 'text.disabled', px: 0.5, fontSize: '0.7rem' }}
                  >
                    {formatTime(msg.created_at)}
                  </Typography>
                </Box>
              );
            })}
            {/* Scroll-to-bottom anchor */}
            <div ref={bottomRef} />
          </Box>
        )}
      </Paper>

      {/* ── 24-hour window info / warning ── */}
      {!loading && messages.length > 0 && !isWithin24h && (
        <Alert severity="info" sx={{ mt: 1, fontSize: '0.8rem' }}>
          The 24-hour messaging window has closed (customer last replied &gt;24h ago).
          Go to <strong>Customers → Send (▶)</strong> to send a template message instead.
        </Alert>
      )}
      {!loading && messages.length === 0 && (
        <Alert severity="info" sx={{ mt: 1, fontSize: '0.8rem' }}>
          No messages yet. Send a template from the Customers page to start the conversation.
        </Alert>
      )}

      {/* ── Send input ── */}
      {!loading && (
        <Box sx={{ display: 'flex', gap: 1, mt: 1, alignItems: 'flex-end' }}>
          <TextField
            fullWidth
            size="small"
            multiline
            maxRows={4}
            placeholder={
              isWithin24h
                ? 'Type a message… (Enter to send, Shift+Enter for new line)'
                : 'Customer last replied >24h ago — use template from Customers page'
            }
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            onKeyDown={handleKeyDown}
            disabled={!isWithin24h || sending}
            sx={{
              '& .MuiOutlinedInput-root': {
                borderRadius: '20px',
                bgcolor: isWithin24h ? 'white' : 'grey.100',
              },
            }}
          />
          <IconButton
            onClick={handleSend}
            disabled={!isWithin24h || !inputText.trim() || sending}
            sx={{
              bgcolor: isWithin24h && inputText.trim() ? '#1d2b6b' : 'grey.300',
              color: isWithin24h && inputText.trim() ? 'white' : 'grey.500',
              mb: 0.5,
              '&:hover': {
                bgcolor: isWithin24h && inputText.trim() ? '#16215a' : 'grey.300',
              },
              '&.Mui-disabled': { bgcolor: 'grey.200', color: 'grey.400' },
            }}
          >
            {sending ? <CircularProgress size={20} color="inherit" /> : <SendIcon />}
          </IconButton>
        </Box>
      )}

      {/* ── Snackbar ── */}
      <Snackbar
        open={snackbar.open} autoHideDuration={5000}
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
