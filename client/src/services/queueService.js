import api from './api.js';

const getDepartmentQueue = async (departmentId) => {
  const response = await api.get(`/queues/${departmentId}`);
  return response.data.data;
};

const getPublicQueueStatus = async (departmentId) => {
  const response = await api.get(`/queues/${departmentId}/status`);
  return response.data.data;
};

const callNextPatient = async (counterId) => {
  const response = await api.post('/queues/call-next', { counterId });
  return response.data.data;
};

const startServing = async (ticketId) => {
  const response = await api.patch(`/queues/${ticketId}/start`);
  return response.data.data;
};

const completeTicket = async (ticketId) => {
  const response = await api.patch(`/queues/${ticketId}/complete`);
  return response.data.data;
};

const markNoShow = async (ticketId, remarks) => {
  const response = await api.patch(`/queues/${ticketId}/no-show`, { remarks });
  return response.data.data;
};

export {
  getDepartmentQueue,
  getPublicQueueStatus,
  callNextPatient,
  startServing,
  completeTicket,
  markNoShow,
};
