// Module: js/06-trainees.js — Phase 3A Project Trainees Roster, PDPA Masking & Excel Import/Export
// ======================== 🌟 Phase 3A: Project Trainees Roster & Import ========================
let traineeCountsMap = {};
let activeTraineesProjectId = '';
let activeTraineesList = [];
let activeTraineesSummary = { total: 0, passed: 0 };
let activeTraineesCanEdit = false;
let activeTraineesRevealed = false;
let parsedExcelTrainees = [];
let parsedPasteTrainees = [];
let pasteRawMatrixCache = [];
let pasteColumnMappings = [];

const PASTE_FIELD_OPTIONS = [
    { val: 'ignore', label: '-- ไม่นำเข้า --' },
    { val: 'fullName', label: 'ชื่อ-นามสกุล (รวมช่องเดียว)' },
    { val: 'prefix', label: 'คำนำหน้า' },
    { val: 'firstName', label: 'ชื่อ' },
    { val: 'lastName', label: 'นามสกุล' },
    { val: 'citizenId', label: 'เลขบัตร 13 หลัก' },
    { val: 'gender', label: 'เพศ' },
    { val: 'roleType', label: 'ประเภทบุคลากร' },
    { val: 'organization', label: 'สังกัด / สโมสร' },
    { val: 'province', label: 'จังหวัด' },
    { val: 'certificateNo', label: 'เลขที่วุฒิบัตร' },
    { val: 'resultStatus', label: 'ผลประเมิน' },
    { val: 'phone', label: 'เบอร์โทรศัพท์' }
];

function validateThaiCitizenIdChecksum(raw) {
    const trimmed = String(raw ?? '').trim();
    if (!trimmed || trimmed === '-') return { clean: '', status: 'empty' };
    if (/[A-Za-z]/.test(trimmed)) {
        return { clean: trimmed.replace(/[\s\-]/g, '').toUpperCase(), status: 'non_thai_id' };
    }
    const digits = trimmed.replace(/\D/g, '');
    if (!digits) return { clean: '', status: 'empty' };
    if (digits.length !== 13) return { clean: digits, status: 'invalid_length' };
    let sum = 0;
    for (let i = 0; i < 12; i++) {
        sum += parseInt(digits[i], 10) * (13 - i);
    }
    const check = (11 - (sum % 11)) % 10;
    return {
        clean: digits,
        status: check === parseInt(digits[12], 10) ? 'valid' : 'invalid_checksum'
    };
}

function splitThaiFullName(raw) {
    let s = String(raw ?? '').replace(/\s+/g, ' ').trim();
    if (!s) return { prefix: '', firstName: '', lastName: '' };
    const prefixes = [
        'ว่าที่ ร.ต.อ.', 'ว่าที่ ร.ต.ท.', 'ว่าที่ ร.ต.ต.', 'ว่าที่ ร.ต.', 'ว่าที่ร้อยตรี',
        'ผศ.ดร.', 'รศ.ดร.', 'ศ.ดร.', 'พ.ต.อ.', 'พ.ต.ท.', 'พ.ต.ต.', 'พ.อ.', 'พ.ท.', 'พ.ต.',
        'ร.ต.อ.', 'ร.ต.ท.', 'ร.ต.ต.', 'ส.ต.อ.', 'จ.ส.อ.', 'ดร.', 'ผศ.', 'รศ.', 'ศ.',
        'นางสาว', 'น.ส.', 'นาง', 'นาย', 'ด.ช.', 'ด.ญ.', 'Miss', 'Mrs.', 'Ms.', 'Mr.', 'Dr.'
    ];
    let foundPrefix = '';
    for (const p of prefixes) {
        if (s.toLowerCase().startsWith(p.toLowerCase())) {
            const after = s.slice(p.length);
            if (after === '' || after[0] === ' ' || /^[ก-ฮA-Za-z]/.test(after[0])) {
                foundPrefix = s.slice(0, p.length);
                s = after.trim();
                break;
            }
        }
    }
    const parts = s ? s.split(' ').filter(Boolean) : [];
    if (parts.length === 0) return { prefix: foundPrefix, firstName: '', lastName: '' };
    if (parts.length === 1) return { prefix: foundPrefix, firstName: parts[0], lastName: '' };
    return { prefix: foundPrefix, firstName: parts[0], lastName: parts.slice(1).join(' ') };
}

function inferGenderFromPrefix(prefix) {
    const p = String(prefix || '').trim().toLowerCase();
    if (!p) return '';
    if (['นาย', 'ด.ช.', 'ว่าที่ ร.ต.', 'ว่าที่ร้อยตรี', 'mr', 'mr.'].includes(p)) return 'ชาย';
    if (['นาง', 'นางสาว', 'น.ส.', 'ด.ญ.', 'mrs', 'mrs.', 'ms', 'ms.', 'miss'].includes(p)) return 'หญิง';
    return '';
}

function normalizeTraineeResultStatus(raw) {
    const s = String(raw || '').trim();
    if (!s) return 'ผ่านการอบรม';
    if (s.includes('ไม่ผ่าน')) return 'ไม่ผ่าน';
    if (s.includes('สละ') || s.includes('ถอน')) return 'สละสิทธิ์';
    return 'ผ่านการอบรม';
}

function inferDefaultRoleFromProject(item) {
    const text = `${item?.Project_Activity || ''} ${item?.Project_Name || ''} ${item?.Sub_Category || ''}`;
    if (text.includes('ผู้ตัดสิน') || text.includes('กรรมการ')) return 'ผู้ตัดสิน';
    if (text.includes('เฉพาะทาง') || text.includes('วิทยาศาสตร์การกีฬา') || text.includes('จัดระดับ')) return 'บุคลากรกีฬาเฉพาะทาง';
    if (text.includes('ผู้บริหาร')) return 'ผู้บริหาร';
    return 'ผู้ฝึกสอน';
}

function formatPhoneDisplay(raw) {
    const s = String(raw || '').trim();
    if (!s) return '-';
    return s;
}

function computeTraineeDedupKeyClient(citizenId, firstName, lastName) {
    const cid = validateThaiCitizenIdChecksum(citizenId).clean;
    if (cid) return 'H:' + cid.toUpperCase();
    const f = String(firstName || '').trim().toLowerCase();
    const l = String(lastName || '').trim().toLowerCase();
    if (!f && !l) return '';
    return 'N:' + f + '|' + l;
}

