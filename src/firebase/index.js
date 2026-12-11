import { initializeApp, getApps } from 'firebase/app'
import { getAuth } from 'firebase/auth'
import { getFirestore, initializeFirestore } from 'firebase/firestore'

// Singleton: one Firebase app, Auth and Firestore instance per browser runtime.
const config = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
}
export const firebaseEnabled = Object.values(config).every(Boolean)
export function shouldUseDemoMode({configured,development,allowDemo}) {
  return !configured && (development || allowDemo)
}
export const demoEnabled = shouldUseDemoMode({
  configured:firebaseEnabled,
  development:import.meta.env.DEV,
  allowDemo:import.meta.env.VITE_ALLOW_DEMO === 'true',
})
export const firebaseConfigurationError = !firebaseEnabled && !demoEnabled
export const app = firebaseEnabled ? (getApps()[0] || initializeApp(config)) : null
export const auth = app ? getAuth(app) : null
function createFirestore(appInstance) {
  try { return initializeFirestore(appInstance,{experimentalAutoDetectLongPolling:true}) }
  catch { return getFirestore(appInstance) }
}
export const db = app ? createFirestore(app) : null
