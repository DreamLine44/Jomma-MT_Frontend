function dateInputValue(value) {
  const year = value.getFullYear();
  const month = String(value.getMonth() + 1).padStart(2, '0');
  const day = String(value.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function dayStart(value) {
  return new Date(value.getFullYear(), value.getMonth(), value.getDate());
}

export function dateRangeForPreset(preset, now = new Date()) {
  const today = dayStart(now);
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);
  let start;
  let end = new Date(tomorrow);

  switch (preset) {
    case 'today':
      start = today;
      break;
    case 'yesterday':
      start = new Date(today);
      start.setDate(start.getDate() - 1);
      end = new Date(today);
      break;
    case 'last7Days':
      start = new Date(today);
      start.setDate(start.getDate() - 6);
      break;
    case 'last30Days':
      start = new Date(today);
      start.setDate(start.getDate() - 29);
      break;
    case 'thisWeek':
      start = new Date(today);
      start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
      break;
    case 'lastWeek':
      start = new Date(today);
      start.setDate(start.getDate() - ((start.getDay() + 6) % 7) - 7);
      end = new Date(today);
      end.setDate(end.getDate() - ((end.getDay() + 6) % 7));
      break;
    case 'thisMonth':
      start = new Date(today.getFullYear(), today.getMonth(), 1);
      break;
    case 'lastMonth':
      start = new Date(today.getFullYear(), today.getMonth() - 1, 1);
      end = new Date(today.getFullYear(), today.getMonth(), 1);
      break;
    case 'thisYear':
      start = new Date(today.getFullYear(), 0, 1);
      break;
    case 'lastYear':
      start = new Date(today.getFullYear() - 1, 0, 1);
      end = new Date(today.getFullYear(), 0, 1);
      break;
    default:
      return { fromDate: '', toDate: '' };
  }

  end.setDate(end.getDate() - 1);
  return { fromDate: dateInputValue(start), toDate: dateInputValue(end) };
}
