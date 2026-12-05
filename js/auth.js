// ==========================================
// AUTENTICAZIONE, REGISTRAZIONE & PERMESSI
// ==========================================

import { REPUBLIC_ROLES, sanitizeText, isValidEmail } from './config.js';
import {
    appState,
    saveState,
    isCloudConfigured,
    getSupabaseClient,
    pullStateFromCloud
} from './storage-cloud.js';

let authCallbacks = {
    onAuthenticated: null,
    onLoggedOut: null,
    onNotify: null
};

export function registerAuthCallbacks(callbacks = {}) {
    authCallbacks = { ...authCallbacks, ...callbacks };
}

function notify(msg, type = 'info') {
    if (authCallbacks.onNotify) authCallbacks.onNotify(msg, type);
}

export function canManageCheckpoints() {
    const role = appState && appState.user ? appState.user.role : 'citizen';
    return Boolean(appState && appState.isSuperAdminUnlocked) || Boolean(role && role !== 'citizen');
}

export function getLoggedInAccount() {
    if (!appState.loggedInAccountId) return null;
    return appState.accounts.find((a) => a.id === appState.loggedInAccountId) || null;
}

export function syncAuthScreen() {
    const authScreen = document.getElementById('auth-screen');
    const loggedAcc = getLoggedInAccount();

    if (!loggedAcc) {
        appState.loggedInAccountId = null;
        appState.isSuperAdminUnlocked = false;
        if (authScreen) authScreen.classList.remove('hidden');
        return false;
    }

    appState.activeAccountId = loggedAcc.id;
    appState.user = JSON.parse(JSON.stringify(loggedAcc));
    if (loggedAcc.role !== 'president') {
        appState.isSuperAdminUnlocked = false;
    }
    if (authScreen) authScreen.classList.add('hidden');
    return true;
}

export function setAuthMode(mode) {
    const loginForm = document.getElementById('form-auth-login');
    const registerForm = document.getElementById('form-auth-register');
    const resetForm = document.getElementById('form-auth-reset');
    const tabLogin = document.getElementById('auth-tab-login');
    const tabRegister = document.getElementById('auth-tab-register');
    const tabReset = document.getElementById('auth-tab-reset');
    const subtitle = document.getElementById('auth-mode-subtitle');

    const activeCls = 'py-1.5 rounded-lg text-[11px] font-bold uppercase tracking-wide bg-boar text-white border border-ink shadow-hard-sm transition';
    const inactiveCls = 'py-1.5 rounded-lg text-[11px] font-bold uppercase tracking-wide bg-white text-ink border border-transparent hover:border-ink/30 transition';

    if (loginForm) loginForm.classList.toggle('hidden', mode !== 'login');
    if (registerForm) registerForm.classList.toggle('hidden', mode !== 'register');
    if (resetForm) resetForm.classList.toggle('hidden', mode !== 'reset');

    if (tabLogin) tabLogin.className = mode === 'login' ? activeCls : inactiveCls;
    if (tabRegister) tabRegister.className = mode === 'register' ? activeCls : inactiveCls;
    if (tabReset) tabReset.className = mode === 'reset' ? activeCls : inactiveCls;

    if (subtitle) {
        if (mode === 'register') {
            subtitle.textContent = 'Crea il tuo Passaporto VCR con Email e Password';
        } else if (mode === 'reset') {
            subtitle.textContent = 'Recupera l’accesso tramite email registrata';
        } else {
            subtitle.textContent = 'Inserisci Username o Email e Password rilasciati dal Consiglio VCR';
        }
    }
    if (window.lucide) window.lucide.createIcons();
}

export function generateNextMatricola() {
    const existingNums = new Set(
        (appState.accounts || [])
            .map((a) => parseInt(String(a.matricola || '').replace(/\D/g, ''), 10))
            .filter((n) => !Number.isNaN(n) && n > 0)
    );
    let candidate = 2;
    while (existingNums.has(candidate) && candidate < 9999) {
        candidate++;
    }
    return String(candidate).padStart(4, '0');
}

function sanitizeDefaultUsernameFromEmail(email) {
    const prefix = String(email || '').split('@')[0] || 'CittadinoVCR';
    const cleaned = prefix.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 18);
    return cleaned || 'CittadinoVCR';
}

