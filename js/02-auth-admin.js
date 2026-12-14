// Module: js/02-auth-admin.js — Chart Plugin, Auth/Session, Audit Log, Trash/Restore, User Management & Navbar
const centerTextPlugin = {
    id: 'centerText',
    beforeDraw(chart) {
        if (chart.config.type !== 'doughnut') return;
        const { ctx, chartArea: { top, bottom, left, right, width, height } } = chart;
        ctx.save();
        const data = chart.data.datasets[0].data;
        const total = data.reduce((a, b) => a + b, 0);
        if (total > 0) {
            ctx.font = 'bold 2rem Prompt';
            ctx.fillStyle = '#1e3a8a'; 
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            const centerX = left + width / 2;
            const centerY = top + height / 2;
            ctx.fillText(total, centerX, centerY - 10);
            ctx.font = '0.875rem Prompt';
            ctx.fillStyle = '#6b7280'; 
            ctx.fillText('โครงการ', centerX, centerY + 15);
        }
        ctx.restore();
    }
};

async function postApiAction(payload, retries = 4, statusEl = null) {
    return await fetchWithRetry(SCRIPT_URL, {
        method: 'POST',
        body: JSON.stringify(payload),
        headers: { 'Content-Type': 'text/plain;charset=utf-8' }
    }, retries, 1500, statusEl);
}

function openLoginModal() {
    const modal = document.getElementById('loginModal');
    modal.classList.remove('hidden');
    setTimeout(() => {
        document.getElementById('loginModalContent').classList.remove('scale-95', 'opacity-0');
        document.getElementById('loginUsername').focus();
    }, 10);
}

function toggleLoginPasswordVisibility() {
    const pwdInput = document.getElementById('loginPassword');
    const toggleBtn = document.getElementById('btnToggleLoginPwd');
    if (!pwdInput || !toggleBtn) return;
    const show = pwdInput.type === 'password';
    pwdInput.type = show ? 'text' : 'password';
    toggleBtn.innerText = show ? '🙈' : '👁️';
}

function closeLoginModal() {
    const modal = document.getElementById('loginModal');
    if (!modal || modal.classList.contains('hidden')) return;
    document.getElementById('loginModalContent').classList.add('scale-95', 'opacity-0');
    setTimeout(() => {
        modal.classList.add('hidden');
        document.getElementById('loginForm').reset();
        document.getElementById('loginErrorMsg').classList.add('hidden');
        const pwdInput = document.getElementById('loginPassword');
        const toggleBtn = document.getElementById('btnToggleLoginPwd');
        if (pwdInput) pwdInput.type = 'password';
        if (toggleBtn) toggleBtn.innerText = '👁️';
    }, 200);
}

function openChangePasswordModal() {
    if (!isLoggedIn()) { openLoginModal(); return; }
    const modal = document.getElementById('changePasswordModal');
    modal.classList.remove('hidden');
    setTimeout(() => {
        document.getElementById('changePasswordModalContent').classList.remove('scale-95', 'opacity-0');
        document.getElementById('oldPasswordInput').focus();
    }, 10);
}

function closeChangePasswordModal() {
    const modal = document.getElementById('changePasswordModal');
    if (!modal || modal.classList.contains('hidden')) return;
    document.getElementById('changePasswordModalContent').classList.add('scale-95', 'opacity-0');
    setTimeout(() => {
        modal.classList.add('hidden');
        document.getElementById('changePasswordForm').reset();
        document.getElementById('changePwdErrorMsg').classList.add('hidden');
    }, 200);
}

function applyCategoryFilterConstraintsForUser() {
    const catEl = document.getElementById('globalFilterCategory');
    if (!catEl) return;
    const satOpt = catEl.querySelector('option[value="กกท."]');
    const assocOpt = catEl.querySelector('option[value="สมาคมกีฬา"]');
    if (!currentUser || isAdmin() || isExecutive()) {
        if (satOpt) satOpt.disabled = false;
        if (assocOpt) assocOpt.disabled = false;
        return;
    }
    const hasSat = Boolean(currentUser.allowSat);
    const hasAssoc = Array.isArray(currentUser.allowedAssociations) && currentUser.allowedAssociations.length > 0;
    if (satOpt) satOpt.disabled = !hasSat;
    if (assocOpt) assocOpt.disabled = !hasAssoc;
    if (catEl.value === 'กกท.' && !hasSat) catEl.value = hasAssoc ? 'สมาคมกีฬา' : '';
    if (catEl.value === 'สมาคมกีฬา' && !hasAssoc) catEl.value = hasSat ? 'กกท.' : '';
}

function applyFormCategoryConstraints() {
    ['mainCategory', 'editMainCategory'].forEach(selId => {
        const sel = document.getElementById(selId);
        if (!sel) return;
        const satOpt = sel.querySelector('option[value="การพัฒนาบุคลากรโดยการกีฬาแห่งประเทศไทย"]');
        const assocOpt = sel.querySelector('option[value="การพัฒนาบุคลากรโดยสมาคมกีฬาแห่งประเทศไทย"]');
        if (!currentUser || isAdmin() || isExecutive()) {
            if (satOpt) satOpt.classList.remove('hidden');
            if (assocOpt) assocOpt.classList.remove('hidden');
            return;
        }
        const hasSat = Boolean(currentUser.allowSat);
        const hasAssoc = Array.isArray(currentUser.allowedAssociations) && currentUser.allowedAssociations.length > 0;
        if (satOpt) satOpt.classList.toggle('hidden', !hasSat);
        if (assocOpt) assocOpt.classList.toggle('hidden', !hasAssoc);
    });
}

