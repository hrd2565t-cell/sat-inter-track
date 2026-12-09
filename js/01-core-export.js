// Module: js/01-core-export.js — Config, SWR Cache, Thai Date Input, Filters, Searchable Combobox & PDF/Excel Exports
const SCRIPT_URL = 'https://script.google.com/macros/s/AKfycbwSRqOD8z-ulipSSZUJb6DDl01W8lduHA0ugvhr3yiE8_lVQEFylIzaR8uHl6r7-VkzUA/exec';

// ตั้งค่าปีงบประมาณที่ระบบรองรับ (ค่าเริ่มต้น + อัปเดตจาก Master_Config ได้)
const DEFAULT_FISCAL_YEARS = ['2569', '2570', '2571'];
let SUPPORTED_FISCAL_YEARS = [...DEFAULT_FISCAL_YEARS];
const DEFAULT_FORM_PREFIX = 'NSDF-70-01/';
let masterConfigMeta = { lastUpdated: '', updatedBy: '', isCustom: false };

let globalData = [];         
let currentFilteredData = []; 
let finalDataForTable = []; 
let parsedBatchPayloads = []; 

let currentPage = 1;
const itemsPerPage = 10; 

let activeChartFilter = { type: null, label: null };
let currentDataView = 'table';
let tableSort = { key: '', dir: 'asc' };
let staffAssocListExpanded = true;

let opChartInstance = null;
let payChartInstance = null;
let budgetChartInstance = null;
let agencyChartInstance = null;
let monthlyDensityChartInstance = null;
let yearCompareChartInstance = null;

const AUTH_TOKEN_KEY = 'srtd_auth_token';
const CACHED_USER_KEY = 'srtd_cached_user';
const DATA_CACHE_KEY = 'srtd_cached_data_v1';
const DATA_CACHE_MAX_AGE_MS = 24 * 60 * 60 * 1000;
let trashItemsCache = [];
let currentUser = null;
let authToken = sessionStorage.getItem(AUTH_TOKEN_KEY) || localStorage.getItem(AUTH_TOKEN_KEY) || '';
let auditLogsCache = [];
let usersCache = [];

function getActiveAuthStorage() {
    if (sessionStorage.getItem(AUTH_TOKEN_KEY)) return sessionStorage;
    if (localStorage.getItem(AUTH_TOKEN_KEY)) return localStorage;
    return null;
}

function saveAuthSession(token, user, rememberMe = true) {
    authToken = String(token || '').trim();
    currentUser = user || null;
    try {
        const target = rememberMe ? localStorage : sessionStorage;
        const other = rememberMe ? sessionStorage : localStorage;
        other.removeItem(AUTH_TOKEN_KEY);
        other.removeItem(CACHED_USER_KEY);
        if (authToken) target.setItem(AUTH_TOKEN_KEY, authToken);
        if (currentUser) target.setItem(CACHED_USER_KEY, JSON.stringify(currentUser));
    } catch (e) {}
}

function updateCachedUserInActiveStorage(user) {
    currentUser = user || null;
    try {
        const store = getActiveAuthStorage() || localStorage;
        if (currentUser) store.setItem(CACHED_USER_KEY, JSON.stringify(currentUser));
    } catch (e) {}
}

function loadCachedUser() {
    try {
        const raw = sessionStorage.getItem(CACHED_USER_KEY) || localStorage.getItem(CACHED_USER_KEY);
        if (!raw) return null;
        const parsed = JSON.parse(raw);
        return (parsed && parsed.username) ? parsed : null;
    } catch (e) {
        return null;
    }
}

function clearAuthSession() {
    currentUser = null;
    authToken = '';
    try {
        localStorage.removeItem(AUTH_TOKEN_KEY);
        localStorage.removeItem(CACHED_USER_KEY);
        sessionStorage.removeItem(AUTH_TOKEN_KEY);
        sessionStorage.removeItem(CACHED_USER_KEY);
    } catch (e) {}
}

function isLoggedIn() {
    return Boolean(currentUser && authToken);
}

function isAdmin() {
    return Boolean(currentUser && currentUser.role === 'ADMIN');
}

function isExecutive() {
    return Boolean(currentUser && currentUser.role === 'EXECUTIVE');
}

function isStaff() {
    return Boolean(currentUser && currentUser.role === 'STAFF');
}

function canViewTracker() {
    return isAdmin() || isExecutive();
}

function canWriteAnyProject() {
    if (!isLoggedIn()) return false;
    return isAdmin() || isStaff();
}

function canUserEditItem(item) {
    if (!isLoggedIn() || !item) return false;
    if (isAdmin()) return true;
    if (isExecutive()) return false;
    const mainCat = String(item.Main_Category || '').trim();
    const subCat = String(item.Sub_Category || '').trim();
    if (mainCat.includes('การกีฬา')) return Boolean(currentUser.allowSat);
    if (mainCat.includes('สมาคมกีฬา')) {
        return Array.isArray(currentUser.allowedAssociations) && currentUser.allowedAssociations.includes(subCat);
    }
    return false;
}

function getAccessibleData(dataset) {
    const list = Array.isArray(dataset) ? dataset : [];
    if (!currentUser || isAdmin() || isExecutive()) return [...list];
    return list.filter(item => canUserEditItem(item));
}

function handleUnauthorizedResponse(result) {
    if (result && result.status === 'unauthorized') {
        clearAuthSession();
        updateAuthUI();
        applyGlobalFilter();
        openLoginModal();
        showToast('เซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่', true);
        return true;
    }
    return false;
}

function handleConflictResponse(result) {
    if (result && result.status === 'conflict') {
        const msg = result.message || 'ข้อมูลโครงการนี้เพิ่งถูกแก้ไขโดยเจ้าหน้าที่ท่านอื่น';
        if (confirm(`⚠️ พบการแก้ไขซ้ำซ้อน (Conflict)\n\n${msg}\n\nต้องการรีโหลดข้อมูลล่าสุดมาแสดงตอนนี้หรือไม่?`)) {
            closeEditModal();
            loadData(3, true, true, false);
        }
        return true;
    }
    return false;
}

const LEGACY_ASSOC_NAME_MAP = {
    "ราชยานยนต์สมาคมแห่งประเทศไทย ในพระบรมราชูปถัมภ์ สมาคมกีฬา": "ราชยานยนต์สมาคมแห่งประเทศไทย ในพระบรมราชูปถัมภ์",
    "สมาคมกีฬาฟันดาบแห่งประเทศไทย ในพระราชูปถัมภ์ ของสมเด็จพระบรมโอรสาธิราชฯ สยามมกุฏราชกุมาร": "สมาคมกีฬาฟันดาบแห่งประเทศไทย ในพระราชูปถัมภ์ของสมเด็จพระบรมโอรสาธิราชฯ สยามมกุฏราชกุมาร",
    "สมาคมกีฬามวยไทยแห่งประเทศไทย ในพระบรมราชูปถัมภ์": "สมาคมกีฬามวยไทยแห่งประเทศไทย ในพระราชูปถัมภ์",
    "สมาคมกีฬามวยไทยสมัครเล่นแห่งประเทศไทย ในพระราชูปถัมภ์ สมเด็จพระบรมโอรสาธิราชฯ สยามมกุฎราชกุมาร": "สมาคมกีฬามวยไทยแห่งประเทศไทย ในพระราชูปถัมภ์",
    "สมาคมคนพิการทางปัญญาแห่งประเทศไทย": "สมาคมกีฬาคนพิการทางปัญญาแห่งประเทศไทย",
    "สมาคมกีฬาสเปเชียลโอลิมปิคไทยแห่งประเทศไทย": "สมาคมกีฬาสเปเชียลโอลิมปิคแห่งประเทศไทย",
    "สมาคมกีฬาสควอชแห่งประเทศไทย ในพระบรมราชุปถัมภ์": "สมาคมกีฬาสควอชแห่งประเทศไทย ในพระบรมราชูปถัมภ์"
};
let rawLegacyAssocRowCount = 0;

function normalizeAssociationName(val) {
    const clean = String(val ?? '').replace(/\s+/g, ' ').trim();
    if (!clean) return '';
    return Object.prototype.hasOwnProperty.call(LEGACY_ASSOC_NAME_MAP, clean)
        ? LEGACY_ASSOC_NAME_MAP[clean]
        : clean;
}

function countLegacyAssocRowsInRaw(rawList) {
    let cnt = 0;
    (Array.isArray(rawList) ? rawList : []).forEach(item => {
        if (!String(item?.Main_Category || '').includes('สมาคมกีฬา')) return;
        const rawSub = String(item?.Sub_Category ?? '');
        const normSub = normalizeAssociationName(rawSub);
        if (normSub && rawSub !== normSub) cnt++;
    });
    return cnt;
}

function updateLegacyAssocMigrateBanner() {
    const banner = document.getElementById('legacyAssocMigrateBanner');
    const cntEl = document.getElementById('legacyAssocMigrateCount');
    if (!banner) return;
    if (cntEl) cntEl.innerText = rawLegacyAssocRowCount.toLocaleString();
    const show = typeof isAdmin === 'function' && isAdmin() && rawLegacyAssocRowCount > 0;
    banner.classList.toggle('hidden', !show);
}

async function runLegacyAssocMigrationFromUI() {
    if (!isLoggedIn() || !isAdmin()) return;
    if (!confirm(`ยืนยันอัปเดตชื่อสมาคมกีฬา 6 สมาคมเดิม → ชื่อทางการใหม่ใน Google Sheet (Data, Deleted_Projects และสิทธิ์ Users) หรือไม่?\n\nพบรายการที่ใช้ชื่อเดิม: ${rawLegacyAssocRowCount} รายการ`)) return;
    const btn = document.getElementById('btnRunLegacyAssocMigrate');
    const origText = btn ? btn.innerText : '';
    if (btn) {
        if (btn.disabled) return;
        btn.innerText = 'กำลังอัปเดต Google Sheet...';
        btn.disabled = true;
    }
    try {
        const res = await fetchWithRetry(SCRIPT_URL, {
            method: 'POST',
            body: JSON.stringify({ action: 'migrateLegacyAssociationNames', token: authToken }),
            headers: { 'Content-Type': 'text/plain;charset=utf-8' }
        }, 4, 1800, btn);
        if (handleUnauthorizedResponse(res)) return;
        if (res && res.status === 'success') {
            rawLegacyAssocRowCount = 0;
            updateLegacyAssocMigrateBanner();
            showToast(res.message || 'อัปเดตชื่อสมาคมใน Google Sheet เรียบร้อยแล้ว');
            await loadData(2, true, false, false);
        } else {
            alert((res && res.message) || 'อัปเดตชื่อสมาคมไม่สำเร็จ');
        }
    } catch (err) {
        alert('เชื่อมต่อเซิร์ฟเวอร์ไม่สำเร็จ กรุณาลองใหม่');
    } finally {
        if (btn) {
            btn.innerText = origText;
            btn.disabled = false;
        }
    }
}

function normalizeProjectRows(rawList) {
    return (Array.isArray(rawList) ? rawList : []).map(item => {
        const copy = { ...item };
        copy.ID = String(copy.ID || '').trim();
        copy.Main_Category = sanitizeGeneralWord(String(copy.Main_Category || '')).trim();
        const rawSub = sanitizeGeneralWord(String(copy.Sub_Category || '')).trim();
        copy.Sub_Category = copy.Main_Category.includes('สมาคมกีฬา') ? normalizeAssociationName(rawSub) : rawSub;
        copy.Project_Activity = sanitizeGeneralWord(String(copy.Project_Activity || '')).trim();
        copy.Project_Name = sanitizeGeneralWord(String(copy.Project_Name || '')).trim();
        copy.Location = sanitizeGeneralWord(String(copy.Location || '')).trim();
        copy.Project_Level = sanitizeGeneralWord(String(copy.Project_Level || '')).trim();
        copy.Training_Level = sanitizeGeneralWord(String(copy.Training_Level || '')).trim();
        copy.Operation_Status = normalizeOperationStatus(copy.Operation_Status, copy.Main_Category);
        copy.Payment_Status = normalizePaymentStatus(copy.Payment_Status, copy.Main_Category, copy.Operation_Status);
        copy.Updated_By = String(copy.Updated_By || '').trim();
        copy.Last_Updated = String(copy.Last_Updated || '').trim();
        return copy;
    });
}

function saveCachedProjectsData(list, masterCfg = null) {
    try {
        if (!Array.isArray(list) || list.length === 0) return;
        const sanitizedList = list.map(item => {
            if (!item || typeof item !== 'object') return item;
            const { Updated_By, ...rest } = item;
            return rest;
        });
        const cfgToSave = masterCfg || {
            associations: associations,
            coordinatorsMap: COORDINATORS_MAP,
            fiscalYears: SUPPORTED_FISCAL_YEARS,
            lastUpdated: masterConfigMeta.lastUpdated || '',
            updatedBy: masterConfigMeta.updatedBy || ''
        };
        const statusesToSave = (typeof assocYearStatusesMap !== 'undefined' && assocYearStatusesMap && typeof assocYearStatusesMap === 'object') ? assocYearStatusesMap : {};
        localStorage.setItem(DATA_CACHE_KEY, JSON.stringify({ ts: Date.now(), data: sanitizedList, masterConfig: cfgToSave, assocYearStatuses: statusesToSave }));
    } catch (e) {}
}

function loadCachedProjectsData() {
    try {
        const raw = localStorage.getItem(DATA_CACHE_KEY);
        if (!raw) return null;
        const parsed = JSON.parse(raw);
        if (!parsed || !Array.isArray(parsed.data) || parsed.data.length === 0) return null;
        if (parsed.ts && (Date.now() - parsed.ts) > DATA_CACHE_MAX_AGE_MS) return null;
        return parsed;
    } catch (e) {
        return null;
    }
}

function hydrateDataFromCache() {
    const cached = loadCachedProjectsData();
    if (!cached) return false;
    if (cached.masterConfig && typeof applyMasterConfig === 'function') {
        applyMasterConfig(cached.masterConfig, { silent: true });
    }
    if (cached.assocYearStatuses && typeof applyAssocYearStatuses === 'function') {
        applyAssocYearStatuses(cached.assocYearStatuses);
    }
    globalData = normalizeProjectRows(cached.data);
    applyGlobalFilter();
    if (!thailandGeoJson) initMap();
    const elSync = document.getElementById('lastSyncTime');
    if (elSync && cached.ts) {
        const dtStr = new Date(cached.ts).toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit', hour12: false });
        elSync.innerText = `⚡ แสดงข้อมูลล่าสุด (${dtStr} น.) • กำลังซิงก์...`;
    }
    const overlay = document.getElementById('loadingOverlay');
    if (overlay) overlay.classList.add('hidden');
    return true;
}

let toastTimer = null;
let lastLoadPreserveState = false;
let lastLoadShowToast = false;

// ลำดับเดือนตามปีงบประมาณไทย (ต.ค. – ก.ย.)
const FISCAL_MONTH_LABELS = ['ต.ค.', 'พ.ย.', 'ธ.ค.', 'ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.'];

Chart.register(ChartDataLabels);

function sanitizeGeneralWord(val) {
    if (typeof val === 'string' && val.trim() === 'ทั่วไป') return 'ไม่ระบุ';
    return val;
}

function parseSafeNumber(val) {
    const num = Number(String(val ?? 0).replace(/,/g, '').trim());
    return isNaN(num) ? 0 : num;
}

function escapeJsString(str) {
    return String(str || '').replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/"/g, '&quot;');
}

function escapeHtml(str) {
    return String(str || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function sanitizeFileName(str) {
    return String(str || '')
        .replace(/[\\/:*?"<>|]/g, '')
        .replace(/\s+/g, '_')
        .trim()
        .slice(0, 60);
}

function formatDateForInput(val) {
    const s = String(val || '').trim();
    if (!s || s === '-') return '';
    const match = s.match(/^(\d{4}-\d{2}-\d{2})/);
    return match ? match[1] : '';
}

function normalizeDateToAD(val) {
    const s = String(val || '').trim();
    if (!s || s === '-') return s;
    const isoMatch = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
    if (isoMatch) {
        let y = parseInt(isoMatch[1], 10);
        const m = isoMatch[2].padStart(2, '0');
        const d = isoMatch[3].padStart(2, '0');
        if (y >= 2400 && y <= 2700) y -= 543;
        return `${y}-${m}-${d}`;
    }
    const slashMatch = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
    if (slashMatch) {
        let y = parseInt(slashMatch[3], 10);
        const m = slashMatch[2].padStart(2, '0');
        const d = slashMatch[1].padStart(2, '0');
        if (y >= 2400 && y <= 2700) y -= 543;
        return `${y}-${m}-${d}`;
    }
    return s;
}

const THAI_SHORT_MONTHS = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];

function formatIsoToThaiShort(val) {
    const s = String(val || '').trim();
    if (!s || s === '-') return '-';
    const iso = normalizeDateToAD(formatDateForInput(s) || s);
    const m = String(iso).match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!m) return s;
    const yAD = parseInt(m[1], 10);
    const mo = parseInt(m[2], 10);
    const d = parseInt(m[3], 10);
    if (!yAD || mo < 1 || mo > 12 || d < 1 || d > 31) return s;
    const yBE = yAD >= 2400 ? yAD : (yAD + 543);
    return `${d} ${THAI_SHORT_MONTHS[mo - 1]} ${yBE}`;
}

function formatIsoToThaiSlash(val) {
    const s = String(val || '').trim();
    if (!s || s === '-') return '';
    const iso = normalizeDateToAD(formatDateForInput(s) || s);
    const m = String(iso).match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!m) return '';
    const yAD = parseInt(m[1], 10);
    const yBE = yAD >= 2400 ? yAD : (yAD + 543);
    return `${m[3]}/${m[2]}/${yBE}`;
}

function parseThaiOrAdDateInput(rawStr) {
    const s = String(rawStr || '').trim();
    if (!s || s === '-') return { ok: true, empty: true, iso: '' };

    let d, m, yInput;
    const dmySep = s.match(/^(\d{1,2})[\/\-\.](\d{1,2})[\/\-\.](\d{4})$/);
    const dmyCompact = s.match(/^(\d{2})(\d{2})(\d{4})$/);
    const isoPat = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);

    if (dmySep) {
        d = parseInt(dmySep[1], 10);
        m = parseInt(dmySep[2], 10);
        yInput = parseInt(dmySep[3], 10);
    } else if (dmyCompact) {
        d = parseInt(dmyCompact[1], 10);
        m = parseInt(dmyCompact[2], 10);
        yInput = parseInt(dmyCompact[3], 10);
    } else if (isoPat) {
        yInput = parseInt(isoPat[1], 10);
        m = parseInt(isoPat[2], 10);
        d = parseInt(isoPat[3], 10);
    } else {
        return { ok: false, error: 'รูปแบบไม่ถูกต้อง (พิมพ์ วว/ดด/พ.ศ. เช่น 19/03/2570)' };
    }

    let wasAD = false;
    let yAD = yInput;
    if (yInput >= 2400 && yInput <= 2700) {
        yAD = yInput - 543;
    } else if (yInput >= 1950 && yInput <= 2399) {
        yAD = yInput;
        wasAD = true;
    } else {
        return { ok: false, error: 'ปีต้องเป็น พ.ศ. (เช่น 2569–2575) หรือ ค.ศ. (เช่น 2026–2032)' };
    }

    if (m < 1 || m > 12 || d < 1 || d > 31) {
        return { ok: false, error: 'วันที่หรือเดือนไม่ถูกต้อง' };
    }
    const dt = new Date(yAD, m - 1, d);
    if (dt.getFullYear() !== yAD || dt.getMonth() !== (m - 1) || dt.getDate() !== d) {
        return { ok: false, error: `ไม่มีวันที่ ${d} ในเดือนที่เลือกตามปฏิทินจริง` };
    }

    const mmStr = String(m).padStart(2, '0');
    const ddStr = String(d).padStart(2, '0');
    const iso = `${yAD}-${mmStr}-${ddStr}`;
    const yBE = yAD + 543;
    const fy = m >= 10 ? (yAD + 544) : (yAD + 543);
    return {
        ok: true,
        empty: false,
        iso,
        thaiSlash: `${ddStr}/${mmStr}/${yBE}`,
        thaiShort: `${d} ${THAI_SHORT_MONTHS[m - 1]} ${yBE}`,
        wasAD,
        fy
    };
}

function autoFormatThaiDateTyping(inputEl, isDeleting = false) {
    if (!inputEl || isDeleting) return;
    const raw = String(inputEl.value || '');
    if (raw.includes('-') && /^\d{4}-/.test(raw)) return;
    const digits = raw.replace(/\D/g, '').slice(0, 8);
    let formatted = digits;
    if (digits.length > 4) {
        formatted = `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`;
    } else if (digits.length > 2) {
        formatted = `${digits.slice(0, 2)}/${digits.slice(2)}`;
    }
    if (formatted !== raw) {
        inputEl.value = formatted;
    }
}

const THAI_DATE_PAIRS = [
    { isoId: 'startDate', thaiId: 'startDateThai', hintId: 'startDateThaiHint', required: true },
    { isoId: 'endDate', thaiId: 'endDateThai', hintId: 'endDateThaiHint', required: true },
    { isoId: 'editStartDate', thaiId: 'editStartDateThai', hintId: 'editStartDateThaiHint', required: false },
    { isoId: 'editEndDate', thaiId: 'editEndDateThai', hintId: 'editEndDateThaiHint', required: false }
];

function updateThaiDateHint(isoId, parseResult) {
    const pair = THAI_DATE_PAIRS.find(p => p.isoId === isoId);
    if (!pair) return;
    const hintEl = document.getElementById(pair.hintId);
    if (!hintEl) return;

    if (!parseResult || parseResult.empty) {
        hintEl.className = 'text-[11px] mt-1 text-gray-500 min-h-[16px]';
        hintEl.innerText = 'ตัวอย่าง: 19/03/2570 (หรือกด 📅 เลือกจากปฏิทิน)';
        return;
    }
    if (!parseResult.ok) {
        hintEl.className = 'text-[11px] mt-1 text-rose-600 font-semibold min-h-[16px]';
        hintEl.innerText = `❌ ${parseResult.error}`;
        return;
    }
    hintEl.className = 'text-[11px] mt-1 text-emerald-700 font-semibold min-h-[16px]';
    hintEl.innerText = `🗓️ ${parseResult.thaiShort} (ปีงบ ${parseResult.fy})${parseResult.wasAD ? ' • แปลง ค.ศ.→พ.ศ. ให้แล้ว' : ''}`;
}