function buildTraineeImportPreview(rawRows, existingList, skipDuplicates, defaultRole) {
    const existingNameKeys = new Set();
    (existingList || []).forEach(ex => {
        const fn = String(ex.firstName || '').trim().toLowerCase();
        const ln = String(ex.lastName || '').trim().toLowerCase();
        if (fn || ln) existingNameKeys.add(`N:${fn}|${ln}`);
    });
    const batchSeen = new Set();
    return (rawRows || []).map((row, idx) => {
        let prefix = String(row.prefix || '').trim();
        let firstName = String(row.firstName || '').trim();
        let lastName = String(row.lastName || '').trim();
        if (!firstName && !lastName && row.fullName) {
            const split = splitThaiFullName(row.fullName);
            prefix = prefix || split.prefix;
            firstName = split.firstName;
            lastName = split.lastName;
        } else if (firstName && !lastName && firstName.includes(' ')) {
            const split = splitThaiFullName((prefix ? prefix + ' ' : '') + firstName);
            prefix = split.prefix || prefix;
            firstName = split.firstName;
            lastName = split.lastName;
        }
        const cidRes = validateThaiCitizenIdChecksum(row.citizenId);
        const gender = String(row.gender || '').trim() || inferGenderFromPrefix(prefix);
        const roleType = String(row.roleType || '').trim() || defaultRole || 'ผู้ฝึกสอน';
        const resultStatus = normalizeTraineeResultStatus(row.resultStatus);
        const organization = String(row.organization || '').trim();
        const province = String(row.province || '').trim();
        const certificateNo = String(row.certificateNo || '').trim();
        const phone = String(row.phone || '').trim().replace(/[^\d]/g, '') || String(row.phone || '').trim();

        const nameKey = (firstName || lastName) ? `N:${firstName.toLowerCase()}|${lastName.toLowerCase()}` : '';
        const cidKey = cidRes.clean ? `H:${cidRes.clean}` : '';
        let dupSource = '';
        if (!firstName && !lastName) {
            dupSource = 'invalid_name';
        } else if ((cidKey && batchSeen.has(cidKey)) || (nameKey && batchSeen.has(nameKey))) {
            dupSource = 'batch';
        } else if (nameKey && existingNameKeys.has(nameKey)) {
            dupSource = 'existing';
        }
        if (cidKey) batchSeen.add(cidKey);
        if (nameKey) batchSeen.add(nameKey);

        return {
            rowNo: idx + 1,
            prefix,
            firstName,
            lastName,
            citizenId: cidRes.clean,
            _cidStatus: cidRes.status,
            gender,
            roleType,
            organization,
            province,
            certificateNo,
            resultStatus,
            phone,
            _dupSource: dupSource,
            _willSkip: Boolean(dupSource === 'invalid_name' || (skipDuplicates && (dupSource === 'batch' || dupSource === 'existing')))
        };
    });
}

function mapTraineeHeaderNameToField(headerText) {
    const h = String(headerText || '').trim().toLowerCase().replace(/\s+/g, '');
    if (!h) return 'ignore';
    if (h.includes('คำนำหน้า') || h === 'prefix' || h === 'title') return 'prefix';
    if (h.includes('ชื่อ-นามสกุล') || h.includes('ชื่อ-สกุล') || h.includes('ชื่อสกุล') || h === 'fullname' || h === 'name') return 'fullName';
    if (h === 'ชื่อ' || h.includes('ชื่อจริง') || h === 'firstname' || h === 'first_name') return 'firstName';
    if (h.includes('นามสกุล') || h === 'สกุล' || h === 'lastname' || h === 'last_name' || h === 'surname') return 'lastName';
    if (h.includes('บัตร') || h.includes('13หลัก') || h.includes('citizen') || h.includes('idcard') || h.includes('passport')) return 'citizenId';
    if (h.includes('เพศ') || h === 'gender' || h === 'sex') return 'gender';
    if (h.includes('ประเภท') || h.includes('บทบาท') || h === 'role' || h === 'role_type') return 'roleType';
    if (h.includes('สังกัด') || h.includes('สโมสร') || h.includes('หน่วยงาน') || h.includes('องค์กร') || h.includes('organization')) return 'organization';
    if (h.includes('จังหวัด') || h === 'province') return 'province';
    if (h.includes('วุฒิบัตร') || h.includes('ใบอนุญาต') || h.includes('license') || h.includes('certificate')) return 'certificateNo';
    if (h.includes('ผล') || h.includes('สถานะ') || h === 'result' || h === 'status') return 'resultStatus';
    if (h.includes('โทร') || h.includes('มือถือ') || h === 'phone' || h === 'tel' || h === 'mobile') return 'phone';
    return 'ignore';
}

function detectPasteColumnMapping(rows, hasHeader) {
    if (!rows || rows.length === 0) return [];
    const colCount = Math.max(...rows.map(r => r.length));
    if (hasHeader && rows[0]) {
        return Array.from({ length: colCount }, (_, idx) => mapTraineeHeaderNameToField(rows[0][idx]));
    }
    const positionalDefaults = ['prefix', 'firstName', 'lastName', 'citizenId', 'organization', 'province', 'phone', 'certificateNo', 'resultStatus'];
    return Array.from({ length: colCount }, (_, idx) => {
        const sample = rows.slice(0, 5).map(r => String(r[idx] || '').trim()).filter(Boolean);
        if (sample.some(v => /^\d{13}$/.test(v.replace(/\D/g, '')) && v.replace(/\D/g, '').length === 13)) return 'citizenId';
        if (sample.some(v => /^0\d{8,9}$/.test(v.replace(/\D/g, '')))) return 'phone';
        return positionalDefaults[idx] || 'ignore';
    });
}

async function fetchTraineeCounts() {
    if (!isLoggedIn()) {
        traineeCountsMap = {};
        return;
    }
    try {
        const res = await postApiAction({ action: 'getTraineeCounts', token: authToken }, 2);
        if (handleUnauthorizedResponse(res)) return;
        if (res && res.status === 'success' && res.counts && typeof res.counts === 'object') {
            traineeCountsMap = res.counts;
            if (currentDataView === 'table' && typeof renderPaginatedView === 'function') {
                const startIdx = (currentPage - 1) * itemsPerPage;
                renderTable(finalDataForTable.slice(startIdx, startIdx + itemsPerPage));
            }
        }
    } catch (e) {}
}

function updateTraineeCountInMap(projectId, summary) {
    if (!projectId) return;
    traineeCountsMap[projectId] = {
        total: parseSafeNumber(summary?.total),
        passed: parseSafeNumber(summary?.passed)
    };
    if (currentDataView === 'table' && typeof renderPaginatedView === 'function') {
        const startIdx = (currentPage - 1) * itemsPerPage;
        renderTable(finalDataForTable.slice(startIdx, startIdx + itemsPerPage));
    }
}