function updateAuthUI() {
    const loginBtn = document.getElementById('btn-user-login');
    const authControls = document.getElementById('user-auth-controls');
    const navBadge = document.getElementById('nav-user-badge');
    const btnTracker = document.getElementById('btn-tracker');
    const btnPersonnel = document.getElementById('btn-personnel');
    const btnForm = document.getElementById('btn-form');
    const btnAudit = document.getElementById('btn-audit');
    const btnUsers = document.getElementById('btn-users');
    const btnMaster = document.getElementById('btn-master');
    const btnNavTrash = document.getElementById('btn-nav-trash');
    const navGroupTracking = document.getElementById('nav-group-tracking');
    const navGroupManage = document.getElementById('nav-group-manage');
    const btnExportExecPdf = document.getElementById('btn-export-exec-pdf');
    const profileRoleDesc = document.getElementById('nav-profile-role-desc');
    const scopeBanner = document.getElementById('staffScopeBanner');
    const scopeText = document.getElementById('staffScopeText');

    if (isLoggedIn()) {
        if (loginBtn) loginBtn.classList.add('hidden');
        if (authControls) authControls.classList.remove('hidden');
        if (navBadge) {
            const roleIcon = isExecutive() ? '🏛️' : '👤';
            const roleTag = isAdmin() ? 'ADMIN' : isExecutive() ? 'ผู้บริหาร' : 'STAFF';
            navBadge.innerText = `${roleIcon} ${currentUser.displayName} (${roleTag})`;
        }
        if (profileRoleDesc) {
            const coordCount = Object.keys(COORDINATORS_MAP).length;
            profileRoleDesc.innerText = isAdmin()
                ? 'ผู้ดูแลระบบหลัก — จัดการข้อมูลทั้งหมด & ผู้ใช้งาน'
                : isExecutive()
                    ? `ผู้บริหาร — ดูภาพรวม, ติดตามงานผู้ประสานงาน (${coordCount} ท่าน) และประวัติบุคลากร`
                    : `เจ้าหน้าที่ — รับผิดชอบ ${(currentUser.allowedAssociations || []).length} สมาคม${currentUser.allowSat ? ' + กกท.' : ''}`;
        }
        const canWrite = canWriteAnyProject();
        if (navGroupTracking) navGroupTracking.classList.remove('hidden');
        if (navGroupManage) navGroupManage.classList.remove('hidden');
        if (btnExportExecPdf) btnExportExecPdf.classList.remove('hidden');
        if (btnTracker) btnTracker.classList.toggle('hidden', !canViewTracker());
        if (btnPersonnel) btnPersonnel.classList.remove('hidden');
        if (btnForm) btnForm.classList.toggle('hidden', !canWrite);
        if (btnNavTrash) btnNavTrash.classList.toggle('hidden', !canWrite);
        if (btnAudit) btnAudit.classList.remove('hidden');
        if (btnUsers) btnUsers.classList.toggle('hidden', !isAdmin());
        if (btnMaster) btnMaster.classList.toggle('hidden', !isAdmin());
        const btnTrashTable = document.getElementById('btnOpenTrashTable');
        const btnTrashAudit = document.getElementById('btnOpenTrashAudit');
        if (btnTrashTable) btnTrashTable.classList.toggle('hidden', !canWrite);
        if (btnTrashAudit) btnTrashAudit.classList.toggle('hidden', !canWrite);

        if (scopeBanner && scopeText) {
            if (isStaff()) {
                const assocCount = Array.isArray(currentUser.allowedAssociations) ? currentUser.allowedAssociations.length : 0;
                const satLabel = currentUser.allowSat ? ' + กกท.' : '';
                scopeText.innerHTML = `<b>สิทธิ์ของคุณ (${escapeHtml(currentUser.displayName)}):</b> รับผิดชอบ <b>${assocCount} สมาคม</b>${satLabel} <span class="text-xs text-indigo-700 font-normal">(คลิกชื่อสมาคมเพื่อกรอง หรือกด + เพื่อบันทึกโครงการ)</span>`;
                scopeBanner.classList.remove('hidden');
                renderStaffAssocListPanel();
            } else {
                scopeBanner.classList.add('hidden');
            }
        }

        if ((!canWriteAnyProject() && !document.getElementById('tab-form').classList.contains('hidden')) ||
            (!canViewTracker() && !document.getElementById('tab-tracker').classList.contains('hidden')) ||
            (!isAdmin() && !document.getElementById('tab-users').classList.contains('hidden')) ||
            (!isAdmin() && !document.getElementById('tab-master').classList.contains('hidden'))) {
            switchTab('dashboard');
        }
    } else {
        if (loginBtn) loginBtn.classList.remove('hidden');
        if (authControls) authControls.classList.add('hidden');
        if (navGroupTracking) navGroupTracking.classList.add('hidden');
        if (navGroupManage) navGroupManage.classList.add('hidden');
        if (btnExportExecPdf) btnExportExecPdf.classList.add('hidden');
        if (btnTracker) btnTracker.classList.add('hidden');
        if (btnPersonnel) btnPersonnel.classList.add('hidden');
        if (btnForm) btnForm.classList.add('hidden');
        if (btnNavTrash) btnNavTrash.classList.add('hidden');
        if (btnAudit) btnAudit.classList.add('hidden');
        if (btnUsers) btnUsers.classList.add('hidden');
        if (btnMaster) btnMaster.classList.add('hidden');
        const btnTrashTable = document.getElementById('btnOpenTrashTable');
        const btnTrashAudit = document.getElementById('btnOpenTrashAudit');
        if (btnTrashTable) btnTrashTable.classList.add('hidden');
        if (btnTrashAudit) btnTrashAudit.classList.add('hidden');
        if (scopeBanner) scopeBanner.classList.add('hidden');
        closeEditModal();
        closeDeleteProjectModal();
        if (typeof closeTrashModal === 'function') closeTrashModal();
        closeUserManageModal();
        closeChangePasswordModal();
        closeProjectDetailModal();
        closeInactiveAssocsModal();
        if (!document.getElementById('tab-tracker').classList.contains('hidden') ||
            !document.getElementById('tab-personnel').classList.contains('hidden') ||
            !document.getElementById('tab-form').classList.contains('hidden') ||
            !document.getElementById('tab-audit').classList.contains('hidden') ||
            !document.getElementById('tab-users').classList.contains('hidden')) {
            switchTab('dashboard');
        }
    }

    const coordFilterEl = document.getElementById('globalFilterCoordinator');
    if (coordFilterEl) {
        const hideCoord = !isLoggedIn() || isStaff();
        coordFilterEl.classList.toggle('hidden', hideCoord);
        if (hideCoord) coordFilterEl.value = '';
    }

    if (typeof applyRoleDashboardDefaults === 'function') applyRoleDashboardDefaults();
    applyCategoryFilterConstraintsForUser();
    applyFormCategoryConstraints();
    if (typeof updateLegacyAssocMigrateBanner === 'function') updateLegacyAssocMigrateBanner();
    if (typeof syncMobileAuthAndInstallUI === 'function') syncMobileAuthAndInstallUI();
    if (typeof renderDashboardPersonnelSummaryCard === 'function') renderDashboardPersonnelSummaryCard();
}

