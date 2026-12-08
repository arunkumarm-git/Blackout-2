// ==========================================
// CRAZYGAMES SDK v3 WRAPPER & HELPERS
// ==========================================

let initPromise = null;
let sdkInitialized = false;
let isLoadingReported = false;
let isLoadingStopped = false;
let isGameplayActive = false;

export function getCrazySDK() {
    return (typeof window !== 'undefined' && window.CrazyGames && window.CrazyGames.SDK)
        ? window.CrazyGames.SDK
        : null;
}

export async function initCrazySDK() {
    if (initPromise) return initPromise;

    initPromise = (async () => {
        const sdk = getCrazySDK();
        if (!sdk || typeof sdk.init !== 'function') {
            console.log('CrazyGames SDK v3 not present; running in standalone fallback mode.');
            return false;
        }

        try {
            await sdk.init();
            sdkInitialized = true;
            console.log(`CrazyGames SDK v3 initialized (env: ${sdk.environment || 'unknown'}).`);
            return true;
        } catch (e) {
            console.warn('CrazyGames SDK v3 init failed or disabled in this environment:', e);
            sdkInitialized = false;
            return false;
        }
    })();

    return initPromise;
}

export function isCrazySDKReady() {
    return sdkInitialized && Boolean(getCrazySDK());
}

export function getSdkSettings() {
    const sdk = getCrazySDK();
    if (!sdkInitialized || !sdk || !sdk.game || !sdk.game.settings) {
        return { muteAudio: false, disableChat: false };
    }
    return {
        muteAudio: Boolean(sdk.game.settings.muteAudio),
        disableChat: Boolean(sdk.game.settings.disableChat)
    };
}

export function subscribeSettingsChange(listener) {
    const sdk = getCrazySDK();
    if (!sdkInitialized || !sdk || !sdk.game || typeof sdk.game.addSettingsChangeListener !== 'function') {
        return () => {};
    }
    try {
        sdk.game.addSettingsChangeListener(listener);
        return () => {
            if (typeof sdk.game.removeSettingsChangeListener === 'function') {
                try {
                    sdk.game.removeSettingsChangeListener(listener);
                } catch (e) {
                    console.warn('CrazyGames: removeSettingsChangeListener error:', e);
                }
            }
        };
    } catch (e) {
        console.warn('CrazyGames: addSettingsChangeListener error:', e);
        return () => {};
    }
}

export async function checkAdblock() {
    await initCrazySDK();
    const sdk = getCrazySDK();
    if (!sdkInitialized || !sdk || !sdk.ad || typeof sdk.ad.hasAdblock !== 'function') {
        return false;
    }
    try {
        return Boolean(await sdk.ad.hasAdblock());
    } catch (e) {
        console.warn('CrazyGames: hasAdblock check failed:', e);
        return false;
    }
}

export function reportLoadingStart() {
    if (isLoadingReported) return;
    const sdk = getCrazySDK();
    if (sdkInitialized && sdk && sdk.game && typeof sdk.game.loadingStart === 'function') {
        try {
            sdk.game.loadingStart();
            isLoadingReported = true;
            console.log('CrazyGames: loadingStart reported.');
        } catch (e) {
            console.warn('CrazyGames: loadingStart error:', e);
        }
    }
}

export function reportLoadingStop() {
    if (isLoadingStopped) return;
    const sdk = getCrazySDK();
    if (sdkInitialized && sdk && sdk.game && typeof sdk.game.loadingStop === 'function') {
        try {
            sdk.game.loadingStop();
            isLoadingStopped = true;
            console.log('CrazyGames: loadingStop reported.');
        } catch (e) {
            console.warn('CrazyGames: loadingStop error:', e);
        }
    }
}

export function reportGameplayStart() {
    if (isGameplayActive) return;
    const sdk = getCrazySDK();
    if (sdkInitialized && sdk && sdk.game && typeof sdk.game.gameplayStart === 'function') {
        try {
            sdk.game.gameplayStart();
            isGameplayActive = true;
            console.log('CrazyGames: gameplayStart reported.');
        } catch (e) {
            console.warn('CrazyGames: gameplayStart error:', e);
        }
    }
}

export function reportGameplayStop() {
    if (!isGameplayActive) return;
    const sdk = getCrazySDK();
    if (sdkInitialized && sdk && sdk.game && typeof sdk.game.gameplayStop === 'function') {
        try {
            sdk.game.gameplayStop();
            isGameplayActive = false;
            console.log('CrazyGames: gameplayStop reported.');
        } catch (e) {
            console.warn('CrazyGames: gameplayStop error:', e);
        }
    }
}

export function triggerHappyTime() {
    const sdk = getCrazySDK();
    if (sdkInitialized && sdk && sdk.game && typeof sdk.game.happytime === 'function') {
        try {
            sdk.game.happytime();
            console.log('CrazyGames: happytime reported.');
        } catch (e) {
            console.warn('CrazyGames: happytime error:', e);
        }
    }
}

function requestAd(adType, { onStart, onFinish, onError } = {}) {
    const sdk = getCrazySDK();
    if (!sdkInitialized || !sdk || !sdk.ad || typeof sdk.ad.requestAd !== 'function') {
        if (onError) {
            setTimeout(() => onError(new Error('CrazyGames SDK unavailable'), { code: 'unavailable' }), 0);
        }
        return;
    }

    let settled = false;
    const callbacks = {
        adStarted: () => {
            if (settled) return;
            try {
                if (onStart) onStart();
            } catch (e) {
                console.error(`CrazyGames: ${adType} adStarted handler error:`, e);
            }
        },
        adFinished: () => {
            if (settled) return;
            settled = true;
            try {
                if (onFinish) onFinish();
            } catch (e) {
                console.error(`CrazyGames: ${adType} adFinished handler error:`, e);
            }
        },
        adError: (error, errorData) => {
            if (settled) return;
            settled = true;
            console.warn(`CrazyGames: ${adType} adError:`, error, errorData);
            try {
                if (onError) onError(error, errorData);
            } catch (e) {
                console.error(`CrazyGames: ${adType} adError handler error:`, e);
            }
        }
    };

    try {
        sdk.ad.requestAd(adType, callbacks);
    } catch (e) {
        if (!settled) {
            settled = true;
            console.warn(`CrazyGames: ${adType} requestAd threw synchronously:`, e);
            if (onError) onError(e, { code: 'exception' });
        }
    }
}

export function requestMidgameAd(handlers) {
    requestAd('midgame', handlers);
}

export function requestRewardedAd(handlers) {
    requestAd('rewarded', handlers);
}
