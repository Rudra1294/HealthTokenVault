import api from './api.js';

const register = async (data) => {
  const response = await api.post('/auth/register', data);
  return response.data.data;
};

const login = async (credentials) => {
  const response = await api.post('/auth/login', credentials);
  return response.data.data;
};

const getMe = async () => {
  const response = await api.get('/auth/me');
  return response.data.data.user;
};

const logout = async () => {
  const response = await api.post('/auth/logout');
  return response.data;
};

export { register, login, getMe, logout };
