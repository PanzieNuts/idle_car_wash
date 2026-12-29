const legacyOwnerKey = 'idle-car-wash-legacy-owner'
const legacyKeys = ['idle-car-wash-business', 'idle-car-wash-stock', 'idle-car-wash-coins']

export function businessStorageFor(userId?: number) {
  const owner = userId === undefined ? undefined : String(userId)
  const accountKey = (key: string) => owner === undefined ? key : key + ':' + owner

  return {
    read(key: string) {
      if (owner === undefined) return localStorage.getItem(key)

      let legacyOwner = localStorage.getItem(legacyOwnerKey)
      if (!legacyOwner && legacyKeys.some((legacyKey) => localStorage.getItem(legacyKey) !== null)) {
        localStorage.setItem(legacyOwnerKey, owner)
        legacyOwner = owner
      }

      return localStorage.getItem(accountKey(key))
        ?? (legacyOwner === owner ? localStorage.getItem(key) : null)
    },
    write(key: string, value: string) {
      localStorage.setItem(accountKey(key), value)
    },
  }
}