function updateSingleCitizenIdHint() {
    const hint = document.getElementById('singleCitizenIdHint');
    const inp = document.getElementById('stCitizenId');
    if (!hint || !inp) return;
    const raw = inp.value.trim();
    if (!raw || /[xX*]{2,}/.test(raw)) {
        hint.classList.add('hidden');
        return;
    }
    const res = validateThaiCitizenIdChecksum(raw);
    if (res.status === 'valid') {
        hint.className = 'text-[11px] mt-1 text-emerald-700 font-semibold';
        hint.innerText = '✓ เลขบัตรประชาชน 13 หลักถูกต้องตาม Checksum';
    } else if (res.status === 'non_thai_id') {
        hint.className = 'text-[11px] mt-1 text-blue-700';
        hint.innerText = 'ℹ️ รูปแบบ Passport / รหัสต่างชาติ';
    } else if (res.status === 'invalid_checksum') {
        hint.className = 'text-[11px] mt-1 text-amber-700 font-semibold';
        hint.innerText = '⚠️ เลข 13 หลักไม่ตรง Checksum (กรุณาเช็คอีกครั้ง)';
    } else {
        hint.className = 'text-[11px] mt-1 text-amber-700';
        hint.innerText = `⚠️ กรอกครบแล้ว ${res.clean.length}/13 หลัก`;
    }
    hint.classList.remove('hidden');
}

function onSingleTraineePrefixInput() {
    const pref = document.getElementById('stPrefix').value;
    const genderSel = document.getElementById('stGender');
    if (genderSel && !genderSel.dataset.manual) {
        const inferred = inferGenderFromPrefix(pref);
        if (inferred) genderSel.value = inferred;
    }
}
document.getElementById('stGender')?.addEventListener('change', function() {
    this.dataset.manual = this.value ? '1' : '';
});

function openTraineesModal(projectId) {
    if (!isLoggedIn()) { openLoginModal(); return; }
    const cleanId = String(projectId || '').trim();
    const item = getAccessibleData(globalData).find(d => String(d.ID || '').trim() === cleanId);
    if (!item) {
        showToast('ไม่พบข้อมูลโครงการหรืออยู่นอกเหนือสิทธิ์ของคุณ', true);
        return;
    }
    activeTraineesProjectId = cleanId;
    activeTraineesRevealed = false;
    activeTraineesCanEdit = canUserEditItem(item);

    document.getElementById('traineesModalProjectIdBadge').innerText = cleanId;
    const actText = item.Project_Name && item.Project_Name !== '-' ? item.Project_Name : (item.Project_Activity && item.Project_Activity !== '-' ? item.Project_Activity : '');
    document.getElementById('traineesModalSubtitle').innerText = `${item.Sub_Category || item.Main_Category || '-'}${actText ? ' • ' + actText : ''}`;

    document.getElementById('traineesSearchInput').value = '';
    document.getElementById('traineesResultFilter').value = '';
    closeSingleTraineeForm();
    resetTraineesImportPreview('excel');
    document.getElementById('traineesPasteInput').value = '';
    document.getElementById('traineesPasteMappingBox').classList.add('hidden');
    document.getElementById('traineesPastePreviewArea').classList.add('hidden');

    document.getElementById('btn-trainees-tab-excel').classList.toggle('hidden', !activeTraineesCanEdit);
    document.getElementById('btn-trainees-tab-paste').classList.toggle('hidden', !activeTraineesCanEdit);
    document.getElementById('btnToggleSingleTraineeForm').classList.toggle('hidden', !activeTraineesCanEdit);
    document.getElementById('btnRevealTraineeIds').classList.toggle('hidden', !activeTraineesCanEdit);
    document.getElementById('th-trainee-actions').classList.toggle('hidden', !activeTraineesCanEdit);

    switchTraineesTab('list');
    const modal = document.getElementById('traineesModal');
    const content = document.getElementById('traineesModalContent');
    modal.classList.remove('hidden');
    setTimeout(() => content.classList.remove('scale-95', 'opacity-0'), 10);
    loadActiveProjectTrainees(false, '');
}

function closeTraineesModal() {
    const modal = document.getElementById('traineesModal');
    const content = document.getElementById('traineesModalContent');
    if (!modal || modal.classList.contains('hidden')) return;
    content.classList.add('scale-95', 'opacity-0');
    setTimeout(() => modal.classList.add('hidden'), 200);
}

function switchTraineesTab(tab) {
    ['list', 'excel', 'paste'].forEach(t => {
        document.getElementById(`trainees-pane-${t}`)?.classList.toggle('hidden', t !== tab);
        const btn = document.getElementById(`btn-trainees-tab-${t}`);
        if (btn) {
            btn.className = t === tab
                ? 'px-3.5 py-2 border-b-2 border-teal-700 text-teal-900 font-bold text-xs sm:text-sm whitespace-nowrap transition'
                : 'px-3.5 py-2 border-b-2 border-transparent text-gray-500 hover:text-teal-800 font-semibold text-xs sm:text-sm whitespace-nowrap transition';
        }
    });
}

function updateTraineesModalSummaryUI(summary, projectPassedPeople) {
    activeTraineesSummary = summary || { total: 0, passed: 0, newCount: 0, returningCount: 0 };
    const projItem = globalData.find(d => String(d.ID || '').trim() === activeTraineesProjectId);
    const projPassed = projectPassedPeople !== undefined ? parseSafeNumber(projectPassedPeople) : parseSafeNumber(projItem?.Passed_People);
    document.getElementById('traineesStatTotal').innerText = parseSafeNumber(activeTraineesSummary.total).toLocaleString();
    document.getElementById('traineesStatPassed').innerText = parseSafeNumber(activeTraineesSummary.passed).toLocaleString();
    const elNew = document.getElementById('traineesStatNew');
    const elRet = document.getElementById('traineesStatReturning');
    if (elNew) elNew.innerText = parseSafeNumber(activeTraineesSummary.newCount).toLocaleString();
    if (elRet) elRet.innerText = parseSafeNumber(activeTraineesSummary.returningCount).toLocaleString();
    document.getElementById('traineesStatProjectPassed').innerText = projPassed.toLocaleString();

    const banner = document.getElementById('traineesSyncBanner');
    const showSync = activeTraineesCanEdit && activeTraineesSummary.total > 0 && activeTraineesSummary.passed !== projPassed;
    if (banner) {
        if (showSync) {
            document.getElementById('traineesSyncRosterCount').innerText = activeTraineesSummary.passed.toLocaleString();
            document.getElementById('traineesSyncProjectCount').innerText = projPassed.toLocaleString();
            banner.classList.remove('hidden');
        } else {
            banner.classList.add('hidden');
        }
    }
    const revBtn = document.getElementById('btnRevealTraineeIds');
    if (revBtn) {
        revBtn.innerText = activeTraineesRevealed ? '🔒 ปิดบังเลขบัตร (PDPA)' : '👁️ แสดงเลขบัตรเต็ม';
    }
}

