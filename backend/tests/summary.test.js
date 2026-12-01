const assert = require('node:assert/strict');
const express = require('express');
const jwt = require('jsonwebtoken');
const request = require('supertest');

process.env.JWT_SECRET = 'summary-tests-only-secret';

const ADMIN_ID = '11111111-1111-4111-8111-111111111111';
const OPERATOR_ID = '22222222-2222-4222-8222-222222222222';
const VIEWER_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const AIR_ID = '33333333-3333-4333-8333-333333333333';
const BOTH_ID = '44444444-4444-4444-8444-444444444444';
const UNASSIGNED_AIR_ID = '55555555-5555-4555-8555-555555555555';
const WATER_ID = '66666666-6666-4666-8666-666666666666';
const ENDED_WATER_ID = '77777777-7777-4777-8777-777777777777';
const NULL_WATER_ID = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';
const INACTIVE_AIR_ID = '88888888-8888-4888-8888-888888888888';
const EMPTY_AIR_ID = '99999999-9999-4999-8999-999999999999';
const NULL_AIR_ID = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const PENDING_AIR_ID = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const OLD_AIR_ID = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';
const recentAt = new Date(Date.now() - 5 * 60 * 1000);
const staleAt = new Date(Date.now() - 26 * 60 * 60 * 1000);

const users = new Map([
  [ADMIN_ID, { id: ADMIN_ID, fullname: 'Admin', email: 'admin@test.invalid', isactive: true, userroles: [{ role: { name: 'ADMIN' } }] }],
  [OPERATOR_ID, { id: OPERATOR_ID, fullname: 'Operator', email: 'operator@test.invalid', isactive: true, userroles: [{ role: { name: 'OPERATOR' } }] }],
  [VIEWER_ID, { id: VIEWER_ID, fullname: 'Viewer', email: 'viewer@test.invalid', isactive: true, userroles: [{ role: { name: 'VIEWER' } }] }],
]);

const stations = [
  { id: AIR_ID, name: 'Air One', stationcode: 'AIR1', stationtype: 'AIR', status: 'ACTIVE', latitude: 28.6, longitude: 77.2, locality: 'North', districts: { name: 'North District' } },
  { id: BOTH_ID, name: 'Air and Water', stationcode: 'BOTH1', stationtype: 'BOTH', status: 'ACTIVE', latitude: 28.7, longitude: 77.3, locality: null, districts: { name: 'Central District' } },
  { id: UNASSIGNED_AIR_ID, name: 'Unassigned Air', stationcode: 'AIR2', stationtype: 'AIR', status: 'ACTIVE', latitude: 28.8, longitude: 77.4, locality: 'South', districts: { name: 'South District' } },
  { id: WATER_ID, name: 'Water One', stationcode: 'WAT1', stationtype: 'WATER', status: 'ACTIVE', latitude: 28.9, longitude: 77.5, locality: 'River', districts: { name: 'River District' } },
  { id: ENDED_WATER_ID, name: 'Ended Water', stationcode: 'WAT2', stationtype: 'WATER', status: 'ACTIVE', latitude: 29, longitude: 77.6, locality: 'River', districts: { name: 'River District' } },
  { id: NULL_WATER_ID, name: 'Null Index Water', stationcode: 'WAT3', stationtype: 'WATER', status: 'ACTIVE', latitude: 29.05, longitude: 77.65, locality: 'River', districts: { name: 'River District' } },
  { id: INACTIVE_AIR_ID, name: 'Inactive Air', stationcode: 'AIR3', stationtype: 'AIR', status: 'INACTIVE', latitude: 29.1, longitude: 77.7, locality: 'West', districts: { name: 'West District' } },
  { id: EMPTY_AIR_ID, name: 'Empty Air', stationcode: 'AIR4', stationtype: 'AIR', status: 'ACTIVE', latitude: 29.2, longitude: 77.8, locality: 'East', districts: { name: 'East District' } },
  { id: NULL_AIR_ID, name: 'Null Index Air', stationcode: 'AIR5', stationtype: 'AIR', status: 'ACTIVE', latitude: 29.3, longitude: 77.9, locality: 'East', districts: { name: 'East District' } },
  { id: PENDING_AIR_ID, name: 'Pending Air', stationcode: 'AIR6', stationtype: 'AIR', status: 'ACTIVE', latitude: 29.4, longitude: 78, locality: 'East', districts: { name: 'East District' } },
  { id: OLD_AIR_ID, name: 'Old Air', stationcode: 'AIR7', stationtype: 'AIR', status: 'ACTIVE', latitude: 29.5, longitude: 78.1, locality: 'East', districts: { name: 'East District' } },
];
const stationById = new Map(stations.map((station) => [station.id, station]));
const assignments = [
  ...[AIR_ID, BOTH_ID, INACTIVE_AIR_ID, EMPTY_AIR_ID, NULL_AIR_ID, PENDING_AIR_ID, OLD_AIR_ID, WATER_ID, NULL_WATER_ID]
    .map((stationid) => ({ userid: OPERATOR_ID, stationid, endedat: null })),
  { userid: OPERATOR_ID, stationid: ENDED_WATER_ID, endedat: new Date('2026-11-01T00:00:00.000Z') },
];