function setDateFieldValue(isoId, isoVal) {
    const pair = THAI_DATE_PAIRS.find(p => p.isoId === isoId);
    const isoEl = document.getElementById(isoId);
    const cleanIso = formatDateForInput(normalizeDateToAD(isoVal));
    if (isoEl) isoEl.value = cleanIso;
    if (!pair) return;
    const thaiEl = document.getElementById(pair.thaiId);
    if (thaiEl) {
        thaiEl.value = formatIsoToThaiSlash(cleanIso);
        thaiEl.setCustomValidity('');
        thaiEl.classList.remove('border-rose-400', 'bg-rose-50/40');
    }
    const parsed = cleanIso ? parseThaiOrAdDateInput(cleanIso) : { ok: true, empty: true, iso: '' };
    updateThaiDateHint(isoId, parsed);
}

function syncThaiDateFromText(isoId, reformatOnBlur = false) {
    const pair = THAI_DATE_PAIRS.find(p => p.isoId === isoId);
    if (!pair) return { ok: true, empty: true, iso: '' };
    const isoEl = document.getElementById(isoId);
    const thaiEl = document.getElementById(pair.thaiId);
    if (!isoEl || !thaiEl) return { ok: true, empty: true, iso: '' };

    const raw = String(thaiEl.value || '').trim();
    if (!raw) {
        isoEl.value = '';
        thaiEl.setCustomValidity('');
        thaiEl.classList.remove('border-rose-400', 'bg-rose-50/40');
        updateThaiDateHint(isoId, { ok: true, empty: true, iso: '' });
        if (isoId === 'startDate' && typeof updateFormFyMismatchHint === 'function') updateFormFyMismatchHint();
        if (isoId === 'editStartDate' && typeof updateEditFyMismatchHint === 'function') updateEditFyMismatchHint();
        return { ok: true, empty: true, iso: '' };
    }

    const res = parseThaiOrAdDateInput(raw);
    if (res.ok) {
        isoEl.value = res.iso;
        thaiEl.setCustomValidity('');
        thaiEl.classList.remove('border-rose-400', 'bg-rose-50/40');
        if (reformatOnBlur || res.wasAD) {
            thaiEl.value = res.thaiSlash;
        }
        updateThaiDateHint(isoId, res);
    } else {
        const isPartial = !reformatOnBlur && raw.length < 10 && /^[\d\/\-\.]+$/.test(raw);
        if (isPartial) {
            isoEl.value = '';
            thaiEl.setCustomValidity('กรุณากรอกวันที่ พ.ศ. ให้ครบ 8 หลัก (เช่น 19/03/2570)');
            updateThaiDateHint(isoId, { ok: true, empty: true, iso: '' });
        } else {
            isoEl.value = '';
            thaiEl.setCustomValidity(res.error || 'วันที่ไม่ถูกต้อง');
            thaiEl.classList.add('border-rose-400', 'bg-rose-50/40');
            updateThaiDateHint(isoId, res);
        }
    }
    if (isoId === 'startDate' && typeof updateFormFyMismatchHint === 'function') updateFormFyMismatchHint();
    if (isoId === 'editStartDate' && typeof updateEditFyMismatchHint === 'function') updateEditFyMismatchHint();
    return res;
}

function syncAllThaiDateDisplays() {
    THAI_DATE_PAIRS.forEach(pair => {
        const isoEl = document.getElementById(pair.isoId);
        setDateFieldValue(pair.isoId, isoEl ? isoEl.value : '');
    });
}

function initThaiDatePickers() {
    THAI_DATE_PAIRS.forEach(pair => {
        const isoEl = document.getElementById(pair.isoId);
        const thaiEl = document.getElementById(pair.thaiId);
        if (!isoEl || !thaiEl || thaiEl.dataset.boundThaiPicker === '1') return;
        thaiEl.dataset.boundThaiPicker = '1';

        thaiEl.addEventListener('input', (e) => {
            const isDeleting = e && typeof e.inputType === 'string' && e.inputType.startsWith('delete');
            autoFormatThaiDateTyping(thaiEl, isDeleting);
            syncThaiDateFromText(pair.isoId, false);
        });
        thaiEl.addEventListener('blur', () => {
            syncThaiDateFromText(pair.isoId, true);
        });
        isoEl.addEventListener('change', () => {
            setDateFieldValue(pair.isoId, isoEl.value);
            if (pair.isoId === 'startDate' && typeof updateFormFyMismatchHint === 'function') updateFormFyMismatchHint();
            if (pair.isoId === 'editStartDate' && typeof updateEditFyMismatchHint === 'function') updateEditFyMismatchHint();
            if ((pair.isoId === 'startDate' || pair.isoId === 'endDate') && typeof scheduleFormDraftSave === 'function') {
                scheduleFormDraftSave();
            }
        });
    });
    syncAllThaiDateDisplays();
}
initThaiDatePickers();

// แปลงวันที่แบบ Local Time ป้องกันปัญหาคลาดเคลื่อนจาก Timezone
function parseDateSafe(dateStr) {
    const s = String(dateStr || '').trim();
    if (!s || s === '-') return null;
    const m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (m) return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
    const d = new Date(s);
    return isNaN(d.getTime()) ? null : d;
}

// จำแนกปีงบประมาณจากรหัส ID (NSDF-69- / NSDF-70- / NSDF-71-) พร้อมสำรองจากวันที่เริ่มต้น
function getFiscalYear(item) {
    const idStr = String(item.ID || '').trim();
    const match = idStr.match(/NSDF\s*-\s*(\d{2})\s*-/i);
    if (match) {
        return '25' + match[1];
    }
    const dt = parseDateSafe(item.Start_Date);
    if (dt) {
        const fy = dt.getMonth() >= 9 ? dt.getFullYear() + 544 : dt.getFullYear() + 543;
        return String(fy);
    }
    return '';
}

function getFiscalYearBadgeHtml(item) {
    const fy = getFiscalYear(item);
    if (fy === '2571') {
        return `<span class="inline-block px-1.5 py-0.5 text-[10px] font-sans font-bold rounded bg-teal-100 text-teal-700">ปี 71</span>`;
    }
    if (fy === '2570') {
        return `<span class="inline-block px-1.5 py-0.5 text-[10px] font-sans font-bold rounded bg-indigo-100 text-indigo-700">ปี 70</span>`;
    }
    if (fy === '2569') {
        return `<span class="inline-block px-1.5 py-0.5 text-[10px] font-sans font-bold rounded bg-slate-100 text-slate-600">ปี 69</span>`;
    }
    if (fy && Number(fy) >= 2572) {
        return `<span class="inline-block px-1.5 py-0.5 text-[10px] font-sans font-bold rounded bg-cyan-100 text-cyan-800">ปี ${fy.slice(-2)}</span>`;
    }
    return fy ? `<span class="inline-block px-1.5 py-0.5 text-[10px] font-sans font-bold rounded bg-gray-100 text-gray-600">ปี ${fy.slice(-2)}</span>` : '';
}

function normalizeProjectLevel(val) {
    const s = String(val || '').trim();
    if (!s || s === '-') return '';
    if (s.includes('นานาชาติ')) return 'ระดับนานาชาติ';
    if (s.includes('ระดับชาติ') || s === 'ชาติ') return 'ระดับชาติ';
    if (s.includes('อื่น') || /^other$/i.test(s)) return 'อื่นๆ';
    return '';
}

function getEffectiveProjectLevel(item) {
    const explicit = normalizeProjectLevel(item.Project_Level);
    if (explicit) return { level: explicit, source: 'manual' };
    const combined = `${item.Project_Name || ''} ${item.Sub_Category || ''} ${item.Project_Activity || ''}`;
    if (combined.includes('นานาชาติ')) return { level: 'ระดับนานาชาติ', source: 'auto' };
    if (combined.includes('ระดับชาติ')) return { level: 'ระดับชาติ', source: 'auto' };
    return { level: '', source: 'none' };
}

function getProjectLevelBadgeHtml(item) {
    const { level, source } = getEffectiveProjectLevel(item);
    const titleAttr = source === 'auto'
        ? ' title="จำแนกอัตโนมัติจากชื่อโครงการ"'
        : source === 'manual'
            ? ' title="ระดับโครงการที่บันทึกไว้ในระบบ"'
            : '';
    if (level === 'ระดับนานาชาติ') {
        return `<span${titleAttr} class="inline-block px-1.5 py-0.5 text-[10px] font-sans font-bold rounded bg-sky-100 text-sky-700 border border-sky-200">🌍 ระดับนานาชาติ${source === 'auto' ? ' ✨' : ''}</span>`;
    }
    if (level === 'ระดับชาติ') {
        return `<span${titleAttr} class="inline-block px-1.5 py-0.5 text-[10px] font-sans font-bold rounded bg-rose-100 text-rose-700 border border-rose-200">🇹🇭 ระดับชาติ${source === 'auto' ? ' ✨' : ''}</span>`;
    }
    if (level === 'อื่นๆ') {
        return `<span${titleAttr} class="inline-block px-1.5 py-0.5 text-[10px] font-sans font-bold rounded bg-slate-100 text-slate-700 border border-slate-200">⚪ อื่นๆ</span>`;
    }
    return '';
}

function normalizeTrainingLevel(val) {
    const s = String(val || '').replace(/\s+/g, ' ').trim();
    if (!s || s === '-') return '';
    if (/^l3$|^lv\.?\s*3$|^level\s*(?:3|iii)$|^ระดับ\s*l?3$|^ระดับสูง$/i.test(s)) return 'L3';
    if (/^l2$|^lv\.?\s*2$|^level\s*(?:2|ii)$|^ระดับ\s*l?2$|^ระดับกลาง$/i.test(s)) return 'L2';
    if (/^l1$|^lv\.?\s*1$|^level\s*(?:1|i)$|^ระดับ\s*l?1$|^ระดับพื้นฐาน$|^พื้นฐาน$|^ขั้นต้น$|^ระดับต้น$/i.test(s)) return 'L1';
    if (/^อื่น\s*ๆ(?:\s*\/\s*ผู้บริหาร)?$|^ระดับอื่น\s*ๆ$|^ผู้บริหาร$/i.test(s)) return 'อื่นๆ';
    return '';
}

function autoDetectTrainingLevelFromText(text, activity = '') {
    const s = String(text || '').trim();
    const act = String(activity || '').trim();
    if (!s && !act) return '';
    if (/\bl3\b|\blv\.?\s*3\b|level\s*(?:3\b|iii\b)|\bliii\b|(?:ระดับ|ขั้น|ชั้น)(?:ที่)?\s*3(?!\d)|ระดับสูง|ขั้นสูง|ชั้นสูง|license\s*a\b|\ba[\s-]*license\b|\bpro[\s-]*license\b|3\s*ดาว|\b3[\s-]*star\b|\bgrade\s*a\b/i.test(s)) {
        return 'L3';
    }
    if (/\bl2\b|\blv\.?\s*2\b|level\s*(?:2\b|ii\b)|\blii\b|(?:ระดับ|ขั้น|ชั้น)(?:ที่)?\s*2(?!\d)|ระดับกลาง|ขั้นกลาง|ชั้นกลาง|license\s*b\b|\bb[\s-]*license\b|2\s*ดาว|\b2[\s-]*star\b|\bgrade\s*b\b/i.test(s)) {
        return 'L2';
    }
    if (/\bl1\b|\blv\.?\s*1\b|level\s*(?:1\b|i\b)(?!\s*[iv])|(?:ระดับ|ขั้น|ชั้น)(?:ที่)?\s*1(?!\d)|ระดับพื้นฐาน|พื้นฐาน|ขั้นต้น|ระดับต้น|ชั้นต้น|เบื้องต้น|license\s*c\b|\bc[\s-]*license\b|\bt[\s-]*license\b|\bg[\s-]*license\b|1\s*ดาว|\b1[\s-]*star\b|\bintroductory\b|\bbeginner\b|\bfoundation\b/i.test(s)) {
        return 'L1';
    }
    if (act === 'ส่งไปต่างประเทศ' || /ผู้บริหาร|บริหารจัดการ|ธรรมาภิบาล|ผู้นำกีฬา|toecs|olympic\s*academy|\bioa\b|สัมมนา|seminar|refresh(?:er)?|รีเฟรช|ทบทวน|ฟื้นฟู|นักจัดระดับ|classifier|วิทยาศาสตร์การกีฬา|\bworld\b/i.test(s)) {
        return 'อื่นๆ';
    }
    return '';
}

function getEffectiveTrainingLevel(item) {
    const explicit = normalizeTrainingLevel(item.Training_Level);
    if (explicit) return { level: explicit, source: 'manual' };
    const combined = `${item.Project_Name || ''} ${item.Sub_Category || ''} ${item.Project_Activity || ''}`;
    const detected = autoDetectTrainingLevelFromText(combined, item.Project_Activity);
    if (detected) return { level: detected, source: 'auto' };
    return { level: 'unassigned', source: 'none' };
}

function getTrainingLevelDisplayLabel(level) {
    if (level === 'L1') return 'L1 พื้นฐาน';
    if (level === 'L2') return 'L2 กลาง';
    if (level === 'L3') return 'L3 สูง';
    if (level === 'อื่นๆ') return 'อื่นๆ';
    return 'รอระบุระดับ';
}

function getTrainingLevelBadgeHtml(item) {
    const { level, source } = getEffectiveTrainingLevel(item);
    const titleAttr = source === 'auto'
        ? ' title="จัดกลุ่มอัตโนมัติจากชื่อหลักสูตร/โครงการ"'
        : source === 'manual'
            ? ' title="ระดับหลักสูตรที่บันทึกไว้ในระบบ"'
            : ' title="ยังไม่สามารถจัดกลุ่มอัตโนมัติได้ กรุณาระบุระดับ"';

    if (level === 'L1') {
        return `<span${titleAttr} class="inline-block px-1.5 py-0.5 text-[10px] font-sans font-bold rounded bg-emerald-100 text-emerald-700 border border-emerald-200">L1 พื้นฐาน${source === 'auto' ? ' ✨' : ''}</span>`;
    }
    if (level === 'L2') {
        return `<span${titleAttr} class="inline-block px-1.5 py-0.5 text-[10px] font-sans font-bold rounded bg-amber-100 text-amber-800 border border-amber-200">L2 กลาง${source === 'auto' ? ' ✨' : ''}</span>`;
    }
    if (level === 'L3') {
        return `<span${titleAttr} class="inline-block px-1.5 py-0.5 text-[10px] font-sans font-bold rounded bg-purple-100 text-purple-700 border border-purple-200">L3 สูง${source === 'auto' ? ' ✨' : ''}</span>`;
    }
    if (level === 'อื่นๆ') {
        return `<span${titleAttr} class="inline-block px-1.5 py-0.5 text-[10px] font-sans font-bold rounded bg-slate-100 text-slate-700 border border-slate-200">อื่นๆ${source === 'auto' ? ' ✨' : ''}</span>`;
    }
    return `<span${titleAttr} class="inline-block px-1.5 py-0.5 text-[10px] font-sans font-bold rounded bg-rose-100 text-rose-700 border border-rose-200">⚠️ รอระบุระดับ</span>`;
}

function setTrainingLevelHint(hintId, type, text) {
    const hintEl = document.getElementById(hintId);
    if (!hintEl) return;
    if (!text) {
        hintEl.classList.add('hidden');
        hintEl.innerText = '';
        return;
    }
    hintEl.className = `text-xs mt-1 ${type === 'auto' ? 'text-emerald-600' : 'text-amber-600'}`;
    hintEl.innerText = text;
}

function applyTrainingLevelAutoSuggest(subCatId, projNameId, selectId, hintId) {
    const selectEl = document.getElementById(selectId);
    if (!selectEl || selectEl.dataset.manual === '1') return;
    const subVal = (document.getElementById(subCatId) || {}).value || '';
    const nameVal = (document.getElementById(projNameId) || {}).value || '';
    const detected = autoDetectTrainingLevelFromText(`${nameVal} ${subVal}`);
    if (detected) {
        selectEl.value = detected;
        setTrainingLevelHint(hintId, 'auto', `✨ ระบบแนะนำระดับ ${detected} อัตโนมัติ (เปลี่ยนเองได้)`);
    } else if (!selectEl.value) {
        setTrainingLevelHint(hintId, 'warn', '⚠️ จัดกลุ่มอัตโนมัติไม่ได้ กรุณาเลือกระดับหลักสูตรเอง');
    } else {
        setTrainingLevelHint(hintId, '', '');
    }
}

function formatActivityForSave(activityVal, detailVal) {
    const act = sanitizeGeneralWord(String(activityVal || '').trim());
    const detail = sanitizeGeneralWord(String(detailVal || '').trim());
    if (!act) return '-';
    if (act === 'บุคลากรกีฬาเฉพาะทาง') {
        return detail ? `บุคลากรกีฬาเฉพาะทาง (${detail})` : 'บุคลากรกีฬาเฉพาะทาง';
    }
    return act;
}

function parseActivityForForm(storedVal) {
    const raw = String(storedVal || '').trim();
    if (!raw || raw === '-') return { activity: '', detail: '' };
    if (raw.startsWith('บุคลากรกีฬาเฉพาะทาง')) {
        const match = raw.match(/^บุคลากรกีฬาเฉพาะทาง\s*\((.+)\)$/);
        return {
            activity: 'บุคลากรกีฬาเฉพาะทาง',
            detail: match ? match[1].trim() : ''
        };
    }
    return { activity: raw, detail: '' };
}

function toggleSpecialistDetail(selectId, divId, inputId, clearOnHide = false) {
    const selectEl = document.getElementById(selectId);
    const divEl = document.getElementById(divId);
    const inputEl = document.getElementById(inputId);
    if (!selectEl || !divEl || !inputEl) return;
    const isSpecialist = selectEl.value === 'บุคลากรกีฬาเฉพาะทาง';
    divEl.classList.toggle('hidden', !isSpecialist);
    inputEl.required = isSpecialist;
    if (!isSpecialist && clearOnHide) inputEl.value = '';
}

function getFiscalMonthIndex(calendarMonth) {
    return (calendarMonth + 3) % 12; // ต.ค.(9)->0, พ.ย.(10)->1, ธ.ค.(11)->2, ม.ค.(0)->3 ... ก.ย.(8)->11
}

function getYearFilteredData(dataset) {
    const scoped = getAccessibleData(dataset);
    const yearFilter = document.getElementById('globalFilterYear').value;
    if (!yearFilter) return [...scoped];
    return scoped.filter(item => getFiscalYear(item) === yearFilter);
}

function updateDashboardHeaderTitle() {
    const yearFilter = document.getElementById('globalFilterYear').value;
    const categoryFilter = document.getElementById('globalFilterCategory').value;
    const coordFilter = (document.getElementById('globalFilterCoordinator') || {}).value || '';
    const yearText = yearFilter ? `ประจำปีงบประมาณ พ.ศ. ${yearFilter}` : '(ทุกปีงบประมาณ)';
    const agencyText = categoryFilter === 'กกท.' ? ' (กกท.)' : categoryFilter === 'สมาคมกีฬา' ? ' (สมาคมกีฬาฯ)' : '';
    const coordDisplay = coordFilter === UNASSIGNED_COORD_KEY ? 'ยังไม่ระบุผู้ประสานงาน' : coordFilter;
    const coordText = coordDisplay ? ` • ${coordDisplay}` : '';
    document.getElementById('dashboard-title').innerHTML = `📊 สรุปภาพรวม SRTD${agencyText}${coordText} ${yearText}`;

    const shortYearText = yearFilter ? `ปีงบประมาณ พ.ศ. ${yearFilter}` : 'ทุกปีงบประมาณ';
    document.querySelectorAll('.analytics-year-label').forEach(el => {
        el.innerText = shortYearText;
    });
}

function updateLastSyncTimestamp() {
    const el = document.getElementById('lastSyncTime');
    if (!el) return;
    const now = new Date();
    const dateStr = now.toLocaleDateString('th-TH', { day: '2-digit', month: 'short', year: '2-digit' });
    const timeStr = now.toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false });
    el.innerText = `🕒 อัปเดตล่าสุด: ${dateStr} เวลา ${timeStr} น.`;
}

function manualRefreshData() {
    if (typeof checkForPwaUpdate === 'function') checkForPwaUpdate(true);
    loadData(3, true, true);
}

function showToast(message, isError = false) {
    const toast = document.getElementById('toastNotification');
    const content = document.getElementById('toastContent');
    const msgEl = document.getElementById('toastMessage');
    if (!toast || !content || !msgEl) return;

    if (toastTimer) clearTimeout(toastTimer);
    content.className = `${isError ? 'bg-red-600' : 'bg-emerald-600'} text-white px-5 py-3 rounded-xl shadow-xl font-medium text-sm flex items-center gap-2`;
    content.firstElementChild.innerText = isError ? '⚠️' : '✅';
    msgEl.innerText = message;

    toast.classList.remove('hidden');
    setTimeout(() => {
        toast.classList.remove('translate-y-4', 'opacity-0');
    }, 10);

    toastTimer = setTimeout(() => {
        toast.classList.add('translate-y-4', 'opacity-0');
        setTimeout(() => toast.classList.add('hidden'), 300);
    }, 2800);
}

function getPaymentBadgeClass(status) {
    const s = String(status || '').trim();
    if (s === 'โอนเงินแล้ว') return 'bg-emerald-100 text-emerald-700 font-bold';
    if (s === 'ส่งเงินคืน') return 'bg-purple-100 text-purple-700 font-bold';
    if (s === 'ไม่มีการเบิกจ่าย') return 'bg-gray-100 text-gray-500 border border-gray-200 font-medium';
    if (s === 'ส่งเบิกจ่าย') return 'bg-sky-100 text-sky-700 font-semibold';
    if (s === 'อยู่ระหว่างดำเนินงาน') return 'bg-slate-100 text-slate-700 font-medium';
    return 'bg-amber-100 text-amber-800 font-medium';
}

function getOperationBadgeClass(status) {
    const s = String(status || '').trim();
    if (s === 'ดำเนินงานเสร็จสิ้น') return 'bg-green-100 text-green-700 font-medium';
    if (s === 'ยกเลิก') return 'bg-red-100 text-red-700 font-bold';
    if (s === NOT_SUBMITTED_OP_STATUS) return 'bg-rose-100 text-rose-800 border border-rose-200 font-semibold';
    if (s === 'ตรวจคำขอ (โดยกองทุน)') return 'bg-sky-100 text-sky-700';
    if (s === 'ตรวจคำขอ (โดยผจก.)') return 'bg-indigo-100 text-indigo-700';
    if (s === 'ส่งกลับเพื่อปรับปรุง (โดยผจก.)') return 'bg-orange-100 text-orange-700 font-bold';
    if (s === 'เสร็จสิ้นการพิจารณา (MOU แล้ว)') return 'bg-teal-100 text-teal-700 font-medium';
    return 'bg-yellow-100 text-yellow-800';
}

