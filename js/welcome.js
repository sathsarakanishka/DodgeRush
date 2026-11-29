
const guestButton = document.getElementById("guestButton");
const welcomeMessage = document.getElementById("welcomeMessage");

// Start a guest session
guestButton.addEventListener("click", function () {

    // Remove any previous registered-user session
    sessionStorage.removeItem("token");
    sessionStorage.removeItem("playerEmail");

    // Set the current player as a guest
    sessionStorage.setItem("playerName", "Guest");
    sessionStorage.setItem("playerMode", "guest");

    // Clear the previous game result
    sessionStorage.removeItem("lastScore");

    welcomeMessage.textContent = "Starting guest game...";
    welcomeMessage.style.color = "#86efac";

    // Open the game
    window.location.href = "game.html";

});
