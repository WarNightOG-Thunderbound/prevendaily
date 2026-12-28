import { initializeApp, type FirebaseApp } from 'firebase/app'
import { getFirestore, type Firestore } from 'firebase/firestore'

/**
 * Firebase configuration — Spark-plan compatible services only.
 *
 * We use Firestore (Spark: 1 GiB storage, 50k reads/day) and Firebase
 * Hosting (Spark: 10 GB storage, 360 MB/day transfer). We deliberately do
 * NOT use Cloud Functions, Cloud Scheduler, or other Blaze-only features.
 *
 * Configuration values are PUBLIC by design (they identify the project,
 * they are not secrets). Never put service-account credentials here.
 *
 * The app must remain fully functional without Firebase configured —
 * set the VITE_FIREBASE_* variables in .env.local (see .env.example).
 */

export interface FirebaseConfig {
  apiKey: string
  authDomain: string
  projectId: string
  storageBucket: string
  messagingSenderId: string
  appId: string
}

function readConfig(): FirebaseConfig | null {
  const apiKey = import.meta.env.VITE_FIREBASE_API_KEY
  const projectId = import.meta.env.VITE_FIREBASE_PROJECT_ID
  if (!apiKey || !projectId) return null

  return {
    apiKey,
    authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN ?? '',
    projectId,
    storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET ?? '',
    messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID ?? '',
    appId: import.meta.env.VITE_FIREBASE_APP_ID ?? '',
  }
}

let app: FirebaseApp | null = null
let db: Firestore | null = null

/** Returns the Firestore instance, or null when Firebase is not configured. */
export function getDb(): Firestore | null {
  if (db) return db
  const config = readConfig()
  if (!config) return null
  try {
    app = initializeApp(config)
    db = getFirestore(app)
    return db
  } catch {
    return null
  }
}

export function isFirebaseConfigured(): boolean {
  return getDb() !== null
}