// 🌟 ตัวกรองสมาคมกีฬา / หลักสูตร กกท. แบบพิมพ์ค้นหาได้ (Searchable Combobox) 🌟
let subCategoryOptionsData = [];
let subCategoryIsSatMode = false;

function populateSubCategoryFilter(preserveSelection = true) {
    const hiddenEl = document.getElementById('subCategoryFilter');
    const searchEl = document.getElementById('subCategorySearchInput');
    const clearBtn = document.getElementById('btnClearSubCombo');
    if (!hiddenEl || !searchEl) return;

    const prevVal = preserveSelection ? hiddenEl.value : '';
    const categoryFilter = document.getElementById('globalFilterCategory').value;
    subCategoryIsSatMode = (categoryFilter === 'กกท.');

    const sourceItems = subCategoryIsSatMode
        ? currentFilteredData.filter(i => (i.Main_Category || '').includes('การกีฬา'))
        : currentFilteredData.filter(i => (i.Main_Category || '').includes('สมาคมกีฬา'));

    const countMap = {};
    if (!subCategoryIsSatMode && currentUser && currentUser.role === 'STAFF' && Array.isArray(currentUser.allowedAssociations)) {
        currentUser.allowedAssociations.forEach(assoc => {
            const cleanAssoc = String(assoc || '').trim();
            if (cleanAssoc) countMap[cleanAssoc] = 0;
        });
    }
    sourceItems.forEach(item => {
        const name = String(item.Sub_Category || '').trim();
        if (!name || name === '-') return;
        countMap[name] = (countMap[name] || 0) + 1;
    });

    const sortedNames = Object.keys(countMap).sort((a, b) => a.localeCompare(b, 'th'));
    subCategoryOptionsData = sortedNames.map(name => ({ name, count: countMap[name] }));

    searchEl.placeholder = subCategoryIsSatMode
        ? `📚 ค้นหาหรือเลือกหลักสูตร กกท. (${sortedNames.length})`
        : `🏅 ค้นหาหรือเลือกสมาคมกีฬา (${sortedNames.length})`;

    if (prevVal && Object.prototype.hasOwnProperty.call(countMap, prevVal)) {
        hiddenEl.value = prevVal;
        searchEl.value = prevVal;
        if (clearBtn) clearBtn.classList.remove('hidden');
    } else {
        hiddenEl.value = '';
        searchEl.value = '';
        if (clearBtn) clearBtn.classList.add('hidden');
    }
    renderSubCategoryDropdown('');
}

function renderSubCategoryDropdown(searchText = '') {
    const listEl = document.getElementById('subCategoryDropdownList');
    const hiddenEl = document.getElementById('subCategoryFilter');
    if (!listEl || !hiddenEl) return;

    const currentVal = hiddenEl.value;
    const query = String(searchText || '').trim().toLowerCase();
    const filtered = query
        ? subCategoryOptionsData.filter(opt => opt.name.toLowerCase().includes(query))
        : subCategoryOptionsData;

    const allLabel = subCategoryIsSatMode
        ? `📚 หลักสูตร กกท. ทั้งหมด (${subCategoryOptionsData.length})`
        : `🏅 สมาคมกีฬาทั้งหมด (${subCategoryOptionsData.length})`;

    let html = `<button type="button" data-value="" class="w-full text-left px-3 py-2.5 hover:bg-blue-50 transition flex items-center justify-between gap-2 ${currentVal === '' ? 'bg-blue-50 font-bold text-blue-900' : 'text-gray-700 font-medium'}">
        <span class="truncate">${escapeHtml(allLabel)}</span>
    </button>`;

    if (filtered.length === 0) {
        html += `<div class="px-3 py-4 text-center text-xs text-gray-400">ไม่พบชื่อที่ตรงกับ "${escapeHtml(searchText)}"</div>`;
    } else {
        html += filtered.map(opt => {
            const isSelected = currentVal === opt.name;
            return `<button type="button" data-value="${escapeHtml(opt.name)}" class="w-full text-left px-3 py-2 hover:bg-blue-50 transition flex items-center justify-between gap-2 ${isSelected ? 'bg-blue-50 font-bold text-blue-900' : 'text-gray-700'}">
                <span class="truncate" title="${escapeHtml(opt.name)}">${escapeHtml(opt.name)}</span>
                <span class="text-xs font-semibold px-2 py-0.5 rounded-full bg-blue-100 text-blue-800 whitespace-nowrap">${opt.count}</span>
            </button>`;
        }).join('');
    }
    listEl.innerHTML = html;
}

function selectSubCategoryOption(name) {
    const hiddenEl = document.getElementById('subCategoryFilter');
    const searchEl = document.getElementById('subCategorySearchInput');
    const clearBtn = document.getElementById('btnClearSubCombo');
    const listEl = document.getElementById('subCategoryDropdownList');
    if (!hiddenEl || !searchEl) return;

    hiddenEl.value = name || '';
    searchEl.value = name || '';
    if (clearBtn) clearBtn.classList.toggle('hidden', !name);
    if (listEl) listEl.classList.add('hidden');
    applyTableSearch();
}

function toggleSubCategoryDropdown() {
    const listEl = document.getElementById('subCategoryDropdownList');
    const searchEl = document.getElementById('subCategorySearchInput');
    if (!listEl || !searchEl) return;
    const isHidden = listEl.classList.contains('hidden');
    if (isHidden) {
        renderSubCategoryDropdown('');
        listEl.classList.remove('hidden');
        searchEl.focus();
    } else {
        closeSubCategoryDropdown(true);
    }
}

function closeSubCategoryDropdown(syncInput = true) {
    const listEl = document.getElementById('subCategoryDropdownList');
    const hiddenEl = document.getElementById('subCategoryFilter');
    const searchEl = document.getElementById('subCategorySearchInput');
    if (listEl) listEl.classList.add('hidden');
    if (syncInput && hiddenEl && searchEl) {
        searchEl.value = hiddenEl.value || '';
    }
}

function clearSubCategoryFilter() {
    selectSubCategoryOption('');
}

(function initSubCategoryCombobox() {
    const searchEl = document.getElementById('subCategorySearchInput');
    const listEl = document.getElementById('subCategoryDropdownList');
    const wrapperEl = document.getElementById('subCategoryComboWrapper');
    const hiddenEl = document.getElementById('subCategoryFilter');
    const clearBtn = document.getElementById('btnClearSubCombo');
    if (!searchEl || !listEl || !wrapperEl || !hiddenEl) return;

    searchEl.addEventListener('focus', () => {
        renderSubCategoryDropdown('');
        listEl.classList.remove('hidden');
        if (searchEl.value) searchEl.select();
    });

    searchEl.addEventListener('input', () => {
        listEl.classList.remove('hidden');
        renderSubCategoryDropdown(searchEl.value);
        if (searchEl.value === '' && hiddenEl.value !== '') {
            hiddenEl.value = '';
            if (clearBtn) clearBtn.classList.add('hidden');
            applyTableSearch();
        }
    });

    searchEl.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            closeSubCategoryDropdown(true);
            searchEl.blur();
        } else if (e.key === 'Enter') {
            e.preventDefault();
            const q = searchEl.value.trim().toLowerCase();
            if (!q) {
                selectSubCategoryOption('');
                return;
            }
            const firstMatch = subCategoryOptionsData.find(opt => opt.name.toLowerCase().includes(q));
            if (firstMatch) selectSubCategoryOption(firstMatch.name);
        }
    });

    listEl.addEventListener('click', (e) => {
        const btn = e.target.closest('button[data-value]');
        if (!btn) return;
        selectSubCategoryOption(btn.dataset.value || '');
    });

    document.addEventListener('click', (e) => {
        if (!wrapperEl.contains(e.target)) {
            closeSubCategoryDropdown(true);
        }
    });
})();

// 🌟 แถบสรุปเฉพาะสมาคมกีฬา / หลักสูตร (แยกปีงบประมาณ + สถานะงาน + งบ + บุคลากร) 🌟
function updateSubCategorySummaryBar() {
    const barEl = document.getElementById('subCategorySummaryBar');
    const selectEl = document.getElementById('subCategoryFilter');
    if (!barEl || !selectEl) return;

    const selectedSub = selectEl.value;
    if (!selectedSub) {
        barEl.classList.add('hidden');
        barEl.innerHTML = '';
        return;
    }

    const categoryFilter = document.getElementById('globalFilterCategory').value;
    const isSatMode = (categoryFilter === 'กกท.');
    const yearFilter = document.getElementById('globalFilterYear').value;
    const selectedProjLevel = (document.getElementById('projectLevelFilter') || {}).value || '';
    const selectedTrainLevel = (document.getElementById('trainingLevelFilter') || {}).value || '';

    const matchedItems = currentFilteredData.filter(item => {
        const subMatch = String(item.Sub_Category || '').trim() === selectedSub;
        const catMatch = isSatMode
            ? (item.Main_Category || '').includes('การกีฬา')
            : (item.Main_Category || '').includes('สมาคมกีฬา');
        if (!(subMatch && catMatch)) return false;
        if (selectedProjLevel) {
            const effPL = getEffectiveProjectLevel(item).level;
            if (selectedProjLevel === 'unspecified' ? effPL : effPL !== selectedProjLevel) return false;
        }
        if (selectedTrainLevel && getEffectiveTrainingLevel(item).level !== selectedTrainLevel) return false;
        return true;
    });

    if (matchedItems.length === 0) {
        barEl.classList.add('hidden');
        barEl.innerHTML = '';
        return;
    }

    // 1. สรุปแยกตามปีงบประมาณ
    const yearCounts = {};
    SUPPORTED_FISCAL_YEARS.forEach(yr => { yearCounts[yr] = 0; });
    let otherYearCount = 0;

    let doneCount = 0;
    let progCount = 0;
    let cancelCount = 0;
    let notSubCount = 0;
    let totalApp = 0;
    let totalUsed = 0;
    let totalTarget = 0;
    let totalPassed = 0;

    matchedItems.forEach(item => {
        const fy = getFiscalYear(item);
        if (Object.prototype.hasOwnProperty.call(yearCounts, fy)) {
            yearCounts[fy]++;
        } else {
            otherYearCount++;
        }

        const isNotSub = isNotSubmittedOp(item.Operation_Status);
        if (item.Operation_Status === 'ดำเนินงานเสร็จสิ้น') doneCount++;
        else if (item.Operation_Status === 'ยกเลิก') cancelCount++;
        else if (isNotSub) notSubCount++;
        else progCount++;

        if (!isNotSub) {
            totalApp += parseSafeNumber(item.Approved_Budget);
            totalUsed += parseSafeNumber(item.Used_Budget);
            totalTarget += parseSafeNumber(item.Target_People);
            totalPassed += parseSafeNumber(item.Passed_People);
        }
    });

    const totalRemaining = totalApp - totalUsed;
    const yearBadgesHtml = SUPPORTED_FISCAL_YEARS.map(yr => {
        const cnt = yearCounts[yr];
        const badgeTone = yr === '2571'
            ? 'bg-teal-100 text-teal-800 border-teal-200'
            : yr === '2570'
                ? 'bg-indigo-100 text-indigo-800 border-indigo-200'
                : 'bg-slate-100 text-slate-700 border-slate-200';
        return `<span class="px-2 py-0.5 rounded-md border text-xs font-semibold ${badgeTone}">ปี ${yr.slice(-2)}: <b>${cnt}</b></span>`;
    }).join('') + (otherYearCount > 0 ? `<span class="px-2 py-0.5 rounded-md border text-xs font-semibold bg-gray-100 text-gray-700 border-gray-200">อื่นๆ: <b>${otherYearCount}</b></span>` : '');

    const headerIcon = isSatMode ? '📚' : '🏅';
    const scopeLabel = yearFilter ? `ปีงบประมาณ พ.ศ. ${yearFilter}` : 'รวมทุกปีงบประมาณ';
    const levelPillsHtml = [
        selectedProjLevel ? `<span class="px-2 py-0.5 rounded-full bg-sky-100 text-sky-800 border border-sky-200 text-xs font-bold">${selectedProjLevel === 'unspecified' ? 'ไม่ระบุระดับโครงการ' : escapeHtml(selectedProjLevel)}</span>` : '',
        selectedTrainLevel ? `<span class="px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-800 border border-indigo-200 text-xs font-bold">${escapeHtml(getTrainingLevelDisplayLabel(selectedTrainLevel))}</span>` : ''
    ].join('');

    barEl.innerHTML = `
        <div class="flex flex-col md:flex-row justify-between items-start md:items-center gap-2 mb-3">
            <div class="flex items-center gap-2 flex-wrap">
                <span class="text-lg">${headerIcon}</span>
                <h4 class="font-bold text-blue-900 text-sm sm:text-base">${escapeHtml(selectedSub)}</h4>
                <span class="px-2.5 py-0.5 rounded-full bg-blue-900 text-white text-xs font-bold">รวม ${matchedItems.length.toLocaleString()} โครงการ</span>
                ${levelPillsHtml}
                <span class="text-xs text-gray-500">(${scopeLabel})</span>
            </div>
            <div class="flex items-center gap-2 no-print flex-wrap">
                <button type="button" onclick="exportSubCategoryPdf()" class="px-3 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-xs font-bold transition shadow-sm flex items-center gap-1.5 whitespace-nowrap">
                    <span>📄</span> Export PDF ${isSatMode ? 'หลักสูตรนี้' : 'สมาคมนี้'}
                </button>
                <button type="button" onclick="clearSubCategoryFilter()" class="px-3 py-1.5 bg-white hover:bg-red-50 text-red-600 border border-red-200 rounded-lg text-xs font-bold transition shadow-sm flex items-center gap-1 whitespace-nowrap">
                    <span>❌</span> ล้างตัวกรอง${isSatMode ? 'หลักสูตร' : 'สมาคม'}
                </button>
            </div>
        </div>
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div class="bg-white/90 p-3 rounded-lg border border-blue-100 shadow-sm">
                <p class="text-xs text-gray-500 font-medium mb-1.5">📅 จำนวนโครงการแยกตามปี</p>
                <div class="flex flex-wrap gap-1.5">${yearBadgesHtml}</div>
            </div>
            <div class="bg-white/90 p-3 rounded-lg border border-blue-100 shadow-sm">
                <p class="text-xs text-gray-500 font-medium mb-1.5">📊 สถานะการจัดอบรม</p>
                <div class="flex flex-wrap gap-1.5 text-xs font-semibold">
                    <span class="px-2 py-0.5 rounded-md bg-green-100 text-green-700">✅ เสร็จสิ้น: ${doneCount}</span>
                    <span class="px-2 py-0.5 rounded-md bg-yellow-100 text-yellow-700">⏳ กำลังดำเนินงาน: ${progCount}</span>
                    ${(cancelCount > 0 || !isSatMode) ? `<span class="px-2 py-0.5 rounded-md bg-red-100 text-red-700">❌ ยกเลิก: ${cancelCount}</span>` : ''}
                    ${notSubCount > 0 ? `<span class="px-2 py-0.5 rounded-md bg-rose-100 text-rose-800">🚫 ไม่ส่งจัดอบรม: ${notSubCount}</span>` : ''}
                </div>
            </div>
            <div class="bg-white/90 p-3 rounded-lg border border-blue-100 shadow-sm">
                <p class="text-xs text-gray-500 font-medium mb-1">💰 งบประมาณ (บาท)</p>
                <div class="text-xs space-y-0.5">
                    <div class="flex justify-between"><span class="text-gray-500">อนุมัติ:</span> <span class="font-bold text-gray-800">${totalApp.toLocaleString()}</span></div>
                    <div class="flex justify-between"><span class="text-gray-500">ใช้ไป:</span> <span class="font-bold text-orange-600">${totalUsed.toLocaleString()}</span></div>
                    <div class="flex justify-between"><span class="text-gray-500">คงเหลือ:</span> <span class="font-bold ${totalRemaining < 0 ? 'text-red-600' : 'text-blue-600'}">${totalRemaining.toLocaleString()}</span></div>
                </div>
            </div>
            <div class="bg-white/90 p-3 rounded-lg border border-blue-100 shadow-sm flex flex-col justify-between">
                <p class="text-xs text-gray-500 font-medium mb-1">👥 ผู้ผ่านการอบรม / เป้าหมาย</p>
                <div class="text-lg font-bold text-emerald-700">${totalPassed.toLocaleString()} <span class="text-sm font-medium text-gray-400">/ ${totalTarget.toLocaleString()} คน</span></div>
                <div class="text-[11px] text-gray-500 mt-0.5">คิดเป็น ${totalTarget > 0 ? ((totalPassed / totalTarget) * 100).toFixed(1) : '0.0'}% ของเป้าหมาย</div>
            </div>
        </div>
    `;
    barEl.classList.remove('hidden');
}

