import api from './api.js';

const getDepartments = async (params = {}) => {
  const response = await api.get('/departments', { params });
  return response.data.data;
};

const createDepartment = async (data) => {
  const response = await api.post('/departments', data);
  return response.data.data;
};

const updateDepartment = async (id, data) => {
  const response = await api.put(`/departments/${id}`, data);
  return response.data.data;
};

const toggleDepartment = async (id, field) => {
  const response = await api.patch(`/departments/${id}/toggle`, { field });
  return response.data.data;
};

export { getDepartments, createDepartment, updateDepartment, toggleDepartment };
