// Import the functions you need from the SDKs you need
import { initializeApp } from "firebase/app";
import { getAnalytics, isSupported } from "firebase/analytics";
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut } from "firebase/auth";
import { getStorage, ref, uploadBytesResumable, getDownloadURL } from "firebase/storage";

// Your web app's Firebase configuration
export const firebaseConfig = {
  apiKey: "AIzaSyBtDB6c8KxJK7FeI-WW6DVU9FWwfQNXmS0",
  authDomain: "chrip-ce1f8.firebaseapp.com",
  projectId: "chrip-ce1f8",
  storageBucket: "chrip-ce1f8.firebasestorage.app",
  messagingSenderId: "402645457318",
  appId: "1:402645457318:web:8a4b3ad0536f01ff175767",
  measurementId: "G-X79JS67XKJ"
};

// Initialize Firebase App
export const app = initializeApp(firebaseConfig);

// Initialize Firebase Auth
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

// Initialize Firebase Storage
export const storage = getStorage(app);

// Safe Analytics initialization (only in browser environments where supported)
export let analytics = null;
if (typeof window !== "undefined") {
  isSupported().then((supported) => {
    if (supported) {
      analytics = getAnalytics(app);
    }
  }).catch(() => {
    // Analytics unavailable or blocked in current environment
  });
}

/**
 * Sign in with Google using Firebase popup
 */
export async function signInWithGoogle() {
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
}

/**
 * Upload a file to Firebase Cloud Storage and get its download URL
 * @param {File|Blob} file 
 * @param {string} folder 
 * @returns {Promise<string>}
 */
export async function uploadToFirebaseStorage(file, folder = "uploads") {
  const ext = file.name ? file.name.split('.').pop() : 'bin';
  const filename = `${folder}/${Date.now()}_${Math.random().toString(36).slice(2, 9)}.${ext}`;
  const storageRef = ref(storage, filename);
  const uploadTask = await uploadBytesResumable(storageRef, file);
  return await getDownloadURL(uploadTask.ref);
}

export default app;
