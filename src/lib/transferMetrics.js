export function transferMetricItems(statusCounts = {}, role = '', totalCount) {
  const admin = ['SUPER_ADMIN', 'ADMIN'].includes(role);
  const agent = role === 'AGENT';
  const allRecords = Number.isFinite(totalCount)
    ? totalCount
    : Object.values(statusCounts).reduce((total, count) => total + (Number(count) || 0), 0);
  const inProgress = ['APPROVED', 'ASSIGNED', 'PROCESSING', 'ON_HOLD']
    .reduce((total, status) => total + (statusCounts[status] || 0), 0);
  return [
    {
      label: 'All together',
      value: allRecords,
      view: 'ALL',
      tone: 'all'
    },
    {
      label: admin ? 'Awaiting review' : agent ? 'Ready for you' : 'In progress',
      value: admin
        ? statusCounts.PENDING_APPROVAL || 0
        : agent
          ? (statusCounts.ASSIGNED || 0) + (statusCounts.PROCESSING || 0)
          : statusCounts.PENDING_APPROVAL || 0,
      view: 'AWAITING_APPROVAL',
      tone: 'attention'
    },
    {
      label: 'Confirmed & in progress',
      value: inProgress,
      view: 'CONFIRMED',
      tone: 'progress'
    },
    {
      label: 'Completed',
      value: statusCounts.PAID || 0,
      view: 'COMPLETED',
      tone: 'complete'
    },
    {
      label: 'Closed',
      value: (statusCounts.REJECTED || 0) + (statusCounts.CANCELLED || 0),
      view: 'CLOSED',
      tone: 'closed'
    }
  ];
}
