import { type FirebaseApp, getApps, initializeApp } from "firebase/app"
import { type Auth, connectAuthEmulator, getAuth, GoogleAuthProvider } from "firebase/auth"
import { connectDatabaseEmulator, type Database, getDatabase } from "firebase/database"

const env = import.meta.env ?? ({} as Record<string, string | undefined>)

const firebaseConfig = {
  apiKey: env.VITE_FIREBASE_API_KEY || "AIzaSyCCWObqWcRU_otdRmGGwjAZ0eH8rmbh-9s",
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN || "derby-day.firebaseapp.com",
  databaseURL: env.VITE_FIREBASE_DATABASE_URL || "https://derby-day.firebaseio.com",
  projectId: env.VITE_FIREBASE_PROJECT_ID || "derby-day",
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET || "derby-day.appspot.com",
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID || "254615289198",
  ...(env.VITE_FIREBASE_APP_ID ? { appId: env.VITE_FIREBASE_APP_ID } : {})
}

let cachedApp: FirebaseApp | null = null
let cachedAuth: Auth | null = null
let cachedDb: Database | null = null
let emulatorsConnected = false

export const getFirebaseApp = (): FirebaseApp => {
  if (cachedApp) return cachedApp
  const existing = getApps()
  cachedApp = existing.length > 0 ? existing[0]! : initializeApp(firebaseConfig)
  return cachedApp
}

export const getFirebaseAuth = (): Auth => {
  if (cachedAuth) return cachedAuth
  cachedAuth = getAuth(getFirebaseApp())
  if (env.VITE_USE_FIREBASE_EMULATORS === "true" && !emulatorsConnected) {
    connectAuthEmulator(cachedAuth, "http://127.0.0.1:9099", { disableWarnings: true })
    if (cachedDb) {
      connectDatabaseEmulator(cachedDb, "127.0.0.1", 9000)
      emulatorsConnected = true
    }
  }
  return cachedAuth
}

export const getFirebaseDb = (): Database => {
  if (cachedDb) return cachedDb
  cachedDb = getDatabase(getFirebaseApp())
  if (env.VITE_USE_FIREBASE_EMULATORS === "true" && !emulatorsConnected) {
    connectDatabaseEmulator(cachedDb, "127.0.0.1", 9000)
    if (cachedAuth) {
      emulatorsConnected = true
    }
  }
  return cachedDb
}

export const createGoogleProvider = (): GoogleAuthProvider => {
  const provider = new GoogleAuthProvider()
  provider.setCustomParameters({ prompt: "select_account" })
  return provider
}

export const mapFirebaseAuthError = (error: unknown): { readonly code: string; readonly message: string } => {
  const code = typeof error === "object" && error !== null && "code" in error && typeof error.code === "string"
    ? error.code
    : "auth/unknown"

  switch (code) {
    case "auth/popup-blocked":
      return {
        code,
        message: "Sign-in popup was blocked by your browser. Allow popups for this site or try Demo Mode."
      }
    case "auth/popup-closed-by-user":
      return {
        code,
        message: "Google sign-in was cancelled before finishing."
      }
    case "auth/network-request-failed":
      return {
        code,
        message: "Network error while contacting Google Sign-In. Check your connection or try Demo Mode."
      }
    case "auth/unauthorized-domain":
      return {
        code,
        message: "This domain is not yet authorized in Firebase Authentication. Add it in the Firebase Console or use Demo Mode."
      }
    case "auth/cancelled-popup-request":
      return {
        code,
        message: "Another sign-in window is already open."
      }
    default: {
      const raw = error instanceof Error ? error.message : "Unable to complete sign-in."
      return { code, message: raw }
    }
  }
}
