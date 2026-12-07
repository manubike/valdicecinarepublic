// ==========================================
// PERSISTENZA LOCALE, BACKUP & CLOUD REALTIME
// ==========================================

import {
    STORAGE_KEY,
    ACCOUNTS_BACKUP_KEY,
    CUSTOM_FLAG_STORAGE_KEY,
    VCR_CLOUD_CONFIG,
    DEFAULT_CHECKPOINTS
} from './config.js';

export const defaultState = {
    loggedInAccountId: null,
    activeAccountId: 'acc-1',
    isSuperAdminUnlocked: false,
    customFlag: null,
    updatedAt: 1733000000000,
    checkpoints: JSON.parse(JSON.stringify(DEFAULT_CHECKPOINTS)),
    accounts: [
        {
            id: 'acc-1',
            name: 'MagonaBikeGarage',
            email: 'presidente@valdicecinarepublic.it',       // credenziali di prova presidente //
            password: 'magona2026',
            matricola: '0001',
            home: 'Bibbona / Bosco della Magona',
            role: 'president',
            verified: true,
            stamps: ['cp-magona', 'cp-cecina'],
            redeemedRewards: []
        },
        {
            id: 'acc-cittadino-demo',
            name: 'cittadino',                                // credenziali di prova cittadino //
            email: 'cittadino@valdicecinarepublic.it',
            password: 'test',
            matricola: '0002',
            home: 'Val di Cecina',
            role: 'citizen',
            verified: true,
            stamps: ['cp-cecina'],
            redeemedRewards: []
        }
    ],
    user: {
        id: 'acc-1',
        name: 'MagonaBikeGarage',
        email: 'presidente@valdicecinarepublic.it',
        password: 'magona2026',
        matricola: '0001',
        home: 'Bibbona / Bosco della Magona',
        role: 'president',
        verified: true,
        stamps: ['cp-magona', 'cp-cecina'],
        redeemedRewards: []
    },
    pins: [
        {
            id: 'pin-acc-1',
            type: 'accident',
            title: 'Tamponamento lieve sul ponte SS68',
            desc: 'Senso unico alternato direzione Saline/Volterra. Rallentare in curva.',
            lat: 43.3442,
            lng: 10.6920,
            author: 'MagonaBikeGarage #0001',
            time: '12 min fa',
            verifiedCount: 5
        },
        {
            id: 'pin-chk-1',
            type: 'checkpoint',
            title: 'Posto di Blocco • Rotonda SP13',
            desc: 'Pattuglia con controllo documenti all’ingresso di Cecina Nord.',
            lat: 43.3145,
            lng: 10.5210,
            author: 'MagonaBikeGarage #0001',
            time: '25 min fa',
            verifiedCount: 7
        },
        {
            id: 'pin-velox-1',
            type: 'velox',
            title: 'Autovelox Mobile • Rettilineo Variante',
            desc: 'Postazione mobile attiva direzione sud prima dell’uscita Bibbona.',
            lat: 43.2835,
            lng: 10.5280,
            author: 'MagonaBikeGarage #0001',
            time: '40 min fa',
            verifiedCount: 9
        },
        {
            id: 'pin-1',
            type: 'hunt',
            title: 'Battuta al Cinghiale • Zona Casetta',
            desc: 'Squadra attiva fino alle 13:30 sul versante nord della Magona. Evitare sentiero 14.',
            lat: 43.3125,
            lng: 10.5690,
            author: 'MagonaBikeGarage #0001',
            time: '35 min fa',
            verifiedCount: 4
        },
        {
            id: 'pin-2',
            type: 'smoke',
            title: 'Osteria del Crinale • FORNO ACCESO!',
            desc: 'Schiacciata calda, ribollita e rosso di Montescudaio appena stappato. Aperti fino a tardi.',
            lat: 43.3315,
            lng: 10.5975,
            author: 'MagonaBikeGarage #0001',
            time: '1 ora fa',
            verifiedCount: 8
        },
        {
            id: 'pin-3',
            type: 'trail',
            title: 'Leccio caduto su singletrack Lecceta',
            desc: 'Passaggio ostruito a metà discesa verso il botro, serve motosega o passaggio a piedi.',
            lat: 43.3490,
            lng: 10.6140,
            author: 'MagonaBikeGarage #0001',
            time: '2 ore fa',
            verifiedCount: 3
        },
        {
            id: 'pin-4',
            type: 'roadwork',
            title: 'Senso unico alternato SP13',
            desc: 'Lavori di asfaltatura e taglio siepi tra Guardistallo e Casino di Terra.',
            lat: 43.3195,
            lng: 10.6350,
            author: 'MagonaBikeGarage #0001',
            time: '3 ore fa',
            verifiedCount: 6
        },
        {
            id: 'pin-5',
            type: 'bike',
            title: 'Punto Bike & Colonnina E-Bike',
            desc: 'Compressore, chiavi a brugola e presa schuko gratuita per i Cittadini.',
            lat: 43.3015,
            lng: 10.5060,
            author: 'MagonaBikeGarage #0001',
            time: 'Sempre attivo',
            verifiedCount: 11
        },
        {
            id: 'pin-6',
            type: 'water',
            title: 'Fonte del Leccio • Acqua Fresca',
            desc: 'Getto regolare e fresco, ideale prima della salita verso Volterra.',
            lat: 43.3820,
            lng: 10.7850,
            author: 'MagonaBikeGarage #0001',
            time: 'Verificata oggi',
            verifiedCount: 5
        },
        {
            id: 'pin-7',
            type: 'viewpoint',
            title: 'Belvedere delle Biancane',
            desc: 'Vista spettacolare sui soffioni boraciferi e sul golfo nelle giornate limpide.',
            lat: 43.2495,
            lng: 10.8710,
            author: 'MagonaBikeGarage #0001',
            time: 'Consigliato',
            verifiedCount: 9
        }
    ],
    posts: [
        {
            id: 'post-1',
            cat: 'ride',
            title: 'Giro Gravel Anello Magona - Casale Marittimo',
            body: 'Sabato mattina ore 08:30 ritrovo al parcheggio della Magona. Ritmo tranquillo, 42 km e 750m D+, sosta caffè a Casale obbligatoria.',
            author: 'MagonaBikeGarage',
            matricola: '0001',
            role: 'president',
            time: '45 min fa',
            participants: ['MagonaBikeGarage'],
            comments: [
                { author: 'MagonaBikeGarage', text: 'Chi si unisce porti camera di scorta per il ghiaione!' }
            ]
        },
        {
            id: 'post-event-1',
            cat: 'eventi_territorio',
            title: 'Festa della Repubblica & Tramonto ai Calanchi',
            body: 'Domenica dalle 17:30 ritrovo panoramico con prodotti dei produttori locali, musica acustica e timbro speciale sul Passaporto VCR.',
            author: 'MagonaBikeGarage',
            matricola: '0001',
            role: 'president',
            time: '1 ora fa',
            participants: ['MagonaBikeGarage'],
            comments: []
        },
        {
            id: 'post-presidio-1',
            cat: 'presidi',
            title: 'Presidio Sentieri Bosco della Magona • Pulizia Canaline',
            body: 'Sabato pomeriggio ci troviamo all’ingresso della Magona per sistemare due canaline d’acqua piovana e liberare i rovi.',
            author: 'MagonaBikeGarage',
            matricola: '0001',
            role: 'president',
            time: '2 ore fa',
            participants: ['MagonaBikeGarage'],
            comments: []
        },
        {
            id: 'post-2',
            cat: 'baratto',
            title: 'Cerco in prestito estrattore movimento centrale Hollowtech',
            body: 'Mi serve solo per sabato pomeriggio a Cecina. Ricambio con una bottiglia di rosso di Riparbella!',
            author: 'MagonaBikeGarage',
            matricola: '0001',
            role: 'president',
            time: '3 ore fa',
            participants: [],
            comments: []
        },
        {
            id: 'post-3',
            cat: 'evento',
            title: 'Braciata di Fine Vendemmia al Presidio di Riparbella',
            body: 'Venerdì sera dalle 20:00 griglia accesa per tutti i possessori di Passaporto VCR. Portate solo fame e sete.',
            author: 'MagonaBikeGarage',
            matricola: '0001',
            role: 'president',
            time: '5 ore fa',
            participants: ['MagonaBikeGarage'],
            comments: []
        }
    ]
};

