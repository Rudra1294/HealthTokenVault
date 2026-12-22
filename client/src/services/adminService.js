import api from './api.js';

const getStaff = async () => {
  const response = await api.get('/admin/staff');
  return response.data.data;
};

const createStaff = async (data) => {
  const response = await api.post('/admin/staff', data);
  return response.data.data;
};

export { getStaff, createStaff };
