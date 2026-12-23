import axios from 'axios';

const apiUrl = import.meta.env.VITE_API_URL
  || (import.meta.env.DEV ? 'http://localhost:5000/api/v1' : '');
if (!apiUrl) {
  throw new Error('VITE_API_URL is required in deployed builds.');
}

const api = axios.create({
  baseURL: apiUrl,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');

  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  return config;
});

export default api;
