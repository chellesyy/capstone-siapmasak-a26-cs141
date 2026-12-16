export function accountStorageKey(feature, user, api) {
  return 'siapmasak.' + JSON.stringify([feature, api, user?.id, user?.email, user?.role, user?.cabang_id])
}

export function readHistory(key, storage) {
  try {
    const value = JSON.parse((storage ?? globalThis.localStorage).getItem(key))
    return value && typeof value === 'object' && !Array.isArray(value) ? value : {}
  } catch {
    return {}
  }
}

export function writeHistory(key, value, storage) {
  try {
    const target = storage ?? globalThis.localStorage
    target.setItem(key, JSON.stringify(value))
    return true
  } catch {
    return false
  }
}
