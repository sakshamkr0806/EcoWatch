import assert from 'node:assert/strict';
import test from 'node:test';
import {
  fetchAllPages,
  normalizeCitySummary,
  normalizeHistory,
  stationsForDomain,
  withAirMetadata,
  withWaterMetadata,
} from '../src/services/adapters.js';
import { summarizeCityIndices } from '../src/utils/dashboardSummary.js';

test('air and water metadata preserve zero and represent missing indices as unavailable', () => {
  const zeroAqi = withAirMetadata({ id: 'air-zero', aqi: 0 });
  assert.equal(zeroAqi.aqi, 0);
  assert.equal(zeroAqi.category, 'Good');
  assert.equal(typeof zeroAqi.color, 'string');
  assert.ok(zeroAqi.advice);

  const missingAqi = withAirMetadata({ id: 'air-null', aqi: null });
  assert.equal(missingAqi.aqi, null);
  assert.equal(missingAqi.category, 'Unavailable');
  assert.equal(missingAqi.color, '#64748b');
  assert.equal(missingAqi.advice, 'AQI is unavailable.');

  const zeroWqi = withWaterMetadata({ id: 'water-zero', wqi: 0 });
  assert.equal(zeroWqi.wqi, 0);
  assert.equal(zeroWqi.category, 'Very Poor');
  const missingWqi = withWaterMetadata({ id: 'water-null', wqi: null });
  assert.equal(missingWqi.wqi, null);
  assert.equal(missingWqi.category, 'Unavailable');
  assert.equal(missingWqi.advice, 'WQI is unavailable.');
});

test('city-summary adapter enriches each latest reading and normalizes UTC trend timestamps', () => {
  const timestamp = '2026-11-30T08:00:00.000Z';
  const summary = normalizeCitySummary({
    byStation: [
      { station: { id: 'air-a', status: 'ACTIVE' }, latest: { aqi: null } },
      { station: { id: 'air-b', status: 'ACTIVE' }, latest: { aqi: 0 } },
      { station: { id: 'air-empty', status: 'ACTIVE' }, latest: null },
    ],
    trend: [{ timestamp, value: 0 }],
  }, withAirMetadata);

  assert.equal(summary.byStation[0].latest.category, 'Unavailable');
  assert.equal(summary.byStation[0].latest.aqi, null);
  assert.equal(summary.byStation[1].latest.category, 'Good');
  assert.equal(summary.byStation[1].latest.aqi, 0);
  assert.equal(summary.byStation[2].latest, null);
  assert.deepEqual(summary.trend[0], {
    timestamp,
    value: 0,
    label: '2026-11-30 08:00 UTC',
  });
});

test('history normalization sorts ascending and merges duplicate timestamp points', () => {
  const rows = normalizeHistory([
    { id: 'later', recordedAt: '2026-11-30T10:00:00.000Z', pm25: 4 },
    { id: 'same-time-other-parameter', recordedAt: '2026-11-30T09:00:00.000Z', pm10: 3 },
    { id: 'same-time-first', recordedAt: '2026-11-30T09:00:00.000Z', pm25: 2 },
  ]);
  assert.equal(rows.length, 2);
  assert.deepEqual(rows.map((row) => row.recordedAt), [
    '2026-11-30T09:00:00.000Z',
    '2026-11-30T10:00:00.000Z',
  ]);
  assert.equal(rows[0].pm25, 2);
  assert.equal(rows[0].pm10, 3);
  assert.equal(new Set(rows.map((row) => row.label)).size, 2);
});

test('station pagination includes all pages and BOTH stations in both domain lists', async () => {
  const stations = Array.from({ length: 47 }, (_, index) => ({
    id: `station-${index + 1}`,
    type: index === 22 ? 'BOTH' : index % 2 === 0 ? 'AIR' : 'WATER',
  }));
  const requestedPages = [];
  const allStations = await fetchAllPages(async (page, limit) => {
    requestedPages.push(page);
    return stations.slice((page - 1) * limit, page * limit);
  }, 20);

  assert.deepEqual(requestedPages, [1, 2, 3]);
  assert.equal(allStations.length, 47);
  assert.equal(stationsForDomain(allStations, 'AIR').length, 24);
  assert.equal(stationsForDomain(allStations, 'WATER').length, 24);
  assert.ok(stationsForDomain(allStations, 'AIR').some((station) => station.type === 'BOTH'));
  assert.ok(stationsForDomain(allStations, 'WATER').some((station) => station.type === 'BOTH'));
});

test('dashboard index summaries exclude nulls and inactive stations but preserve zero', () => {
  const air = summarizeCityIndices([
    { station: { id: 'null', status: 'ACTIVE' }, latest: { aqi: null } },
    { station: { id: 'missing', status: 'ACTIVE' }, latest: {} },
    { station: { id: 'zero', status: 'ACTIVE' }, latest: { aqi: 0 } },
    { station: { id: 'high', status: 'ACTIVE' }, latest: { aqi: '100' } },
    { station: { id: 'inactive', status: 'INACTIVE' }, latest: { aqi: 500 } },
  ], [
    { station: { id: 'water-null', status: 'ACTIVE' }, latest: { wqi: null } },
    { station: { id: 'water-zero', status: 'ACTIVE' }, latest: { wqi: 0 } },
  ]);

  assert.equal(air.cityAqi, 50);
  assert.equal(air.airIndexCount, 2);
  assert.equal(air.worst.station.id, 'high');
  assert.equal(air.cityWqi, 0);
  assert.equal(air.waterIndexCount, 1);
});
