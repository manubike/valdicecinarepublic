// ==========================================
// CONSOLE SUPERGESTORE & GESTIONE CHECKPOINT
// ==========================================

import {
    REPUBLIC_ROLES,
    DEFAULT_CHECKPOINTS,
    CUSTOM_FLAG_STORAGE_KEY,
    SUPERADMIN_PIN,
    escapeHTML,
    sanitizeText,
    isValidCoordinates
} from './config.js';
import { appState, saveState } from './storage-cloud.js';
import { canManageCheckpoints } from './auth.js';
import {
    getMapInstance,
    getCheckpointsList,
    renderMapMarkers
} from './map.js';
import {
    mountOfficialFlags,
    syncActiveAccountToRegistry,
    renderPassport,
    renderPiazza
} from './piazza-passport.js';

let adminCallbacks = {
    onNotify: null,
    onOpenModal: null,
    onCloseModal: null
};

export function registerAdminCallbacks(callbacks = {}) {
    adminCallbacks = { ...adminCallbacks, ...callbacks };
}

function notify(msg, type = 'info') {
    if (adminCallbacks.onNotify) adminCallbacks.onNotify(msg, type);
}

// ==========================================
// GESTIONE VESSILLO (SOLO SUPERGESTORE)
// ==========================================
export function handleUploadCustomFlag(e) {
    if (!appState.isSuperAdminUnlocked) {
        notify('Solo il Supergestore può caricare o modificare la bandiera!', 'alert');
        e.target.value = '';
        return;
    }
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
        notify('Seleziona un file immagine valido (.jpg o .png)', 'alert');
        e.target.value = '';
        return;
    }
    if (file.size > 6 * 1024 * 1024) {
        notify('File troppo grande (max 6 MB).', 'alert');
        e.target.value = '';
        return;
    }

    const reader = new FileReader();
    reader.onload = (evt) => {
        const img = new Image();
        img.onload = () => {
            const maxW = 1000;
            const scale = img.width > maxW ? maxW / img.width : 1;
            const canvas = document.createElement('canvas');
            canvas.width = Math.round(img.width * scale);
            canvas.height = Math.round(img.height * scale);
            const ctx = canvas.getContext('2d');
            ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
            const compressedDataUrl = canvas.toDataURL('image/jpeg', 0.88);

            try {
                localStorage.setItem(CUSTOM_FLAG_STORAGE_KEY, compressedDataUrl);
                appState.customFlag = compressedDataUrl;
                saveState({ immediateCloud: true });
                mountOfficialFlags();
                notify('Bandiera salvata e visibile per tutta la Repubblica!', 'success');
            } catch (_) {
                notify('Immagine troppo pesante per la memoria locale.', 'alert');
            }
            e.target.value = '';
        };
        img.onerror = () => {
            notify('Impossibile decodificare l’immagine selezionata.', 'alert');
            e.target.value = '';
        };
        img.src = evt.target.result;
    };
    reader.readAsDataURL(file);
}

export function resetCustomFlag() {
    if (!appState.isSuperAdminUnlocked) {
        notify('Solo il Supergestore può ripristinare la bandiera!', 'alert');
        return;
    }
    localStorage.removeItem(CUSTOM_FLAG_STORAGE_KEY);
    appState.customFlag = null;
    saveState({ immediateCloud: true });
    mountOfficialFlags();
    notify('Ripristinato vessillo vettoriale ad alta definizione.', 'info');
}

// ==========================================
// CONSOLE SUPERGESTORE & ANAGRAFE CITTADINI
// ==========================================
export function unlockSuperAdmin(e) {
    e.preventDefault();
    const pinInput = document.getElementById('superadmin-pin-input');
    const pin = pinInput ? pinInput.value.trim() : '';
    if (pin === SUPERADMIN_PIN) {
        appState.isSuperAdminUnlocked = true;
        if (pinInput) pinInput.value = '';
        saveState();
        renderSuperAdminPanel();
        renderPassport();
        notify('Console Supergestore sbloccata!', 'success');
    } else {
        notify('PIN Supergestore errato! (Demo: 1970)', 'alert');
    }
}

export function lockSuperAdmin() {
    appState.isSuperAdminUnlocked = false;
    saveState();
    renderSuperAdminPanel();
    renderPassport();
    notify('Console Supergestore bloccata.', 'info');
}