async function restoreSession() {
    if (!authToken) {
        clearAuthSession();
        updateAuthUI();
        return false;
    }
    // แสดงสิทธิ์จากแคชทันทีระหว่างตรวจสอบกับเซิร์ฟเวอร์ (กันหน้าจอเด้งหลุดเมื่อเน็ตช้า)
    const cachedUser = loadCachedUser();
    if (cachedUser) {
        currentUser = cachedUser;
        updateAuthUI();
    }
    try {
        const res = await postApiAction({ action: 'verifySession', token: authToken }, 3);
        if (res && res.status === 'success' && res.user) {
            updateCachedUserInActiveStorage(res.user);
            updateAuthUI();
            if (globalData.length > 0 && typeof maybeAutoShowStaffUrgentPopup === 'function') maybeAutoShowStaffUrgentPopup();
            if (isAdmin() && globalData.length > 0 && typeof fetchAdminProjectMeta === 'function') fetchAdminProjectMeta();
            return true;
        }
        if (res && (res.status === 'unauthorized' || res.status === 'forbidden')) {
            clearAuthSession();
            updateAuthUI();
            return false;
        }
    } catch (e) {
        console.warn('Session verify network warning (keeping cached session):', e);
        return Boolean(currentUser);
    }
    return Boolean(currentUser);
}

document.getElementById('loginForm').addEventListener('submit', async function(e) {
    e.preventDefault();
    const username = document.getElementById('loginUsername').value.trim();
    const password = document.getElementById('loginPassword').value;
    const rememberEl = document.getElementById('loginRememberMe');
    const rememberMe = rememberEl ? Boolean(rememberEl.checked) : true;
    const errBox = document.getElementById('loginErrorMsg');
    const errText = document.getElementById('loginErrorText');
    const btn = document.getElementById('btnLoginSubmit');
    const origText = btn.innerText;

    errBox.classList.add('hidden');
    btn.innerText = 'กำลังตรวจสอบ...';
    btn.disabled = true;

    try {
        const res = await postApiAction({ action: 'login', username, password, rememberMe }, 2);
        if (res && res.status === 'success' && res.token && res.user) {
            saveAuthSession(res.token, res.user, rememberMe);
            closeLoginModal();
            updateAuthUI();
            applyGlobalFilter();
            if (typeof urgentPopupShownThisSessionKey !== 'undefined') urgentPopupShownThisSessionKey = '';
            if (typeof maybeAutoShowStaffUrgentPopup === 'function') maybeAutoShowStaffUrgentPopup();
            if (typeof fetchTraineeCounts === 'function') fetchTraineeCounts();
            if (typeof publicPersonnelSummaryCache !== 'undefined') publicPersonnelSummaryCache = null;
            if (typeof fetchPublicPersonnelSummary === 'function') fetchPublicPersonnelSummary(true);
            if (isAdmin() && typeof fetchAdminProjectMeta === 'function') fetchAdminProjectMeta();
            showToast(`ยินดีต้อนรับ ${currentUser.displayName} (${currentUser.role})${rememberMe ? ' • จดจำการเข้าสู่ระบบ 90 วัน' : ''}`);
        } else {
            errText.innerText = (res && res.message) ? res.message : 'เข้าสู่ระบบไม่สำเร็จ';
            errBox.classList.remove('hidden');
        }
    } catch (err) {
        errText.innerText = 'ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้ กรุณาลองใหม่';
        errBox.classList.remove('hidden');
    } finally {
        btn.innerText = origText;
        btn.disabled = false;
    }
});

async function logoutUser() {
    const tok = authToken;
    clearAuthSession();
    if (typeof clearBulkSelection === 'function') clearBulkSelection();
    if (typeof traineeCountsMap !== 'undefined') traineeCountsMap = {};
    if (typeof traineeCountsLoaded !== 'undefined') traineeCountsLoaded = false;
    if (typeof personnelAnalyticsCache !== 'undefined') personnelAnalyticsCache = null;
    if (typeof publicPersonnelSummaryCache !== 'undefined') publicPersonnelSummaryCache = null;
    if (typeof closeTraineesModal === 'function') closeTraineesModal();
    if (typeof closeMissingRosterModal === 'function') closeMissingRosterModal();
    if (typeof closeRoleGuideModal === 'function') closeRoleGuideModal();
    if (typeof urgentPopupShownThisSessionKey !== 'undefined') urgentPopupShownThisSessionKey = '';
    if (typeof closeUrgentAlertModal === 'function') closeUrgentAlertModal(false);
    if (typeof closePersonnelDetailModal === 'function') closePersonnelDetailModal();
    if (typeof closeDataQualityModal === 'function') closeDataQualityModal();
    auditLogsCache = [];
    usersCache = [];
    if (typeof adminUpdatedByMap !== 'undefined') adminUpdatedByMap = {};
    if (Array.isArray(globalData)) globalData.forEach(d => { if (d) d.Updated_By = ''; });
    updateAuthUI();
    applyGlobalFilter();
    if (typeof fetchPublicPersonnelSummary === 'function') fetchPublicPersonnelSummary(true);
    showToast('ออกจากระบบเรียบร้อยแล้ว');
    if (tok) {
        try { await postApiAction({ action: 'logout', token: tok }, 1); } catch (e) {}
    }
}

document.getElementById('changePasswordForm').addEventListener('submit', async function(e) {
    e.preventDefault();
    const oldPassword = document.getElementById('oldPasswordInput').value;
    const newPassword = document.getElementById('newPasswordInput').value;
    const confirmPassword = document.getElementById('confirmNewPasswordInput').value;
    const errBox = document.getElementById('changePwdErrorMsg');
    const btn = document.getElementById('btnChangePwdSubmit');
    const origText = btn.innerText;

    errBox.classList.add('hidden');
    if (newPassword.length < 6) {
        errBox.innerText = 'รหัสผ่านใหม่ต้องมีอย่างน้อย 6 ตัวอักษร';
        errBox.classList.remove('hidden');
        return;
    }
    if (newPassword !== confirmPassword) {
        errBox.innerText = 'รหัสผ่านใหม่และการยืนยันไม่ตรงกัน';
        errBox.classList.remove('hidden');
        return;
    }

    btn.innerText = 'กำลังบันทึก...';
    btn.disabled = true;
    try {
        const res = await postApiAction({ action: 'changePassword', token: authToken, oldPassword, newPassword }, 2);
        if (handleUnauthorizedResponse(res)) return;
        if (res && res.status === 'success') {
            closeChangePasswordModal();
            showToast('เปลี่ยนรหัสผ่านเรียบร้อยแล้ว');
        } else {
            errBox.innerText = (res && res.message) ? res.message : 'เปลี่ยนรหัสผ่านไม่สำเร็จ';
            errBox.classList.remove('hidden');
        }
    } catch (err) {
        errBox.innerText = 'เชื่อมต่อเซิร์ฟเวอร์ไม่สำเร็จ';
        errBox.classList.remove('hidden');
    } finally {
        btn.innerText = origText;
        btn.disabled = false;
    }
});

