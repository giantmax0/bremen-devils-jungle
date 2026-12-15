import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getDatabase } from "firebase/database";

// 🔥 Replace with your own Firebase config from Firebase Console
const firebaseConfig = {
  apiKey: "AIzaSyAMuyZ5ngwQ-Qj2bs7BKmqKZCCJSddFGzc",
  authDomain: "bremen-devils-jungle.firebaseapp.com",
  databaseURL:
    "https://bremen-devils-jungle-default-rtdb.asia-southeast1.firebasedatabase.app/",
  projectId: "bremen-devils-jungle",
  storageBucket: "bremen-devils-jungle.firebasestorage.app",
  messagingSenderId: "155302587517",
  appId: "1:155302587517:web:39a26ac512eab10b3b5514",
  measurementId: "G-GSKLGE29L0",
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Initialize Realtime Database
export const database = getDatabase(app);
export const auth = getAuth(app);
