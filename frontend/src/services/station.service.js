// Monitoring stations service.
import { request, USE_MOCKS } from './api';
import { mock } from './mockData';
import { fetchAllPages } from './adapters.js';

export const stationService = {
  getStations() {
    if (USE_MOCKS) return mock.getStations();
    // Backend pagination defaults to 20; load every page for network-wide views.
    return fetchAllPages((page, limit) => request(`/stations?page=${page}&limit=${limit}`));
  },

  getStation(id) {
    if (USE_MOCKS) {
      return mock.getStations().then((list) => list.find((s) => s.id === id) || null);
    }
    // Backend: GET /api/stations/:id
    return request(`/stations/${id}`);
  },

  addStation(payload) {
    if (USE_MOCKS) return mock.addStation(payload);
    // Backend: POST /api/stations
    return request('/stations', { method: 'POST', body: payload });
  },
};
