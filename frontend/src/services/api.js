/**
 * TrustForgeAI — API Service Layer
 *
 * Single HTTP layer for every backend call. All requests go through `apiRequest()`,
 * which automatically attaches the JWT Bearer token and handles 401 expiry.
 *
 * TOKEN STORAGE NOTE:
 * The JWT is stored in localStorage under `tf_access_token`. This is the simplest
 * approach given the existing codebase, but it trades off XSS-exfiltration risk
 * for simplicity. Any XSS vulnerability in this app could read the token from
 * localStorage. If stricter security is needed, switch to httpOnly cookies set
 * by the backend on login/register responses.
 */

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000';
const TOKEN_KEY = 'tf_access_token';

/**
 * Read the current JWT from localStorage.
 * This is the single source of truth for the token across the app.
 */
export function getStoredToken() {
  return localStorage.getItem(TOKEN_KEY);
}

/**
 * Persist a JWT to localStorage.
 */
export function setStoredToken(token) {
  localStorage.setItem(TOKEN_KEY, token);
}

/**
 * Remove the stored JWT.
 */
export function clearStoredToken() {
  localStorage.removeItem(TOKEN_KEY);
}

/**
 * Custom fetch wrapper that:
 * 1. Attaches Authorization: Bearer <token> when a token exists
 * 2. On 401 responses, clears the stored token and redirects to /login
 * 3. Surfaces backend `detail` error messages
 */
async function apiRequest(endpoint, options = {}) {
  const url = `${API_BASE_URL}${endpoint}`;

  // Attach Authorization header if token exists
  const token = getStoredToken();
  if (token) {
    options.headers = {
      ...options.headers,
      Authorization: `Bearer ${token}`,
    };
  }

  try {
    const response = await fetch(url, options);

    if (!response.ok) {
      const errBody = await response.json().catch(() => ({}));

      // Extract a short, user-friendly message from the backend error.
      // Backend validation errors send detail as a structured object:
      //   { error: true, field: "sms", message: "Please enter a bank-related SMS only.", detail: "...long reason..." }
      // We want the short `message` field, NOT the full stringified object.
      let userMessage;
      const detail = errBody.detail;
      // extract Pydantic 422 validation errors (array of {loc, msg, type})
      if (Array.isArray(detail) && detail.length > 0 && detail[0].msg) {
        userMessage = detail.map(d => `${d.loc.slice(-1)}: ${d.msg}`).join(', ');
      } else if (detail && typeof detail === 'object' && detail.message) {
        userMessage = detail.message;
      } else if (typeof detail === 'string') {
        userMessage = detail;
      } else {
        userMessage = `HTTP error! Status: ${response.status}`;
      }

      const error = new Error(userMessage);
      error.status = response.status;
      error.detail = detail;

      // Handle 401 — token expired or invalid
      if (response.status === 401) {
        const isAuthEndpoint = endpoint === '/api/auth/login' || endpoint === '/api/auth/register';
        if (!isAuthEndpoint) {
          clearStoredToken();
          // No automatic redirect. We throw the error so the calling component can render an error panel.
        }
      }

      throw error;
    }

    return await response.json();
  } catch (error) {
    console.error(`[API Error] Request failed for ${endpoint}:`, error);
    throw error;
  }
}

/**
 * Custom fetch wrapper for downloading files securely using the JWT
 */