// ======================== Audit Log Tab ========================
async function loadAuditLogs() {
    if (!isLoggedIn()) return;
    const tbody = document.getElementById('auditTableBody');
    const hintEl = document.getElementById('auditScopeHint');
    if (hintEl) {
        hintEl.innerText = (isAdmin() || isExecutive())
            ? 'แสดงประวัติการสร้าง แก้ไข นำเข้าข้อมูล และการเข้าใช้งานระบบทั้งหมด'
            : 'แสดงประวัติการแก้ไขเฉพาะสมาคมกีฬาที่คุณรับผิดชอบ และประวัติการเข้าใช้งานของคุณ';
    }
    if (tbody) {
        tbody.innerHTML = `<tr><td colspan="5" class="p-6 text-center text-gray-400">⏳ กำลังโหลดประวัติการแก้ไข...</td></tr>`;
    }
    try {
        const res = await postApiAction({ action: 'getAuditLogs', token: authToken, limit: 300 }, 2);
        if (handleUnauthorizedResponse(res)) return;
        if (res && res.status === 'success') {
            auditLogsCache = Array.isArray(res.logs) ? res.logs : [];
            renderAuditTable();
        } else {
            if (tbody) tbody.innerHTML = `<tr><td colspan="5" class="p-6 text-center text-red-500">${escapeHtml((res && res.message) || 'โหลดประวัติไม่สำเร็จ')}</td></tr>`;
        }
    } catch (e) {
        if (tbody) tbody.innerHTML = `<tr><td colspan="5" class="p-6 text-center text-red-500">ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้</td></tr>`;
    }
}

function getAuditActionBadge(action) {
    if (action === 'CREATE') return `<span class="px-2 py-0.5 rounded-full text-xs font-bold bg-emerald-100 text-emerald-700">➕ สร้างใหม่</span>`;
    if (action === 'UPDATE') return `<span class="px-2 py-0.5 rounded-full text-xs font-bold bg-amber-100 text-amber-800">✏️ แก้ไข</span>`;
    if (action === 'DELETE') return `<span class="px-2 py-0.5 rounded-full text-xs font-bold bg-red-100 text-red-700">🗑️ ลบรายการ</span>`;
    if (action === 'RESTORE') return `<span class="px-2 py-0.5 rounded-full text-xs font-bold bg-teal-100 text-teal-800">♻️ กู้คืนรายการ</span>`;
    if (action === 'MIGRATE_ASSOCIATIONS') return `<span class="px-2 py-0.5 rounded-full text-xs font-bold bg-amber-100 text-amber-800">🏷️ อัปเดตชื่อสมาคม</span>`;
    if (action === 'UPDATE_MASTER_CONFIG') return `<span class="px-2 py-0.5 rounded-full text-xs font-bold bg-indigo-100 text-indigo-800">⚙️ ตั้งค่า Master Data</span>`;
    if (action === 'SYSTEM_BACKUP') return `<span class="px-2 py-0.5 rounded-full text-xs font-bold bg-blue-100 text-blue-800">💾 สำรองข้อมูล</span>`;
    if (action === 'AUDIT_ARCHIVE') return `<span class="px-2 py-0.5 rounded-full text-xs font-bold bg-amber-100 text-amber-900">📦 เก็บถาวร Audit</span>`;
    if (action === 'SYSTEM_MAINTENANCE') return `<span class="px-2 py-0.5 rounded-full text-xs font-bold bg-slate-200 text-slate-800">🧹 บำรุงรักษาระบบ</span>`;
    if (action === 'LOGIN_LOCKED') return `<span class="px-2 py-0.5 rounded-full text-xs font-bold bg-red-100 text-red-800">🔒 ล็อกชั่วคราว</span>`;
    if (action === 'FIX_BUDDHIST_DATES') return `<span class="px-2 py-0.5 rounded-full text-xs font-bold bg-orange-100 text-orange-800">🩺 แปลงวันที่ พ.ศ.→ค.ศ.</span>`;
    if (action === 'IMPORT_TRAINEES') return `<span class="px-2 py-0.5 rounded-full text-xs font-bold bg-teal-100 text-teal-800">👥 นำเข้ารายชื่อ</span>`;
    if (action === 'CREATE_TRAINEE' || action === 'UPDATE_TRAINEE') return `<span class="px-2 py-0.5 rounded-full text-xs font-bold bg-cyan-100 text-cyan-800">👤 รายชื่อบุคคล</span>`;
    if (action === 'DELETE_TRAINEE') return `<span class="px-2 py-0.5 rounded-full text-xs font-bold bg-rose-100 text-rose-700">🗑️ ลบรายชื่อ</span>`;
    if (action === 'EXPORT_TRAINEES' || action === 'VIEW_SENSITIVE_TRAINEES') return `<span class="px-2 py-0.5 rounded-full text-xs font-bold bg-purple-100 text-purple-800">🔐 PDPA รายชื่อ</span>`;
    if (action === 'BATCH_IMPORT') return `<span class="px-2 py-0.5 rounded-full text-xs font-bold bg-indigo-100 text-indigo-700">📥 นำเข้า Excel</span>`;
    if (action === 'USER_CREATE' || action === 'USER_UPDATE') return `<span class="px-2 py-0.5 rounded-full text-xs font-bold bg-purple-100 text-purple-700">👥 จัดการผู้ใช้</span>`;
    return `<span class="px-2 py-0.5 rounded-full text-xs font-bold bg-slate-100 text-slate-700">🔐 ${escapeHtml(action)}</span>`;
}

