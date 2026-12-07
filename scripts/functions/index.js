const { onRequest } = require("firebase-functions/v2/https");
const admin = require("firebase-admin");
const nodemailer = require("nodemailer");
const crypto = require("crypto");

admin.initializeApp();
const db = admin.firestore();

// 1. Set your hCaptcha Secret Key (from hCaptcha dashboard) & SMTP credentials
const HCAPTCHA_SECRET = process.env.HCAPTCHA_SECRET; // e.g. 0x0000000000000000000000000000000000000000
const transporter = nodemailer.createTransport({
    host: "smtp.your-email-provider.com", // e.g. smtp.resend.com, smtp.sendgrid.net, or Gmail SMTP
    port: 465,
    secure: true,
    auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS
    }
});

// Endpoint 1: Verify hCaptcha & send 6-digit code from no-reply
exports.sendVerificationCode = onRequest({ cors: true }, async (req, res) => {
    try {
        const { email, captchaToken } = req.body;
        if (!email || !captchaToken) {
            return res.status(400).json({ success: false, error: "Email and hCaptcha are required." });
        }

        // Verify hCaptcha token with hCaptcha API
        const captchaRes = await fetch("https://api.hcaptcha.com/siteverify", {
            method: "POST",
            headers: { "Content-Type": "application/x-www-form-urlencoded" },
            body: new URLSearchParams({
                secret: HCAPTCHA_SECRET,
                response: captchaToken
            })
        });
        const captchaData = await captchaRes.json();

        if (!captchaData.success) {
            return res.status(403).json({ success: false, error: "hCaptcha verification failed." });
        }

        // Check if user already exists
        const normalizedEmail = email.trim().toLowerCase();
        try {
            await admin.auth().getUserByEmail(normalizedEmail);
            return res.status(400).json({ success: false, error: "An account with this email already exists." });
        } catch (e) {
            // User does not exist yet -> proceed
        }

        // Generate 6-digit OTP and store hash in Firestore with 10-minute expiration
        const code = crypto.randomInt(100000, 999999).toString();
        const codeHash = crypto.createHash("sha256").update(code).digest("hex");

        await db.collection("email_verifications").doc(normalizedEmail).set({
            codeHash,
            expiresAt: Date.now() + 10 * 60 * 1000, // 10 minutes
            attempts: 0
        });

        // Send email from no-reply
        await transporter.sendMail({
            from: '"JUSTICE+ Security" <no-reply@yourdomain.com>',
            to: normalizedEmail,
            subject: `${code} is your JUSTICE+ verification code`,
            html: `
                <div style="font-family: sans-serif; padding: 20px;">
                    <h2>Verify your JUSTICE+ Email</h2>
                    <p>Enter this 6-digit code to finish creating your account:</p>
                    <h1 style="letter-spacing: 6px; color: #ec4899;">${code}</h1>
                    <p style="color: #666; font-size: 12px;">This code expires in 10 minutes. Do not reply to this email.</p>
                </div>
            `
        });

        return res.json({ success: true });
    } catch (err) {
        console.error(err);
        return res.status(500).json({ success: false, error: "Server error sending verification code." });
    }
});

// Endpoint 2: Check code -> Only if verified === true, create account & return auth token
exports.verifyCodeAndCreateAccount = onRequest({ cors: true }, async (req, res) => {
    try {
        const { email, password, code } = req.body;
        const normalizedEmail = (email || "").trim().toLowerCase();

        if (!normalizedEmail || !password || password.length < 6 || !code) {
            return res.status(400).json({ verified: false, error: "Missing required fields." });
        }

        const docRef = db.collection("email_verifications").doc(normalizedEmail);
        const snap = await docRef.get();

        if (!snap.exists) {
            return res.status(400).json({ verified: false, error: "No verification code requested for this email." });
        }

        const record = snap.data();

        // Check expiration & brute-force attempts
        if (Date.now() > record.expiresAt) {
            await docRef.delete();
            return res.status(400).json({ verified: false, error: "Verification code expired. Request a new one." });
        }
        if (record.attempts >= 5) {
            await docRef.delete();
            return res.status(429).json({ verified: false, error: "Too many failed attempts. Request a new code." });
        }

        // Compare SHA-256 hash of submitted code
        const submittedHash = crypto.createHash("sha256").update(code.trim()).digest("hex");
        if (submittedHash !== record.codeHash) {
            await docRef.update({ attempts: admin.firestore.FieldValue.increment(1) });
            return res.status(400).json({ verified: false, error: "Incorrect verification code." });
        }

        // Code is valid! Delete OTP record so it cannot be reused
        await docRef.delete();

        // Create the Firebase Auth user with emailVerified: true
        const userRecord = await admin.auth().createUser({
            email: normalizedEmail,
            password,
            emailVerified: true
        });

        // Issue a custom token so the frontend can immediately sign in
        const customToken = await admin.auth().createCustomToken(userRecord.uid);

        return res.json({
            verified: true,
            customToken
        });
    } catch (err) {
        console.error(err);
        return res.status(500).json({ verified: false, error: err.message || "Account creation failed." });
    }
});
