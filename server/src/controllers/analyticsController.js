import {
  getOverviewStats,
  getDepartmentStats,
  getWaitingTimeStats,
  getNoShowRateStats,
} from '../services/analyticsService.js';

const sendStats = (getStats, message) => async (req, res, next) => {
  try {
    const data = await getStats({ queueDate: req.query.queueDate });
    res.status(200).json({ success: true, message, data });
  } catch (error) {
    next(error);
  }
};

const getStats = sendStats(getOverviewStats, 'Overview statistics retrieved successfully.');
const getDepartmentStatsHandler = sendStats(getDepartmentStats, 'Department statistics retrieved successfully.');
const getWaitingTimeStatsHandler = sendStats(getWaitingTimeStats, 'Waiting-time statistics retrieved successfully.');
const getNoShowRateStatsHandler = sendStats(getNoShowRateStats, 'No-show rate statistics retrieved successfully.');

export {
  getStats,
  getDepartmentStatsHandler,
  getWaitingTimeStatsHandler,
  getNoShowRateStatsHandler,
};
