
const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const crypto = require("crypto");
const nodemailer = require("nodemailer");

const User = require("../models/User");
const Score = require("../models/Score");

const router = express.Router();

// EMAIL CONFIGURATION

const transporter = nodemailer.createTransport({
    service: "gmail",
    auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS
    }
});

// Generate a secure verification token
function generateVerificationToken() {
    return crypto.randomBytes(32).toString("hex");
}

// Hash the verification token before storing it
function hashVerificationToken(token) {
    return crypto.createHash("sha256").update(token).digest("hex");
}

// Send verification email
async function sendVerificationEmail(user, rawToken) {

    const verificationLink =
        `${process.env.CLIENT_URL}/verify-email.html?token=${rawToken}`;

    await transporter.sendMail({
        from: `"DodgeRush" <${process.env.EMAIL_USER}>`,
        to: user.email,
        subject: "Verify your DodgeRush account",
        html: `
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: auto;">
                <h2>Welcome to DodgeRush!</h2>

                <p>Hello ${user.username},</p>

                <p>Thank you for registering.</p>

                <p>Please click the button below to verify your email address.</p>

                <a href="${verificationLink}"
                   style="
                       display: inline-block;
                       padding: 12px 24px;
                       background-color: #2563eb;
                       color: white;
                       text-decoration: none;
                       border-radius: 6px;
                   ">
                    Verify Email Address
                </a>

                <p>This verification link expires in 15 minutes.</p>

                <p>If you did not create this account, you can ignore this email.</p>

                <p>Regards,<br>DodgeRush Team</p>
            </div>
        `
    });
}

// Create a verification token and send the email
async function createAndSendVerification(user) {

    const rawToken = generateVerificationToken();

    user.emailVerificationToken =
        hashVerificationToken(rawToken);

    user.emailVerificationExpires =
        new Date(Date.now() + 15 * 60 * 1000);

    await user.save();

    await sendVerificationEmail(user, rawToken);
}


// PASSWORD VALIDATION

function isStrongPassword(password) {
    return /^(?=.*[A-Z])(?=.*[^A-Za-z0-9\s]).{8,}$/.test(password);
}


// JWT TOKEN

function createToken(user) {
    return jwt.sign(
        { userId: user._id },
        process.env.JWT_SECRET,
        { expiresIn: "2h" }
    );
}


// SAFE USER INFORMATION

function publicUser(user) {
    return {
        id: user._id,
        username: user.username,
        email: user.email,
        isEmailVerified: user.isEmailVerified
    };
}


// AUTHENTICATION MIDDLEWARE

async function authenticateToken(req, res, next) {

    try {

        const authorization = req.headers.authorization;

        if (!authorization || !authorization.startsWith("Bearer ")) {
            return res.status(401).json({
                message: "Please log in."
            });
        }

        const token = authorization.split(" ")[1];

        const decoded = jwt.verify(
            token,
            process.env.JWT_SECRET
        );

        const user = await User.findById(decoded.userId);

        if (!user) {
            return res.status(401).json({
                message: "User account not found."
            });
        }

        // Unverified users cannot access protected routes
        if (!user.isEmailVerified) {
            return res.status(403).json({
                message: "Please verify your email address first."
            });
        }

        req.user = user;

        next();

    } catch (error) {

        return res.status(401).json({
            message: "Invalid or expired session. Please log in again."
        });

    }
}


// REGISTER

router.post("/register", async (req, res) => {

    try {

        const username = String(req.body.username || "").trim();
        const email = String(req.body.email || "").trim().toLowerCase();
        const password = String(req.body.password || "");

        if (!username || !email || !password) {
            return res.status(400).json({
                message: "Please fill in all fields."
            });
        }

        if (username.length < 3 || username.length > 20) {
            return res.status(400).json({
                message: "Username must be between 3 and 20 characters."
            });
        }

        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
            return res.status(400).json({
                message: "Please enter a valid email address."
            });
        }

        if (!isStrongPassword(password)) {
            return res.status(400).json({
                message: "Password must be at least 8 characters and contain one uppercase letter and one special symbol."
            });
        }

        const existingUser = await User.findOne({ email });

        if (existingUser) {

            // Allow an unverified account to receive another email
            if (!existingUser.isEmailVerified) {

                await createAndSendVerification(existingUser);

                return res.status(200).json({
                    message: "This account is not verified. A new verification email has been sent."
                });
            }

            return res.status(409).json({
                message: "Email is already registered."
            });
        }

        const hashedPassword = await bcrypt.hash(password, 12);

        const newUser = await User.create({
            username,
            email,
            password: hashedPassword,
            isEmailVerified: false
        });

        try {

            await createAndSendVerification(newUser);

        } catch (emailError) {

            console.error("Verification email error:", emailError);

            return res.status(503).json({
                message: "Your account was created, but the verification email could not be sent. Please try registering again to resend it."
            });
        }

        res.status(201).json({
            message: "Registration successful! Please check your email and verify your account before logging in.",
            user: publicUser(newUser)
        });

    } catch (error) {

        console.error("Registration error:", error);

        if (error.code === 11000) {
            return res.status(409).json({
                message: "Email is already registered."
            });
        }

        res.status(500).json({
            message: "Registration failed."
        });

    }
});


// VERIFY EMAIL

