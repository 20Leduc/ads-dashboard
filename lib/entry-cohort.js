import {
  currentSettingStatuses,
  distinctLeadIds,
  eventDay,
  filterEventsByDateRange,
  isDealQualifiedStatus,
  isDealWonStatus,
  isQualifiedStatus,
  splitLeadEvents,
} from './lead-events.js'

// « Qualité des leads par date d'entrée » (page d'accueil) : chaque lead est
// rattaché au jour de son entrée, même s'il est qualifié plus tard, pour juger
// les leads envoyés sur une période. Le « comptage actuel » reprend les règles
// des cartes du haut de page : chaque étape à la date de son propre événement.

const pad = (value) => String(value).padStart(2, '0')
const DAY_MS = 86400000
const toUtc = (day) => Date.parse(`${day}T00:00:00Z`)
const fromUtc = (time) => new Date(time).toISOString().slice(0, 10)

const MONTHS_SHORT = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.']
const MONTHS_LONG = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre']

export const COHORT_TYPES = [
  { key: 'qualified', label: 'Leads qualifiés' },
  { key: 'dealQualified', label: 'Deals qualifiés' },
  { key: 'dealWon', label: 'Deals won' },
]

export const GRANULARITIES = [
  { key: 'day', label: 'Jour' },
  { key: 'week', label: 'Semaine' },
  { key: 'month', label: 'Mois' },
  { key: 'year', label: 'Année' },
]

// Six derniers mois : du 1er du mois il y a cinq mois jusqu'à aujourd'hui (jour de Paris).
export function defaultCohortRange(today) {
  const [year, month] = today.split('-').map(Number)
  const start = new Date(Date.UTC(year, month - 1 - 5, 1))
  return { startDate: fromUtc(start.getTime()), endDate: today }
}

// Période d'un jour (YYYY-MM-DD) : le jour, le lundi de sa semaine, YYYY-MM ou YYYY.
export function bucketKey(day, granularity) {
  if (granularity === 'month') return day.slice(0, 7)
  if (granularity === 'year') return day.slice(0, 4)
  if (granularity === 'week') {
    const time = toUtc(day)
    const sinceMonday = (new Date(time).getUTCDay() + 6) % 7
    return fromUtc(time - sinceMonday * DAY_MS)
  }
  return day
}

// Toutes les périodes de la plage, vides comprises, dans l'ordre.
export function cohortBuckets(startDate, endDate, granularity) {
  if (!startDate || !endDate || startDate > endDate) return []
  const keys = []
  for (let time = toUtc(startDate); time <= toUtc(endDate); time += DAY_MS) {
    const key = bucketKey(fromUtc(time), granularity)
    if (keys[keys.length - 1] !== key) keys.push(key)
  }
  return keys
}

const dayMonth = (day) => `${day.slice(8, 10)}/${day.slice(5, 7)}`

// Libellé court pour l'axe.
export function bucketLabel(key, granularity) {
  if (granularity === 'year') return key
  if (granularity === 'month') return `${MONTHS_SHORT[Number(key.slice(5, 7)) - 1]} ${key.slice(2, 4)}`
  return dayMonth(key)
}

// Libellé complet pour l'infobulle.
export function bucketTitle(key, granularity) {
  if (granularity === 'year') return key
  if (granularity === 'month') return `${MONTHS_LONG[Number(key.slice(5, 7)) - 1]} ${key.slice(0, 4)}`
  if (granularity === 'week') {
    const sunday = fromUtc(toUtc(key) + 6 * DAY_MS)
    return `Semaine du ${dayMonth(key)} au ${dayMonth(sunday)}/${sunday.slice(0, 4)}`
  }
  return `${dayMonth(key)}/${key.slice(0, 4)}`
}

// Événements « comptage actuel » d'un type, et leads qui ont atteint ce type.
function typeEvents(type, settingEvents, closingEvents) {
  if (type === 'qualified') {
    const qualified = currentSettingStatuses(settingEvents).filter((e) => isQualifiedStatus(e.setting_status))
    return { dated: qualified, reached: distinctLeadIds(qualified) }
  }
  const predicate = type === 'dealWon' ? isDealWonStatus : isDealQualifiedStatus
  const dated = closingEvents.filter((e) => predicate(e.closing_status))
  return { dated, reached: distinctLeadIds(dated) }
}

// Jour d'entrée de chaque lead : son premier lead_created, jour de Paris.
function entryDays(leadCreatedEvents) {
  const entry = new Map()
  for (const event of leadCreatedEvents) {
    const day = eventDay(event?.event_at)
    if (!event?.lead_id || !day) continue
    const current = entry.get(event.lead_id)
    if (!current || day < current) entry.set(event.lead_id, day)
  }
  return entry
}

export function buildEntryCohort({ events = [], type = 'qualified', granularity = 'month', startDate = '', endDate = '' }) {
  const keys = cohortBuckets(startDate, endDate, granularity)
  if (!keys.length) return { rows: [], totals: { leads: 0, count: 0, rate: null, eventCount: 0 } }

  const { leadCreatedEvents, settingEvents, closingEvents } = splitLeadEvents(events)
  const { dated, reached } = typeEvents(type, settingEvents, closingEvents)
  const rows = new Map(keys.map((key) => [key, { key, leads: 0, count: 0, eventCount: 0 }]))
  const totals = { leads: 0, count: 0, rate: null, eventCount: 0 }

  for (const [leadId, day] of entryDays(leadCreatedEvents)) {
    if (day < startDate || day > endDate) continue
    const row = rows.get(bucketKey(day, granularity))
    row.leads += 1
    totals.leads += 1
    if (reached.has(leadId)) {
      row.count += 1
      totals.count += 1
    }
  }

  // Comptage actuel : leads distincts par période, comme les cartes du haut de page.
  const inRange = filterEventsByDateRange(dated, startDate, endDate)
  const leadsByBucket = new Map()
  for (const event of inRange) {
    const key = bucketKey(eventDay(event.event_at), granularity)
    if (!leadsByBucket.has(key)) leadsByBucket.set(key, new Set())
    leadsByBucket.get(key).add(event.lead_id)
  }
  for (const [key, leads] of leadsByBucket) if (rows.has(key)) rows.get(key).eventCount = leads.size
  totals.eventCount = distinctLeadIds(inRange).size
  totals.rate = totals.leads > 0 ? totals.count / totals.leads : null

  return { rows: [...rows.values()], totals }
}