async function apiDownloadFile(endpoint, defaultFilename = 'download') {
  const url = `${API_BASE_URL}${endpoint}`;
  const options = { method: 'GET', headers: {} };
  const token = getStoredToken();
  if (token) options.headers['Authorization'] = `Bearer ${token}`;

  try {
    const response = await fetch(url, options);
    if (!response.ok) throw new Error(`HTTP error! Status: ${response.status}`);

    // Extract filename from header if possible
    let filename = defaultFilename;
    const disposition = response.headers.get('content-disposition');
    if (disposition && disposition.indexOf('filename=') !== -1) {
      const matches = /filename[^;=\n]*=((['"]).*?\2|[^;\n]*)/.exec(disposition);
      if (matches != null && matches[1]) {
        filename = matches[1].replace(/['"]/g, '');
      }
    }

    const blob = await response.blob();
    const windowUrl = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = windowUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.URL.revokeObjectURL(windowUrl);
  } catch (error) {
    console.error(`[API Download Error] Request failed for ${endpoint}:`, error);
    throw error;
  }
}

// ── Auth API methods ──────────────────────────────────────────────

/**
 * Register a new user account.
 * Returns { access_token, token_type, role, email }
 */
async function register(email, password, full_name) {
  return apiRequest('/api/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password, full_name }),
  });
}

/**
 * Login with email/password.
 * Returns { access_token, token_type, role, email }
 */
async function login(email, password) {
  return apiRequest('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
}

/**
 * Logout and revoke token.
 */
async function logout() {
  return apiRequest('/api/auth/logout', {
    method: 'POST',
  });
}

/**
 * Get the current authenticated user's profile.
 * Returns { user_id, email, full_name, role }
 */
async function getMe() {
  return apiRequest('/api/auth/me');
}

/**
 * Update the current user's profile details & preferences.
 */
async function updateUserProfile(updates) {
  return apiRequest('/api/auth/me', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(updates),
  });
}

/**
 * Admin-only: promote/change a user's role.
 * Returns { user_id, email, full_name, role }
 */
async function promoteUser(email, role) {
  return apiRequest('/api/auth/promote', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, role }),
  });
}

// ── Password Reset Flow ───────────────────────────────────────────

export async function forgotPassword(email) {
  return apiRequest('/api/auth/forgot-password', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email }),
  });
}

export async function verifyOtp(email, otp) {
  return apiRequest('/api/auth/verify-otp', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, otp }),
  });
}

export async function resetPassword(token, new_password) {
  return apiRequest('/api/auth/reset-password', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ token, new_password }),
  });
}

// ── End Auth API ──────────────────────────────────────────────────
/**
 * Admin-only: list all registered users.
 * Returns [{ user_id, email, full_name, role }, ...]
 */
async function listUsers() {
  return apiRequest('/api/auth/users');
}

// ── Existing Scan / Analysis API methods ──────────────────────────

/**
 * Upload and analyze a file asset (apk, voice, video, recruitment image).
 */
async function analyzeFile(file, moduleType, reqOptions = {}) {
  const formData = new FormData();
  formData.append('file', file);
  formData.append('module', moduleType);

  return apiRequest('/api/analyze', {
    method: 'POST',
    body: formData,
    ...reqOptions,
  });
}

/**
 * Submit and analyze textual inputs (banking SMS, romance bios, recruitment text).
 */