async function loadActiveProjectTrainees(revealSensitive = false, auditReason = '') {
    const stateMsg = document.getElementById('traineesListStateMsg');
    const tableWrap = document.getElementById('traineesTableWrap');
    if (stateMsg) {
        stateMsg.innerHTML = '⏳ กำลังโหลดรายชื่อผู้ผ่านการอบรม...';
        stateMsg.classList.remove('hidden');
    }
    if (tableWrap) tableWrap.classList.add('hidden');

    try {
        const res = await postApiAction({
            action: 'listProjectTrainees',
            token: authToken,
            projectId: activeTraineesProjectId,
            revealSensitive: Boolean(revealSensitive),
            auditReason: auditReason || ''
        }, 2);
        if (handleUnauthorizedResponse(res)) { closeTraineesModal(); return; }
        if (res && res.status === 'success') {
            activeTraineesList = Array.isArray(res.items) ? res.items : [];
            activeTraineesCanEdit = Boolean(res.canEdit);
            activeTraineesRevealed = Boolean(res.revealed);
            updateTraineesModalSummaryUI(res.summary, res.projectPassedPeople);
            updateTraineeCountInMap(activeTraineesProjectId, res.summary);
            renderTraineesListTable();
            if (parsedExcelTrainees.length > 0) rebuildExcelPreviewFromCache();
            if (pasteRawMatrixCache.length > 0) parseTraineesPasteInput();
        } else {
            if (stateMsg) {
                stateMsg.innerText = (res && res.message) || 'ไม่สามารถโหลดรายชื่อได้';
                stateMsg.classList.remove('hidden');
            }
        }
    } catch (err) {
        if (stateMsg) {
            stateMsg.innerText = 'เกิดข้อผิดพลาดในการเชื่อมต่อฐานข้อมูลรายชื่อ';
            stateMsg.classList.remove('hidden');
        }
    }
}

async function toggleRevealTraineeIds() {
    if (!activeTraineesCanEdit) return;
    if (!activeTraineesRevealed) {
        if (!confirm('ระบบจะแสดงเลขบัตรประชาชน 13 หลักและเบอร์โทรเต็ม พร้อมบันทึกประวัติการเปิดดูข้อมูลส่วนบุคคลลง Audit Log ยืนยันหรือไม่?')) return;
        await loadActiveProjectTrainees(true, 'REVEAL');
    } else {
        await loadActiveProjectTrainees(false, '');
    }
}

function renderTraineesListTable() {
    const tbody = document.getElementById('traineesTableBody');
    const stateMsg = document.getElementById('traineesListStateMsg');
    const tableWrap = document.getElementById('traineesTableWrap');
    if (!tbody) return;

    const q = String((document.getElementById('traineesSearchInput') || {}).value || '').trim().toLowerCase();
    const resFilter = (document.getElementById('traineesResultFilter') || {}).value || '';

    const filtered = activeTraineesList.filter(t => {
        if (resFilter && (t.resultStatus || 'ผ่านการอบรม') !== resFilter) return false;
        if (!q) return true;
        return [t.prefix, t.firstName, t.lastName, t.organization, t.province, t.certificateNo, t.roleType, t.citizenId]
            .some(v => String(v || '').toLowerCase().includes(q));
    });

    if (filtered.length === 0) {
        tableWrap?.classList.add('hidden');
        if (stateMsg) {
            stateMsg.innerHTML = activeTraineesList.length === 0
                ? 'ยังไม่มีรายชื่อผู้ผ่านการอบรมในโครงการนี้ — กดแท็บ <b>"นำเข้าจาก Excel"</b> หรือ <b>"วางจาก Excel"</b> หรือกด <b>"+ เพิ่มรายคน"</b> ได้เลยครับ'
                : 'ไม่พบรายชื่อที่ตรงกับเงื่อนไขการค้นหา';
            stateMsg.classList.remove('hidden');
        }
        return;
    }

    stateMsg?.classList.add('hidden');
    tableWrap?.classList.remove('hidden');

    tbody.innerHTML = filtered.map((t, idx) => {
        const fullName = `${t.prefix || ''}${t.firstName || ''} ${t.lastName || ''}`.trim();
        const safeTid = escapeJsString(t.traineeId);
        const resBadge = t.resultStatus === 'ไม่ผ่าน'
            ? 'bg-red-100 text-red-700'
            : t.resultStatus === 'สละสิทธิ์'
                ? 'bg-gray-200 text-gray-700'
                : 'bg-emerald-100 text-emerald-700';
        const actionCell = activeTraineesCanEdit
            ? `<td class="p-2.5 text-center whitespace-nowrap">
                <button type="button" onclick="openSingleTraineeForm('${safeTid}')" class="px-2 py-1 bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 rounded text-[11px] font-bold mr-1">✏️</button>
                <button type="button" onclick="confirmDeleteTrainee('${safeTid}')" class="px-2 py-1 bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 rounded text-[11px] font-bold">🗑️</button>
            </td>`
            : '';
        const personPill = t.personStatus === 'returning'
            ? `<span class="ml-1.5 px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-indigo-100 text-indigo-800" title="เคยผ่านการอบรมมาก่อนหน้านี้แล้ว">🔁 เดิม #${parseSafeNumber(t.occurrenceNo) || 2}</span>`
            : t.personStatus === 'new'
                ? `<span class="ml-1.5 px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-700" title="ผ่านการอบรมครั้งแรกในระบบ">🆕 ใหม่</span>`
                : '';
        return `<tr class="hover:bg-teal-50/40">
            <td class="p-2.5 text-center text-gray-400 font-mono">${idx + 1}</td>
            <td class="p-2.5">
                <div class="font-semibold text-gray-800 flex items-center flex-wrap gap-y-0.5"><span>${escapeHtml(fullName || '-')}</span>${personPill}</div>
                <div class="text-[10px] font-mono text-gray-400">${escapeHtml(t.traineeId || '')}</div>
            </td>
            <td class="p-2.5 font-mono text-xs text-gray-700">
                <div>${escapeHtml(t.citizenId || '-')}</div>
                ${t.phone ? `<div class="text-[11px] text-gray-500">📞 ${escapeHtml(t.phone)}</div>` : ''}
            </td>
            <td class="p-2.5 text-xs">
                <div class="font-medium text-gray-800">${escapeHtml(t.roleType || '-')}</div>
                <div class="text-gray-500">${escapeHtml(t.gender || '-')}</div>
            </td>
            <td class="p-2.5 text-xs">
                <div class="text-gray-800">${escapeHtml(t.organization || '-')}</div>
                <div class="text-gray-500">${escapeHtml(t.province || '')}</div>
            </td>
            <td class="p-2.5 font-mono text-xs text-gray-700">${escapeHtml(t.certificateNo || '-')}</td>
            <td class="p-2.5 text-center"><span class="px-2 py-0.5 rounded-full text-[11px] font-bold ${resBadge}">${escapeHtml(t.resultStatus || 'ผ่านการอบรม')}</span></td>
            ${actionCell}
        </tr>`;
    }).join('');
}

