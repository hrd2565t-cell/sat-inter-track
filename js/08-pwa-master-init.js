// Module: js/08-pwa-master-init.js — PWA Install/Update, Master Data & Ops Console & App Bootstrap (initApp)
// 🌟 Mobile PWA Shell + Install Prompt + Auto-Update Controller 🌟
let deferredInstallPrompt = null;
let pendingSwRegistration = null;
let swReloading = false;
const PWA_INSTALL_DISMISS_KEY = 'srtd_pwa_install_dismissed_at';

function isStandaloneMode() {
    return window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
}

function isIosDevice() {
    const ua = window.navigator.userAgent || '';
    return /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
}

function shouldShowInstallBanner() {
    if (isStandaloneMode()) return false;
    try {
        const dismissedAt = parseInt(localStorage.getItem(PWA_INSTALL_DISMISS_KEY) || '0', 10);
        if (dismissedAt && (Date.now() - dismissedAt) < (7 * 24 * 60 * 60 * 1000)) return false;
    } catch (e) {}
    return Boolean(deferredInstallPrompt) || isIosDevice();
}

function updateInstallUiVisibility() {
    const standalone = isStandaloneMode();
    const headerInstallBtn = document.getElementById('btn-mobile-install');
    const banner = document.getElementById('pwaInstallBanner');
    const moreInstallBtn = document.getElementById('more-btn-install');

    if (headerInstallBtn) {
        const showTopBtn = !standalone && (Boolean(deferredInstallPrompt) || isIosDevice());
        headerInstallBtn.classList.toggle('hidden', !showTopBtn);
    }
    if (banner) {
        banner.classList.toggle('hidden', !shouldShowInstallBanner());
    }
    if (moreInstallBtn) {
        moreInstallBtn.classList.toggle('hidden', standalone);
    }
}

window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
    updateInstallUiVisibility();
});

window.addEventListener('appinstalled', () => {
    deferredInstallPrompt = null;
    updateInstallUiVisibility();
    showToast('ติดตั้งแอป SRTD ลงหน้าจอมือถือสำเร็จ!');
});

async function openInstallAppFlow() {
    if (isStandaloneMode()) {
        showToast('คุณกำลังใช้งานในโหมด Application อยู่แล้ว');
        return;
    }
    if (deferredInstallPrompt) {
        try {
            deferredInstallPrompt.prompt();
            const choice = await deferredInstallPrompt.userChoice;
            if (choice && choice.outcome === 'accepted') {
                deferredInstallPrompt = null;
                updateInstallUiVisibility();
            }
        } catch (err) {
            console.warn('Install prompt error:', err);
        }
        return;
    }
    if (isIosDevice()) {
        openIosInstallModal();
        return;
    }
    showToast('เปิดเมนูเบราว์เซอร์ (⋮) แล้วเลือก "เพิ่มลงหน้าจอหลัก / Install App"', false);
}

function dismissInstallBanner() {
    try { localStorage.setItem(PWA_INSTALL_DISMISS_KEY, String(Date.now())); } catch (e) {}
    const banner = document.getElementById('pwaInstallBanner');
    if (banner) banner.classList.add('hidden');
}

function openIosInstallModal() {
    const modal = document.getElementById('iosInstallModal');
    if (!modal) return;
    modal.classList.remove('hidden');
}

function closeIosInstallModal() {
    const modal = document.getElementById('iosInstallModal');
    if (!modal) return;
    modal.classList.add('hidden');
}

function handleMobileHeaderAuthClick() {
    if (isLoggedIn()) {
        toggleMobileMoreSheet();
    } else {
        openLoginModal();
    }
}

function toggleMobileMoreSheet() {
    const sheet = document.getElementById('mobileMoreSheet');
    if (!sheet) return;
    sheet.classList.toggle('hidden');
}

function closeMobileMoreSheet() {
    const sheet = document.getElementById('mobileMoreSheet');
    if (sheet) sheet.classList.add('hidden');
}

function syncMobileBottomNavActive(tabName) {
    const navIds = ['dashboard', 'analytics', 'tracker', 'form', 'more'];
    const activeKey = ['dashboard', 'analytics', 'tracker', 'form'].includes(tabName) ? tabName : 'more';
    navIds.forEach(key => {
        const el = document.getElementById(`mnav-${key}`);
        if (!el) return;
        const isActive = (key === activeKey);
        el.classList.toggle('text-blue-900', isActive);
        el.classList.toggle('font-bold', isActive);
        el.classList.toggle('text-gray-500', !isActive);
        el.classList.toggle('font-medium', !isActive);
        const bar = el.querySelector('.mnav-indicator');
        if (bar) bar.classList.toggle('opacity-0', !isActive);
    });
}

function syncMobileAuthAndInstallUI() {
    const subEl = document.getElementById('mobileHeaderSubtitle');
    const authBtn = document.getElementById('btn-mobile-auth');
    const mTracker = document.getElementById('mnav-tracker');
    const mForm = document.getElementById('mnav-form');
    const moreUserCard = document.getElementById('mobileMoreUserCard');
    const moreAudit = document.getElementById('more-btn-audit');
    const morePersonnel = document.getElementById('more-btn-personnel');
    const moreUsers = document.getElementById('more-btn-users');
    const moreMaster = document.getElementById('more-btn-master');
    const moreExecPdf = document.getElementById('more-btn-exec-pdf');
    const morePwd = document.getElementById('more-btn-pwd');
    const moreLogin = document.getElementById('more-btn-login');
    const moreLogout = document.getElementById('more-btn-logout');

    if (isLoggedIn()) {
        const roleTag = isAdmin() ? 'ADMIN' : isExecutive() ? 'ผู้บริหาร' : 'STAFF';
        if (subEl) subEl.innerText = `${currentUser.displayName} (${roleTag})`;
        if (authBtn) {
            authBtn.innerText = `👤 ${currentUser.displayName}`;
            authBtn.className = 'px-2.5 py-1.5 rounded-lg bg-blue-800 hover:bg-blue-700 border border-yellow-400/60 text-yellow-300 text-xs font-bold shadow-sm transition truncate max-w-[120px]';
        }
        if (moreUserCard) {
            const roleIcon = isExecutive() ? '🏛️' : isAdmin() ? '👑' : '👤';
            const assocNote = isStaff()
                ? `รับผิดชอบ ${(currentUser.allowedAssociations || []).length} สมาคม${currentUser.allowSat ? ' + กกท.' : ''}`
                : isExecutive()
                    ? `สิทธิ์ผู้บริหาร (ดูภาพรวม + ติดตามงาน ${Object.keys(COORDINATORS_MAP).length} ท่าน)`
                    : 'สิทธิ์ผู้ดูแลระบบเต็มรูปแบบ';
            moreUserCard.innerHTML = `<div class="flex items-center gap-3"><div class="w-10 h-10 rounded-full bg-blue-900 text-yellow-300 flex items-center justify-center text-lg shrink-0">${roleIcon}</div><div class="min-w-0"><div class="font-bold text-sm text-blue-900 truncate">${escapeHtml(currentUser.displayName)} <span class="text-xs font-semibold text-indigo-600">(${roleTag})</span></div><div class="text-xs text-gray-500 truncate">${escapeHtml(assocNote)}</div></div></div>`;
        }
    } else {
        if (subEl) subEl.innerText = 'มุมมองสาธารณะ (ดูอย่างเดียว)';
        if (authBtn) {
            authBtn.innerText = '🔐 เข้าสู่ระบบ';
            authBtn.className = 'px-2.5 py-1.5 rounded-lg bg-gray-700 hover:bg-gray-600 border border-gray-500 text-white text-xs font-semibold shadow-sm transition whitespace-nowrap';
        }
        if (moreUserCard) {
            moreUserCard.innerHTML = `<div class="flex items-center justify-between gap-2"><div><div class="font-bold text-sm text-gray-800">ยังไม่ได้เข้าสู่ระบบ</div><div class="text-xs text-gray-500">เข้าสู่ระบบเพื่อบันทึก แก้ไข หรือดูติดตามงาน</div></div><button type="button" onclick="closeMobileMoreSheet(); openLoginModal();" class="px-3 py-2 rounded-xl bg-blue-700 text-white text-xs font-bold shrink-0">🔐 เข้าสู่ระบบ</button></div>`;
        }
    }

    if (mTracker) mTracker.classList.toggle('hidden', !canViewTracker());
    if (mForm) mForm.classList.toggle('hidden', !canWriteAnyProject());
    if (moreAudit) moreAudit.classList.toggle('hidden', !isLoggedIn());
    if (morePersonnel) morePersonnel.classList.toggle('hidden', !isLoggedIn());
    if (moreUsers) moreUsers.classList.toggle('hidden', !isAdmin());
    if (moreMaster) moreMaster.classList.toggle('hidden', !isAdmin());
    if (moreExecPdf) moreExecPdf.classList.toggle('hidden', !isLoggedIn());
    if (morePwd) morePwd.classList.toggle('hidden', !isLoggedIn());
    if (moreLogin) moreLogin.classList.toggle('hidden', isLoggedIn());
    if (moreLogout) moreLogout.classList.toggle('hidden', !isLoggedIn());

    updateInstallUiVisibility();
}

