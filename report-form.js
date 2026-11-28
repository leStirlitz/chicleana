// Report Form — UI for submitting new trash reports
import { extractGPS } from './gps-extractor.js';
import { uploadPhoto, generatePhotoPath, validatePhoto } from './photo-service.js';
import { createReport, TRASH_TYPES, SEVERITY_LEVELS } from './report-service.js';
import { getCurrentUser } from './auth.js';
import { showToast, showView } from './app.js';

let selectedFile = null;
let gpsCoords = null;
let miniMap = null;
let miniMapMarker = null;
let miniMapInitialized = false;

/**
 * Render the report form into the container.
 */
export function initReportForm() {
    const container = document.getElementById('report-form-container');
    container.innerHTML = `
        <div class="card" style="max-width:500px; margin:16px auto; padding:20px;">
            <h2 style="margin-bottom:16px;">📸 Report Trash</h2>
            <form id="report-form">
                <div class="form-group">
                    <label for="photo-input">Photo (required)</label>
                    <input type="file" id="photo-input" accept="image/jpeg,image/png" capture="environment" style="display:none;">
                    <button type="button" id="photo-btn" class="btn btn-primary btn-block">📷 Take or select photo</button>
                    <div id="photo-preview" style="margin-top:8px; display:none;">
                        <img id="preview-img" style="width:100%; max-height:200px; object-fit:cover; border-radius:6px;" alt="Preview">
                    </div>
                </div>

                <div class="form-group">
                    <label>📍 Ubicación</label>
                    <div id="gps-status" style="font-size:0.85rem; color:var(--text-light); margin-bottom:6px;">Sin ubicación — sube una foto con GPS o usa las opciones de abajo.</div>
                    <div id="gps-fallback-actions" style="display:none; flex-direction:column; gap:8px; margin-top:8px;">
                        <button type="button" id="btn-use-my-location" class="btn" style="background:var(--ocean); color:white; font-size:0.85rem;">📍 Usar mi ubicación actual</button>
                        <p style="margin:0; font-size:0.82rem; color:var(--gray-500); text-align:center;">— o —</p>
                        <p style="margin:0; font-size:0.82rem; color:var(--gray-500);">👆 Toca el mapa de abajo para colocar el pin</p>
                        <div id="rpt-minmap" style="height:200px; border-radius:8px; border:1px solid var(--gray-200); display:none;"></div>
                    </div>
                </div>

                <div class="form-group">
                    <label for="trash-type">Trash Type</label>
                    <select id="trash-type" required>
                        <option value="">Select type...</option>
                        ${TRASH_TYPES.map(t => `<option value="${t}">${formatLabel(t)}</option>`).join('')}
                    </select>
                </div>

                <div class="form-group">
                    <label for="severity">Severity</label>
                    <select id="severity" required>
                        <option value="">Select severity...</option>
                        ${SEVERITY_LEVELS.map(s => `<option value="${s}">${formatSeverity(s)}</option>`).join('')}
                    </select>
                </div>

                <div class="form-group">
                    <label for="description">Description (optional)</label>
                    <textarea id="description" placeholder="Any additional details..."></textarea>
                </div>

                <button type="submit" id="submit-report-btn" class="btn btn-success btn-block">✅ Submit Report</button>
            </form>
        </div>
    `;

    // Photo input
    document.getElementById('photo-btn').addEventListener('click', () => {
        document.getElementById('photo-input').click();
    });

    document.getElementById('photo-input').addEventListener('change', handlePhotoSelected);

    // GPS fallback: current location button
    document.getElementById('btn-use-my-location').addEventListener('click', handleUseMyLocation);

    // Submit
    document.getElementById('report-form').addEventListener('submit', handleSubmit);
}

async function handlePhotoSelected(e) {
    const file = e.target.files[0];
    if (!file) return;

    const validation = validatePhoto(file);
    if (!validation.valid) {
        showToast(validation.error, 'error');
        return;
    }

    selectedFile = file;

    // Show preview
    const reader = new FileReader();
    reader.onload = (ev) => {
        document.getElementById('preview-img').src = ev.target.result;
        document.getElementById('photo-preview').style.display = 'block';
    };
    reader.readAsDataURL(file);

    // Extract GPS
    const coords = await extractGPS(file);
    if (coords) {
        gpsCoords = coords;
        updateGPSDisplay();
        // Show pin on mini-map so user can verify or drag to correct
        if (!miniMapInitialized) initMiniMap();
        setMiniMapPin(coords.lat, coords.lng);
    } else {
        document.getElementById('gps-status').textContent = '⚠️ Sin GPS en la foto.';
        // Show fallback controls; mini-map is initialized lazily on first interaction or when view shown
        document.getElementById('gps-fallback-actions').style.display = 'flex';
    }
}

function initMiniMap() {
    if (miniMapInitialized) return;
    const container = document.getElementById('rpt-minmap');
    if (!container) return;
    // Show containers before initialising (Leaflet requires a visible element)
    container.style.display = 'block';
    document.getElementById('gps-fallback-actions').style.display = 'flex';
    miniMap = L.map('rpt-minmap', {
        center: [36.401, -6.202],
        zoom: 13,
        zoomControl: true,
        attributionControl: false
    });
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19 }).addTo(miniMap);
    miniMap.on('click', (e) => { setMiniMapPin(e.latlng.lat, e.latlng.lng); });
    miniMapInitialized = true;
    setTimeout(() => miniMap.invalidateSize(), 150);
}