function renderAuditTable() {
    const tbody = document.getElementById('auditTableBody');
    if (!tbody) return;
    const actionFilter = (document.getElementById('auditActionFilter') || {}).value || '';
    const keyword = ((document.getElementById('auditSearchInput') || {}).value || '').trim().toLowerCase();

    const filtered = auditLogsCache.filter(entry => {
        let matchAction = true;
        if (actionFilter === 'USER') matchAction = (entry.action === 'USER_CREATE' || entry.action === 'USER_UPDATE');
        else if (actionFilter === 'TRAINEE') matchAction = String(entry.action || '').includes('TRAINEE');
        else if (actionFilter === 'AUTH') matchAction = (entry.action === 'LOGIN' || entry.action === 'LOGOUT' || entry.action === 'PASSWORD_CHANGE');
        else if (actionFilter) matchAction = (entry.action === actionFilter);

        const matchKw = !keyword || [entry.username, entry.displayName, entry.projectId, entry.subCategory, entry.changedFields].some(v => String(v || '').toLowerCase().includes(keyword));
        return matchAction && matchKw;
    });

    if (filtered.length === 0) {
        tbody.innerHTML = `<tr><td colspan="5" class="p-6 text-center text-gray-400">ไม่พบประวัติที่ตรงกับเงื่อนไข</td></tr>`;
        return;
    }

    tbody.innerHTML = filtered.map(entry => `<tr class="hover:bg-blue-50/40">
        <td class="p-3 font-mono text-xs text-gray-500 whitespace-nowrap">${escapeHtml(entry.timestamp)}</td>
        <td class="p-3 whitespace-nowrap"><div class="font-medium text-gray-800">${escapeHtml(entry.displayName || entry.username)}</div><div class="text-[11px] text-gray-400 font-mono">${escapeHtml(entry.username)} (${escapeHtml(entry.role)})</div></td>
        <td class="p-3 whitespace-nowrap">${getAuditActionBadge(entry.action)}</td>
        <td class="p-3"><div class="font-mono text-xs font-bold text-blue-700">${escapeHtml(entry.projectId || '-')}</div><div class="text-xs text-gray-500">${escapeHtml(entry.subCategory && entry.subCategory !== '-' ? entry.subCategory : (entry.mainCategory || '-'))}</div></td>
        <td class="p-3 text-xs text-gray-700 leading-relaxed">${escapeHtml(entry.changedFields || '-')}</td>
    </tr>`).join('');
}

// ======================== Trash & Restore Modal (Deleted_Projects) ========================
function openTrashModal() {
    if (!isLoggedIn()) { openLoginModal(); return; }
    if (!canWriteAnyProject()) {
        showToast('คุณไม่มีสิทธิ์กู้คืนรายการโครงการ', true);
        return;
    }
    const hintEl = document.getElementById('trashScopeHint');
    if (hintEl) {
        hintEl.innerText = isAdmin()
            ? 'แสดงรายการที่ถูกลบทั้งหมดในชีต Deleted_Projects (ADMIN กู้คืนได้ทุกรายการ)'
            : 'แสดงรายการที่ถูกลบเฉพาะสมาคมกีฬา/หน่วยงานที่คุณรับผิดชอบ';
    }
    const searchEl = document.getElementById('trashSearchInput');
    if (searchEl) searchEl.value = '';
    const modal = document.getElementById('trashModal');
    const content = document.getElementById('trashModalContent');
    modal.classList.remove('hidden');
    setTimeout(() => content.classList.remove('scale-95', 'opacity-0'), 10);
    loadDeletedProjectsList();
}

function closeTrashModal() {
    const modal = document.getElementById('trashModal');
    const content = document.getElementById('trashModalContent');
    if (!modal || modal.classList.contains('hidden')) return;
    content.classList.add('scale-95', 'opacity-0');
    setTimeout(() => modal.classList.add('hidden'), 200);
}

async function loadDeletedProjectsList() {
    const body = document.getElementById('trashListBody');
    if (!body) return;
    body.innerHTML = `<div class="p-8 text-center text-gray-500 font-medium">⏳ กำลังโหลดรายการจากถังขยะ (Deleted_Projects)...</div>`;
    try {
        const res = await postApiAction({ action: 'listDeletedProjects', token: authToken }, 2);
        if (handleUnauthorizedResponse(res)) { closeTrashModal(); return; }
        if (res && res.status === 'success') {
            trashItemsCache = Array.isArray(res.items) ? res.items : [];
            renderTrashList();
        } else {
            body.innerHTML = `<div class="p-6 text-center text-red-600 bg-red-50 rounded-xl border border-red-200">${escapeHtml((res && res.message) || 'โหลดข้อมูลถังขยะไม่สำเร็จ')}</div>`;
        }
    } catch (e) {
        body.innerHTML = `<div class="p-6 text-center text-red-600 bg-red-50 rounded-xl border border-red-200">ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้ กรุณาลองใหม่</div>`;
    }
}

function renderTrashList() {
    const body = document.getElementById('trashListBody');
    if (!body) return;
    const kw = String((document.getElementById('trashSearchInput') || {}).value || '').trim().toLowerCase();
    const list = trashItemsCache.filter(item => {
        if (!kw) return true;
        return [item.ID, item.Sub_Category, item.Main_Category, item.Project_Name, item.Deleted_By, item.Delete_Reason]
            .some(v => String(v || '').toLowerCase().includes(kw));
    });

    if (list.length === 0) {
        body.innerHTML = `<div class="p-8 text-center text-gray-400 bg-white rounded-xl border border-gray-200">${trashItemsCache.length === 0 ? '✨ ถังขยะว่างเปล่า ไม่มีรายการที่ถูกลบ' : 'ไม่พบรายการที่ตรงกับคำค้นหา'}</div>`;
        return;
    }

    body.innerHTML = list.map(item => {
        const safeId = escapeJsString(item.ID);
        const safeDeletedAt = escapeJsString(item.Deleted_At || '');
        const appBudget = parseSafeNumber(item.Approved_Budget).toLocaleString();
        const actLine = (item.Project_Activity && item.Project_Activity !== '-' ? item.Project_Activity : '')
            + (item.Project_Name && item.Project_Name !== '-' ? ` (${item.Project_Name})` : '');
        return `<div class="bg-white border border-gray-200 rounded-xl p-3.5 shadow-xs flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
            <div class="space-y-1 min-w-0 flex-1">
                <div class="flex items-center gap-2 flex-wrap">
                    <span class="font-mono text-xs font-bold text-red-700 bg-red-50 px-2 py-0.5 rounded border border-red-200">${escapeHtml(item.ID || '')}</span>
                    ${getFiscalYearBadgeHtml(item)}
                    <span class="text-xs font-bold text-blue-900">${appBudget} บาท</span>
                </div>
                <div class="font-bold text-sm text-gray-800">${escapeHtml(item.Sub_Category || item.Main_Category || '-')}</div>
                ${actLine ? `<div class="text-xs text-gray-600">${escapeHtml(actLine)}</div>` : ''}
                <div class="text-xs text-gray-500 flex flex-wrap gap-x-3 gap-y-0.5 pt-0.5">
                    <span>🗑️ ลบโดย: <b>${escapeHtml(item.Deleted_By || '-')}</b></span>
                    <span>🕒 เมื่อ: ${escapeHtml(item.Deleted_At || '-')}</span>
                    <span class="text-amber-800">💬 เหตุผล: <b>${escapeHtml(item.Delete_Reason || '-')}</b></span>
                </div>
            </div>
            <button type="button" onclick="restoreDeletedProject('${safeId}', '${safeDeletedAt}', this)" class="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold shadow-sm transition whitespace-nowrap shrink-0 flex items-center gap-1.5">
                ♻️ กู้คืนรายการ
            </button>
        </div>`;
    }).join('');
}