function showPwaUpdateBanner(reg) {
    pendingSwRegistration = reg;
    const banner = document.getElementById('pwaUpdateBanner');
    if (banner) banner.classList.remove('hidden');
}

function dismissPwaUpdateBanner() {
    const banner = document.getElementById('pwaUpdateBanner');
    if (banner) banner.classList.add('hidden');
}

function applyPwaUpdate() {
    if (pendingSwRegistration && pendingSwRegistration.waiting) {
        pendingSwRegistration.waiting.postMessage({ type: 'SKIP_WAITING' });
    } else {
        window.location.reload();
    }
}

let activeSwRegistration = null;
let lastSwUpdateCheckAt = 0;

function checkForPwaUpdate(force = false) {
    if (!activeSwRegistration || typeof activeSwRegistration.update !== 'function') return;
    const now = Date.now();
    if (!force && (now - lastSwUpdateCheckAt) < 30000) return;
    lastSwUpdateCheckAt = now;
    try {
        activeSwRegistration.update().catch(() => {});
    } catch (e) {}
}

function registerPwaServiceWorker() {
    navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(reg => {
        activeSwRegistration = reg;
        if (reg.waiting && navigator.serviceWorker.controller) {
            showPwaUpdateBanner(reg);
        }
        reg.addEventListener('updatefound', () => {
            const newWorker = reg.installing;
            if (!newWorker) return;
            newWorker.addEventListener('statechange', () => {
                if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
                    showPwaUpdateBanner(reg);
                }
            });
        });
    }).catch(err => {
        console.log('Service Worker registration failed: ', err);
    });
}

if ('serviceWorker' in navigator) {
    if (document.readyState === 'complete') {
        registerPwaServiceWorker();
    } else {
        window.addEventListener('load', registerPwaServiceWorker);
    }

    document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') {
            checkForPwaUpdate(false);
        }
    });
    window.addEventListener('focus', () => checkForPwaUpdate(false));
    if (typeof setInterval === 'function') {
        setInterval(() => {
            if (document.visibilityState === 'visible') {
                checkForPwaUpdate(false);
            }
        }, 3 * 60 * 1000);
    }

    navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (swReloading) return;
        swReloading = true;
        window.location.reload();
    });
}

// ======================== Master Data Management Controller (ADMIN) ========================
let masterDraft = { associations: [], coordinatorsMap: {}, fiscalYears: [], renamePairs: [] };
let masterDraftDirty = false;
let activeMasterSubTab = 'associations';
let selectedMasterCoord = '';
let editingMasterAssocIdx = -1;
let editingMasterCoordIdx = -1;

function resetMasterDraftFromLive() {
    masterDraft = {
        associations: [...associations],
        coordinatorsMap: deepCloneCoordinatorsMap(COORDINATORS_MAP),
        fiscalYears: [...SUPPORTED_FISCAL_YEARS].sort(),
        renamePairs: []
    };
    masterDraftDirty = false;
    editingMasterAssocIdx = -1;
    editingMasterCoordIdx = -1;
    const coordKeys = Object.keys(masterDraft.coordinatorsMap);
    if (!selectedMasterCoord || !Object.prototype.hasOwnProperty.call(masterDraft.coordinatorsMap, selectedMasterCoord)) {
        selectedMasterCoord = coordKeys[0] || '';
    }
}

function buildDraftAssocOwnerLookup() {
    const ownerMap = {};
    Object.keys(masterDraft.coordinatorsMap).forEach(cName => {
        (masterDraft.coordinatorsMap[cName] || []).forEach(a => {
            ownerMap[a] = cName;
        });
    });
    return ownerMap;
}

function getMasterDraftProjectCounts() {
    const assocCounts = {};
    const yearCounts = {};
    (Array.isArray(globalData) ? globalData : []).forEach(item => {
        if ((item.Main_Category || '').includes('สมาคมกีฬา')) {
            const sub = String(item.Sub_Category || '').trim();
            if (sub) assocCounts[sub] = (assocCounts[sub] || 0) + 1;
        }
        const fy = typeof getFiscalYear === 'function' ? getFiscalYear(item) : '';
        if (fy) yearCounts[fy] = (yearCounts[fy] || 0) + 1;
    });
    return { assocCounts, yearCounts };
}

function renderMasterMetaBadge() {
    const el = document.getElementById('masterConfigMetaBadge');
    if (!el) return;
    if (masterConfigMeta && masterConfigMeta.isCustom) {
        const updText = masterConfigMeta.lastUpdated ? `เมื่อ ${masterConfigMeta.lastUpdated}` : '';
        const byText = masterConfigMeta.updatedBy ? `โดย ${masterConfigMeta.updatedBy}` : '';
        el.innerText = `✅ กำลังใช้งานค่าจาก Google Sheet (Master_Config) ${[updText, byText].filter(Boolean).join(' ')}`;
        el.className = 'text-[11px] text-emerald-700 font-semibold mt-1';
    } else {
        el.innerText = 'ℹ️ กำลังใช้ค่ามาตรฐานของระบบ (กดบันทึกเพื่อสร้างชีต Master_Config และเริ่มปรับแต่งบนเว็บ)';
        el.className = 'text-[11px] text-indigo-700 font-medium mt-1';
    }
}

function updateMasterDirtyUI() {
    const dirtyBadge = document.getElementById('masterDirtyBadge');
    const unsavedBar = document.getElementById('masterUnsavedBar');
    const btnDiscardTop = document.getElementById('btnMasterDiscardTop');
    const btnSaveTop = document.getElementById('btnMasterSaveTop');
    const summaryText = document.getElementById('masterUnsavedSummaryText');

    if (dirtyBadge) dirtyBadge.classList.toggle('hidden', !masterDraftDirty);
    if (unsavedBar) unsavedBar.classList.toggle('hidden', !masterDraftDirty);
    if (btnDiscardTop) btnDiscardTop.disabled = !masterDraftDirty;
    if (btnSaveTop) btnSaveTop.disabled = !masterDraftDirty;

    const cAssocs = document.getElementById('masterTabCountAssocs');
    const cCoords = document.getElementById('masterTabCountCoords');
    const cYears = document.getElementById('masterTabCountYears');
    if (cAssocs) cAssocs.innerText = String(masterDraft.associations.length);
    if (cCoords) cCoords.innerText = String(Object.keys(masterDraft.coordinatorsMap).length);
    if (cYears) cYears.innerText = String(masterDraft.fiscalYears.length);

    if (summaryText) {
        const renameCount = masterDraft.renamePairs.length;
        const ownerMap = buildDraftAssocOwnerLookup();
        const unCount = masterDraft.associations.filter(a => !ownerMap[a]).length;
        summaryText.innerText = `มีการแก้ไข Master Data ที่ยังไม่บันทึก (${masterDraft.associations.length} สมาคม • รอจัดสรร ${unCount} • ผู้ประสานงาน ${Object.keys(masterDraft.coordinatorsMap).length} ท่าน • ปีงบ ${masterDraft.fiscalYears.length} ปี${renameCount > 0 ? ` • เปลี่ยนชื่อย้อนหลัง ${renameCount} รายการ` : ''})`;
    }
}

