import axios from 'axios';
import { io } from 'socket.io-client';

const apiBaseUrl = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api';

export const api = axios.create({
  baseURL: apiBaseUrl,
  timeout: 10000,
});

export const isMockMode = import.meta.env.VITE_USE_MOCK_DATA === 'true';

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('safar_auth_token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401 && localStorage.getItem('safar_auth_token')) {
      localStorage.removeItem('safar_auth_token');
      localStorage.removeItem('safar_saathi_user');
      window.dispatchEvent(new Event('safar:unauthorized'));
    }
    return Promise.reject(error);
  },
);

const socketUrl = import.meta.env.VITE_SOCKET_URL || new URL(apiBaseUrl).origin;
export const socket = io(socketUrl, {
  autoConnect: false,
  reconnection: true,
  transports: ['websocket', 'polling'],
});
