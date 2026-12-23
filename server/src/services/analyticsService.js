import Ticket from '../models/Ticket.js';
import Department from '../models/Department.js';
import Counter from '../models/Counter.js';
import { getTodayQueueDate } from './tokenService.js';

const buildFilter = (queueDate) => {
  const selectedDate = queueDate || getTodayQueueDate();
  if (selectedDate === 'all') return {};
  if (!/^\d{4}-\d{2}-\d{2}$/.test(selectedDate)) {
    const error = new Error('queueDate must be YYYY-MM-DD or "all".');
    error.statusCode = 400;
    throw error;
  }
  return { queueDate: selectedDate };
};

const average = (values) => {
  if (!values.length) return 0;
  return Number((values.reduce((sum, value) => sum + value, 0) / values.length).toFixed(1));
};

const waitMinutes = (ticket) => (
  ticket.calledAt && ticket.createdAt
    ? (new Date(ticket.calledAt).getTime() - new Date(ticket.createdAt).getTime()) / 60000
    : null
);

const serviceMinutes = (ticket) => (
  ticket.completedAt && ticket.servingAt
    ? (new Date(ticket.completedAt).getTime() - new Date(ticket.servingAt).getTime()) / 60000
    : null
);

const validValues = (tickets, getter) => tickets
  .map(getter)
  .filter((value) => Number.isFinite(value));

const getOverviewStats = async (filter = {}) => {
  const ticketFilter = buildFilter(filter.queueDate);
  const tickets = await Ticket.find(ticketFilter).lean();
  const calledTickets = tickets.filter((ticket) => ticket.calledAt != null).length;
  const noShowCount = tickets.filter((ticket) => ticket.status === 'NO_SHOW').length;
  const waits = validValues(tickets, waitMinutes);
  const services = validValues(tickets, serviceMinutes)
    .filter((_, index) => tickets[index]?.status === 'COMPLETED');

  return {
    totalTickets: tickets.length,
    totalServed: tickets.filter((ticket) => ticket.status === 'COMPLETED').length,
    waitingCount: tickets.filter((ticket) => ticket.status === 'WAITING').length,
    activeCount: tickets.filter((ticket) => ['CALLED', 'RECALLED', 'SERVING'].includes(ticket.status)).length,
    noShowCount,
    cancelledCount: tickets.filter((ticket) => ticket.status === 'CANCELLED').length,
    calledTickets,
    averageWaitMinutes: average(waits),
    averageServiceMinutes: average(
      validValues(
        tickets.filter((ticket) => ticket.status === 'COMPLETED'),
        serviceMinutes,
      ),
    ),
    noShowRate: calledTickets > 0
      ? Number(((noShowCount / calledTickets) * 100).toFixed(1))
      : 0,
  };
};

const getDepartmentStats = async (filter = {}) => {
  const ticketFilter = buildFilter(filter.queueDate);
  const [departments, tickets, counters] = await Promise.all([
    Department.find({}).lean(),
    Ticket.find(ticketFilter).populate('departmentId', 'name code').populate('counterId', 'counterName counterNumber assignedStaffId').lean(),
    Counter.find({}).populate('departmentId', 'name').populate('assignedStaffId', 'name').lean(),
  ]);

  const departmentsList = departments.map((department) => {
    const departmentTickets = tickets.filter(
      (ticket) => String(ticket.departmentId?._id || ticket.departmentId) === String(department._id),
    );
    const calledTickets = departmentTickets.filter((ticket) => ticket.calledAt != null).length;
    return {
      departmentId: department._id,
      name: department.name,
      code: department.code,
      totalTickets: departmentTickets.length,
      served: departmentTickets.filter((ticket) => ticket.status === 'COMPLETED').length,
      waiting: departmentTickets.filter((ticket) => ticket.status === 'WAITING').length,
      noShow: departmentTickets.filter((ticket) => ticket.status === 'NO_SHOW').length,
      cancelled: departmentTickets.filter((ticket) => ticket.status === 'CANCELLED').length,
      averageWaitMinutes: average(validValues(departmentTickets, waitMinutes)),
      averageServiceMinutes: average(validValues(
        departmentTickets.filter((ticket) => ticket.status === 'COMPLETED'),
        serviceMinutes,
      )),
      calledTickets,
    };
  }).filter((department) => department.totalTickets > 0);

  const counterPerformance = counters.map((counter) => {
    const servedTickets = tickets.filter((ticket) => (
      String(ticket.counterId?._id || ticket.counterId) === String(counter._id)
      && ticket.status === 'COMPLETED'
    ));
    return {
      counterId: counter._id,
      counterName: counter.counterName,
      counterNumber: counter.counterNumber,
      departmentName: counter.departmentId?.name || '',
      staffName: counter.assignedStaffId?.name || '',
      servedCount: servedTickets.length,
      averageServiceMinutes: average(validValues(servedTickets, serviceMinutes)),
    };
  }).filter((counter) => counter.servedCount > 0);

  return { departments: departmentsList, counterPerformance };
};

const getWaitingTimeStats = async (filter = {}) => {
  const ticketFilter = buildFilter(filter.queueDate);
  const [tickets, departments] = await Promise.all([
    Ticket.find(ticketFilter).populate('departmentId', 'name code').lean(),
    Department.find({}).lean(),
  ]);
  const overall = {
    averageWaitMinutes: average(validValues(tickets, waitMinutes)),
    averageServiceMinutes: average(validValues(
      tickets.filter((ticket) => ticket.status === 'COMPLETED'),
      serviceMinutes,
    )),
  };
  const perDepartment = departments.map((department) => {
    const departmentTickets = tickets.filter(
      (ticket) => String(ticket.departmentId?._id || ticket.departmentId) === String(department._id),
    );
    return {
      departmentId: department._id,
      name: department.name,
      code: department.code,
      averageWaitMinutes: average(validValues(departmentTickets, waitMinutes)),
      averageServiceMinutes: average(validValues(
        departmentTickets.filter((ticket) => ticket.status === 'COMPLETED'),
        serviceMinutes,
      )),
    };
  }).filter((department) => department.averageWaitMinutes > 0 || department.averageServiceMinutes > 0);

  return { overall, departments: perDepartment };
};

const getNoShowRateStats = async (filter = {}) => {
  const ticketFilter = buildFilter(filter.queueDate);
  const [tickets, departments] = await Promise.all([
    Ticket.find(ticketFilter).populate('departmentId', 'name code').lean(),
    Department.find({}).lean(),
  ]);
  const calculate = (items) => {
    const noShowCount = items.filter((ticket) => ticket.status === 'NO_SHOW').length;
    const calledTickets = items.filter((ticket) => ticket.calledAt != null).length;
    return {
      noShowCount,
      calledTickets,
      noShowRate: calledTickets > 0 ? Number(((noShowCount / calledTickets) * 100).toFixed(1)) : 0,
    };
  };
  const perDepartment = departments.map((department) => {
    const departmentTickets = tickets.filter(
      (ticket) => String(ticket.departmentId?._id || ticket.departmentId) === String(department._id),
    );
    return {
      departmentId: department._id,
      name: department.name,
      code: department.code,
      ...calculate(departmentTickets),
    };
  }).filter((department) => department.noShowCount > 0 || department.calledTickets > 0);

  return { overall: calculate(tickets), departments: perDepartment };
};

export {
  getOverviewStats,
  getDepartmentStats,
  getWaitingTimeStats,
  getNoShowRateStats,
};
