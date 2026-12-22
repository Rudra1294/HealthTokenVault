import api from './api.js';

const getCounters = async (departmentId) => {
  const query = departmentId ? `?departmentId=${encodeURIComponent(departmentId)}` : '';
  const response = await api.get(`/counters${query}`);
  return response.data.data;
};

const createCounter = async (data) => {
  const response = await api.post('/counters', data);
  return response.data.data;
};

const updateCounter = async (id, data) => {
  const response = await api.put(`/counters/${id}`, data);
  return response.data.data;
};

const toggleCounterAvailability = async (id, isAvailable) => {
  const response = await api.patch(`/counters/${id}/availability`, { isAvailable });
  return response.data.data;
};

export { getCounters, createCounter, updateCounter, toggleCounterAvailability };
