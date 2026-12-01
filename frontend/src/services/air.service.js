// Air quality data service.
import { request, USE_MOCKS } from './api';
import { mock } from './mockData';
import {
  fetchAllPages,
  normalizeCitySummary,
  normalizeHistory,
  stationsForDomain,
  withAirMetadata,
} from './adapters.js';

export const airService = {
  getStations() {
    if (USE_MOCKS) return mock.getAirStations().then((stations) => stationsForDomain(stations, 'AIR'));
    // Fetch every server page, then include BOTH stations because they support air.
    return fetchAllPages((page, limit) => request(`/stations?page=${page}&limit=${limit}`))
      .then((stations) => stationsForDomain(stations, 'AIR'));
  },

  getLatest(stationId) {
    if (!stationId) return Promise.resolve(null);
    if (USE_MOCKS) return mock.getLatestAir(stationId).then(withAirMetadata);
    // Backend: GET /api/air/latest?stationId=...
    return request(`/air/latest?stationId=${encodeURIComponent(stationId)}`).then(withAirMetadata);
  },

  getSeries(stationId, hours) {
    if (!stationId) return Promise.resolve([]);
    if (USE_MOCKS) return mock.getAirSeries(stationId, hours).then(normalizeHistory);
    // Backend: GET /api/air/history?stationId=...&hours=...
    return request(`/air/history?stationId=${encodeURIComponent(stationId)}&hours=${encodeURIComponent(hours)}`)
      .then(normalizeHistory);
  },

  async getCitySummary() {
    const summary = USE_MOCKS ? await mock.getAirCitySummary() : await request('/air/summary');
    // Backend: GET /api/air/summary
    return normalizeCitySummary(summary, withAirMetadata);
  },
};