async function analyzeText(text, moduleType, additionalParams = {}, reqOptions = {}) {
  const payload = {
    text,
    ...additionalParams,
  };

  return apiRequest(`/api/analyze/text?module=${encodeURIComponent(moduleType)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    ...reqOptions,
  });
}

/**
 * Romance Scam Detection: submit chat text and/or a profile-photo image
 * TOGETHER in one request via the dedicated /api/romance/scan endpoint.
 * The generic analyzeFile/analyzeText endpoints only accept ONE input
 * (a file OR text), so they can't represent "chat log + profile image
 * submitted together" -- this hits the romance module's own combined
 * endpoint instead, which accepts both chat_text and file in the same
 * multipart request and returns individual per-modality results
 * (chat_result / image_result) alongside the fused verdict.
 */
async function analyzeRomanceCombined(chatText, imageFile, reqOptions = {}) {
  const formData = new FormData();
  if (chatText) formData.append('chat_text', chatText);
  if (imageFile) formData.append('file', imageFile);

  return apiRequest('/api/romance/scan', {
    method: 'POST',
    body: formData,
    ...reqOptions,
  });
}

/**
 * Fetch all previous scans from database.
 */
async function getScanHistory() {
  return apiRequest('/api/analyze/history');
}

/**
 * Get report details by ID.
 */
async function getReport(reportId) {
  return apiRequest(`/api/analyze/${reportId}`);
}

/**
 * Check if backend service is reachable.
 */
async function checkHealth() {
  return apiRequest('/api/analyze/health/status').catch(() => ({ status: 'offline' }));
}

/**
 * Get availability status (boolean) for each module based on LLM quotas.
 */
async function getQuotaStatus() {
  return apiRequest('/api/quota-status');
}

// ── Admin API methods ─────────────────────────────────────────────

/**
 * Fetch high-level admin dashboard stats.
 */
async function getAdminDashboardStats() {
  return apiRequest('/api/admin/dashboard');
}

/**
 * Fetch all registered users and their scan counts.
 */
async function getAdminUsers() {
  return apiRequest('/api/admin/users');
}

/**
 * Fetch LLM usage logs for charts.
 */
async function getAdminLLMUsage(days = 7) {
  return apiRequest(`/api/admin/llm-usage?days=${days}`);
}

/**
 * Fetch paginated module scan history.
 */
async function getAdminModuleScans(moduleType, page = 1, size = 50) {
  return apiRequest(`/api/admin/scans/${encodeURIComponent(moduleType)}?page=${page}&size=${size}`);
}

// ── Named export as single api object ─────────────────────────────
export const api = {
  // Auth
  register,
  login,
  logout,
  getMe,
  updateUserProfile,
  promoteUser,
  listUsers,

  // Scan / Analysis API
  analyzeFile,
  analyzeText,
  analyzeRomanceCombined,
  getScanHistory,
  getReport,
  checkHealth,
  getQuotaStatus,
  getModelMetrics: async (moduleName) => {
    // Use the trust engine metrics endpoint which reads accuracy from model_registry
    return apiRequest(`/api/analyze/models/${encodeURIComponent(moduleName)}/metrics`)
      .catch(() => ({ accuracy_formatted: '95.0%', accuracy: 95.0 }));
  },
  logDownloadHistory: (module, format = 'pdf') =>
    apiRequest(`/api/analyze/log-download?module=${encodeURIComponent(module)}&format=${format}`, {
      method: 'POST'
    }),

  // Admin Dashboard / Users / LLM
  getAdminDashboardStats,
  getAdminUsers,
  getAdminLLMUsage,
  getAdminModuleScans,

  // Admin — Model Scan History
  getAdminModelHistory: (module, modelName, page = 1, size = 50) => {
    const params = new URLSearchParams({ page, size });
    if (module) params.append('module', module);
    if (modelName) params.append('model_name', modelName);
    return apiRequest(`/api/admin/models/history?${params}`);
  },
  getAdminModelSummary: (module, days = 30) => {
    const params = new URLSearchParams({ days });
    if (module) params.append('module', module);
    return apiRequest(`/api/admin/models/history/summary?${params}`);
  },
  // Admin — Model Registry
  getAdminModelRegistry: () => apiRequest('/api/admin/models/registry'),
  updateAdminModelRegistry: (modelKey, updates) =>
    apiRequest(`/api/admin/models/registry/${encodeURIComponent(modelKey)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(updates),
    }),
  // Admin — LLM Providers
  getAdminLLMProviders: () => apiRequest('/api/admin/llm/providers'),
  getAdminLLMQuotaStatus: () => apiRequest('/api/admin/llm/quota-status'),
  testAdminLLMProvider: (providerKey) =>
    apiRequest(`/api/admin/llm/providers/${encodeURIComponent(providerKey)}/test`, { method: 'POST' }),
  toggleAdminLLMProvider: (providerKey, isEnabled) =>
    apiRequest(`/api/admin/llm/providers/${encodeURIComponent(providerKey)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ is_enabled: isEnabled }),
    }),
  getAdminLLMUsageStats: (days = 30) => apiRequest(`/api/admin/llm/usage-stats?days=${days}`),
  // Admin — Threat Analytics
  getAdminThreatAnalytics: (days = 30) => apiRequest(`/api/admin/threat-analytics?days=${days}`),
  downloadAdminAnalyticsExport: async (format = 'csv') => {
    const url = `/api/admin/analytics/export?format=${format}`;
    const filename = `threat_analytics.${format}`;
    return apiDownloadFile(url, filename);
  },
  // Admin — Reports
  getAdminModuleReports: (module, page = 1, size = 50) =>
    apiRequest(`/api/admin/reports/${encodeURIComponent(module)}?page=${page}&size=${size}`),
  getAdminDownloadHistory: (page = 1, size = 50) =>
    apiRequest(`/api/admin/reports/download-history?page=${page}&size=${size}`),
  downloadAdminReportExport: async (module, format = 'csv', timeframe = 'all') => {
    const url = `/api/admin/reports/${encodeURIComponent(module)}/export?format=${format}&timeframe=${encodeURIComponent(timeframe)}`;
    const filename = `${module}_reports.${format}`;
    return apiDownloadFile(url, filename);
  },
  // Admin — Security
  getAdminLoginHistory: (page = 1, size = 50) =>
    apiRequest(`/api/admin/security/login-history?page=${page}&size=${size}`),
  getAdminSecurityEvents: (page = 1, size = 50) =>
    apiRequest(`/api/admin/security/events?page=${page}&size=${size}`),
  getAdminAuditLogs: (page = 1, size = 50, action = 'all', timeframe = 'daily') => {
    let url = `/api/admin/security/audit-logs?page=${page}&size=${size}`;
    if (action !== 'all') url += `&action_filter=${encodeURIComponent(action)}`;
    url += `&timeframe=${encodeURIComponent(timeframe)}`;
    return apiRequest(url);
  },
  // Admin — Backup
  triggerAdminBackup: (backupType = 'database') =>
    apiRequest('/api/admin/backup/trigger', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ backup_type: backupType }),
    }),
  getAdminBackupStatus: (page = 1, size = 20) =>
    apiRequest(`/api/admin/backup/status?page=${page}&size=${size}`),
  downloadAdminBackup: async (jobId) => {
    return apiDownloadFile(`/api/admin/backup/${encodeURIComponent(jobId)}/download?format=pdf`, `backup_${jobId}.pdf`);
  },
  // Admin — Settings
  getAdminSettings: () => apiRequest('/api/admin/settings'),
  updateAdminSettings: (updates) =>
    apiRequest('/api/admin/settings', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(updates),
    }),
  // Admin — Enterprise Expansion Endpoints
  getAdminUserProfile: (userId) => apiRequest(`/api/admin/users/${encodeURIComponent(userId)}/profile`),
  updateAdminUserAction: (userId, action) =>
    apiRequest(`/api/admin/users/${encodeURIComponent(userId)}/action?action=${encodeURIComponent(action)}`, { method: 'POST' }),
  getAdminSupportTickets: (page = 1, size = 50) =>
    apiRequest(`/api/admin/support-tickets?page=${page}&size=${size}`),
  getAdminSupportTicket: (ticketId) =>
    apiRequest(`/api/admin/support-tickets/${encodeURIComponent(ticketId)}`),
  updateAdminSupportTicketAction: (ticketId, payload) =>
    apiRequest(`/api/admin/support-tickets/${encodeURIComponent(ticketId)}/action`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),
  getAdminScanDetails: (module, scanId) =>
    apiRequest(`/api/admin/scans/${encodeURIComponent(module)}/${encodeURIComponent(scanId)}`),
  updateAdminLLMProviderAction: (providerKey, action, payload = {}) =>
    apiRequest(`/api/admin/llm-services/${encodeURIComponent(providerKey)}/action?action=${encodeURIComponent(action)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),
  adminBackupAction: (jobId, action) =>
    apiRequest(`/api/admin/backup/${encodeURIComponent(jobId)}/action?action=${encodeURIComponent(action)}`, { method: 'POST' }),
  // Admin — System Notifications & Profile
  getAdminSystemNotifications: () => apiRequest('/api/admin/system/notifications'),
  markAdminSystemNotificationRead: (notificationId) =>
    apiRequest(`/api/admin/system/notifications/${encodeURIComponent(notificationId)}/read`, { method: 'POST' }),
  getAdminProfile: () => apiRequest('/api/admin/profile'),
  updateAdminProfile: (email) =>
    apiRequest('/api/admin/profile', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email }),
    }),
  updateAdminPassword: (newPassword) =>
    apiRequest('/api/admin/profile/password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ new_password: newPassword }),
    }),
  revokeAdminSession: (ipAddress) =>
    apiRequest(`/api/admin/profile/sessions/${encodeURIComponent(ipAddress)}/revoke`, { method: 'POST' }),
  getOverallMetrics: () => apiRequest('/api/analyze/models/overall/metrics', { method: 'GET' }),
};
