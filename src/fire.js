import { initializeApp } from 'firebase/app';
import { getDatabase } from 'firebase/database';
import { getAuth, GoogleAuthProvider, signInWithPopup } from 'firebase/auth';

const config = {
  apiKey: 'AIzaSyCCWObqWcRU_otdRmGGwjAZ0eH8rmbh-9s',
  authDomain: 'derby-day.firebaseapp.com',
  databaseURL: 'https://derby-day.firebaseio.com',
  projectId: 'derby-day',
  storageBucket: 'derby-day.appspot.com',
  messagingSenderId: '254615289198',
};

const app = initializeApp(config);
export const db = getDatabase(app);
export const auth = getAuth(app);

export const firebaseAuth = auth;

const googleAuthProvider = new GoogleAuthProvider();
export const loginWithGoogle = () => signInWithPopup(auth, googleAuthProvider);

export default app;