export function loadState() {
    try {
        const raw = localStorage.getItem(STORAGE_KEY);
        const rawAccountsBackup = localStorage.getItem(ACCOUNTS_BACKUP_KEY);
        const parsed = raw ? JSON.parse(raw) : JSON.parse(JSON.stringify(defaultState));

        if (!parsed || typeof parsed !== 'object') {
            return JSON.parse(JSON.stringify(defaultState));
        }

        if (rawAccountsBackup) {
            try {
                const savedAccounts = JSON.parse(rawAccountsBackup);
                if (Array.isArray(savedAccounts) && savedAccounts.length > 0) {
                    parsed.accounts = savedAccounts;
                }
            } catch (_) {}
        }

        if (!Array.isArray(parsed.accounts) || parsed.accounts.length === 0) {
            parsed.accounts = JSON.parse(JSON.stringify(defaultState.accounts));
        }
        if (!parsed.accounts.some((account) => account.id === 'acc-cittadino-demo')) {
            const demoCitizen = JSON.parse(JSON.stringify(
                defaultState.accounts.find((account) => account.id === 'acc-cittadino-demo')
            ));
            if (demoCitizen) parsed.accounts.push(demoCitizen);
        }
        if (!parsed.user || typeof parsed.user !== 'object') {
            parsed.user = JSON.parse(JSON.stringify(defaultState.user));
        }
        if (!Array.isArray(parsed.pins)) {
            parsed.pins = JSON.parse(JSON.stringify(defaultState.pins));
        }
        if (!Array.isArray(parsed.posts)) {
            parsed.posts = JSON.parse(JSON.stringify(defaultState.posts));
        }
        if (!Array.isArray(parsed.checkpoints) || parsed.checkpoints.length === 0) {
            parsed.checkpoints = JSON.parse(JSON.stringify(DEFAULT_CHECKPOINTS));
        }
        if (!Array.isArray(parsed.user.stamps)) parsed.user.stamps = [];
        if (!Array.isArray(parsed.user.redeemedRewards)) parsed.user.redeemedRewards = [];
        if (!parsed.updatedAt) parsed.updatedAt = Date.now();
        return parsed;
    } catch (_) {
        return JSON.parse(JSON.stringify(defaultState));
    }
}

