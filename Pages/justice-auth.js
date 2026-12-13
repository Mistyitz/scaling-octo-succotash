import { initializeApp, getApps } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";
import { getFirestore, doc, getDoc, onSnapshot } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";

const FIREBASE_CONFIG = {
    apiKey: "AIzaSyATVXYp7ITrYVIPw75x52Y4DqbnjCvaHYI",
    authDomain: "justice-58f2f.firebaseapp.com",
    projectId: "justice-58f2f",
    storageBucket: "justice-58f2f.firebasestorage.app",
    messagingSenderId: "797966299171",
    appId: "1:797966299171:web:d4b7e905320a29c3cf0196"
};

const APP_ID = typeof __app_id !== "undefined" ? __app_id : "justice-58f2f";
// Owners: always admins, and the only people who can make others admins.
const ADMIN_EMAILS = [
    "bcarter9@students.wcpss.net",
    "pointberry8@gmail.com"
].map(e => e.toLowerCase());

const app = getApps().length ? getApps()[0] : initializeApp(FIREBASE_CONFIG);
const auth = getAuth(app);
const db = getFirestore(app);

let currentSession = null;
const listeners = new Set();
let unsubUserModBridge = null;

function isAdminEmail(email) {
    return Boolean(email && ADMIN_EMAILS.includes(email.trim().toLowerCase()));
}

function notifyListeners() {
    listeners.forEach(cb => {
        try { cb(currentSession); } catch (e) {}
    });
}

function renderEnforcedBanLockout(isBanned, reasonText) {
    let overlay = document.getElementById("justice-bridge-ban-lockout");
    if (!isBanned) {
        if (overlay) overlay.remove();
        return;
    }
    if (!overlay && document.body) {
        overlay = document.createElement("div");
        overlay.id = "justice-bridge-ban-lockout";
        overlay.style.cssText = [
            "position:fixed",
            "inset:0",
            "z-index:2147483647",
            "background:rgba(0,0,0,0.96)",
            "backdrop-filter:blur(16px)",
            "display:flex",
            "align-items:center",
            "justify-content:center",
            "padding:24px",
            "font-family:Inter,system-ui,-apple-system,sans-serif",
            "color:#ffffff"
        ].join(";");
        overlay.innerHTML = `
            <div style="width:100%;max-width:420px;border-radius:24px;background:rgba(76,5,25,0.45);border:1px solid rgba(244,63,94,0.45);padding:32px;text-align:center;box-shadow:0 0 50px rgba(244,63,94,0.28);">
                <div style="width:56px;height:56px;margin:0 auto 16px;border-radius:16px;background:rgba(244,63,94,0.2);border:1px solid rgba(251,113,133,0.4);display:flex;align-items:center;justify-content:center;color:#fda4af;font-size:24px;font-weight:900;">!</div>
                <h2 style="margin:0 0 10px;font-size:24px;font-weight:900;color:#ffffff;">Account Suspended</h2>
                <p id="justice-bridge-ban-reason" style="margin:0 0 20px;font-size:14px;line-height:1.5;color:rgba(254,205,211,0.9);"></p>
                <button id="justice-bridge-close-btn" type="button" style="width:100%;padding:10px 16px;border-radius:12px;background:rgba(244,63,94,0.3);border:1px solid rgba(251,113,133,0.45);color:#ffffff;font-size:13px;font-weight:700;cursor:pointer;">
                    Close Window
                </button>
            </div>
        `;
        document.body.appendChild(overlay);
        const btn = document.getElementById("justice-bridge-close-btn");
        if (btn) {
            btn.onclick = () => {
                try { window.close(); } catch (e) {}
            };
        }
    }
    const reasonNode = document.getElementById("justice-bridge-ban-reason");
    if (reasonNode) {
        reasonNode.textContent = reasonText || "Your access to JUSTICE+ has been suspended by an administrator.";
    }
    document.querySelectorAll("audio, video").forEach(m => {
        try { m.pause(); } catch (e) {}
    });
}

function subscribeLiveUserBan(uid, admin) {
    if (unsubUserModBridge) {
        unsubUserModBridge();
        unsubUserModBridge = null;
    }
    if (!uid || admin) {
        renderEnforcedBanLockout(false);
        return;
    }
    const profileRef = doc(db, "artifacts", APP_ID, "users", uid, "profile", "main");
    unsubUserModBridge = onSnapshot(profileRef, (snap) => {
        const data = snap.exists() ? snap.data() : {};
        const banned = Boolean(data.banned === true);
        const reason = data.banReason
            ? `Reason: ${data.banReason}`
            : "Your access to JUSTICE+ has been suspended by an administrator.";
        renderEnforcedBanLockout(banned, reason);
    }, () => {});
}

window.JusticeAuth = {
    getUser: () => currentSession,
    isSignedIn: () => Boolean(currentSession && currentSession.uid),
    isAdmin: () => Boolean(currentSession && (currentSession.isAdmin || isAdminEmail(currentSession.email))),
    onChange: (cb) => {
        if (typeof cb !== "function") return () => {};
        listeners.add(cb);
        try { cb(currentSession); } catch (e) {}
        return () => listeners.delete(cb);
    }
};

// Receive live session & moderation updates synced directly from parent/opener index.html
window.addEventListener("message", (event) => {
    if (event.data && event.data.type === "JUSTICE_SYNC_SESSION") {
        currentSession = event.data.session || null;
        if (currentSession && currentSession.uid) {
            subscribeLiveUserBan(currentSession.uid, Boolean(currentSession.isAdmin));
        } else {
            subscribeLiveUserBan(null, false);
        }
        notifyListeners();
    } else if (event.data && event.data.type === "JUSTICE_MODERATION_STATE" && event.data.moderation) {
        const mod = event.data.moderation;
        renderEnforcedBanLockout(Boolean(mod.banned), mod.banReason);
    }
});

// Listen directly to Firebase Auth so standalone & about:blank pages also work automatically
onAuthStateChanged(auth, async (user) => {
    if (!user) {
        try {
            const raw = localStorage.getItem("justice_plus_session_backup");
            if (raw) {
                const parsed = JSON.parse(raw);
                if (parsed && parsed.uid) {
                    currentSession = parsed;
                    subscribeLiveUserBan(parsed.uid, Boolean(parsed.isAdmin));
                    notifyListeners();
                    return;
                }
            }
        } catch (e) {}
        currentSession = null;
        notifyListeners();
        return;
    }

    let admin = isAdminEmail(user.email);
    let displayName = user.displayName || (user.email ? user.email.split("@")[0] : "Player");
    let photoURL = user.photoURL || "";

    try {
        const snap = await getDoc(doc(db, "artifacts", APP_ID, "users", user.uid, "profile", "main"));
        if (snap.exists()) {
            const d = snap.data();
            if (d.displayName) displayName = d.displayName;
            if (d.photoURL) photoURL = d.photoURL;
            if (d.isAdmin === true) admin = true; // admins made in ModBoard
        }
    } catch (e) {}
    subscribeLiveUserBan(user.uid, admin);

    currentSession = {
        uid: user.uid,
        email: user.email || "",
        displayName,
        photoURL,
        isAdmin: admin
    };
    notifyListeners();
});

// Request immediate session sync from parent or opener index.html if embedded or launched in about:blank
try {
    if (window.parent && window.parent !== window) {
        window.parent.postMessage({ type: "JUSTICE_REQUEST_SESSION" }, "*");
    }
    if (window.opener && !window.opener.closed) {
        window.opener.postMessage({ type: "JUSTICE_REQUEST_SESSION" }, "*");
    }
} catch (e) {}
