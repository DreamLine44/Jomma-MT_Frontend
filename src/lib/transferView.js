export function defaultTransferView() {
  return 'ALL';
}

export function createTransferFilters() {
  return {
    status: '',
    view: defaultTransferView(),
    period: 'allTime',
    fromDate: '',
    toDate: '',
    sort: 'newest'
  };
}