// 🌟 Export PDF เฉพาะสมาคมกีฬา / หลักสูตรที่เลือก (หน้ารายงาน A4 แนวนอนคมชัด + สรุประดับ L1/L2/L3/อื่นๆ) 🌟
function exportSubCategoryPdf() {
    const selectedSub = (document.getElementById('subCategoryFilter') || {}).value || '';
    if (!selectedSub) {
        showToast('กรุณาเลือกสมาคมกีฬาหรือหลักสูตรก่อน Export PDF', true);
        return;
    }

    const categoryFilter = document.getElementById('globalFilterCategory').value;
    const isSatMode = (categoryFilter === 'กกท.');
    const yearFilter = document.getElementById('globalFilterYear').value;

    const matchedItems = currentFilteredData.filter(item => {
        const subMatch = String(item.Sub_Category || '').trim() === selectedSub;
        const catMatch = isSatMode
            ? (item.Main_Category || '').includes('การกีฬา')
            : (item.Main_Category || '').includes('สมาคมกีฬา');
        return subMatch && catMatch;
    });

    if (matchedItems.length === 0) {
        showToast('ไม่พบข้อมูลโครงการสำหรับ Export PDF', true);
        return;
    }

    const yearCounts = {};
    SUPPORTED_FISCAL_YEARS.forEach(yr => { yearCounts[yr] = 0; });
    let otherYearCount = 0;
    let doneCount = 0, progCount = 0, cancelCount = 0, notSubCount = 0;
    let totalApp = 0, totalUsed = 0, totalTarget = 0, totalPassed = 0;

    const tierStats = {
        L1: { count: 0, passed: 0, target: 0, budget: 0 },
        L2: { count: 0, passed: 0, target: 0, budget: 0 },
        L3: { count: 0, passed: 0, target: 0, budget: 0 },
        'อื่นๆ': { count: 0, passed: 0, target: 0, budget: 0 },
        unassigned: { count: 0, passed: 0, target: 0, budget: 0 }
    };

    matchedItems.forEach(item => {
        const fy = getFiscalYear(item);
        if (Object.prototype.hasOwnProperty.call(yearCounts, fy)) yearCounts[fy]++;
        else otherYearCount++;

        const isNotSub = isNotSubmittedOp(item.Operation_Status);
        if (item.Operation_Status === 'ดำเนินงานเสร็จสิ้น') doneCount++;
        else if (item.Operation_Status === 'ยกเลิก') cancelCount++;
        else if (isNotSub) notSubCount++;
        else progCount++;

        const app = parseSafeNumber(item.Approved_Budget);
        const used = parseSafeNumber(item.Used_Budget);
        const target = parseSafeNumber(item.Target_People);
        const passed = parseSafeNumber(item.Passed_People);

        if (!isNotSub) {
            totalApp += app;
            totalUsed += used;
            totalTarget += target;
            totalPassed += passed;
        }

        if (!isInactiveOp(item.Operation_Status)) {
            const { level } = getEffectiveTrainingLevel(item);
            const b = tierStats[level] || tierStats.unassigned;
            b.count += 1;
            b.passed += passed;
            b.target += target;
            b.budget += app;
        }
    });

    const totalRemaining = totalApp - totalUsed;
    const budgetPct = totalApp > 0 ? ((totalUsed / totalApp) * 100).toFixed(1) : '0.0';
    const peoplePct = totalTarget > 0 ? ((totalPassed / totalTarget) * 100).toFixed(1) : '0.0';
    const scopeLabel = yearFilter ? `ปีงบประมาณ พ.ศ. ${yearFilter}` : 'รวมทุกปีงบประมาณ';
    const now = new Date();
    const printedAt = `${now.toLocaleDateString('th-TH', { day: '2-digit', month: 'short', year: 'numeric' })} เวลา ${now.toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit', hour12: false })} น.`;

    const yearBadgesHtml = SUPPORTED_FISCAL_YEARS.map(yr =>
        `<span class="pill pill-indigo">ปี ${yr.slice(-2)}: <b>${yearCounts[yr]}</b></span>`
    ).join('') + (otherYearCount > 0 ? `<span class="pill pill-gray">อื่นๆ: <b>${otherYearCount}</b></span>` : '');

    const tierCards = [
        { key: 'L1', title: '🟢 L1 พื้นฐาน', cls: 'tier-l1' },
        { key: 'L2', title: '🟡 L2 กลาง', cls: 'tier-l2' },
        { key: 'L3', title: '🟣 L3 สูง', cls: 'tier-l3' },
        { key: 'อื่นๆ', title: '⚪ อื่นๆ / ผู้บริหาร', cls: 'tier-other' },
        { key: 'unassigned', title: '⚠️ รอระบุระดับ', cls: 'tier-unassigned' }
    ].map(t => {
        const s = tierStats[t.key];
        return `<div class="tier-card ${t.cls}">
            <div class="tier-title">${t.title}</div>
            <div class="tier-count">${s.count} <span>โครงการ</span></div>
            <div class="tier-meta">บุคลากร: <b>${s.passed.toLocaleString()} / ${s.target.toLocaleString()}</b> คน</div>
            <div class="tier-meta">งบอนุมัติ: <b>${s.budget.toLocaleString()}</b> ฿</div>
        </div>`;
    }).join('');

    const rowsHtml = matchedItems.map((item, idx) => {
        const app = parseSafeNumber(item.Approved_Budget);
        const used = parseSafeNumber(item.Used_Budget);
        const rem = app - used;
        const target = parseSafeNumber(item.Target_People);
        const passed = parseSafeNumber(item.Passed_People);
        const fy = getFiscalYear(item);
        const projLevel = normalizeProjectLevel(item.Project_Level);
        const { level: trainLevel } = getEffectiveTrainingLevel(item);
        const trainLabel = getTrainingLevelDisplayLabel(trainLevel);

        const actText = isSatMode
            ? escapeHtml(item.Sub_Category || '-')
            : `${escapeHtml(item.Project_Activity || '-')}${item.Project_Name && item.Project_Name !== '-' ? `<div class="sub-text">(${escapeHtml(item.Project_Name)})</div>` : ''}`;

        const opStyle = item.Operation_Status === 'ดำเนินงานเสร็จสิ้น'
            ? 'badge-green'
            : item.Operation_Status === 'ยกเลิก'
                ? 'badge-red'
                : isNotSubmittedOp(item.Operation_Status)
                    ? 'badge-rose'
                    : 'badge-amber';
        const payStyle = item.Payment_Status === 'โอนเงินแล้ว'
            ? 'badge-green'
            : item.Payment_Status === 'ส่งเงินคืน'
                ? 'badge-purple'
                : item.Payment_Status === 'ไม่มีการเบิกจ่าย'
                    ? 'badge-slate'
                    : item.Payment_Status === 'ส่งเบิกจ่าย'
                        ? 'badge-blue'
                        : item.Payment_Status === 'อยู่ระหว่างดำเนินงาน'
                            ? 'badge-slate'
                            : 'badge-amber';

        return `<tr>
            <td class="text-center">${idx + 1}</td>
            <td class="mono">
                <div class="id-text">${escapeHtml(item.ID || '-')}</div>
                <div class="badge-row">
                    ${fy ? `<span class="mini-tag tag-fy">ปี ${escapeHtml(fy.slice(-2))}</span>` : ''}
                    ${projLevel ? `<span class="mini-tag ${projLevel === 'ระดับนานาชาติ' ? 'tag-sky' : projLevel === 'ระดับชาติ' ? 'tag-rose' : 'tag-slate'}">${escapeHtml(projLevel)}</span>` : ''}
                    <span class="mini-tag tag-tier">${escapeHtml(trainLabel)}</span>
                </div>
            </td>
            <td>${actText}</td>
            <td>${escapeHtml(item.Location || '-')}</td>
            <td class="text-center small-date">${escapeHtml(formatIsoToThaiShort(item.Start_Date))}<br>ถึง<br>${escapeHtml(formatIsoToThaiShort(item.End_Date))}</td>
            <td class="text-center"><b>${passed.toLocaleString()}</b> / ${target.toLocaleString()}</td>
            <td class="text-right">${app.toLocaleString()}</td>
            <td class="text-right">${used.toLocaleString()}</td>
            <td class="text-right ${rem < 0 ? 'text-red' : 'text-blue'}"><b>${rem.toLocaleString()}</b></td>
            <td class="text-center"><span class="status-badge ${opStyle}">${escapeHtml(item.Operation_Status || '-')}</span></td>
            <td class="text-center"><span class="status-badge ${payStyle}">${escapeHtml(item.Payment_Status || '-')}</span></td>
        </tr>`;
    }).join('');

    const docTitle = `SRTD_${sanitizeFileName(selectedSub)}_${yearFilter ? 'ปี' + yearFilter : 'รวมทุกปี'}`;
    const reportHtml = `<!DOCTYPE html>
<html lang="th">
<head>
    <meta charset="UTF-8">
    <title>${escapeHtml(docTitle)}</title>
    <link href="https://fonts.googleapis.com/css2?family=Prompt:wght@300;400;500;600;700&display=swap" rel="stylesheet">
    <style>
@page { size: A4 landscape; margin: 10mm; }
* { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
body { font-family: 'Prompt', sans-serif; color: #1f2937; background: #f3f4f6; margin: 0; padding: 16px; font-size: 11px; line-height: 1.4; }
.page-wrap { max-width: 1120px; margin: 0 auto; background: #ffffff; padding: 18px 20px; border-radius: 12px; box-shadow: 0 4px 16px rgba(0,0,0,0.08); }
.action-bar { max-width: 1120px; margin: 0 auto 12px; display: flex; justify-content: space-between; align-items: center; gap: 10px; background: #1e3a8a; color: #fff; padding: 10px 16px; border-radius: 10px; }
.action-bar button { font-family: 'Prompt', sans-serif; border: none; border-radius: 8px; padding: 8px 14px; font-weight: 600; cursor: pointer; font-size: 13px; }
.btn-print { background: #eab308; color: #1e3a8a; }
.btn-close { background: rgba(255,255,255,0.18); color: #fff; margin-left: 8px; }
.report-header { background: linear-gradient(135deg, #1e3a8a, #1d4ed8); color: #fff; padding: 14px 18px; border-radius: 10px; border-bottom: 4px solid #eab308; display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; margin-bottom: 12px; }
.report-header h1 { margin: 0 0 4px; font-size: 17px; font-weight: 700; }
.report-header .sub { font-size: 12px; opacity: 0.92; }
.report-header .meta { text-align: right; font-size: 11px; opacity: 0.9; white-space: nowrap; }
.kpi-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; margin-bottom: 12px; }
.kpi-card { border: 1px solid #e5e7eb; border-radius: 8px; padding: 10px 12px; background: #f8fafc; }
.kpi-label { font-size: 10.5px; color: #64748b; font-weight: 600; margin-bottom: 5px; }
.kpi-main { font-size: 16px; font-weight: 700; color: #0f766e; }
.kpi-sub { font-size: 10px; color: #64748b; margin-top: 2px; }
.pill { display: inline-block; padding: 2px 7px; border-radius: 6px; font-size: 10px; margin: 2px 4px 2px 0; font-weight: 600; }
.pill-indigo { background: #e0e7ff; color: #3730a3; }
.pill-green { background: #dcfce7; color: #166534; }
.pill-amber { background: #fef3c7; color: #92400e; }
.pill-red { background: #fee2e2; color: #991b1b; }
.pill-gray { background: #f1f5f9; color: #334155; }
.budget-line { display: flex; justify-content: space-between; font-size: 11px; margin-bottom: 2px; }
.tier-section { border: 1px solid #d1fae5; background: #f0fdf4; border-radius: 8px; padding: 10px 12px; margin-bottom: 12px; }
.tier-header { font-size: 11.5px; font-weight: 700; color: #065f46; margin-bottom: 8px; }
.tier-grid { display: grid; grid-template-columns: repeat(5, 1fr); gap: 8px; }
.tier-card { background: #fff; border: 1px solid #e5e7eb; border-left: 4px solid #94a3b8; border-radius: 6px; padding: 7px 9px; }
.tier-l1 { border-left-color: #10b981; }
.tier-l2 { border-left-color: #f59e0b; }
.tier-l3 { border-left-color: #8b5cf6; }
.tier-other { border-left-color: #64748b; }
.tier-unassigned { border-left-color: #f43f5e; }
.tier-title { font-size: 10.5px; font-weight: 600; color: #374151; }
.tier-count { font-size: 15px; font-weight: 700; color: #111827; margin: 2px 0; }
.tier-count span { font-size: 10px; font-weight: 400; color: #6b7280; }
.tier-meta { font-size: 9.5px; color: #4b5563; }
table { width: 100%; border-collapse: collapse; font-size: 10.5px; }
thead { display: table-header-group; }
th { background: #1e3a8a; color: #ffffff; padding: 7px 6px; text-align: left; font-weight: 600; border: 1px solid #1e40af; }
td { padding: 6px; border: 1px solid #e5e7eb; vertical-align: top; }
tr { break-inside: avoid; page-break-inside: avoid; }
tbody tr:nth-child(even) { background: #f8fafc; }
tfoot td { background: #eff6ff; font-weight: 700; border-top: 2px solid #1e3a8a; color: #1e3a8a; padding: 8px 6px; }
.text-center { text-align: center; }
.text-right { text-align: right; }
.text-red { color: #dc2626; }
.text-blue { color: #2563eb; }
.mono { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }
.id-text { font-weight: 700; color: #1d4ed8; font-size: 10.5px; }
.sub-text { color: #1d4ed8; font-size: 9.5px; margin-top: 2px; }
.small-date { font-size: 9.5px; color: #4b5563; white-space: nowrap; }
.badge-row { margin-top: 3px; display: flex; flex-wrap: wrap; gap: 3px; font-family: 'Prompt', sans-serif; }
.mini-tag { padding: 1px 5px; border-radius: 4px; font-size: 9px; font-weight: 600; }
.tag-fy { background: #e0e7ff; color: #3730a3; }
.tag-sky { background: #e0f2fe; color: #0369a1; }
.tag-rose { background: #ffe4e6; color: #be123c; }
.tag-slate { background: #f1f5f9; color: #334155; }
.tag-tier { background: #ecfdf5; color: #047857; }
.status-badge { display: inline-block; padding: 2px 6px; border-radius: 999px; font-size: 9.5px; font-weight: 600; }
.badge-green { background: #dcfce7; color: #15803d; }
.badge-red { background: #fee2e2; color: #b91c1c; }
.badge-rose { background: #ffe4e6; color: #9f1239; }
.badge-amber { background: #fef3c7; color: #92400e; }
.badge-blue { background: #dbeafe; color: #1d4ed8; }
.badge-purple { background: #f3e8ff; color: #7e22ce; }
.badge-slate { background: #f1f5f9; color: #334155; }
@media print {
    body { background: #fff; padding: 0; }
    .page-wrap { box-shadow: none; padding: 0; border-radius: 0; max-width: 100%; }
    .no-print { display: none !important; }
}
    </style>
</head>
<body>
    <div class="action-bar no-print">
<div>📄 ตัวอย่างรายงาน PDF (A4 แนวนอน) — เลือก <b>"Save as PDF"</b> ในหน้าต่างพิมพ์</div>
<div>
    <button type="button" class="btn-print" onclick="window.print()">🖨️ บันทึกเป็น PDF / พิมพ์</button>
    <button type="button" class="btn-close" onclick="window.close()">✖ ปิด</button>
</div>
    </div>
    <div class="page-wrap">
<div class="report-header">
    <div>
        <h1>${isSatMode ? '📚' : '🏅'} ${escapeHtml(selectedSub)}</h1>
        <div class="sub">รายงานสรุปผลการดำเนินงานและงบประมาณ (Smart Real-Time Dashboard - SRTD)</div>
    </div>
    <div class="meta">
        <div><b>ขอบเขต:</b> ${escapeHtml(scopeLabel)}</div>
        <div><b>จำนวนทั้งหมด:</b> ${matchedItems.length.toLocaleString()} โครงการ</div>
        <div><b>พิมพ์เมื่อ:</b> ${escapeHtml(printedAt)}</div>
    </div>
</div>

<div class="kpi-grid">
    <div class="kpi-card">
        <div class="kpi-label">📅 จำนวนโครงการแยกตามปี</div>
        <div>${yearBadgesHtml}</div>
    </div>
    <div class="kpi-card">
        <div class="kpi-label">📊 สถานะการจัดอบรม</div>
        <div>
            <span class="pill pill-green">✅ เสร็จสิ้น: ${doneCount}</span>
            <span class="pill pill-amber">⏳ ดำเนินงาน: ${progCount}</span>
            ${(cancelCount > 0 || !isSatMode) ? `<span class="pill pill-red">❌ ยกเลิก: ${cancelCount}</span>` : ''}
            ${notSubCount > 0 ? `<span class="pill" style="background:#ffe4e6;color:#9f1239">🚫 ไม่ส่งจัดอบรม: ${notSubCount}</span>` : ''}
        </div>
    </div>
    <div class="kpi-card">
        <div class="kpi-label">💰 งบประมาณ (เบิกจ่าย ${budgetPct}%)</div>
        <div class="budget-line"><span>อนุมัติ:</span> <b>${totalApp.toLocaleString()} ฿</b></div>
        <div class="budget-line"><span>ใช้ไป:</span> <b style="color:#ea580c">${totalUsed.toLocaleString()} ฿</b></div>
        <div class="budget-line"><span>คงเหลือ:</span> <b style="color:${totalRemaining < 0 ? '#dc2626' : '#2563eb'}">${totalRemaining.toLocaleString()} ฿</b></div>
    </div>
    <div class="kpi-card">
        <div class="kpi-label">👥 ผู้ผ่านการอบรม / เป้าหมาย</div>
        <div class="kpi-main">${totalPassed.toLocaleString()} <span style="font-size:12px;color:#64748b;font-weight:500">/ ${totalTarget.toLocaleString()} คน</span></div>
        <div class="kpi-sub">คิดเป็น ${peoplePct}% ของเป้าหมาย</div>
    </div>
</div>

<div class="tier-section">
    <div class="tier-header">🎓 สรุปตามระดับหลักสูตรการฝึกอบรม (L1 / L2 / L3 / อื่นๆ / รอระบุระดับ — ตัดรายการยกเลิกออก)</div>
    <div class="tier-grid">${tierCards}</div>
</div>

<table>
    <thead>
        <tr>
            <th class="text-center" style="width:32px">#</th>
            <th style="width:135px">รหัส ID / ระดับ</th>
            <th>${isSatMode ? 'หลักสูตร' : 'กิจกรรม / ชื่อรายการโครงการ'}</th>
            <th style="width:120px">สถานที่</th>
            <th class="text-center" style="width:82px">ระยะเวลา</th>
            <th class="text-center" style="width:74px">ผ่าน/เป้า</th>
            <th class="text-right" style="width:78px">งบอนุมัติ</th>
            <th class="text-right" style="width:78px">งบใช้จริง</th>
            <th class="text-right" style="width:78px">งบคงเหลือ</th>
            <th class="text-center" style="width:115px">สถานะงาน</th>
            <th class="text-center" style="width:105px">สถานะเบิกจ่าย</th>
        </tr>
    </thead>
    <tbody>${rowsHtml}</tbody>
    <tfoot>
        <tr>
            <td colspan="5" class="text-right">รวมทั้งหมด (${matchedItems.length.toLocaleString()} โครงการ)</td>
            <td class="text-center">${totalPassed.toLocaleString()} / ${totalTarget.toLocaleString()}</td>
            <td class="text-right">${totalApp.toLocaleString()}</td>
            <td class="text-right">${totalUsed.toLocaleString()}</td>
            <td class="text-right">${totalRemaining.toLocaleString()}</td>
            <td colspan="2"></td>
        </tr>
    </tfoot>
</table>
    </div>
    <script>
(function(){
    const trigger = () => setTimeout(() => window.print(), 300);
    if (document.fonts && document.fonts.ready) {
        document.fonts.ready.then(trigger).catch(trigger);
    } else {
        window.addEventListener('load', trigger);
    }
})();
    <\/script>
</body>
</html>`;

    const printWin = window.open('', '_blank', 'width=1200,height=850');
    if (!printWin) {
        showToast('เบราว์เซอร์บล็อกหน้าต่างป๊อปอัป กรุณาอนุญาต Pop-up แล้วลองใหม่อีกครั้ง', true);
        return;
    }
    printWin.document.open();
    printWin.document.write(reportHtml);
    printWin.document.close();
}

// 🌟 Export PDF สรุปภาพรวมผู้บริหาร (A4 แนวนอน ระดับกอง) 🌟
function exportExecutiveOverviewPdf() {
    if (!isLoggedIn()) {
        showToast('กรุณาเข้าสู่ระบบก่อนใช้งานรายงาน PDF ผู้บริหาร', true);
        openLoginModal();
        return;
    }
    const data = Array.isArray(currentFilteredData) ? currentFilteredData : [];
    if (data.length === 0) {
        showToast('ไม่มีข้อมูลโครงการสำหรับสร้างรายงาน PDF ผู้บริหาร', true);
        return;
    }

    const yearFilter = document.getElementById('globalFilterYear').value;
    const categoryFilter = document.getElementById('globalFilterCategory').value;
    const coordFilter = (document.getElementById('globalFilterCoordinator') || {}).value || '';
    const scopeParts = [yearFilter ? `ปีงบประมาณ พ.ศ. ${yearFilter}` : 'ทุกปีงบประมาณ'];
    if (categoryFilter === 'กกท.') scopeParts.push('กกท. เท่านั้น');
    else if (categoryFilter === 'สมาคมกีฬา') scopeParts.push('สมาคมกีฬาฯ เท่านั้น');
    else scopeParts.push('กกท. และ สมาคมกีฬาฯ');
    if (coordFilter === UNASSIGNED_COORD_KEY) scopeParts.push('ผู้ประสานงาน: ยังไม่ระบุผู้ประสานงาน');
    else if (coordFilter) scopeParts.push(`ผู้ประสานงาน: ${coordFilter}`);
    else if (isStaff()) scopeParts.push(`ขอบเขตสิทธิ์: ${currentUser.displayName}`);
    const scopeLabel = scopeParts.join(' • ');
    const printedAt = new Date().toLocaleString('th-TH', { year: 'numeric', month: 'short', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false }) + ' น.';

    let totalApp = 0, totalUsed = 0, totalTarget = 0, totalPassed = 0;
    let doneCount = 0, progCount = 0, cancelCount = 0, notSubCount = 0;
    let satApp = 0, satUsed = 0, satTarget = 0, satPassed = 0, satCount = 0;
    let assocApp = 0, assocUsed = 0, assocTarget = 0, assocPassed = 0, assocCount = 0;
    const tierCounts = { L1: 0, L2: 0, L3: 0, 'อื่นๆ': 0, unassigned: 0 };
    const assocAgg = {};
    const activeAssocSet = new Set();
    const alerts = getBottleneckCountsAndLists(data);

    data.forEach(item => {
        const app = parseSafeNumber(item.Approved_Budget);
        const used = parseSafeNumber(item.Used_Budget);
        const target = parseSafeNumber(item.Target_People);
        const passed = parseSafeNumber(item.Passed_People);
        const isCancel = item.Operation_Status === 'ยกเลิก';
        const isNotSub = isNotSubmittedOp(item.Operation_Status);
        const isInactive = isCancel || isNotSub;
        const isSat = (item.Main_Category || '').includes('การกีฬา');
        const isAssoc = (item.Main_Category || '').includes('สมาคมกีฬา');

        if (!isNotSub) { totalApp += app; totalUsed += used; }
        if (!isInactive) { totalTarget += target; totalPassed += passed; }
        if (item.Operation_Status === 'ดำเนินงานเสร็จสิ้น') doneCount++;
        else if (isCancel) cancelCount++;
        else if (isNotSub) notSubCount++;
        else progCount++;

        if (isSat) {
            satCount++;
            if (!isNotSub) { satApp += app; satUsed += used; }
            if (!isInactive) { satTarget += target; satPassed += passed; }
        } else if (isAssoc) {
            assocCount++;
            if (!isNotSub) { assocApp += app; assocUsed += used; }
            if (!isInactive) { assocTarget += target; assocPassed += passed; }
            const sub = String(item.Sub_Category || '').trim();
            if (sub && sub !== '-') {
                activeAssocSet.add(sub);
                if (!assocAgg[sub]) assocAgg[sub] = { name: sub, count: 0, app: 0, used: 0, passed: 0, target: 0 };
                assocAgg[sub].count++;
                if (!isNotSub) { assocAgg[sub].app += app; assocAgg[sub].used += used; }
                if (!isInactive) { assocAgg[sub].passed += passed; assocAgg[sub].target += target; }
            }
        }

        if (!isInactive) {
            const lv = getEffectiveTrainingLevel(item).level;
            tierCounts[lv] = (tierCounts[lv] || 0) + 1;
        }
    });

    const totalRemaining = totalApp - totalUsed;
    const budgetPct = totalApp > 0 ? ((totalUsed / totalApp) * 100).toFixed(1) : '0.0';
    const peoplePct = totalTarget > 0 ? ((totalPassed / totalTarget) * 100).toFixed(1) : '0.0';
    const inactiveCtx = getInactiveAssociationsContext();
    const totalScopeAssocs = inactiveCtx.scopedAssociations.length;
    const activeScopeAssocs = totalScopeAssocs - inactiveCtx.inactiveAssociations.length;
    const assocCovPct = totalScopeAssocs > 0 ? ((activeScopeAssocs / totalScopeAssocs) * 100).toFixed(0) : '0';

    const top10Rows = Object.values(assocAgg).sort((a, b) => b.app - a.app).slice(0, 10).map((a, idx) => `
        <tr>
            <td class="text-center">${idx + 1}</td>
            <td><b>${escapeHtml(a.name)}</b></td>
            <td class="text-center">${a.count}</td>
            <td class="text-center">${a.passed.toLocaleString()} / ${a.target.toLocaleString()}</td>
            <td class="text-right">${a.app.toLocaleString()}</td>
            <td class="text-right">${a.used.toLocaleString()}</td>
            <td class="text-right font-bold">${(a.app - a.used).toLocaleString()}</td>
        </tr>`).join('') || '<tr><td colspan="7" class="text-center" style="color:#6b7280">ไม่มีข้อมูลสมาคมกีฬาฯ</td></tr>';

    const actionMap = new Map();
    alerts.returnedItems.forEach(item => actionMap.set(item.ID, { item, reason: '🔴 ส่งกลับเพื่อปรับปรุง (โดยผจก.)' }));
    alerts.overdueItems.forEach(item => {
        if (!actionMap.has(item.ID)) actionMap.set(item.ID, { item, reason: '🟠 เลยกำหนดวันอบรมแล้วยังไม่ปิดงาน' });
    });
    const actionRowsList = Array.from(actionMap.values()).slice(0, 30);
    const actionRowsHtml = actionRowsList.map(({ item, reason }, idx) => `
        <tr>
            <td class="text-center">${idx + 1}</td>
            <td class="mono">${escapeHtml(item.ID || '')}</td>
            <td>${escapeHtml(item.Sub_Category || '-')}</td>
            <td>${escapeHtml(reason)}</td>
            <td class="text-center">${escapeHtml(formatIsoToThaiShort(item.End_Date))}</td>
            <td class="text-right">${parseSafeNumber(item.Approved_Budget).toLocaleString()}</td>
            <td>${escapeHtml(item.Operation_Status || '-')}</td>
        </tr>`).join('') || '<tr><td colspan="7" class="text-center" style="color:#059669">✅ ไม่พบรายการส่งกลับหรือเลยกำหนดในขอบเขตนี้</td></tr>';

    const html = `<!DOCTYPE html>
<html lang="th">
<head>
<meta charset="UTF-8">
<title>รายงานสรุปผู้บริหาร SRTD</title>
<link href="https://fonts.googleapis.com/css2?family=Prompt:wght@300;400;500;600;700&display=swap" rel="stylesheet">
<style>
@page { size: A4 landscape; margin: 10mm; }
* { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
body { font-family: 'Prompt', sans-serif; margin: 0; padding: 14px; background: #eef2f7; color: #1f2937; font-size: 10.5px; }
.bar { max-width: 1120px; margin: 0 auto 10px; background: #1e293b; color: #fff; padding: 9px 14px; border-radius: 10px; display: flex; justify-content: space-between; align-items: center; }
.bar button { border: none; padding: 6px 12px; border-radius: 7px; font-family: 'Prompt', sans-serif; font-weight: 600; cursor: pointer; font-size: 11.5px; margin-left: 6px; }
.btn-p { background: #eab308; color: #1e3a8a; }
.btn-c { background: #475569; color: #fff; }
.wrap { max-width: 1120px; margin: 0 auto; background: #fff; padding: 16px 20px; border-radius: 10px; box-shadow: 0 6px 20px rgba(0,0,0,0.08); }
.hdr { background: linear-gradient(135deg, #1e3a8a 0%, #1d4ed8 100%); color: #fff; padding: 12px 16px; border-radius: 8px; border-bottom: 4px solid #eab308; display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; }
.hdr h1 { margin: 0 0 3px; font-size: 16px; }
.grid4 { display: grid; grid-template-columns: repeat(4, 1fr); gap: 9px; margin-bottom: 10px; }
.grid2 { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-bottom: 10px; }
.card { border: 1px solid #e5e7eb; border-radius: 8px; padding: 9px 11px; background: #f8fafc; }
.lbl { font-size: 10px; color: #64748b; font-weight: 600; }
.val { font-size: 16px; font-weight: 700; color: #1e3a8a; margin: 3px 0; }
.sec-title { font-size: 11.5px; font-weight: 700; color: #1e3a8a; margin: 10px 0 5px; }
table { width: 100%; border-collapse: collapse; font-size: 10px; margin-bottom: 10px; }
th { background: #1e3a8a; color: #fff; padding: 5px 6px; border: 1px solid #1e40af; text-align: left; }
td { padding: 5px 6px; border: 1px solid #e5e7eb; }
tr { break-inside: avoid; }
tbody tr:nth-child(even) { background: #f8fafc; }
.text-center { text-align: center; }
.text-right { text-align: right; }
.mono { font-family: ui-monospace, monospace; font-weight: 700; color: #1d4ed8; }
.pill { display: inline-block; padding: 2px 7px; border-radius: 6px; font-size: 9.5px; font-weight: 600; margin-right: 4px; }
@media print { body { background: #fff; padding: 0; } .wrap { box-shadow: none; padding: 0; max-width: 100%; } .no-print { display: none !important; } }
</style>
</head>
<body>
<div class="bar no-print">
    <div>📄 ตัวอย่างรายงานผู้บริหาร PDF (A4 แนวนอน) — เลือก <b>Save as PDF</b> ในหน้าต่างพิมพ์</div>
    <div><button class="btn-p" onclick="window.print()">🖨️ บันทึกเป็น PDF / พิมพ์</button><button class="btn-c" onclick="window.close()">✖ ปิด</button></div>
</div>
<div class="wrap">
    <div class="hdr">
<div>
    <h1>📊 รายงานสรุปภาพรวมผู้บริหาร Smart Real-Time Dashboard (SRTD)</h1>
    <div style="font-size:11px;opacity:.92">${escapeHtml(scopeLabel)}</div>
</div>
<div style="text-align:right;font-size:10.5px">
    <div><b>จำนวนโครงการรวม:</b> ${data.length.toLocaleString()} โครงการ</div>
    <div><b>พิมพ์เมื่อ:</b> ${escapeHtml(printedAt)}</div>
</div>
    </div>
    <div class="grid4">
<div class="card"><div class="lbl">💰 งบประมาณอนุมัติรวม (เบิกจ่าย ${budgetPct}%)</div><div class="val">${totalApp.toLocaleString()} ฿</div><div>ใช้ไป ${totalUsed.toLocaleString()} ฿ • คงเหลือ ${totalRemaining.toLocaleString()} ฿</div></div>
<div class="card"><div class="lbl">👥 ผู้ผ่านอบรม / เป้าหมาย (ตัดยกเลิก)</div><div class="val" style="color:#047857">${totalPassed.toLocaleString()} / ${totalTarget.toLocaleString()} คน</div><div>คิดเป็น ${peoplePct}% ของเป้าหมาย</div></div>
<div class="card"><div class="lbl">📁 สถานะโครงการทั้งหมด</div><div class="val">${data.length.toLocaleString()} โครงการ</div><div>✅ ${doneCount} &nbsp;|&nbsp; ⏳ ${progCount} &nbsp;|&nbsp; ❌ ${cancelCount}${notSubCount > 0 ? ` &nbsp;|&nbsp; 🚫 ${notSubCount}` : ''}</div></div>
<div class="card"><div class="lbl">🏅 ความครอบคลุมสมาคมกีฬาฯ</div><div class="val" style="color:#b45309">${activeScopeAssocs} / ${totalScopeAssocs} สมาคม (${assocCovPct}%)</div><div>ยังไม่มีโครงการ ${inactiveCtx.inactiveAssociations.length} สมาคม</div></div>
    </div>
    <div class="grid2">
<div class="card">
    <div class="lbl" style="margin-bottom:4px">🏢 เปรียบเทียบรายหน่วยงาน (กกท. vs สมาคมกีฬาฯ)</div>
    <div><b>กกท. (${satCount} โครงการ):</b> อนุมัติ ${satApp.toLocaleString()} ฿ • ใช้ไป ${satUsed.toLocaleString()} ฿ • ผ่าน ${satPassed.toLocaleString()}/${satTarget.toLocaleString()} คน</div>
    <div style="margin-top:3px"><b>สมาคมกีฬาฯ (${assocCount} โครงการ):</b> อนุมัติ ${assocApp.toLocaleString()} ฿ • ใช้ไป ${assocUsed.toLocaleString()} ฿ • ผ่าน ${assocPassed.toLocaleString()}/${assocTarget.toLocaleString()} คน</div>
</div>
<div class="card">
    <div class="lbl" style="margin-bottom:4px">🎓 ระดับหลักสูตร (ตัดยกเลิก) & 🚨 จุดที่ควรติดตาม</div>
    <div><b>ระดับหลักสูตร:</b> L1=${tierCounts.L1} &nbsp; L2=${tierCounts.L2} &nbsp; L3=${tierCounts.L3} &nbsp; อื่นๆ=${tierCounts['อื่นๆ']} &nbsp; รอระบุ=${tierCounts.unassigned}</div>
    <div style="margin-top:3px"><b>แจ้งเตือน:</b> 🔴 ส่งกลับ=${alerts.returnedItems.length} &nbsp; 🟠 เลยกำหนด=${alerts.overdueItems.length} &nbsp; 🟡 เสร็จสิ้นค้างเบิก=${alerts.doneUnpaidItems.length} &nbsp; ⚠️ รอระบุระดับ=${alerts.unassignedTierItems.length}</div>
</div>
    </div>
    <div class="sec-title">🏆 10 อันดับสมาคมกีฬาฯ ที่ได้รับงบประมาณอนุมัติสูงสุด</div>
    <table>
<thead><tr><th class="text-center" style="width:32px">#</th><th>สมาคมกีฬา</th><th class="text-center" style="width:65px">โครงการ</th><th class="text-center" style="width:95px">ผ่าน/เป้า (คน)</th><th class="text-right" style="width:95px">งบอนุมัติ</th><th class="text-right" style="width:95px">งบใช้จริง</th><th class="text-right" style="width:95px">งบคงเหลือ</th></tr></thead>
<tbody>${top10Rows}</tbody>
    </table>
    <div class="sec-title">🚨 รายการโครงการที่ส่งกลับเพื่อปรับปรุง / เลยกำหนดวันอบรม (สูงสุด 30 รายการแรก)</div>
    <table>
<thead><tr><th class="text-center" style="width:32px">#</th><th style="width:110px">รหัส ID</th><th>สมาคมกีฬา / หลักสูตร</th><th style="width:190px">สาเหตุที่แจ้งเตือน</th><th class="text-center" style="width:80px">วันสิ้นสุด</th><th class="text-right" style="width:85px">งบอนุมัติ</th><th style="width:160px">สถานะงานปัจจุบัน</th></tr></thead>
<tbody>${actionRowsHtml}</tbody>
    </table>
</div>
<script>(function(){const t=()=>setTimeout(()=>window.print(),350);if(document.fonts&&document.fonts.ready)document.fonts.ready.then(t).catch(t);else window.addEventListener('load',t);})();<\/script>
</body>
</html>`;

    const win = window.open('', '_blank', 'width=1200,height=850');
    if (!win) {
        showToast('เบราว์เซอร์บล็อกหน้าต่างป๊อปอัป กรุณาอนุญาต Pop-up แล้วลองใหม่อีกครั้ง', true);
        return;
    }
    win.document.open();
    win.document.write(html);
    win.document.close();
}

