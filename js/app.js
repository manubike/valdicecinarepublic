// ==========================================
// ORCHESTRATORE PRINCIPALE PWA • VAL DI CECINA
// ==========================================

import {
    appState,
    registerStorageCallbacks,
    initCloudRealtime,
    pullStateFromCloud,
    pushStateToCloud,
    updateLiveBadgeStatus
} from './storage-cloud.js';

import {
    registerAuthCallbacks,
    canManageCheckpoints,
    syncAuthScreen,
    setAuthMode,
    handleLogin,
    handleEmailRegister,
    handlePasswordReset,
    logoutUser,
    toggleLoginPasswordVisibility
} from './auth.js';

import {
    registerMapCallbacks,
    getMapInstance,
    getIsMapPickMode,
    initMap,
    resetValleyView,
    locateUser,
    renderMapMarkers,
    filterMap,
    openNewPinModal,
    openNewSmokeModal,
    cancelNewPinModal,
    enableMapPickMode,
    cancelMapPickMode,
    confirmMapPickMode,
    toggleTrashReportFields,
    useTrashGpsLocation,
    handleCreatePin,
    confirmPin,
    resolvePin
} from './map.js';

import {
    registerPiazzaPassportCallbacks,
    mountOfficialFlags,
    renderPiazza,
    filterPiazza,
    openNewPostModal,
    handleCreatePost,
    toggleJoinPost,
    handleAddComment,
    renderPassport,
    stampCheckpoint,
    openRewardQR,
    confirmRedeemReward
} from './piazza-passport.js';

import {
    registerAdminCallbacks,
    handleUploadCustomFlag,
    resetCustomFlag,
    unlockSuperAdmin,
    lockSuperAdmin,
    openEditProfileModal,
    handleSaveProfile,
    handleCreateUserAccount,
    changeAccountRole,
    switchActiveAccount,
    toggleAccountVerified,
    deleteUserAccount,
    renderSuperAdminPanel,
    fillCheckpointFromMapCenter,
    fillCheckpointFromUserGps,
    resetCheckpointForm,
    editCheckpointItem,
    handleSaveCheckpoint,
    deleteCheckpointItem,
    renderCheckpointsAdminPanel
} from './admin.js';

// ==========================================
// TOAST & UI REFRESH
// ==========================================
export function showToast(message, type = 'info') {
    const container = document.getElementById('toast-container');
    if (!container) return;

    const colors = {
        success: 'bg-macchia text-white',
        alert: 'bg-crimson text-white',
        info: 'bg-boar text-white'
    };

    const toast = document.createElement('div');
    toast.className = `${colors[type] || colors.info} border-2 border-ink rounded-xl px-3.5 py-2.5 shadow-hard text-xs font-bold text-center transition-all duration-300`;
    toast.textContent = message;
    container.appendChild(toast);

    setTimeout(() => {
        toast.style.opacity = '0';
        toast.style.transform = 'translateY(-8px)';
        setTimeout(() => toast.remove(), 300);
    }, 3000);
}

export function refreshAllUI() {
    mountOfficialFlags();
    renderPassport();
    renderPiazza();
    renderMapMarkers();
    updatePwaInstallControls();
    updateLiveBadgeStatus();
    if (window.lucide) window.lucide.createIcons();
}

// ==========================================
// MODALI & NAVIGAZIONE TAB
// ==========================================
export function openModal(id) {
    const el = document.getElementById(id);
    if (!el) return;
    if (id === 'modal-checkpoints-admin') {
        if (!canManageCheckpoints()) {
            showToast('Accesso riservato a Gestori e Supergestore!', 'alert');
            return;
        }
        resetCheckpointForm();
        renderCheckpointsAdminPanel();
    }
    el.classList.remove('hidden');
    if (id === 'modal-new-pin') document.documentElement.classList.add('pin-modal-open');
    if (id === 'modal-superadmin') {
        renderSuperAdminPanel();
    }
    if (window.lucide) window.lucide.createIcons();
}

export function closeModal(id) {
    const el = document.getElementById(id);
    if (!el) return;
    el.classList.add('hidden');
    if (id === 'modal-new-pin') document.documentElement.classList.remove('pin-modal-open');
}