export const appState = loadState();

let supabaseClient = null;
let realtimeChannel = null;
let isApplyingRemoteState = false;
let cloudSyncTimer = null;
let lastKnownUpdatedAt = Number(appState.updatedAt || Date.now());
let onRemoteSyncCallback = null;
let onNotifyCallback = null;

export function registerStorageCallbacks({ onRemoteSync, onNotify } = {}) {
    onRemoteSyncCallback = onRemoteSync || null;
    onNotifyCallback = onNotify || null;
}

export function getSupabaseClient() {
    return supabaseClient;
}

export function isCloudConfigured() {
    return Boolean(
        VCR_CLOUD_CONFIG.supabaseUrl &&
        VCR_CLOUD_CONFIG.supabaseAnonKey &&
        !VCR_CLOUD_CONFIG.supabaseUrl.includes('TUO-PROGETTO') &&
        window.supabase &&
        typeof window.supabase.createClient === 'function'
    );
}

export function updateLiveBadgeStatus() {
    const badge = document.getElementById('vcr-live-status-badge');
    if (!badge) return;
    const online = navigator.onLine;
    if (!online) {
        badge.textContent = 'OFFLINE';
        badge.className = 'bg-crimson text-white text-[10px] font-mono font-bold px-2 py-0.5 rounded uppercase tracking-wider shrink-0 border border-ink';
    } else if (isCloudConfigured()) {
        badge.textContent = 'CLOUD LIVE';
        badge.className = 'bg-macchia text-white text-[10px] font-mono font-bold px-2 py-0.5 rounded uppercase tracking-wider shrink-0 border border-ink';
    } else {
        badge.textContent = 'LIVE';
        badge.className = 'bg-macchia text-white text-[10px] font-mono font-bold px-2 py-0.5 rounded uppercase tracking-wider shrink-0 border border-ink';
    }
}

