
// Bonus level settings
export const BONUS_INTERVAL = 100;
export const BONUS_POINTS = 10;
export const BONUS_TIME = 15;

//difficulty settings
export const DIFFICULTY = {
    START_SPEED: 4.0,
    SPEED_INCREASE: 0.4,
    MAX_SPEED: 7.0,

    START_SPAWN_INTERVAL: 60,
    SPAWN_INTERVAL_DECREASE: 5,
    MIN_SPAWN_INTERVAL: 45,

    SCORE_MILESTONE: 100
};

// Player lane positions
export const LANE_POSITIONS = [40, 160, 280];

// Player car settings
export const PLAYER = {
    y: 420,
    width: 40,
    height: 70
};

// Shared game state
export const gameState = {

    isRunning: false,
    isChallenging: false,

    carLane: 1,
    carPositionX: LANE_POSITIONS[1],

    obstacles: [],

    score: 0,
    frame: 0,

    // Current difficulty values
    obstacleSpeed: DIFFICULTY.START_SPEED,
    obstacleSpawnInterval: DIFFICULTY.START_SPAWN_INTERVAL,

    animationId: null,

    // First Banana challenge appears at 100 points
    nextBonusScore: BONUS_INTERVAL

};
