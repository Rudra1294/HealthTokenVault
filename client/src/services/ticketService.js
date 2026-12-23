import api from './api.js';

const createTicket = async (data) => {
  const response = await api.post('/tickets', data);
  return response.data.data;
};

const getTickets = async (params = {}) => {
  const response = await api.get('/tickets', { params });
  return response.data.data;
};

const getTicketById = async (id) => {
  const response = await api.get(`/tickets/${id}`);
  return response.data.data;
};

const getMyTickets = async () => {
  const response = await api.get('/tickets/my-tickets');
  return response.data.data;
};

const cancelTicket = async (id) => {
  const response = await api.patch(`/tickets/${id}/cancel`);
  return response.data.data;
};

const recallTicket = async (id, data) => {
  const response = await api.patch(`/tickets/${id}/recall`, data);
  return response.data.data;
};

const getTicketEvents = async (id) => {
  const response = await api.get(`/tickets/${id}/events`);
  return response.data.data;
};

export {
  createTicket,
  getTickets,
  getTicketById,
  getMyTickets,
  cancelTicket,
  recallTicket,
  getTicketEvents,
};