export function openEditProfileModal(accountId = null) {
    if (!appState.isSuperAdminUnlocked) {
        notify('Solo il Supergestore può modificare matricola, nome e presidio!', 'alert');
        return;
    }
    const targetAcc = accountId
        ? appState.accounts.find((a) => a.id === accountId) || appState.user
        : appState.user;

    document.getElementById('edit-account-id').value = targetAcc.id;
    document.getElementById('edit-name').value = targetAcc.name;
    document.getElementById('edit-matricola').value = targetAcc.matricola;
    document.getElementById('edit-home').value = targetAcc.home;
    document.getElementById('edit-password').value = targetAcc.password || '';
    if (adminCallbacks.onOpenModal) adminCallbacks.onOpenModal('modal-edit-profile');
}

export function handleSaveProfile(e) {
    e.preventDefault();
    if (!appState.isSuperAdminUnlocked) {
        notify('Accesso negato: modifica riservata al Supergestore!', 'alert');
        return;
    }
    const targetId = document.getElementById('edit-account-id').value;
    const newName = sanitizeText(document.getElementById('edit-name').value, 22);
    const newMat = sanitizeText(document.getElementById('edit-matricola').value, 4);
    const newHome = sanitizeText(document.getElementById('edit-home').value, 28);
    const newPass = document.getElementById('edit-password').value.trim();

    if (!newName || !/^[0-9]{4}$/.test(newMat) || !newHome || newPass.length < 4) {
        notify('Verifica i campi anagrafici (matricola a 4 cifre, password min. 4 caratteri).', 'alert');
        return;
    }

    const acc = appState.accounts.find((a) => a.id === targetId);
    if (!acc) return;

    if (appState.accounts.some((a) => a.id !== targetId && a.matricola === newMat)) {
        notify(`Matricola #${newMat} già assegnata a un altro cittadino!`, 'alert');
        return;
    }

    const oldName = acc.name;
    acc.name = newName;
    acc.matricola = newMat;
    acc.home = newHome;
    acc.password = newPass;

    appState.posts.forEach((post) => {
        if (post.author === oldName) {
            post.author = newName;
            post.matricola = newMat;
        }
        if (Array.isArray(post.participants)) {
            post.participants = post.participants.map((p) => (p === oldName ? newName : p));
        }
        if (Array.isArray(post.comments)) {
            post.comments.forEach((c) => {
                if (c.author === oldName) c.author = newName;
            });
        }
    });

    if (appState.activeAccountId === acc.id) {
        appState.user = JSON.parse(JSON.stringify(acc));
    }

    saveState({ immediateCloud: true });
    renderPassport();
    renderPiazza();
    renderSuperAdminPanel();
    if (adminCallbacks.onCloseModal) adminCallbacks.onCloseModal('modal-edit-profile');
    notify(`Anagrafica di ${newName} (#${newMat}) aggiornata dal Supergestore!`, 'success');
}

export function handleCreateUserAccount(e) {
    e.preventDefault();
    if (!appState.isSuperAdminUnlocked) return;

    const name = sanitizeText(document.getElementById('new-user-name').value, 20);
    const matricola = sanitizeText(document.getElementById('new-user-matricola').value, 4);
    const password = document.getElementById('new-user-password').value.trim();
    const home = sanitizeText(document.getElementById('new-user-home').value, 25);
    const role = document.getElementById('new-user-role').value;
    const verified = document.getElementById('new-user-verified').checked;

    if (!name || !/^[0-9]{4}$/.test(matricola) || password.length < 4 || !home) {
        notify('Compila tutti i campi correttamente (matricola 4 cifre).', 'alert');
        return;
    }

    if (appState.accounts.some((a) => a.matricola === matricola)) {
        notify(`Matricola #${matricola} già assegnata!`, 'alert');
        return;
    }
    if (appState.accounts.some((a) => a.name.toLowerCase() === name.toLowerCase())) {
        notify(`Username "${name}" già registrato!`, 'alert');
        return;
    }

    const newAcc = {
        id: 'acc-' + Date.now(),
        name,
        password,
        matricola,
        home,
        role,
        verified,
        stamps: ['cp-cecina'],
        redeemedRewards: []
    };

    appState.accounts.push(newAcc);
    saveState({ immediateCloud: true });
    e.target.reset();
    renderSuperAdminPanel();
    notify(`Account ${name} (#${matricola}) creato!`, 'success');
}

export function changeAccountRole(accountId, newRole) {
    if (!appState.isSuperAdminUnlocked) return;
    const acc = appState.accounts.find((a) => a.id === accountId);
    if (!acc || !REPUBLIC_ROLES[newRole]) return;

    acc.role = newRole;
    if (appState.activeAccountId === accountId) {
        appState.user.role = newRole;
    }
    saveState({ immediateCloud: true });
    renderSuperAdminPanel();
    renderPassport();
    renderPiazza();
    const roleInfo = REPUBLIC_ROLES[newRole];
    notify(`Carica aggiornata: ${acc.name} è ora ${roleInfo.label}!`, 'success');
}

