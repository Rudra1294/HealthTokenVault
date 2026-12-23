import api from './api.js';

const getStats = async (path, queueDate) => {
  const response = await api.get(path, {
    params: queueDate ? { queueDate } : {},
  });
  return response.data.data;
};

const getDashboardStats = (queueDate) => getStats('/dashboard/stats', queueDate);
const getDepartmentStats = (queueDate) => getStats('/dashboard/department-stats', queueDate);
const getWaitingTimeStats = (queueDate) => getStats('/dashboard/waiting-time', queueDate);
const getNoShowRateStats = (queueDate) => getStats('/dashboard/no-show-rate', queueDate);

export {
  getDashboardStats,
  getDepartmentStats,
  getWaitingTimeStats,
  getNoShowRateStats,
};
