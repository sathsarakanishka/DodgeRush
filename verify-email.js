
const verificationTitle =
    document.getElementById("verificationTitle");

const verificationMessage =
    document.getElementById("verificationMessage");

const verificationIcon =
    document.getElementById("verificationIcon");

const loginButton =
    document.getElementById("loginButton");

async function verifyEmail() {

    const params = new URLSearchParams(window.location.search);
    const token = params.get("token");

    // Check whether the URL contains a token
    if (!token) {

        verificationIcon.textContent = "⚠️";
        verificationTitle.textContent = "Invalid Link";

        verificationMessage.textContent =
            "The verification link is missing its token. Please check your email.";

        return;
    }

    try {

        const response = await fetch(
            "http://localhost:5000/api/auth/verify-email",
            {
                method: "POST",

                headers: {
                    "Content-Type": "application/json"
                },

                body: JSON.stringify({
                    token: token
                })
            }
        );

        const data = await response.json();

        if (!response.ok) {
            throw new Error(
                data.message || "Email verification failed."
            );
        }

        // Verification successful
        verificationIcon.textContent = "✅";

        verificationTitle.textContent =
            "Email Verified!";

        verificationMessage.textContent =
            "Your DodgeRush account is now verified. You can log in and start playing!";

        loginButton.style.display = "inline-block";

        // Remove the token from the browser URL
        window.history.replaceState(
            {},
            document.title,
            window.location.pathname
        );

    } catch (error) {

        verificationIcon.textContent = "❌";

        verificationTitle.textContent =
            "Verification Failed";

        verificationMessage.textContent = error.message;

        console.error("Verification error:", error);

    }
}

// Start email verification
verifyEmail();
