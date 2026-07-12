// ==========================================
// CRAZYGAMES SDK WRAPPER & HELPERS
// ==========================================
export function getCrazySDK() {
    return (typeof window !== 'undefined' && window.CrazyGames) ? window.CrazyGames.SDK : null;
}

export function reportLoadingStart() {
    const sdk = getCrazySDK();
    if (sdk && sdk.game && typeof sdk.game.loadingStart === 'function') {
        try {
            sdk.game.loadingStart();
            console.log("CrazyGames: loadingStart reported.");
        } catch (e) {
            console.error("CrazyGames: loadingStart error:", e);
        }
    }
}

export function reportLoadingStop() {
    const sdk = getCrazySDK();
    if (sdk && sdk.game && typeof sdk.game.loadingStop === 'function') {
        try {
            sdk.game.loadingStop();
            console.log("CrazyGames: loadingStop reported.");
        } catch (e) {
            console.error("CrazyGames: loadingStop error:", e);
        }
    }
}

export function reportGameplayStart() {
    const sdk = getCrazySDK();
    if (sdk && sdk.game && typeof sdk.game.gameplayStart === 'function') {
        try {
            sdk.game.gameplayStart();
            console.log("CrazyGames: gameplayStart reported.");
        } catch (e) {
            console.error("CrazyGames: gameplayStart error:", e);
        }
    }
}

export function reportGameplayStop() {
    const sdk = getCrazySDK();
    if (sdk && sdk.game && typeof sdk.game.gameplayStop === 'function') {
        try {
            sdk.game.gameplayStop();
            console.log("CrazyGames: gameplayStop reported.");
        } catch (e) {
            console.error("CrazyGames: gameplayStop error:", e);
        }
    }
}

export function triggerHappyTime() {
    const sdk = getCrazySDK();
    if (sdk && sdk.game && typeof sdk.game.happytime === 'function') {
        try {
            sdk.game.happytime();
            console.log("CrazyGames: happytime reported.");
        } catch (e) {
            console.error("CrazyGames: happytime error:", e);
        }
    }
}
