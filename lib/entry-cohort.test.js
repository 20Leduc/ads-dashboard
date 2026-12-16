import test from 'node:test'
import assert from 'node:assert/strict'

import {
  bucketKey,
  bucketLabel,
  bucketTitle,
  buildEntryCohort,
  cohortBuckets,
  defaultCohortRange,
} from './entry-cohort.js'
import { buildOverview } from './overview.js'

test('the default range covers the last six months, from the first day of the month', () => {
  assert.deepEqual(defaultCohortRange('2026-12-16'), { startDate: '2026-07-01', endDate: '2026-12-16' })
  assert.deepEqual(defaultCohortRange('2026-03-10'), { startDate: '2025-10-01', endDate: '2026-03-10' })
})

test('a day falls in its day, its week from Monday, its month and its year', () => {
  assert.equal(bucketKey('2026-12-06', 'day'), '2026-12-06')
  assert.equal(bucketKey('2026-12-06', 'week'), '2026-11-30') // dimanche → lundi précédent
  assert.equal(bucketKey('2026-11-30', 'week'), '2026-11-30')
  assert.equal(bucketKey('2026-12-06', 'month'), '2026-12')
  assert.equal(bucketKey('2026-12-06', 'year'), '2026')
})

test('the buckets cover the whole range, empty ones included', () => {
  assert.deepEqual(cohortBuckets('2026-10-15', '2026-12-03', 'month'), ['2026-10', '2026-11', '2026-12'])
  assert.deepEqual(cohortBuckets('2026-11-27', '2026-12-08', 'week'), ['2026-11-23', '2026-11-30', '2026-12-07'])
  assert.deepEqual(cohortBuckets('2026-12-30', '2027-01-01', 'day'), ['2026-12-30', '2026-12-31', '2027-01-01'])
  assert.deepEqual(cohortBuckets('2025-06-01', '2026-02-01', 'year'), ['2025', '2026'])
  assert.deepEqual(cohortBuckets('2026-12-10', '2026-12-01', 'month'), [])
})

test('the labels name each period in French', () => {
  assert.equal(bucketLabel('2026-11', 'month'), 'nov. 26')
  assert.equal(bucketTitle('2026-11', 'month'), 'novembre 2026')
  assert.equal(bucketLabel('2026-11-30', 'week'), '30/11')
  assert.equal(bucketTitle('2026-11-30', 'week'), 'Semaine du 30/11 au 06/12/2026')
  assert.equal(bucketLabel('2026-12-06', 'day'), '06/12')
  assert.equal(bucketTitle('2026-12-06', 'day'), '06/12/2026')
  assert.equal(bucketLabel('2026', 'year'), '2026')
})

const events = [
  // a : entré en novembre, qualifié en décembre, deal qualifié puis gagné en décembre
  { id: 1, lead_id: 'a', event_type: 'lead_created', event_at: '2026-11-20T09:00:00Z' },
  { id: 2, lead_id: 'a', event_type: 'setting_updated', event_at: '2026-12-02T09:00:00Z', setting_status: 'Lead qualifié' },
  { id: 3, lead_id: 'a', event_type: 'closing_updated', event_at: '2026-12-05T09:00:00Z', closing_status: 'Deal Qualifié' },
  { id: 4, lead_id: 'a', event_type: 'closing_updated', event_at: '2026-12-09T09:00:00Z', closing_status: 'Deal Won' },
  // b : entré et qualifié en novembre
  { id: 5, lead_id: 'b', event_type: 'lead_created', event_at: '2026-11-03T09:00:00Z' },
  { id: 6, lead_id: 'b', event_type: 'setting_updated', event_at: '2026-11-04T09:00:00Z', setting_status: 'Lead qualifié' },
  // c : entré en novembre, qualifié puis « Pas qualifié » : ne compte plus
  { id: 7, lead_id: 'c', event_type: 'lead_created', event_at: '2026-11-10T09:00:00Z' },
  { id: 8, lead_id: 'c', event_type: 'setting_updated', event_at: '2026-11-11T09:00:00Z', setting_status: 'Lead qualifié' },
  { id: 9, lead_id: 'c', event_type: 'setting_updated', event_at: '2026-11-12T09:00:00Z', setting_status: 'Lead non qualifié' },
  // d : entré le 1er décembre à 00h30 à Paris (30/11 en UTC), jamais qualifié
  { id: 10, lead_id: 'd', event_type: 'lead_created', event_at: '2026-11-30T23:30:00Z' },
  { id: 11, lead_id: 'd', event_type: 'setting_updated', event_at: '2026-12-01T09:00:00Z', setting_status: 'NRP +1' },
  // e : entré en octobre, qualifié en novembre
  { id: 12, lead_id: 'e', event_type: 'lead_created', event_at: '2026-10-28T09:00:00Z' },
  { id: 13, lead_id: 'e', event_type: 'setting_updated', event_at: '2026-11-02T09:00:00Z', setting_status: 'Lead qualifié' },
  // orphelin : statut sans lead_created, compté par date d'événement seulement
  { id: 14, lead_id: 'orphan', event_type: 'setting_updated', event_at: '2026-11-15T09:00:00Z', setting_status: 'Lead qualifié' },
  // f : lead_created en double, compté une fois à sa première entrée
  { id: 15, lead_id: 'f', event_type: 'lead_created', event_at: '2026-12-03T09:00:00Z' },
  { id: 16, lead_id: 'f', event_type: 'lead_created', event_at: '2026-11-25T09:00:00Z' },
]

