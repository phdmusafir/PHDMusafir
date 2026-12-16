import axios from 'axios';

// Production serves the site and the API from one domain, so a relative path is enough.
const API_BASE_URL = import.meta.env.VITE_API_URL || '/api';

// Fired when the server rejects the stored session (expired token, deleted
// account). AuthContext listens for it and signs the user out.
export const SESSION_EXPIRED_EVENT = 'phdmusafir:session-expired';

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Automatically attach JWT token to every request if available
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('phdmusafir_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// A 401 on a request that carried a token means the session is no longer
// valid: sign out. (Login and register answer 401 for a wrong password, which
// says nothing about the stored session, so they are left alone.)
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const { response, config } = error;
    const sentToken = Boolean(config?.headers?.Authorization);
    const isAuthForm = /\/auth\/(login|register)$/.test(config?.url || '');
    if (response?.status === 401 && sentToken && !isAuthForm) {
      window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT));
    }
    return Promise.reject(error);
  }
);

export default api;
