'use client'

import { useMemo, useState } from 'react'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import {
  COHORT_TYPES,
  GRANULARITIES,
  bucketLabel,
  bucketTitle,
  buildEntryCohort,
  defaultCohortRange,
} from '@/lib/entry-cohort'

const ACCENT = '#00D18B'
const OUTLINE = '#888888'

const fieldLabelStyle = {
  color: '#888888',
  fontSize: '12px',
  fontWeight: 500,
  display: 'flex',
  flexDirection: 'column',
  gap: '6px',
}

const fieldStyle = {
  background: '#0a0a0a',
  border: '1px solid #1f1f1f',
  color: '#ffffff',
  colorScheme: 'dark',
  padding: '8px 12px',
  borderRadius: '8px',
  fontSize: '14px',
  outline: 'none',
}

const tileStyle = {
  background: '#0a0a0a',
  border: '1px solid #1f1f1f',
  borderRadius: '10px',
  padding: '12px 14px',
  minWidth: 0,
}

const tooltipStyle = {
  background: '#161616',
  border: '1px solid #2f2f2f',
  borderRadius: '8px',
  color: '#ffffff',
  fontSize: '13px',
  padding: '10px 12px',
}

const formatNumber = (value) => value.toLocaleString('fr-FR')
const formatRate = (rate) => (rate === null
  ? '—'
  : `${(rate * 100).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} %`)

function Tile({ label, value }) {
  return (
    <div style={tileStyle}>
      <p style={{ color: '#888888', fontSize: '12px', margin: '0 0 6px' }}>{label}</p>
      <p style={{ color: '#ffffff', fontSize: '20px', fontWeight: 700, margin: 0, fontVariantNumeric: 'tabular-nums' }}>{value}</p>
    </div>
  )
}

