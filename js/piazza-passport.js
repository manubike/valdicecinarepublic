// ==========================================
// PIAZZA VCR, PASSAPORTO, VISTI & QR REALE
// ==========================================

import {
    REPUBLIC_ROLES,
    REWARDS,
    CUSTOM_FLAG_STORAGE_KEY,
    escapeHTML,
    sanitizeText
} from './config.js';
import { appState, saveState } from './storage-cloud.js';
import { canManageCheckpoints } from './auth.js';
import { getCheckpointsList, renderMapMarkers } from './map.js';

let currentPiazzaFilter = 'all';
let activeRewardForQR = null;

let ppCallbacks = {
    onNotify: null,
    onOpenModal: null,
    onCloseModal: null
};

export function registerPiazzaPassportCallbacks(callbacks = {}) {
    ppCallbacks = { ...ppCallbacks, ...callbacks };
}

function notify(msg, type = 'info') {
    if (ppCallbacks.onNotify) ppCallbacks.onNotify(msg, type);
}

// ==========================================
// BANDIERA / VESSILLO UFFICIALE
// ==========================================
export function getOfficialFlagSVG(variant = 'full') {
    const customImg = localStorage.getItem(CUSTOM_FLAG_STORAGE_KEY);
    if (customImg && variant !== 'boar-only') {
        return `<img src="${escapeHTML(customImg)}" alt="Val di Cecina Republic Flag" class="w-full h-full object-cover block">`;
    }

    if (variant === 'mini') {
        return `
            <svg viewBox="0 0 120 80" class="w-full h-full block" xmlns="http://www.w3.org/2000/svg">
                <rect width="120" height="80" fill="#FFFFFF"/>
                <polygon points="18,10 21,18 30,18 23,23 25,31 18,26 11,31 13,23 6,18 15,18" fill="#B7242A"/>
                <path d="M22,58 Q60,48 98,58 L102,62 L18,62 Z" fill="#24723D"/>
                <g transform="translate(32, 18) scale(0.55)">
                    <path d="M18,45 C12,43 7,37 9,31 C11,26 18,26 23,23 C28,16 36,11 45,9 L42,16 L51,8 L48,15 L58,7 L54,14 L65,8 L60,15 L72,11 L66,17 C79,17 91,22 96,33 C100,42 96,53 86,58 L75,64 L79,73 L71,73 L67,62 L55,62 L52,75 L45,75 L46,60 C38,58 31,53 26,48 L18,45 Z" fill="#5E462C"/>
                    <path d="M10,36 C6,32 6,26 9,24 C10,29 12,33 16,35 Z" fill="#FFFFFF"/>
                    <path d="M96,35 C103,37 108,36 112,32 C110,39 104,42 96,40 Z" fill="#5E462C"/>
                </g>
                <rect y="66" width="120" height="14" fill="#B7242A"/>
            </svg>
        `;
    }

    return `
        <svg viewBox="0 0 800 540" class="w-full h-auto block" xmlns="http://www.w3.org/2000/svg">
            <rect width="800" height="540" fill="#FFFFFF"/>
            <text x="400" y="54" text-anchor="middle" fill="#B7242A" font-family="'Oswald', Impact, sans-serif" font-weight="700" font-size="37" letter-spacing="1.2">
                #BENVENUTINELFUTURO #BENTORNATIACASA
            </text>
            <polygon points="116,74 126,105 159,105 132,124 142,155 116,136 90,155 100,124 73,105 106,105" fill="#B7242A"/>
            <path d="M142,340 C225,318 320,300 415,302 C505,304 590,318 656,338 L664,344 L138,344 Z" fill="#24723D"/>
            <path d="M220,334 L245,331 L248,336 L218,337 Z M330,322 L365,320 L368,325 L328,326 Z M465,324 L500,326 L497,331 L462,329 Z M555,332 L585,335 L582,339 L552,337 Z" fill="#5E462C" opacity="0.65"/>
            <g transform="translate(185, 102) scale(3.55)">
                <path d="M97,34 C106,38 113,38 119,33 C116,42 108,45 97,41 Z" fill="#5E462C" stroke="#3E2D1B" stroke-width="0.8"/>
                <path d="M16,44 C10,42 5,37 7,31 C9,26 16,26 21,23 C25,15 31,10 38,8 L35,15 L44,6 L41,14 L51,5 L47,13 L58,6 L53,13 L65,8 L59,14 L71,11 L65,16 C79,16 92,21 97,32 C102,42 97,53 86,58 L73,63 L77,72 L69,72 L65,61 L54,61 L51,74 L44,74 L45,59 C37,57 30,52 25,47 L16,44 Z" fill="#5E462C" stroke="#3E2D1B" stroke-width="0.9" stroke-linejoin="round"/>
                <path d="M48,18 C59,16 71,19 83,23" fill="none" stroke="#FFFFFF" stroke-width="1.2" stroke-linecap="round"/>
                <path d="M36,30 C39,37 38,46 33,52" fill="none" stroke="#FFFFFF" stroke-width="1.2" stroke-linecap="round"/>
                <path d="M55,32 C58,39 58,47 54,53" fill="none" stroke="#FFFFFF" stroke-width="1.2" stroke-linecap="round"/>
                <path d="M71,35 C67,41 66,48 68,54" fill="none" stroke="#FFFFFF" stroke-width="1.2" stroke-linecap="round"/>
                <path d="M26,23 L34,17 L35,25 L27,28 Z" fill="#5E462C" stroke="#FFFFFF" stroke-width="1"/>
                <path d="M9,35 C4,31 4,24 8,21 C9,27 12,31 16,33 Z" fill="#FFFFFF" stroke="#3E2D1B" stroke-width="0.8"/>
                <path d="M13,38 C17,34 22,34 25,39 L13,41 Z" fill="#5E462C" stroke="#FFFFFF" stroke-width="0.8"/>
                <ellipse cx="20.5" cy="27.5" rx="2.2" ry="1.5" fill="#FFFFFF"/>
                <circle cx="20.2" cy="27.5" r="0.9" fill="#1E1B18"/>
            </g>
            <text x="400" y="418" text-anchor="middle" fill="#5E462C" font-family="'Oswald', Impact, sans-serif" font-weight="700" font-size="52" letter-spacing="2.5">
                VAL DI CECINA REPUBLIC
            </text>
            <rect y="446" width="800" height="94" fill="#B7242A"/>
        </svg>
    `;
}

