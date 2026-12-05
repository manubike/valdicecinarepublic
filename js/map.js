// ==========================================
// RADAR & MAPPA LEAFLET (VAL DI CECINA)
// ==========================================

import {
    VALLEY_BOUNDS,
    DEFAULT_CHECKPOINTS,
    escapeHTML,
    sanitizeText,
    isValidCoordinates
} from './config.js';
import { appState, saveState } from './storage-cloud.js';

let vcrMap = null;
let markersLayer = null;
let userGpsMarker = null;
let currentMapFilter = 'all';
let isMapPickMode = false;
let customPickedLatLng = null;

let mapCallbacks = {
    onNotify: null,
    onOpenModal: null,
    onCloseModal: null,
    onStampCheckpoint: null
};

export function registerMapCallbacks(callbacks = {}) {
    mapCallbacks = { ...mapCallbacks, ...callbacks };
}

function notify(msg, type = 'info') {
    if (mapCallbacks.onNotify) mapCallbacks.onNotify(msg, type);
}

export function getMapInstance() {
    return vcrMap;
}

export function getIsMapPickMode() {
    return isMapPickMode;
}

export function getCheckpointsList() {
    if (appState && Array.isArray(appState.checkpoints) && appState.checkpoints.length > 0) {
        return appState.checkpoints;
    }
    return DEFAULT_CHECKPOINTS;
}

export function initMap() {
    const mapEl = document.getElementById('vcr-map');
    if (!mapEl || typeof window.L === 'undefined') return;

    vcrMap = window.L.map('vcr-map', {
        zoomControl: false,
        attributionControl: false
    });

    vcrMap.fitBounds(VALLEY_BOUNDS, { padding: [18, 18] });

    const cyclOsmLayer = window.L.tileLayer('https://{s}.tile-cyclosm.openstreetmap.fr/cyclosm/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: '&copy; OpenStreetMap &copy; CyclOSM'
    });

    const openTopoLayer = window.L.tileLayer('https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png', {
        maxZoom: 17,
        attribution: '&copy; OpenStreetMap &copy; OpenTopoMap'
    });

    const osmStandardLayer = window.L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: '&copy; OpenStreetMap'
    });

    const waymarkedMtbOverlay = window.L.tileLayer('https://tile.waymarkedtrails.org/mtb/{z}/{x}/{y}.png', {
        maxZoom: 18,
        opacity: 0.85,
        attribution: '&copy; Waymarked Trails MTB'
    });

    cyclOsmLayer.addTo(vcrMap);
    waymarkedMtbOverlay.addTo(vcrMap);

    let fallbackTriggered = false;
    cyclOsmLayer.on('tileerror', () => {
        if (!fallbackTriggered) {
            fallbackTriggered = true;
            if (vcrMap.hasLayer(cyclOsmLayer)) vcrMap.removeLayer(cyclOsmLayer);
            osmStandardLayer.addTo(vcrMap);
            const badge = document.getElementById('active-map-layer-badge');
            if (badge) badge.textContent = 'OSM';
        }
    });

    window.L.control.layers(
        {
            '🚵 CyclOSM + Sentieri MTB': cyclOsmLayer,
            '⛰️ Topografica Rilievi': openTopoLayer,
            '🗺️ Stradale Standard': osmStandardLayer
        },
        {
            '🛤️ Rete Sentieri MTB': waymarkedMtbOverlay
        },
        { position: 'topleft' }
    ).addTo(vcrMap);

    window.L.control.zoom({ position: 'topright' }).addTo(vcrMap);

    markersLayer = window.L.layerGroup().addTo(vcrMap);

    vcrMap.on('click', (e) => {
        if (isMapPickMode) {
            customPickedLatLng = e.latlng;
            isMapPickMode = false;
            const banner = document.getElementById('map-pick-banner');
            if (banner) banner.classList.add('hidden');
            const zoneEl = document.getElementById('pin-zone');
            if (zoneEl) zoneEl.value = 'custom';
            if (mapCallbacks.onOpenModal) mapCallbacks.onOpenModal('modal-new-pin');
            notify('Punto acquisito! Completa la segnalazione.', 'info');
        }
    });

    renderMapMarkers();
}