function CohortTooltip({ active, payload, granularity, typeLabel }) {
  if (!active || !payload?.length) return null
  const row = payload[0].payload
  return (
    <div style={tooltipStyle}>
      <p style={{ margin: '0 0 6px', fontWeight: 600 }}>{bucketTitle(row.key, granularity)}</p>
      <p style={{ margin: '2px 0', color: ACCENT }}>{typeLabel} par date d'entrée : {formatNumber(row.count)}</p>
      <p style={{ margin: '2px 0', color: '#cccccc' }}>Comptage actuel (date de l'événement) : {formatNumber(row.eventCount)}</p>
      <p style={{ margin: '6px 0 2px', color: '#888888' }}>Leads entrés : {formatNumber(row.leads)}</p>
      <p style={{ margin: '2px 0', color: '#888888' }}>Taux : {formatRate(row.leads ? row.count / row.leads : null)}</p>
    </div>
  )
}

// Bloc « Qualité des leads par date d'entrée » de la page d'accueil : chaque lead
// est rattaché au jour de son entrée, même s'il est qualifié plus tard. Ses
// filtres sont indépendants de la période du haut de page.
export default function EntryCohortChart({ events, today }) {
  const [type, setType] = useState('qualified')
  const [granularity, setGranularity] = useState('month')
  const [range, setRange] = useState(() => defaultCohortRange(today))
  const [compare, setCompare] = useState(true)

  const invalidRange = Boolean(range.startDate && range.endDate && range.startDate > range.endDate)
  const typeLabel = COHORT_TYPES.find((t) => t.key === type).label
  const { rows, totals } = useMemo(
    () => buildEntryCohort({ events, type, granularity, ...range }),
    [events, type, granularity, range]
  )
  const data = useMemo(() => rows.map((row) => ({ ...row, label: bucketLabel(row.key, granularity) })), [rows, granularity])

  return (
    <section style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
      <div style={{ background: '#111111', border: '1px solid #1f1f1f', borderRadius: '12px', padding: '20px', display: 'flex', flexDirection: 'column', gap: '16px', minWidth: 0 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: '16px', flexWrap: 'wrap' }}>
          <div style={{ minWidth: '220px', flex: '1 1 260px' }}>
            <h2 style={{ color: '#ffffff', fontSize: '15px', fontWeight: 600, margin: 0 }}>Qualité des leads par date d'entrée</h2>
            <p style={{ color: '#888888', fontSize: '12px', margin: '4px 0 0', lineHeight: 1.5 }}>
              Chaque lead est compté au jour de son entrée, même s'il est qualifié plus tard. Les cartes du haut comptent chaque étape à sa propre date.
            </p>
          </div>
          <div style={{ display: 'flex', gap: '12px', alignItems: 'flex-end', flexWrap: 'wrap' }}>
            <div style={fieldLabelStyle}>
              Type
              <div role="group" aria-label="Type" style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                {COHORT_TYPES.map(({ key, label }) => {
                  const active = type === key
                  return (
                    <button
                      key={key}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setType(key)}
                      style={{
                        background: active ? '#00D18B20' : 'transparent',
                        border: `1px solid ${active ? ACCENT : '#1f1f1f'}`,
                        color: active ? ACCENT : '#888888',
                        padding: '8px 12px',
                        borderRadius: '8px',
                        fontSize: '13px',
                        fontWeight: active ? 600 : 500,
                        cursor: 'pointer',
                      }}
                    >
                      {label}
                    </button>
                  )
                })}
              </div>
            </div>
            <label style={fieldLabelStyle}>
              Regrouper par
              <select value={granularity} onChange={(e) => setGranularity(e.target.value)} style={{ ...fieldStyle, minWidth: '120px' }}>
                {GRANULARITIES.map(({ key, label }) => <option key={key} value={key}>{label}</option>)}
              </select>
            </label>
            <label style={fieldLabelStyle}>
              Du
              <input type="date" value={range.startDate} max={today} onChange={(e) => setRange((prev) => ({ ...prev, startDate: e.target.value }))} style={fieldStyle} />
            </label>
            <label style={fieldLabelStyle}>
              Au
              <input type="date" value={range.endDate} max={today} onChange={(e) => setRange((prev) => ({ ...prev, endDate: e.target.value }))} style={fieldStyle} />
            </label>
          </div>
        </div>

        {invalidRange ? (
          <p role="alert" style={{ color: '#f87171', fontSize: '13px', margin: 0 }}>La date de début doit précéder la date de fin.</p>
        ) : (
          <>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '12px' }}>
              <Tile label="Leads entrés" value={formatNumber(totals.leads)} />
              <Tile label={`${typeLabel} parmi eux`} value={formatNumber(totals.count)} />
              <Tile label="Taux" value={formatRate(totals.rate)} />
              <Tile label={`${typeLabel} (comptage actuel)`} value={formatNumber(totals.eventCount)} />
            </div>

            <div style={{ display: 'flex', gap: '20px', flexWrap: 'wrap', alignItems: 'center', fontSize: '12px', color: '#888888' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                <span style={{ width: '10px', height: '10px', borderRadius: '2px', background: ACCENT }} aria-hidden="true" />
                Par date d'entrée
              </span>
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', cursor: 'pointer' }}>
                <input type="checkbox" checked={compare} onChange={(e) => setCompare(e.target.checked)} style={{ accentColor: ACCENT }} />
                <span style={{ width: '10px', height: '10px', borderRadius: '2px', border: `1.5px solid ${OUTLINE}` }} aria-hidden="true" />
                Comparer avec le comptage actuel (date de l'événement)
              </label>
            </div>

            <div style={{ width: '100%', height: 300 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data} barGap={2} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1f1f1f" vertical={false} />
                  <XAxis dataKey="label" stroke="#888888" tick={{ fontSize: 12 }} minTickGap={12} tickLine={false} />
                  <YAxis stroke="#888888" tick={{ fontSize: 12 }} allowDecimals={false} tickLine={false} axisLine={false} />
                  <Tooltip cursor={{ fill: '#ffffff08' }} content={<CohortTooltip granularity={granularity} typeLabel={typeLabel} />} />
                  <Bar dataKey="count" name="Par date d'entrée" fill={ACCENT} radius={[4, 4, 0, 0]} maxBarSize={24} isAnimationActive={false} />
                  {compare && (
                    <Bar dataKey="eventCount" name="Comptage actuel" fill="transparent" stroke={OUTLINE} strokeWidth={1.5} radius={[4, 4, 0, 0]} maxBarSize={24} isAnimationActive={false} />
                  )}
                </BarChart>
              </ResponsiveContainer>
            </div>
          </>
        )}
      </div>
    </section>
  )
}