export function completeAuthenticationForAccount(matchedAccount, toastMsg) {
    appState.loggedInAccountId = matchedAccount.id;
    appState.activeAccountId = matchedAccount.id;
    appState.user = JSON.parse(JSON.stringify(matchedAccount));
    appState.isSuperAdminUnlocked = matchedAccount.role === 'president';

    saveState({ immediateCloud: true });
    syncAuthScreen();

    if (authCallbacks.onAuthenticated) {
        authCallbacks.onAuthenticated(matchedAccount);
    }

    const roleInfo = REPUBLIC_ROLES[matchedAccount.role] || REPUBLIC_ROLES.citizen;
    notify(toastMsg || `Benvenuto ${matchedAccount.name} (${roleInfo.short})!`, 'success');
}

export async function handleLogin(e) {
    e.preventDefault();
    const submitBtn = document.getElementById('btn-submit-login');
    const identifierInput = sanitizeText(document.getElementById('login-username').value, 64);
    const passwordInput = document.getElementById('login-password').value;
    const lowerId = identifierInput.toLowerCase();

    if (!identifierInput || !passwordInput) {
        notify('Inserisci Username/Email e Password.', 'alert');
        return;
    }

    if (submitBtn) submitBtn.disabled = true;

    try {
        let matchedAccount = appState.accounts.find(
            (acc) =>
                ((acc.name && acc.name.toLowerCase() === lowerId) ||
                    (acc.email && acc.email.toLowerCase() === lowerId)) &&
                acc.password === passwordInput
        );

        const supabaseClient = getSupabaseClient();
        if (!matchedAccount && isCloudConfigured() && supabaseClient && identifierInput.includes('@')) {
            try {
                const { data, error } = await supabaseClient.auth.signInWithPassword({
                    email: lowerId,
                    password: passwordInput
                });
                if (!error && data && data.user) {
                    await pullStateFromCloud();
                    matchedAccount = appState.accounts.find(
                        (acc) => acc.email && acc.email.toLowerCase() === lowerId
                    );
                    if (!matchedAccount) {
                        const meta = data.user.user_metadata || {};
                        matchedAccount = {
                            id: 'acc-' + data.user.id.slice(0, 10),
                            name: sanitizeText(meta.username, 22) || sanitizeDefaultUsernameFromEmail(lowerId),
                            email: lowerId,
                            password: passwordInput,
                            matricola: meta.matricola || generateNextMatricola(),
                            home: sanitizeText(meta.home, 28) || 'Val di Cecina',
                            role: 'citizen',
                            verified: true,
                            stamps: ['cp-cecina'],
                            redeemedRewards: []
                        };
                        appState.accounts.push(matchedAccount);
                    }
                }
            } catch (err) {
                console.warn('Supabase login fallback:', err);
            }
        }

        if (!matchedAccount) {
            notify('Username/Email o Password non validi per la Repubblica!', 'alert');
            return;
        }

        completeAuthenticationForAccount(matchedAccount);
    } finally {
        if (submitBtn) submitBtn.disabled = false;
    }
}