export function saveState({ immediateCloud = false } = {}) {
    try {
        if (!isApplyingRemoteState) {
            appState.updatedAt = Date.now();
            lastKnownUpdatedAt = appState.updatedAt;
        }
        localStorage.setItem(STORAGE_KEY, JSON.stringify(appState));
        if (Array.isArray(appState.accounts) && appState.accounts.length > 0) {
            localStorage.setItem(ACCOUNTS_BACKUP_KEY, JSON.stringify(appState.accounts));
        }
        if (!isApplyingRemoteState) {
            pushStateToCloud(immediateCloud);
        }
    } catch (_) {
        if (onNotifyCallback) {
            onNotifyCallback('Memoria locale piena: alcune modifiche potrebbero non persistere.', 'alert');
        }
    }
}

function buildPublicStateSnapshot() {
    return {
        accounts: (appState.accounts || []).map((a) => ({ ...a })),
        pins: (appState.pins || []).map((p) => ({ ...p })),
        posts: (appState.posts || []).map((pt) => ({ ...pt })),
        checkpoints: (appState.checkpoints || []).map((c) => ({ ...c })),
        customFlag: appState.customFlag || null,
        updatedAt: appState.updatedAt || Date.now()
    };
}

function mergeRemoteSnapshot(remotePayload) {
    if (!remotePayload || typeof remotePayload !== 'object') return false;
    const remoteUpdated = Number(remotePayload.updatedAt || 0);
    const localUpdated = Number(appState.updatedAt || 0);

    if (remoteUpdated && localUpdated && remoteUpdated < localUpdated) {
        return false;
    }

    isApplyingRemoteState = true;
    try {
        if (Array.isArray(remotePayload.pins)) {
            appState.pins = remotePayload.pins;
        }
        if (Array.isArray(remotePayload.posts)) {
            appState.posts = remotePayload.posts;
        }
        if (Array.isArray(remotePayload.checkpoints) && remotePayload.checkpoints.length > 0) {
            appState.checkpoints = remotePayload.checkpoints;
        }
        if (Array.isArray(remotePayload.accounts) && remotePayload.accounts.length > 0) {
            appState.accounts = remotePayload.accounts;
            if (appState.loggedInAccountId) {
                const refreshedMe = appState.accounts.find((a) => a.id === appState.loggedInAccountId);
                if (refreshedMe) {
                    appState.activeAccountId = refreshedMe.id;
                    appState.user = JSON.parse(JSON.stringify(refreshedMe));
                }
            }
        }
        if (Object.prototype.hasOwnProperty.call(remotePayload, 'customFlag')) {
            appState.customFlag = remotePayload.customFlag || null;
            if (appState.customFlag) {
                try { localStorage.setItem(CUSTOM_FLAG_STORAGE_KEY, appState.customFlag); } catch (_) {}
            } else {
                localStorage.removeItem(CUSTOM_FLAG_STORAGE_KEY);
            }
        }
        appState.updatedAt = remoteUpdated || Date.now();
        lastKnownUpdatedAt = appState.updatedAt;

        localStorage.setItem(STORAGE_KEY, JSON.stringify(appState));
        if (Array.isArray(appState.accounts) && appState.accounts.length > 0) {
            localStorage.setItem(ACCOUNTS_BACKUP_KEY, JSON.stringify(appState.accounts));
        }
    } finally {
        isApplyingRemoteState = false;
    }
    return true;
}