router.post("/verify-email", async (req, res) => {

    try {

        const rawToken = String(req.body.token || "");

        if (!rawToken) {
            return res.status(400).json({
                message: "Verification token is missing."
            });
        }

        const hashedToken = hashVerificationToken(rawToken);

        const user = await User.findOne({
            emailVerificationToken: hashedToken,
            emailVerificationExpires: { $gt: new Date() }
        });

        if (!user) {
            return res.status(400).json({
                message: "This verification link is invalid or has expired. Please request a new one."
            });
        }

        user.isEmailVerified = true;
        user.emailVerificationToken = null;
        user.emailVerificationExpires = null;

        await user.save();

        res.json({
            message: "Your email has been verified successfully! You can now log in."
        });

    } catch (error) {

        console.error("Email verification error:", error);

        res.status(500).json({
            message: "Email verification failed."
        });

    }
});


// RESEND VERIFICATION EMAIL

router.post("/resend-verification", async (req, res) => {

    try {

        const email = String(req.body.email || "").trim().toLowerCase();

        if (!email) {
            return res.status(400).json({
                message: "Please enter your email address."
            });
        }

        const user = await User.findOne({ email });

        // Use a generic response to avoid revealing registered accounts
        if (!user || user.isEmailVerified) {
            return res.json({
                message: "If the account exists and needs verification, a verification email will be sent."
            });
        }

        await createAndSendVerification(user);

        res.json({
            message: "A new verification email has been sent."
        });

    } catch (error) {

        console.error("Resend verification error:", error);

        res.status(500).json({
            message: "Could not send verification email. Please try again later."
        });

    }
});


// LOGIN

router.post("/login", async (req, res) => {

    try {

        const email = String(req.body.email || "").trim().toLowerCase();
        const password = String(req.body.password || "");

        if (!email || !password) {
            return res.status(400).json({
                message: "Please enter email and password."
            });
        }

        const user = await User.findOne({ email });

        if (!user) {
            return res.status(401).json({
                message: "Invalid email or password."
            });
        }

        const isMatch = await bcrypt.compare(
            password,
            user.password
        );

        if (!isMatch) {
            return res.status(401).json({
                message: "Invalid email or password."
            });
        }

        // Prevent login before email verification
        if (!user.isEmailVerified) {
            return res.status(403).json({
                message: "Please verify your email address before logging in.",
                requiresVerification: true
            });
        }

        const token = createToken(user);

        res.json({
            message: "Login successful!",
            token,
            user: publicUser(user)
        });

    } catch (error) {

        console.error("Login error:", error);

        res.status(500).json({
            message: "Login failed."
        });

    }
});


// GET LOGGED-IN USER PROFILE

router.get("/me", authenticateToken, (req, res) => {

    res.json({
        user: publicUser(req.user)
    });

});


// UPDATE USERNAME AND EMAIL

router.patch("/profile", authenticateToken, async (req, res) => {

    try {

        const username = String(req.body.username || "").trim();
        const email = String(req.body.email || "").trim().toLowerCase();

        if (!username || !email) {
            return res.status(400).json({
                message: "Username and email are required."
            });
        }

        if (username.length < 3 || username.length > 20) {
            return res.status(400).json({
                message: "Username must be between 3 and 20 characters."
            });
        }

        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
            return res.status(400).json({
                message: "Please enter a valid email address."
            });
        }

        const existingUser = await User.findOne({
            email,
            _id: { $ne: req.user._id }
        });

        if (existingUser) {
            return res.status(409).json({
                message: "This email is already used by another account."
            });
        }

        const emailChanged = email !== req.user.email;

        req.user.username = username;

        if (emailChanged) {

            req.user.email = email;
            req.user.isEmailVerified = false;

            req.user.emailVerificationToken = null;
            req.user.emailVerificationExpires = null;

        }

        await req.user.save();

        // Update the player's leaderboard username
        await Score.updateOne(
            { user: req.user._id },
            { $set: { username } }
        );

        if (emailChanged) {

            try {

                await createAndSendVerification(req.user);

            } catch (emailError) {

                console.error("Email update verification error:", emailError);

                return res.status(503).json({
                    message: "Profile updated, but the verification email could not be sent. Please try again later."
                });
            }

            return res.json({
                message: "Profile updated. Please verify your new email address before logging in again.",
                emailVerificationRequired: true,
                user: publicUser(req.user)
            });
        }

        res.json({
            message: "Profile updated successfully!",
            user: publicUser(req.user)
        });

    } catch (error) {

        console.error("Profile update error:", error);

        if (error.code === 11000) {
            return res.status(409).json({
                message: "This email is already registered."
            });
        }

        res.status(500).json({
            message: "Could not update profile."
        });

    }
});


// CHANGE PASSWORD

router.patch("/change-password", authenticateToken, async (req, res) => {

    try {

        const currentPassword = String(req.body.currentPassword || "");
        const newPassword = String(req.body.newPassword || "");

        if (!currentPassword || !newPassword) {
            return res.status(400).json({
                message: "Please enter both passwords."
            });
        }

        // Check new password strength
        if (!isStrongPassword(newPassword)) {
            return res.status(400).json({
                message: "New password must be at least 8 characters and contain one uppercase letter and one special symbol."
            });
        }

        // Verify current password
        const isMatch = await bcrypt.compare(
            currentPassword,
            req.user.password
        );

        if (!isMatch) {
            return res.status(400).json({
                message: "Current password is incorrect."
            });
        }

        // Prevent reusing the same password
        const samePassword = await bcrypt.compare(
            newPassword,
            req.user.password
        );

        if (samePassword) {
            return res.status(400).json({
                message: "Choose a different password."
            });
        }

        req.user.password = await bcrypt.hash(newPassword, 12);

        await req.user.save();

        res.json({
            message: "Password changed successfully. Please log in again."
        });

    } catch (error) {

        console.error("Password update error:", error);

        res.status(500).json({
            message: "Could not change password."
        });

    }
});


module.exports = router;
