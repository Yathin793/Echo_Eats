import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getAnalytics } from "firebase/analytics";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyDmmMOyVDotZpUjNWpOPC6OVxOQNhbtdxY",
  authDomain: "echo--eats-63cd4.firebaseapp.com",
  projectId: "echo--eats-63cd4",
  storageBucket: "echo--eats-63cd4.firebasestorage.app",
  messagingSenderId: "214988341764",
  appId: "1:214988341764:web:80bce33c01728896d76b51"
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
export const analytics = typeof window !== 'undefined' ? getAnalytics(app) : null;

export default app;