function openMasterDataTab() {
    if (!isAdmin()) return;
    if (!masterDraftDirty || masterDraft.associations.length === 0) {
        resetMasterDraftFromLive();
    }
    renderMasterMetaBadge();
    updateMasterDirtyUI();
    switchMasterSubTab(activeMasterSubTab || 'associations');
}

function discardMasterDraft() {
    if (!masterDraftDirty) return;
    resetMasterDraftFromLive();
    renderMasterAll();
    showToast('ยกเลิกการแก้ไขและกลับไปใช้ข้อมูลล่าสุดของระบบแล้ว');
}

function switchMasterSubTab(sub) {
    activeMasterSubTab = sub;
    ['associations', 'coordinators', 'years', 'ops'].forEach(key => {
        document.getElementById(`master-pane-${key}`)?.classList.toggle('hidden', key !== sub);
        const btn = document.getElementById(`btn-master-sub-${key}`);
        if (btn) {
            btn.className = key === sub
                ? 'pb-3 border-b-2 border-blue-800 text-blue-950 font-bold text-xs sm:text-sm whitespace-nowrap transition flex items-center gap-1.5'
                : 'pb-3 border-b-2 border-transparent text-gray-500 hover:text-blue-800 font-semibold text-xs sm:text-sm whitespace-nowrap transition flex items-center gap-1.5';
        }
    });
    const unsavedBar = document.getElementById('masterUnsavedBar');
    if (unsavedBar) unsavedBar.classList.toggle('hidden', sub === 'ops' || !masterDraftDirty);
    renderMasterAll();
    if (sub === 'ops' && typeof loadSystemOpsStatus === 'function') {
        loadSystemOpsStatus();
    }
}

function renderMasterAll() {
    updateMasterDirtyUI();
    renderMasterAssociationsPane();
    renderMasterCoordinatorsPane();
    renderMasterYearsPane();
}

function moveAssocToCoordinatorInDraft(assocName, targetCoordName) {
    const cleanAssoc = String(assocName || '').trim();
    const cleanTarget = String(targetCoordName || '').trim();
    Object.keys(masterDraft.coordinatorsMap).forEach(cName => {
        masterDraft.coordinatorsMap[cName] = (masterDraft.coordinatorsMap[cName] || []).filter(a => a !== cleanAssoc);
    });
    if (cleanTarget && Object.prototype.hasOwnProperty.call(masterDraft.coordinatorsMap, cleanTarget)) {
        if (!masterDraft.coordinatorsMap[cleanTarget].includes(cleanAssoc)) {
            masterDraft.coordinatorsMap[cleanTarget].push(cleanAssoc);
        }
    }
}

// ---- Sub-pane 1: Associations ----
function renderMasterAssociationsPane() {
    const tbody = document.getElementById('masterAssocTableBody');
    const summaryPills = document.getElementById('masterAssocSummaryPills');
    const coordSel = document.getElementById('masterNewAssocCoord');
    if (!tbody) return;

    if (coordSel) {
        const prev = coordSel.value;
        const coords = Object.keys(masterDraft.coordinatorsMap);
        coordSel.innerHTML = `<option value="">-- ยังไม่ระบุผู้ประสานงาน (รอจัดสรร) --</option>` +
            coords.map(c => `<option value="${escapeHtml(c)}">👤 ${escapeHtml(c)}</option>`).join('');
        if (prev && coords.includes(prev)) coordSel.value = prev;
    }

    const ownerMap = buildDraftAssocOwnerLookup();
    const { assocCounts } = getMasterDraftProjectCounts();
    const unassignedTotal = masterDraft.associations.filter(a => !ownerMap[a]).length;
    const activeTotal = masterDraft.associations.filter(a => (assocCounts[a] || 0) > 0).length;

    if (summaryPills) {
        summaryPills.innerHTML = `
            <span class="px-2.5 py-1 rounded-full bg-blue-50 text-blue-800 border border-blue-200 font-bold">ทั้งหมด ${masterDraft.associations.length} สมาคม</span>
            <span class="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 font-semibold">มีโครงการ ${activeTotal}</span>
            <span class="px-2.5 py-1 rounded-full ${unassignedTotal > 0 ? 'bg-amber-100 text-amber-900 border border-amber-300 font-bold' : 'bg-gray-100 text-gray-600'}">รอจัดสรรผู้ประสานงาน ${unassignedTotal}</span>
        `;
    }

    const filterMode = (document.getElementById('masterAssocFilterMode') || {}).value || 'ALL';
    const kw = ((document.getElementById('masterAssocSearchInput') || {}).value || '').trim().toLowerCase();

    const rows = masterDraft.associations.map((name, idx) => ({
        idx,
        name,
        owner: ownerMap[name] || '',
        projectCount: assocCounts[name] || 0
    })).filter(r => {
        if (filterMode === 'UNASSIGNED' && r.owner) return false;
        if (filterMode === 'HAS_PROJECTS' && r.projectCount === 0) return false;
        if (kw && !r.name.toLowerCase().includes(kw) && !r.owner.toLowerCase().includes(kw)) return false;
        return true;
    });

    if (rows.length === 0) {
        tbody.innerHTML = `<tr><td colspan="5" class="p-6 text-center text-gray-400">ไม่พบรายชื่อสมาคมที่ตรงกับเงื่อนไข</td></tr>`;
        return;
    }

    tbody.innerHTML = rows.map((r, visIdx) => {
        const isEditing = (editingMasterAssocIdx === r.idx);
        const ownerBadge = r.owner
            ? `<span class="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold bg-purple-50 text-purple-800 border border-purple-200">👤 ${escapeHtml(r.owner)}</span>`
            : `<span class="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-bold bg-amber-100 text-amber-900 border border-amber-300">📌 ยังไม่ระบุ</span>`;
        const countBadge = r.projectCount > 0
            ? `<span class="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 tabular-nums">${r.projectCount}</span>`
            : `<span class="text-xs text-gray-400 tabular-nums">0</span>`;

        if (isEditing) {
            return `<tr class="bg-blue-50/70">
                <td class="p-3 text-center text-xs font-bold text-gray-500">${visIdx + 1}</td>
                <td class="p-3" colspan="3">
                    <div class="space-y-2">
                        <input type="text" id="masterAssocRenameInput" value="${escapeHtml(r.name)}" class="w-full border border-blue-400 rounded-lg px-3 py-1.5 text-sm font-semibold bg-white focus:ring-blue-500">
                        <label class="inline-flex items-center gap-2 text-xs text-blue-900 font-medium cursor-pointer select-none">
                            <input type="checkbox" id="masterAssocRenameCascade" ${r.projectCount > 0 ? 'checked' : ''} class="rounded text-blue-700">
                            <span>อัปเดตชื่อโครงการเดิมใน Google Sheet ด้วย (Data ${r.projectCount} โครงการ / ถังขยะ / สิทธิ์ผู้ใช้)</span>
                        </label>
                    </div>
                </td>
                <td class="p-3 text-center whitespace-nowrap">
                    <div class="inline-flex items-center gap-1.5">
                        <button type="button" onclick="confirmRenameMasterAssoc(${r.idx})" class="px-2.5 py-1 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-xs font-bold">✓ ตกลง</button>
                        <button type="button" onclick="cancelRenameMasterAssoc()" class="px-2.5 py-1 rounded-lg bg-white hover:bg-gray-100 border border-gray-300 text-gray-700 text-xs font-bold">ยกเลิก</button>
                    </div>
                </td>
            </tr>`;
        }

        const delBtnClass = r.projectCount > 0
            ? 'px-2.5 py-1 rounded-lg bg-gray-100 text-gray-400 border border-gray-200 text-xs font-bold cursor-not-allowed'
            : 'px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold transition';
        const delTitle = r.projectCount > 0
            ? `ไม่สามารถลบได้ เนื่องจากมี ${r.projectCount} โครงการอ้างอิงอยู่`
            : 'ลบสมาคมนี้ออกจากรายการ';

        return `<tr class="hover:bg-blue-50/30 transition">
            <td class="p-3 text-center text-xs text-gray-400 tabular-nums">${visIdx + 1}</td>
            <td class="p-3 font-medium text-gray-800">${escapeHtml(r.name)}</td>
            <td class="p-3">${ownerBadge}</td>
            <td class="p-3 text-center">${countBadge}</td>
            <td class="p-3 text-center whitespace-nowrap">
                <div class="inline-flex items-center gap-1.5">
                    <button type="button" onclick="startRenameMasterAssoc(${r.idx})" class="px-2.5 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 text-xs font-bold transition">✏️ เปลี่ยนชื่อ</button>
                    <button type="button" onclick="removeMasterAssoc(${r.idx})" title="${escapeHtml(delTitle)}" class="${delBtnClass}">🗑️ ลบ</button>
                </div>
            </td>
        </tr>`;
    }).join('');
}