export function resetValleyView() {
    if (!vcrMap) return;
    vcrMap.invalidateSize();
    vcrMap.fitBounds(VALLEY_BOUNDS, { padding: [18, 18], animate: true });
}

export function locateUser() {
    if (!navigator.geolocation) {
        notify('GPS non disponibile su questo dispositivo.', 'alert');
        return;
    }
    const btn = document.getElementById('btn-locate-user');
    if (btn) btn.disabled = true;

    notify('Ricerca posizione GPS nella Repubblica...', 'info');
    navigator.geolocation.getCurrentPosition(
        (pos) => {
            if (btn) btn.disabled = false;
            const { latitude, longitude } = pos.coords;
            if (!vcrMap) return;
            if (userGpsMarker) vcrMap.removeLayer(userGpsMarker);
            userGpsMarker = window.L.marker([latitude, longitude], {
                icon: window.L.divIcon({
                    className: 'vcr-gps-pin',
                    html: '<div class="w-5 h-5 rounded-full bg-blue-600 border-2 border-white shadow-md pulse-crimson"></div>',
                    iconSize: [20, 20],
                    iconAnchor: [10, 10]
                })
            })
                .addTo(vcrMap)
                .bindPopup('<strong>Tu sei qui</strong><br><span class="text-xs">Posizione GPS rilevata</span>')
                .openPopup();
            vcrMap.setView([latitude, longitude], 14, { animate: true });
        },
        (err) => {
            if (btn) btn.disabled = false;
            if (err && err.code === 1) {
                notify('Permesso GPS negato: abilita la posizione nelle impostazioni del browser.', 'alert');
            } else if (err && err.code === 3) {
                notify('Timeout segnale GPS: riprova all’aperto.', 'alert');
            } else {
                notify('Posizione GPS non rilevabile al momento.', 'alert');
            }
        },
        { enableHighAccuracy: true, timeout: 9000, maximumAge: 15000 }
    );
}

export function getPinVisuals(type) {
    switch (type) {
        case 'accident':
            return { emoji: '💥', bg: '#991B1B', label: 'INCIDENTE STRADALE', pulse: true };
        case 'checkpoint':
            return { emoji: '🚓', bg: '#1D4ED8', label: 'POSTO DI BLOCCO', pulse: true };
        case 'velox':
            return { emoji: '📸', bg: '#D97706', label: 'AUTOVELOX / CONTROLLO', pulse: true };
        case 'hunt':
            return { emoji: '📯', bg: '#B7242A', label: 'BATTUTA DI CACCIA', pulse: true };
        case 'trail':
            return { emoji: '⚠️', bg: '#D97706', label: 'OSTACOLO SENTIERO', pulse: false };
        case 'roadwork':
            return { emoji: '🚧', bg: '#B45309', label: 'LAVORI / STRADA CHIUSA', pulse: false };
        case 'smoke':
            return { emoji: '🔥', bg: '#EA580C', label: 'SEGNALE DI FUMO • APERTO', pulse: true };
        case 'bike':
            return { emoji: '🔧', bg: '#374151', label: 'PUNTO BIKE / E-BIKE', pulse: false };
        case 'water':
            return { emoji: '💧', bg: '#0284C7', label: 'FONTANELLA ATTIVA', pulse: false };
        case 'viewpoint':
            return { emoji: '🔭', bg: '#6D28D9', label: 'BELVEDERE PANORAMICO', pulse: false };
        case 'dogana':
            return { emoji: '🛂', bg: '#24723D', label: 'DOGANA VISTO VCR', pulse: false };
        default:
            return { emoji: '📍', bg: '#5E462C', label: 'SEGNALE VCR', pulse: false };
    }
}

