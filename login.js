
const loginForm = document.getElementById("loginForm");

const loginMessage = document.getElementById("loginMessage");

// Remove an old resend button if one exists
function removeResendButton() {

    const oldButton = document.getElementById("resendVerificationButton");

    if (oldButton) {
        oldButton.remove();
    }

}


// Create resend verification button
function showResendButton(email) {

    removeResendButton();

    const resendButton = document.createElement("button");

    resendButton.id = "resendVerificationButton";
    resendButton.type = "button";
    resendButton.textContent = "Resend Verification Email";

    resendButton.style.display = "block";
    resendButton.style.margin = "15px auto";
    resendButton.style.padding = "12px 20px";
    resendButton.style.backgroundColor = "#2563eb";
    resendButton.style.color = "#ffffff";
    resendButton.style.border = "none";
    resendButton.style.borderRadius = "8px";
    resendButton.style.cursor = "pointer";

    loginMessage.insertAdjacentElement("afterend", resendButton);

    resendButton.addEventListener("click", async function() {

        resendButton.disabled = true;
        resendButton.textContent = "Sending...";

        try {

            const response = await fetch(
                "http://localhost:5000/api/auth/resend-verification",
                {
                    method: "POST",

                    headers: {
                        "Content-Type": "application/json"
                    },

                    body: JSON.stringify({
                        email: email
                    })
                }
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(
                    data.message || "Could not resend verification email."
                );
            }

            loginMessage.textContent =
                data.message || "Please check your email for a new verification link.";

            loginMessage.style.color = "#86efac";

            resendButton.textContent = "Email Sent";

        } catch (error) {

            loginMessage.textContent = error.message;
            loginMessage.style.color = "#fca5a5";

            resendButton.disabled = false;
            resendButton.textContent = "Resend Verification Email";

        }

    });

}


// LOGIN FORM

loginForm.addEventListener("submit", async function(event) {

    event.preventDefault();

    removeResendButton();

    const email = document.getElementById("email").value.trim();
    const password = document.getElementById("password").value;

    loginMessage.textContent = "Checking login details...";
    loginMessage.style.color = "#cbd5e1";

    try {

        const response = await fetch(
            "http://localhost:5000/api/auth/login",
            {
                method: "POST",

                headers: {
                    "Content-Type": "application/json"
                },

                body: JSON.stringify({
                    email: email,
                    password: password
                })
            }
        );

        const data = await response.json();

        // Check whether email verification is required
        if (
            response.status === 403 &&
            data.requiresVerification
        ) {

            loginMessage.textContent =
                "Please verify your email address before logging in.";

            loginMessage.style.color = "#fca5a5";

            showResendButton(email);

            return;
        }

        if (!response.ok) {
            throw new Error(data.message || "Login failed.");
        }

        // Save login session
        sessionStorage.setItem("token", data.token);

        sessionStorage.setItem(
            "playerEmail",
            data.user.email
        );

        sessionStorage.setItem(
            "playerName",
            data.user.username
        );

        // Identify the user as a registered player
        sessionStorage.setItem("playerMode", "registered");

        // Clear previous game result
        sessionStorage.removeItem("lastScore");

        loginMessage.textContent = "Login successful!";
        loginMessage.style.color = "#86efac";

        // Open game
        window.location.href = "game.html";

    } catch (error) {

        loginMessage.textContent = error.message;
        loginMessage.style.color = "#fca5a5";

        console.error("Login error:", error);

    }

});