export function switchTab(tab) {
    if (getIsMapPickMode() && tab !== 'map') {
        showToast('Conferma o annulla la scelta del punto prima di cambiare schermata.', 'info');
        return;
    }
    ['map', 'piazza', 'passport'].forEach((t) => {
        const view = document.getElementById('view-' + t);
        const nav = document.getElementById('nav-' + t);
        if (!view || !nav) return;

        if (t === tab) {
            view.classList.remove('hidden');
            nav.className = 'nav-btn bg-crimson text-white border-2 border-ink rounded-xl py-2 flex flex-col items-center justify-center gap-0.5 shadow-hard-sm transition';
        } else {
            view.classList.add('hidden');
            nav.className = 'nav-btn bg-paper text-ink border-2 border-transparent hover:border-ink/30 rounded-xl py-2 flex flex-col items-center justify-center gap-0.5 transition';
        }
    });

    if (tab === 'map') {
        const vcrMap = getMapInstance();
        if (vcrMap) setTimeout(() => vcrMap.invalidateSize(), 80);
    }
    if (tab === 'piazza') renderPiazza();
    if (tab === 'passport') renderPassport();
}

// ==========================================
// PWA INSTALL & SERVICE WORKER
// ==========================================
let deferredPwaPrompt = null;

function isStandalonePwa() {
    return (
        window.matchMedia('(display-mode: standalone)').matches ||
        window.navigator.standalone === true
    );
}

function isIosSafari() {
    const ua = window.navigator.userAgent || '';
    const iOS = /iPad|iPhone|iPod/.test(ua) && !window.MSStream;
    const webkit = /WebKit/.test(ua);
    return iOS && webkit && !/CriOS|FxiOS|OPiOS|EdgiOS/.test(ua);
}

function updatePwaInstallControls() {
    const headerBtn = document.getElementById('btn-pwa-install-header');
    const authBtn = document.getElementById('btn-pwa-install-auth');
    const statusText = document.getElementById('auth-pwa-status-text');

    if (isStandalonePwa()) {
        if (headerBtn) headerBtn.classList.add('hidden');
        if (authBtn) authBtn.classList.add('hidden');
        if (statusText) statusText.textContent = 'App installata in modalità standalone.';
        return;
    }

    if (deferredPwaPrompt) {
        if (headerBtn) headerBtn.classList.remove('hidden');
        if (authBtn) authBtn.classList.remove('hidden');
        if (statusText) statusText.textContent = 'Installa Valdicecina Republic sulla schermata Home.';
    } else if (isIosSafari()) {
        if (headerBtn) headerBtn.classList.add('hidden');
        if (authBtn) authBtn.classList.remove('hidden');
        if (statusText) statusText.textContent = 'Puoi aggiungere Valdicecina Republic alla schermata Home.';
    } else {
        if (headerBtn) headerBtn.classList.add('hidden');
        if (authBtn) authBtn.classList.add('hidden');
        if (statusText) statusText.textContent = 'PWA pronta per l’uso offline e multi-dispositivo.';
    }
}

export async function triggerPwaInstall() {
    if (deferredPwaPrompt) {
        deferredPwaPrompt.prompt();
        const choiceResult = await deferredPwaPrompt.userChoice;
        deferredPwaPrompt = null;
        updatePwaInstallControls();
        if (choiceResult && choiceResult.outcome === 'accepted') {
            showToast('Valdicecina Republic installata sul dispositivo!', 'success');
        }
        return;
    }
    if (isIosSafari()) {
        toggleIosPwaGuide(true);
        document.getElementById('ios-pwa-guide')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
}

export function toggleIosPwaGuide(show) {
    const guide = document.getElementById('ios-pwa-guide');
    if (!guide) return;
    guide.classList.toggle('hidden', !show);
}

function registerServiceWorkerSafe() {
    if (!('serviceWorker' in navigator)) return;
    const isSecureContextLocal =
        window.location.protocol === 'https:' ||
        window.location.hostname === 'localhost' ||
        window.location.hostname === '127.0.0.1';

    if (!isSecureContextLocal) return;

    navigator.serviceWorker
        .register('./sw.js', { scope: './' })
        .then((registration) => {
            if (registration.waiting) {
                registration.waiting.postMessage({ type: 'SKIP_WAITING' });
            }
            registration.addEventListener('updatefound', () => {
                const newWorker = registration.installing;
                if (!newWorker) return;
                newWorker.addEventListener('statechange', () => {
                    if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
                        newWorker.postMessage({ type: 'SKIP_WAITING' });
                    }
                });
            });
        })
        .catch((err) => {
            console.warn('Service Worker registration skipped/failed:', err);
        });
}

// ==========================================
// COLLEGAMENTO CALLBACK & ESPOSIZIONE WINDOW
// ==========================================
registerStorageCallbacks({
    onRemoteSync: ({ notify }) => {
        mountOfficialFlags();
        if (appState.loggedInAccountId) {
            refreshAllUI();
            if (notify) showToast('Aggiornamento live dalla Repubblica VCR!', 'info');
        }
    },
    onNotify: showToast
});

