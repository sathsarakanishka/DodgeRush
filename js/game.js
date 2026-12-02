
import {
    gameState,
    PLAYER,
    BONUS_INTERVAL,
    DIFFICULTY
} from "./gameConfig.js";

import {
    drawGame,
    imagesReady,
    createObstacle,
    checkCollision
} from "./gameRenderer.js";

import {
    showBananaChallenge,
    checkBananaAnswer,
    hideBananaChallenge
} from "./bananaChallenge.js";

import {
    loadBestScore,
    submitScore
} from "./scoreService.js";

import { setupControls } from "./controls.js";

// HTML elements
const canvas = document.getElementById("gameCanvas");

const scoreText = document.getElementById("score");
const bestText = document.getElementById("best");

const overlay = document.getElementById("overlay");
const message = document.getElementById("message");
const instructions = document.getElementById("instructions");
const startButton = document.getElementById("startButton");

const submitBanana = document.getElementById("submitBanana");
const bananaAnswer = document.getElementById("bananaAnswer");

// Profile elements
const profileButton = document.getElementById("profileButton");
const currentPlayerText = document.getElementById("currentPlayer");

let bestScore = null;

// Leaderboard countdown variables
let leaderboardCountdownInterval = null;
let leaderboardRedirectTimer = null;
let isGameOver = false;

// Store the score submission so navigation does not interrupt it
let scoreSubmissionPromise = Promise.resolve(null);


// PLAYER PROFILE BUTTON

const playerMode = sessionStorage.getItem("playerMode");
const playerName = sessionStorage.getItem("playerName");
const token = sessionStorage.getItem("token");

// Display player name
if (currentPlayerText) {
    currentPlayerText.textContent = playerName || "Guest";
}

// Show profile button only for registered players
if (profileButton) {

    if (playerMode === "registered" && token) {
        profileButton.style.display = "flex";
    } else {
        profileButton.style.display = "none";
    }

    profileButton.addEventListener("click", function () {

        if (sessionStorage.getItem("token")) {
            window.location.href = "html/profile.html";
        } else {
            window.location.href = "login.html";
        }

    });
}


// DYNAMIC DIFFICULTY

function updateDifficulty() {

    // Calculate the current difficulty level
    const level = Math.floor(
        gameState.score / DIFFICULTY.SCORE_MILESTONE
    );

    // Increase enemy speed, up to the maximum
    gameState.obstacleSpeed = Math.min(
        DIFFICULTY.START_SPEED +
        level * DIFFICULTY.SPEED_INCREASE,
        DIFFICULTY.MAX_SPEED
    );

    // Reduce the time between enemy cars
    gameState.obstacleSpawnInterval = Math.max(
        DIFFICULTY.START_SPAWN_INTERVAL -
        level * DIFFICULTY.SPAWN_INTERVAL_DECREASE,
        DIFFICULTY.MIN_SPAWN_INTERVAL
    );
}


// LEADERBOARD NAVIGATION

async function openLeaderboard() {

    // Stop the countdown
    clearInterval(leaderboardCountdownInterval);
    clearTimeout(leaderboardRedirectTimer);

    leaderboardCountdownInterval = null;
    leaderboardRedirectTimer = null;

    // Wait for score submission before leaving the game page
    try {
        await scoreSubmissionPromise;
    } catch (error) {
        console.error("Score submission failed:", error);
    }

    window.location.href = "leaderboard.html";
}


// START LEADERBOARD COUNTDOWN

function startLeaderboardCountdown() {

    let countdown = 3;

    startButton.textContent = `Leaderboard (${countdown})`;

    // Update the button every second
    leaderboardCountdownInterval = setInterval(function () {

        countdown--;

        if (countdown > 0) {

            startButton.textContent =
                `Leaderboard (${countdown})`;

        } else {

            clearInterval(leaderboardCountdownInterval);
            leaderboardCountdownInterval = null;

        }

    }, 1000);

    // Automatically open leaderboard after 3 seconds
    leaderboardRedirectTimer = setTimeout(function () {

        openLeaderboard();

    }, 3000);
}


// INITIALISE GAME

async function initialiseGame() {

    const userToken = sessionStorage.getItem("token");
    const userMode = sessionStorage.getItem("playerMode");

    // Load registered player's best score
    if (userToken && userMode === "registered") {

        bestText.textContent = "Loading...";

        bestScore = await loadBestScore();

        if (bestScore === null) {
            bestText.textContent = "Unavailable";
        } else {
            bestText.textContent = bestScore;
        }

    } else {

        // Guests do not have an official database best score
        bestText.textContent = "Guest";

    }

    setupControls();
}