function measurement(id, stationid, code, domain, measuredat, value, validationstatus = 'ACCEPTED') {
  return {
    id,
    stationid,
    parameterid: `parameter-${domain}-${code}`,
    value,
    measuredat: new Date(measuredat),
    source: 'SENSOR',
    validationstatus,
    stations: stationById.get(stationid),
    parameters: { code, name: code, domain, units: { symbol: 'unit' } },
    indexresultmeasurements: [],
  };
}

function attachIndex(type, value, inputs) {
  const result = {
    value,
    category: type === 'AQI' ? 'MODERATE' : 'GOOD',
    methodversions: { indextype: type },
    indexresultmeasurements: inputs.map((input) => ({
      measurements: {
        stationid: input.stationid,
        measuredat: input.measuredat,
        validationstatus: input.validationstatus,
        parameters: { domain: input.parameters.domain },
      },
    })),
  };
  for (const input of inputs) input.indexresultmeasurements.push({ indexresults: result });
  return result;
}

const airPm25 = measurement('air-pm25', AIR_ID, 'pm25', 'AIR', recentAt, 21);
const airPm10 = measurement('air-pm10', AIR_ID, 'pm10', 'AIR', recentAt, 31);
attachIndex('AQI', 80, [airPm25, airPm10]);
const bothAir = measurement('both-air', BOTH_ID, 'pm10', 'AIR', recentAt, 42);
attachIndex('AQI', 40, [bothAir]);
const bothWater = measurement('both-water', BOTH_ID, 'ph', 'WATER', recentAt, 7.4);
attachIndex('WQI', 0, [bothWater]);
const unassignedAir = measurement('unassigned-air', UNASSIGNED_AIR_ID, 'pm25', 'AIR', recentAt, 50);
attachIndex('AQI', 500, [unassignedAir]);
const waterReading = measurement('water-reading', WATER_ID, 'ph', 'WATER', recentAt, 7.2);
attachIndex('WQI', 75, [waterReading]);
const nullWaterReading = measurement('null-water-reading', NULL_WATER_ID, 'ph', 'WATER', recentAt, 7.1);
const endedWater = measurement('ended-water-reading', ENDED_WATER_ID, 'ph', 'WATER', recentAt, 7.8);
attachIndex('WQI', 88, [endedWater]);
const inactiveAir = measurement('inactive-air-reading', INACTIVE_AIR_ID, 'pm25', 'AIR', recentAt, 70);
attachIndex('AQI', 200, [inactiveAir]);
const oldAir = measurement('old-air-reading', OLD_AIR_ID, 'pm25', 'AIR', staleAt, 60);
attachIndex('AQI', 95, [oldAir]);
const nullAirOldSource = measurement('null-air-old-source', NULL_AIR_ID, 'so2', 'AIR', staleAt, 9);
const nullAirCurrent = measurement('null-air-current', NULL_AIR_ID, 'pm25', 'AIR', recentAt, 99);
attachIndex('AQI', 333, [nullAirOldSource]);
nullAirCurrent.indexresultmeasurements = [{ indexresults: nullAirOldSource.indexresultmeasurements[0].indexresults }];
const pendingAir = measurement('pending-air-reading', PENDING_AIR_ID, 'pm25', 'AIR', recentAt, 12, 'FLAGGED');
const rejectedAir = measurement('rejected-air-reading', PENDING_AIR_ID, 'pm25', 'AIR', new Date(recentAt.getTime() + 1000), 1, 'REJECTED');
const flaggedNewAir = measurement('flagged-new-air', AIR_ID, 'pm25', 'AIR', new Date(recentAt.getTime() + 1000), 999, 'FLAGGED');

const allMeasurements = [
  airPm25, airPm10, bothAir, bothWater, unassignedAir, waterReading, nullWaterReading, endedWater,
  inactiveAir, oldAir, nullAirOldSource, nullAirCurrent, pendingAir, rejectedAir, flaggedNewAir,
];

