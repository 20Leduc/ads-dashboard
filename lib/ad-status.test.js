import test from 'node:test'
import assert from 'node:assert/strict'

import { AD_STATUS, adStatusLabel, adStatusOf, matchesAdStatus } from './ad-status.js'

test('only an active Meta ad is running, every other Meta status is stopped', () => {
  assert.equal(adStatusLabel('ACTIVE'), AD_STATUS.RUNNING)
  for (const status of ['PAUSED', 'CAMPAIGN_PAUSED', 'ADSET_PAUSED', 'ARCHIVED', 'DELETED', 'DISAPPROVED', 'PENDING_REVIEW', 'WITH_ISSUES']) {
    assert.equal(adStatusLabel(status), AD_STATUS.STOPPED, status)
  }
})

test('the French statuses copied from Airtable keep their meaning', () => {
  assert.equal(adStatusLabel('En cours'), AD_STATUS.RUNNING)
  assert.equal(adStatusLabel('En-cours'), AD_STATUS.RUNNING)
  assert.equal(adStatusLabel(" A l'arrêt "), AD_STATUS.STOPPED)
})

test('an ad without a known status has no label', () => {
  assert.equal(adStatusLabel(null), null)
  assert.equal(adStatusLabel(undefined), null)
  assert.equal(adStatusLabel('  '), null)
})

test('the status of an ad is looked up by its id', () => {
  const statuses = { '120255352425800221': 'ACTIVE', '120256444109690221': 'CAMPAIGN_PAUSED' }
  assert.equal(adStatusOf(statuses, '120255352425800221'), AD_STATUS.RUNNING)
  assert.equal(adStatusOf(statuses, '120256444109690221'), AD_STATUS.STOPPED)
  assert.equal(adStatusOf(statuses, 'no_ad'), null)
  assert.equal(adStatusOf(statuses, undefined), null)
  assert.equal(adStatusOf(undefined, '120255352425800221'), null)
})

test('the status filter keeps every ad when empty, otherwise only the chosen status', () => {
  assert.equal(matchesAdStatus(AD_STATUS.RUNNING, ''), true)
  assert.equal(matchesAdStatus(null, ''), true)
  assert.equal(matchesAdStatus(AD_STATUS.RUNNING, AD_STATUS.RUNNING), true)
  assert.equal(matchesAdStatus(AD_STATUS.STOPPED, AD_STATUS.RUNNING), false)
  assert.equal(matchesAdStatus(null, AD_STATUS.STOPPED), false)
})
