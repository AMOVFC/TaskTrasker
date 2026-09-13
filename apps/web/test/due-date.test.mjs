import assert from 'node:assert/strict'
import test from 'node:test'

import {
  dateInputValueToIso,
  formatDateInputValue,
  parseDueDateFromDescription,
} from '../lib/tasks/due-date.mjs'

// Friday, 10 April 2026, used as the injected clock throughout.
const NOW = new Date(2026, 3, 10)

/** Read a parsed ISO result back as a local Y-M-D string. */
function localDay(iso) {
  assert.ok(iso, 'expected a parsed date')
  return formatDateInputValue(iso)
}

test('parses ISO dates', () => {
  assert.equal(localDay(parseDueDateFromDescription('ship by 2026-04-15', NOW)), '2026-04-15')
})

test('parses US slash dates', () => {
  assert.equal(localDay(parseDueDateFromDescription('due 12/25/2026', NOW)), '2026-12-25')
})

test('parses month-day-year in long and short form', () => {
  assert.equal(localDay(parseDueDateFromDescription('due: March 1, 2027', NOW)), '2027-03-01')
  assert.equal(localDay(parseDueDateFromDescription('Apr 3rd 2027', NOW)), '2027-04-03')
})

test('month-day without a year rolls forward when already past', () => {
  assert.equal(localDay(parseDueDateFromDescription('launch April 15', NOW)), '2026-04-15')
  assert.equal(localDay(parseDueDateFromDescription('retro April 1', NOW)), '2027-04-01')
})

test('parses day-month order', () => {
  assert.equal(localDay(parseDueDateFromDescription('ship 15 April', NOW)), '2026-04-15')
  assert.equal(localDay(parseDueDateFromDescription('ship 20th Dec', NOW)), '2026-12-20')
})

test('parses relative day phrases', () => {
  assert.equal(localDay(parseDueDateFromDescription('do it today', NOW)), '2026-04-10')
  assert.equal(localDay(parseDueDateFromDescription('do it tomorrow', NOW)), '2026-04-11')
  assert.equal(localDay(parseDueDateFromDescription('next week sometime', NOW)), '2026-04-17')
  assert.equal(localDay(parseDueDateFromDescription('next month', NOW)), '2026-05-10')
})

test('parses "in N days/weeks"', () => {
  assert.equal(localDay(parseDueDateFromDescription('in 3 days', NOW)), '2026-04-13')
  assert.equal(localDay(parseDueDateFromDescription('in 1 day', NOW)), '2026-04-11')
  assert.equal(localDay(parseDueDateFromDescription('in 2 weeks', NOW)), '2026-04-24')
})

test('weekday names resolve to the next occurrence, never today', () => {
  // NOW is a Friday, so "friday" means next Friday rather than today.
  assert.equal(localDay(parseDueDateFromDescription('ship friday', NOW)), '2026-04-17')
  assert.equal(localDay(parseDueDateFromDescription('ship monday', NOW)), '2026-04-13')
  assert.equal(localDay(parseDueDateFromDescription('ship next tuesday', NOW)), '2026-04-14')
})

test('returns null when no date is present', () => {
  assert.equal(parseDueDateFromDescription('', NOW), null)
  assert.equal(parseDueDateFromDescription('   ', NOW), null)
  assert.equal(parseDueDateFromDescription('refactor the workspace component', NOW), null)
})

test('an explicit ISO date wins over a relative phrase in the same text', () => {
  assert.equal(localDay(parseDueDateFromDescription('start tomorrow, due 2026-06-01', NOW)), '2026-06-01')
})

test('formatDateInputValue handles absent and invalid values', () => {
  assert.equal(formatDateInputValue(null), '')
  assert.equal(formatDateInputValue(undefined), '')
  assert.equal(formatDateInputValue(''), '')
  assert.equal(formatDateInputValue('not a date'), '')
  assert.equal(formatDateInputValue(new Date(2026, 0, 5)), '2026-01-05')
})

test('dateInputValueToIso round-trips through formatDateInputValue', () => {
  const iso = dateInputValueToIso('2026-04-15')
  assert.equal(formatDateInputValue(iso), '2026-04-15')
  assert.equal(dateInputValueToIso(''), null)
})