function addMasterAssociation() {
    const input = document.getElementById('masterNewAssocInput');
    const coordSel = document.getElementById('masterNewAssocCoord');
    if (!input) return;
    const name = String(input.value || '').replace(/\s+/g, ' ').trim();
    if (!name) {
        showToast('กรุณาระบุชื่อสมาคมกีฬาฯ', true);
        input.focus();
        return;
    }
    if (masterDraft.associations.includes(name)) {
        showToast('มีชื่อสมาคมนี้อยู่ในระบบแล้ว', true);
        return;
    }
    masterDraft.associations.push(name);
    masterDraft.associations.sort((a, b) => a.localeCompare(b, 'th'));
    const chosenCoord = coordSel ? String(coordSel.value || '').trim() : '';
    if (chosenCoord && Object.prototype.hasOwnProperty.call(masterDraft.coordinatorsMap, chosenCoord)) {
        moveAssocToCoordinatorInDraft(name, chosenCoord);
    }
    input.value = '';
    masterDraftDirty = true;
    renderMasterAll();
    showToast(`เพิ่มสมาคม "${name}" ในฉบับร่างแล้ว (กดบันทึกเพื่อยืนยันลงระบบ)`);
}

function startRenameMasterAssoc(idx) {
    editingMasterAssocIdx = idx;
    renderMasterAssociationsPane();
    setTimeout(() => document.getElementById('masterAssocRenameInput')?.focus(), 10);
}

function cancelRenameMasterAssoc() {
    editingMasterAssocIdx = -1;
    renderMasterAssociationsPane();
}

function confirmRenameMasterAssoc(idx) {
    const oldName = masterDraft.associations[idx];
    const input = document.getElementById('masterAssocRenameInput');
    const cascadeEl = document.getElementById('masterAssocRenameCascade');
    if (!oldName || !input) return;
    const newName = String(input.value || '').replace(/\s+/g, ' ').trim();
    if (!newName) {
        showToast('ชื่อสมาคมห้ามว่าง', true);
        input.focus();
        return;
    }
    if (newName === oldName) {
        editingMasterAssocIdx = -1;
        renderMasterAssociationsPane();
        return;
    }
    const dupIdx = masterDraft.associations.findIndex((a, i) => i !== idx && a === newName);
    if (dupIdx !== -1) {
        showToast('มีสมาคมชื่อนี้อยู่แล้ว ไม่สามารถใช้ชื่อซ้ำได้', true);
        return;
    }

    masterDraft.associations[idx] = newName;
    masterDraft.associations.sort((a, b) => a.localeCompare(b, 'th'));

    Object.keys(masterDraft.coordinatorsMap).forEach(cName => {
        masterDraft.coordinatorsMap[cName] = (masterDraft.coordinatorsMap[cName] || []).map(a => a === oldName ? newName : a);
    });

    if (cascadeEl && cascadeEl.checked) {
        const existingChain = masterDraft.renamePairs.find(p => p.to === oldName);
        if (existingChain) {
            existingChain.to = newName;
        } else {
            masterDraft.renamePairs.push({ from: oldName, to: newName });
        }
        masterDraft.renamePairs = masterDraft.renamePairs.filter(p => p.from !== p.to);
    }

    editingMasterAssocIdx = -1;
    masterDraftDirty = true;
    renderMasterAll();
    showToast(`เปลี่ยนชื่อ "${oldName}" → "${newName}" ในฉบับร่างแล้ว`);
}

function removeMasterAssoc(idx) {
    const name = masterDraft.associations[idx];
    if (!name) return;
    const { assocCounts } = getMasterDraftProjectCounts();
    const cnt = assocCounts[name] || 0;
    if (cnt > 0) {
        showToast(`ไม่สามารถลบ "${name}" ได้ เนื่องจากมีโครงการในระบบอยู่ ${cnt} โครงการ`, true);
        return;
    }
    if (!confirm(`ต้องการลบ "${name}" ออกจากรายชื่อสมาคมหรือไม่?`)) return;
    masterDraft.associations.splice(idx, 1);
    moveAssocToCoordinatorInDraft(name, '');
    masterDraft.renamePairs = masterDraft.renamePairs.filter(p => p.to !== name && p.from !== name);
    editingMasterAssocIdx = -1;
    masterDraftDirty = true;
    renderMasterAll();
}

