// Save this file in your GitHub repository at: Pages/justice-auth.js
// It automatically connects any sub-page in JUSTICE+ to the signed-in Firebase user,
// Firestore database, custom user profile, and Admin status.

import { initializeApp, getApps } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";
import { getFirestore, doc, getDoc } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";

const FIREBASE_CONFIG = {
    apiKey: "AIzaSyATVXYp7ITrYVIPw75x52Y4DqbnjCvaHYI",
    authDomain: "justice-58f2f.firebaseapp.com",
    projectId: "justice-58f2f",
    storageBucket: "justice-58f2f.firebasestorage.app",
    messagingSenderId: "797966299171",
    appId: "1:797966299171:web:d4b7e905320a29c3cf0196"
};

const ADMIN_EMAILS = [
    "bcarter9@students.wcpss.net",
    "pointberry8@gmail.com",
    "b633003649@gmail.com"
].map(e => e.toLowerCase());

const APP_ID = typeof __app_id !== "undefined" ? __app_id : "justice-58f2f";

// Initialize or reuse existing Firebase App instance
const app = getApps().length ? getApps()[0] : initializeApp(FIREBASE_CONFIG);
const auth = getAuth(app);
const db = getFirestore(app);

let currentSession = null;
const listeners = new Set();

function isAdminEmail(email) {
    return Boolean(email && ADMIN_EMAILS.includes(email.trim().toLowerCase()));
}

function notifyListeners() {
    listeners.forEach(cb => {
        try {
            cb(currentSession);
        } catch (err) {
            console.error("JusticeAuth listener error:", err);
        }
    });
    window.dispatchEvent(new CustomEvent("justice-auth-ready", { detail: currentSession }));
}

// Receive live session synced directly from parent index.html
window.addEventListener("message", (event) => {
    if (event.data && event.data.type === "JUSTICE_SYNC_SESSION") {
        currentSession = event.data.session || null;
        notifyListeners();
    }
});

// Listen directly to Firebase Auth so standalone pages also work automatically
onAuthStateChanged(auth, async (user) => {
    if (!user) {
        currentSession = null;
        notifyListeners();
        return;
    }

    const admin = isAdminEmail(user.email);
    let displayName = user.displayName || (user.email ? user.email.split("@")[0] : "Player");
    let preferences = {};
    let connectedApps = {};

    try {
        const snap = await getDoc(doc(db, "artifacts", APP_ID, "users", user.uid, "profile", "main"));
        if (snap.exists()) {
            const data = snap.data();
            if (data.displayName) displayName = data.displayName;
            if (data.preferences) preferences = data.preferences;
            if (data.connectedApps) connectedApps = data.connectedApps;
        }
    } catch (e) {
        console.warn("JusticeAuth profile lookup skipped:", e);
    }

    currentSession = {
        uid: user.uid,
        email: user.email || "",
        displayName,
        photoURL: user.photoURL || "",
        isAdmin: admin,
        role: admin ? "admin" : "user",
        preferences,
        connectedApps
    };

    notifyListeners();
});

// Global API exposed on window.JusticeAuth for every page/app
window.JusticeAuth = {
    app,
    auth,
    db,
    appId: APP_ID,
    adminEmails: ADMIN_EMAILS,
    getUser: () => currentSession,
    isSignedIn: () => Boolean(currentSession),
    isAdmin: () => Boolean(currentSession && currentSession.isAdmin),
    onReady: (callback) => {
        if (typeof callback === "function") {
            listeners.add(callback);
            if (currentSession !== null) callback(currentSession);
        }
        return () => listeners.delete(callback);
    }
};

// Request immediate session sync from parent index.html if embedded in an iframe
try {
    if (window.parent && window.parent !== window) {
        window.parent.postMessage({ type: "JUSTICE_REQUEST_SESSION" }, "*");
    }
} catch (e) {}