function openSingleTraineeForm(traineeId = '') {
    if (!activeTraineesCanEdit) return;
    const box = document.getElementById('singleTraineeFormBox');
    const titleEl = document.getElementById('singleTraineeFormTitle');
    const projItem = globalData.find(d => String(d.ID || '').trim() === activeTraineesProjectId);
    const cleanTid = String(traineeId || '').trim();
    const existing = cleanTid ? activeTraineesList.find(t => t.traineeId === cleanTid) : null;

    document.getElementById('singleTraineeForm').reset();
    document.getElementById('singleTraineeIdHidden').value = existing ? existing.traineeId : '';
    delete document.getElementById('stGender').dataset.manual;

    if (existing) {
        if (titleEl) titleEl.innerText = `✏️ แก้ไขข้อมูลรายชื่อ (${existing.traineeId})`;
        document.getElementById('stPrefix').value = existing.prefix || '';
        document.getElementById('stFirstName').value = existing.firstName || '';
        document.getElementById('stLastName').value = existing.lastName || '';
        document.getElementById('stCitizenId').value = existing.citizenId || '';
        document.getElementById('stGender').value = existing.gender || '';
        document.getElementById('stRoleType').value = existing.roleType || inferDefaultRoleFromProject(projItem);
        document.getElementById('stOrganization').value = existing.organization || '';
        document.getElementById('stProvince').value = existing.province || '';
        document.getElementById('stPhone').value = existing.phone || '';
        document.getElementById('stCertificateNo').value = existing.certificateNo || '';
        document.getElementById('stResultStatus').value = existing.resultStatus || 'ผ่านการอบรม';
    } else {
        if (titleEl) titleEl.innerText = '➕ เพิ่มรายชื่อผู้ผ่านการอบรม';
        document.getElementById('stRoleType').value = inferDefaultRoleFromProject(projItem);
        document.getElementById('stResultStatus').value = 'ผ่านการอบรม';
    }
    updateSingleCitizenIdHint();
    box.classList.remove('hidden');
    document.getElementById('stFirstName')?.focus();
}

function closeSingleTraineeForm() {
    document.getElementById('singleTraineeFormBox')?.classList.add('hidden');
}

document.getElementById('singleTraineeForm')?.addEventListener('submit', async function(e) {
    e.preventDefault();
    if (!activeTraineesCanEdit || !activeTraineesProjectId) return;
    const cidVal = document.getElementById('stCitizenId').value.trim();
    if (cidVal && !/[xX*]{2,}/.test(cidVal)) {
        const cidRes = validateThaiCitizenIdChecksum(cidVal);
        if (cidRes.status === 'invalid_checksum' || cidRes.status === 'invalid_length') {
            if (!confirm(`เลขบัตรประชาชน "${cidVal}" ยังไม่ตรงรูปแบบ 13 หลักของไทย ต้องการบันทึกต่อหรือไม่?`)) return;
        }
    }

    const btn = document.getElementById('btnSaveSingleTrainee');
    if (btn.disabled) return;
    const origText = btn.innerText;
    btn.innerText = 'กำลังบันทึก...';
    btn.disabled = true;

    const itemPayload = {
        traineeId: document.getElementById('singleTraineeIdHidden').value.trim(),
        prefix: document.getElementById('stPrefix').value.trim(),
        firstName: document.getElementById('stFirstName').value.trim(),
        lastName: document.getElementById('stLastName').value.trim(),
        citizenId: cidVal,
        gender: document.getElementById('stGender').value,
        roleType: document.getElementById('stRoleType').value,
        organization: document.getElementById('stOrganization').value.trim(),
        province: document.getElementById('stProvince').value.trim(),
        phone: document.getElementById('stPhone').value.trim(),
        certificateNo: document.getElementById('stCertificateNo').value.trim(),
        resultStatus: document.getElementById('stResultStatus').value
    };

    try {
        const res = await fetchWithRetry(SCRIPT_URL, {
            method: 'POST',
            body: JSON.stringify({
                action: 'saveSingleTrainee',
                token: authToken,
                projectId: activeTraineesProjectId,
                item: itemPayload
            }),
            headers: { 'Content-Type': 'text/plain;charset=utf-8' }
        }, 4, 1800, btn);

        if (handleUnauthorizedResponse(res)) { closeTraineesModal(); return; }
        if (res && res.status === 'success') {
            closeSingleTraineeForm();
            showToast(res.message || 'บันทึกรายชื่อเรียบร้อยแล้ว');
            await loadActiveProjectTrainees(activeTraineesRevealed, '');
        } else {
            alert((res && res.message) || 'บันทึกรายชื่อไม่สำเร็จ');
        }
    } catch (err) {
        alert('เชื่อมต่อเซิร์ฟเวอร์ไม่สำเร็จ กรุณาลองใหม่');
    } finally {
        btn.innerText = origText;
        btn.disabled = false;
    }
});

async function confirmDeleteTrainee(traineeId) {
    if (!activeTraineesCanEdit || !activeTraineesProjectId) return;
    const target = activeTraineesList.find(t => t.traineeId === traineeId);
    const nameLabel = target ? `${target.prefix || ''}${target.firstName || ''} ${target.lastName || ''}`.trim() : traineeId;
    if (!confirm(`ยืนยันลบรายชื่อ "${nameLabel}" ออกจากโครงการ ${activeTraineesProjectId}?\n(ระบบจะสำรองข้อมูลไว้ใน Deleted_Trainees)`)) return;

    try {
        const res = await postApiAction({
            action: 'deleteTrainee',
            token: authToken,
            projectId: activeTraineesProjectId,
            traineeId: traineeId
        }, 2);
        if (handleUnauthorizedResponse(res)) { closeTraineesModal(); return; }
        if (res && res.status === 'success') {
            showToast(res.message || 'ลบรายชื่อเรียบร้อยแล้ว');
            await loadActiveProjectTrainees(activeTraineesRevealed, '');
        } else {
            alert((res && res.message) || 'ลบรายชื่อไม่สำเร็จ');
        }
    } catch (err) {
        alert('เชื่อมต่อเซิร์ฟเวอร์ไม่สำเร็จ กรุณาลองใหม่');
    }
}

