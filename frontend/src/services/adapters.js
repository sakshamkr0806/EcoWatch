import { getAQICategory } from '../utils/aqi.js';
import { getWQICategory } from '../utils/wqi.js';
import { finiteIndex } from '../utils/indexValue.js';

const PAGE_SIZE = 100;

export { finiteIndex };

export function withAirMetadata(reading) {
  if (!reading) return null;
  const aqi = finiteIndex(reading.aqi);
  const category = getAQICategory(aqi);
  return { ...reading, aqi, category: category.label, color: category.color, advice: category.advice };
}

export function withWaterMetadata(reading) {
  if (!reading) return null;
  const wqi = finiteIndex(reading.wqi);
  const category = getWQICategory(wqi);
  return { ...reading, wqi, category: category.label, color: category.color, advice: category.advice };
}

export function utcTimestampLabel(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return `${date.toISOString().replace('T', ' ').replace('Z', ' UTC')}`;
}

export function utcHourLabel(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return `${date.toISOString().slice(0, 13).replace('T', ' ')}:00 UTC`;
}

export function normalizeHistory(rows) {
  const points = new Map();
  const invalidRows = [];

  for (const row of Array.isArray(rows) ? rows : []) {
    const time = new Date(row.recordedAt).getTime();
    if (Number.isNaN(time)) {
      invalidRows.push(row);
      continue;
    }
    const recordedAt = new Date(time).toISOString();
    const current = points.get(recordedAt);
    if (!current) {
      points.set(recordedAt, { ...row, recordedAt });
      continue;
    }
    for (const [key, value] of Object.entries(row)) {
      if (key === 'id' || key === 'label' || key === 'recordedAt') continue;
      if (current[key] == null && value != null) current[key] = value;
    }
  }

  return [...points.values()]
    .sort((left, right) => new Date(left.recordedAt) - new Date(right.recordedAt))
    .map((point) => ({ ...point, label: utcTimestampLabel(point.recordedAt) }))
    .concat(invalidRows.map((row) => ({ ...row, label: row.label || '—' })));
}

export function normalizeCitySummary(summary, enrichLatest) {
  if (!summary) return summary;
  const trend = (Array.isArray(summary.trend) ? summary.trend : []).map((point) => {
    const date = new Date(point.timestamp);
    if (Number.isNaN(date.getTime())) return { ...point, label: point.label || '—' };
    const timestamp = date.toISOString();
    return { ...point, timestamp, label: utcHourLabel(timestamp) };
  });
  return {
    ...summary,
    byStation: (Array.isArray(summary.byStation) ? summary.byStation : []).map((entry) => ({
      ...entry,
      latest: enrichLatest(entry.latest ?? null),
    })),
    trend,
  };
}

export async function fetchAllPages(fetchPage, pageSize = PAGE_SIZE) {
  if (!Number.isInteger(pageSize) || pageSize < 1) throw new Error('Page size must be a positive integer');
  const rows = [];
  for (let page = 1; ; page += 1) {
    const batch = await fetchPage(page, pageSize);
    if (!Array.isArray(batch)) throw new Error('Station page must be an array');
    rows.push(...batch);
    if (batch.length < pageSize) return rows;
  }
}

export function stationsForDomain(stations, domain) {
  return (Array.isArray(stations) ? stations : []).filter((station) => (
    station && ['BOTH', domain].includes(station.type)
  ));
}