export function renderMapMarkers() {
    if (!markersLayer || typeof window.L === 'undefined') return;
    markersLayer.clearLayers();

    const checkpoints = getCheckpointsList();
    const allItems = [
        ...appState.pins.map((p) => ({ ...p, isCheckpoint: false })),
        ...checkpoints.map((cp) => ({
            id: cp.id,
            type: 'dogana',
            title: cp.name,
            desc: `${cp.desc} (${cp.zone})`,
            lat: Number(cp.lat),
            lng: Number(cp.lng),
            author: 'Consiglio VCR',
            time: 'Presidio Permanente',
            isCheckpoint: true
        }))
    ];

    const countEl = document.getElementById('count-all');
    if (countEl) countEl.textContent = allItems.length;

    const userStamps = Array.isArray(appState.user?.stamps) ? appState.user.stamps : [];

    allItems
        .filter((item) => currentMapFilter === 'all' || item.type === currentMapFilter)
        .forEach((item) => {
            if (!isValidCoordinates(Number(item.lat), Number(item.lng))) return;
            const vis = getPinVisuals(item.type);
            const iconHtml = `
                <div class="w-9 h-9 rounded-full border-2 border-[#1E1B18] flex items-center justify-center text-base shadow-md ${vis.pulse ? 'pulse-crimson' : ''}" style="background-color: ${vis.bg};">
                    <span>${vis.emoji}</span>
                </div>
            `;

            const customIcon = window.L.divIcon({
                className: 'vcr-custom-pin',
                html: iconHtml,
                iconSize: [36, 36],
                iconAnchor: [18, 18],
                popupAnchor: [0, -18]
            });

            const safeId = escapeHTML(item.id);
            const safeTitle = escapeHTML(item.title);
            const safeDesc = escapeHTML(item.desc);
            const safeAuthor = escapeHTML(item.author);
            const safeTime = escapeHTML(item.time);

            const marker = window.L.marker([Number(item.lat), Number(item.lng)], { icon: customIcon });

            const popupActionBtn = item.isCheckpoint
                ? `<button type="button" onclick="stampCheckpoint('${safeId}')" class="mt-2 w-full bg-[#24723D] text-white font-bold text-[11px] py-1.5 px-2 rounded-lg border border-[#1E1B18]">
                    ${userStamps.includes(item.id) ? '✓ Visto già timbrato' : '🛂 Timbra Visto nel Passaporto'}
                   </button>`
                : `<div class="mt-2 flex items-center justify-between gap-1.5">
                    <button type="button" onclick="confirmPin('${safeId}')" class="flex-1 bg-white hover:bg-[#ECE4D3] text-[#1E1B18] font-bold text-[10px] py-1 px-2 rounded border border-[#1E1B18]">
                        👍 Conferma (${Number(item.verifiedCount) || 1})
                    </button>
                    <button type="button" onclick="resolvePin('${safeId}')" class="bg-[#24723D] text-white font-bold text-[10px] py-1 px-2 rounded border border-[#1E1B18]">
                        ✓ Libero
                    </button>
                   </div>`;

            marker.bindPopup(`
                <div class="min-w-[215px] max-w-[245px]">
                    <div class="text-[9px] font-mono font-bold uppercase tracking-wider px-1.5 py-0.5 rounded text-white inline-block mb-1" style="background:${vis.bg}">
                        ${vis.label}
                    </div>
                    <h4 class="font-bold text-sm leading-tight text-[#1E1B18]">${safeTitle}</h4>
                    <p class="text-xs text-[#5C544B] mt-1 leading-snug">${safeDesc}</p>
                    <div class="mt-1.5 pt-1 border-t border-black/10 flex justify-between text-[10px] font-mono text-[#5C544B]">
                        <span>${safeAuthor}</span>
                        <span>${safeTime}</span>
                    </div>
                    ${popupActionBtn}
                </div>
            `);

            marker.addTo(markersLayer);
        });
}

export function filterMap(type) {
    currentMapFilter = type;
    document.querySelectorAll('.map-filter-btn').forEach((btn) => {
        if (btn.dataset.filter === type) {
            btn.className = 'map-filter-btn bg-ink text-white border border-ink rounded-full px-3 py-1 text-xs font-bold whitespace-nowrap shadow-hard-sm';
        } else {
            btn.className = 'map-filter-btn bg-white text-ink border border-ink rounded-full px-3 py-1 text-xs font-semibold whitespace-nowrap flex items-center gap-1';
        }
    });
    renderMapMarkers();
}

