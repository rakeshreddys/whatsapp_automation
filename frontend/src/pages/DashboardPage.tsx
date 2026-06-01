import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Alert,
  Avatar,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  Collapse,
  Divider,
  Grid,
  IconButton,
  LinearProgress,
  List,
  ListItem,
  ListItemAvatar,
  ListItemText,
  Skeleton,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Tooltip,
  Typography,
} from '@mui/material';
import { BarChart } from '@mui/x-charts/BarChart';
import { LineChart } from '@mui/x-charts/LineChart';
import { PieChart } from '@mui/x-charts/PieChart';

// Icons
import AddIcon from '@mui/icons-material/Add';
import ArrowForwardIcon from '@mui/icons-material/ArrowForward';
import AssessmentIcon from '@mui/icons-material/Assessment';
import AutorenewIcon from '@mui/icons-material/Autorenew';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import CloseIcon from '@mui/icons-material/Close';
import DoneAllIcon from '@mui/icons-material/DoneAll';
import DownloadIcon from '@mui/icons-material/Download';
import ErrorIcon from '@mui/icons-material/Error';
import EventIcon from '@mui/icons-material/Event';
import MarkEmailReadIcon from '@mui/icons-material/MarkEmailRead';
import PeopleIcon from '@mui/icons-material/People';
import RefreshIcon from '@mui/icons-material/Refresh';
import ReplyIcon from '@mui/icons-material/Reply';
import SendIcon from '@mui/icons-material/Send';
import TrendingDownIcon from '@mui/icons-material/TrendingDown';
import TrendingUpIcon from '@mui/icons-material/TrendingUp';
import UploadFileIcon from '@mui/icons-material/UploadFile';
import WarningAmberIcon from '@mui/icons-material/WarningAmber';
import NotificationsActiveIcon from '@mui/icons-material/NotificationsActive';
import LocalHospitalIcon from '@mui/icons-material/LocalHospital';
import PersonIcon from '@mui/icons-material/Person';
import ScheduleIcon from '@mui/icons-material/Schedule';
import FilterListIcon from '@mui/icons-material/FilterList';
import SpeedIcon from '@mui/icons-material/Speed';

import api from '../api/client';
import type { Customer, DashboardStats, Paginated } from '../types';
import { formatFullDateIST, formatTimeIST, formatTimeWithSecondsIST } from '../utils/formatIST';

// ─── Brand colours ───────────────────────────────────────────────────────────
const NAVY = '#1d2b6b';

// ─── Colour palettes ─────────────────────────────────────────────────────────
const STATUS_COLORS: Record<string, string> = {
  sent: '#25a9e0',
  delivered: '#2e7d32',
  read: '#0288d1',
  replied: '#7b1fa2',
  failed: '#d32f2f',
  pending: '#ed6c02',
  scheduled: '#1565c0',
  opted_out: '#616161',
};

// ─── Helper: section heading ─────────────────────────────────────────────────
function SectionLabel({ children, icon }: { children: React.ReactNode; icon?: React.ReactNode }) {
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1.5 }}>
      {icon && <Box sx={{ color: NAVY, display: 'flex' }}>{icon}</Box>}
      <Typography
        variant="subtitle2" fontWeight={700} color="text.secondary"
        textTransform="uppercase" letterSpacing={1}
      >
        {children}
      </Typography>
    </Box>
  );
}

// ─── KPI Card ─────────────────────────────────────────────────────────────────
function KpiCard({
  title, value, icon, color, subtitle, trend, onClick,
}: {
  title: string;
  value: React.ReactNode;
  icon: React.ReactNode;
  color: string;
  subtitle?: string;
  trend?: { value: number; label: string };
  onClick?: () => void;
}) {
  return (
    <Card
      sx={{
        height: '100%', cursor: onClick ? 'pointer' : 'default',
        transition: 'box-shadow .15s',
        '&:hover': onClick ? { boxShadow: 6 } : {},
        borderTop: `4px solid ${color}`,
      }}
      onClick={onClick}
    >
      <CardContent>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Typography color="text.secondary" variant="caption" fontWeight={600}
              textTransform="uppercase" letterSpacing={0.5} noWrap>
              {title}
            </Typography>
            <Typography variant="h3" fontWeight={800} mt={0.5} lineHeight={1}>{value}</Typography>
            {subtitle && (
              <Typography variant="caption" color="text.secondary">{subtitle}</Typography>
            )}
            {trend && (
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, mt: 0.5 }}>
                {trend.value >= 0
                  ? <TrendingUpIcon sx={{ fontSize: 14, color: 'success.main' }} />
                  : <TrendingDownIcon sx={{ fontSize: 14, color: 'error.main' }} />}
                <Typography variant="caption"
                  color={trend.value >= 0 ? 'success.main' : 'error.main'} fontWeight={600}>
                  {trend.label}
                </Typography>
              </Box>
            )}
          </Box>
          <Box sx={{ bgcolor: color, borderRadius: 2, p: 1.2, color: 'white', ml: 1, flexShrink: 0 }}>
            {icon}
          </Box>
        </Box>
      </CardContent>
    </Card>
  );
}