function setMiniMapPin(lat, lng) {
    gpsCoords = { lat, lng };
    if (miniMapMarker) {
        miniMapMarker.setLatLng([lat, lng]);
    } else {
        miniMapMarker = L.marker([lat, lng], { draggable: true }).addTo(miniMap);
        miniMapMarker.on('dragend', (e) => {
            const pos = e.target.getLatLng();
            gpsCoords = { lat: pos.lat, lng: pos.lng };
            updateGPSDisplay();
        });
    }
    miniMap.panTo([lat, lng]);
    updateGPSDisplay();
}

function handleUseMyLocation() {
    if (!navigator.geolocation) {
        document.getElementById('gps-status').textContent = '📵 Geolocalización no disponible en este navegador.';
        return;
    }
    document.getElementById('gps-status').textContent = '⏳ Obteniendo ubicación…';
    document.getElementById('btn-use-my-location').disabled = true;
    navigator.geolocation.getCurrentPosition(
        (pos) => {
            const { latitude: lat, longitude: lng } = pos.coords;
            if (!miniMapInitialized) initMiniMap();
            setMiniMapPin(lat, lng);
            document.getElementById('btn-use-my-location').style.display = 'none';
        },
        () => {
            document.getElementById('gps-status').textContent = '📵 Ubicación denegada — toca el mapa para colocar el pin.';
            document.getElementById('btn-use-my-location').disabled = false;
        },
        { timeout: 10000, enableHighAccuracy: true }
    );
}

function updateGPSDisplay() {
    if (gpsCoords) {
        document.getElementById('gps-status').innerHTML =
            `✅ Location: <strong>${gpsCoords.lat.toFixed(5)}, ${gpsCoords.lng.toFixed(5)}</strong>`;
    }
}

async function handleSubmit(e) {
    e.preventDefault();

    const user = getCurrentUser();
    if (!user) {
        showToast('Please log in first.', 'error');
        showView('auth');
        return;
    }

    if (!selectedFile) {
        showToast('Please add a photo.', 'error');
        return;
    }

    if (!gpsCoords) {
        showToast('Please set a location (GPS or manual).', 'error');
        return;
    }

    const trashType = document.getElementById('trash-type').value;
    const severity = document.getElementById('severity').value;
    const description = document.getElementById('description').value;

    if (!trashType || !severity) {
        showToast('Please select trash type and severity.', 'error');
        return;
    }

    const submitBtn = document.getElementById('submit-report-btn');
    submitBtn.disabled = true;
    submitBtn.textContent = '⏳ Uploading...';

    try {
        // Generate unique ID for photo path
        const reportId = Date.now().toString(36) + Math.random().toString(36).slice(2);
        const ext = selectedFile.type === 'image/png' ? 'png' : 'jpg';
        const path = generatePhotoPath('before', reportId, ext);

        // Upload photo
        const photoUrl = await uploadPhoto(selectedFile, path);

        // Create report
        await createReport({
            photoUrl,
            lat: gpsCoords.lat,
            lng: gpsCoords.lng,
            trashType,
            severity,
            description,
            reporterId: user.uid,
            reporterName: user.displayName
        });

        showToast('Report submitted! 🎉', 'success');
        resetForm();
        showView('map');
    } catch (err) {
        showToast(err.message || 'Failed to submit report.', 'error');
    } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = '✅ Submit Report';
    }
}

function resetForm() {
    selectedFile = null;
    gpsCoords = null;
    document.getElementById('report-form').reset();
    document.getElementById('photo-preview').style.display = 'none';
    // Reset mini-map
    if (miniMapMarker && miniMap) {
        miniMap.removeLayer(miniMapMarker);
        miniMapMarker = null;
    }
    if (miniMap) {
        miniMap.remove();
        miniMap = null;
    }
    miniMapInitialized = false;
    const fallback = document.getElementById('gps-fallback-actions');
    if (fallback) fallback.style.display = 'none';
    const minMapEl = document.getElementById('rpt-minmap');
    if (minMapEl) minMapEl.style.display = 'none';
    const gpsEl = document.getElementById('gps-status');
    if (gpsEl) gpsEl.textContent = 'Sin ubicación — sube una foto con GPS o usa las opciones de abajo.';
}

/**
 * Called by app.js whenever the report view becomes active.
 * Triggers lazy mini-map initialization if the fallback controls are already visible.
 */
export function onReportViewShown() {
    const fallback = document.getElementById('gps-fallback-actions');
    if (fallback && fallback.style.display !== 'none' && !miniMapInitialized) {
        initMiniMap();
    }
}

function formatLabel(str) {
    return str.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
}

function formatSeverity(s) {
    const labels = { small: '🟢 Small (fits in bag)', medium: '🟡 Medium (needs boat)', large: '🔴 Large (needs help)' };
    return labels[s] || s;
}