export async function handleEmailRegister(e) {
    e.preventDefault();
    const submitBtn = document.getElementById('btn-submit-register');
    const emailInput = sanitizeText(document.getElementById('register-email').value, 80).toLowerCase();
    const passwordInput = document.getElementById('register-password').value;
    const customUsernameInput = sanitizeText(document.getElementById('register-username').value, 22);
    const customHomeInput = sanitizeText(document.getElementById('register-home').value, 28);

    if (!isValidEmail(emailInput)) {
        notify('Inserisci un indirizzo email valido.', 'alert');
        return;
    }
    if (passwordInput.length < 6) {
        notify('La password deve avere almeno 6 caratteri.', 'alert');
        return;
    }

    if (submitBtn) submitBtn.disabled = true;

    try {
        const supabaseClient = getSupabaseClient();
        if (isCloudConfigured() && supabaseClient && navigator.onLine) {
            await pullStateFromCloud();
        }

        const alreadyExists = appState.accounts.some(
            (acc) => acc.email && acc.email.toLowerCase() === emailInput
        );
        if (alreadyExists) {
            notify('Questa email è già registrata nella Repubblica. Usa "Accedi".', 'alert');
            setAuthMode('login');
            document.getElementById('login-username').value = emailInput;
            return;
        }

        let baseUsername = customUsernameInput || sanitizeDefaultUsernameFromEmail(emailInput);
        if (appState.accounts.some((acc) => acc.name.toLowerCase() === baseUsername.toLowerCase())) {
            baseUsername = `${baseUsername.slice(0, 14)}_${generateNextMatricola().slice(-2)}`;
        }

        const matricola = generateNextMatricola();
        const home = customHomeInput || 'Val di Cecina';

        if (isCloudConfigured() && supabaseClient && navigator.onLine) {
            try {
                const { data, error } = await supabaseClient.auth.signUp({
                    email: emailInput,
                    password: passwordInput,
                    options: {
                        data: {
                            username: baseUsername,
                            matricola,
                            home
                        }
                    }
                });
                if (error) {
                    notify(`Registrazione email: ${error.message}`, 'alert');
                    return;
                }
                if (data && data.user && !data.session) {
                    notify('Registrazione inviata! Controlla la tua email per confermare l’account prima dell’accesso.', 'info');
                    setAuthMode('login');
                    document.getElementById('login-username').value = emailInput;
                    return;
                }
            } catch (_) {
                notify('Errore di rete durante la registrazione email.', 'alert');
                return;
            }
        }

        const newAccount = {
            id: 'acc-' + Date.now(),
            name: baseUsername,
            email: emailInput,
            password: passwordInput,
            matricola,
            home,
            role: 'citizen',
            verified: true,
            stamps: ['cp-cecina'],
            redeemedRewards: []
        };

        appState.accounts.push(newAccount);
        document.getElementById('form-auth-register').reset();
        setAuthMode('login');
        completeAuthenticationForAccount(
            newAccount,
            `Passaporto emesso per ${newAccount.name} (#${newAccount.matricola})!`
        );
    } finally {
        if (submitBtn) submitBtn.disabled = false;
    }
}

export async function handlePasswordReset(e) {
    e.preventDefault();
    const submitBtn = document.getElementById('btn-submit-reset');
    const emailInput = sanitizeText(document.getElementById('reset-email').value, 80).toLowerCase();

    if (!isValidEmail(emailInput)) {
        notify('Inserisci un indirizzo email valido.', 'alert');
        return;
    }

    if (submitBtn) submitBtn.disabled = true;

    try {
        const supabaseClient = getSupabaseClient();
        if (isCloudConfigured() && supabaseClient && navigator.onLine) {
            try {
                const { error } = await supabaseClient.auth.resetPasswordForEmail(emailInput, {
                    redirectTo: window.location.origin + window.location.pathname
                });
                if (error) {
                    notify(`Reset password: ${error.message}`, 'alert');
                    return;
                }
                notify('Email di reset password inviata! Controlla posta e spam.', 'success');
                document.getElementById('form-auth-reset').reset();
                setAuthMode('login');
                return;
            } catch (_) {
                notify('Impossibile contattare il servizio email in questo momento.', 'alert');
                return;
            }
        }

        const localAcc = appState.accounts.find((a) => a.email && a.email.toLowerCase() === emailInput);
        if (localAcc) {
            notify('Modalità locale attiva: configura Supabase Auth per l’invio automatico email di reset.', 'info');
        } else {
            notify('Nessun account con questa email trovato in locale.', 'alert');
        }
    } finally {
        if (submitBtn) submitBtn.disabled = false;
    }
}

export async function logoutUser() {
    const supabaseClient = getSupabaseClient();
    if (isCloudConfigured() && supabaseClient) {
        try { await supabaseClient.auth.signOut(); } catch (_) {}
    }
    appState.loggedInAccountId = null;
    appState.isSuperAdminUnlocked = false;
    saveState();

    const passInput = document.getElementById('login-password');
    if (passInput) passInput.value = '';
    setAuthMode('login');
    syncAuthScreen();

    if (authCallbacks.onLoggedOut) {
        authCallbacks.onLoggedOut();
    }
    notify('Disconnessione effettuata.', 'info');
}

export function toggleLoginPasswordVisibility(inputId = 'login-password') {
    const input = document.getElementById(inputId);
    if (!input) return;
    input.type = input.type === 'password' ? 'text' : 'password';
}