// ---- Sub-pane 2: Coordinators ----
function renderMasterCoordinatorsPane() {
    const unassignedCard = document.getElementById('masterUnassignedCard');
    const rosterList = document.getElementById('masterCoordRosterList');
    const rosterCountEl = document.getElementById('masterCoordRosterCount');
    if (!rosterList) return;

    const ownerMap = buildDraftAssocOwnerLookup();
    const coordNames = Object.keys(masterDraft.coordinatorsMap);
    const unassigned = masterDraft.associations.filter(a => !ownerMap[a]);

    if (unassignedCard) {
        if (unassigned.length === 0) {
            unassignedCard.className = 'bg-emerald-50/70 border border-emerald-200 rounded-xl p-3.5 text-xs font-bold text-emerald-800 flex items-center gap-2';
            unassignedCard.innerHTML = `<span>✅</span><span>สมาคมกีฬาทั้งหมด (${masterDraft.associations.length} สมาคม) ได้รับการจัดสรรผู้ประสานงานครบถ้วนแล้ว</span>`;
        } else {
            unassignedCard.className = 'bg-amber-50/80 border border-amber-300 rounded-xl p-4 space-y-2.5';
            const coordOptionsHtml = `<option value="">-- เลือกผู้ประสานงาน --</option>` +
                coordNames.map((cName, cIdx) => `<option value="${cIdx}">${escapeHtml(cName)}</option>`).join('');
            unassignedCard.innerHTML = `
                <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                        <div class="text-sm font-bold text-amber-950">📌 สมาคมที่ยังไม่ระบุผู้ประสานงาน (${unassigned.length} สมาคม)</div>
                        <div class="text-xs text-amber-800">เลือกผู้ประสานงานด้านขวาเพื่อจัดสรรได้ทันที (1 คลิก)</div>
                    </div>
                </div>
                <div class="grid grid-cols-1 md:grid-cols-2 gap-2">
                    ${unassigned.map(assocName => {
                        const aIdx = masterDraft.associations.indexOf(assocName);
                        return `<div class="bg-white border border-amber-200 rounded-lg px-3 py-2 flex items-center justify-between gap-2">
                            <span class="text-xs font-semibold text-gray-800 truncate" title="${escapeHtml(assocName)}">${escapeHtml(assocName)}</span>
                            <select onchange="quickAssignUnassignedAssoc(${aIdx}, this.value)" class="shrink-0 max-w-[190px] border border-amber-300 rounded-md px-2 py-1 text-xs bg-amber-50/60 font-medium text-gray-800">
                                ${coordOptionsHtml}
                            </select>
                        </div>`;
                    }).join('')}
                </div>
            `;
        }
    }

    if (rosterCountEl) rosterCountEl.innerText = `${coordNames.length} ท่าน`;
    if (!selectedMasterCoord || !Object.prototype.hasOwnProperty.call(masterDraft.coordinatorsMap, selectedMasterCoord)) {
        selectedMasterCoord = coordNames[0] || '';
    }

    if (coordNames.length === 0) {
        rosterList.innerHTML = `<div class="p-6 text-center text-xs text-gray-400">ยังไม่มีรายชื่อผู้ประสานงาน กรุณาเพิ่มด้านบน</div>`;
    } else {
        rosterList.innerHTML = coordNames.map((cName, cIdx) => {
            const cnt = (masterDraft.coordinatorsMap[cName] || []).length;
            const isSelected = (cName === selectedMasterCoord);
            const isEditing = (editingMasterCoordIdx === cIdx);

            if (isEditing) {
                return `<div class="p-3 bg-purple-50/70 space-y-2">
                    <input type="text" id="masterCoordRenameInput" value="${escapeHtml(cName)}" class="w-full border border-purple-400 rounded-lg px-2.5 py-1.5 text-xs sm:text-sm font-semibold bg-white">
                    <div class="flex justify-end gap-1.5">
                        <button type="button" onclick="confirmRenameMasterCoord(${cIdx})" class="px-2.5 py-1 rounded-md bg-purple-700 text-white text-xs font-bold">✓ บันทึกชื่อ</button>
                        <button type="button" onclick="cancelRenameMasterCoord()" class="px-2.5 py-1 rounded-md bg-white border border-gray-300 text-gray-700 text-xs font-bold">ยกเลิก</button>
                    </div>
                </div>`;
            }

            return `<div onclick="selectMasterCoordinator(${cIdx})" class="px-3.5 py-2.5 cursor-pointer flex items-center justify-between gap-2 transition ${isSelected ? 'bg-indigo-50 border-l-4 border-l-indigo-600' : 'hover:bg-gray-50'}">
                <div class="min-w-0">
                    <div class="text-xs sm:text-sm font-bold ${isSelected ? 'text-indigo-950' : 'text-gray-800'} truncate">${escapeHtml(cName)}</div>
                    <div class="text-[11px] text-gray-500">ดูแล ${cnt} สมาคม</div>
                </div>
                <div class="flex items-center gap-1 shrink-0" onclick="event.stopPropagation()">
                    <button type="button" onclick="startRenameMasterCoord(${cIdx})" title="เปลี่ยนชื่อผู้ประสานงาน" class="px-2 py-1 rounded-md bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-xs">✏️</button>
                    <button type="button" onclick="removeMasterCoord(${cIdx})" title="ลบผู้ประสานงาน" class="px-2 py-1 rounded-md bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs">🗑️</button>
                </div>
            </div>`;
        }).join('');
    }

    renderMasterCoordAssignList();
}

function renderMasterCoordAssignList() {
    const headerEl = document.getElementById('masterCoordAssignHeader');
    const toolbarEl = document.getElementById('masterCoordAssignToolbar');
    const listEl = document.getElementById('masterCoordAssignList');
    if (!headerEl || !listEl) return;

    if (!selectedMasterCoord || !Object.prototype.hasOwnProperty.call(masterDraft.coordinatorsMap, selectedMasterCoord)) {
        headerEl.innerHTML = `<div class="text-xs font-bold text-gray-500">เลือกผู้ประสานงานด้านซ้ายเพื่อจัดสรรสมาคม</div>`;
        if (toolbarEl) toolbarEl.classList.add('hidden');
        listEl.innerHTML = `<div class="p-8 text-center text-xs text-gray-400">ยังไม่ได้เลือกผู้ประสานงาน</div>`;
        return;
    }

    if (toolbarEl) toolbarEl.classList.remove('hidden');
    const selectedSet = new Set(masterDraft.coordinatorsMap[selectedMasterCoord] || []);
    const ownerMap = buildDraftAssocOwnerLookup();

    headerEl.innerHTML = `
        <div class="flex flex-wrap items-center justify-between gap-2">
            <div>
                <div class="text-xs text-indigo-700 font-semibold">กำลังจัดสรรสมาคมให้ผู้ประสานงาน</div>
                <div class="text-sm sm:text-base font-bold text-indigo-950">👤 ${escapeHtml(selectedMasterCoord)}</div>
            </div>
            <span class="px-3 py-1 rounded-full bg-white border border-indigo-200 text-xs font-bold text-indigo-900 tabular-nums">ดูแลอยู่ ${selectedSet.size} สมาคม</span>
        </div>
    `;

    const kw = ((document.getElementById('masterCoordAssocSearch') || {}).value || '').trim().toLowerCase();
    const filtered = masterDraft.associations.map((assocName, aIdx) => ({
        aIdx,
        assocName,
        checked: selectedSet.has(assocName),
        otherOwner: (ownerMap[assocName] && ownerMap[assocName] !== selectedMasterCoord) ? ownerMap[assocName] : ''
    })).filter(item => !kw || item.assocName.toLowerCase().includes(kw) || item.otherOwner.toLowerCase().includes(kw));

    if (filtered.length === 0) {
        listEl.innerHTML = `<div class="p-6 text-center text-xs text-gray-400">ไม่พบสมาคมที่ค้นหา</div>`;
        return;
    }

    listEl.innerHTML = filtered.map(item => {
        const ownerTag = item.checked
            ? `<span class="text-[11px] font-bold text-emerald-700 shrink-0">✓ อยู่ในความดูแล</span>`
            : item.otherOwner
                ? `<span class="text-[11px] text-purple-700 bg-purple-50 border border-purple-200 px-1.5 py-0.5 rounded shrink-0">👤 ${escapeHtml(item.otherOwner)}</span>`
                : `<span class="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded shrink-0">📌 ยังไม่ระบุ</span>`;
        return `<label class="px-3 py-2 flex items-center justify-between gap-2 cursor-pointer hover:bg-blue-50/40 rounded-lg transition">
            <div class="flex items-center gap-2.5 min-w-0">
                <input type="checkbox" ${item.checked ? 'checked' : ''} onchange="toggleAssocForSelectedCoord(${item.aIdx}, this.checked)" class="rounded text-indigo-700 shrink-0">
                <span class="text-xs sm:text-sm ${item.checked ? 'font-bold text-indigo-950' : 'text-gray-700'} truncate">${escapeHtml(item.assocName)}</span>
            </div>
            ${ownerTag}
        </label>`;
    }).join('');
}

function quickAssignUnassignedAssoc(assocIdx, coordIdxStr) {
    const assocName = masterDraft.associations[assocIdx];
    const coordNames = Object.keys(masterDraft.coordinatorsMap);
    const coordIdx = parseInt(coordIdxStr, 10);
    const targetCoord = (!isNaN(coordIdx) && coordNames[coordIdx]) ? coordNames[coordIdx] : '';
    if (!assocName || !targetCoord) return;
    moveAssocToCoordinatorInDraft(assocName, targetCoord);
    selectedMasterCoord = targetCoord;
    masterDraftDirty = true;
    renderMasterAll();
}

function selectMasterCoordinator(cIdx) {
    const coordNames = Object.keys(masterDraft.coordinatorsMap);
    if (!coordNames[cIdx]) return;
    selectedMasterCoord = coordNames[cIdx];
    editingMasterCoordIdx = -1;
    renderMasterCoordinatorsPane();
}

function toggleAssocForSelectedCoord(assocIdx, isChecked) {
    const assocName = masterDraft.associations[assocIdx];
    if (!assocName || !selectedMasterCoord) return;
    if (isChecked) {
        moveAssocToCoordinatorInDraft(assocName, selectedMasterCoord);
    } else {
        masterDraft.coordinatorsMap[selectedMasterCoord] = (masterDraft.coordinatorsMap[selectedMasterCoord] || []).filter(a => a !== assocName);
    }
    masterDraftDirty = true;
    renderMasterAll();
}