// 🌟 Export Excel เฉพาะรายการโครงการที่กรองอยู่ในตารางปัจจุบัน 🌟
function exportFilteredProjects() {
    if (!finalDataForTable || finalDataForTable.length === 0) {
        showToast('ไม่มีรายการโครงการที่ตรงกับเงื่อนไขสำหรับ Export', true);
        return;
    }

    const headers = [
        "รหัส ID",
        "ปีงบประมาณ",
        "หน่วยงานที่ดำเนินการ",
        "สมาคมกีฬา / หลักสูตร",
        "ระดับโครงการ",
        "ระดับหลักสูตร",
        "กิจกรรม",
        "ชื่อรายการย่อย",
        "สถานที่",
        "วันที่เริ่มต้น",
        "วันที่สิ้นสุด",
        "เป้าหมาย (คน)",
        "ผ่านการอบรม (คน)",
        "งบอนุมัติ (บาท)",
        "งบใช้จริง (บาท)",
        "งบคงเหลือ (บาท)",
        "สถานะการดำเนินงาน",
        "สถานะการเบิกจ่าย"
    ];

    let totalTarget = 0, totalPassed = 0, totalApp = 0, totalUsed = 0, totalRem = 0;

    const rows = finalDataForTable.map(item => {
        const target = parseSafeNumber(item.Target_People);
        const passed = parseSafeNumber(item.Passed_People);
        const app = parseSafeNumber(item.Approved_Budget);
        const used = parseSafeNumber(item.Used_Budget);
        const rem = app - used;

        totalTarget += target;
        totalPassed += passed;
        totalApp += app;
        totalUsed += used;
        totalRem += rem;

        return [
            item.ID || '-',
            getFiscalYear(item) || '-',
            item.Main_Category || '-',
            item.Sub_Category || '-',
            normalizeProjectLevel(item.Project_Level) || '-',
            getTrainingLevelDisplayLabel(getEffectiveTrainingLevel(item).level),
            item.Project_Activity || '-',
            item.Project_Name || '-',
            item.Location || '-',
            item.Start_Date || '-',
            item.End_Date || '-',
            target,
            passed,
            app,
            used,
            rem,
            item.Operation_Status || '-',
            item.Payment_Status || '-'
        ];
    });

    const summaryRow = [
        "รวมทั้งหมด",
        `${finalDataForTable.length} โครงการ`,
        "", "", "", "", "", "", "", "", "",
        totalTarget,
        totalPassed,
        totalApp,
        totalUsed,
        totalRem,
        "", ""
    ];

    const exportMatrix = [headers, ...rows, [], summaryRow];
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.aoa_to_sheet(exportMatrix);
    ws['!cols'] = [
        { wch: 18 }, { wch: 12 }, { wch: 36 }, { wch: 38 }, { wch: 16 }, { wch: 16 },
        { wch: 24 }, { wch: 34 }, { wch: 22 }, { wch: 13 },
        { wch: 13 }, { wch: 14 }, { wch: 16 }, { wch: 16 },
        { wch: 16 }, { wch: 16 }, { wch: 22 }, { wch: 22 }
    ];

    const yearFilter = document.getElementById('globalFilterYear').value;
    const categoryFilter = document.getElementById('globalFilterCategory').value;
    const subFilter = document.getElementById('subCategoryFilter').value;

    const nameParts = ['SRTD'];
    if (subFilter) {
        nameParts.push(sanitizeFileName(subFilter));
    } else if (categoryFilter) {
        nameParts.push(sanitizeFileName(categoryFilter));
    } else {
        nameParts.push('รายการโครงการ');
    }
    nameParts.push(yearFilter ? `ปี${yearFilter}` : 'รวมทุกปี');

    XLSX.utils.book_append_sheet(wb, ws, "รายการโครงการ");
    XLSX.writeFile(wb, `${nameParts.join('_')}.xlsx`);
    showToast(`Export ไฟล์ Excel (${finalDataForTable.length.toLocaleString()} รายการ) สำเร็จ`);
}

// จำแนกประเภทบุคลากรด้วย Keyword (แบบจัดลำดับความสำคัญ ไม่นับซ้ำ)
function classifyPersonnelCategory(item) {
    const activityStr = String(item.Project_Activity || '');
    const textToCheck = (
        activityStr + ' ' +
        String(item.Project_Name || '') + ' ' +
        String(item.Sub_Category || '')
    ).toLowerCase();

    // 1. ส่งไปต่างประเทศ (ไม่นับคำว่า "นานาชาติ")
    if (
        textToCheck.includes('ต่างประเทศ') ||
        textToCheck.includes('ส่งไป') ||
        textToCheck.includes('overseas') ||
        textToCheck.includes('abroad')
    ) {
        return 'abroad';
    }

    // 2. บุคลากรกีฬาเฉพาะทาง
    if (
        activityStr.includes('บุคลากรกีฬาเฉพาะทาง') ||
        textToCheck.includes('เฉพาะทาง')
    ) {
        return 'specialist';
    }

    // 3. ผู้ตัดสิน
    if (
        textToCheck.includes('ผู้ตัดสิน') ||
        textToCheck.includes('กรรมการ') ||
        textToCheck.includes('referee') ||
        textToCheck.includes('official') ||
        textToCheck.includes('umpire') ||
        textToCheck.includes('judge')
    ) {
        return 'referee';
    }

    // 4. ผู้ฝึกสอน
    if (
        textToCheck.includes('ผู้ฝึกสอน') ||
        textToCheck.includes('โค้ช') ||
        textToCheck.includes('coach')
    ) {
        return 'coach';
    }

    // 5. อื่นๆ / ไม่ระบุ
    return 'other';
}

// ======================== Style B Shared Formatters & Cross-Tab Breakdowns ========================
function formatCardBudgetHtml(approvedBudget, usedBudget) {
    const app = parseSafeNumber(approvedBudget);
    const used = parseSafeNumber(usedBudget);
    const budgetPct = app > 0 ? ((used / app) * 100).toFixed(1) : '0.0';
    return `<div class="flex items-center justify-between gap-1 text-gray-700"><span class="text-gray-500">💰 งบอนุมัติ</span><span class="font-bold text-blue-900">${app.toLocaleString()} ฿</span></div><div class="flex items-center justify-between gap-1 text-[11px] text-gray-500"><span>ใช้ไป</span><span class="font-semibold text-orange-600">${used.toLocaleString()} ฿ (${budgetPct}%)</span></div>`;
}