async function syncPassedPeopleFromRoster() {
    if (!activeTraineesCanEdit || !activeTraineesProjectId) return;
    const btn = document.getElementById('btnSyncPassedFromRoster');
    if (btn && btn.disabled) return;
    const origText = btn ? btn.innerText : '';
    if (btn) { btn.innerText = 'กำลังอัปเดต...'; btn.disabled = true; }
    try {
        const res = await fetchWithRetry(SCRIPT_URL, {
            method: 'POST',
            body: JSON.stringify({
                action: 'syncProjectPassedPeople',
                token: authToken,
                projectId: activeTraineesProjectId
            }),
            headers: { 'Content-Type': 'text/plain;charset=utf-8' }
        }, 4, 1800, btn);
        if (handleUnauthorizedResponse(res)) { closeTraineesModal(); return; }
        if (res && res.status === 'success') {
            const proj = globalData.find(d => String(d.ID || '').trim() === activeTraineesProjectId);
            if (proj) {
                proj.Passed_People = res.passedPeople;
                if (res.lastUpdated) proj.Last_Updated = res.lastUpdated;
                if (res.updatedBy) proj.Updated_By = res.updatedBy;
                refreshDashboardAfterEdit();
                updateLastSyncTimestamp();
            }
            updateTraineesModalSummaryUI(res.summary || activeTraineesSummary, res.passedPeople);
            showToast(res.message || 'อัปเดตยอดผู้ผ่านการอบรมเรียบร้อยแล้ว');
        } else {
            alert((res && res.message) || 'อัปเดตยอดไม่สำเร็จ');
        }
    } catch (err) {
        alert('เชื่อมต่อเซิร์ฟเวอร์ไม่สำเร็จ กรุณาลองใหม่');
    } finally {
        if (btn) { btn.innerText = origText; btn.disabled = false; }
    }
}

function downloadTraineesTemplate() {
    const headers = ['คำนำหน้า', 'ชื่อ', 'นามสกุล', 'เลขบัตร 13 หลัก', 'เพศ', 'ประเภทบุคลากร', 'สังกัด/สโมสร', 'จังหวัด', 'เลขที่วุฒิบัตร', 'ผลประเมิน', 'เบอร์โทรศัพท์'];
    const ex1 = ['นาย', 'สมชาย', 'ใจดี', '1100500123456', 'ชาย', 'ผู้ฝึกสอน', 'ชมรมกีฬาจังหวัดเชียงใหม่', 'เชียงใหม่', 'SAT-70-001', 'ผ่านการอบรม', '0812345678'];
    const ex2 = ['นางสาว', 'สุดา', 'รักกีฬา', '3100900654321', 'หญิง', 'ผู้ตัดสิน', 'สมาคมกีฬาแห่งจังหวัดชลบุรี', 'ชลบุรี', 'SAT-70-002', 'ผ่านการอบรม', '0898765432'];
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.aoa_to_sheet([headers, ex1, ex2]);
    ws['!cols'] = headers.map(h => ({ wch: Math.max(h.length + 4, 16) }));
    ['D2', 'D3', 'K2', 'K3'].forEach(ref => { if (ws[ref]) ws[ref].t = 's'; });
    XLSX.utils.book_append_sheet(wb, ws, 'Trainees_Template');
    XLSX.writeFile(wb, `Template_รายชื่อผู้ผ่านอบรม_${sanitizeFileName(activeTraineesProjectId || 'SRTD')}.xlsx`);
}

function renderTraineeImportPreviewTable(rows, tbodyId, summaryId) {
    const tbody = document.getElementById(tbodyId);
    const sumEl = document.getElementById(summaryId);
    if (!tbody) return;
    const total = rows.length;
    const ready = rows.filter(r => !r._willSkip).length;
    const dupCount = rows.filter(r => r._dupSource === 'existing' || r._dupSource === 'batch').length;
    const cidWarnCount = rows.filter(r => !r._willSkip && (r._cidStatus === 'invalid_checksum' || r._cidStatus === 'invalid_length')).length;

    if (sumEl) {
        sumEl.innerHTML = `พบทั้งหมด <b>${total}</b> แถว • <span class="text-emerald-700">พร้อมนำเข้า ${ready} คน</span>${dupCount > 0 ? ` • <span class="text-amber-700">ซ้ำ ${dupCount} คน</span>` : ''}${cidWarnCount > 0 ? ` • <span class="text-rose-700">เลขบัตรไม่ตรง Checksum ${cidWarnCount} คน</span>` : ''}`;
    }

    tbody.innerHTML = rows.slice(0, 200).map(r => {
        const fullName = `${r.prefix}${r.firstName} ${r.lastName}`.trim() || '(ไม่พบชื่อ)';
        let statusBadge = '<span class="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 font-semibold">✓ พร้อมนำเข้า</span>';
        let rowCls = '';
        if (r._dupSource === 'invalid_name') {
            statusBadge = '<span class="px-2 py-0.5 rounded-full bg-red-100 text-red-700 font-semibold">✕ ไม่มีชื่อ-นามสกุล</span>';
            rowCls = 'bg-red-50/70';
        } else if (r._dupSource === 'existing') {
            statusBadge = '<span class="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 font-semibold">⚠️ ซ้ำกับข้อมูลเดิม</span>';
            rowCls = 'bg-amber-50/60';
        } else if (r._dupSource === 'batch') {
            statusBadge = '<span class="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 font-semibold">⚠️ ซ้ำในชุดเดียวกัน</span>';
            rowCls = 'bg-amber-50/60';
        } else if (r._cidStatus === 'invalid_checksum' || r._cidStatus === 'invalid_length') {
            statusBadge = '<span class="px-2 py-0.5 rounded-full bg-orange-100 text-orange-800 font-semibold">⚠️ เลขบัตรไม่ตรง Checksum</span>';
        }
        return `<tr class="${rowCls}">
            <td class="p-2 text-gray-400 font-mono">${r.rowNo}</td>
            <td class="p-2 font-medium text-gray-800">${escapeHtml(fullName)}</td>
            <td class="p-2 font-mono">${escapeHtml(r.citizenId || '-')}</td>
            <td class="p-2 text-gray-600">${escapeHtml(r.organization || '-')}${r.province ? ` (${escapeHtml(r.province)})` : ''}</td>
            <td class="p-2">${escapeHtml(r.certificateNo || '-')} • ${escapeHtml(r.resultStatus)}</td>
            <td class="p-2">${statusBadge}</td>
        </tr>`;
    }).join('');
}

function resetTraineesImportPreview(source) {
    if (source === 'excel') {
        parsedExcelTrainees = [];
        const inp = document.getElementById('traineesExcelInput');
        if (inp) inp.value = '';
        document.getElementById('traineesExcelDropArea')?.classList.remove('hidden');
        document.getElementById('traineesExcelPreviewArea')?.classList.add('hidden');
    }
}