function assignAllUnassignedToSelectedCoord() {
    if (!selectedMasterCoord) return;
    const ownerMap = buildDraftAssocOwnerLookup();
    const unassigned = masterDraft.associations.filter(a => !ownerMap[a]);
    if (unassigned.length === 0) {
        showToast('ไม่มีสมาคมที่รอจัดสรรแล้ว');
        return;
    }
    unassigned.forEach(a => moveAssocToCoordinatorInDraft(a, selectedMasterCoord));
    masterDraftDirty = true;
    renderMasterAll();
    showToast(`ดึง ${unassigned.length} สมาคมที่รอจัดสรรให้ "${selectedMasterCoord}" แล้ว`);
}

function clearSelectedCoordAssignments() {
    if (!selectedMasterCoord) return;
    const cur = masterDraft.coordinatorsMap[selectedMasterCoord] || [];
    if (cur.length === 0) return;
    if (!confirm(`ต้องการล้างรายชื่อสมาคมทั้งหมด (${cur.length} สมาคม) ของ "${selectedMasterCoord}" หรือไม่?`)) return;
    masterDraft.coordinatorsMap[selectedMasterCoord] = [];
    masterDraftDirty = true;
    renderMasterAll();
}

function addMasterCoordinator() {
    const input = document.getElementById('masterNewCoordInput');
    if (!input) return;
    const name = String(input.value || '').replace(/\s+/g, ' ').trim();
    if (!name) {
        showToast('กรุณาระบุชื่อผู้ประสานงาน', true);
        input.focus();
        return;
    }
    if (Object.prototype.hasOwnProperty.call(masterDraft.coordinatorsMap, name)) {
        showToast('มีชื่อผู้ประสานงานท่านนี้อยู่แล้ว', true);
        return;
    }
    masterDraft.coordinatorsMap[name] = [];
    selectedMasterCoord = name;
    input.value = '';
    masterDraftDirty = true;
    renderMasterAll();
    showToast(`เพิ่มผู้ประสานงาน "${name}" แล้ว สามารถเลือกสมาคมที่รับผิดชอบต่อได้เลย`);
}

function startRenameMasterCoord(cIdx) {
    editingMasterCoordIdx = cIdx;
    renderMasterCoordinatorsPane();
    setTimeout(() => document.getElementById('masterCoordRenameInput')?.focus(), 10);
}

function cancelRenameMasterCoord() {
    editingMasterCoordIdx = -1;
    renderMasterCoordinatorsPane();
}

function confirmRenameMasterCoord(cIdx) {
    const coordNames = Object.keys(masterDraft.coordinatorsMap);
    const oldName = coordNames[cIdx];
    const input = document.getElementById('masterCoordRenameInput');
    if (!oldName || !input) return;
    const newName = String(input.value || '').replace(/\s+/g, ' ').trim();
    if (!newName) {
        showToast('ชื่อผู้ประสานงานห้ามว่าง', true);
        input.focus();
        return;
    }
    if (newName === oldName) {
        editingMasterCoordIdx = -1;
        renderMasterCoordinatorsPane();
        return;
    }
    if (Object.prototype.hasOwnProperty.call(masterDraft.coordinatorsMap, newName)) {
        showToast('มีชื่อผู้ประสานงานท่านนี้อยู่แล้ว', true);
        return;
    }
    const nextMap = {};
    coordNames.forEach(k => {
        nextMap[k === oldName ? newName : k] = masterDraft.coordinatorsMap[k];
    });
    masterDraft.coordinatorsMap = nextMap;
    if (selectedMasterCoord === oldName) selectedMasterCoord = newName;
    editingMasterCoordIdx = -1;
    masterDraftDirty = true;
    renderMasterAll();
}

function removeMasterCoord(cIdx) {
    const coordNames = Object.keys(masterDraft.coordinatorsMap);
    const name = coordNames[cIdx];
    if (!name) return;
    const cnt = (masterDraft.coordinatorsMap[name] || []).length;
    const msg = cnt > 0
        ? `ผู้ประสานงาน "${name}" ดูแลอยู่ ${cnt} สมาคม หากลบ สมาคมเหล่านั้นจะย้ายไปกลุ่ม "ยังไม่ระบุผู้ประสานงาน" ยืนยันหรือไม่?`
        : `ต้องการลบผู้ประสานงาน "${name}" หรือไม่?`;
    if (!confirm(msg)) return;
    delete masterDraft.coordinatorsMap[name];
    if (selectedMasterCoord === name) {
        selectedMasterCoord = Object.keys(masterDraft.coordinatorsMap)[0] || '';
    }
    editingMasterCoordIdx = -1;
    masterDraftDirty = true;
    renderMasterAll();
}

// ---- Sub-pane 3: Fiscal Years ----
function updateMasterNewYearPreview() {
    const input = document.getElementById('masterNewYearInput');
    const preview = document.getElementById('masterNewYearPreview');
    if (!input || !preview) return;
    const yr = String(input.value || '').trim();
    if (/^25\d{2}$/.test(yr)) {
        preview.innerText = `รหัส prefix อัตโนมัติ: NSDF-${yr.slice(-2)}-01/`;
    } else {
        preview.innerText = 'กรอก พ.ศ. 4 หลัก (เช่น 2572)';
    }
}

function renderMasterYearsPane() {
    const grid = document.getElementById('masterYearsGrid');
    if (!grid) return;
    const { yearCounts } = getMasterDraftProjectCounts();
    const years = [...masterDraft.fiscalYears].sort();

    grid.innerHTML = years.map((yr, idx) => {
        const cnt = yearCounts[yr] || 0;
        const prefix = `NSDF-${yr.slice(-2)}-01/`;
        const canDelete = (cnt === 0 && years.length > 1);
        const btnCls = canDelete
            ? 'px-3 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold transition'
            : 'px-3 py-1.5 rounded-lg bg-gray-100 text-gray-400 border border-gray-200 text-xs font-bold cursor-not-allowed';
        const delTitle = years.length <= 1
            ? 'ต้องเหลือปีงบประมาณอย่างน้อย 1 ปี'
            : cnt > 0
                ? `ไม่สามารถลบได้ เนื่องจากมีโครงการปี ${yr} อยู่ ${cnt} รายการ`
                : 'ลบปีงบประมาณนี้ออกจากระบบ';

        return `<div class="border border-gray-200 rounded-xl p-4 bg-white flex flex-col justify-between gap-3 shadow-xs">
            <div class="flex items-start justify-between gap-2">
                <div>
                    <div class="text-xs text-gray-500 font-semibold">ปีงบประมาณ พ.ศ.</div>
                    <div class="text-2xl font-bold text-indigo-950 tabular-nums">${escapeHtml(yr)}</div>
                    <div class="mt-1 inline-block px-2 py-0.5 rounded bg-indigo-50 border border-indigo-200 font-mono text-xs font-bold text-indigo-800">${escapeHtml(prefix)}</div>
                </div>
                <span class="px-2.5 py-1 rounded-full text-xs font-bold ${cnt > 0 ? 'bg-emerald-100 text-emerald-800' : 'bg-gray-100 text-gray-500'} tabular-nums">${cnt} โครงการ</span>
            </div>
            <div class="flex justify-end">
                <button type="button" onclick="removeMasterFiscalYear(${idx})" title="${escapeHtml(delTitle)}" class="${btnCls}">🗑️ ลบปีงบฯ</button>
            </div>
        </div>`;
    }).join('');
}

function addMasterFiscalYear() {
    const input = document.getElementById('masterNewYearInput');
    if (!input) return;
    const yr = String(input.value || '').trim();
    if (!/^25\d{2}$/.test(yr) || Number(yr) < 2565 || Number(yr) > 2599) {
        showToast('กรุณากรอกปีงบประมาณ พ.ศ. ระหว่าง 2565–2599', true);
        input.focus();
        return;
    }
    if (masterDraft.fiscalYears.includes(yr)) {
        showToast(`ปีงบประมาณ พ.ศ. ${yr} มีอยู่ในระบบแล้ว`, true);
        return;
    }
    masterDraft.fiscalYears.push(yr);
    masterDraft.fiscalYears.sort();
    input.value = '';
    updateMasterNewYearPreview();
    masterDraftDirty = true;
    renderMasterAll();
    showToast(`เพิ่มปีงบประมาณ พ.ศ. ${yr} (${`NSDF-${yr.slice(-2)}-01/`}) ในฉบับร่างแล้ว`);
}