async function restoreDeletedProject(projectId, deletedAt, btnEl) {
    if (!confirm(`ยืนยันกู้คืนโครงการ "${projectId}" กลับเข้าสู่ตารางหลักหรือไม่?`)) return;
    if (btnEl && btnEl.disabled) return;
    const origText = btnEl ? btnEl.innerText : '';
    if (btnEl) { btnEl.disabled = true; btnEl.innerText = 'กำลังกู้คืน...'; }
    try {
        const res = await fetchWithRetry(SCRIPT_URL, {
            method: 'POST',
            body: JSON.stringify({
                action: 'restoreDeletedProject',
                token: authToken,
                projectId: projectId,
                deletedAt: deletedAt || ''
            }),
            headers: { 'Content-Type': 'text/plain;charset=utf-8' }
        }, 4, 1800, btnEl);

        if (handleUnauthorizedResponse(res)) { closeTrashModal(); return; }
        if (res && res.status === 'success') {
            const idx = trashItemsCache.findIndex(x => String(x.ID || '').trim() === String(projectId).trim() && (!deletedAt || String(x.Deleted_At || '') === deletedAt));
            if (idx !== -1) trashItemsCache.splice(idx, 1);
            renderTrashList();
            if (res.restoredItem) {
                const normalized = normalizeProjectRows([res.restoredItem]);
                if (normalized.length > 0 && !globalData.some(d => String(d.ID || '').trim() === String(projectId).trim())) {
                    globalData.push(normalized[0]);
                    refreshDashboardAfterEdit();
                    updateLastSyncTimestamp();
                }
            }
            if (typeof fetchTraineeCounts === 'function') fetchTraineeCounts();
            loadData(2, true, false, true);
            showToast(res.message || `กู้คืนโครงการ ${projectId} เรียบร้อยแล้ว`);
        } else {
            alert('ไม่สามารถกู้คืนได้: ' + ((res && res.message) || 'ไม่ทราบสาเหตุ'));
            if (btnEl) { btnEl.disabled = false; btnEl.innerText = origText; }
        }
    } catch (e) {
        alert('เชื่อมต่อเซิร์ฟเวอร์ไม่สำเร็จ กรุณาลองใหม่');
        if (btnEl) { btnEl.disabled = false; btnEl.innerText = origText; }
    }
}

// ======================== User Management Tab (ADMIN Only) ========================
let umSelectedAssocsSet = new Set();

function getAllAssociationChoices() {
    const set = new Set(associations);
    globalData.forEach(item => {
        if ((item.Main_Category || '').includes('สมาคมกีฬา')) {
            const sub = String(item.Sub_Category || '').trim();
            if (sub && sub !== '-') set.add(sub);
        }
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'th'));
}

function updateUserAssocCountLabel() {
    const el = document.getElementById('userAssocSelectedCount');
    if (el) el.innerText = `${umSelectedAssocsSet.size} สมาคม`;
}

function renderUserAssocChecklist() {
    const container = document.getElementById('userAssocChecklist');
    if (!container) return;
    const query = ((document.getElementById('userAssocSearch') || {}).value || '').trim().toLowerCase();
    const allList = getAllAssociationChoices();
    const visible = query ? allList.filter(a => a.toLowerCase().includes(query)) : allList;

    if (visible.length === 0) {
        container.innerHTML = `<div class="p-3 text-center text-xs text-gray-400">ไม่พบชื่อสมาคมที่ตรงกับ "${escapeHtml(query)}"</div>`;
        return;
    }
    container.innerHTML = visible.map(name => {
        const checked = umSelectedAssocsSet.has(name) ? 'checked' : '';
        return `<label class="flex items-center gap-2 px-2 py-1.5 rounded hover:bg-blue-50 cursor-pointer">
            <input type="checkbox" class="um-assoc-cb w-4 h-4 text-blue-600 rounded shrink-0" value="${escapeHtml(name)}" ${checked}>
            <span class="text-xs sm:text-sm text-gray-800">${escapeHtml(name)}</span>
        </label>`;
    }).join('');
}

function selectVisibleUserAssocs() {
    document.querySelectorAll('#userAssocChecklist .um-assoc-cb').forEach(cb => {
        cb.checked = true;
        umSelectedAssocsSet.add(cb.value);
    });
    updateUserAssocCountLabel();
}

function clearAllUserAssocs() {
    umSelectedAssocsSet.clear();
    renderUserAssocChecklist();
    updateUserAssocCountLabel();
}

document.getElementById('userAssocChecklist').addEventListener('change', function(e) {
    if (!e.target.classList.contains('um-assoc-cb')) return;
    if (e.target.checked) umSelectedAssocsSet.add(e.target.value);
    else umSelectedAssocsSet.delete(e.target.value);
    updateUserAssocCountLabel();
});
document.getElementById('userAssocSearch').addEventListener('input', renderUserAssocChecklist);
document.getElementById('umRole').addEventListener('change', function() {
    const isStaff = this.value === 'STAFF';
    document.getElementById('umAssocSection').classList.toggle('hidden', !isStaff);
    document.getElementById('umAllowSatWrapper').classList.toggle('hidden', !isStaff);
});

