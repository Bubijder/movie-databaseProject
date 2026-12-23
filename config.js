import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js";

export const WORKER_URL = 'https://omdb-proxy.laurentiubitere.workers.dev/';

const firebaseConfig = {
    apiKey: "AIzaSyDFEhAV9Z-2yJNFAD2YGACZtD2Nye-wtd8",
    authDomain: "movie-database-5b7f8.firebaseapp.com",
    projectId: "movie-database-5b7f8",
    storageBucket: "movie-database-5b7f8.firebasestorage.app",
    messagingSenderId: "63168586298",
    appId: "1:63168586298:web:db71f2ac9943a0b89ecb03"
};

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);
export const auth = getAuth(app);