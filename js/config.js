// ==========================================
// CONFIGURAZIONE, COSTANTI & HELPER SICUREZZA
// ==========================================

export const STORAGE_KEY = 'vcr_republic_state_v7';
export const ACCOUNTS_BACKUP_KEY = 'vcr_republic_accounts_registry_v1';
export const CUSTOM_FLAG_STORAGE_KEY = 'vcr_custom_flag_dataurl';
export const SUPERADMIN_PIN = '1970';
export const REA_REPORT_EMAIL = 'numeroverde@reaspa.it';

export const VCR_CLOUD_CONFIG = {
    supabaseUrl: '',      // Es. 'https://TUO-PROGETTO.supabase.co'
    supabaseAnonKey: '',  // Es. 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...'
    tableName: 'vcr_republic_state',
    rowId: 'valdicecina_main_v1'
};

export const VALLEY_BOUNDS = [
    [43.1850, 10.4500], // Sud-Ovest: Marina di Bibbona / Bolgheri
    [43.4450, 10.9450]  // Nord-Est: Volterra / Castelnuovo Val di Cecina
];

export const REPUBLIC_ROLES = {
    president: { label: 'Presidente della Repubblica', short: 'Presidente', emoji: '👑', color: 'bg-crimson text-white' },
    governor: { label: 'Governatore di Valle', short: 'Governatore', emoji: '🏛️', color: 'bg-boar text-white' },
    minister_territory: { label: 'Ministro del Territorio', short: 'Min. Territorio', emoji: '🧭', color: 'bg-macchia text-white' },
    minister_trails: { label: 'Ministro dei Sentieri', short: 'Min. Sentieri', emoji: '🚵', color: 'bg-macchia text-white' },
    minister_food: { label: 'Ministro Enogastronomia', short: 'Min. Tavola', emoji: '🍷', color: 'bg-amber-800 text-white' },
    citizen: { label: 'Cittadino della Repubblica', short: 'Cittadino', emoji: '🐗', color: 'bg-paperDark text-ink' }
};

export const DEFAULT_CHECKPOINTS = [
    {
        id: 'cp-magona',
        name: 'Bosco della Magona',
        zone: 'Bibbona / Bolgheri',
        lat: 43.3065,
        lng: 10.5582,
        icon: '🌲',
        desc: 'Regno del Cinghiale & Singletrack'
    },
    {
        id: 'cp-cecina',
        name: 'Pineta & Foce Cecina',
        zone: 'Costa degli Etruschi',
        lat: 43.2980,
        lng: 10.4895,
        icon: '🌊',
        desc: 'Dogana Marittima della Repubblica'
    },
    {
        id: 'cp-montescudaio',
        name: 'Balcone di Montescudaio',
        zone: 'Strada del Vino',
        lat: 43.3292,
        lng: 10.5941,
        icon: '🍷',
        desc: 'Presidio DOC & Vista Arcipelago'
    },
    {
        id: 'cp-riparbella',
        name: 'Crinale di Riparbella',
        zone: 'Colline Pisane',
        lat: 43.3568,
        lng: 10.6025,
        icon: '🐗',
        desc: 'Sentiero dei Cinghiali & Cantine'
    },
    {
        id: 'cp-volterra',
        name: 'Balze di Volterra',
        zone: 'Alta Val di Cecina',
        lat: 43.3985,
        lng: 10.8580,
        icon: '🏛️',
        desc: 'Frontiera Etrusca & Alabastro'
    },
    {
        id: 'cp-larderello',
        name: 'Soffioni & Biancane',
        zone: 'Area Geotermica',
        lat: 43.2410,
        lng: 10.8820,
        icon: '♨️',
        desc: 'Cuore Caldo della Repubblica'
    }
];

export const REWARDS = [
    {
        id: 'rew-1',
        title: 'Calice di Benvenuto del Cinghiale',
        partner: 'Enoteca La Repubblica • Montescudaio',
        requiredStamps: 2,
        codePrefix: 'VINO-VCR'
    },
    {
        id: 'rew-2',
        title: 'Lavaggio Bici + Caffè del Ciclista',
        partner: 'CicloOfficina Macchia • Cecina',
        requiredStamps: 3,
        codePrefix: 'BIKE-VCR'
    },
    {
        id: 'rew-3',
        title: 'Tagliere & Birra Artigianale di Valle',
        partner: 'Rifugio del Crinale • Riparbella',
        requiredStamps: 5,
        codePrefix: 'TAVOLA-VCR'
    }
];

export function escapeHTML(str) {
    if (str === null || str === undefined) return '';
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
}

export function sanitizeText(value, maxLen = 160) {
    if (value === null || value === undefined) return '';
    return String(value).replace(/\s+/g, ' ').trim().slice(0, maxLen);
}

export function isValidEmail(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email || '').trim());
}

export function isValidCoordinates(lat, lng) {
    return (
        typeof lat === 'number' &&
        typeof lng === 'number' &&
        !Number.isNaN(lat) &&
        !Number.isNaN(lng) &&
        lat >= -90 && lat <= 90 &&
        lng >= -180 && lng <= 180
    );
}