function openUserManageModal(usernameToEdit) {
    if (!isAdmin()) return;
    const isNew = !usernameToEdit;
    document.getElementById('userModalIsNew').value = isNew ? '1' : '0';
    document.getElementById('userModalTitle').innerText = isNew ? '👤 เพิ่มผู้ใช้งานใหม่' : `✏️ แก้ไขผู้ใช้งาน: ${usernameToEdit}`;

    const unameEl = document.getElementById('umUsername');
    const pwdEl = document.getElementById('umPassword');
    const pwdLabel = document.getElementById('umPasswordLabel');
    document.getElementById('userAssocSearch').value = '';

    if (isNew) {
        unameEl.value = '';
        unameEl.readOnly = false;
        unameEl.classList.remove('bg-gray-100');
        document.getElementById('umDisplayName').value = '';
        document.getElementById('umRole').value = 'STAFF';
        document.getElementById('umActive').checked = true;
        document.getElementById('umAllowSat').checked = false;
        pwdEl.value = '';
        pwdEl.required = true;
        pwdLabel.innerHTML = 'รหัสผ่านเริ่มต้น <span class="text-red-500">*</span>';
        umSelectedAssocsSet = new Set();
    } else {
        const u = usersCache.find(x => x.username === usernameToEdit);
        if (!u) return;
        unameEl.value = u.username;
        unameEl.readOnly = true;
        unameEl.classList.add('bg-gray-100');
        document.getElementById('umDisplayName').value = u.displayName;
        document.getElementById('umRole').value = u.role;
        document.getElementById('umActive').checked = Boolean(u.active);
        document.getElementById('umAllowSat').checked = Boolean(u.allowSat);
        pwdEl.value = '';
        pwdEl.required = false;
        pwdLabel.innerHTML = 'รีเซ็ตรหัสผ่านใหม่ <span class="text-gray-400 font-normal">(เว้นว่างถ้าไม่เปลี่ยน)</span>';
        umSelectedAssocsSet = new Set(Array.isArray(u.allowedAssociations) ? u.allowedAssociations : []);
    }

    const isStaff = document.getElementById('umRole').value === 'STAFF';
    document.getElementById('umAssocSection').classList.toggle('hidden', !isStaff);
    document.getElementById('umAllowSatWrapper').classList.toggle('hidden', !isStaff);
    renderUserAssocChecklist();
    updateUserAssocCountLabel();

    const modal = document.getElementById('userManageModal');
    modal.classList.remove('hidden');
    setTimeout(() => {
        document.getElementById('userManageModalContent').classList.remove('scale-95', 'opacity-0');
    }, 10);
}

function closeUserManageModal() {
    const modal = document.getElementById('userManageModal');
    if (!modal || modal.classList.contains('hidden')) return;
    document.getElementById('userManageModalContent').classList.add('scale-95', 'opacity-0');
    setTimeout(() => {
        modal.classList.add('hidden');
    }, 200);
}

async function loadUsersList() {
    if (!isAdmin()) return;
    const tbody = document.getElementById('usersTableBody');
    if (tbody) tbody.innerHTML = `<tr><td colspan="7" class="p-6 text-center text-gray-400">⏳ กำลังโหลดรายชื่อผู้ใช้งาน...</td></tr>`;
    try {
        const res = await postApiAction({ action: 'listUsers', token: authToken }, 2);
        if (handleUnauthorizedResponse(res)) return;
        if (res && res.status === 'success') {
            usersCache = Array.isArray(res.users) ? res.users : [];
            renderUsersTable();
        } else {
            if (tbody) tbody.innerHTML = `<tr><td colspan="7" class="p-6 text-center text-red-500">${escapeHtml((res && res.message) || 'โหลดรายชื่อผู้ใช้ไม่สำเร็จ')}</td></tr>`;
        }
    } catch (e) {
        if (tbody) tbody.innerHTML = `<tr><td colspan="7" class="p-6 text-center text-red-500">ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้</td></tr>`;
    }
}

function renderUsersTable() {
    const tbody = document.getElementById('usersTableBody');
    if (!tbody) return;
    if (usersCache.length === 0) {
        tbody.innerHTML = `<tr><td colspan="7" class="p-6 text-center text-gray-400">ยังไม่มีข้อมูลผู้ใช้งาน</td></tr>`;
        return;
    }
    tbody.innerHTML = usersCache.map(u => {
        const roleBadge = u.role === 'ADMIN'
            ? `<span class="px-2 py-0.5 rounded-full text-xs font-bold bg-purple-100 text-purple-700">👑 ADMIN</span>`
            : u.role === 'EXECUTIVE'
                ? `<span class="px-2 py-0.5 rounded-full text-xs font-bold bg-amber-100 text-amber-800">🏛️ EXECUTIVE</span>`
                : `<span class="px-2 py-0.5 rounded-full text-xs font-bold bg-blue-100 text-blue-700">👤 STAFF</span>`;
        const statusBadge = u.active
            ? `<span class="px-2 py-0.5 rounded-full text-xs font-bold bg-emerald-100 text-emerald-700">เปิดใช้งาน</span>`
            : `<span class="px-2 py-0.5 rounded-full text-xs font-bold bg-red-100 text-red-700">ระงับ</span>`;
        let scopeText = 'ทุกสมาคม + กกท.';
        if (u.role === 'EXECUTIVE') {
            const coordCount = Object.keys(COORDINATORS_MAP).length;
            scopeText = `<span class="text-amber-800 font-medium">ดูข้อมูลทั้งหมด + ติดตามงานผู้ประสานงาน (${coordCount} ท่าน) (อ่านอย่างเดียว)</span>`;
        } else if (u.role !== 'ADMIN') {
            const cnt = Array.isArray(u.allowedAssociations) ? u.allowedAssociations.length : 0;
            const satTag = u.allowSat ? '<span class="inline-block px-1.5 py-0.5 mr-1 rounded bg-indigo-100 text-indigo-800 text-[10px] font-bold">กกท.</span>' : '';
            const preview = cnt > 0 ? escapeHtml(u.allowedAssociations.slice(0, 2).join(', ')) + (cnt > 2 ? ` (+${cnt - 2})` : '') : (u.allowSat ? '' : '<span class="text-rose-600">ยังไม่กำหนดสมาคม</span>');
            scopeText = `${satTag}<b>${cnt} สมาคม</b> <div class="text-xs text-gray-500">${preview}</div>`;
        }
        return `<tr class="hover:bg-blue-50/40">
            <td class="p-3 font-mono font-bold text-blue-800">${escapeHtml(u.username)}</td>
            <td class="p-3 font-medium text-gray-800">${escapeHtml(u.displayName)}</td>
            <td class="p-3 text-center">${roleBadge}</td>
            <td class="p-3 text-xs">${scopeText}</td>
            <td class="p-3 text-center">${statusBadge}</td>
            <td class="p-3 font-mono text-xs text-gray-500">${escapeHtml(u.lastLogin || '-')}</td>
            <td class="p-3 text-center"><button type="button" onclick="openUserManageModal('${escapeJsString(u.username)}')" class="px-3 py-1 bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 rounded-lg text-xs font-bold transition">✏️ แก้ไข</button></td>
        </tr>`;
    }).join('');
}