export async function pushStateToCloud(immediate = false) {
    if (!isCloudConfigured() || !supabaseClient || !navigator.onLine || isApplyingRemoteState) return;
    if (cloudSyncTimer) clearTimeout(cloudSyncTimer);

    const executePush = async () => {
        try {
            const snapshot = buildPublicStateSnapshot();
            const { error } = await supabaseClient
                .from(VCR_CLOUD_CONFIG.tableName)
                .upsert(
                    {
                        id: VCR_CLOUD_CONFIG.rowId,
                        payload: snapshot,
                        updated_at: new Date(snapshot.updatedAt).toISOString()
                    },
                    { onConflict: 'id' }
                );
            if (error) {
                console.warn('VCR Cloud push warning:', error.message);
            }
        } catch (err) {
            console.warn('VCR Cloud push error:', err);
        }
    };

    if (immediate) {
        await executePush();
    } else {
        cloudSyncTimer = setTimeout(executePush, 250);
    }
}

export async function pullStateFromCloud() {
    if (!isCloudConfigured() || !supabaseClient || !navigator.onLine) return false;
    try {
        const { data, error } = await supabaseClient
            .from(VCR_CLOUD_CONFIG.tableName)
            .select('payload, updated_at')
            .eq('id', VCR_CLOUD_CONFIG.rowId)
            .maybeSingle();

        if (error || !data || !data.payload) return false;
        const payloadWithTime = {
            ...data.payload,
            updatedAt: data.payload.updatedAt || (data.updated_at ? new Date(data.updated_at).getTime() : Date.now())
        };
        const changed = mergeRemoteSnapshot(payloadWithTime);
        if (changed && onRemoteSyncCallback) {
            onRemoteSyncCallback({ notify: false });
        }
        return changed;
    } catch (err) {
        console.warn('VCR Cloud pull error:', err);
        return false;
    }
}

export function initCloudRealtime() {
    updateLiveBadgeStatus();
    if (!isCloudConfigured()) return;

    try {
        supabaseClient = window.supabase.createClient(
            VCR_CLOUD_CONFIG.supabaseUrl,
            VCR_CLOUD_CONFIG.supabaseAnonKey,
            {
                auth: {
                    persistSession: true,
                    autoRefreshToken: true,
                    detectSessionInUrl: true
                }
            }
        );

        pullStateFromCloud();

        if (realtimeChannel) {
            supabaseClient.removeChannel(realtimeChannel);
        }

        realtimeChannel = supabaseClient
            .channel('vcr_republic_realtime_channel')
            .on(
                'postgres_changes',
                {
                    event: '*',
                    schema: 'public',
                    table: VCR_CLOUD_CONFIG.tableName,
                    filter: `id=eq.${VCR_CLOUD_CONFIG.rowId}`
                },
                (payload) => {
                    const row = payload.new;
                    if (!row || !row.payload) return;
                    const incoming = {
                        ...row.payload,
                        updatedAt: row.payload.updatedAt || (row.updated_at ? new Date(row.updated_at).getTime() : Date.now())
                    };
                    if (Number(incoming.updatedAt) <= Number(lastKnownUpdatedAt)) return;
                    const changed = mergeRemoteSnapshot(incoming);
                    if (changed && onRemoteSyncCallback) {
                        onRemoteSyncCallback({ notify: true });
                    }
                }
            )
            .subscribe();
    } catch (err) {
        console.warn('VCR Cloud init error:', err);
    }
}