export function switchActiveAccount(accountId) {
    if (!appState.isSuperAdminUnlocked) return;
    const acc = appState.accounts.find((a) => a.id === accountId);
    if (!acc) return;

    syncActiveAccountToRegistry();
    appState.loggedInAccountId = acc.id;
    appState.activeAccountId = acc.id;
    appState.user = JSON.parse(JSON.stringify(acc));
    if (acc.role !== 'president') {
        appState.isSuperAdminUnlocked = false;
    }
    saveState();
    renderSuperAdminPanel();
    renderPassport();
    renderPiazza();
    renderMapMarkers();
    notify(`Accesso attivo passato a ${acc.name} (#${acc.matricola})`, 'info');
}

export function toggleAccountVerified(accountId) {
    if (!appState.isSuperAdminUnlocked) return;
    const acc = appState.accounts.find((a) => a.id === accountId);
    if (!acc) return;
    acc.verified = !acc.verified;
    if (appState.activeAccountId === accountId) {
        appState.user.verified = acc.verified;
    }
    saveState({ immediateCloud: true });
    renderSuperAdminPanel();
    renderPassport();
    notify(`Permessi Piazza di ${acc.name} aggiornati.`, 'info');
}

export function deleteUserAccount(accountId) {
    if (!appState.isSuperAdminUnlocked) return;
    if (appState.accounts.length <= 1) {
        notify('Deve rimanere almeno un account nella Repubblica.', 'alert');
        return;
    }
    if (appState.activeAccountId === accountId) {
        notify('Non puoi eliminare l’account attualmente in uso.', 'alert');
        return;
    }
    appState.accounts = appState.accounts.filter((a) => a.id !== accountId);
    saveState({ immediateCloud: true });
    renderSuperAdminPanel();
    notify('Account rimosso dall’anagrafe VCR.', 'info');
}

export function renderSuperAdminPanel() {
    const lockScreen = document.getElementById('superadmin-lock-screen');
    const unlockedPanel = document.getElementById('superadmin-unlocked-panel');
    if (!lockScreen || !unlockedPanel) return;

    if (!appState.isSuperAdminUnlocked) {
        lockScreen.classList.remove('hidden');
        unlockedPanel.classList.add('hidden');
        return;
    }

    lockScreen.classList.add('hidden');
    unlockedPanel.classList.remove('hidden');

    const countEl = document.getElementById('accounts-total-count');
    if (countEl) countEl.textContent = appState.accounts.length;

    const listEl = document.getElementById('superadmin-accounts-list');
    if (!listEl) return;

    listEl.innerHTML = appState.accounts.map((acc) => {
        const isCurrent = acc.id === appState.activeAccountId;
        const safeAccId = escapeHTML(acc.id);
        const safeName = escapeHTML(acc.name);
        const safeMat = escapeHTML(acc.matricola);
        const safeHome = escapeHTML(acc.home);
        const safePass = escapeHTML(acc.password || '');

        const roleOptions = Object.entries(REPUBLIC_ROLES)
            .map(([key, r]) => `<option value="${key}" ${acc.role === key ? 'selected' : ''}>${r.emoji} ${r.label}</option>`)
            .join('');

        return `
            <div class="bg-white border-2 ${isCurrent ? 'border-crimson' : 'border-ink'} rounded-xl p-3 shadow-hard-sm space-y-2">
                <div class="flex items-start justify-between gap-2">
                    <div>
                        <div class="flex items-center gap-1.5 flex-wrap">
                            <span class="font-bold text-xs text-ink">${safeName}</span>
                            <span class="font-mono text-[10px] font-bold text-crimson">#${safeMat}</span>
                            ${isCurrent ? '<span class="text-[9px] font-mono bg-crimson text-white px-1.5 py-0.5 rounded font-bold uppercase">IN USO</span>' : ''}
                        </div>
                        <p class="text-[10px] text-slate font-mono">Presidio: ${safeHome} • Pass: <strong class="text-ink">${safePass}</strong> • Visti: ${(acc.stamps || []).length}</p>
                    </div>
                    <div class="flex items-center gap-1">
                        <button type="button" onclick="openEditProfileModal('${safeAccId}')" class="bg-paperDark hover:bg-boar hover:text-white text-ink border border-ink rounded-lg p-1.5 text-[10px] font-bold" title="Modifica Nome, Matricola, Presidio o Password">
                            <i data-lucide="pencil" class="w-3.5 h-3.5"></i>
                        </button>
                        ${!isCurrent ? `<button type="button" onclick="switchActiveAccount('${safeAccId}')" class="bg-macchia text-white border border-ink rounded-lg px-2 py-1 text-[10px] font-bold shadow-hard-sm">Usa Profilo</button>` : ''}
                        ${!isCurrent ? `<button type="button" onclick="deleteUserAccount('${safeAccId}')" class="bg-paperDark hover:bg-crimson hover:text-white text-ink border border-ink rounded-lg p-1.5 text-[10px]" title="Elimina Account"><i data-lucide="trash-2" class="w-3.5 h-3.5"></i></button>` : ''}
                    </div>
                </div>

                <div class="grid grid-cols-1 sm:grid-cols-3 gap-1.5 items-center pt-1 border-t border-ink/10">
                    <select onchange="changeAccountRole('${safeAccId}', this.value)" class="sm:col-span-2 bg-paper border border-ink rounded-lg px-2 py-1 text-[11px] font-bold text-boar">
                        ${roleOptions}
                    </select>
                    <button type="button" onclick="toggleAccountVerified('${safeAccId}')" class="border border-ink rounded-lg px-2 py-1 text-[10px] font-mono font-bold ${acc.verified ? 'bg-macchia/15 text-macchia' : 'bg-crimson/15 text-crimson'}">
                        ${acc.verified ? '✓ Piazza Attiva' : '✕ Sola Lettura'}
                    </button>
                </div>
            </div>
        `;
    }).join('');

    if (window.lucide) window.lucide.createIcons();
}