export function mountOfficialFlags() {
    const customImg = localStorage.getItem(CUSTOM_FLAG_STORAGE_KEY);
    if (customImg) {
        appState.customFlag = customImg;
    } else if (appState.customFlag) {
        try { localStorage.setItem(CUSTOM_FLAG_STORAGE_KEY, appState.customFlag); } catch (_) {}
    }

    const miniEl = document.getElementById('header-flag-mini');
    const passportEl = document.getElementById('passport-flag-banner');
    const loginEl = document.getElementById('login-flag-banner');
    const modalHdEl = document.getElementById('modal-flag-hd-container');
    const btnResetFlag = document.getElementById('btn-reset-flag');

    if (miniEl) miniEl.innerHTML = getOfficialFlagSVG('mini');
    if (passportEl) passportEl.innerHTML = getOfficialFlagSVG('full');
    if (loginEl) loginEl.innerHTML = getOfficialFlagSVG('full');
    if (modalHdEl) modalHdEl.innerHTML = getOfficialFlagSVG('full');

    if (btnResetFlag) {
        if (localStorage.getItem(CUSTOM_FLAG_STORAGE_KEY) || appState.customFlag) {
            btnResetFlag.classList.remove('hidden');
        } else {
            btnResetFlag.classList.add('hidden');
        }
    }
}

// ==========================================
// LA PIAZZA VCR
// ==========================================
function getCategoryBadge(cat) {
    switch (cat) {
        case 'ride': return { label: '🚵 Compagni di Uscita', cls: 'bg-macchia text-white' };
        case 'eventi_territorio': return { label: '📅 Eventi del Territorio', cls: 'bg-indigo-700 text-white' };
        case 'presidi': return { label: '🚩 Presidi & Ritrovi Civici', cls: 'bg-emerald-800 text-white' };
        case 'baratto': return { label: '🛠️ Cerco / Offro / Baratto', cls: 'bg-boar text-white' };
        case 'evento': return { label: '🍷 Cene & Sbornie', cls: 'bg-crimson text-white' };
        default: return { label: '📢 Piazza', cls: 'bg-ink text-white' };
    }
}

