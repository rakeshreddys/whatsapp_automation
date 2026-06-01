import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Alert, Box, Button, Card, CardContent, Container, TextField, Typography,
} from '@mui/material';
import { useAuth } from '../contexts/AuthContext';

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await login(email, password);
      navigate('/');
    } catch (err: unknown) {
      const ax = err as { response?: { status?: number; data?: { detail?: string } }; message?: string };
      if (ax.response?.status === 401) {
        setError('Invalid email or password');
      } else if (ax.response?.data?.detail) {
        setError(String(ax.response.data.detail));
      } else {
        setError(ax.message || 'Could not reach the server. Is the backend running on port 8000?');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <Box sx={{ minHeight: '100vh', display: 'flex', alignItems: 'center', bgcolor: '#1d2b6b' }}>
      <Container maxWidth="sm">
        <Card elevation={8}>
          <CardContent sx={{ p: 4 }}>
            <Box sx={{ textAlign: 'center', mb: 3 }}>
              <img
                src="/apollo-logo.png"
                alt="Apollo HealthAxis"
                style={{ height: 56, objectFit: 'contain', marginBottom: 8 }}
              />
              <Typography variant="h5" fontWeight={800} mt={0.5} color="#1d2b6b">
                Apollo HealthAxis
              </Typography>
              <Typography variant="body2" color="text.secondary" fontWeight={500}>
                Patient Follow-up Platform
              </Typography>
            </Box>
            {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
            <form onSubmit={handleSubmit}>
              <TextField
                fullWidth label="Email" type="email" margin="normal"
                value={email} onChange={(e) => setEmail(e.target.value)} required
              />
              <TextField
                fullWidth label="Password" type="password" margin="normal"
                value={password} onChange={(e) => setPassword(e.target.value)} required
              />
              <Button fullWidth type="submit" variant="contained" size="large" sx={{ mt: 2 }} disabled={loading}>
                {loading ? 'Signing in...' : 'Sign In'}
              </Button>
            </form>
          </CardContent>
        </Card>
      </Container>
    </Box>
  );
}