function removeMasterFiscalYear(idx) {
    const years = [...masterDraft.fiscalYears].sort();
    const yr = years[idx];
    if (!yr) return;
    if (years.length <= 1) {
        showToast('ต้องมีปีงบประมาณในระบบอย่างน้อย 1 ปี', true);
        return;
    }
    const { yearCounts } = getMasterDraftProjectCounts();
    const cnt = yearCounts[yr] || 0;
    if (cnt > 0) {
        showToast(`ไม่สามารถลบปี ${yr} ได้ เนื่องจากยังมีโครงการอยู่ในระบบ ${cnt} โครงการ`, true);
        return;
    }
    if (!confirm(`ต้องการลบปีงบประมาณ พ.ศ. ${yr} ออกจากตัวเลือกหรือไม่?`)) return;
    masterDraft.fiscalYears = years.filter(y => y !== yr);
    masterDraftDirty = true;
    renderMasterAll();
}

// ---- Save Master Data to Backend ----
async function saveMasterConfigToServer() {
    if (!isAdmin() || !authToken) {
        showToast('เฉพาะผู้ดูแลระบบ (ADMIN) เท่านั้น', true);
        return;
    }
    if (masterDraft.associations.length === 0) {
        showToast('ต้องมีรายชื่อสมาคมกีฬาฯ อย่างน้อย 1 สมาคม', true);
        return;
    }
    if (masterDraft.fiscalYears.length === 0) {
        showToast('ต้องมีปีงบประมาณที่รองรับอย่างน้อย 1 ปี', true);
        return;
    }

    if (masterDraft.renamePairs.length > 0) {
        const pairLines = masterDraft.renamePairs.slice(0, 5).map(p => `• ${p.from} → ${p.to}`).join('\n');
        const extra = masterDraft.renamePairs.length > 5 ? `\n...และอีก ${masterDraft.renamePairs.length - 5} รายการ` : '';
        if (!confirm(`มีการเปลี่ยนชื่อสมาคมที่จะอัปเดตย้อนหลังใน Google Sheet (Data / ถังขยะ / สิทธิ์ผู้ใช้):\n\n${pairLines}${extra}\n\nต้องการบันทึกทั้งหมดใช่หรือไม่?`)) {
            return;
        }
    }

    const btnTop = document.getElementById('btnMasterSaveTop');
    const btnBottom = document.getElementById('btnMasterSaveBottom');
    const origText = btnTop ? btnTop.innerText : '';
    if (btnTop) { btnTop.disabled = true; btnTop.innerText = '⏳ กำลังบันทึก...'; }
    if (btnBottom) { btnBottom.disabled = true; btnBottom.innerText = '⏳ กำลังบันทึก...'; }

    try {
        const res = await postApiAction({
            action: 'saveMasterConfig',
            token: authToken,
            config: {
                associations: masterDraft.associations,
                coordinatorsMap: masterDraft.coordinatorsMap,
                fiscalYears: masterDraft.fiscalYears,
                renamePairs: masterDraft.renamePairs
            }
        }, 2);

        if (res && res.status === 'success') {
            applyMasterConfig(res.masterConfig || masterDraft, { silent: false });
            resetMasterDraftFromLive();
            renderMasterAll();
            showToast(res.message || 'บันทึกข้อมูล Master Data เรียบร้อยแล้ว');
            await loadData(2, true, false, true);
        } else {
            showToast((res && res.message) ? res.message : 'บันทึก Master Data ไม่สำเร็จ', true);
        }
    } catch (e) {
        showToast('ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์เพื่อบันทึก Master Data ได้', true);
    } finally {
        if (btnTop) {
            btnTop.innerText = origText || '💾 บันทึกการตั้งค่าลงระบบ';
            btnTop.disabled = !masterDraftDirty;
        }
        if (btnBottom) {
            btnBottom.innerText = '💾 บันทึกการตั้งค่าทั้งหมด';
            btnBottom.disabled = !masterDraftDirty;
        }
    }
}

// ---- Sub-pane 4: System Ops, Backup & Maintenance ----
let systemOpsStatusCache = null;

function renderSystemOpsStatus(res) {
    systemOpsStatusCache = res;
    const kpiEl = document.getElementById('opsHealthKpiStrip');
    const summaryEl = document.getElementById('opsBackupSummaryBox');
    const listEl = document.getElementById('opsRecentBackupsList');
    const folderLinkEl = document.getElementById('opsBackupFolderLink');
    const toggleBtn = document.getElementById('btnToggleWeeklyBackup');
    const sessNoteEl = document.getElementById('opsSessionsNote');
    const auditNoteEl = document.getElementById('opsAuditNote');

    const c = (res && res.counts) || {};
    const auditWarn = (c.auditRows || 0) >= (c.auditArchiveThreshold || 5000);
    if (kpiEl) {
        kpiEl.innerHTML = `
            <div class="p-3 rounded-xl border border-gray-200 bg-white"><div class="text-[11px] text-gray-500">โครงการ (Data)</div><div class="text-lg font-bold text-blue-900 tabular-nums">${(c.dataRows || 0).toLocaleString()}</div></div>
            <div class="p-3 rounded-xl border border-gray-200 bg-white"><div class="text-[11px] text-gray-500">ผู้ใช้งาน</div><div class="text-lg font-bold text-indigo-900 tabular-nums">${(c.usersRows || 0).toLocaleString()}</div></div>
            <div class="p-3 rounded-xl border border-gray-200 bg-white"><div class="text-[11px] text-gray-500">Sessions (ใช้/หมดอายุ)</div><div class="text-lg font-bold text-slate-800 tabular-nums">${(c.sessionsActive || 0).toLocaleString()} <span class="text-xs font-normal text-rose-600">/ ${(c.sessionsExpired || 0).toLocaleString()}</span></div></div>
            <div class="p-3 rounded-xl border ${auditWarn ? 'border-amber-300 bg-amber-50' : 'border-gray-200 bg-white'}"><div class="text-[11px] text-gray-500">Audit Log</div><div class="text-lg font-bold ${auditWarn ? 'text-amber-800' : 'text-emerald-800'} tabular-nums">${(c.auditRows || 0).toLocaleString()}</div></div>
            <div class="p-3 rounded-xl border border-gray-200 bg-white"><div class="text-[11px] text-gray-500">ถังขยะ (Deleted)</div><div class="text-lg font-bold text-gray-700 tabular-nums">${(c.deletedRows || 0).toLocaleString()}</div></div>
            <div class="p-3 rounded-xl border border-gray-200 bg-white"><div class="text-[11px] text-gray-500">ฐานรายชื่อบุคลากร</div><div class="text-sm font-bold mt-1 ${c.traineesLinked ? 'text-emerald-700' : 'text-gray-400'}">${c.traineesLinked ? '✅ เชื่อมต่อแล้ว' : 'ยังไม่มีฐานข้อมูล'}</div></div>
        `;
    }
    if (sessNoteEl) {
        sessNoteEl.innerText = `ใช้งานอยู่ ${(c.sessionsActive || 0).toLocaleString()} รายการ • หมดอายุค้าง ${(c.sessionsExpired || 0).toLocaleString()} รายการ`;
    }
    if (auditNoteEl) {
        auditNoteEl.innerText = `ปัจจุบันมี ${(c.auditRows || 0).toLocaleString()} แถว (เกณฑ์แนะนำ ${(c.auditArchiveThreshold || 5000).toLocaleString()} แถว) — เก็บเป็น CSV ลง Drive แล้วคง 1,000 แถวล่าสุด`;
    }
    const lb = res && res.lastBackup;
    const wt = (res && res.weeklyTrigger) || {};
    const wtLabel = wt.supported
        ? (wt.enabled ? '<span class="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-bold">✅ เปิด Auto-Backup ทุกวันอาทิตย์ 02:00 น.</span>' : '<span class="px-2 py-0.5 rounded-full bg-gray-100 text-gray-700 font-bold">⏸️ ยังไม่ได้เปิด Auto-Backup รายสัปดาห์</span>')
        : '<span class="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 font-bold">⚠️ ต้องอนุญาต Trigger ใน Apps Script</span>';
    if (summaryEl) {
        summaryEl.innerHTML = `
            <div><b>สำรองข้อมูลล่าสุด:</b> ${lb ? `${escapeHtml(lb.lastBackupAt)} โดย ${escapeHtml(lb.lastBackupBy)} (${lb.mode === 'AUTO_WEEKLY' ? 'อัตโนมัติ' : 'Manual'})` : '<span class="text-amber-700 font-semibold">ยังไม่เคยสั่งสำรองข้อมูลผ่านระบบ</span>'}</div>
            <div><b>ตารางเวลาอัตโนมัติ:</b> ${wtLabel}</div>
        `;
    }
    if (toggleBtn) {
        toggleBtn.dataset.enabled = wt.enabled ? '1' : '0';
        toggleBtn.innerText = wt.enabled ? '⏸️ ปิด Auto-Backup รายสัปดาห์' : '⏰ เปิด Auto-Backup รายสัปดาห์';
    }
    if (folderLinkEl) {
        const fUrl = (res && res.backupFolderUrl) || (lb && lb.folderUrl) || '';
        if (fUrl) {
            folderLinkEl.href = fUrl;
            folderLinkEl.classList.remove('hidden');
        } else {
            folderLinkEl.classList.add('hidden');
        }
    }
    if (listEl) {
        const files = (res && Array.isArray(res.recentBackups)) ? res.recentBackups : [];
        if (files.length === 0) {
            listEl.innerHTML = `<div class="p-3 text-center text-gray-400">ยังไม่มีไฟล์สำรองใน SRTD_Backups</div>`;
        } else {
            listEl.innerHTML = files.map(f => `<div class="px-3 py-2 flex items-center justify-between gap-2 hover:bg-blue-50/40">
                <div class="min-w-0">
                    <div class="font-semibold text-gray-800 truncate">${escapeHtml(f.name)}</div>
                    <div class="text-[10px] text-gray-400 font-mono">${escapeHtml(f.createdAt)}</div>
                </div>
                <a href="${escapeHtml(f.url)}" target="_blank" rel="noopener noreferrer" class="px-2 py-1 rounded bg-blue-50 hover:bg-blue-100 text-blue-700 font-bold text-[11px] shrink-0">เปิด ↗</a>
            </div>`).join('');
        }
    }
}