export function renderPiazza() {
    const feed = document.getElementById('piazza-feed');
    if (!feed) return;

    const filtered = appState.posts.filter((p) => currentPiazzaFilter === 'all' || p.cat === currentPiazzaFilter);

    if (filtered.length === 0) {
        feed.innerHTML = '<div class="bg-white border-2 border-ink rounded-2xl p-6 text-center text-xs text-slate">Nessuna chiamata in questa categoria. Lancia tu la prima!</div>';
        return;
    }

    feed.innerHTML = filtered.map((post) => {
        const badge = getCategoryBadge(post.cat);
        const isJoined = Array.isArray(post.participants) && post.participants.includes(appState.user.name);
        const roleInfo = REPUBLIC_ROLES[post.role] || REPUBLIC_ROLES.citizen;
        const roleTag = post.role && post.role !== 'citizen'
            ? `<span class="text-[9px] font-mono px-1.5 py-0.5 rounded border border-ink font-bold ${roleInfo.color}">${roleInfo.emoji} ${roleInfo.short}</span>`
            : '';

        const safePostId = escapeHTML(post.id);
        const safeTitle = escapeHTML(post.title);
        const safeBody = escapeHTML(post.body);
        const safeAuthor = escapeHTML(post.author);
        const safeMatricola = escapeHTML(post.matricola);
        const safeTime = escapeHTML(post.time);

        const commentsHtml = (post.comments || []).map((c) => `
            <div class="bg-paperDark/70 rounded-lg px-2.5 py-1.5 text-[11px]">
                <strong class="text-boar">${escapeHTML(c.author)}:</strong> <span class="text-ink">${escapeHTML(c.text)}</span>
            </div>
        `).join('');

        return `
            <article class="bg-white border-2 border-ink rounded-2xl p-4 shadow-hard-sm space-y-2.5">
                <div class="flex items-center justify-between gap-2">
                    <span class="${badge.cls} text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full border border-ink">
                        ${badge.label}
                    </span>
                    <span class="text-[11px] font-mono text-slate">${safeTime}</span>
                </div>

                <h3 class="font-bold text-base text-ink leading-snug">${safeTitle}</h3>
                <p class="text-xs text-slate leading-relaxed">${safeBody}</p>

                <div class="pt-2 border-t border-ink/15 flex items-center justify-between gap-2 flex-wrap">
                    <div class="flex items-center gap-1.5 flex-wrap">
                        <span class="w-6 h-6 rounded-full bg-paperDark border border-ink flex items-center justify-center text-xs">🐗</span>
                        <span class="text-xs font-bold text-ink">${safeAuthor}</span>
                        <span class="text-[10px] font-mono text-crimson font-bold">#${safeMatricola}</span>
                        ${roleTag}
                    </div>

                    <button type="button" onclick="toggleJoinPost('${safePostId}')" class="${isJoined ? 'bg-macchia text-white' : 'bg-paper hover:bg-paperDark text-ink'} border-2 border-ink rounded-xl px-3 py-1.5 text-xs font-bold transition flex items-center gap-1.5 shadow-hard-sm">
                        <span>${isJoined ? '✓ Ci sono anch’io!' : '✋ Partecipo'}</span>
                        <span class="font-mono text-[10px] bg-black/15 px-1.5 rounded">${(post.participants || []).length}</span>
                    </button>
                </div>

                ${commentsHtml ? `<div class="space-y-1 pt-1">${commentsHtml}</div>` : ''}

                <form onsubmit="handleAddComment(event, '${safePostId}')" class="flex gap-1.5 pt-1">
                    <input type="text" name="commentText" required minlength="1" maxlength="140" placeholder="Rispondi al compaesano..." class="flex-1 bg-paper border border-ink rounded-lg px-2.5 py-1.5 text-xs">
                    <button type="submit" class="bg-boar text-white border border-ink rounded-lg px-2.5 py-1 text-xs font-bold">Invia</button>
                </form>
            </article>
        `;
    }).join('');
}