function rebuildExcelPreviewFromCache() {
    const skipDup = document.getElementById('traineesExcelSkipDup')?.checked !== false;
    const proj = globalData.find(d => String(d.ID || '').trim() === activeTraineesProjectId);
    parsedExcelTrainees = buildTraineeImportPreview(parsedExcelTrainees, activeTraineesList, skipDup, inferDefaultRoleFromProject(proj));
    renderTraineeImportPreviewTable(parsedExcelTrainees, 'traineesExcelPreviewBody', 'traineesExcelPreviewSummary');
}
document.getElementById('traineesExcelSkipDup')?.addEventListener('change', rebuildExcelPreviewFromCache);

function handleTraineesExcelFile(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = function(e) {
        try {
            const data = new Uint8Array(e.target.result);
            const wb = XLSX.read(data, { type: 'array', raw: false });
            const rows = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { defval: '' });
            if (!rows || rows.length === 0) {
                alert('ไม่พบข้อมูลในไฟล์ Excel');
                return;
            }
            const mappedRaw = rows.map(obj => {
                const out = {};
                Object.keys(obj).forEach(k => {
                    const field = mapTraineeHeaderNameToField(k);
                    if (field !== 'ignore' && obj[k] !== undefined && obj[k] !== null) {
                        out[field] = String(obj[k]).trim();
                    }
                });
                return out;
            });
            const skipDup = document.getElementById('traineesExcelSkipDup')?.checked !== false;
            const proj = globalData.find(d => String(d.ID || '').trim() === activeTraineesProjectId);
            parsedExcelTrainees = buildTraineeImportPreview(mappedRaw, activeTraineesList, skipDup, inferDefaultRoleFromProject(proj));
            if (parsedExcelTrainees.every(r => r._dupSource === 'invalid_name')) {
                alert('ไม่พบคอลัมน์ชื่อ-นามสกุลในไฟล์ Excel กรุณาโหลด Template มาตรฐานเพื่อเทียบหัวคอลัมน์');
                return;
            }
            document.getElementById('traineesExcelDropArea')?.classList.add('hidden');
            document.getElementById('traineesExcelPreviewArea')?.classList.remove('hidden');
            renderTraineeImportPreviewTable(parsedExcelTrainees, 'traineesExcelPreviewBody', 'traineesExcelPreviewSummary');
        } catch (err) {
            alert('อ่านไฟล์ Excel ไม่สำเร็จ กรุณาตรวจสอบไฟล์อีกครั้ง');
        }
    };
    reader.readAsArrayBuffer(file);
}

const trExcelDrop = document.getElementById('traineesExcelDropArea');
if (trExcelDrop) {
    trExcelDrop.addEventListener('dragover', (e) => { e.preventDefault(); trExcelDrop.classList.add('bg-teal-100/60'); });
    trExcelDrop.addEventListener('dragleave', () => trExcelDrop.classList.remove('bg-teal-100/60'));
    trExcelDrop.addEventListener('drop', (e) => {
        e.preventDefault();
        trExcelDrop.classList.remove('bg-teal-100/60');
        if (e.dataTransfer.files.length) handleTraineesExcelFile(e.dataTransfer.files[0]);
    });
}

function parseTraineesPasteInput(keepExistingMapping = false) {
    const text = String((document.getElementById('traineesPasteInput') || {}).value || '');
    const lines = text.split(/\r?\n/).map(l => l.replace(/\r$/, '')).filter(l => l.trim() !== '');
    const mapBox = document.getElementById('traineesPasteMappingBox');
    const prevArea = document.getElementById('traineesPastePreviewArea');
    if (lines.length === 0) {
        pasteRawMatrixCache = [];
        parsedPasteTrainees = [];
        mapBox?.classList.add('hidden');
        prevArea?.classList.add('hidden');
        return;
    }
    const matrix = lines.map(line => line.split('\t').map(c => c.trim()));
    pasteRawMatrixCache = matrix;
    const hasHeader = document.getElementById('traineesPasteHasHeader')?.checked !== false;
    const colCount = Math.max(...matrix.map(r => r.length));
    if (!keepExistingMapping || pasteColumnMappings.length !== colCount) {
        pasteColumnMappings = detectPasteColumnMapping(matrix, hasHeader);
    }

    const mapRowEl = document.getElementById('traineesPasteColMapRow');
    if (mapRowEl) {
        mapRowEl.innerHTML = Array.from({ length: colCount }, (_, idx) => {
            const sampleHeader = matrix[0] && matrix[0][idx] ? matrix[0][idx] : `คอลัมน์ ${idx + 1}`;
            const opts = PASTE_FIELD_OPTIONS.map(o => `<option value="${o.val}" ${pasteColumnMappings[idx] === o.val ? 'selected' : ''}>${escapeHtml(o.label)}</option>`).join('');
            return `<div class="bg-white border border-gray-200 rounded-lg p-1.5">
                <div class="text-[10px] text-gray-500 truncate mb-1" title="${escapeHtml(sampleHeader)}">ช่อง ${idx + 1}: ${escapeHtml(sampleHeader)}</div>
                <select onchange="onPasteColMappingChange(${idx}, this.value)" class="w-full text-[11px] font-semibold border border-gray-300 rounded px-1.5 py-1 bg-white">${opts}</select>
            </div>`;
        }).join('');
    }
    mapBox?.classList.remove('hidden');

    const dataRows = hasHeader ? matrix.slice(1) : matrix;
    const rawObjs = dataRows.map(cols => {
        const obj = {};
        pasteColumnMappings.forEach((field, idx) => {
            if (field && field !== 'ignore' && cols[idx] !== undefined && cols[idx] !== '') {
                obj[field] = cols[idx];
            }
        });
        return obj;
    });

    const skipDup = document.getElementById('traineesPasteSkipDup')?.checked !== false;
    const proj = globalData.find(d => String(d.ID || '').trim() === activeTraineesProjectId);
    parsedPasteTrainees = buildTraineeImportPreview(rawObjs, activeTraineesList, skipDup, inferDefaultRoleFromProject(proj));
    prevArea?.classList.toggle('hidden', parsedPasteTrainees.length === 0);
    renderTraineeImportPreviewTable(parsedPasteTrainees, 'traineesPastePreviewBody', 'traineesPastePreviewSummary');
}

function onPasteColMappingChange(colIdx, newField) {
    pasteColumnMappings[colIdx] = newField;
    parseTraineesPasteInput(true);
}
document.getElementById('traineesPasteSkipDup')?.addEventListener('change', () => parseTraineesPasteInput(true));

