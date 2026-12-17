// Statut des ads (page Ads Performance). La source est Meta : un workflow n8n
// écrit chaque jour le statut réel de chaque ad (effective_status) dans
// dim_ads.status. Seul ACTIVE veut dire que l'ad diffuse : effective_status tient
// déjà compte d'une campagne ou d'un adset en pause. Les libellés français
// (« En cours », « A l'arrêt ») viennent de l'ancienne copie d'Airtable.

export const AD_STATUS = {
  RUNNING: 'En cours',
  STOPPED: 'Arrêt',
}

const RUNNING_VALUES = new Set(['active', 'en cours', 'en-cours'])

export function adStatusLabel(rawStatus) {
  const value = String(rawStatus ?? '').trim().toLowerCase()
  if (!value) return null
  return RUNNING_VALUES.has(value) ? AD_STATUS.RUNNING : AD_STATUS.STOPPED
}

// `statuses` : { id de l'ad: statut brut }, tel que renvoyé par get_dashboard_data.
export function adStatusOf(statuses, adId) {
  if (!statuses || adId === null || adId === undefined || adId === '') return null
  return adStatusLabel(statuses[String(adId)])
}

// Filtre « Statut » : vide = toutes les ads, y compris celles au statut inconnu.
export function matchesAdStatus(label, filter) {
  return !filter || label === filter
}
