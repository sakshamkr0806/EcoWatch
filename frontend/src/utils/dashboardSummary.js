import { round } from './format.js';
import { finiteIndex } from './indexValue.js';

function summarizeIndex(entries, key) {
  const values = entries
    .filter((entry) => entry?.station?.status !== 'INACTIVE')
    .map((entry) => ({ entry, value: finiteIndex(entry?.latest?.[key]) }))
    .filter(({ value }) => value !== null);
  const average = values.length
    ? round(values.reduce((sum, item) => sum + item.value, 0) / values.length, 0)
    : null;
  return { values, average };
}

export function summarizeCityIndices(airEntries = [], waterEntries = []) {
  const activeAir = airEntries.filter((entry) => entry?.station?.status !== 'INACTIVE');
  const activeWater = waterEntries.filter((entry) => entry?.station?.status !== 'INACTIVE');
  const air = summarizeIndex(activeAir, 'aqi');
  const water = summarizeIndex(activeWater, 'wqi');
  const worstAir = air.values.reduce((worst, current) => (
    !worst || current.value > worst.value ? current : worst
  ), null);

  return {
    activeAir,
    activeWater,
    cityAqi: air.average,
    cityWqi: water.average,
    airIndexCount: air.values.length,
    waterIndexCount: water.values.length,
    worst: worstAir?.entry ?? null,
  };
}