document.getElementById('userManageForm').addEventListener('submit', async function(e) {
    e.preventDefault();
    const isNew = document.getElementById('userModalIsNew').value === '1';
    const btn = document.getElementById('umSubmitBtn');
    const origText = btn.innerText;
    btn.innerText = 'กำลังบันทึก...';
    btn.disabled = true;

    const payload = {
        action: 'saveUser',
        token: authToken,
        isNew: isNew,
        userData: {
            username: document.getElementById('umUsername').value.trim().toLowerCase(),
            displayName: document.getElementById('umDisplayName').value.trim(),
            role: document.getElementById('umRole').value,
            allowSat: document.getElementById('umAllowSat').checked,
            allowedAssociations: Array.from(umSelectedAssocsSet),
            active: document.getElementById('umActive').checked,
            password: document.getElementById('umPassword').value
        }
    };

    try {
        const res = await postApiAction(payload, 2);
        if (handleUnauthorizedResponse(res)) return;
        if (res && res.status === 'success') {
            closeUserManageModal();
            showToast(res.message);
            loadUsersList();
        } else {
            alert((res && res.message) || 'บันทึกผู้ใช้งานไม่สำเร็จ');
        }
    } catch (err) {
        alert('เชื่อมต่อเซิร์ฟเวอร์ไม่สำเร็จ กรุณาลองใหม่');
    } finally {
        btn.innerText = origText;
        btn.disabled = false;
    }
});

function closeAllNavDropdowns() {
    document.querySelectorAll('.nav-dropdown-menu').forEach(el => el.classList.add('hidden'));
}

function toggleNavDropdown(groupKey, evt) {
    if (evt && evt.stopPropagation) evt.stopPropagation();
    const target = document.getElementById(`nav-menu-${groupKey}`);
    if (!target) return;
    const willOpen = target.classList.contains('hidden');
    closeAllNavDropdowns();
    if (willOpen) target.classList.remove('hidden');
}

document.addEventListener('click', (e) => {
    if (!e.target.closest || !e.target.closest('#nav-group-analytics, #nav-group-tracking, #nav-group-manage, #nav-group-export, #user-auth-controls')) {
        closeAllNavDropdowns();
    }
});

function syncNavbarActiveState(tabName) {
    const btnDash = document.getElementById('btn-dashboard');
    if (btnDash) {
        btnDash.className = tabName === 'dashboard'
            ? 'px-3 py-1.5 rounded-lg font-bold text-xs lg:text-sm bg-yellow-400 text-blue-950 shadow-xs transition whitespace-nowrap'
            : 'px-3 py-1.5 rounded-lg font-medium text-xs lg:text-sm text-white hover:bg-blue-700/70 transition whitespace-nowrap';
    }
    const groupMap = {
        analytics: ['analytics', 'map', 'pathway'],
        tracking: ['personnel', 'tracker'],
        manage: ['form', 'audit', 'users', 'master']
    };
    Object.keys(groupMap).forEach(gKey => {
        const trigger = document.getElementById(`btn-nav-${gKey}`);
        if (!trigger) return;
        const isGroupActive = groupMap[gKey].includes(tabName);
        trigger.className = isGroupActive
            ? 'px-3 py-1.5 rounded-lg font-bold text-xs lg:text-sm bg-yellow-400 text-blue-950 shadow-xs transition whitespace-nowrap flex items-center gap-1'
            : 'px-3 py-1.5 rounded-lg font-medium text-xs lg:text-sm text-white hover:bg-blue-700/70 transition whitespace-nowrap flex items-center gap-1';
    });
    ['analytics', 'map', 'pathway', 'tracker', 'personnel', 'form', 'audit', 'users', 'master'].forEach(t => {
        const itemBtn = document.getElementById(`btn-${t}`);
        if (!itemBtn) return;
        const isHidden = itemBtn.classList.contains('hidden');
        const isActive = (t === tabName);
        const baseCls = t === 'form'
            ? 'w-full text-left px-3.5 py-2 text-xs sm:text-sm flex items-center gap-2 transition '
            : 'w-full text-left px-3.5 py-2 text-xs sm:text-sm flex items-center gap-2 transition ';
        itemBtn.className = baseCls + (isActive
            ? 'bg-blue-50 text-blue-900 font-bold'
            : (t === 'form' ? 'font-bold text-blue-800 hover:bg-blue-50' : 'font-medium text-gray-700 hover:bg-blue-50 hover:text-blue-900'))
            + (isHidden ? ' hidden' : '');
    });
}

document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
        closeAllNavDropdowns();
        if (!document.getElementById('trashModal').classList.contains('hidden')) closeTrashModal();
        if (!document.getElementById('deleteProjectModal').classList.contains('hidden')) closeDeleteProjectModal();
        const editModalOpen = !document.getElementById('editProjectModal').classList.contains('hidden');
        if (editModalOpen) closeEditModal();
        if (!document.getElementById('loginModal').classList.contains('hidden')) closeLoginModal();
        if (!document.getElementById('changePasswordModal').classList.contains('hidden')) closeChangePasswordModal();
        if (!document.getElementById('userManageModal').classList.contains('hidden')) closeUserManageModal();
        const projModalOpen = !document.getElementById('projectDetailModal').classList.contains('hidden');
        if (projModalOpen) closeProjectDetailModal();
        const trM = document.getElementById('traineesModal');
        if (trM && !trM.classList.contains('hidden') && typeof closeTraineesModal === 'function') closeTraineesModal();
        const pwM = document.getElementById('pathwayDetailModal');
        if (!projModalOpen && pwM && !pwM.classList.contains('hidden') && typeof closePathwayDetailModal === 'function') closePathwayDetailModal();
        const mrM = document.getElementById('missingRosterModal');
        if (!projModalOpen && mrM && !mrM.classList.contains('hidden') && typeof closeMissingRosterModal === 'function') closeMissingRosterModal();
        const rgM = document.getElementById('roleGuideModal');
        if (!projModalOpen && rgM && !rgM.classList.contains('hidden') && typeof closeRoleGuideModal === 'function') closeRoleGuideModal();
        const uaM = document.getElementById('urgentAlertModal');
        if (!editModalOpen && !projModalOpen && uaM && !uaM.classList.contains('hidden') && typeof closeUrgentAlertModal === 'function') closeUrgentAlertModal(false);
        const persM = document.getElementById('personnelDetailModal');
        if (persM && !persM.classList.contains('hidden') && typeof closePersonnelDetailModal === 'function') closePersonnelDetailModal();
        if (!document.getElementById('inactiveAssocsModal').classList.contains('hidden')) closeInactiveAssocsModal();
        const dqM = document.getElementById('dataQualityModal');
        if (dqM && !dqM.classList.contains('hidden') && typeof closeDataQualityModal === 'function') closeDataQualityModal();
        const iosM = document.getElementById('iosInstallModal');
        if (iosM && !iosM.classList.contains('hidden')) closeIosInstallModal();
        const moreM = document.getElementById('mobileMoreSheet');
        if (moreM && !moreM.classList.contains('hidden')) closeMobileMoreSheet();
    }
});
