import { initializeApp } from 'firebase/app';
import { getAnalytics } from 'firebase/analytics';
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || "AIzaSyAeL1MOmME0XnsoLtGdDzDj_-mHzBdtM-I",
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || "ec-match.firebaseapp.com",
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || "ec-match",
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || "ec-match.firebasestorage.app",
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || "294005246058",
  appId: import.meta.env.VITE_FIREBASE_APP_ID || "1:294005246058:web:21ea925c762cb2a5556213",
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID || "G-VCK9HZZV34",
};

const app = initializeApp(firebaseConfig);

if (typeof window !== 'undefined') {
  try {
    getAnalytics(app);
  } catch {
    // Analytics may be blocked by ad blockers or unsupported environments
  }
}

export const auth = getAuth(app);
export const db = getFirestore(app);

export const googleProvider = new GoogleAuthProvider();
export const signInWithGoogle = () => signInWithPopup(auth, googleProvider);
export const logout = () => signOut(auth);