let lastStationQuery;
let lastLatestGroupQuery;
let lastLatestRowsQuery;
let lastTrendQuery;
let databaseError = false;
let stationQueryError = false;
let noStations = false;

function matchesMeasurement(row, where) {
  if (where.stationid?.in && !where.stationid.in.includes(row.stationid)) return false;
  if (where.stationid && typeof where.stationid === 'string' && where.stationid !== row.stationid) return false;
  if (where.parameters?.is?.domain && row.parameters.domain !== where.parameters.is.domain) return false;
  if (where.validationstatus && row.validationstatus !== where.validationstatus) return false;
  if (where.measuredat?.gte && row.measuredat < where.measuredat.gte) return false;
  if (where.OR && !where.OR.some((pair) => (
    pair.stationid === row.stationid && pair.measuredat.getTime() === row.measuredat.getTime()
  ))) return false;
  return true;
}

const prismaMock = {
  user: { async findUnique({ where }) { return users.get(where.id) || null; } },
  monitoringstation: {
    async findMany(args) {
      lastStationQuery = args;
      if (stationQueryError) throw new Error('mock station database failure');
      if (noStations) return [];
      const allowedTypes = args.where.stationtype.in;
      const assignmentFilter = args.where.stationassignments?.some;
      return stations
        .filter((station) => allowedTypes.includes(station.stationtype))
        .filter((station) => !assignmentFilter || assignments.some((assignment) => (
          assignment.userid === assignmentFilter.userid &&
          assignment.endedat === assignmentFilter.endedat &&
          assignment.stationid === station.id
        )))
        .map((station) => ({ ...station, districts: station.districts }));
    },
  },
  measurement: {
    async groupBy(args) {
      lastLatestGroupQuery = args;
      if (databaseError) throw new Error('mock measurement database failure');
      const latestByStation = new Map();
      for (const row of allMeasurements.filter((entry) => matchesMeasurement(entry, args.where))) {
        const current = latestByStation.get(row.stationid);
        if (!current || row.measuredat > current) latestByStation.set(row.stationid, row.measuredat);
      }
      return [...latestByStation.entries()].map(([stationid, measuredat]) => ({
        stationid,
        _max: { measuredat },
      }));
    },
    async findMany(args) {
      if (databaseError) throw new Error('mock measurement database failure');
      if (args.where.OR) lastLatestRowsQuery = args;
      if (args.where.measuredat?.gte) lastTrendQuery = args;
      return allMeasurements
        .filter((row) => matchesMeasurement(row, args.where))
        .sort((left, right) => right.measuredat - left.measuredat);
    },
  },
};

const configPath = require.resolve('../config');
require.cache[configPath] = { id: configPath, filename: configPath, loaded: true, exports: prismaMock };

const app = express();
app.use('/api/air', require('../routes/air'));
app.use('/api/water', require('../routes/water'));

function token(userId) {
  return `Bearer ${jwt.sign({ userId }, process.env.JWT_SECRET, { algorithm: 'HS256', expiresIn: '1h' })}`;
}

