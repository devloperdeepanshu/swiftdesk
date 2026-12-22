import axios from 'axios';
import { API_URL } from './api';

const superAdminApi = axios.create({
  baseURL: `${API_URL}/super-admin`,
  timeout: 20000,
  headers: {
    'Content-Type': 'application/json',
  },
});

superAdminApi.interceptors.request.use((config) => {
  const token = localStorage.getItem('swiftdesk_sa_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export default superAdminApi;
