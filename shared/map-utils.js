export function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

export function demandClass(value) {
  if (value >= 85) return 'critical';
  if (value >= 75) return 'high';
  if (value >= 65) return 'medium';
  return 'low';
}

export function difficultyClass(value) {
  const normalized = String(value).toLowerCase();
  if (normalized === 'critical') return 'critical';
  if (normalized === 'high') return 'high';
  if (normalized === 'medium') return 'medium';
  return 'low';
}

export function statusColour(value) {
  const cls = difficultyClass(value);
  if (cls === 'critical') return '#fb7185';
  if (cls === 'high') return '#fcd34d';
  if (cls === 'medium') return '#7dd3fc';
  return '#6ee7b7';
}

export function formatNumber(value) {
  return new Intl.NumberFormat('en-GB').format(value);
}

export function formatMoney(value, currency) {
  return new Intl.NumberFormat('en-GB', {
    style: 'currency',
    currency,
    maximumFractionDigits: 0
  }).format(value);
}

export function formatSalaryRange(item) {
  if (!item.salaryMin || !item.salaryMax || !item.currency) return 'Not listed';
  return `${formatMoney(item.salaryMin, item.currency)}-${formatMoney(item.salaryMax, item.currency)}`;
}

export function escapeHTML(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

export function parseTrend(value) {
  const parsed = Number.parseFloat(String(value).replace('%', ''));
  return Number.isFinite(parsed) ? parsed : 0;
}

export function average(values) {
  if (!values.length) return 0;
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

export function latLngToSphere(lat, lng, radius, rotation) {
  const phi = (90 - lat) * Math.PI / 180;
  const theta = (lng + rotation) * Math.PI / 180;
  return {
    x: radius * Math.sin(phi) * Math.cos(theta),
    y: radius * Math.cos(phi),
    z: radius * Math.sin(phi) * Math.sin(theta)
  };
}

export function projectFlat(lat, lng, width, height) {
  const x = (lng + 180) / 360 * width;
  const y = (90 - lat) / 180 * height;
  return { x, y };
}

export function getById(items, id) {
  return items.find(item => item.id === id);
}

export function getLocationByCity(locations, city) {
  return locations.find(location => location.city === city);
}

export function toSearchText(item) {
  return Object.values(item)
    .filter(value => typeof value === 'string' || typeof value === 'number')
    .join(' ')
    .toLowerCase();
}