// ==========================================
// GESTIONE CHECKPOINT & TIMBRI
// ==========================================
export function fillCheckpointFromMapCenter() {
    const vcrMap = getMapInstance();
    if (!vcrMap) return;
    const center = vcrMap.getCenter();
    document.getElementById('cp-lat').value = center.lat.toFixed(4);
    document.getElementById('cp-lng').value = center.lng.toFixed(4);
    notify('Coordinate acquisite dal centro della mappa!', 'info');
}

export function fillCheckpointFromUserGps() {
    if (!navigator.geolocation) {
        notify('GPS non disponibile su questo dispositivo.', 'alert');
        return;
    }
    notify('Acquisizione coordinate GPS...', 'info');
    navigator.geolocation.getCurrentPosition(
        (pos) => {
            document.getElementById('cp-lat').value = pos.coords.latitude.toFixed(4);
            document.getElementById('cp-lng').value = pos.coords.longitude.toFixed(4);
            notify('Coordinate GPS acquisite!', 'success');
        },
        (err) => {
            const isIos = /iPad|iPhone|iPod/.test(window.navigator.userAgent);
            const isStandalone = window.navigator.standalone === true ||
                window.matchMedia('(display-mode: standalone)').matches;
            if (err?.code === 1 && isIos && isStandalone) {
                notify('Su iPhone controlla Impostazioni > Privacy e sicurezza > Localizzazione e abilita Safari/Valdicecina.', 'alert');
            } else {
                notify('Impossibile leggere il GPS: usa "Centro Mappa" o inserisci a mano.', 'alert');
            }
        },
        { enableHighAccuracy: true, timeout: 8000 }
    );
}

export function resetCheckpointForm() {
    document.getElementById('cp-edit-id').value = '';
    document.getElementById('cp-icon').value = '🛂';
    document.getElementById('cp-name').value = '';
    document.getElementById('cp-zone').value = '';
    document.getElementById('cp-desc').value = '';
    document.getElementById('cp-lat').value = '';
    document.getElementById('cp-lng').value = '';
    document.getElementById('cp-form-title').textContent = '+ Nuovo Presidio / Checkpoint Timbro';
    document.getElementById('btn-submit-cp').textContent = 'Salva Checkpoint';
    document.getElementById('btn-cancel-edit-cp').classList.add('hidden');
}

export function editCheckpointItem(cpId) {
    if (!canManageCheckpoints()) return;
    const cp = getCheckpointsList().find((c) => c.id === cpId);
    if (!cp) return;

    document.getElementById('cp-edit-id').value = cp.id;
    document.getElementById('cp-icon').value = cp.icon;
    document.getElementById('cp-name').value = cp.name;
    document.getElementById('cp-zone').value = cp.zone;
    document.getElementById('cp-desc').value = cp.desc;
    document.getElementById('cp-lat').value = cp.lat;
    document.getElementById('cp-lng').value = cp.lng;
    document.getElementById('cp-form-title').textContent = '✏️ Modifica Checkpoint Timbro';
    document.getElementById('btn-submit-cp').textContent = 'Aggiorna Checkpoint';
    document.getElementById('btn-cancel-edit-cp').classList.remove('hidden');
}