registerAuthCallbacks({
    onAuthenticated: () => {
        refreshAllUI();
        setTimeout(() => {
            const vcrMap = getMapInstance();
            if (vcrMap) {
                vcrMap.invalidateSize();
                resetValleyView();
            }
        }, 150);
    },
    onLoggedOut: () => {
        closeModal('modal-superadmin');
        closeModal('modal-edit-profile');
        closeModal('modal-checkpoints-admin');
    },
    onNotify: showToast
});

registerMapCallbacks({
    onNotify: showToast,
    onOpenModal: openModal,
    onCloseModal: closeModal,
    onStampCheckpoint: stampCheckpoint
});

registerPiazzaPassportCallbacks({
    onNotify: showToast,
    onOpenModal: openModal,
    onCloseModal: closeModal
});

registerAdminCallbacks({
    onNotify: showToast,
    onOpenModal: openModal,
    onCloseModal: closeModal
});

Object.assign(window, {
    openModal,
    closeModal,
    switchTab,
    triggerPwaInstall,
    toggleIosPwaGuide,
    setAuthMode,
    handleLogin,
    handleEmailRegister,
    handlePasswordReset,
    logoutUser,
    toggleLoginPasswordVisibility,
    resetValleyView,
    locateUser,
    filterMap,
    openNewPinModal,
    openNewSmokeModal,
    cancelNewPinModal,
    enableMapPickMode,
    cancelMapPickMode,
    confirmMapPickMode,
    toggleTrashReportFields,
    useTrashGpsLocation,
    handleCreatePin,
    confirmPin,
    resolvePin,
    filterPiazza,
    openNewPostModal,
    handleCreatePost,
    toggleJoinPost,
    handleAddComment,
    stampCheckpoint,
    openRewardQR,
    confirmRedeemReward,
    handleUploadCustomFlag,
    resetCustomFlag,
    unlockSuperAdmin,
    lockSuperAdmin,
    openEditProfileModal,
    handleSaveProfile,
    handleCreateUserAccount,
    changeAccountRole,
    switchActiveAccount,
    toggleAccountVerified,
    deleteUserAccount,
    fillCheckpointFromMapCenter,
    fillCheckpointFromUserGps,
    resetCheckpointForm,
    editCheckpointItem,
    handleSaveCheckpoint,
    deleteCheckpointItem
});

// ==========================================
// EVENT LISTENER GLOBALI & AVVIO
// ==========================================
window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPwaPrompt = e;
    updatePwaInstallControls();
});

window.addEventListener('appinstalled', () => {
    deferredPwaPrompt = null;
    updatePwaInstallControls();
    showToast('Installazione PWA completata!', 'success');
});

document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
        if (getIsMapPickMode()) {
            cancelMapPickMode();
            return;
        }
        if (!document.getElementById('modal-new-pin')?.classList.contains('hidden')) {
            cancelNewPinModal();
        }
        [
            'modal-new-pin',
            'modal-new-post',
            'modal-qr',
            'modal-flag',
            'modal-edit-profile',
            'modal-superadmin',
            'modal-checkpoints-admin'
        ].forEach(closeModal);
    }
});

document.addEventListener('gesturestart', (e) => e.preventDefault());
document.getElementById('modal-new-pin')?.addEventListener('touchmove', (e) => {
    if (e.target === e.currentTarget) e.preventDefault();
}, { passive: false });
document.addEventListener(
    'touchmove',
    (e) => {
        if (e.touches && e.touches.length > 1 && !e.target.closest('#vcr-map')) {
            e.preventDefault();
        }
    },
    { passive: false }
);

window.addEventListener('online', () => {
    updateLiveBadgeStatus();
    pullStateFromCloud().then(() => pushStateToCloud(true));
});

window.addEventListener('offline', () => {
    updateLiveBadgeStatus();
});

window.addEventListener('load', () => {
    registerServiceWorkerSafe();
    initCloudRealtime();
    mountOfficialFlags();
    initMap();
    updatePwaInstallControls();

    const isAuthenticated = syncAuthScreen();
    if (isAuthenticated) {
        refreshAllUI();
    } else if (window.lucide) {
        window.lucide.createIcons();
    }

    setTimeout(() => {
        const vcrMap = getMapInstance();
        if (vcrMap) {
            vcrMap.invalidateSize();
            resetValleyView();
        }
    }, 250);
});