const TRAINING_TIER_SUBCARD_META = [
    { key: 'L1', accent: 'border-l-emerald-500', titleCls: 'text-emerald-800', numCls: 'text-emerald-700', pillCls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
    { key: 'L2', accent: 'border-l-amber-500', titleCls: 'text-amber-800', numCls: 'text-amber-700', pillCls: 'bg-amber-50 text-amber-700 border-amber-200' },
    { key: 'L3', accent: 'border-l-purple-500', titleCls: 'text-purple-800', numCls: 'text-purple-700', pillCls: 'bg-purple-50 text-purple-700 border-purple-200' },
    { key: 'อื่นๆ', accent: 'border-l-slate-400', titleCls: 'text-slate-800', numCls: 'text-slate-700', pillCls: 'bg-slate-100 text-slate-700 border-slate-200' },
    { key: 'unassigned', accent: 'border-l-rose-500', titleCls: 'text-rose-800', numCls: 'text-rose-700', pillCls: 'bg-rose-50 text-rose-700 border-rose-200' }
];

const ROLE_SUBCARD_META = [
    { key: 'coach', accent: 'border-l-emerald-500', titleCls: 'text-emerald-800', numCls: 'text-emerald-700', pillCls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
    { key: 'referee', accent: 'border-l-indigo-500', titleCls: 'text-indigo-800', numCls: 'text-indigo-700', pillCls: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
    { key: 'abroad', accent: 'border-l-sky-500', titleCls: 'text-sky-800', numCls: 'text-sky-700', pillCls: 'bg-sky-50 text-sky-700 border-sky-200' },
    { key: 'specialist', accent: 'border-l-purple-500', titleCls: 'text-purple-800', numCls: 'text-purple-700', pillCls: 'bg-purple-50 text-purple-700 border-purple-200' },
    { key: 'other', accent: 'border-l-gray-400', titleCls: 'text-gray-700', numCls: 'text-gray-700', pillCls: 'bg-gray-100 text-gray-700 border-gray-200' }
];

const PROJECT_LEVEL_SUBCARD_META = [
    { key: 'ระดับชาติ', accent: 'border-l-rose-500', titleCls: 'text-rose-800', numCls: 'text-rose-700', pillCls: 'bg-rose-50 text-rose-700 border-rose-200' },
    { key: 'ระดับนานาชาติ', accent: 'border-l-sky-500', titleCls: 'text-sky-800', numCls: 'text-sky-700', pillCls: 'bg-sky-50 text-sky-700 border-sky-200' },
    { key: 'อื่นๆ', accent: 'border-l-slate-500', titleCls: 'text-slate-800', numCls: 'text-slate-700', pillCls: 'bg-slate-100 text-slate-700 border-slate-200' },
    { key: 'unspecified', accent: 'border-l-amber-500', titleCls: 'text-amber-800', numCls: 'text-amber-700', pillCls: 'bg-amber-50 text-amber-800 border-amber-200' }
];

function renderBreakdownSubCardShell(meta, bucket, isSelected, unitText, emptyText, onclickExpr, includeBudget) {
    const pct = bucket.target > 0 ? ((bucket.passed / bucket.target) * 100).toFixed(1) : '0.0';
    const budgetLine = includeBudget
        ? `<div class="text-[11px] text-gray-600 mt-1 pt-1 border-t border-gray-100 tabular-nums">💰 งบ <b class="text-blue-900">${parseSafeNumber(bucket.approvedBudget).toLocaleString()} ฿</b> • ใช้ไป <span class="text-orange-600 font-semibold">${parseSafeNumber(bucket.usedBudget).toLocaleString()} ฿</span></div>`
        : '';
    return `<div onclick="${onclickExpr}" class="bg-white p-3.5 rounded-xl border ${isSelected ? 'border-blue-500 ring-2 ring-blue-500 shadow-md' : 'border-gray-200'} border-l-4 ${meta.accent} cursor-pointer hover:shadow-md hover:bg-blue-50/20 transition flex flex-col justify-between gap-2">
        <div class="flex items-center justify-between gap-1.5">
            <span class="text-xs sm:text-sm font-bold ${meta.titleCls}">${escapeHtml(bucket.label)}</span>
            <span class="px-2 py-0.5 rounded-full text-[11px] font-bold border ${meta.pillCls} whitespace-nowrap tabular-nums">${bucket.count.toLocaleString()} ${unitText}</span>
        </div>
        <div>
            <div class="text-lg font-bold ${meta.numCls} tabular-nums">${bucket.passed.toLocaleString()} <span class="text-xs font-medium text-gray-400">/ ${bucket.target.toLocaleString()} คน (${pct}%)</span></div>
            ${budgetLine}
            <div class="text-[11px] text-gray-500 mt-0.5">${bucket.count > 0 ? 'คลิกเพื่อดูรายชื่อในตาราง →' : emptyText}</div>
        </div>
    </div>`;
}

function renderTierBreakdownSubCardsHtml(buckets, selectedTrainFilter, clickFnName, includeBudget = true) {
    return TRAINING_TIER_SUBCARD_META.map(m => {
        const safeKey = escapeJsString(m.key);
        return renderBreakdownSubCardShell(m, buckets[m.key], selectedTrainFilter === m.key, 'โครงการ', 'ไม่มีโครงการในกลุ่มนี้', `${clickFnName}('${safeKey}')`, includeBudget);
    }).join('');
}

function renderRoleBreakdownSubCardsHtml(buckets, activeRoleKey, clickFnName, includeBudget = true) {
    return ROLE_SUBCARD_META.map(m => {
        const b = buckets[m.key];
        const safeKey = escapeJsString(m.key);
        const safeLabel = escapeJsString(b.label);
        return renderBreakdownSubCardShell(m, b, activeRoleKey === m.key, 'รายการ', 'ไม่มีรายการในกลุ่มนี้', `${clickFnName}('${safeKey}', '${safeLabel}')`, includeBudget);
    }).join('');
}

function renderProjectLevelBreakdownSubCardsHtml(buckets, selectedProjFilter, clickFnName, includeBudget = true) {
    return PROJECT_LEVEL_SUBCARD_META.map(m => {
        const safeKey = escapeJsString(m.key);
        return renderBreakdownSubCardShell(m, buckets[m.key], selectedProjFilter === m.key, 'โครงการ', 'ไม่มีโครงการในกลุ่มนี้', `${clickFnName}('${safeKey}')`, includeBudget);
    }).join('');
}

// อัปเดตการ์ดสรุปบุคลากรสมาคมกีฬาฯ 5 หมวด (เฉพาะสมาคมกีฬาฯ และตัดรายการยกเลิกออก)
let selectedRoleBreakdown = null;
let selectedRoleBreakdownMode = 'trainingLevel';

function computePersonnelRoleSummaryData(data) {
    const buckets = {
        referee: { key: 'referee', label: '⚖️ ผู้ตัดสิน', passed: 0, target: 0, approvedBudget: 0, usedBudget: 0, count: 0 },
        coach: { key: 'coach', label: '📣 ผู้ฝึกสอน', passed: 0, target: 0, approvedBudget: 0, usedBudget: 0, count: 0 },
        abroad: { key: 'abroad', label: '✈️ ส่งไปต่างประเทศ', passed: 0, target: 0, approvedBudget: 0, usedBudget: 0, count: 0 },
        specialist: { key: 'specialist', label: '🎯 บุคลากรเฉพาะทาง', passed: 0, target: 0, approvedBudget: 0, usedBudget: 0, count: 0 },
        other: { key: 'other', label: '📌 อื่นๆ / ไม่ระบุ', passed: 0, target: 0, approvedBudget: 0, usedBudget: 0, count: 0 }
    };
    let totalCount = 0, totalPassed = 0, totalTarget = 0, totalApprovedBudget = 0, totalUsedBudget = 0;

    (Array.isArray(data) ? data : []).forEach(item => {
        if (!(item.Main_Category || '').includes('สมาคมกีฬา')) return;
        if (isInactiveOp(item.Operation_Status)) return;
        const role = classifyPersonnelCategory(item);
        const passed = parseSafeNumber(item.Passed_People);
        const target = parseSafeNumber(item.Target_People);
        const approvedBudget = parseSafeNumber(item.Approved_Budget);
        const usedBudget = parseSafeNumber(item.Used_Budget);
        buckets[role].passed += passed;
        buckets[role].target += target;
        buckets[role].approvedBudget += approvedBudget;
        buckets[role].usedBudget += usedBudget;
        buckets[role].count += 1;
        totalCount += 1;
        totalPassed += passed;
        totalTarget += target;
        totalApprovedBudget += approvedBudget;
        totalUsedBudget += usedBudget;
    });

    return { buckets, totalCount, totalPassed, totalTarget, totalApprovedBudget, totalUsedBudget };
}

function updatePersonnelRoleSummary(data) {
    const summarySection = document.getElementById('personnel-role-summary');
    const categoryFilter = document.getElementById('globalFilterCategory').value;
    if (summarySection) {
        if (categoryFilter === 'กกท.') {
            selectedRoleBreakdown = null;
            if (typeof renderRoleBreakdownPanel === 'function') {
                renderRoleBreakdownPanel([]);
            }
            summarySection.classList.add('hidden');
            return;
        }
        summarySection.classList.remove('hidden');
    }

    const { buckets: stats } = computePersonnelRoleSummaryData(data);

    ['referee', 'coach', 'abroad', 'specialist', 'other'].forEach(role => {
        const s = stats[role];
        const elVal = document.getElementById(`card-role-${role}`);
        const elCount = document.getElementById(`card-role-${role}-count`);
        const elBudget = document.getElementById(`card-role-${role}-budget`);
        if (elVal) {
            elVal.innerHTML = `${s.passed.toLocaleString()} <span class="text-base text-gray-400 font-medium">/ ${s.target.toLocaleString()} คน</span>`;
        }
        if (elCount) {
            elCount.innerText = `${s.count.toLocaleString()} โครงการ`;
        }
        if (elBudget) {
            elBudget.innerHTML = formatCardBudgetHtml(s.approvedBudget, s.usedBudget);
        }
    });

    if (typeof renderRoleBreakdownPanel === 'function') {
        renderRoleBreakdownPanel(data);
    }
}

function computeRoleTrainingBreakdown(data, roleKey) {
    const buckets = {
        L1: { key: 'L1', label: '🟢 L1 พื้นฐาน', count: 0, passed: 0, target: 0, approvedBudget: 0, usedBudget: 0 },
        L2: { key: 'L2', label: '🟡 L2 กลาง', count: 0, passed: 0, target: 0, approvedBudget: 0, usedBudget: 0 },
        L3: { key: 'L3', label: '🟣 L3 สูง', count: 0, passed: 0, target: 0, approvedBudget: 0, usedBudget: 0 },
        'อื่นๆ': { key: 'อื่นๆ', label: '⚪ อื่นๆ / ผู้บริหาร', count: 0, passed: 0, target: 0, approvedBudget: 0, usedBudget: 0 },
        unassigned: { key: 'unassigned', label: '⚠️ รอระบุระดับ', count: 0, passed: 0, target: 0, approvedBudget: 0, usedBudget: 0 }
    };
    let totalCount = 0;
    let totalPassed = 0;
    let totalTarget = 0;
    let totalApprovedBudget = 0;
    let totalUsedBudget = 0;

    (Array.isArray(data) ? data : []).forEach(item => {
        if (!(item.Main_Category || '').includes('สมาคมกีฬา')) return;
        if (isInactiveOp(item.Operation_Status)) return;
        if (classifyPersonnelCategory(item) !== roleKey) return;

        const { level: tLevel } = getEffectiveTrainingLevel(item);
        const bucket = buckets[tLevel] || buckets.unassigned;
        const passed = parseSafeNumber(item.Passed_People);
        const target = parseSafeNumber(item.Target_People);
        const approvedBudget = parseSafeNumber(item.Approved_Budget);
        const usedBudget = parseSafeNumber(item.Used_Budget);

        bucket.count += 1;
        bucket.passed += passed;
        bucket.target += target;
        bucket.approvedBudget += approvedBudget;
        bucket.usedBudget += usedBudget;
        totalCount += 1;
        totalPassed += passed;
        totalTarget += target;
        totalApprovedBudget += approvedBudget;
        totalUsedBudget += usedBudget;
    });

    return { buckets, totalCount, totalPassed, totalTarget, totalApprovedBudget, totalUsedBudget };
}

function computeRoleProjectBreakdown(data, roleKey) {
    const buckets = {
        'ระดับชาติ': { key: 'ระดับชาติ', label: '🇹🇭 ระดับชาติ', count: 0, passed: 0, target: 0, approvedBudget: 0, usedBudget: 0 },
        'ระดับนานาชาติ': { key: 'ระดับนานาชาติ', label: '🌍 ระดับนานาชาติ', count: 0, passed: 0, target: 0, approvedBudget: 0, usedBudget: 0 },
        'อื่นๆ': { key: 'อื่นๆ', label: '⚪ อื่นๆ', count: 0, passed: 0, target: 0, approvedBudget: 0, usedBudget: 0 },
        unspecified: { key: 'unspecified', label: '📌 ไม่ระบุระดับโครงการ', count: 0, passed: 0, target: 0, approvedBudget: 0, usedBudget: 0 }
    };
    let totalCount = 0;
    let totalPassed = 0;
    let totalTarget = 0;
    let totalApprovedBudget = 0;
    let totalUsedBudget = 0;

    (Array.isArray(data) ? data : []).forEach(item => {
        if (!(item.Main_Category || '').includes('สมาคมกีฬา')) return;
        if (isInactiveOp(item.Operation_Status)) return;
        if (classifyPersonnelCategory(item) !== roleKey) return;

        const { level: pLevel } = getEffectiveProjectLevel(item);
        const bucketKey = (pLevel === 'ระดับชาติ' || pLevel === 'ระดับนานาชาติ' || pLevel === 'อื่นๆ') ? pLevel : 'unspecified';
        const passed = parseSafeNumber(item.Passed_People);
        const target = parseSafeNumber(item.Target_People);
        const approvedBudget = parseSafeNumber(item.Approved_Budget);
        const usedBudget = parseSafeNumber(item.Used_Budget);

        buckets[bucketKey].count += 1;
        buckets[bucketKey].passed += passed;
        buckets[bucketKey].target += target;
        buckets[bucketKey].approvedBudget += approvedBudget;
        buckets[bucketKey].usedBudget += usedBudget;
        totalCount += 1;
        totalPassed += passed;
        totalTarget += target;
        totalApprovedBudget += approvedBudget;
        totalUsedBudget += usedBudget;
    });

    return { buckets, totalCount, totalPassed, totalTarget, totalApprovedBudget, totalUsedBudget };
}

function renderRoleBreakdownPanel(data) {
    const boxMap = {
        referee: 'card-role-box-referee',
        coach: 'card-role-box-coach',
        abroad: 'card-role-box-abroad',
        specialist: 'card-role-box-specialist',
        other: 'card-role-box-other'
    };
    const activeRoleKey = selectedRoleBreakdown ? selectedRoleBreakdown.roleKey : '';
    Object.keys(boxMap).forEach(k => {
        const box = document.getElementById(boxMap[k]);
        if (!box) return;
        const isActive = Boolean(activeRoleKey && k === activeRoleKey);
        box.classList.toggle('ring-2', isActive);
        box.classList.toggle('ring-blue-600', isActive);
        box.classList.toggle('shadow-md', isActive);
    });

    const panel = document.getElementById('roleBreakdownPanel');
    if (!panel) return;
    if (!selectedRoleBreakdown) {
        panel.classList.add('hidden');
        panel.innerHTML = '';
        return;
    }

    const sourceList = Array.isArray(data) ? data : (Array.isArray(currentFilteredData) ? currentFilteredData : []);
    const { roleKey, roleTitle } = selectedRoleBreakdown;
    const isTierMode = (selectedRoleBreakdownMode !== 'projectLevel');

    let summaryData;
    let subCardsHtml = '';
    let gridColsCls = 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-5';
    if (isTierMode) {
        summaryData = computeRoleTrainingBreakdown(sourceList, roleKey);
        const selectedTrainFilter = (document.getElementById('trainingLevelFilter') || {}).value || '';
        subCardsHtml = renderTierBreakdownSubCardsHtml(summaryData.buckets, selectedTrainFilter, 'handleRoleBreakdownClick', true);
    } else {
        gridColsCls = 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4';
        summaryData = computeRoleProjectBreakdown(sourceList, roleKey);
        const selectedProjFilter = (document.getElementById('projectLevelFilter') || {}).value || '';
        subCardsHtml = renderProjectLevelBreakdownSubCardsHtml(summaryData.buckets, selectedProjFilter, 'handleRoleProjectBreakdownClick', true);
    }

    const totalPct = summaryData.totalTarget > 0 ? ((summaryData.totalPassed / summaryData.totalTarget) * 100).toFixed(1) : '0.0';
    const totalBudgetPct = summaryData.totalApprovedBudget > 0 ? ((summaryData.totalUsedBudget / summaryData.totalApprovedBudget) * 100).toFixed(1) : '0.0';
    panel.innerHTML = `
        <div class="flex flex-col lg:flex-row lg:items-center justify-between gap-2 border-b border-blue-100 pb-2.5">
            <div class="text-xs sm:text-sm text-blue-950 flex flex-wrap items-center gap-2">
                <span class="font-bold">🔎 ${isTierMode ? 'แยกระดับ L1–L3 ภายใน' : 'แยกระดับโครงการภายใน'} ${escapeHtml(roleTitle)}:</span>
                <span class="px-2 py-0.5 rounded-full bg-blue-100 text-blue-900 font-bold text-xs tabular-nums">${summaryData.totalCount.toLocaleString()} โครงการ</span>
                <span class="text-gray-600 text-xs tabular-nums">ผ่านจริง <b class="text-emerald-700">${summaryData.totalPassed.toLocaleString()}</b> / เป้าหมาย <b>${summaryData.totalTarget.toLocaleString()}</b> คน (${totalPct}%)</span>
                <span class="text-gray-600 text-xs tabular-nums">• 💰 งบอนุมัติ <b class="text-blue-900">${summaryData.totalApprovedBudget.toLocaleString()} ฿</b> (ใช้ไป <b class="text-orange-600">${summaryData.totalUsedBudget.toLocaleString()} ฿</b> • ${totalBudgetPct}%)</span>
            </div>
            <div class="flex flex-wrap items-center gap-1.5 shrink-0 no-print">
                <div class="inline-flex rounded-lg bg-white border border-blue-200 p-0.5">
                    <button type="button" onclick="switchRoleBreakdownMode('trainingLevel')" class="px-2.5 py-1 rounded-md text-xs font-bold transition ${isTierMode ? 'bg-blue-900 text-white shadow-xs' : 'text-gray-600 hover:text-blue-900'}">🎓 แยกระดับ L1–L3</button>
                    <button type="button" onclick="switchRoleBreakdownMode('projectLevel')" class="px-2.5 py-1 rounded-md text-xs font-bold transition ${!isTierMode ? 'bg-blue-900 text-white shadow-xs' : 'text-gray-600 hover:text-blue-900'}">🌐 แยกระดับโครงการ</button>
                </div>
                <button type="button" onclick="scrollToFilteredProjectTable()" class="px-2.5 py-1.5 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-xs font-bold transition shadow-xs">📋 ดูรายการในตาราง ↓</button>
                <button type="button" onclick="closeRoleBreakdownPanel()" class="px-2.5 py-1.5 rounded-lg bg-white hover:bg-gray-100 text-gray-700 border border-gray-300 text-xs font-bold transition">✕ ปิด</button>
            </div>
        </div>
        <div class="grid ${gridColsCls} gap-3">${subCardsHtml}</div>
    `;
    panel.classList.remove('hidden');
}

// อัปเดตการ์ดสรุประดับหลักสูตรการฝึกอบรม 5 การ์ด (รวมทั้ง กกท. และ สมาคมกีฬาฯ, ตัดรายการยกเลิกออก)
function computeTrainingLevelSummaryData(data) {
    const buckets = {
        L1: { key: 'L1', label: '🟢 L1 พื้นฐาน', passed: 0, target: 0, approvedBudget: 0, usedBudget: 0, count: 0, elId: 'L1' },
        L2: { key: 'L2', label: '🟡 L2 กลาง', passed: 0, target: 0, approvedBudget: 0, usedBudget: 0, count: 0, elId: 'L2' },
        L3: { key: 'L3', label: '🟣 L3 สูง', passed: 0, target: 0, approvedBudget: 0, usedBudget: 0, count: 0, elId: 'L3' },
        'อื่นๆ': { key: 'อื่นๆ', label: '⚪ อื่นๆ / ผู้บริหาร', passed: 0, target: 0, approvedBudget: 0, usedBudget: 0, count: 0, elId: 'other' },
        unassigned: { key: 'unassigned', label: '⚠️ รอระบุระดับ', passed: 0, target: 0, approvedBudget: 0, usedBudget: 0, count: 0, elId: 'unassigned' }
    };
    let totalCount = 0, totalPassed = 0, totalTarget = 0, totalApprovedBudget = 0, totalUsedBudget = 0;

    (Array.isArray(data) ? data : []).forEach(item => {
        if (isInactiveOp(item.Operation_Status)) return;
        const { level } = getEffectiveTrainingLevel(item);
        const bucket = buckets[level] || buckets.unassigned;
        const passed = parseSafeNumber(item.Passed_People);
        const target = parseSafeNumber(item.Target_People);
        const approvedBudget = parseSafeNumber(item.Approved_Budget);
        const usedBudget = parseSafeNumber(item.Used_Budget);
        bucket.passed += passed;
        bucket.target += target;
        bucket.approvedBudget += approvedBudget;
        bucket.usedBudget += usedBudget;
        bucket.count += 1;
        totalCount += 1;
        totalPassed += passed;
        totalTarget += target;
        totalApprovedBudget += approvedBudget;
        totalUsedBudget += usedBudget;
    });

    return { buckets, totalCount, totalPassed, totalTarget, totalApprovedBudget, totalUsedBudget };
}

function updateTrainingLevelSummary(data) {
    const { buckets: stats } = computeTrainingLevelSummaryData(data);

    Object.keys(stats).forEach(key => {
        const s = stats[key];
        const elVal = document.getElementById(`card-tier-${s.elId}`);
        const elCount = document.getElementById(`card-tier-${s.elId}-count`);
        const elBudget = document.getElementById(`card-tier-${s.elId}-budget`);
        if (elVal) {
            elVal.innerHTML = `${s.passed.toLocaleString()} <span class="text-base text-gray-400 font-medium">/ ${s.target.toLocaleString()} คน</span>`;
        }
        if (elCount) {
            elCount.innerText = `${s.count.toLocaleString()} โครงการ`;
        }
        if (elBudget) {
            elBudget.innerHTML = formatCardBudgetHtml(s.approvedBudget, s.usedBudget);
        }
    });

    if (typeof renderTrainingLevelBreakdownPanel === 'function') {
        renderTrainingLevelBreakdownPanel(data);
    }
}

let selectedTrainingLevelBreakdown = null;
let selectedTrainingBreakdownMode = 'role';

function getEffectiveRoleKeyForBreakdown(item) {
    if (!item) return 'other';
    return (item.Main_Category || '').includes('สมาคมกีฬา')
        ? classifyPersonnelCategory(item)
        : 'other';
}

function computeTrainingLevelProjectBreakdown(data, levelKey) {
    const buckets = {
        'ระดับชาติ': { key: 'ระดับชาติ', label: '🇹🇭 ระดับชาติ', count: 0, passed: 0, target: 0, approvedBudget: 0, usedBudget: 0 },
        'ระดับนานาชาติ': { key: 'ระดับนานาชาติ', label: '🌍 ระดับนานาชาติ', count: 0, passed: 0, target: 0, approvedBudget: 0, usedBudget: 0 },
        'อื่นๆ': { key: 'อื่นๆ', label: '⚪ อื่นๆ', count: 0, passed: 0, target: 0, approvedBudget: 0, usedBudget: 0 },
        unspecified: { key: 'unspecified', label: '📌 ไม่ระบุระดับโครงการ', count: 0, passed: 0, target: 0, approvedBudget: 0, usedBudget: 0 }
    };
    let totalCount = 0;
    let totalPassed = 0;
    let totalTarget = 0;
    let totalApprovedBudget = 0;
    let totalUsedBudget = 0;

    (Array.isArray(data) ? data : []).forEach(item => {
        if (isInactiveOp(item.Operation_Status)) return;
        const { level: tLevel } = getEffectiveTrainingLevel(item);
        if (tLevel !== levelKey) return;

        const { level: pLevel } = getEffectiveProjectLevel(item);
        const bucketKey = (pLevel === 'ระดับชาติ' || pLevel === 'ระดับนานาชาติ' || pLevel === 'อื่นๆ') ? pLevel : 'unspecified';
        const passed = parseSafeNumber(item.Passed_People);
        const target = parseSafeNumber(item.Target_People);
        const approvedBudget = parseSafeNumber(item.Approved_Budget);
        const usedBudget = parseSafeNumber(item.Used_Budget);

        buckets[bucketKey].count += 1;
        buckets[bucketKey].passed += passed;
        buckets[bucketKey].target += target;
        buckets[bucketKey].approvedBudget += approvedBudget;
        buckets[bucketKey].usedBudget += usedBudget;
        totalCount += 1;
        totalPassed += passed;
        totalTarget += target;
        totalApprovedBudget += approvedBudget;
        totalUsedBudget += usedBudget;
    });

    return { buckets, totalCount, totalPassed, totalTarget, totalApprovedBudget, totalUsedBudget };
}

function computeTrainingLevelRoleBreakdown(data, levelKey) {
    const buckets = {
        coach: { key: 'coach', label: '📣 อบรมผู้ฝึกสอน', count: 0, passed: 0, target: 0, approvedBudget: 0, usedBudget: 0 },
        referee: { key: 'referee', label: '⚖️ อบรมผู้ตัดสิน', count: 0, passed: 0, target: 0, approvedBudget: 0, usedBudget: 0 },
        abroad: { key: 'abroad', label: '✈️ ส่งไปต่างประเทศ', count: 0, passed: 0, target: 0, approvedBudget: 0, usedBudget: 0 },
        specialist: { key: 'specialist', label: '🎯 บุคลากรเฉพาะทาง', count: 0, passed: 0, target: 0, approvedBudget: 0, usedBudget: 0 },
        other: { key: 'other', label: '📌 อื่นๆ / กกท.', count: 0, passed: 0, target: 0, approvedBudget: 0, usedBudget: 0 }
    };
    let totalCount = 0;
    let totalPassed = 0;
    let totalTarget = 0;
    let totalApprovedBudget = 0;
    let totalUsedBudget = 0;

    (Array.isArray(data) ? data : []).forEach(item => {
        if (isInactiveOp(item.Operation_Status)) return;
        const { level: tLevel } = getEffectiveTrainingLevel(item);
        if (tLevel !== levelKey) return;

        const roleKey = getEffectiveRoleKeyForBreakdown(item);
        const bucket = buckets[roleKey] || buckets.other;
        const passed = parseSafeNumber(item.Passed_People);
        const target = parseSafeNumber(item.Target_People);
        const approvedBudget = parseSafeNumber(item.Approved_Budget);
        const usedBudget = parseSafeNumber(item.Used_Budget);

        bucket.count += 1;
        bucket.passed += passed;
        bucket.target += target;
        bucket.approvedBudget += approvedBudget;
        bucket.usedBudget += usedBudget;
        totalCount += 1;
        totalPassed += passed;
        totalTarget += target;
        totalApprovedBudget += approvedBudget;
        totalUsedBudget += usedBudget;
    });

    return { buckets, totalCount, totalPassed, totalTarget, totalApprovedBudget, totalUsedBudget };
}

function renderTrainingLevelBreakdownPanel(data) {
    const boxMap = {
        L1: 'card-tier-box-L1',
        L2: 'card-tier-box-L2',
        L3: 'card-tier-box-L3',
        'อื่นๆ': 'card-tier-box-other',
        unassigned: 'card-tier-box-unassigned'
    };
    const activeLevelKey = selectedTrainingLevelBreakdown ? selectedTrainingLevelBreakdown.levelKey : '';
    Object.keys(boxMap).forEach(k => {
        const box = document.getElementById(boxMap[k]);
        if (!box) return;
        const isActive = Boolean(activeLevelKey && k === activeLevelKey);
        box.classList.toggle('ring-2', isActive);
        box.classList.toggle('ring-blue-600', isActive);
        box.classList.toggle('shadow-md', isActive);
    });

    const panel = document.getElementById('trainingLevelBreakdownPanel');
    if (!panel) return;
    if (!selectedTrainingLevelBreakdown) {
        panel.classList.add('hidden');
        panel.innerHTML = '';
        return;
    }

    const sourceList = Array.isArray(data) ? data : (Array.isArray(currentFilteredData) ? currentFilteredData : []);
    const { levelKey, title } = selectedTrainingLevelBreakdown;
    const isRoleMode = (selectedTrainingBreakdownMode !== 'projectLevel');

    let summaryData;
    let subCardsHtml = '';
    let gridColsCls = 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-5';
    if (isRoleMode) {
        summaryData = computeTrainingLevelRoleBreakdown(sourceList, levelKey);
        const activeRoleKey = (typeof activeChartFilter !== 'undefined' && activeChartFilter && activeChartFilter.type === 'trainingLevelRole' && activeChartFilter.label === levelKey)
            ? activeChartFilter.roleKey
            : '';
        subCardsHtml = renderRoleBreakdownSubCardsHtml(summaryData.buckets, activeRoleKey, 'handleTrainingLevelRoleBreakdownClick', true);
    } else {
        gridColsCls = 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4';
        summaryData = computeTrainingLevelProjectBreakdown(sourceList, levelKey);
        const selectedProjFilter = (document.getElementById('projectLevelFilter') || {}).value || '';
        subCardsHtml = renderProjectLevelBreakdownSubCardsHtml(summaryData.buckets, selectedProjFilter, 'handleTrainingLevelBreakdownClick', true);
    }

    const totalPct = summaryData.totalTarget > 0 ? ((summaryData.totalPassed / summaryData.totalTarget) * 100).toFixed(1) : '0.0';
    const totalBudgetPct = summaryData.totalApprovedBudget > 0 ? ((summaryData.totalUsedBudget / summaryData.totalApprovedBudget) * 100).toFixed(1) : '0.0';
    panel.innerHTML = `
        <div class="flex flex-col lg:flex-row lg:items-center justify-between gap-2 border-b border-blue-100 pb-2.5">
            <div class="text-xs sm:text-sm text-blue-950 flex flex-wrap items-center gap-2">
                <span class="font-bold">🔎 ${isRoleMode ? 'แยกประเภทกิจกรรมภายใน' : 'แยกระดับโครงการภายใน'} ${escapeHtml(title)}:</span>
                <span class="px-2 py-0.5 rounded-full bg-blue-100 text-blue-900 font-bold text-xs tabular-nums">${summaryData.totalCount.toLocaleString()} โครงการ</span>
                <span class="text-gray-600 text-xs tabular-nums">ผ่านจริง <b class="text-emerald-700">${summaryData.totalPassed.toLocaleString()}</b> / เป้าหมาย <b>${summaryData.totalTarget.toLocaleString()}</b> คน (${totalPct}%)</span>
                <span class="text-gray-600 text-xs tabular-nums">• 💰 งบอนุมัติ <b class="text-blue-900">${summaryData.totalApprovedBudget.toLocaleString()} ฿</b> (ใช้ไป <b class="text-orange-600">${summaryData.totalUsedBudget.toLocaleString()} ฿</b> • ${totalBudgetPct}%)</span>
            </div>
            <div class="flex flex-wrap items-center gap-1.5 shrink-0 no-print">
                <div class="inline-flex rounded-lg bg-white border border-blue-200 p-0.5">
                    <button type="button" onclick="switchTrainingLevelBreakdownMode('role')" class="px-2.5 py-1 rounded-md text-xs font-bold transition ${isRoleMode ? 'bg-blue-900 text-white shadow-xs' : 'text-gray-600 hover:text-blue-900'}">👥 แยกประเภทกิจกรรม</button>
                    <button type="button" onclick="switchTrainingLevelBreakdownMode('projectLevel')" class="px-2.5 py-1 rounded-md text-xs font-bold transition ${!isRoleMode ? 'bg-blue-900 text-white shadow-xs' : 'text-gray-600 hover:text-blue-900'}">🌐 แยกระดับโครงการ</button>
                </div>
                <button type="button" onclick="scrollToFilteredProjectTable()" class="px-2.5 py-1.5 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-xs font-bold transition shadow-xs">📋 ดูรายการในตาราง ↓</button>
                <button type="button" onclick="closeTrainingLevelBreakdownPanel()" class="px-2.5 py-1.5 rounded-lg bg-white hover:bg-gray-100 text-gray-700 border border-gray-300 text-xs font-bold transition">✕ ปิด</button>
            </div>
        </div>
        <div class="grid ${gridColsCls} gap-3">${subCardsHtml}</div>
    `;
    panel.classList.remove('hidden');
}

// ======================== Project-Level Tab Summary & Style B Breakdown ========================
let selectedProjectLevelBreakdown = null;
let selectedProjectBreakdownMode = 'trainingLevel';

function computeProjectLevelSummary(data) {
    const buckets = {
        'ระดับชาติ': { key: 'ระดับชาติ', label: '🇹🇭 ระดับชาติ', passed: 0, target: 0, approvedBudget: 0, usedBudget: 0, count: 0, elId: 'national' },
        'ระดับนานาชาติ': { key: 'ระดับนานาชาติ', label: '🌍 ระดับนานาชาติ', passed: 0, target: 0, approvedBudget: 0, usedBudget: 0, count: 0, elId: 'international' },
        'อื่นๆ': { key: 'อื่นๆ', label: '⚪ อื่นๆ', passed: 0, target: 0, approvedBudget: 0, usedBudget: 0, count: 0, elId: 'other' },
        unspecified: { key: 'unspecified', label: '📌 ไม่ระบุระดับ', passed: 0, target: 0, approvedBudget: 0, usedBudget: 0, count: 0, elId: 'unspecified' }
    };
    let totalCount = 0;
    let totalPassed = 0;
    let totalTarget = 0;
    let totalApprovedBudget = 0;
    let totalUsedBudget = 0;

    (Array.isArray(data) ? data : []).forEach(item => {
        if (isInactiveOp(item.Operation_Status)) return;
        const { level } = getEffectiveProjectLevel(item);
        const bucketKey = (level === 'ระดับชาติ' || level === 'ระดับนานาชาติ' || level === 'อื่นๆ') ? level : 'unspecified';
        const passed = parseSafeNumber(item.Passed_People);
        const target = parseSafeNumber(item.Target_People);
        const approvedBudget = parseSafeNumber(item.Approved_Budget);
        const usedBudget = parseSafeNumber(item.Used_Budget);

        buckets[bucketKey].count += 1;
        buckets[bucketKey].passed += passed;
        buckets[bucketKey].target += target;
        buckets[bucketKey].approvedBudget += approvedBudget;
        buckets[bucketKey].usedBudget += usedBudget;
        totalCount += 1;
        totalPassed += passed;
        totalTarget += target;
        totalApprovedBudget += approvedBudget;
        totalUsedBudget += usedBudget;
    });

    return { buckets, totalCount, totalPassed, totalTarget, totalApprovedBudget, totalUsedBudget };
}

function updateProjectLevelSummary(data) {
    const { buckets } = computeProjectLevelSummary(data);
    Object.keys(buckets).forEach(key => {
        const s = buckets[key];
        const elVal = document.getElementById(`card-projlevel-${s.elId}`);
        const elCount = document.getElementById(`card-projlevel-${s.elId}-count`);
        const elBudget = document.getElementById(`card-projlevel-${s.elId}-budget`);
        if (elVal) {
            elVal.innerHTML = `${s.passed.toLocaleString()} <span class="text-sm text-gray-400 font-medium">/ ${s.target.toLocaleString()} คน</span>`;
        }
        if (elCount) {
            elCount.innerText = `${s.count.toLocaleString()} โครงการ`;
        }
        if (elBudget) {
            elBudget.innerHTML = formatCardBudgetHtml(s.approvedBudget, s.usedBudget);
        }
    });
    renderProjectLevelBreakdownPanel(data);
}

function computeProjectLevelTrainingBreakdown(data, projLevelKey) {
    const buckets = {
        L1: { key: 'L1', label: '🟢 L1 พื้นฐาน', count: 0, passed: 0, target: 0, approvedBudget: 0, usedBudget: 0 },
        L2: { key: 'L2', label: '🟡 L2 กลาง', count: 0, passed: 0, target: 0, approvedBudget: 0, usedBudget: 0 },
        L3: { key: 'L3', label: '🟣 L3 สูง', count: 0, passed: 0, target: 0, approvedBudget: 0, usedBudget: 0 },
        'อื่นๆ': { key: 'อื่นๆ', label: '⚪ อื่นๆ / ผู้บริหาร', count: 0, passed: 0, target: 0, approvedBudget: 0, usedBudget: 0 },
        unassigned: { key: 'unassigned', label: '⚠️ รอระบุระดับ', count: 0, passed: 0, target: 0, approvedBudget: 0, usedBudget: 0 }
    };
    let totalCount = 0;
    let totalPassed = 0;
    let totalTarget = 0;
    let totalApprovedBudget = 0;
    let totalUsedBudget = 0;

    (Array.isArray(data) ? data : []).forEach(item => {
        if (isInactiveOp(item.Operation_Status)) return;
        const { level: pLevel } = getEffectiveProjectLevel(item);
        const pKey = (pLevel === 'ระดับชาติ' || pLevel === 'ระดับนานาชาติ' || pLevel === 'อื่นๆ') ? pLevel : 'unspecified';
        if (pKey !== projLevelKey) return;

        const { level: tLevel } = getEffectiveTrainingLevel(item);
        const bucket = buckets[tLevel] || buckets.unassigned;
        const passed = parseSafeNumber(item.Passed_People);
        const target = parseSafeNumber(item.Target_People);
        const approvedBudget = parseSafeNumber(item.Approved_Budget);
        const usedBudget = parseSafeNumber(item.Used_Budget);

        bucket.count += 1;
        bucket.passed += passed;
        bucket.target += target;
        bucket.approvedBudget += approvedBudget;
        bucket.usedBudget += usedBudget;
        totalCount += 1;
        totalPassed += passed;
        totalTarget += target;
        totalApprovedBudget += approvedBudget;
        totalUsedBudget += usedBudget;
    });

    return { buckets, totalCount, totalPassed, totalTarget, totalApprovedBudget, totalUsedBudget };
}

function computeProjectLevelRoleBreakdown(data, projLevelKey) {
    const buckets = {
        coach: { key: 'coach', label: '📣 อบรมผู้ฝึกสอน', count: 0, passed: 0, target: 0, approvedBudget: 0, usedBudget: 0 },
        referee: { key: 'referee', label: '⚖️ อบรมผู้ตัดสิน', count: 0, passed: 0, target: 0, approvedBudget: 0, usedBudget: 0 },
        abroad: { key: 'abroad', label: '✈️ ส่งไปต่างประเทศ', count: 0, passed: 0, target: 0, approvedBudget: 0, usedBudget: 0 },
        specialist: { key: 'specialist', label: '🎯 บุคลากรเฉพาะทาง', count: 0, passed: 0, target: 0, approvedBudget: 0, usedBudget: 0 },
        other: { key: 'other', label: '📌 อื่นๆ / กกท.', count: 0, passed: 0, target: 0, approvedBudget: 0, usedBudget: 0 }
    };
    let totalCount = 0;
    let totalPassed = 0;
    let totalTarget = 0;
    let totalApprovedBudget = 0;
    let totalUsedBudget = 0;

    (Array.isArray(data) ? data : []).forEach(item => {
        if (isInactiveOp(item.Operation_Status)) return;
        const { level: pLevel } = getEffectiveProjectLevel(item);
        const pKey = (pLevel === 'ระดับชาติ' || pLevel === 'ระดับนานาชาติ' || pLevel === 'อื่นๆ') ? pLevel : 'unspecified';
        if (pKey !== projLevelKey) return;

        const roleKey = getEffectiveRoleKeyForBreakdown(item);
        const bucket = buckets[roleKey] || buckets.other;
        const passed = parseSafeNumber(item.Passed_People);
        const target = parseSafeNumber(item.Target_People);
        const approvedBudget = parseSafeNumber(item.Approved_Budget);
        const usedBudget = parseSafeNumber(item.Used_Budget);

        bucket.count += 1;
        bucket.passed += passed;
        bucket.target += target;
        bucket.approvedBudget += approvedBudget;
        bucket.usedBudget += usedBudget;
        totalCount += 1;
        totalPassed += passed;
        totalTarget += target;
        totalApprovedBudget += approvedBudget;
        totalUsedBudget += usedBudget;
    });

    return { buckets, totalCount, totalPassed, totalTarget, totalApprovedBudget, totalUsedBudget };
}

function renderProjectLevelBreakdownPanel(data) {
    const boxMap = {
        'ระดับชาติ': 'card-projlevel-box-national',
        'ระดับนานาชาติ': 'card-projlevel-box-international',
        'อื่นๆ': 'card-projlevel-box-other',
        unspecified: 'card-projlevel-box-unspecified'
    };
    const activeProjKey = selectedProjectLevelBreakdown ? selectedProjectLevelBreakdown.projLevelKey : '';
    Object.keys(boxMap).forEach(k => {
        const box = document.getElementById(boxMap[k]);
        if (!box) return;
        const isActive = Boolean(activeProjKey && k === activeProjKey);
        box.classList.toggle('ring-2', isActive);
        box.classList.toggle('ring-blue-600', isActive);
        box.classList.toggle('shadow-md', isActive);
    });

    const panel = document.getElementById('projectLevelBreakdownPanel');
    if (!panel) return;
    if (!selectedProjectLevelBreakdown) {
        panel.classList.add('hidden');
        panel.innerHTML = '';
        return;
    }

    const sourceList = Array.isArray(data) ? data : (Array.isArray(currentFilteredData) ? currentFilteredData : []);
    const { projLevelKey, title } = selectedProjectLevelBreakdown;
    const isTierMode = (selectedProjectBreakdownMode !== 'role');

    let summaryData;
    let subCardsHtml = '';
    if (isTierMode) {
        summaryData = computeProjectLevelTrainingBreakdown(sourceList, projLevelKey);
        const selectedTrainFilter = (document.getElementById('trainingLevelFilter') || {}).value || '';
        subCardsHtml = renderTierBreakdownSubCardsHtml(summaryData.buckets, selectedTrainFilter, 'handleProjectLevelBreakdownClick', true);
    } else {
        summaryData = computeProjectLevelRoleBreakdown(sourceList, projLevelKey);
        const activeRoleKey = (typeof activeChartFilter !== 'undefined' && activeChartFilter && activeChartFilter.type === 'projectLevelRole' && activeChartFilter.label === projLevelKey)
            ? activeChartFilter.roleKey
            : '';
        subCardsHtml = renderRoleBreakdownSubCardsHtml(summaryData.buckets, activeRoleKey, 'handleProjectLevelRoleBreakdownClick', true);
    }

    const totalPct = summaryData.totalTarget > 0 ? ((summaryData.totalPassed / summaryData.totalTarget) * 100).toFixed(1) : '0.0';
    const totalBudgetPct = summaryData.totalApprovedBudget > 0 ? ((summaryData.totalUsedBudget / summaryData.totalApprovedBudget) * 100).toFixed(1) : '0.0';

    panel.innerHTML = `
        <div class="flex flex-col lg:flex-row lg:items-center justify-between gap-2 border-b border-blue-100 pb-2.5">
            <div class="text-xs sm:text-sm text-blue-950 flex flex-wrap items-center gap-2">
                <span class="font-bold">🔎 ${isTierMode ? 'แยกระดับหลักสูตรภายใน' : 'แยกประเภทกิจกรรมภายใน'} ${escapeHtml(title)}:</span>
                <span class="px-2 py-0.5 rounded-full bg-blue-100 text-blue-900 font-bold text-xs tabular-nums">${summaryData.totalCount.toLocaleString()} โครงการ</span>
                <span class="text-gray-600 text-xs tabular-nums">ผ่านจริง <b class="text-emerald-700">${summaryData.totalPassed.toLocaleString()}</b> / เป้าหมาย <b>${summaryData.totalTarget.toLocaleString()}</b> คน (${totalPct}%)</span>
                <span class="text-gray-600 text-xs tabular-nums">• 💰 งบอนุมัติ <b class="text-blue-900">${summaryData.totalApprovedBudget.toLocaleString()} ฿</b> (ใช้ไป <b class="text-orange-600">${summaryData.totalUsedBudget.toLocaleString()} ฿</b> • ${totalBudgetPct}%)</span>
            </div>
            <div class="flex flex-wrap items-center gap-1.5 shrink-0 no-print">
                <div class="inline-flex rounded-lg bg-white border border-blue-200 p-0.5">
                    <button type="button" onclick="switchProjectLevelBreakdownMode('trainingLevel')" class="px-2.5 py-1 rounded-md text-xs font-bold transition ${isTierMode ? 'bg-blue-900 text-white shadow-xs' : 'text-gray-600 hover:text-blue-900'}">🎓 แยกระดับ L1–L3</button>
                    <button type="button" onclick="switchProjectLevelBreakdownMode('role')" class="px-2.5 py-1 rounded-md text-xs font-bold transition ${!isTierMode ? 'bg-blue-900 text-white shadow-xs' : 'text-gray-600 hover:text-blue-900'}">👥 แยกประเภทกิจกรรม</button>
                </div>
                <button type="button" onclick="scrollToFilteredProjectTable()" class="px-2.5 py-1.5 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-xs font-bold transition shadow-xs">📋 ดูรายการในตาราง ↓</button>
                <button type="button" onclick="closeProjectLevelBreakdownPanel()" class="px-2.5 py-1.5 rounded-lg bg-white hover:bg-gray-100 text-gray-700 border border-gray-300 text-xs font-bold transition">✕ ปิด</button>
            </div>
        </div>
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">${subCardsHtml}</div>
    `;
    panel.classList.remove('hidden');
}

// ======================== 1-Page Executive Dashboard Snapshot PDF (Guest + Logged-in) ========================
const PDF_CARD_STYLES = {
    'ระดับชาติ': { accent: '#f43f5e', valCls: '#be123c', pillBg: '#fff1f2', pillTxt: '#be123c' },
    'ระดับนานาชาติ': { accent: '#0ea5e9', valCls: '#0369a1', pillBg: '#f0f9ff', pillTxt: '#0369a1' },
    'อื่นๆ': { accent: '#64748b', valCls: '#334155', pillBg: '#f1f5f9', pillTxt: '#334155' },
    unspecified: { accent: '#f59e0b', valCls: '#b45309', pillBg: '#fffbeb', pillTxt: '#b45309' },
    L1: { accent: '#10b981', valCls: '#047857', pillBg: '#ecfdf5', pillTxt: '#047857' },
    L2: { accent: '#f59e0b', valCls: '#b45309', pillBg: '#fffbeb', pillTxt: '#b45309' },
    L3: { accent: '#a855f7', valCls: '#7e22ce', pillBg: '#faf5ff', pillTxt: '#7e22ce' },
    unassigned: { accent: '#f43f5e', valCls: '#be123c', pillBg: '#fff1f2', pillTxt: '#be123c' },
    referee: { accent: '#6366f1', valCls: '#4338ca', pillBg: '#eef2ff', pillTxt: '#4338ca' },
    coach: { accent: '#10b981', valCls: '#047857', pillBg: '#ecfdf5', pillTxt: '#047857' },
    abroad: { accent: '#0ea5e9', valCls: '#0369a1', pillBg: '#f0f9ff', pillTxt: '#0369a1' },
    specialist: { accent: '#a855f7', valCls: '#7e22ce', pillBg: '#faf5ff', pillTxt: '#7e22ce' },
    other: { accent: '#94a3b8', valCls: '#334155', pillBg: '#f1f5f9', pillTxt: '#334155' }
};

function renderPdfInsightCardHtml(key, b, unitLabel = 'โครงการ') {
    const st = PDF_CARD_STYLES[key] || PDF_CARD_STYLES.other;
    const app = parseSafeNumber(b.approvedBudget);
    const used = parseSafeNumber(b.usedBudget);
    const bPct = app > 0 ? ((used / app) * 100).toFixed(1) : '0.0';
    return `<div class="snap-card" style="border-left-color:${st.accent}">
        <div class="snap-head">
            <span class="snap-title">${escapeHtml(b.label)}</span>
            <span class="snap-pill" style="background:${st.pillBg};color:${st.pillTxt}">${parseSafeNumber(b.count).toLocaleString()} ${unitLabel}</span>
        </div>
        <div class="snap-ppl" style="color:${st.valCls}">${parseSafeNumber(b.passed).toLocaleString()} <span>/ ${parseSafeNumber(b.target).toLocaleString()} คน</span></div>
        <div class="snap-budget">
            <div class="snap-brow"><span>💰 งบอนุมัติ</span><b style="color:#1e3a8a">${app.toLocaleString()} ฿</b></div>
            <div class="snap-brow sub"><span>ใช้ไป</span><b style="color:#ea580c">${used.toLocaleString()} ฿ (${bPct}%)</b></div>
        </div>
    </div>`;
}

function renderPdfProjectLevelsSection(data) {
    const { buckets } = computeProjectLevelSummary(data);
    const cards = ['ระดับชาติ', 'ระดับนานาชาติ', 'อื่นๆ', 'unspecified'].map(k => renderPdfInsightCardHtml(k, buckets[k], 'โครงการ')).join('');
    return `<div class="sec-box">
        <div class="sec-hdr">
            <span>🌐 สรุปโครงการจำแนกตามระดับโครงการ (งบประมาณ • ผ่านจริง / เป้าหมาย)</span>
            <span class="sec-note">รวม กกท. และ สมาคมกีฬาฯ • ตัดรายการยกเลิก/ไม่ส่งออก</span>
        </div>
        <div class="grid-4">${cards}</div>
    </div>`;
}

function renderPdfTrainingLevelsSection(data) {
    const { buckets } = computeTrainingLevelSummaryData(data);
    const cards = ['L1', 'L2', 'L3', 'อื่นๆ', 'unassigned'].map(k => renderPdfInsightCardHtml(k, buckets[k], 'โครงการ')).join('');
    return `<div class="sec-box">
        <div class="sec-hdr">
            <span>🎓 สรุปหลักสูตรการฝึกอบรมจำแนกตามระดับ L1–L3 (งบประมาณ • ผ่านจริง / เป้าหมาย)</span>
            <span class="sec-note">รวม กกท. และ สมาคมกีฬาฯ • ตัดรายการยกเลิก/ไม่ส่งออก</span>
        </div>
        <div class="grid-5">${cards}</div>
    </div>`;
}

function renderPdfRolesSection(data) {
    const { buckets } = computePersonnelRoleSummaryData(data);
    const cards = ['referee', 'coach', 'abroad', 'specialist', 'other'].map(k => renderPdfInsightCardHtml(k, buckets[k], 'โครงการ')).join('');
    return `<div class="sec-box">
        <div class="sec-hdr">
            <span>👥 สรุปจำนวนบุคลากรสมาคมกีฬาฯ จำแนกตามประเภท (งบประมาณ • ผ่านจริง / เป้าหมาย)</span>
            <span class="sec-note">เฉพาะสมาคมกีฬาฯ • ตัดรายการยกเลิก/ไม่ส่งออก</span>
        </div>
        <div class="grid-5">${cards}</div>
    </div>`;
}

function renderPdfCurrentBreakdownSubPanel(data, tabKey) {
    if (tabKey === 'projectLevels' && selectedProjectLevelBreakdown) {
        const isTierMode = (selectedProjectBreakdownMode !== 'role');
        const sd = isTierMode
            ? computeProjectLevelTrainingBreakdown(data, selectedProjectLevelBreakdown.projLevelKey)
            : computeProjectLevelRoleBreakdown(data, selectedProjectLevelBreakdown.projLevelKey);
        const keys = isTierMode ? ['L1', 'L2', 'L3', 'อื่นๆ', 'unassigned'] : ['coach', 'referee', 'abroad', 'specialist', 'other'];
        const cards = keys.map(k => renderPdfInsightCardHtml(k, sd.buckets[k], isTierMode ? 'โครงการ' : 'รายการ')).join('');
        return `<div class="sub-box">
            <div class="sub-hdr">🔎 ${isTierMode ? 'แยกระดับหลักสูตรภายใน' : 'แยกประเภทกิจกรรมภายใน'} ${escapeHtml(selectedProjectLevelBreakdown.title)} (${sd.totalCount.toLocaleString()} โครงการ • งบอนุมัติ ${sd.totalApprovedBudget.toLocaleString()} ฿)</div>
            <div class="grid-5">${cards}</div>
        </div>`;
    }
    if (tabKey === 'levels' && selectedTrainingLevelBreakdown) {
        const isRoleMode = (selectedTrainingBreakdownMode !== 'projectLevel');
        const sd = isRoleMode
            ? computeTrainingLevelRoleBreakdown(data, selectedTrainingLevelBreakdown.levelKey)
            : computeTrainingLevelProjectBreakdown(data, selectedTrainingLevelBreakdown.levelKey);
        const keys = isRoleMode ? ['coach', 'referee', 'abroad', 'specialist', 'other'] : ['ระดับชาติ', 'ระดับนานาชาติ', 'อื่นๆ', 'unspecified'];
        const cards = keys.map(k => renderPdfInsightCardHtml(k, sd.buckets[k], isRoleMode ? 'รายการ' : 'โครงการ')).join('');
        return `<div class="sub-box">
            <div class="sub-hdr">🔎 ${isRoleMode ? 'แยกประเภทกิจกรรมภายใน' : 'แยกระดับโครงการภายใน'} ${escapeHtml(selectedTrainingLevelBreakdown.title)} (${sd.totalCount.toLocaleString()} โครงการ • งบอนุมัติ ${sd.totalApprovedBudget.toLocaleString()} ฿)</div>
            <div class="${isRoleMode ? 'grid-5' : 'grid-4'}">${cards}</div>
        </div>`;
    }
    if (tabKey === 'roles' && selectedRoleBreakdown) {
        const isTierMode = (selectedRoleBreakdownMode !== 'projectLevel');
        const sd = isTierMode
            ? computeRoleTrainingBreakdown(data, selectedRoleBreakdown.roleKey)
            : computeRoleProjectBreakdown(data, selectedRoleBreakdown.roleKey);
        const keys = isTierMode ? ['L1', 'L2', 'L3', 'อื่นๆ', 'unassigned'] : ['ระดับชาติ', 'ระดับนานาชาติ', 'อื่นๆ', 'unspecified'];
        const cards = keys.map(k => renderPdfInsightCardHtml(k, sd.buckets[k], 'โครงการ')).join('');
        return `<div class="sub-box">
            <div class="sub-hdr">🔎 ${isTierMode ? 'แยกระดับ L1–L3 ภายใน' : 'แยกระดับโครงการภายใน'} ${escapeHtml(selectedRoleBreakdown.roleTitle)} (${sd.totalCount.toLocaleString()} โครงการ • งบอนุมัติ ${sd.totalApprovedBudget.toLocaleString()} ฿)</div>
            <div class="${isTierMode ? 'grid-5' : 'grid-4'}">${cards}</div>
        </div>`;
    }
    return '';
}

function renderPdfAgencySection(data, categoryFilter, coordFilter) {
    const satData = (categoryFilter === '' && !coordFilter) ? data.filter(i => (i.Main_Category || '').includes('การกีฬา')) : categoryFilter === 'กกท.' ? data : [];
    const assocData = (categoryFilter === '' || coordFilter) ? data.filter(i => (i.Main_Category || '').includes('สมาคมกีฬา')) : categoryFilter === 'สมาคมกีฬา' ? data : [];
    const calcSet = (list) => {
        const active = list.filter(i => !isNotSubmittedOp(i.Operation_Status));
        const app = active.reduce((s, i) => s + parseSafeNumber(i.Approved_Budget), 0);
        const used = active.reduce((s, i) => s + parseSafeNumber(i.Used_Budget), 0);
        const target = active.reduce((s, i) => s + parseSafeNumber(i.Target_People), 0);
        const passed = active.reduce((s, i) => s + parseSafeNumber(i.Passed_People), 0);
        return { app, used, rem: app - used, target, passed, count: list.length };
    };
    const renderRow = (title, s) => `<div class="sec-box" style="margin-bottom:8px">
        <div class="sec-hdr"><span>${title} (${s.count.toLocaleString()} โครงการ)</span></div>
        <div class="grid-4">
            <div class="snap-card" style="border-left-color:#1e3a8a"><div class="snap-title">งบประมาณอนุมัติรวม</div><div class="snap-ppl" style="color:#1e293b">${s.app.toLocaleString()} ฿</div></div>
            <div class="snap-card" style="border-left-color:#f97316"><div class="snap-title">งบประมาณที่ใช้ไป</div><div class="snap-ppl" style="color:#ea580c">${s.used.toLocaleString()} ฿</div></div>
            <div class="snap-card" style="border-left-color:#eab308"><div class="snap-title">งบประมาณคงเหลือ</div><div class="snap-ppl" style="color:${s.rem < 0 ? '#dc2626' : '#2563eb'}">${s.rem.toLocaleString()} ฿</div></div>
            <div class="snap-card" style="border-left-color:#10b981"><div class="snap-title">ผู้ผ่านการอบรม / เป้าหมาย</div><div class="snap-ppl" style="color:#059669">${s.passed.toLocaleString()} <span>/ ${s.target.toLocaleString()} คน</span></div></div>
        </div>
    </div>`;
    let out = '';
    if (categoryFilter !== 'สมาคมกีฬา' && !coordFilter) out += renderRow('🏢 การกีฬาแห่งประเทศไทย (กกท.)', calcSet(satData));
    if (categoryFilter !== 'กกท.') out += renderRow('🏅 สมาคมกีฬาแห่งประเทศไทย', calcSet(assocData));
    return out;
}

function renderPdfStatusOverviewSection(data, stats) {
    const payCounts = {};
    data.forEach(i => {
        const p = String(i.Payment_Status || '').trim() || 'ไม่ระบุ';
        payCounts[p] = (payCounts[p] || 0) + 1;
    });
    const payEntries = Object.keys(payCounts).map(k => `<div class="snap-brow"><span>${escapeHtml(k)}</span><b>${payCounts[k].toLocaleString()} โครงการ</b></div>`).join('');
    return `<div class="sec-box">
        <div class="sec-hdr"><span>📊 สรุปสถานะการดำเนินงานและการเบิกจ่าย</span><span class="sec-note">จากโครงการทั้งหมด ${data.length.toLocaleString()} โครงการในช่วงที่เลือก</span></div>
        <div class="grid-2">
            <div class="snap-card" style="border-left-color:#4f46e5">
                <div class="snap-title" style="margin-bottom:4px">สถานะการดำเนินงาน</div>
                <div class="snap-brow"><span>✅ ดำเนินงานเสร็จสิ้น</span><b style="color:#047857">${stats.done.toLocaleString()} โครงการ</b></div>
                <div class="snap-brow"><span>⏳ อยู่ระหว่างดำเนินการ</span><b style="color:#b45309">${stats.prog.toLocaleString()} โครงการ</b></div>
                <div class="snap-brow"><span>❌ ยกเลิก / 🚫 ไม่ส่ง</span><b style="color:#be123c">${stats.cancel.toLocaleString()} / ${stats.notSub.toLocaleString()} โครงการ</b></div>
            </div>
            <div class="snap-card" style="border-left-color:#059669">
                <div class="snap-title" style="margin-bottom:4px">สถานะการเบิกจ่ายงบประมาณ</div>
                ${payEntries}
            </div>
        </div>
    </div>`;
}

function buildDashboardSnapshotPdfHtml(mode = 'current') {
    const data = Array.isArray(currentFilteredData) ? currentFilteredData : [];
    const yearFilter = (document.getElementById('globalFilterYear') || {}).value || '';
    const categoryFilter = (document.getElementById('globalFilterCategory') || {}).value || '';
    const coordFilter = (document.getElementById('globalFilterCoordinator') || {}).value || '';

    let app = 0, used = 0, target = 0, passed = 0, done = 0, prog = 0, cancel = 0, notSub = 0;
    data.forEach(item => {
        const isCancel = item.Operation_Status === 'ยกเลิก';
        const isNotSub = isNotSubmittedOp(item.Operation_Status);
        const isInactive = isCancel || isNotSub;
        if (!isNotSub) {
            app += parseSafeNumber(item.Approved_Budget);
            used += parseSafeNumber(item.Used_Budget);
        }
        if (!isInactive) {
            target += parseSafeNumber(item.Target_People);
            passed += parseSafeNumber(item.Passed_People);
        }
        if (item.Operation_Status === 'ดำเนินงานเสร็จสิ้น') done++;
        else if (isCancel) cancel++;
        else if (isNotSub) notSub++;
        else prog++;
    });

    const rem = app - used;
    const budgetPct = app > 0 ? ((used / app) * 100).toFixed(1) : '0.0';
    const peoplePct = target > 0 ? ((passed / target) * 100).toFixed(1) : '0.0';
    const cov = getInactiveAssociationsContext();
    const totalScopeAssocs = cov.scopedAssociations.length;
    const activeScopeAssocs = totalScopeAssocs - cov.inactiveAssociations.length;
    const assocCovPct = totalScopeAssocs > 0 ? ((activeScopeAssocs / totalScopeAssocs) * 100).toFixed(0) : '0';

    const scopeParts = [yearFilter ? `ประจำปีงบประมาณ พ.ศ. ${yearFilter}` : 'รวมทุกปีงบประมาณ'];
    if (categoryFilter === 'กกท.') scopeParts.push('เฉพาะ กกท.');
    else if (categoryFilter === 'สมาคมกีฬา') scopeParts.push('เฉพาะสมาคมกีฬาฯ');
    else scopeParts.push('กกท. และ สมาคมกีฬาฯ');
    if (coordFilter === UNASSIGNED_COORD_KEY) scopeParts.push('ผู้ประสานงาน: ยังไม่ระบุ');
    else if (coordFilter) scopeParts.push(`ผู้ประสานงาน: ${coordFilter}`);
    else if (typeof isStaff === 'function' && isStaff() && currentUser) scopeParts.push(currentUser.displayName);

    const lastSyncEl = document.getElementById('lastSyncText');
    const syncInfo = lastSyncEl && lastSyncEl.innerText ? lastSyncEl.innerText.trim() : '';
    const printedAt = new Date().toLocaleString('th-TH', { year: 'numeric', month: 'short', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false }) + ' น.';
    const actorLabel = (typeof currentUser !== 'undefined' && currentUser && currentUser.displayName) ? currentUser.displayName : 'ผู้เข้าชมทั่วไป';

    const curTab = (typeof activeDashboardInsightTab !== 'undefined' && activeDashboardInsightTab) ? activeDashboardInsightTab : 'charts';
    const isAll3 = (mode === 'all3');
    let bodySectionsHtml = '';
    if (isAll3) {
        bodySectionsHtml = renderPdfProjectLevelsSection(data)
            + renderPdfTrainingLevelsSection(data)
            + (categoryFilter === 'กกท.' ? '' : renderPdfRolesSection(data));
    } else if (curTab === 'projectLevels') {
        bodySectionsHtml = renderPdfProjectLevelsSection(data) + renderPdfCurrentBreakdownSubPanel(data, curTab);
    } else if (curTab === 'levels') {
        bodySectionsHtml = renderPdfTrainingLevelsSection(data) + renderPdfCurrentBreakdownSubPanel(data, curTab);
    } else if (curTab === 'roles') {
        bodySectionsHtml = (categoryFilter === 'กกท.' ? '<div class="sec-box"><div class="sec-hdr"><span>👥 มุมมองประเภทบุคลากรเฉพาะสมาคมกีฬาฯ (ตัวกรองปัจจุบันเลือกเฉพาะ กกท.)</span></div></div>' : renderPdfRolesSection(data) + renderPdfCurrentBreakdownSubPanel(data, curTab));
    } else if (curTab === 'agency') {
        bodySectionsHtml = renderPdfAgencySection(data, categoryFilter, coordFilter);
    } else {
        bodySectionsHtml = renderPdfStatusOverviewSection(data, { done, prog, cancel, notSub });
    }

    const assocCardHtml = categoryFilter === 'กกท.'
        ? `<div class="kpi-card" style="border-left-color:#f59e0b"><div class="kpi-top"><span>🏢 หน่วยงานที่รับผิดชอบ</span></div><div class="kpi-big" style="color:#b45309">กกท.</div><div class="kpi-foot">แสดงเฉพาะโครงการการกีฬาแห่งประเทศไทย</div></div>`
        : `<div class="kpi-card" style="border-left-color:#f59e0b"><div class="kpi-top"><span>🏅 ความครอบคลุมสมาคมกีฬาฯ</span><span class="kpi-pill" style="background:#fffbeb;color:#92400e">${assocCovPct}%</span></div><div class="kpi-big" style="color:#b45309">${activeScopeAssocs} <span class="kpi-unit">/ ${totalScopeAssocs} สมาคม</span></div><div class="kpi-foot">สมาคมกีฬาที่มีโครงการในช่วงที่เลือก</div></div>`;

    const modeBadgeText = isAll3 ? 'รายงานสรุป 1 หน้า (ครบ 3 มิติ)' : 'รายงานสรุป 1 หน้า (ตามหน้าจอที่เลือก)';

    return `<!DOCTYPE html>
<html lang="th">
<head>
<meta charset="UTF-8">
<title>รายงานสรุปภาพรวม SRTD ${escapeHtml(scopeParts.join(' '))}</title>
<link href="https://fonts.googleapis.com/css2?family=Prompt:wght@300;400;500;600;700&display=swap" rel="stylesheet">
<style>
@page { size: A4 landscape; margin: 8mm; }
* { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
body { font-family: 'Prompt', sans-serif; margin: 0; padding: 12px; background: #eef2f7; color: #1e293b; font-size: 10px; }
.bar { max-width: 1120px; margin: 0 auto 10px; background: #1e293b; color: #fff; padding: 8px 14px; border-radius: 10px; display: flex; justify-content: space-between; align-items: center; }
.bar button { border: none; padding: 6px 12px; border-radius: 7px; font-family: 'Prompt', sans-serif; font-weight: 600; cursor: pointer; font-size: 11.5px; margin-left: 6px; }
.btn-p { background: #eab308; color: #1e3a8a; }
.btn-c { background: #475569; color: #fff; }
.wrap { max-width: 1120px; margin: 0 auto; background: #fff; padding: ${isAll3 ? '12px 15px' : '15px 18px'}; border-radius: 12px; box-shadow: 0 6px 20px rgba(0,0,0,0.08); }
.hdr { background: linear-gradient(135deg, #1e3a8a 0%, #1d4ed8 100%); color: #fff; padding: ${isAll3 ? '9px 14px' : '11px 16px'}; border-radius: 10px; border-bottom: 3px solid #eab308; display: flex; justify-content: space-between; align-items: center; margin-bottom: ${isAll3 ? '9px' : '12px'}; }
.hdr h1 { margin: 0 0 2px; font-size: ${isAll3 ? '14.5px' : '16px'}; }
.kpi-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 9px; margin-bottom: ${isAll3 ? '9px' : '12px'}; }
.kpi-blue { background: linear-gradient(135deg, #1e3a8a 0%, #1e40af 100%); color: #fff; border-radius: 10px; padding: ${isAll3 ? '9px 11px' : '11px 13px'}; display: flex; flex-direction: column; justify-content: space-between; }
.kpi-card { background: #fff; border: 1px solid #e2e8f0; border-left: 4px solid #cbd5e1; border-radius: 10px; padding: ${isAll3 ? '9px 11px' : '11px 13px'}; display: flex; flex-direction: column; justify-content: space-between; }
.kpi-top { display: flex; justify-content: space-between; align-items: center; gap: 6px; font-size: 10px; color: #64748b; font-weight: 600; }
.kpi-blue .kpi-top { color: #dbeafe; }
.kpi-pill { padding: 2px 7px; border-radius: 999px; font-size: 9.5px; font-weight: 700; white-space: nowrap; }
.kpi-big { font-size: ${isAll3 ? '18px' : '21px'}; font-weight: 700; line-height: 1.2; margin: 4px 0; font-variant-numeric: tabular-nums; }
.kpi-unit { font-size: 11px; color: #94a3b8; font-weight: 500; }
.kpi-foot { font-size: 9.5px; color: #64748b; display: flex; justify-content: space-between; gap: 6px; flex-wrap: wrap; }
.kpi-blue .kpi-foot { color: #dbeafe; border-top: 1px solid rgba(255,255,255,0.2); padding-top: 4px; }
.kpi-pills-row { display: flex; flex-wrap: wrap; gap: 4px; font-size: 9.5px; font-weight: 700; }
.mini-badge { padding: 2px 6px; border-radius: 5px; }
.sec-box { border: 1px solid #e2e8f0; border-radius: 10px; padding: ${isAll3 ? '8px 10px' : '10px 12px'}; margin-bottom: ${isAll3 ? '7px' : '10px'}; background: #fff; break-inside: avoid; }
.sec-hdr { display: flex; justify-content: space-between; align-items: center; gap: 8px; font-size: ${isAll3 ? '11px' : '12px'}; font-weight: 700; color: #1e40af; margin-bottom: ${isAll3 ? '6px' : '8px'}; }
.sec-note { font-size: 9px; font-weight: 400; color: #64748b; }
.sub-box { border: 1px solid #bfdbfe; background: #f8fafc; border-radius: 10px; padding: 9px 11px; margin-bottom: 8px; break-inside: avoid; }
.sub-hdr { font-size: 11px; font-weight: 700; color: #1e3a8a; border-bottom: 1px solid #dbeafe; padding-bottom: 5px; margin-bottom: 7px; }
.grid-2 { display: grid; grid-template-columns: repeat(2, 1fr); gap: 8px; }
.grid-4 { display: grid; grid-template-columns: repeat(4, 1fr); gap: ${isAll3 ? '7px' : '9px'}; }
.grid-5 { display: grid; grid-template-columns: repeat(5, 1fr); gap: ${isAll3 ? '7px' : '8px'}; }
.snap-card { background: #fff; border: 1px solid #e2e8f0; border-left: 4px solid #cbd5e1; border-radius: 8px; padding: ${isAll3 ? '6px 8px' : '8px 10px'}; }
.snap-head { display: flex; justify-content: space-between; align-items: center; gap: 4px; }
.snap-title { font-size: ${isAll3 ? '9.5px' : '10.5px'}; font-weight: 600; color: #334155; }
.snap-pill { padding: 1px 6px; border-radius: 999px; font-size: 9px; font-weight: 700; white-space: nowrap; }
.snap-ppl { font-size: ${isAll3 ? '14px' : '16px'}; font-weight: 700; margin: ${isAll3 ? '3px 0' : '5px 0'}; font-variant-numeric: tabular-nums; }
.snap-ppl span { font-size: 9.5px; color: #94a3b8; font-weight: 500; }
.snap-budget { border-top: 1px solid #f1f5f9; padding-top: 4px; margin-top: 3px; font-variant-numeric: tabular-nums; }
.snap-brow { display: flex; justify-content: space-between; align-items: center; gap: 4px; font-size: ${isAll3 ? '9px' : '10px'}; color: #475569; }
.snap-brow.sub { font-size: ${isAll3 ? '8.5px' : '9.5px'}; color: #64748b; }
.footer-note { margin-top: 4px; font-size: 8.5px; color: #64748b; display: flex; justify-content: space-between; gap: 8px; }
@media print { body { background: #fff; padding: 0; } .wrap { box-shadow: none; padding: 0; max-width: 100%; } .no-print { display: none !important; } }
</style>
</head>
<body>
<div class="bar no-print">
    <div>📄 ${escapeHtml(modeBadgeText)} (A4 แนวนอน) — กด <b>บันทึกเป็น PDF / พิมพ์</b> แล้วเลือก <b>Save as PDF</b></div>
    <div><button class="btn-p" onclick="window.print()">🖨️ บันทึกเป็น PDF / พิมพ์</button><button class="btn-c" onclick="window.close()">✖ ปิด</button></div>
</div>
<div class="wrap">
    <div class="hdr">
        <div>
            <h1>📊 รายงานสรุปภาพรวม Smart Real-Time Dashboard (SRTD)</h1>
            <div style="font-size:10.5px;opacity:.94">${escapeHtml(scopeParts.join(' • '))}</div>
        </div>
        <div style="text-align:right;font-size:9.5px;line-height:1.45">
            <div><b>${escapeHtml(modeBadgeText)}</b></div>
            ${syncInfo ? `<div>${escapeHtml(syncInfo)}</div>` : ''}
            <div><b>พิมพ์เมื่อ:</b> ${escapeHtml(printedAt)} • <b>โดย:</b> ${escapeHtml(actorLabel)}</div>
        </div>
    </div>

    <div class="kpi-grid">
        <div class="kpi-blue">
            <div class="kpi-top"><span>💰 งบประมาณอนุมัติรวม</span><span class="kpi-pill" style="background:rgba(255,255,255,0.2);color:#fff">เบิกจ่าย ${budgetPct}%</span></div>
            <div class="kpi-big" style="color:#fff">${app.toLocaleString()} ฿</div>
            <div class="kpi-foot"><span>ใช้ไป: ${used.toLocaleString()} ฿</span><span>คงเหลือ: ${rem.toLocaleString()} ฿</span></div>
        </div>
        <div class="kpi-card" style="border-left-color:#10b981">
            <div class="kpi-top"><span>👥 ผู้ผ่านการอบรม / เป้าหมาย</span><span class="kpi-pill" style="background:#ecfdf5;color:#047857">${peoplePct}%</span></div>
            <div class="kpi-big" style="color:#047857">${passed.toLocaleString()} <span class="kpi-unit">/ ${target.toLocaleString()} คน</span></div>
            <div class="kpi-foot">ตัดรายการยกเลิก/ไม่ส่งออกจากการคำนวณ</div>
        </div>
        <div class="kpi-card" style="border-left-color:#6366f1">
            <div class="kpi-top"><span>📁 โครงการทั้งหมดในช่วงที่เลือก</span></div>
            <div class="kpi-big" style="color:#312e81">${data.length.toLocaleString()} โครงการ</div>
            <div class="kpi-pills-row">
                <span class="mini-badge" style="background:#d1fae5;color:#047857">✅ เสร็จสิ้น ${done}</span>
                <span class="mini-badge" style="background:#fef3c7;color:#92400e">⏳ ดำเนินงาน ${prog}</span>
                <span class="mini-badge" style="background:#ffe4e6;color:#be123c">❌ ยกเลิก ${cancel}${notSub > 0 ? ` | 🚫 ไม่ส่ง ${notSub}` : ''}</span>
            </div>
        </div>
        ${assocCardHtml}
    </div>

    ${bodySectionsHtml}

    <div class="footer-note">
        <span>หมายเหตุ: การ์ดจำแนกมิติตัดรายการยกเลิกและไม่ส่งจัดอบรมออกจากการคำนวณ</span>
        <span>SRTD • Smart Real-Time Dashboard</span>
    </div>
</div>
<script>(function(){const t=()=>setTimeout(()=>window.print(),350);if(document.fonts&&document.fonts.ready)document.fonts.ready.then(t).catch(t);else window.addEventListener('load',t);})();<\/script>
</body>
</html>`;
}

function exportDashboardSnapshotPdf(mode = 'current') {
    const data = Array.isArray(currentFilteredData) ? currentFilteredData : [];
    if (data.length === 0) {
        showToast('ไม่มีข้อมูลโครงการสำหรับสร้างรายงาน PDF ในช่วงที่เลือก', true);
        return;
    }
    const html = buildDashboardSnapshotPdfHtml(mode);
    const win = window.open('', '_blank', 'width=1240,height=860');
    if (!win) {
        showToast('เบราว์เซอร์บล็อกหน้าต่างป๊อปอัป กรุณาอนุญาต Pop-up แล้วลองใหม่อีกครั้ง', true);
        return;
    }
    win.document.open();
    win.document.write(html);
    win.document.close();
}