export function handleSaveCheckpoint(e) {
    e.preventDefault();
    if (!canManageCheckpoints()) {
        notify('Accesso riservato a Gestori e Supergestore!', 'alert');
        return;
    }

    if (!Array.isArray(appState.checkpoints) || appState.checkpoints.length === 0) {
        appState.checkpoints = JSON.parse(JSON.stringify(DEFAULT_CHECKPOINTS));
    }

    const editId = document.getElementById('cp-edit-id').value.trim();
    const icon = sanitizeText(document.getElementById('cp-icon').value, 4) || '🛂';
    const name = sanitizeText(document.getElementById('cp-name').value, 36);
    const zone = sanitizeText(document.getElementById('cp-zone').value, 32);
    const desc = sanitizeText(document.getElementById('cp-desc').value, 60);
    const lat = parseFloat(document.getElementById('cp-lat').value);
    const lng = parseFloat(document.getElementById('cp-lng').value);

    if (!name || !zone || !desc || !isValidCoordinates(lat, lng)) {
        notify('Compila tutti i campi e inserisci coordinate GPS valide.', 'alert');
        return;
    }

    if (editId) {
        const idx = appState.checkpoints.findIndex((c) => c.id === editId);
        if (idx > -1) {
            appState.checkpoints[idx] = { ...appState.checkpoints[idx], icon, name, zone, desc, lat, lng };
            notify(`Checkpoint "${name}" aggiornato!`, 'success');
        }
    } else {
        appState.checkpoints.push({
            id: 'cp-' + Date.now(),
            icon,
            name,
            zone,
            desc,
            lat,
            lng
        });
        notify(`Nuovo checkpoint "${name}" aggiunto ai Passaporti!`, 'success');
    }

    saveState({ immediateCloud: true });
    resetCheckpointForm();
    renderCheckpointsAdminPanel();
    renderPassport();
    renderMapMarkers();
}

export function deleteCheckpointItem(cpId) {
    if (!canManageCheckpoints()) return;
    const list = getCheckpointsList();
    if (list.length <= 1) {
        notify('Deve rimanere almeno un checkpoint attivo nella Repubblica.', 'alert');
        return;
    }

    appState.checkpoints = list.filter((c) => c.id !== cpId);
    saveState({ immediateCloud: true });
    renderCheckpointsAdminPanel();
    renderPassport();
    renderMapMarkers();
    notify('Checkpoint rimosso dal Passaporto e dalla Mappa.', 'info');
}

export function renderCheckpointsAdminPanel() {
    const listEl = document.getElementById('checkpoints-admin-list');
    const countEl = document.getElementById('checkpoints-admin-count');
    if (!listEl) return;

    const checkpoints = getCheckpointsList();
    if (countEl) countEl.textContent = checkpoints.length;

    listEl.innerHTML = checkpoints.map((cp) => {
        const safeId = escapeHTML(cp.id);
        const safeIcon = escapeHTML(cp.icon);
        const safeName = escapeHTML(cp.name);
        const safeZone = escapeHTML(cp.zone);
        const safeDesc = escapeHTML(cp.desc);

        return `
            <div class="bg-white border-2 border-ink rounded-xl p-3 shadow-hard-sm flex items-center justify-between gap-2">
                <div class="flex items-start gap-2.5 min-w-0">
                    <span class="text-2xl shrink-0">${safeIcon}</span>
                    <div class="min-w-0">
                        <h5 class="font-bold text-xs text-ink truncate">${safeName}</h5>
                        <p class="text-[10px] text-slate truncate">${safeZone} • ${safeDesc}</p>
                        <p class="text-[9px] font-mono text-macchia font-bold mt-0.5">GPS: ${Number(cp.lat).toFixed(4)}, ${Number(cp.lng).toFixed(4)}</p>
                    </div>
                </div>
                <div class="flex items-center gap-1 shrink-0">
                    <button type="button" onclick="editCheckpointItem('${safeId}')" class="bg-paperDark hover:bg-boar hover:text-white text-ink border border-ink rounded-lg p-1.5 text-[10px]" title="Modifica Checkpoint">
                        <i data-lucide="pencil" class="w-3.5 h-3.5"></i>
                    </button>
                    <button type="button" onclick="deleteCheckpointItem('${safeId}')" class="bg-paperDark hover:bg-crimson hover:text-white text-ink border border-ink rounded-lg p-1.5 text-[10px]" title="Elimina Checkpoint">
                        <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
                    </button>
                </div>
            </div>
        `;
    }).join('');

    if (window.lucide) window.lucide.createIcons();
}