export function openNewPinModal() {
    customPickedLatLng = null;
    const zoneEl = document.getElementById('pin-zone');
    if (zoneEl) zoneEl.value = '43.3065,10.5582';
    if (mapCallbacks.onOpenModal) mapCallbacks.onOpenModal('modal-new-pin');
}

export function openNewSmokeModal() {
    customPickedLatLng = null;
    const typeEl = document.getElementById('pin-type');
    const zoneEl = document.getElementById('pin-zone');
    if (typeEl) typeEl.value = 'smoke';
    if (zoneEl) zoneEl.value = '43.3065,10.5582';
    if (mapCallbacks.onOpenModal) mapCallbacks.onOpenModal('modal-new-pin');
}

export function cancelNewPinModal() {
    customPickedLatLng = null;
    isMapPickMode = false;
    const banner = document.getElementById('map-pick-banner');
    if (banner) banner.classList.add('hidden');
    if (mapCallbacks.onCloseModal) mapCallbacks.onCloseModal('modal-new-pin');
}

export function enableMapPickMode() {
    if (mapCallbacks.onCloseModal) mapCallbacks.onCloseModal('modal-new-pin');
    isMapPickMode = true;
    const banner = document.getElementById('map-pick-banner');
    if (banner) banner.classList.remove('hidden');
    notify('Tocca direttamente la mappa nel punto esatto!', 'info');
}

export function cancelMapPickMode() {
    isMapPickMode = false;
    const banner = document.getElementById('map-pick-banner');
    if (banner) banner.classList.add('hidden');
    if (mapCallbacks.onOpenModal) mapCallbacks.onOpenModal('modal-new-pin');
}

export function handleCreatePin(e) {
    e.preventDefault();
    const type = document.getElementById('pin-type').value;
    const zoneVal = document.getElementById('pin-zone').value;
    const title = sanitizeText(document.getElementById('pin-title').value, 45);
    const desc = sanitizeText(document.getElementById('pin-desc').value, 160);

    if (title.length < 3 || desc.length < 5) {
        notify('Inserisci un titolo e una descrizione validi.', 'alert');
        return;
    }

    let lat;
    let lng;
    if (zoneVal === 'custom' && customPickedLatLng) {
        lat = customPickedLatLng.lat;
        lng = customPickedLatLng.lng;
    } else if (zoneVal !== 'custom' && zoneVal.includes(',')) {
        const parts = zoneVal.split(',').map(Number);
        lat = parts[0] + (Math.random() - 0.5) * 0.008;
        lng = parts[1] + (Math.random() - 0.5) * 0.008;
    } else if (vcrMap) {
        const center = vcrMap.getCenter();
        lat = center.lat;
        lng = center.lng;
    } else {
        lat = 43.3065;
        lng = 10.5582;
    }

    if (!isValidCoordinates(lat, lng)) {
        notify('Coordinate non valide per la segnalazione.', 'alert');
        return;
    }

    const newPin = {
        id: 'pin-' + Date.now(),
        type,
        title,
        desc,
        lat,
        lng,
        author: `${appState.user.name} #${appState.user.matricola}`,
        time: 'Adesso',
        verifiedCount: 1
    };

    appState.pins.unshift(newPin);
    saveState();
    customPickedLatLng = null;
    document.getElementById('form-new-pin').reset();
    if (mapCallbacks.onCloseModal) mapCallbacks.onCloseModal('modal-new-pin');
    filterMap('all');
    if (vcrMap) vcrMap.setView([lat, lng], 14, { animate: true });
    notify('Segnalazione pubblicata sul Radar VCR!', 'success');
}

export function confirmPin(id) {
    const pin = appState.pins.find((p) => p.id === id);
    if (pin) {
        pin.verifiedCount = (Number(pin.verifiedCount) || 1) + 1;
        saveState();
        renderMapMarkers();
        notify('Segnalazione confermata ai compaesani!', 'success');
    }
}

export function resolvePin(id) {
    appState.pins = appState.pins.filter((p) => p.id !== id);
    saveState();
    renderMapMarkers();
    notify('Segnale chiuso: sentiero/strada di nuovo libera.', 'info');
}