// ─── Skeleton loader ──────────────────────────────────────────────────────────
function DashboardSkeleton() {
  return (
    <Box>
      <Skeleton variant="rounded" height={48} sx={{ mb: 3 }} />
      <Grid container spacing={2} mb={3}>
        {[...Array(4)].map((_, i) => (
          <Grid item xs={6} sm={3} key={i}>
            <Skeleton variant="rounded" height={110} />
          </Grid>
        ))}
      </Grid>
      <Grid container spacing={2} mb={3}>
        {[...Array(3)].map((_, i) => (
          <Grid item xs={12} md={4} key={i}>
            <Skeleton variant="rounded" height={220} />
          </Grid>
        ))}
      </Grid>
      <Grid container spacing={2} mb={3}>
        <Grid item xs={12} md={8}>
          <Skeleton variant="rounded" height={300} />
        </Grid>
        <Grid item xs={12} md={4}>
          <Skeleton variant="rounded" height={300} />
        </Grid>
      </Grid>
    </Box>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────
export default function DashboardPage() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [upcomingPatients, setUpcomingPatients] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [autoRefresh, setAutoRefresh] = useState(false);
  const [alertDismissed, setAlertDismissed] = useState(false);
  const [countdown, setCountdown] = useState(30);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const countdownRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const navigate = useNavigate();

  // Format "last updated" string
  const lastUpdatedStr = lastUpdated
    ? formatTimeWithSecondsIST(lastUpdated)
    : '—';

  const fetchAll = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    else setRefreshing(true);
    setError(null);
    try {
      // Always fetch stats — this is the critical call
      const statsRes = await api.get<DashboardStats>('/dashboard/stats');
      setStats(statsRes.data);
      setLastUpdated(new Date());

      // Fetch today's patients independently — failure here won't blank the dashboard
      try {
        const today = new Date().toISOString().slice(0, 10);
        const patientsRes = await api.get<Paginated<Customer>>('/customers', {
          params: {
            follow_up_date_from: today,
            follow_up_date_to: today,
            follow_up_status: 'follow_up_required',
            page_size: 10,
          },
        });
        setUpcomingPatients(patientsRes.data.items);
      } catch {
        setUpcomingPatients([]); // non-fatal — just show empty queue
      }
    } catch (err: any) {
      const msg = err?.response?.data?.detail || err?.message || 'Failed to load dashboard data';
      setError(msg);
    } finally {
      if (!silent) setLoading(false);
      else setRefreshing(false);
    }
  }, []);

  // Initial load
  useEffect(() => { fetchAll(false); }, [fetchAll]);

  // Auto-refresh logic
  useEffect(() => {
    if (autoRefresh) {
      setCountdown(30);
      countdownRef.current = setInterval(() => {
        setCountdown((c) => (c <= 1 ? 30 : c - 1));
      }, 1000);
      intervalRef.current = setInterval(() => {
        fetchAll(true);
        setCountdown(30);
      }, 30000);
    } else {
      if (intervalRef.current) clearInterval(intervalRef.current);
      if (countdownRef.current) clearInterval(countdownRef.current);
    }
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
      if (countdownRef.current) clearInterval(countdownRef.current);
    };
  }, [autoRefresh, fetchAll]);

  if (loading) return <DashboardSkeleton />;

  if (error || !stats) {
    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', py: 10, gap: 2 }}>
        <ErrorIcon sx={{ fontSize: 64, color: 'error.light' }} />
        <Typography variant="h6" fontWeight={700} color="error">
          {error || 'Dashboard data unavailable'}
        </Typography>
        <Typography variant="body2" color="text.secondary">
          {error?.includes('401') || error?.includes('token')
            ? 'Your session may have expired. Please log in again.'
            : 'Could not load dashboard statistics. The backend may be starting up.'}
        </Typography>
        <Box sx={{ display: 'flex', gap: 2, mt: 1 }}>
          <Button variant="contained" startIcon={<RefreshIcon />} onClick={() => fetchAll(false)}>
            Retry
          </Button>
          <Button variant="outlined" onClick={() => navigate('/login')}>
            Back to Login
          </Button>
        </Box>
      </Box>
    );
  }

  // ── Derived values ──────────────────────────────────────────────────────────
  const totalCustomers = stats.total_customers;
  const dispositionTotal = stats.follow_up_required_count + stats.no_reply_count + stats.not_required_count + stats.agent_intervention_count;
  const totalSentEver = stats.status_breakdown.reduce((a, b) => a + b.count, 0);
  const repliedCount = stats.status_breakdown.find((s) => s.status === 'replied')?.count ?? 0;
  const failedCount = stats.status_breakdown.find((s) => s.status === 'failed')?.count ?? 0;
  const hasAlerts = stats.followups_due_today > 0 || failedCount > 0;

  // Pie chart data for disposition
  const pieData = [
    { id: 0, value: stats.follow_up_required_count, label: 'Follow-up Required', color: '#d32f2f' },
    { id: 1, value: stats.no_reply_count,            label: 'No Reply',           color: '#ed6c02' },
    { id: 2, value: stats.not_required_count,        label: 'Not Required',       color: '#2e7d32' },
    { id: 3, value: stats.agent_intervention_count,  label: 'Agent Intervention', color: '#7b1fa2' },
  ].filter((d) => d.value > 0);

  // 7-day line chart
  const chartDates = stats.messages_last_7_days.map((d) => {
    const [, mm, dd] = (d.date as unknown as string).split('-');
    return `${dd}/${mm}`;
  });
  const chartCounts = stats.messages_last_7_days.map((d) => d.count);
  const hasChartData = chartCounts.some((c) => c > 0);

  return (
    <Box sx={{ pb: 4 }}>

      {/* ══════════════════════════════════════════════════════════════════════
          ALERT BANNER
      ══════════════════════════════════════════════════════════════════════ */}
      <Collapse in={hasAlerts && !alertDismissed}>
        <Box sx={{ mb: 2 }}>
          {stats.followups_due_today > 0 && (
            <Alert
              severity="warning" icon={<NotificationsActiveIcon />}
              action={
                <IconButton size="small" onClick={() => setAlertDismissed(true)}>
                  <CloseIcon fontSize="small" />
                </IconButton>
              }
              sx={{ mb: 1 }}
            >
              <strong>{stats.followups_due_today} patient{stats.followups_due_today > 1 ? 's' : ''}</strong> require follow-up today.{' '}
              <Button size="small" sx={{ ml: 1 }} onClick={() => navigate('/customers')}>View Patients →</Button>
            </Alert>
          )}
          {failedCount > 0 && (
            <Alert
              severity="error" icon={<ErrorIcon />}
              action={
                <IconButton size="small" onClick={() => setAlertDismissed(true)}>
                  <CloseIcon fontSize="small" />
                </IconButton>
              }
            >
              <strong>{failedCount} WhatsApp message{failedCount > 1 ? 's' : ''}</strong> failed to deliver.{' '}
              <Button size="small" sx={{ ml: 1 }} onClick={() => navigate('/customers')}>Review →</Button>
            </Alert>
          )}
        </Box>
      </Collapse>

      {/* ══════════════════════════════════════════════════════════════════════
          HEADER ROW
      ══════════════════════════════════════════════════════════════════════ */}
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 3, flexWrap: 'wrap', gap: 1 }}>
        <Box>
          <Typography variant="h5" fontWeight={800} sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <SpeedIcon sx={{ color: NAVY }} /> Dashboard
          </Typography>
          <Typography variant="body2" color="text.secondary">
            {totalCustomers} total patients · Last updated: {lastUpdatedStr}
          </Typography>
        </Box>
        <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
          <Tooltip title={autoRefresh ? `Auto-refresh: ${countdown}s` : 'Enable auto-refresh (30s)'}>
            <Button
              size="small"
              variant={autoRefresh ? 'contained' : 'outlined'}
              startIcon={<AutorenewIcon sx={{ animation: autoRefresh ? 'spin 2s linear infinite' : 'none',
                '@keyframes spin': { '0%': { transform: 'rotate(0deg)' }, '100%': { transform: 'rotate(360deg)' } },
              }} />}
              onClick={() => setAutoRefresh(!autoRefresh)}
              sx={{ minWidth: 140 }}
            >
              {autoRefresh ? `Auto: ${countdown}s` : 'Auto-Refresh'}
            </Button>
          </Tooltip>
          <Tooltip title="Refresh now">
            <IconButton size="small" onClick={() => fetchAll(true)} disabled={refreshing}>
              {refreshing ? <CircularProgress size={18} /> : <RefreshIcon />}
            </IconButton>
          </Tooltip>
          <Button size="small" variant="outlined" startIcon={<FilterListIcon />}
            onClick={() => navigate('/customers')}>
            Filter Patients
          </Button>
          <Button size="small" variant="outlined" startIcon={<DownloadIcon />}
            href="/api/v1/reports/customers/excel" download>
            Export Report
          </Button>
        </Stack>
      </Box>

      {/* ══════════════════════════════════════════════════════════════════════
          SECTION 1 — TOP KPI STRIP
      ══════════════════════════════════════════════════════════════════════ */}
      <SectionLabel icon={<SpeedIcon fontSize="small" />}>Key Metrics</SectionLabel>
      <Grid container spacing={2} mb={3}>
        <Grid item xs={6} sm={4} md>
          <KpiCard
            title="Total Patients"
            value={totalCustomers}
            icon={<PeopleIcon fontSize="small" />}
            color={NAVY}
            subtitle="Registered in system"
            onClick={() => navigate('/customers')}
          />
        </Grid>
        <Grid item xs={6} sm={4} md>
          <KpiCard
            title="Follow-up Required"
            value={stats.follow_up_required_count}
            icon={<WarningAmberIcon fontSize="small" />}
            color="#d32f2f"
            subtitle={dispositionTotal > 0 ? `${Math.round((stats.follow_up_required_count / dispositionTotal) * 100)}% of cases` : ''}
            onClick={() => navigate('/customers')}
          />
        </Grid>
        <Grid item xs={6} sm={4} md>
          <KpiCard
            title="Not Required"
            value={stats.not_required_count}
            icon={<CheckCircleOutlineIcon fontSize="small" />}
            color="#2e7d32"
            subtitle={dispositionTotal > 0 ? `${Math.round((stats.not_required_count / dispositionTotal) * 100)}% of cases` : ''}
            onClick={() => navigate('/customers')}
          />
        </Grid>
        <Grid item xs={6} sm={4} md>
          <KpiCard
            title="No Reply"
            value={stats.no_reply_count}
            icon={<PeopleIcon fontSize="small" />}
            color="#ed6c02"
            subtitle={dispositionTotal > 0 ? `${Math.round((stats.no_reply_count / dispositionTotal) * 100)}% of cases` : ''}
            onClick={() => navigate('/customers')}
          />
        </Grid>
        <Grid item xs={6} sm={4} md>
          <KpiCard
            title="Agent Intervention"
            value={stats.agent_intervention_count}
            icon={<ReplyIcon fontSize="small" />}
            color="#7b1fa2"
            subtitle={dispositionTotal > 0 ? `${Math.round((stats.agent_intervention_count / dispositionTotal) * 100)}% of cases` : ''}
            onClick={() => navigate('/customers')}
          />
        </Grid>
      </Grid>

      {/* ══════════════════════════════════════════════════════════════════════
          SECTION 2 — DISPOSITION PIE + COMPLETION GAUGE + QUICK ACTIONS
      ══════════════════════════════════════════════════════════════════════ */}
      <SectionLabel icon={<AssessmentIcon fontSize="small" />}>Patient Overview</SectionLabel>
      <Grid container spacing={2} mb={3}>

        {/* Donut chart — disposition */}
        <Grid item xs={12} md={4}>
          <Card sx={{ height: '100%' }}>
            <CardContent>
              <Typography variant="h6" fontWeight={700} mb={0.5}>Patient Disposition</Typography>
              <Typography variant="caption" color="text.secondary" display="block" mb={1}>
                Follow-up status distribution
              </Typography>
              {dispositionTotal === 0 ? (
                <Box sx={{ textAlign: 'center', py: 5, color: 'text.secondary' }}>
                  <PeopleIcon sx={{ fontSize: 48, mb: 1, opacity: 0.3 }} />
                  <Typography variant="body2">No disposition data yet</Typography>
                </Box>
              ) : (
                <>
                  <PieChart
                    series={[{
                      data: pieData,
                      innerRadius: 55,
                      outerRadius: 90,
                      paddingAngle: 3,
                      cornerRadius: 4,
                      cx: 120,
                    }]}
                    height={200}
                    slotProps={{ legend: { hidden: true } }}
                  />
                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.8, mt: 1 }}>
                    {pieData.map((d) => (
                      <Box key={d.id} sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                          <Box sx={{ width: 10, height: 10, borderRadius: '50%', bgcolor: d.color }} />
                          <Typography variant="caption">{d.label}</Typography>
                        </Box>
                        <Box sx={{ display: 'flex', gap: 1, alignItems: 'center' }}>
                          <Typography variant="caption" fontWeight={700}>{d.value}</Typography>
                          <Typography variant="caption" color="text.secondary">
                            ({Math.round((d.value / dispositionTotal) * 100)}%)
                          </Typography>
                        </Box>
                      </Box>
                    ))}
                  </Box>
                </>
              )}
            </CardContent>
          </Card>
        </Grid>

        {/* Disposition Summary */}
        <Grid item xs={12} md={4}>
          <Card sx={{ height: '100%' }}>
            <CardContent>
              <Typography variant="h6" fontWeight={700} mb={0.5}>Disposition Summary</Typography>
              <Typography variant="caption" color="text.secondary" display="block" mb={2}>
                All patients by follow-up outcome
              </Typography>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                {[
                  { label: 'Follow-up Required', value: stats.follow_up_required_count, color: '#d32f2f' },
                  { label: 'No Reply', value: stats.no_reply_count, color: '#ed6c02' },
                  { label: 'Not Required', value: stats.not_required_count, color: '#2e7d32' },
                  { label: 'Agent Intervention', value: stats.agent_intervention_count, color: '#7b1fa2' },
                ].map((item) => {
                  const pct = dispositionTotal > 0 ? Math.round((item.value / dispositionTotal) * 100) : 0;
                  return (
                    <Box key={item.label}>
                      <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.4 }}>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                          <Box sx={{ width: 10, height: 10, borderRadius: '50%', bgcolor: item.color }} />
                          <Typography variant="body2" fontWeight={600}>{item.label}</Typography>
                        </Box>
                        <Box sx={{ display: 'flex', gap: 1, alignItems: 'center' }}>
                          <Typography variant="body2" fontWeight={800}>{item.value}</Typography>
                          <Typography variant="caption" color="text.secondary">({pct}%)</Typography>
                        </Box>
                      </Box>
                      <LinearProgress
                        variant="determinate"
                        value={pct}
                        sx={{
                          height: 6, borderRadius: 3, bgcolor: 'grey.100',
                          '& .MuiLinearProgress-bar': { bgcolor: item.color, borderRadius: 3 },
                        }}
                      />
                    </Box>
                  );
                })}
              </Box>
              {dispositionTotal > 0 && (
                <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1.5 }}>
                  {dispositionTotal} patients with disposition set
                </Typography>
              )}
            </CardContent>
          </Card>
        </Grid>

        {/* Quick Actions */}
        <Grid item xs={12} md={4}>
          <Card sx={{ height: '100%' }}>
            <CardContent>
              <Typography variant="h6" fontWeight={700} mb={0.5}>Quick Actions</Typography>
              <Typography variant="caption" color="text.secondary" display="block" mb={2}>
                Common tasks and shortcuts
              </Typography>
              <Stack spacing={1.5}>
                <Button
                  fullWidth variant="contained" startIcon={<AddIcon />}
                  onClick={() => navigate('/customers')}
                  sx={{ bgcolor: NAVY, justifyContent: 'flex-start', py: 1 }}
                >
                  Add New Patient
                </Button>
                <Button
                  fullWidth variant="outlined" startIcon={<UploadFileIcon />}
                  onClick={() => navigate('/upload')}
                  sx={{ justifyContent: 'flex-start', py: 1 }}
                >
                  Upload Patient CSV
                </Button>
                <Button
                  fullWidth variant="outlined" startIcon={<PeopleIcon />}
                  onClick={() => navigate('/customers')}
                  sx={{ justifyContent: 'flex-start', py: 1 }}
                >
                  View All Patients
                </Button>
                <Button
                  fullWidth variant="outlined" startIcon={<DownloadIcon />}
                  href="/api/v1/reports/customers/excel" download
                  sx={{ justifyContent: 'flex-start', py: 1 }}
                >
                  Download Excel Report
                </Button>
                <Button
                  fullWidth variant="outlined" startIcon={<AssessmentIcon />}
                  href="/api/v1/reports/customers/pdf" download
                  sx={{ justifyContent: 'flex-start', py: 1 }}
                >
                  Download PDF Report
                </Button>
              </Stack>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* ══════════════════════════════════════════════════════════════════════
          SECTION 3 — TODAY'S WHATSAPP ACTIVITY
      ══════════════════════════════════════════════════════════════════════ */}
      <SectionLabel icon={<SendIcon fontSize="small" />}>Today's WhatsApp Activity</SectionLabel>
      <Grid container spacing={2} mb={3}>
        {[
          { title: "Sent", value: stats.sent_today, icon: <SendIcon fontSize="small" />, color: "#25a9e0" },
          { title: "Delivered", value: stats.delivered_today, icon: <DoneAllIcon fontSize="small" />, color: "#2e7d32" },
          { title: "Read", value: stats.read_today, icon: <MarkEmailReadIcon fontSize="small" />, color: "#0288d1" },
          { title: "Replied", value: stats.replied_today, icon: <ReplyIcon fontSize="small" />, color: "#7b1fa2" },
          { title: "Failed", value: stats.failed_today, icon: <ErrorIcon fontSize="small" />, color: "#d32f2f" },
          { title: "Pending", value: stats.pending_followups, icon: <ScheduleIcon fontSize="small" />, color: "#ed6c02" },
        ].map((item) => (
          <Grid item xs={6} sm={4} md={2} key={item.title}>
            <KpiCard {...item} />
          </Grid>
        ))}
      </Grid>

      {/* ══════════════════════════════════════════════════════════════════════
          SECTION 5 — MESSAGE TREND + STATUS BREAKDOWN
      ══════════════════════════════════════════════════════════════════════ */}
      <SectionLabel icon={<TrendingUpIcon fontSize="small" />}>Message Trends</SectionLabel>
      <Grid container spacing={2} mb={3}>
        {/* Line chart — 7-day trend */}
        <Grid item xs={12} md={8}>
          <Card>
            <CardContent>
              <Typography variant="h6" fontWeight={700} mb={0.5}>Messages — Last 7 Days</Typography>
              <Typography variant="caption" color="text.secondary" display="block" mb={1}>
                Daily outbound message volume
              </Typography>
              {!hasChartData ? (
                <Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}>
                  <TrendingUpIcon sx={{ fontSize: 48, opacity: 0.3, mb: 1 }} />
                  <Typography>No messages in the last 7 days</Typography>
                </Box>
              ) : (
                <LineChart
                  height={280}
                  xAxis={[{ scaleType: 'point', data: chartDates }]}
                  series={[{
                    data: chartCounts,
                    area: true,
                    color: '#25a9e0',
                    label: 'Messages',
                    showMark: true,
                  }]}
                  margin={{ top: 16, right: 16, bottom: 32, left: 40 }}
                  sx={{
                    '& .MuiAreaElement-root': { fill: 'url(#lineGrad)', fillOpacity: 0.3 },
                  }}
                />
              )}
            </CardContent>
          </Card>
        </Grid>

        {/* Status breakdown bars */}
        <Grid item xs={12} md={4}>
          <Card sx={{ height: '100%' }}>
            <CardContent>
              <Typography variant="h6" fontWeight={700} mb={0.5}>All-time Status Breakdown</Typography>
              <Typography variant="caption" color="text.secondary" display="block" mb={2}>
                Cumulative WhatsApp message statuses
              </Typography>
              {stats.status_breakdown.length === 0 ? (
                <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
                  <Typography variant="body2">No data yet</Typography>
                </Box>
              ) : (
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                  {[...stats.status_breakdown]
                    .sort((a, b) => b.count - a.count)
                    .map((s) => {
                      const maxCount = Math.max(...stats.status_breakdown.map((x) => x.count), 1);
                      const pct = Math.round((s.count / maxCount) * 100);
                      const barColor = STATUS_COLORS[s.status] || '#757575';
                      return (
                        <Box key={s.status}>
                          <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.3 }}>
                            <Typography variant="body2" textTransform="capitalize" fontWeight={500}>
                              {s.status.replace('_', ' ')}
                            </Typography>
                            <Typography variant="body2" fontWeight={700}>{s.count}</Typography>
                          </Box>
                          <LinearProgress variant="determinate" value={pct}
                            sx={{
                              height: 7, borderRadius: 3, bgcolor: 'grey.100',
                              '& .MuiLinearProgress-bar': { bgcolor: barColor, borderRadius: 3 },
                            }}
                          />
                        </Box>
                      );
                    })}
                  <Divider sx={{ mt: 1 }} />
                  <Typography variant="caption" color="text.secondary">
                    Total: {totalSentEver} messages across {totalCustomers} patients
                  </Typography>
                </Box>
              )}
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* ══════════════════════════════════════════════════════════════════════
          SECTION 6 — TODAY'S FOLLOW-UP STATUS CARDS
      ══════════════════════════════════════════════════════════════════════ */}
      <SectionLabel icon={<CheckCircleOutlineIcon fontSize="small" />}>Today's Follow-up Status Overview</SectionLabel>
      {(() => {
        const todayTotal = stats.today_follow_up_required_count + stats.today_no_reply_count
          + stats.today_not_required_count + stats.today_agent_intervention_count;
        const todayCards: { title: string; value: number; color: string; bgcolor: string; icon: React.ReactNode; noBar?: boolean }[] = [
          {
            title: 'Messages Sent Today', value: stats.customers_messaged_today,
            color: NAVY, bgcolor: '#e8ecf7', icon: <SendIcon fontSize="small" />, noBar: true,
          },
          {
            title: 'Follow-up Required', value: stats.today_follow_up_required_count,
            color: '#d32f2f', bgcolor: '#fdecea', icon: <WarningAmberIcon fontSize="small" />,
          },
          {
            title: 'Not Required', value: stats.today_not_required_count,
            color: '#2e7d32', bgcolor: '#e8f5e9', icon: <CheckCircleOutlineIcon fontSize="small" />,
          },
          {
            title: 'No Reply', value: stats.today_no_reply_count,
            color: '#ed6c02', bgcolor: '#fff3e0', icon: <PeopleIcon fontSize="small" />,
          },
          {
            title: 'Agent Intervention', value: stats.today_agent_intervention_count,
            color: '#7b1fa2', bgcolor: '#f3e5f5', icon: <ReplyIcon fontSize="small" />,
          },
        ];
        if (stats.sent_today === 0 && todayTotal === 0) {
          return (
            <Card sx={{ mb: 3 }}>
              <CardContent sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
                <EventIcon sx={{ fontSize: 40, opacity: 0.3, mb: 1 }} />
                <Typography variant="body1" fontWeight={600}>No activity for today yet</Typography>
                <Typography variant="body2">Messages sent and follow-up statuses for today will appear here.</Typography>
              </CardContent>
            </Card>
          );
        }
        return (
          <Grid container spacing={2} mb={3}>
            {todayCards.map((item) => (
              <Grid item xs={6} sm={4} md key={item.title}>
                <Card sx={{ height: '100%', borderLeft: `5px solid ${item.color}` }}>
                  <CardContent>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
                      <Box sx={{ bgcolor: item.bgcolor, borderRadius: 2, p: 1, color: item.color }}>{item.icon}</Box>
                    </Box>
                    <Typography variant="h3" fontWeight={800}>{item.value}</Typography>
                    <Typography variant="body2" color="text.secondary" mt={0.5}>{item.title}</Typography>
                    {!item.noBar && (
                      <Box sx={{ mt: 1.5 }}>
                        {todayTotal > 0 && (
                          <>
                            <LinearProgress
                              variant="determinate"
                              value={Math.min(Math.round((item.value / todayTotal) * 100), 100)}
                              sx={{
                                height: 6, borderRadius: 3, bgcolor: 'grey.100',
                                '& .MuiLinearProgress-bar': { bgcolor: item.color, borderRadius: 3 },
                              }}
                            />
                            <Typography variant="caption" color="text.secondary">
                              {Math.round((item.value / todayTotal) * 100)}% of today's patients
                            </Typography>
                          </>
                        )}
                      </Box>
                    )}
                  </CardContent>
                </Card>
              </Grid>
            ))}
          </Grid>
        );
      })()}

      {/* ══════════════════════════════════════════════════════════════════════
          SECTION 7 — SPECIALTY + WEEKDAY
      ══════════════════════════════════════════════════════════════════════ */}
      <SectionLabel icon={<LocalHospitalIcon fontSize="small" />}>Specialty & Schedule Analysis</SectionLabel>
      <Grid container spacing={2} mb={3}>
        {/* Specialty breakdown */}
        <Grid item xs={12} md={7}>
          <Card sx={{ height: '100%' }}>
            <CardContent>
              <Typography variant="h6" fontWeight={700} mb={0.5}>Follow-ups by Specialty</Typography>
              <Typography variant="caption" color="text.secondary" display="block" mb={2}>
                Top specialties by patient volume
              </Typography>
              {stats.specialty_followup_breakdown.length === 0 ? (
                <Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}>
                  <LocalHospitalIcon sx={{ fontSize: 48, opacity: 0.3, mb: 1 }} />
                  <Typography>No specialty data — add specialty to patient records</Typography>
                </Box>
              ) : (
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                  {stats.specialty_followup_breakdown.map((s) => {
                    const notRequiredPct = s.total > 0 ? Math.round((s.not_required / s.total) * 100) : 0;
                    const requiredPct = s.total > 0 ? Math.round((s.follow_up_required / s.total) * 100) : 0;
                    const noReplyPct = 100 - notRequiredPct - requiredPct;
                    return (
                      <Box key={s.specialty}>
                        <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.3, alignItems: 'center' }}>
                          <Typography variant="body2" fontWeight={600}>{s.specialty}</Typography>
                          <Box sx={{ display: 'flex', gap: 0.5, alignItems: 'center' }}>
                            <Chip label={`${s.total} pts`} size="small" sx={{ height: 18, fontSize: '0.68rem' }} />
                            <Chip label={`${notRequiredPct}% not req`} size="small"
                              sx={{ height: 18, fontSize: '0.68rem', bgcolor: '#e8f5e9', color: '#2e7d32', fontWeight: 700 }} />
                            {requiredPct > 0 && (
                              <Chip label={`${requiredPct}% req`} size="small"
                                sx={{ height: 18, fontSize: '0.68rem', bgcolor: '#fdecea', color: '#d32f2f', fontWeight: 700 }} />
                            )}
                          </Box>
                        </Box>
                        <Box sx={{ display: 'flex', height: 8, borderRadius: 4, overflow: 'hidden', bgcolor: 'grey.100' }}>
                          <Box sx={{ width: `${notRequiredPct}%`, bgcolor: '#2e7d32' }} />
                          <Box sx={{ width: `${requiredPct}%`, bgcolor: '#d32f2f' }} />
                          <Box sx={{ width: `${Math.max(noReplyPct, 0)}%`, bgcolor: '#ed6c02', opacity: 0.5 }} />
                        </Box>
                      </Box>
                    );
                  })}
                  <Box sx={{ display: 'flex', gap: 2, mt: 0.5 }}>
                    {[['#2e7d32', 'Not Required'], ['#d32f2f', 'Required'], ['#ed6c02', 'No Reply']].map(([c, l]) => (
                      <Box key={l} sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                        <Box sx={{ width: 10, height: 10, borderRadius: 1, bgcolor: c, opacity: l === 'No Reply' ? 0.5 : 1 }} />
                        <Typography variant="caption" color="text.secondary">{l}</Typography>
                      </Box>
                    ))}
                  </Box>
                </Box>
              )}
            </CardContent>
          </Card>
        </Grid>

        {/* Weekday distribution */}
        <Grid item xs={12} md={5}>
          <Card sx={{ height: '100%' }}>
            <CardContent>
              <Typography variant="h6" fontWeight={700} mb={0.5}>Follow-ups by Weekday</Typography>
              <Typography variant="caption" color="text.secondary" display="block" mb={1}>
                Distribution of scheduled follow-up days
              </Typography>
              {stats.weekday_followups.every((w) => w.count === 0) ? (
                <Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}>
                  <EventIcon sx={{ fontSize: 48, opacity: 0.3, mb: 1 }} />
                  <Typography>No follow-up dates set yet</Typography>
                </Box>
              ) : (
                <BarChart
                  height={240}
                  xAxis={[{ scaleType: 'band', data: stats.weekday_followups.map((w) => w.weekday) }]}
                  series={[{
                    data: stats.weekday_followups.map((w) => w.count),
                    color: NAVY, label: 'Follow-ups',
                  }]}
                  margin={{ top: 10, right: 16, bottom: 28, left: 32 }}
                />
              )}
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* ══════════════════════════════════════════════════════════════════════
          SECTION 8 — DEMOGRAPHICS
      ══════════════════════════════════════════════════════════════════════ */}
      <SectionLabel icon={<PersonIcon fontSize="small" />}>Demographics Analysis</SectionLabel>
      <Grid container spacing={2} mb={3}>
        {/* Gender breakdown */}
        <Grid item xs={12} md={5}>
          <Card sx={{ height: '100%' }}>
            <CardContent>
              <Typography variant="h6" fontWeight={700} mb={0.5}>Follow-up Status by Gender</Typography>
              <Typography variant="caption" color="text.secondary" display="block" mb={2}>
                Completion breakdown across genders
              </Typography>
              {stats.gender_followup_breakdown.length === 0 ? (
                <Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}>
                  <PersonIcon sx={{ fontSize: 48, opacity: 0.3, mb: 1 }} />
                  <Typography>No gender data — add gender to patient records</Typography>
                </Box>
              ) : (
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
                  {stats.gender_followup_breakdown.map((g) => {
                    const notRequiredPct = g.total > 0 ? Math.round((g.not_required_count / g.total) * 100) : 0;
                    const requiredPct = g.total > 0 ? Math.round((g.follow_up_required_count / g.total) * 100) : 0;
                    const genderColors: Record<string, string> = { Male: '#1565c0', Female: '#c62828', Other: '#6a1b9a' };
                    const gColor = genderColors[g.gender] || '#455a64';
                    return (
                      <Box key={g.gender}>
                        <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5 }}>
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                            <Box sx={{ width: 10, height: 10, borderRadius: '50%', bgcolor: gColor }} />
                            <Typography variant="body2" fontWeight={700}>{g.gender}</Typography>
                          </Box>
                          <Box sx={{ display: 'flex', gap: 0.5 }}>
                            <Chip label={`${g.total} pts`} size="small" sx={{ height: 20, fontSize: '0.7rem' }} />
                            <Chip label={`${notRequiredPct}% not req`} size="small"
                              sx={{ height: 20, fontSize: '0.7rem', bgcolor: '#e8f5e9', color: '#2e7d32', fontWeight: 700 }} />
                          </Box>
                        </Box>
                        <LinearProgress variant="determinate" value={notRequiredPct}
                          sx={{
                            height: 8, borderRadius: 4, bgcolor: 'grey.100',
                            '& .MuiLinearProgress-bar': { bgcolor: '#2e7d32' },
                          }}
                        />
                        <Typography variant="caption" color="text.secondary">
                          {g.not_required_count} not req · {g.follow_up_required_count} required · {requiredPct}% pending
                        </Typography>
                      </Box>
                    );
                  })}
                </Box>
              )}
            </CardContent>
          </Card>
        </Grid>

        {/* Age bracket stacked bar */}
        <Grid item xs={12} md={7}>
          <Card sx={{ height: '100%' }}>
            <CardContent>
              <Typography variant="h6" fontWeight={700} mb={0.5}>Follow-up Status by Age Group</Typography>
              <Typography variant="caption" color="text.secondary" display="block" mb={1}>
                Age bracket distribution with follow-up outcomes
              </Typography>
              {stats.age_bracket_breakdown.every((a) => a.total === 0) ? (
                <Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}>
                  <PersonIcon sx={{ fontSize: 48, opacity: 0.3, mb: 1 }} />
                  <Typography>No age data — add age to patient records</Typography>
                </Box>
              ) : (
                <BarChart
                  height={260}
                  xAxis={[{ scaleType: 'band', data: stats.age_bracket_breakdown.map((a) => a.bracket) }]}
                  series={[
                    {
                      data: stats.age_bracket_breakdown.map((a) => a.follow_up_required_count),
                      label: 'Follow-up Required', color: '#d32f2f', stack: 'age',
                    },
                    {
                      data: stats.age_bracket_breakdown.map((a) => a.not_required_count),
                      label: 'Not Required', color: '#2e7d32', stack: 'age',
                    },
                    {
                      data: stats.age_bracket_breakdown.map(
                        (a) => a.total - a.follow_up_required_count - a.not_required_count
                      ),
                      label: 'No Reply', color: '#ed6c02', stack: 'age',
                    },
                  ]}
                  margin={{ top: 16, right: 16, bottom: 32, left: 40 }}
                />
              )}
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* ══════════════════════════════════════════════════════════════════════
          SECTION 9 — UPCOMING FOLLOW-UPS (PATIENTS DUE TODAY)
      ══════════════════════════════════════════════════════════════════════ */}
      <SectionLabel icon={<EventIcon fontSize="small" />}>Today's Follow-up Queue</SectionLabel>
      <Card sx={{ mb: 3 }}>
        <CardContent>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
            <Box>
              <Typography variant="h6" fontWeight={700}>Patients Due Today</Typography>
              <Typography variant="caption" color="text.secondary">
                Patients with follow-up required on {formatFullDateIST(new Date())}
              </Typography>
            </Box>
            <Button size="small" variant="outlined" endIcon={<ArrowForwardIcon />}
              onClick={() => navigate('/customers')}>
              View All
            </Button>
          </Box>
          {upcomingPatients.length === 0 ? (
            <Box sx={{ textAlign: 'center', py: 5, color: 'text.secondary' }}>
              <CheckCircleIcon sx={{ fontSize: 48, color: 'success.main', mb: 1, opacity: 0.7 }} />
              <Typography variant="body1" fontWeight={600} color="success.main">All caught up!</Typography>
              <Typography variant="body2">No follow-ups scheduled for today.</Typography>
            </Box>
          ) : (
            <TableContainer>
              <Table size="small">
                <TableHead>
                  <TableRow sx={{ bgcolor: 'grey.50' }}>
                    <TableCell><strong>Patient</strong></TableCell>
                    <TableCell><strong>Phone</strong></TableCell>
                    <TableCell><strong>Specialty</strong></TableCell>
                    <TableCell><strong>Age / Gender</strong></TableCell>
                    <TableCell><strong>Scheduled Time</strong></TableCell>
                    <TableCell><strong>WhatsApp Status</strong></TableCell>
                    <TableCell><strong>Action</strong></TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {upcomingPatients.map((p) => (
                    <TableRow key={p.id} hover>
                      <TableCell>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                          <Avatar sx={{ width: 28, height: 28, bgcolor: NAVY, fontSize: 12 }}>
                            {p.name.charAt(0).toUpperCase()}
                          </Avatar>
                          <Typography variant="body2" fontWeight={600}>{p.name}</Typography>
                        </Box>
                      </TableCell>
                      <TableCell>
                        <Typography variant="body2">{p.phone}</Typography>
                      </TableCell>
                      <TableCell>
                        {p.specialty
                          ? <Chip label={p.specialty} size="small" sx={{ height: 20, fontSize: '0.7rem' }} />
                          : <Typography variant="body2" color="text.disabled">—</Typography>}
                      </TableCell>
                      <TableCell>
                        <Typography variant="body2">
                          {p.age ?? '?'}{p.gender ? ` · ${p.gender[0]}` : ''}
                        </Typography>
                      </TableCell>
                      <TableCell>
                        {p.follow_up_time ? (
                          <Chip
                            icon={<ScheduleIcon sx={{ fontSize: '14px !important' }} />}
                            label={formatTimeIST(p.follow_up_time)}
                            size="small" color="warning"
                            sx={{ height: 22, fontSize: '0.72rem' }}
                          />
                        ) : (
                          <Typography variant="body2" color="text.disabled">Not set</Typography>
                        )}
                      </TableCell>
                      <TableCell>
                        <Chip
                          label={p.status}
                          size="small"
                          sx={{
                            height: 20, fontSize: '0.7rem',
                            bgcolor: `${STATUS_COLORS[p.status] || '#757575'}20`,
                            color: STATUS_COLORS[p.status] || '#757575',
                            fontWeight: 700,
                          }}
                        />
                      </TableCell>
                      <TableCell>
                        <Button size="small" variant="text"
                          onClick={() => navigate(`/customers/${p.id}/chat`)}
                          endIcon={<ArrowForwardIcon sx={{ fontSize: 12 }} />}
                          sx={{ fontSize: '0.72rem', p: 0.5 }}>
                          Chat
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          )}
        </CardContent>
      </Card>

      {/* ══════════════════════════════════════════════════════════════════════
          SECTION 10 — SYSTEM STATUS SUMMARY
      ══════════════════════════════════════════════════════════════════════ */}
      <SectionLabel icon={<CheckCircleOutlineIcon fontSize="small" />}>System Summary</SectionLabel>
      <Grid container spacing={2} mb={2}>
        <Grid item xs={12} md={6}>
          <Card>
            <CardContent>
              <Typography variant="h6" fontWeight={700} mb={2}>Platform Health</Typography>
              <List dense disablePadding>
                {[
                  {
                    label: 'Total Patients Registered',
                    value: `${totalCustomers}`,
                    icon: <PeopleIcon fontSize="small" sx={{ color: NAVY }} />,
                  },
                  {
                    label: 'Total Messages Sent (All Time)',
                    value: `${totalSentEver}`,
                    icon: <SendIcon fontSize="small" sx={{ color: '#25a9e0' }} />,
                  },
                  {
                    label: 'Overall Response Rate',
                    value: totalSentEver > 0 ? `${Math.round((repliedCount / totalSentEver) * 100)}%` : '—',
                    icon: <ReplyIcon fontSize="small" sx={{ color: '#7b1fa2' }} />,
                  },
                  {
                    label: 'Not Required Rate',
                    value: `${stats.followup_completion_rate}%`,
                    icon: <CheckCircleIcon fontSize="small" sx={{ color: 'success.main' }} />,
                  },
                  {
                    label: 'Patients with Failed Messages',
                    value: `${failedCount}`,
                    icon: <ErrorIcon fontSize="small" sx={{ color: failedCount > 0 ? 'error.main' : 'text.disabled' }} />,
                  },
                  {
                    label: 'Follow-ups Due Today',
                    value: `${stats.followups_due_today}`,
                    icon: <EventIcon fontSize="small" sx={{ color: stats.followups_due_today > 0 ? 'warning.main' : 'text.disabled' }} />,
                  },
                ].map((row) => (
                  <ListItem key={row.label} disableGutters
                    sx={{ py: 0.8, borderBottom: '1px solid', borderColor: 'divider' }}>
                    <ListItemAvatar sx={{ minWidth: 36 }}>
                      {row.icon}
                    </ListItemAvatar>
                    <ListItemText
                      primary={row.label}
                      primaryTypographyProps={{ variant: 'body2', color: 'text.secondary' }}
                    />
                    <Typography variant="body2" fontWeight={700}>{row.value}</Typography>
                  </ListItem>
                ))}
              </List>
            </CardContent>
          </Card>
        </Grid>
        <Grid item xs={12} md={6}>
          <Card sx={{ height: '100%' }}>
            <CardContent>
              <Typography variant="h6" fontWeight={700} mb={2}>Today's Activity Summary</Typography>
              <Grid container spacing={1.5}>
                {[
                  { label: 'Messages Sent', value: stats.sent_today, color: '#25a9e0', max: Math.max(stats.sent_today, 1) },
                  { label: 'Delivered', value: stats.delivered_today, color: '#2e7d32', max: Math.max(stats.sent_today, 1) },
                  { label: 'Read', value: stats.read_today, color: '#0288d1', max: Math.max(stats.sent_today, 1) },
                  { label: 'Replied', value: stats.replied_today, color: '#7b1fa2', max: Math.max(stats.sent_today, 1) },
                  { label: 'Failed', value: stats.failed_today, color: '#d32f2f', max: Math.max(stats.sent_today, 1) },
                  { label: 'Pending', value: stats.pending_followups, color: '#ed6c02', max: Math.max(stats.pending_followups, 1) },
                ].map((item) => (
                  <Grid item xs={12} key={item.label}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <Typography variant="body2" color="text.secondary" sx={{ minWidth: 110 }}>{item.label}</Typography>
                      <Box sx={{ flex: 1 }}>
                        <LinearProgress
                          variant="determinate"
                          value={Math.min(Math.round((item.value / item.max) * 100), 100)}
                          sx={{
                            height: 8, borderRadius: 4, bgcolor: 'grey.100',
                            '& .MuiLinearProgress-bar': { bgcolor: item.color },
                          }}
                        />
                      </Box>
                      <Typography variant="body2" fontWeight={700} sx={{ minWidth: 28, textAlign: 'right' }}>
                        {item.value}
                      </Typography>
                    </Box>
                  </Grid>
                ))}
              </Grid>
              <Divider sx={{ my: 2 }} />
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <Typography variant="caption" color="text.secondary">
                  Last refreshed: {lastUpdatedStr}
                </Typography>
                <Button size="small" startIcon={<RefreshIcon fontSize="small" />}
                  onClick={() => fetchAll(true)} disabled={refreshing}>
                  {refreshing ? 'Refreshing…' : 'Refresh Now'}
                </Button>
              </Box>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* Footer */}
      <Box sx={{ textAlign: 'center', pt: 2 }}>
        <Typography variant="caption" color="text.disabled">
          © {new Date().getFullYear()} Apollo HealthAxis · Patient Follow-up Platform · Data auto-updates every 30s when enabled
        </Typography>
      </Box>
    </Box>
  );
}
