// ==========================================
// RADAR & MAPPA LEAFLET (VAL DI CECINA)
// ==========================================

import {
    VALLEY_BOUNDS,
    DEFAULT_CHECKPOINTS,
    REA_REPORT_EMAIL,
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
let mapPickMarker = null;
let pendingPickedLatLng = null;
let trashGpsRequest = 0;
let trashPhotos = [];

function getIosStandaloneLocationError(defaultMessage) {
    const isIos = /iPad|iPhone|iPod/.test(window.navigator.userAgent);
    const isStandalone = window.navigator.standalone === true ||
        window.matchMedia('(display-mode: standalone)').matches;

    if (isIos && isStandalone) {
        return 'Su iPhone apri Impostazioni > Privacy e sicurezza > Localizzazione: attiva i servizi, Safari Website/Valdicecina e posizione precisa.';
    }
    if (!window.isSecureContext) {
        return 'La posizione richiede una connessione HTTPS.';
    }
    return defaultMessage;
}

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

    window.L.control.zoom({ position: 'topleft' }).addTo(vcrMap);

    markersLayer = window.L.layerGroup().addTo(vcrMap);

    vcrMap.on('click', (e) => {
        if (isMapPickMode) {
            setPendingMapPick(e.latlng);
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
                .bindPopup(
                    '<strong>Tu sei qui</strong><br><span class="text-xs">Posizione GPS rilevata</span>',
                    { className: 'vcr-gps-popup', minWidth: 220, maxWidth: 220 }
                );
            if (!isMapPickMode) userGpsMarker.openPopup();
            vcrMap.setView([latitude, longitude], 14, { animate: true });
        },
        (err) => {
            if (btn) btn.disabled = false;
            if (err && err.code === 1) {
                notify(getIosStandaloneLocationError(
                    'Permesso GPS negato.'
                ), 'alert');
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
        case 'trash':
            return { emoji: '🗑️', bg: '#475569', label: 'SPAZZATURA ABBANDONATA', pulse: false };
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
            const confirmedBy = Array.isArray(item.confirmedBy) ? item.confirmedBy : [];
            const activeAccountId = appState.activeAccountId || appState.loggedInAccountId || appState.user?.id;
            const alreadyConfirmed = Boolean(activeAccountId && confirmedBy.includes(activeAccountId));
            const confirmationCount = confirmedBy.length > 0
                ? confirmedBy.length + (Number(item.baseVerifiedCount) || 0)
                : (Number(item.verifiedCount) || 0);

            const popupActionBtn = item.isCheckpoint
                ? `<button type="button" onclick="stampCheckpoint('${safeId}')" class="mt-2 w-full bg-[#24723D] text-white font-bold text-[11px] py-1.5 px-2 rounded-lg border border-[#1E1B18]">
                    ${userStamps.includes(item.id) ? '✓ Visto già timbrato' : '🛂 Timbra Visto nel Passaporto'}
                   </button>`
                : `<div class="mt-2 flex items-center justify-between gap-1.5">
                    <button type="button" onclick="confirmPin('${safeId}')" ${alreadyConfirmed ? 'disabled' : ''} class="flex-1 ${alreadyConfirmed ? 'bg-macchia text-white cursor-not-allowed' : 'bg-white hover:bg-[#ECE4D3] text-[#1E1B18]'} font-bold text-[10px] py-1 px-2 rounded border border-[#1E1B18]">
                        ${alreadyConfirmed ? '✓ Già confermata' : '👍 Conferma'} (${confirmationCount})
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
    trashGpsRequest++;
    customPickedLatLng = null;
    const zoneEl = document.getElementById('pin-zone');
    if (zoneEl) zoneEl.value = '43.3065,10.5582';
    const statusEl = document.getElementById('trash-location-status');
    if (statusEl) setLocationStatus(statusEl, 'Posizione richiesta', 'Seleziona il punto esatto con il GPS o sulla mappa.');
    const genericStatus = document.getElementById('generic-location-status');
    if (genericStatus) setLocationStatus(genericStatus, 'Posizione richiesta', 'Scegli un punto sulla mappa.');
    toggleTrashReportFields(document.getElementById('pin-type')?.value || 'accident');
    if (mapCallbacks.onOpenModal) mapCallbacks.onOpenModal('modal-new-pin');
}

export function openNewSmokeModal() {
    trashGpsRequest++;
    customPickedLatLng = null;
    const genericStatus = document.getElementById('generic-location-status');
    if (genericStatus) setLocationStatus(genericStatus, 'Posizione richiesta', 'Scegli un punto sulla mappa.');
    const trashStatus = document.getElementById('trash-location-status');
    if (trashStatus) setLocationStatus(trashStatus, 'Posizione richiesta', 'Seleziona il punto esatto con il GPS o sulla mappa.');
    const typeEl = document.getElementById('pin-type');
    const zoneEl = document.getElementById('pin-zone');
    if (typeEl) typeEl.value = 'smoke';
    if (zoneEl) zoneEl.value = '43.3065,10.5582';
    toggleTrashReportFields('smoke');
    if (mapCallbacks.onOpenModal) mapCallbacks.onOpenModal('modal-new-pin');
}

export function toggleTrashReportFields(type) {
    const fields = document.getElementById('trash-report-fields');
    const trashType = document.getElementById('trash-type');
    const genericMapPickButton = document.getElementById('generic-map-pick-button');
    const zoneContainer = document.getElementById('pin-zone-container');
    const titleContainer = document.getElementById('pin-title-container');
    const titleInput = document.getElementById('pin-title');
    const descLabel = document.getElementById('pin-desc-label');
    const descInput = document.getElementById('pin-desc');
    const submitButton = document.querySelector('#form-new-pin button[type="submit"]');
    if (!fields) return;

    const isTrash = type === 'trash';
    if (!isTrash) {
        trashGpsRequest++;
        const status = document.getElementById('trash-location-status');
        if (status?.textContent.includes('Rilevamento in corso')) {
            if (customPickedLatLng && document.getElementById('pin-zone')?.value === 'custom') {
                updateTrashLocationStatus(customPickedLatLng.lat, customPickedLatLng.lng);
            } else {
                setLocationStatus(status, 'Posizione richiesta', 'Seleziona il punto esatto con il GPS o sulla mappa.');
            }
        }
    }
    fields.classList.toggle('hidden', !isTrash);
    if (trashType) trashType.required = isTrash;
    if (genericMapPickButton) genericMapPickButton.classList.toggle('hidden', isTrash);
    if (zoneContainer) zoneContainer.classList.toggle('hidden', isTrash);
    if (titleContainer) titleContainer.classList.toggle('hidden', isTrash);
    if (titleInput) {
        titleInput.required = !isTrash;
        titleInput.disabled = isTrash;
    }
    if (descLabel) descLabel.textContent = isTrash ? 'Descrizione dell’Abbandono' : 'Dettagli Utili per i Compaesani';
    if (descInput) {
        descInput.required = !isTrash;
        if (isTrash) descInput.removeAttribute('minlength');
        else descInput.setAttribute('minlength', '5');
        descInput.placeholder = isTrash
            ? 'Aggiungi dettagli utili (facoltativo)'
            : 'Direzione di marcia, durata stimata, corsia interessata o condizioni...';
    }
    if (submitButton) submitButton.textContent = isTrash ? 'Invia Segnalazione REA' : 'Pubblica sul Radar';
}

export async function handleTrashPhotos(event) {
    const files = Array.from(event.target.files || []);
    const preview = document.getElementById('trash-photo-preview');
    const status = document.getElementById('trash-photo-status');
    if (!files.length) return;

    if (files.length > 3) {
        notify('Puoi aggiungere massimo 3 fotografie.', 'alert');
        event.target.value = '';
        return;
    }

    trashPhotos = [];
    if (preview) preview.innerHTML = '';
    if (status) status.textContent = 'Preparazione delle fotografie in corso...';

    for (const file of files) {
        if (!file.type.startsWith('image/')) {
            notify('Seleziona solo file immagine.', 'alert');
            trashPhotos = [];
            if (status) status.textContent = 'Selezione non valida.';
            event.target.value = '';
            return;
        }
        if (file.size > 12 * 1024 * 1024) {
            notify('Una fotografia supera il limite di 12 MB.', 'alert');
            trashPhotos = [];
            if (status) status.textContent = 'Fotografia troppo grande.';
            event.target.value = '';
            return;
        }
    }

    try {
        for (const file of files) {
            const dataUrl = await compressTrashPhoto(file);
            trashPhotos.push(dataUrl);
        }
        if (preview) {
            preview.innerHTML = trashPhotos.map((photo, index) => `
                <div class="relative aspect-square rounded-lg overflow-hidden border-2 border-ink bg-white">
                    <img src="${photo}" alt="Anteprima rifiuto ${index + 1}" class="w-full h-full object-cover">
                </div>
            `).join('');
        }
        if (status) status.textContent = `${trashPhotos.length} fotografia${trashPhotos.length === 1 ? '' : 'e'} pronta${trashPhotos.length === 1 ? '' : 'e'} per la segnalazione.`;
        notify(`${trashPhotos.length} fotografia${trashPhotos.length === 1 ? '' : 'e'} aggiunta${trashPhotos.length === 1 ? '' : 'e'}.`, 'success');
    } catch (_) {
        trashPhotos = [];
        if (preview) preview.innerHTML = '';
        if (status) status.textContent = 'Impossibile elaborare le fotografie.';
        notify('Una fotografia non è stata letta correttamente.', 'alert');
    }

    if (window.lucide) window.lucide.createIcons();
}

function compressTrashPhoto(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onerror = () => reject(new Error('read_failed'));
        reader.onload = () => {
            const image = new Image();
            image.onerror = () => reject(new Error('decode_failed'));
            image.onload = () => {
                const maxSize = 1280;
                const scale = Math.min(1, maxSize / Math.max(image.width, image.height));
                const canvas = document.createElement('canvas');
                canvas.width = Math.max(1, Math.round(image.width * scale));
                canvas.height = Math.max(1, Math.round(image.height * scale));
                const context = canvas.getContext('2d');
                if (!context) {
                    reject(new Error('canvas_failed'));
                    return;
                }
                context.drawImage(image, 0, 0, canvas.width, canvas.height);
                resolve(canvas.toDataURL('image/jpeg', 0.78));
            };
            image.src = reader.result;
        };
        reader.readAsDataURL(file);
    });
}

export function useTrashGpsLocation() {
    if (!navigator.geolocation) {
        notify('GPS non disponibile su questo dispositivo.', 'alert');
        return;
    }

    const statusEl = document.getElementById('trash-location-status');
    const request = ++trashGpsRequest;
    if (statusEl) setLocationStatus(statusEl, 'Posizione GPS', 'Rilevamento in corso...');

    navigator.geolocation.getCurrentPosition(
        (pos) => {
            if (request !== trashGpsRequest) return;
            customPickedLatLng = {
                lat: pos.coords.latitude,
                lng: pos.coords.longitude
            };
            const zoneEl = document.getElementById('pin-zone');
            if (zoneEl) zoneEl.value = 'custom';
            updateTrashLocationStatus(pos.coords.latitude, pos.coords.longitude);
            notify('Posizione GPS acquisita per la segnalazione REA.', 'success');
        },
        (err) => {
            if (request !== trashGpsRequest) return;
            if (customPickedLatLng && document.getElementById('pin-zone')?.value === 'custom') {
                updateTrashLocationStatus(customPickedLatLng.lat, customPickedLatLng.lng);
            } else if (statusEl) {
                setLocationStatus(statusEl, 'Posizione non acquisita', 'Impossibile rilevare il punto GPS.');
            }
            if (err?.code === 1) {
                notify(getIosStandaloneLocationError(
                    'Permesso GPS negato: abilita la posizione nelle impostazioni.'
                ), 'alert');
            } else if (err?.code === 3) {
                notify(getIosStandaloneLocationError(
                    'Tempo scaduto: riprova all’aperto oppure seleziona il punto sulla mappa.'
                ), 'alert');
            } else {
                notify('Posizione GPS non rilevabile al momento.', 'alert');
            }
        },
        { enableHighAccuracy: true, timeout: 9000, maximumAge: 15000 }
    );
}

if (typeof window !== 'undefined') {
    window.toggleTrashReportFields = toggleTrashReportFields;
    window.useTrashGpsLocation = useTrashGpsLocation;
    window.handleTrashPhotos = handleTrashPhotos;
}

export function cancelNewPinModal() {
    trashGpsRequest++;
    customPickedLatLng = null;
    stopMapPickMode();
    if (mapCallbacks.onCloseModal) mapCallbacks.onCloseModal('modal-new-pin');
}

function setPendingMapPick(latlng) {
    pendingPickedLatLng = latlng;
    if (!mapPickMarker) {
        mapPickMarker = window.L.marker(latlng, {
            draggable: true,
            title: 'Punto selezionato: trascina per spostarlo',
            icon: window.L.divIcon({
                className: 'map-pick-marker',
                html: '<span aria-hidden="true">📍</span>',
                iconSize: [40, 48],
                iconAnchor: [20, 44]
            })
        }).addTo(vcrMap);
        mapPickMarker.on('drag', () => setPendingMapPick(mapPickMarker.getLatLng()));
        mapPickMarker.on('dragend', () => setPendingMapPick(mapPickMarker.getLatLng()));
    } else {
        mapPickMarker.setLatLng(latlng);
    }

    const title = document.getElementById('map-pick-title');
    if (title) title.textContent = '📍 Punto selezionato';
    const status = document.getElementById('map-pick-status');
    if (status) status.textContent = 'Tocca un altro punto oppure trascina il segnaposto.';
    const coordinates = document.getElementById('map-pick-coordinates');
    if (coordinates) {
        coordinates.textContent = `Lat ${latlng.lat.toFixed(6)} · Lng ${latlng.lng.toFixed(6)}`;
        coordinates.hidden = false;
    }
    const confirmButton = document.getElementById('btn-confirm-map-pick');
    if (confirmButton) confirmButton.disabled = false;
}

function stopMapPickMode() {
    isMapPickMode = false;
    document.getElementById('vcr-map')?.classList.remove('map-pick-active');
    document.getElementById('map-area')?.classList.remove('map-pick-mode');
    document.getElementById('map-pick-banner')?.classList.add('hidden');
    const title = document.getElementById('map-pick-title');
    if (title) title.textContent = '📍 Scegli il punto sulla mappa';
    const coordinates = document.getElementById('map-pick-coordinates');
    if (coordinates) coordinates.hidden = true;
    if (mapPickMarker && vcrMap) vcrMap.removeLayer(mapPickMarker);
    mapPickMarker = null;
    pendingPickedLatLng = null;
}

export function enableMapPickMode() {
    if (!vcrMap) {
        notify('Mappa non disponibile: impossibile selezionare un punto.', 'alert');
        return;
    }
    trashGpsRequest++;
    const status = document.getElementById('trash-location-status');
    if (status?.textContent.includes('Rilevamento in corso')) {
        if (customPickedLatLng && document.getElementById('pin-zone')?.value === 'custom') {
            updateTrashLocationStatus(customPickedLatLng.lat, customPickedLatLng.lng);
        } else {
            setLocationStatus(status, 'Posizione richiesta', 'Seleziona il punto esatto con il GPS o sulla mappa.');
        }
    }
    if (mapCallbacks.onCloseModal) mapCallbacks.onCloseModal('modal-new-pin');
    isMapPickMode = true;
    document.getElementById('vcr-map')?.classList.add('map-pick-active');
    document.getElementById('map-area')?.classList.add('map-pick-mode');
    vcrMap.closePopup();
    const banner = document.getElementById('map-pick-banner');
    if (banner) banner.classList.remove('hidden');
    const title = document.getElementById('map-pick-title');
    if (title) title.textContent = '📍 Scegli il punto sulla mappa';
    const pickStatus = document.getElementById('map-pick-status');
    if (pickStatus) pickStatus.textContent = 'Sposta o ingrandisci la mappa, poi tocca il punto desiderato.';
    const coordinates = document.getElementById('map-pick-coordinates');
    if (coordinates) {
        coordinates.textContent = '';
        coordinates.hidden = true;
    }
    const confirmButton = document.getElementById('btn-confirm-map-pick');
    if (confirmButton) confirmButton.disabled = true;
    if (customPickedLatLng && document.getElementById('pin-zone')?.value === 'custom') {
        setPendingMapPick(customPickedLatLng);
        vcrMap.panTo(customPickedLatLng, { animate: false });
    }
}

function setLocationStatus(statusEl, title, detail = '', coordinates = '') {
    if (!statusEl) return;
    statusEl.replaceChildren();

    const titleEl = document.createElement('strong');
    titleEl.className = 'location-status-title';
    titleEl.textContent = title;
    statusEl.appendChild(titleEl);

    if (detail) {
        const detailEl = document.createElement('span');
        detailEl.className = 'location-status-detail';
        detailEl.textContent = detail;
        statusEl.appendChild(detailEl);
    }

    if (coordinates) {
        const coordinatesEl = document.createElement('span');
        coordinatesEl.className = 'location-status-coordinates';
        coordinatesEl.textContent = coordinates;
        statusEl.appendChild(coordinatesEl);
    }
}

export function updateTrashLocationStatus(lat, lng) {
    const statusEl = document.getElementById('trash-location-status');
    if (statusEl) setLocationStatus(
        statusEl,
        'Posizione acquisita',
        'Il punto è stato collegato alla segnalazione.',
        `Lat ${lat.toFixed(6)} · Lng ${lng.toFixed(6)}`
    );
    const genericStatus = document.getElementById('generic-location-status');
    if (genericStatus) setLocationStatus(
        genericStatus,
        'Punto selezionato',
        'Usato per la segnalazione.',
        `Lat ${lat.toFixed(6)} · Lng ${lng.toFixed(6)}`
    );
}

export function cancelMapPickMode() {
    stopMapPickMode();
    if (mapCallbacks.onOpenModal) mapCallbacks.onOpenModal('modal-new-pin');
}

export function confirmMapPickMode() {
    if (!isMapPickMode || !pendingPickedLatLng) return;
    customPickedLatLng = pendingPickedLatLng;
    const zoneEl = document.getElementById('pin-zone');
    if (zoneEl) zoneEl.value = 'custom';
    updateTrashLocationStatus(customPickedLatLng.lat, customPickedLatLng.lng);
    stopMapPickMode();
    if (mapCallbacks.onOpenModal) mapCallbacks.onOpenModal('modal-new-pin');
    notify('Punto selezionato! Completa la segnalazione.', 'info');
}

export function handleCreatePin(e) {
    e.preventDefault();
    const type = document.getElementById('pin-type').value;
    const zoneVal = document.getElementById('pin-zone').value;
    const desc = sanitizeText(document.getElementById('pin-desc').value, 160);
    const trashAddress = type === 'trash'
        ? sanitizeText(document.getElementById('trash-address')?.value, 120)
        : '';
    const trashType = type === 'trash'
        ? sanitizeText(document.getElementById('trash-type')?.value, 60)
        : '';
    const title = type === 'trash'
        ? `Rifiuti abbandonati – ${trashType} – ${trashAddress || 'riferimento non indicato'}`
        : sanitizeText(document.getElementById('pin-title').value, 45);

    if (type !== 'trash' && (title.length < 3 || desc.length < 5)) {
        notify('Inserisci un titolo e una descrizione validi.', 'alert');
        return;
    }
    if (type === 'trash' && !trashType) {
        notify('Seleziona la tipologia dei rifiuti.', 'alert');
        return;
    }
    if (type === 'trash' && (zoneVal !== 'custom' || !customPickedLatLng)) {
        notify('Seleziona la posizione precisa con il GPS o toccando la mappa.', 'alert');
        return;
    }
    if (type === 'trash' && trashPhotos.length === 0) {
        notify('Aggiungi almeno una fotografia della segnalazione.', 'alert');
        return;
    }
    if (zoneVal === 'custom' && !customPickedLatLng) {
        notify('Seleziona prima un punto sulla mappa oppure scegli un luogo.', 'alert');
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
        verifiedCount: 1,
        baseVerifiedCount: 1,
        confirmedBy: [],
        ...(type === 'trash' ? { photos: trashPhotos } : {})
    };

    appState.pins.unshift(newPin);
    saveState();
    trashPhotos = [];
    const photoPreview = document.getElementById('trash-photo-preview');
    const photoStatus = document.getElementById('trash-photo-status');
    if (photoPreview) photoPreview.innerHTML = '';
    if (photoStatus) photoStatus.textContent = 'Aggiungi fino a 3 immagini dell’abbandono e dell’area circostante.';
    trashGpsRequest++;
    customPickedLatLng = null;
    document.getElementById('form-new-pin').reset();
    if (mapCallbacks.onCloseModal) mapCallbacks.onCloseModal('modal-new-pin');
    filterMap('all');
    if (vcrMap) vcrMap.setView([lat, lng], 14, { animate: true });
    notify(
        type === 'trash'
            ? 'Segnalazione REA preparata e pronta per l’invio!'
            : 'Segnalazione pubblicata sul Radar VCR!',
        'success'
    );

    if (type === 'trash') {
        const subject = encodeURIComponent(title);
        const latitude = lat.toFixed(6);
        const longitude = lng.toFixed(6);
        const osmUrl = `https://www.openstreetmap.org/?mlat=${latitude}&mlon=${longitude}#map=18/${latitude}/${longitude}`;
        const mapsUrl = `https://www.google.com/maps?q=${latitude},${longitude}`;
        const body = encodeURIComponent([
            'Segnalazione dalla Val di Cecina Republic',
            '',
            `Titolo: ${title}`,
            `Descrizione: ${desc || 'Non indicata'}`,
            `Indirizzo o punto di riferimento: ${trashAddress || 'Non indicato'}`,
            `Tipologia rifiuto: ${trashType}`,
            `Segnalante: ${appState.user.name} #${appState.user.matricola}`,
            `Coordinate: ${latitude}, ${longitude}`,
            `OpenStreetMap: ${osmUrl}`,
            `Google Maps: ${mapsUrl}`,
            '',
            'Fotografie: allegare una o più immagini dell’abbandono e dell’area circostante direttamente al messaggio email.'
        ].join('\n'));
        window.location.href = `mailto:${REA_REPORT_EMAIL}?subject=${subject}&body=${body}`;
    }
}

export function confirmPin(id) {
    const pin = appState.pins.find((p) => p.id === id);
    if (!pin) return;

    const accountId = appState.activeAccountId || appState.loggedInAccountId || appState.user?.id;
    if (!accountId) {
        notify('Accedi per confermare una segnalazione.', 'alert');
        return;
    }

    if (!Array.isArray(pin.confirmedBy)) pin.confirmedBy = [];
    if (pin.confirmedBy.includes(accountId)) {
        notify('Hai già confermato questa segnalazione.', 'info');
        return;
    }

    if (typeof pin.baseVerifiedCount !== 'number') {
        pin.baseVerifiedCount = Number(pin.verifiedCount) || 0;
        pin.confirmedBy = [];
    }

    pin.confirmedBy.push(accountId);
    pin.verifiedCount = pin.baseVerifiedCount + pin.confirmedBy.length;
    saveState();
    renderMapMarkers();
    notify('Segnalazione confermata ai compaesani!', 'success');
}

export function resolvePin(id) {
    appState.pins = appState.pins.filter((p) => p.id !== id);
    saveState();
    renderMapMarkers();
    notify('Segnale chiuso: sentiero/strada di nuovo libera.', 'info');
}
