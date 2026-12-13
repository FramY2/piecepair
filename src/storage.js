// One browser-local workspace. The example is never written to this store.
let dbPromise
function database() {
  if (!dbPromise)
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open('piecepair-workspace', 1)
      req.onupgradeneeded = () => req.result.createObjectStore('local')
      req.onerror = () => reject(req.error)
      req.onblocked = () => reject(new Error('blocked'))
      req.onsuccess = () => resolve(req.result)
    })
  return dbPromise
}
export async function savedWorkspace() {
  const db = await database()
  return new Promise((resolve, reject) => {
    const tx = db.transaction('local', 'readonly')
    const req = tx.objectStore('local').get('saved')
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}
export async function storeWorkspace(text) {
  const db = await database()
  return new Promise((resolve, reject) => {
    const tx = db.transaction('local', 'readwrite')
    tx.objectStore('local').put(text, 'saved')
    tx.oncomplete = () => resolve()
    tx.onabort = () => reject(tx.error)
    tx.onerror = () => reject(tx.error)
  })
}