export function filterPiazza(cat) {
    currentPiazzaFilter = cat;
    document.querySelectorAll('.piazza-cat-btn').forEach((btn) => {
        if (btn.dataset.pcat === cat) {
            btn.className = 'piazza-cat-btn bg-boar text-white border-2 border-ink rounded-xl px-3 py-1.5 text-xs font-bold whitespace-nowrap shadow-hard-sm';
        } else {
            btn.className = 'piazza-cat-btn bg-white text-ink border-2 border-ink rounded-xl px-3 py-1.5 text-xs font-semibold whitespace-nowrap';
        }
    });
    renderPiazza();
}

export function openNewPostModal() {
    if (!appState.user.verified) {
        notify('Il tuo profilo è in sola lettura. Contatta un Supergestore VCR.', 'alert');
        return;
    }
    if (ppCallbacks.onOpenModal) ppCallbacks.onOpenModal('modal-new-post');
}

export function handleCreatePost(e) {
    e.preventDefault();
    if (!appState.user.verified) {
        notify('Profilo non abilitato alla pubblicazione.', 'alert');
        return;
    }
    const cat = document.getElementById('post-cat').value;
    const title = sanitizeText(document.getElementById('post-title').value, 60);
    const body = sanitizeText(document.getElementById('post-body').value, 280);

    if (title.length < 3 || body.length < 5) {
        notify('Compila oggetto e messaggio prima di pubblicare.', 'alert');
        return;
    }

    appState.posts.unshift({
        id: 'post-' + Date.now(),
        cat,
        title,
        body,
        author: appState.user.name,
        matricola: appState.user.matricola,
        role: appState.user.role || 'citizen',
        time: 'Appena pubblicato',
        participants: [appState.user.name],
        comments: []
    });

    saveState();
    document.getElementById('form-new-post').reset();
    if (ppCallbacks.onCloseModal) ppCallbacks.onCloseModal('modal-new-post');
    filterPiazza('all');
    notify('Annuncio affisso nella Piazza VCR!', 'success');
}

export function toggleJoinPost(postId) {
    const post = appState.posts.find((p) => p.id === postId);
    if (!post) return;
    if (!Array.isArray(post.participants)) post.participants = [];

    const idx = post.participants.indexOf(appState.user.name);
    if (idx > -1) {
        post.participants.splice(idx, 1);
        notify('Adesione rimossa.', 'info');
    } else {
        post.participants.push(appState.user.name);
        notify('Grande! Sei nella lista dei partecipanti.', 'success');
    }
    saveState();
    renderPiazza();
}

export function handleAddComment(e, postId) {
    e.preventDefault();
    const input = e.target.elements.commentText;
    const text = sanitizeText(input.value, 140);
    if (!text) return;

    const post = appState.posts.find((p) => p.id === postId);
    if (post) {
        if (!Array.isArray(post.comments)) post.comments = [];
        post.comments.push({
            author: appState.user.name,
            text
        });
        saveState();
        renderPiazza();
    }
}

// ==========================================
// IL PASSAPORTO VCR, VISTI & QR REWARD
// ==========================================
function getRankTitle(stampsCount) {
    if (stampsCount >= 6) return 'Senatore della Repubblica 👑';
    if (stampsCount >= 4) return 'Cinghiale Veterano della Valle 🐗';
    if (stampsCount >= 2) return 'Esploratore della Macchia 🌲';
    return 'Cittadino Novizio 🧭';
}

export function syncActiveAccountToRegistry() {
    const idx = appState.accounts.findIndex((a) => a.id === appState.activeAccountId);
    if (idx > -1) {
        appState.accounts[idx] = { ...appState.accounts[idx], ...appState.user };
    }
}