const month = (rows, key) => rows.find((r) => r.key === key)

test('a lead counts in the month it entered, even when qualified later', () => {
  const { rows } = buildEntryCohort({ events, type: 'qualified', granularity: 'month', startDate: '2026-10-01', endDate: '2026-12-16' })
  assert.deepEqual(rows.map((r) => r.key), ['2026-10', '2026-11', '2026-12'])
  assert.deepEqual(month(rows, '2026-10'), { key: '2026-10', leads: 1, count: 1, eventCount: 0 })
  // novembre : a, b, c, f entrés ; a et b qualifiés aujourd'hui ; e et l'orphelin qualifiés en novembre (b aussi)
  assert.deepEqual(month(rows, '2026-11'), { key: '2026-11', leads: 4, count: 2, eventCount: 3 })
  // décembre : d entré (1er décembre à Paris) ; a qualifié en décembre
  assert.deepEqual(month(rows, '2026-12'), { key: '2026-12', leads: 1, count: 0, eventCount: 1 })
})

test('deals qualified include deals won, and each lead counts once per period', () => {
  const dq = buildEntryCohort({ events, type: 'dealQualified', granularity: 'month', startDate: '2026-11-01', endDate: '2026-12-31' })
  assert.deepEqual(dq.rows, [
    { key: '2026-11', leads: 4, count: 1, eventCount: 0 },
    { key: '2026-12', leads: 1, count: 0, eventCount: 1 },
  ])
  const won = buildEntryCohort({ events, type: 'dealWon', granularity: 'month', startDate: '2026-11-01', endDate: '2026-12-31' })
  assert.deepEqual(won.rows.map((r) => [r.key, r.count, r.eventCount]), [['2026-11', 1, 0], ['2026-12', 0, 1]])
})

test('the totals match the cards at the top of the home page for the same range', () => {
  const range = { startDate: '2026-11-01', endDate: '2026-12-16' }
  const overview = buildOverview({ events, spend: [], ...range })
  const cases = [['qualified', 'qualifiedLeads'], ['dealQualified', 'qualifiedDeals'], ['dealWon', 'dealsWon']]
  for (const [type, card] of cases) {
    const { totals } = buildEntryCohort({ events, type, granularity: 'week', ...range })
    assert.equal(totals.eventCount, overview[card], type)
  }
  const { totals } = buildEntryCohort({ events, type: 'qualified', granularity: 'month', ...range })
  assert.deepEqual(totals, { leads: 5, count: 2, rate: 0.4, eventCount: 4 })
})

test('an inverted or empty range gives no rows and no rate', () => {
  const result = buildEntryCohort({ events, type: 'qualified', granularity: 'month', startDate: '2026-12-10', endDate: '2026-12-01' })
  assert.deepEqual(result, { rows: [], totals: { leads: 0, count: 0, rate: null, eventCount: 0 } })
})