// START OR RESTART GAME
function startGame() {
    // Cancel any previous leaderboard countdown
    clearInterval(leaderboardCountdownInterval);
    clearTimeout(leaderboardRedirectTimer);
    leaderboardCountdownInterval = null;
    leaderboardRedirectTimer = null;
    isGameOver = false;

    // Check whether game images have loaded
    if (!imagesReady()) {

        message.textContent = "Loading images...";

        instructions.textContent =
            "Please check your assets folder.";

        overlay.style.display = "flex";

        return;
    }

    // Stop previous animation
    if (gameState.animationId !== null) {

        cancelAnimationFrame(gameState.animationId);

        gameState.animationId = null;
    }

    hideBananaChallenge();

    // Reset game state
    gameState.isRunning = true;
    gameState.isChallenging = false;

    gameState.carLane = 1;
    gameState.carPositionX = 160;

    gameState.obstacles = [];

    gameState.score = 0;
    gameState.frame = 0;

    // Reset difficulty for a new game
    gameState.obstacleSpeed = DIFFICULTY.START_SPEED;

    gameState.obstacleSpawnInterval =
        DIFFICULTY.START_SPAWN_INTERVAL;

    // Reset Banana challenge milestone
    gameState.nextBonusScore = BONUS_INTERVAL;

    scoreText.textContent = 0;

    message.textContent = "Game Started!";

    instructions.textContent =
        "Use ← → or A / D to move.";

    startButton.textContent = "Play Again";

    overlay.style.display = "none";

    drawGame();

    gameState.animationId =
        requestAnimationFrame(updateGame);
}
// BANANA BONUS CHALLENGE

function startBonusLevel() {

    gameState.isRunning = false;
    gameState.isChallenging = true;

    // Prepare the next challenge milestone
    gameState.nextBonusScore += BONUS_INTERVAL;

    // Pause game animation
    if (gameState.animationId !== null) {

        cancelAnimationFrame(gameState.animationId);

        gameState.animationId = null;
    }

    showBananaChallenge(function (earnedPoints) {

        // Add points earned from the challenge
        gameState.score += earnedPoints;

        scoreText.textContent = gameState.score;

        // Recalculate difficulty after bonus points
        updateDifficulty();

        // Resume game
        gameState.isChallenging = false;
        gameState.isRunning = true;

        drawGame();

        gameState.animationId =
            requestAnimationFrame(updateGame);
    });
}
// MAIN GAME LOOP

function updateGame() {

    if (!gameState.isRunning) return;

    gameState.frame++;

    // Create enemy cars using the current spawn interval
    if (
        gameState.frame %
        gameState.obstacleSpawnInterval === 0
    ) {

        createObstacle();
    }

    // Move enemy cars using the current speed
    for (const obstacle of gameState.obstacles) {

        obstacle.y += gameState.obstacleSpeed;
    }

    // Remove enemy cars outside the canvas
    gameState.obstacles = gameState.obstacles.filter(
        obstacle => obstacle.y < canvas.height
    );

    // Increase normal score
    if (gameState.frame % 10 === 0) {

        gameState.score++;

        scoreText.textContent = gameState.score;

        // Recalculate difficulty when score changes
        updateDifficulty();
    }

    // Player collision area
    const player = {
        x: gameState.carPositionX,
        y: PLAYER.y,
        width: PLAYER.width,
        height: PLAYER.height
    };

    // Check collision with enemy cars
    for (const obstacle of gameState.obstacles) {

        if (checkCollision(player, obstacle)) {

            endGame();

            return;
        }
    }

    // Check whether player reached a Banana milestone
    if (gameState.score >= gameState.nextBonusScore) {

        startBonusLevel();

        return;
    }

    drawGame();

    // Continue animation
    gameState.animationId =
        requestAnimationFrame(updateGame);
}
// END GAME

async function endGame() {

    if (!gameState.isRunning) return;

    gameState.isRunning = false;
    gameState.isChallenging = false;
    isGameOver = true;

    // Stop the animation
    if (gameState.animationId !== null) {

        cancelAnimationFrame(gameState.animationId);

        gameState.animationId = null;
    }

    // Display Game Over screen
    message.textContent = "Game Over!";

    instructions.textContent =
        "Your final score: " + gameState.score;

    startButton.textContent = "Leaderboard (3)";

    overlay.style.display = "flex";

    // Save the final score for the leaderboard page
    sessionStorage.setItem(
        "lastScore",
        String(gameState.score)
    );

    // Submit score
    // Guests will not submit official scores
    scoreSubmissionPromise = submitScore(gameState.score)
        .then(function (result) {

            // Update best score
            if (result && result.bestScore !== undefined) {

                bestScore = Number(result.bestScore) || 0;

                bestText.textContent = bestScore;
            }

            return result;

        })
        .catch(function (error) {

            console.error("Score submission failed:", error);

            return null;

        });

    // Start countdown immediately
    startLeaderboardCountdown();
}


// BUTTON EVENTS

startButton.addEventListener("click", function () {

    // If the game has ended, open leaderboard
    if (isGameOver) {

        openLeaderboard();

        return;
    }

    // Otherwise start or restart the game
    startGame();

});


// Submit Banana answer using button
if (submitBanana) {
    submitBanana.addEventListener("click", function () {
        checkBananaAnswer();
    });
}
// Submit Banana answer using Enter key
if (bananaAnswer) {
    bananaAnswer.addEventListener("keydown", function (event) {
        if (event.key === "Enter") {
            checkBananaAnswer();
        }
    });

}
// Start initialisation
initialiseGame();
