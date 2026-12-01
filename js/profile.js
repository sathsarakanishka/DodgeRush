
const API_URL = "http://localhost:5000/api/auth";

// Get the stored login token
const token = sessionStorage.getItem("token");

// Profile form elements
const profileForm = document.getElementById("profileForm");
const usernameInput = document.getElementById("username");
const emailInput = document.getElementById("email");
const profileMessage = document.getElementById("profileMessage");
const saveProfileButton = document.getElementById("saveProfileButton");

// Password form elements
const passwordForm = document.getElementById("passwordForm");
const passwordMessage = document.getElementById("passwordMessage");
const changePasswordButton = document.getElementById("changePasswordButton");

// Logout button
const logoutButton = document.getElementById("logoutButton");

// Password validation rule
function isStrongPassword(password) {
    return /^(?=.*[A-Z])(?=.*[^A-Za-z0-9\s]).{8,}$/.test(password);
}

// Display a message
function showMessage(element, message, success = false) {
    element.textContent = message;
    element.style.color = success ? "#86efac" : "#fca5a5";
}

// Send authenticated requests to the backend
async function authRequest(endpoint, options = {}) {

    const response = await fetch(`${API_URL}${endpoint}`, {
        ...options,
        headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${token}`,
            ...options.headers
        }
    });

    const data = await response.json();

    if (!response.ok) {
        throw new Error(data.message || "Request failed.");
    }

    return data;
}

// Check login and load profile information
async function loadProfile() {

    // Check whether the user is logged in
    if (!token || sessionStorage.getItem("playerMode") !== "registered") {
        alert("Please log in to access your profile.");
        window.location.replace("../login.html");
        return;
    }

    try {

        const data = await authRequest("/me");

        const user = data.user || data;

        usernameInput.value = user.username || "";
        emailInput.value = user.email || "";

        sessionStorage.setItem("playerName", user.username || "");
        sessionStorage.setItem("playerEmail", user.email || "");

        console.log("Profile loaded successfully.");

    } catch (error) {

        console.error("Profile loading error:", error);

        showMessage(
            profileMessage,
            "Could not load profile: " + error.message
        );

        // Do not automatically redirect or reload.
        // Let us inspect the actual error first.
    }
}

// Update username and email
profileForm.addEventListener("submit", async function (event) {

    event.preventDefault();

    const username = usernameInput.value.trim();
    const email = emailInput.value.trim();

    if (username.length < 3 || username.length > 20) {
        showMessage(profileMessage, "Username must be 3 to 20 characters.");
        return;
    }

    saveProfileButton.disabled = true;
    showMessage(profileMessage, "Updating profile...", true);

    try {

        const data = await authRequest("/profile", {
            method: "PATCH",
            body: JSON.stringify({
                username,
                email
            })
        });

        const user = data.user || data;

        // Update the stored player information
        sessionStorage.setItem("playerName", user.username || username);
        sessionStorage.setItem("playerEmail", user.email || email);

        usernameInput.value = user.username || username;
        emailInput.value = user.email || email;

        showMessage(
            profileMessage,
            data.message || "Profile updated successfully!",
            true
        );

    } catch (error) {

        showMessage(profileMessage, error.message);

    } finally {

        saveProfileButton.disabled = false;

    }
});

// Change password
passwordForm.addEventListener("submit", async function (event) {

    event.preventDefault();

    const currentPassword =
        document.getElementById("currentPassword").value;

    const newPassword =
        document.getElementById("newPassword").value;

    const confirmPassword =
        document.getElementById("confirmPassword").value;

    if (newPassword !== confirmPassword) {
        showMessage(passwordMessage, "New passwords do not match.");
        return;
    }

    if (!isStrongPassword(newPassword)) {
        showMessage(
            passwordMessage,
            "Password needs at least 8 characters, one uppercase letter and one special symbol."
        );
        return;
    }

    if (currentPassword === newPassword) {
        showMessage(
            passwordMessage,
            "Your new password must be different from your current password."
        );
        return;
    }

    changePasswordButton.disabled = true;
    showMessage(passwordMessage, "Updating password...", true);

    try {

        const data = await authRequest("/change-password", {
            method: "PATCH",
            body: JSON.stringify({
                currentPassword,
                newPassword
            })
        });

        showMessage(
            passwordMessage,
            data.message || "Password changed. Please log in again.",
            true
        );

        passwordForm.reset();

        // End the current session after changing the password
        setTimeout(function () {
            logout();
        }, 1800);

    } catch (error) {

        showMessage(passwordMessage, error.message);

    } finally {

        changePasswordButton.disabled = false;

    }
});

// Clear the current session and return to welcome page
function logout() {

    sessionStorage.removeItem("token");
    sessionStorage.removeItem("playerEmail");
    sessionStorage.removeItem("playerName");
    sessionStorage.removeItem("playerMode");
    sessionStorage.removeItem("lastScore");

    window.location.replace("../index.html");
}

// Logout button
logoutButton.addEventListener("click", function () {

    const confirmed = confirm("Are you sure you want to log out?");

    if (confirmed) {
        logout();
    }

});

// Load the profile when the page opens
loadProfile();