async function loadSystemOpsStatus() {
    if (!isAdmin() || !authToken) return;
    try {
        const res = await postApiAction({ action: 'getSystemOpsStatus', token: authToken }, 2);
        if (handleUnauthorizedResponse(res)) return;
        if (res && res.status === 'success') {
            renderSystemOpsStatus(res);
        } else {
            showToast((res && res.message) || 'โหลดสถานะระบบไม่สำเร็จ', true);
        }
    } catch (e) {
        showToast('ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์เพื่อตรวจสอบสถานะระบบได้', true);
    }
}

async function runManualBackupFromUI() {
    if (!isAdmin() || !authToken) return;
    const btn = document.getElementById('btnRunManualBackup');
    const orig = btn ? btn.innerText : '';
    if (btn) { btn.disabled = true; btn.innerText = '⏳ กำลังสำรอง...'; }
    try {
        const res = await postApiAction({ action: 'runManualBackup', token: authToken }, 1);
        if (handleUnauthorizedResponse(res)) return;
        if (res && res.status === 'success') {
            showToast(res.message || 'สำรองข้อมูลเรียบร้อยแล้ว');
            await loadSystemOpsStatus();
        } else {
            showToast((res && res.message) || 'สำรองข้อมูลไม่สำเร็จ', true);
        }
    } catch (e) {
        showToast('ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์เพื่อสำรองข้อมูลได้', true);
    } finally {
        if (btn) { btn.disabled = false; btn.innerText = orig || '💾 สำรองข้อมูลทันที'; }
    }
}

async function toggleWeeklyBackupFromUI() {
    if (!isAdmin() || !authToken) return;
    const btn = document.getElementById('btnToggleWeeklyBackup');
    const currentlyEnabled = btn && btn.dataset.enabled === '1';
    const nextEnable = !currentlyEnabled;
    if (btn) { btn.disabled = true; }
    try {
        const res = await postApiAction({ action: 'toggleWeeklyBackupTrigger', token: authToken, enable: nextEnable }, 1);
        if (handleUnauthorizedResponse(res)) return;
        if (res && res.status === 'success') {
            showToast(res.message);
            await loadSystemOpsStatus();
        } else {
            alert((res && res.message) || 'ไม่สามารถปรับสถานะ Trigger ได้');
        }
    } catch (e) {
        showToast('เชื่อมต่อเซิร์ฟเวอร์ไม่สำเร็จ', true);
    } finally {
        if (btn) { btn.disabled = false; }
    }
}

async function pruneExpiredSessionsFromUI() {
    if (!isAdmin() || !authToken) return;
    const btn = document.getElementById('btnPruneSessions');
    const orig = btn ? btn.innerText : '';
    if (btn) { btn.disabled = true; btn.innerText = '⏳ กำลังล้าง...'; }
    try {
        const res = await postApiAction({ action: 'pruneExpiredSessions', token: authToken }, 1);
        if (handleUnauthorizedResponse(res)) return;
        if (res && res.status === 'success') {
            showToast(res.message);
            await loadSystemOpsStatus();
        } else {
            showToast((res && res.message) || 'ล้าง Sessions ไม่สำเร็จ', true);
        }
    } catch (e) {
        showToast('เชื่อมต่อเซิร์ฟเวอร์ไม่สำเร็จ', true);
    } finally {
        if (btn) { btn.disabled = false; btn.innerText = orig || '🧹 ล้างทันที'; }
    }
}

async function archiveAuditLogsFromUI() {
    if (!isAdmin() || !authToken) return;
    if (!confirm('ระบบจะย้าย Audit Log เก่าออกไปเก็บเป็นไฟล์ CSV ในโฟลเดอร์ SRTD_Backups บน Google Drive และคงเหลือ 1,000 แถวล่าสุดในชีต ยืนยันหรือไม่?')) return;
    const btn = document.getElementById('btnArchiveAuditLogs');
    const orig = btn ? btn.innerText : '';
    if (btn) { btn.disabled = true; btn.innerText = '⏳ กำลังย้าย...'; }
    try {
        const res = await postApiAction({ action: 'archiveAuditLogs', token: authToken, keepLatest: 1000 }, 1);
        if (handleUnauthorizedResponse(res)) return;
        if (res && res.status === 'success') {
            showToast(res.message);
            await loadSystemOpsStatus();
        } else {
            showToast((res && res.message) || 'เก็บถาวร Audit Log ไม่สำเร็จ', true);
        }
    } catch (e) {
        showToast('เชื่อมต่อเซิร์ฟเวอร์ไม่สำเร็จ', true);
    } finally {
        if (btn) { btn.disabled = false; btn.innerText = orig || '📦 Archive ตอนนี้'; }
    }
}

// ตรวจสอบ Session เดิมก่อนโหลดข้อมูล เพื่อให้ STAFF เห็นเฉพาะสมาคมของตนทันทีหลังรีเฟรช
async function initApp() {
    syncFiscalYearSelectors();
    syncDynamicMasterCountLabels();
    syncMobileBottomNavActive('dashboard');
    updateInstallUiVisibility();
    populateCoordinatorFilter();
    const hydrated = hydrateDataFromCache();
    if (hydrated) applyUrlParamsOnInit();
    await restoreSession();
    await loadData(3, hydrated, false, hydrated);
    if (!hydrated) applyUrlParamsOnInit();
}
initApp();