export function renderPassport() {
    const u = appState.user;
    if (!Array.isArray(u.stamps)) u.stamps = [];
    if (!Array.isArray(u.redeemedRewards)) u.redeemedRewards = [];
    const checkpoints = getCheckpointsList();
    const stampsCount = u.stamps.length;
    const totalStamps = checkpoints.length;
    const pct = totalStamps > 0 ? Math.min(100, Math.round((stampsCount / totalStamps) * 100)) : 0;
    const roleInfo = REPUBLIC_ROLES[u.role] || REPUBLIC_ROLES.citizen;

    const headerMat = document.getElementById('header-matricola');
    const passName = document.getElementById('passport-name');
    const passMat = document.getElementById('passport-matricola');
    const passHome = document.getElementById('passport-home');
    const passAvatar = document.getElementById('passport-avatar-emoji');

    if (headerMat) headerMat.textContent = '#' + u.matricola;
    if (passName) passName.textContent = u.name;
    if (passMat) passMat.textContent = '#' + u.matricola;
    if (passHome) passHome.textContent = u.home;
    if (passAvatar) passAvatar.textContent = roleInfo.emoji;

    const rankTitleEl = document.getElementById('passport-rank-title');
    const stampsCountEl = document.getElementById('stamps-count');
    const stampsTotalEl = document.getElementById('stamps-total');
    const stampsBarEl = document.getElementById('stamps-progress-bar');
    if (rankTitleEl) rankTitleEl.textContent = getRankTitle(stampsCount);
    if (stampsCountEl) stampsCountEl.textContent = stampsCount;
    if (stampsTotalEl) stampsTotalEl.textContent = totalStamps;
    if (stampsBarEl) stampsBarEl.style.width = `${pct}%`;

    const roleBadge = document.getElementById('passport-role-badge');
    if (roleBadge) {
        roleBadge.textContent = `${roleInfo.emoji} ${roleInfo.label}`;
        roleBadge.className = `text-[10px] font-mono uppercase px-1.5 py-0.5 rounded font-bold border border-ink ${roleInfo.color}`;
    }

    const headerRolePill = document.getElementById('header-role-pill');
    if (headerRolePill) {
        headerRolePill.textContent = `${roleInfo.emoji} ${roleInfo.short}`;
    }

    const trustSummary = document.getElementById('piazza-role-summary');
    const trustDesc = document.getElementById('piazza-trust-desc');
    const trustBadge = document.getElementById('piazza-trust-badge');
    if (trustSummary) {
        trustSummary.textContent = `Cittadino Verificato #${u.matricola} • ${u.name}`;
    }
    if (trustDesc) {
        trustDesc.textContent = u.verified
            ? 'Hai diritti attivi per proporre uscite, baratti e chiamate.'
            : 'Profilo in sola lettura: puoi leggere e partecipare, pubblicazione disabilitata.';
    }
    if (trustBadge) {
        trustBadge.textContent = u.verified ? 'TRUST OK' : 'READ ONLY';
    }

    const isSuper = Boolean(appState.isSuperAdminUnlocked);
    const isManager = canManageCheckpoints();
    const dot = document.getElementById('superadmin-active-dot');
    const btnSuperHeader = document.getElementById('btn-superadmin-header');
    const btnSuperFooter = document.getElementById('btn-superadmin-footer');
    const btnEditPassport = document.getElementById('btn-edit-profile-passport');
    const btnCpHeader = document.getElementById('btn-checkpoints-header');
    const btnCpFooter = document.getElementById('btn-checkpoints-footer');

    if (dot) dot.classList.toggle('hidden', !isSuper);
    if (btnSuperHeader) btnSuperHeader.classList.toggle('hidden', !isSuper);
    if (btnSuperFooter) btnSuperFooter.classList.toggle('hidden', !isSuper);
    if (btnEditPassport) btnEditPassport.classList.toggle('hidden', !isSuper);
    if (btnCpHeader) btnCpHeader.classList.toggle('hidden', !isManager);
    if (btnCpFooter) btnCpFooter.classList.toggle('hidden', !isManager);

    const stampsGrid = document.getElementById('stamps-grid');
    if (stampsGrid) {
        stampsGrid.innerHTML = checkpoints.map((cp) => {
            const isStamped = u.stamps.includes(cp.id);
            const safeCpId = escapeHTML(cp.id);
            const safeCpIcon = escapeHTML(cp.icon);
            const safeCpName = escapeHTML(cp.name);
            const safeCpZone = escapeHTML(cp.zone);
            if (isStamped) {
                return `
                    <div class="vcr-stamp bg-white border-2 border-crimson rounded-2xl p-3 shadow-hard-sm relative overflow-hidden">
                        <div class="absolute -right-2 -bottom-2 text-4xl opacity-15 pointer-events-none">${safeCpIcon}</div>
                        <div class="flex items-center justify-between">
                            <span class="text-xl">${safeCpIcon}</span>
                            <span class="text-[9px] font-mono font-bold uppercase bg-crimson text-white px-1.5 py-0.5 rounded">TIMBRATO</span>
                        </div>
                        <h4 class="font-bold text-xs text-ink mt-1.5 leading-tight">${safeCpName}</h4>
                        <p class="text-[10px] text-slate mt-0.5">${safeCpZone}</p>
                        <div class="mt-2 pt-1 border-t border-crimson/20 text-[9px] font-mono font-bold text-crimson uppercase">
                            ✓ Visto Ufficiale VCR
                        </div>
                    </div>
                `;
            }
            return `
                <div class="bg-paperDark/60 border-2 border-dashed border-ink/40 rounded-2xl p-3 flex flex-col justify-between">
                    <div>
                        <div class="flex items-center justify-between opacity-60">
                            <span class="text-xl grayscale">${safeCpIcon}</span>
                            <span class="text-[9px] font-mono uppercase border border-ink/40 px-1.5 py-0.5 rounded">DA TIMBRARE</span>
                        </div>
                        <h4 class="font-bold text-xs text-ink/80 mt-1.5 leading-tight">${safeCpName}</h4>
                        <p class="text-[10px] text-slate mt-0.5">${safeCpZone}</p>
                    </div>
                    <button type="button" onclick="stampCheckpoint('${safeCpId}')" class="mt-2.5 w-full bg-white hover:bg-macchia hover:text-white text-ink border border-ink rounded-lg py-1.5 text-[10px] font-bold transition shadow-hard-sm">
                        📍 Check-in Ora
                    </button>
                </div>
            `;
        }).join('');
    }

    const rewardsList = document.getElementById('rewards-list');
    if (rewardsList) {
        rewardsList.innerHTML = REWARDS.map((rew) => {
            const unlocked = stampsCount >= rew.requiredStamps;
            const redeemed = u.redeemedRewards.includes(rew.id);
            const safeRewId = escapeHTML(rew.id);

            return `
                <div class="bg-white border-2 border-ink rounded-2xl p-3.5 shadow-hard-sm flex items-center justify-between gap-3 ${!unlocked ? 'opacity-75' : ''}">
                    <div class="space-y-0.5">
                        <div class="flex items-center gap-1.5">
                            <span class="text-[10px] font-mono font-bold px-2 py-0.5 rounded border border-ink ${unlocked ? 'bg-macchia text-white' : 'bg-paperDark text-slate'}">
                                ${unlocked ? 'SBLOCCATO' : `SERVONO ${rew.requiredStamps} VISTI`}
                            </span>
                            ${redeemed ? '<span class="text-[10px] font-mono font-bold text-crimson">• GIÀ USATO</span>' : ''}
                        </div>
                        <h4 class="font-bold text-sm text-ink">${escapeHTML(rew.title)}</h4>
                        <p class="text-[11px] text-slate">${escapeHTML(rew.partner)}</p>
                    </div>

                    <button type="button" onclick="openRewardQR('${safeRewId}')" ${!unlocked ? 'disabled' : ''} class="shrink-0 px-3 py-2 rounded-xl border-2 border-ink text-xs font-bold shadow-hard-sm transition ${unlocked ? 'bg-crimson text-white hover:bg-crimsonDark' : 'bg-paperDark text-slate cursor-not-allowed'}">
                        ${unlocked ? 'Mostra QR' : '🔒 Bloccato'}
                    </button>
                </div>
            `;
        }).join('');
    }
}

