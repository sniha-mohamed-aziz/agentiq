import axios from 'axios';

const api = axios.create({ baseURL: '/api', timeout: 30000 });

api.interceptors.request.use(config => {
  const token = localStorage.getItem('agentiq_token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  res => res,
  err => {
    if (err.response?.status === 401) {
      localStorage.removeItem('agentiq_token');
      if (!window.location.pathname.includes('/login')) window.location.href = '/login';
    }
    return Promise.reject(err);
  }
);

export const authAPI = {
  login: (email, password) => api.post('/auth/login', { email, password }),
  me: () => api.get('/auth/me'),
  createAgent: (data) => api.post('/auth/agents', data),
  listAgents: () => api.get('/auth/agents'),
  updateAgent: (id, data) => api.patch(`/auth/agents/${id}`, data)
};

export const ticketsAPI = {
  list: (params = {}) => api.get('/tickets', { params }),
  get: (id) => api.get(`/tickets/${id}`),
  create: (data) => api.post('/tickets', data),
  update: (id, data) => api.patch(`/tickets/${id}`, data),
  approve: (id, data) => api.post(`/tickets/${id}/approve`, data),
  reject: (id, reason) => api.post(`/tickets/${id}/reject`, { reason }),
  accept: (id) => api.post(`/tickets/${id}/accept`),
  agentReject: (id, reason) => api.post(`/tickets/${id}/agent-reject`, { reason }),
  submitResponse: (id, data) => api.post(`/tickets/${id}/submit-response`, data),
  sendToClient: (id, data) => api.post(`/tickets/${id}/send-to-client`, data),
  requestRevision: (id, reason) => api.post(`/tickets/${id}/request-revision`, { reason }),
  addMessage: (id, data) => api.post(`/tickets/${id}/messages`, data),
  emailQueue: () => api.get('/tickets/meta/email-queue'),
  processEmail: (email_id) => api.post('/tickets/process-email', { email_id })
};

export const aiAPI = {
  suggest: (ticket_id, tone = 'professional') => api.post('/ai/suggest', { ticket_id, tone }),
  feedback: (suggestion_id, action) => api.post('/ai/feedback', { suggestion_id, action }),
  summarize: (ticket_id) => api.post('/ai/summarize', { ticket_id }),
  stats: () => api.get('/ai/stats')
};

export const dashboardAPI = {
  stats: () => api.get('/dashboard/stats'),
  agents: () => api.get('/dashboard/agents'),
  trends: () => api.get('/dashboard/trends'),
  roi: () => api.get('/dashboard/roi'),
  kb: () => api.get('/dashboard/kb'),
  addKB: (data) => api.post('/dashboard/kb', data),
  auditLogs: () => api.get('/dashboard/audit-logs')
};

export default api;
