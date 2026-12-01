// Water quality data service.
import { request, USE_MOCKS } from './api';
import { mock } from './mockData';
import {
  fetchAllPages,
  normalizeCitySummary,
  normalizeHistory,
  stationsForDomain,
  withWaterMetadata,
} from './adapters.js';

export const waterService = {
  getStations() {
    if (USE_MOCKS) return mock.getWaterStations().then((stations) => stationsForDomain(stations, 'WATER'));
    // Fetch every server page, then include BOTH stations because they support water.
    return fetchAllPages((page, limit) => request(`/stations?page=${page}&limit=${limit}`))
      .then((stations) => stationsForDomain(stations, 'WATER'));
  },

  getLatest(stationId) {
    if (!stationId) return Promise.resolve(null);
    if (USE_MOCKS) return mock.getLatestWater(stationId).then(withWaterMetadata);
    // Backend: GET /api/water/latest?stationId=...
    return request(`/water/latest?stationId=${encodeURIComponent(stationId)}`).then(withWaterMetadata);
  },

  getSeries(stationId, hours) {
    if (!stationId) return Promise.resolve([]);
    if (USE_MOCKS) return mock.getWaterSeries(stationId, hours).then(normalizeHistory);
    // Backend: GET /api/water/history?stationId=...&hours=...
    return request(`/water/history?stationId=${encodeURIComponent(stationId)}&hours=${encodeURIComponent(hours)}`)
      .then(normalizeHistory);
  },

  async getCitySummary() {
    const summary = USE_MOCKS ? await mock.getWaterCitySummary() : await request('/water/summary');
    // Backend: GET /api/water/summary
    return normalizeCitySummary(summary, withWaterMetadata);
  },
};