async function submitTraineesImport(source) {
    if (!activeTraineesCanEdit || !activeTraineesProjectId) return;
    const isExcel = source === 'excel';
    const rows = isExcel ? parsedExcelTrainees : parsedPasteTrainees;
    const modeEl = document.getElementById(isExcel ? 'traineesExcelMode' : 'traineesPasteMode');
    const skipDupEl = document.getElementById(isExcel ? 'traineesExcelSkipDup' : 'traineesPasteSkipDup');
    const syncEl = document.getElementById(isExcel ? 'traineesExcelSyncPassed' : 'traineesPasteSyncPassed');
    const btn = document.getElementById(isExcel ? 'btnSubmitTraineesExcel' : 'btnSubmitTraineesPaste');

    const mode = modeEl ? modeEl.value : 'append';
    const skipDuplicates = skipDupEl ? Boolean(skipDupEl.checked) : true;
    const syncPassedPeople = syncEl ? Boolean(syncEl.checked) : true;

    const toSend = rows.filter(r => r._dupSource !== 'invalid_name' && !(skipDuplicates && (r._dupSource === 'batch' || (mode === 'append' && r._dupSource === 'existing'))));
    if (toSend.length === 0) {
        alert('ไม่มีรายชื่อใหม่ที่พร้อมนำเข้า (อาจเป็นรายการซ้ำทั้งหมด)');
        return;
    }
    if (mode === 'replace' && activeTraineesList.length > 0) {
        if (!confirm(`⚠️ โหมด "แทนที่รายชื่อเดิมทั้งหมด" จะสำรองและลบรายชื่อเดิมทั้ง ${activeTraineesList.length} คน แล้วใส่ชุดใหม่ ${toSend.length} คนแทน\nยืนยันดำเนินการหรือไม่?`)) return;
    }

    if (btn && btn.disabled) return;
    const origText = btn ? btn.innerText : '';
    if (btn) { btn.innerText = `กำลังนำเข้า ${toSend.length} รายชื่อ...`; btn.disabled = true; }

    try {
        const payloadItems = toSend.map(r => ({
            prefix: r.prefix,
            firstName: r.firstName,
            lastName: r.lastName,
            citizenId: r.citizenId,
            gender: r.gender,
            roleType: r.roleType,
            organization: r.organization,
            province: r.province,
            certificateNo: r.certificateNo,
            resultStatus: r.resultStatus,
            phone: r.phone
        }));
        const res = await fetchWithRetry(SCRIPT_URL, {
            method: 'POST',
            body: JSON.stringify({
                action: 'saveTraineesBatch',
                token: authToken,
                projectId: activeTraineesProjectId,
                mode: mode,
                skipDuplicates: skipDuplicates,
                syncPassedPeople: syncPassedPeople,
                items: payloadItems
            }),
            headers: { 'Content-Type': 'text/plain;charset=utf-8' }
        }, 5, 2000, btn);

        if (handleUnauthorizedResponse(res)) { closeTraineesModal(); return; }
        if (res && res.status === 'success') {
            if (syncPassedPeople) {
                const proj = globalData.find(d => String(d.ID || '').trim() === activeTraineesProjectId);
                if (proj) {
                    proj.Passed_People = res.passedPeople;
                    if (res.lastUpdated) proj.Last_Updated = res.lastUpdated;
                    if (res.updatedBy) proj.Updated_By = res.updatedBy;
                    refreshDashboardAfterEdit();
                    updateLastSyncTimestamp();
                }
            }
            resetTraineesImportPreview('excel');
            document.getElementById('traineesPasteInput').value = '';
            parseTraineesPasteInput();
            switchTraineesTab('list');
            await loadActiveProjectTrainees(activeTraineesRevealed, '');
            showToast(res.message || 'นำเข้ารายชื่อสำเร็จ');
        } else {
            alert((res && res.message) || 'นำเข้ารายชื่อไม่สำเร็จ');
        }
    } catch (err) {
        alert('เชื่อมต่อเซิร์ฟเวอร์ไม่สำเร็จ กรุณาลองใหม่');
    } finally {
        if (btn) { btn.innerText = origText; btn.disabled = false; }
    }
}

async function exportProjectTraineesExcel() {
    if (!activeTraineesProjectId) return;
    let listToExport = activeTraineesList;
    if (activeTraineesCanEdit) {
        try {
            const res = await postApiAction({
                action: 'listProjectTrainees',
                token: authToken,
                projectId: activeTraineesProjectId,
                revealSensitive: true,
                auditReason: 'EXPORT'
            }, 2);
            if (res && res.status === 'success' && Array.isArray(res.items)) {
                listToExport = res.items;
            }
        } catch (e) {}
    }
    if (!listToExport || listToExport.length === 0) {
        showToast('ยังไม่มีรายชื่อให้ Export', true);
        return;
    }
    const headers = ['ลำดับ', 'รหัสอ้างอิง', 'รหัสโครงการ', 'คำนำหน้า', 'ชื่อ', 'นามสกุล', 'เลขบัตร 13 หลัก', 'เพศ', 'ประเภทบุคลากร', 'สังกัด/สโมสร', 'จังหวัด', 'เลขที่วุฒิบัตร', 'ผลประเมิน', 'เบอร์โทรศัพท์'];
    const aoa = [headers];
    listToExport.forEach((t, idx) => {
        aoa.push([
            idx + 1,
            t.traineeId || '',
            t.projectId || activeTraineesProjectId,
            t.prefix || '',
            t.firstName || '',
            t.lastName || '',
            t.citizenId || '',
            t.gender || '',
            t.roleType || '',
            t.organization || '',
            t.province || '',
            t.certificateNo || '',
            t.resultStatus || 'ผ่านการอบรม',
            t.phone || ''
        ]);
    });
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.aoa_to_sheet(aoa);
    ws['!cols'] = [{ wch: 6 }, { wch: 15 }, { wch: 18 }, { wch: 10 }, { wch: 18 }, { wch: 20 }, { wch: 18 }, { wch: 8 }, { wch: 20 }, { wch: 28 }, { wch: 18 }, { wch: 18 }, { wch: 15 }, { wch: 15 }];
    for (let r = 2; r <= aoa.length; r++) {
        ['G' + r, 'N' + r].forEach(ref => { if (ws[ref]) ws[ref].t = 's'; });
    }
    XLSX.utils.book_append_sheet(wb, ws, 'รายชื่อผู้ผ่านอบรม');
    XLSX.writeFile(wb, `รายชื่อผู้ผ่านอบรม_${sanitizeFileName(activeTraineesProjectId)}.xlsx`);
    showToast(`Export รายชื่อ ${listToExport.length} คนเรียบร้อยแล้ว`);
}