export function stampCheckpoint(cpId) {
    const cp = getCheckpointsList().find((c) => c.id === cpId);
    if (!cp) return;

    if (appState.user.stamps.includes(cpId)) {
        notify('Hai già questo visto sul Passaporto!', 'info');
        return;
    }

    appState.user.stamps.push(cpId);
    syncActiveAccountToRegistry();
    saveState();
    renderPassport();
    renderMapMarkers();
    notify(`🛂 Visto "${cp.name}" timbrato sul Passaporto!`, 'success');
}

export function generateQRCodeSVG(payloadText) {
    // Usa libreria QR reale se caricata via CDN
    if (typeof window.qrcode === 'function') {
        try {
            const qr = window.qrcode(0, 'M');
            qr.addData(payloadText);
            qr.make();
            const count = qr.getModuleCount();
            const cellSize = 4;
            const margin = 8;
            const total = count * cellSize + margin * 2;
            let rects = `<rect width="${total}" height="${total}" fill="#FFFFFF"/>`;
            for (let r = 0; r < count; r++) {
                for (let c = 0; c < count; c++) {
                    if (qr.isDark(r, c)) {
                        rects += `<rect x="${c * cellSize + margin}" y="${r * cellSize + margin}" width="${cellSize}" height="${cellSize}" fill="#1E1B18"/>`;
                    }
                }
            }
            return `<svg viewBox="0 0 ${total} ${total}" class="w-full h-full block" shape-rendering="crispEdges">${rects}</svg>`;
        } catch (_) {
            // Fallback deterministico offline sotto
        }
    }

    // Fallback SVG deterministico con finder patterns reali ISO-like se la CDN è offline
    let hash = 2166136261;
    for (let i = 0; i < payloadText.length; i++) {
        hash ^= payloadText.charCodeAt(i);
        hash = Math.imul(hash, 16777619);
    }
    const size = 21;
    let rects = '<rect width="230" height="230" fill="#FFFFFF"/>';
    const isFinderArea = (x, y) =>
        (x < 7 && y < 7) || (x >= size - 7 && y < 7) || (x < 7 && y >= size - 7);

    const drawFinder = (ox, oy) => `
        <rect x="${ox * 10 + 10}" y="${oy * 10 + 10}" width="70" height="70" fill="#1E1B18"/>
        <rect x="${(ox + 1) * 10 + 10}" y="${(oy + 1) * 10 + 10}" width="50" height="50" fill="#FFFFFF"/>
        <rect x="${(ox + 2) * 10 + 10}" y="${(oy + 2) * 10 + 10}" width="30" height="30" fill="#1E1B18"/>
    `;

    rects += drawFinder(0, 0) + drawFinder(size - 7, 0) + drawFinder(0, size - 7);

    for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
            if (isFinderArea(x, y)) continue;
            const mix = Math.abs((hash ^ (x * 73856093) ^ (y * 19349663)) % 11);
            if (mix < 5) {
                rects += `<rect x="${x * 10 + 10}" y="${y * 10 + 10}" width="10" height="10" fill="#1E1B18"/>`;
            }
        }
    }
    return `<svg viewBox="0 0 230 230" class="w-full h-full block" shape-rendering="crispEdges">${rects}</svg>`;
}

