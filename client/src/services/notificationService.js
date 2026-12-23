import api from './api.js';

const getMyNotifications = async () => {
  const response = await api.get('/notifications/my');
  return response.data.data;
};

const getTicketNotifications = async (ticketId) => {
  const response = await api.get(`/notifications/ticket/${ticketId}`);
  return response.data.data;
};

export { getMyNotifications, getTicketNotifications };
