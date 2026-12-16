import axios from 'axios';

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '',
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json'
  }
});

api.interceptors.response.use(
  response => response,
  async error => {
    const originalRequest = error.config;

    // Only attempt refresh for non-auth endpoints; on /auth/* just propagate
    const isAuthCall = originalRequest.url?.includes('/auth/');
    if (error.response?.status === 401 && !originalRequest._retry && !isAuthCall) {
      originalRequest._retry = true;
      try {
        await api.post('/v1/auth/refresh');
        return api(originalRequest);
      } catch {
        // session expired — let the app handle redirect via useAuth state
      }
    }

    // Normalize error so UI can show "CODE: message"
    const data = error.response?.data;
    if (data?.code) {
      error.userMessage = `${data.code}: ${data.message}`;
    }
    return Promise.reject(error);
  }
);

/** Format an axios error for display: "ERR_CODE: message" */
export function formatApiError(err: unknown): string {
  const e = err as any;
  if (e?.userMessage) return e.userMessage;
  const data = e?.response?.data;
  if (data?.code && data?.message) return `${data.code}: ${data.message}`;
  if (data?.message) return data.message;
  if (e?.message) return e.message;
  return 'Unbekannter Fehler';
}
