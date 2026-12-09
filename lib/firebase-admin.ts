import { initializeApp, getApps, cert, type App } from 'firebase-admin/app'
import { getFirestore, type Firestore } from 'firebase-admin/firestore'

let adminDb: Firestore | null = null

function getAdminDb(): Firestore {
  if (adminDb) return adminDb

  if (getApps().length > 0) {
    adminDb = getFirestore(getApps()[0])
    return adminDb
  }

  const serviceAccountJson = process.env.FIREBASE_SERVICE_ACCOUNT
  if (!serviceAccountJson) {
    throw new Error('FIREBASE_SERVICE_ACCOUNT not configured')
  }

  const serviceAccount = JSON.parse(serviceAccountJson)
  const app = initializeApp({ credential: cert(serviceAccount) })
  adminDb = getFirestore(app)
  return adminDb
}

export { getAdminDb }