async function run() {
  const unauthenticated = await request(app).get('/api/air/summary');
  assert.equal(unauthenticated.status, 401);
  const unauthorizedRole = await request(app).get('/api/air/summary').set('Authorization', token(VIEWER_ID));
  assert.equal(unauthorizedRole.status, 403);

  const adminAir = await request(app).get('/api/air/summary').set('Authorization', token(ADMIN_ID));
  assert.equal(adminAir.status, 200);
  const adminAirEntries = adminAir.body.byStation;
  assert.deepEqual(adminAirEntries.map(({ station }) => station.id).sort(), [
    AIR_ID, BOTH_ID, UNASSIGNED_AIR_ID, INACTIVE_AIR_ID, EMPTY_AIR_ID, NULL_AIR_ID, PENDING_AIR_ID, OLD_AIR_ID,
  ].sort());
  const airLatest = adminAirEntries.find(({ station }) => station.id === AIR_ID).latest;
  assert.equal(airLatest.aqi, 80);
  assert.equal(airLatest.pm25, 21);
  assert.equal(airLatest.pm10, 31);
  assert.equal(airLatest.recordedAt, recentAt.toISOString());
  assert.equal(adminAirEntries.find(({ station }) => station.id === BOTH_ID).station.type, 'BOTH');
  assert.equal(adminAirEntries.find(({ station }) => station.id === INACTIVE_AIR_ID).latest.aqi, 200);
  assert.equal(adminAirEntries.find(({ station }) => station.id === EMPTY_AIR_ID).latest, null);
  assert.equal(adminAirEntries.find(({ station }) => station.id === PENDING_AIR_ID).latest, null);
  const nullIndexLatest = adminAirEntries.find(({ station }) => station.id === NULL_AIR_ID).latest;
  assert.equal(nullIndexLatest.aqi, null);
  assert.equal(nullIndexLatest.recordedAt, recentAt.toISOString());
  assert.equal(Object.hasOwn(nullIndexLatest, 'so2'), false);
  assert.equal(adminAirEntries.find(({ station }) => station.id === OLD_AIR_ID).latest.aqi, 95);

  assert.equal(lastLatestGroupQuery.where.validationstatus, 'ACCEPTED');
  assert.equal(lastLatestGroupQuery.where.parameters.is.domain, 'AIR');
  assert.ok(lastLatestRowsQuery.where.OR.some((pair) => pair.stationid === AIR_ID));
  assert.ok(lastTrendQuery.where.measuredat.gte instanceof Date);
  assert.ok(Date.now() - lastTrendQuery.where.measuredat.gte.getTime() >= 24 * 60 * 60 * 1000);
  assert.ok(Date.now() - lastTrendQuery.where.measuredat.gte.getTime() < 24 * 60 * 60 * 1000 + 1000);
  assert.equal(lastTrendQuery.where.validationstatus, 'ACCEPTED');
  assert.equal(lastTrendQuery.take, undefined);
  assert.equal(lastTrendQuery.where.parameters.is.domain, 'AIR');
  assert.equal(lastTrendQuery.where.stationid.in.includes(INACTIVE_AIR_ID), false);
  assert.equal(lastStationQuery.where.stationassignments, undefined);

  const recentAirBucket = adminAir.body.trend.find((point) => (
    new Date(point.timestamp).getTime() === Math.floor(recentAt.getTime() / 3600000) * 3600000
  ));
  assert.ok(recentAirBucket);
  assert.equal(recentAirBucket.value, 206.7); // 80, 40, and 500; inactive, null, pending, and stale values are excluded.
  assert.match(recentAirBucket.timestamp, /^\d{4}-\d{2}-\d{2}T\d{2}:00:00\.000Z$/);

  const operatorAir = await request(app).get('/api/air/summary').set('Authorization', token(OPERATOR_ID));
  assert.equal(operatorAir.status, 200);
  assert.deepEqual(operatorAir.body.byStation.map(({ station }) => station.id).sort(), [
    AIR_ID, BOTH_ID, INACTIVE_AIR_ID, EMPTY_AIR_ID, NULL_AIR_ID, PENDING_AIR_ID, OLD_AIR_ID,
  ].sort());
  assert.deepEqual(lastStationQuery.where.stationassignments.some, { userid: OPERATOR_ID, endedat: null });

  const adminWater = await request(app).get('/api/water/summary').set('Authorization', token(ADMIN_ID));
  assert.equal(adminWater.status, 200);
  assert.deepEqual(adminWater.body.byStation.map(({ station }) => station.id).sort(), [BOTH_ID, WATER_ID, ENDED_WATER_ID, NULL_WATER_ID].sort());
  assert.equal(adminWater.body.byStation.find(({ station }) => station.id === WATER_ID).latest.wqi, 75);
  assert.equal(adminWater.body.byStation.find(({ station }) => station.id === BOTH_ID).latest.wqi, 0);
  assert.equal(adminWater.body.byStation.find(({ station }) => station.id === NULL_WATER_ID).latest.wqi, null);

  const operatorWater = await request(app).get('/api/water/summary').set('Authorization', token(OPERATOR_ID));
  assert.equal(operatorWater.status, 200);
  assert.deepEqual(operatorWater.body.byStation.map(({ station }) => station.id).sort(), [BOTH_ID, WATER_ID, NULL_WATER_ID].sort());

  noStations = true;
  const emptyNetwork = await request(app).get('/api/air/summary').set('Authorization', token(ADMIN_ID));
  assert.equal(emptyNetwork.status, 200);
  assert.deepEqual(emptyNetwork.body, { byStation: [], trend: [] });
  noStations = false;

  databaseError = true;
  const measurementFailure = await request(app).get('/api/air/summary').set('Authorization', token(ADMIN_ID));
  assert.equal(measurementFailure.status, 500);
  assert.deepEqual(measurementFailure.body, { error: 'Unable to load air summary' });
  databaseError = false;

  stationQueryError = true;
  const stationFailure = await request(app).get('/api/water/summary').set('Authorization', token(ADMIN_ID));
  assert.equal(stationFailure.status, 500);
  assert.deepEqual(stationFailure.body, { error: 'Unable to load water summary' });
  stationQueryError = false;

  console.log('City summary route tests passed.');
}

run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