export function openRewardQR(rewardId) {
    const rew = REWARDS.find((r) => r.id === rewardId);
    if (!rew) return;
    activeRewardForQR = rew;

    const codeString = `${rew.codePrefix}-${appState.user.matricola}`;
    const qrPayload = `VCRPASS|${codeString}|${appState.user.name}|STAMPS:${appState.user.stamps.length}`;

    document.getElementById('qr-reward-title').textContent = rew.title;
    document.getElementById('qr-reward-partner').textContent = rew.partner;
    document.getElementById('qr-code-text').textContent = codeString;
    document.getElementById('qr-svg-box').innerHTML = generateQRCodeSVG(qrPayload);

    const btnRedeem = document.getElementById('btn-confirm-redeem');
    if (appState.user.redeemedRewards.includes(rew.id)) {
        btnRedeem.textContent = '✓ Già Riscattato';
        btnRedeem.disabled = true;
        btnRedeem.classList.add('opacity-50');
    } else {
        btnRedeem.textContent = 'Segna Riscattato';
        btnRedeem.disabled = false;
        btnRedeem.classList.remove('opacity-50');
    }

    if (ppCallbacks.onOpenModal) ppCallbacks.onOpenModal('modal-qr');
}

export function confirmRedeemReward() {
    if (!activeRewardForQR) return;
    if (!appState.user.redeemedRewards.includes(activeRewardForQR.id)) {
        appState.user.redeemedRewards.push(activeRewardForQR.id);
        syncActiveAccountToRegistry();
        saveState();
        renderPassport();
        notify('Privilegio convalidato! Buon appetito / buon giro!', 'success');
    }
    if (ppCallbacks.onCloseModal) ppCallbacks.onCloseModal('modal-qr');
}
