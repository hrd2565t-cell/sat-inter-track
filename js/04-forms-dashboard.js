// Module: js/04-forms-dashboard.js — Status State Machine, Edit Modal, loadData, Table/Kanban Views & Analytics Charts
const opStatusSelect = document.getElementById('operationStatus');
const payStatusSelect = document.getElementById('paymentStatus');

const DEFAULT_OP_STATUS = 'ตรวจคำขอ (โดยกองทุน)';
const DEFAULT_PAY_STATUS = 'อยู่ระหว่างดำเนินงาน';
const NOT_SUBMITTED_OP_STATUS = 'ไม่ส่งจัดอบรม';
const NO_PAY_STATUS = 'ไม่มีการเบิกจ่าย';
function isNotSubmittedOp(status) { return String(status || '').trim() === NOT_SUBMITTED_OP_STATUS; }
function isInactiveOp(status) { const s = String(status || '').trim(); return s === 'ยกเลิก' || s === NOT_SUBMITTED_OP_STATUS; }
const PRE_MOU_OP_STATUSES = [
    'ตรวจคำขอ (โดยกองทุน)',
    'ตรวจคำขอ (โดยผจก.)',
    'ส่งกลับเพื่อปรับปรุง (โดยผจก.)'
];
const SAT_OP_STATUSES = [
    'ตรวจคำขอ (โดยกองทุน)',
    'ตรวจคำขอ (โดยผจก.)',
    'ส่งกลับเพื่อปรับปรุง (โดยผจก.)',
    'เสร็จสิ้นการพิจารณา (MOU แล้ว)',
    'ดำเนินงาน (โดย กกท.)',
    'ดำเนินงานเสร็จสิ้น',
    'ยกเลิก',
    NOT_SUBMITTED_OP_STATUS
];
const ASSOC_OP_STATUSES = [
    'ตรวจคำขอ (โดยกองทุน)',
    'ตรวจคำขอ (โดยผจก.)',
    'ส่งกลับเพื่อปรับปรุง (โดยผจก.)',
    'เสร็จสิ้นการพิจารณา (MOU แล้ว)',
    'ดำเนินงาน (โดยสมาคม)',
    'ดำเนินงานเสร็จสิ้น',
    'ยกเลิก',
    NOT_SUBMITTED_OP_STATUS
];

function getWaitingPayLabel(isAssoc) {
    return isAssoc ? 'รอเบิกจ่าย (สมาคม)' : 'รอเบิกจ่าย (กกท.)';
}

function isWaitingPayStatus(status) {
    const s = String(status || '').trim();
    return s === 'รอเบิกจ่าย (สมาคม)' || s === 'รอเบิกจ่าย (กกท.)' || s === 'รอเบิกจ่าย' || s === 'อยู่ระหว่างการเบิกจ่าย';
}

function isPreMouOpStatus(opStatus) {
    return PRE_MOU_OP_STATUSES.includes(String(opStatus || '').trim());
}

function normalizeOperationStatus(status, mainCategory) {
    const s = String(status || '').trim();
    const isAssoc = String(mainCategory || '').includes('สมาคมกีฬา');
    if (!s) return DEFAULT_OP_STATUS;
    if (s === 'อยู่ระหว่างการตรวจคำขอ (โดยกองทุนฯ)' || s === 'ตรวจคำขอ (โดยกองทุนฯ)' || s === 'ตรวจคำขอ (โดยกองทุน)') {
        return 'ตรวจคำขอ (โดยกองทุน)';
    }
    if (s === 'อยู่ระหว่างการตรวจคำขอโดยกองทุนฯ (โดย ผจก.)' || s === 'ตรวจคำขอ (โดย ผจก.)' || s === 'ตรวจคำขอ (โดยผจก.)') {
        return 'ตรวจคำขอ (โดยผจก.)';
    }
    if (s === 'ส่งกลับเพื่อปรับปรุง (โดย ผจก.)' || s === 'ส่งกลับเพื่อปรับปรุง (โดยผจก.)') {
        return 'ส่งกลับเพื่อปรับปรุง (โดยผจก.)';
    }
    if (s === 'เสร็จสิ้นกระบวนการพิจารณา ดำเนินการได้' || s === 'เสร็จสิ้นการพิจารณา (MOU แล้ว)') {
        return 'เสร็จสิ้นการพิจารณา (MOU แล้ว)';
    }
    if (
        s === 'อยู่ระหว่างการดำเนินงาน' ||
        s === 'อยู่ระหว่างการดำเนินงาน (โดย กกท.)' ||
        s === 'อยู่ระหว่างการดำเนินงาน (โดยสมาคมฯ)' ||
        s === 'ดำเนินงาน (โดย กกท.)' ||
        s === 'ดำเนินงาน (โดยสมาคม)'
    ) {
        return isAssoc ? 'ดำเนินงาน (โดยสมาคม)' : 'ดำเนินงาน (โดย กกท.)';
    }
    if (s === 'ดำเนินการเสร็จสิ้นแล้ว' || s === 'ดำเนินงานเสร็จสิ้น') {
        return 'ดำเนินงานเสร็จสิ้น';
    }
    if (s === 'ไม่ส่งจัดอบรม' || s === 'งบประมาณไม่เพียงพอจึงไม่ส่งรายการจัดอบรม') {
        return NOT_SUBMITTED_OP_STATUS;
    }
    if (s === 'ยกเลิกรายการ' || s === 'ยกเลิก') {
        return 'ยกเลิก';
    }
    return DEFAULT_OP_STATUS;
}

function normalizePaymentStatus(status, mainCategory, opStatus = '') {
    const s = String(status || '').trim();
    const isAssoc = String(mainCategory || '').includes('สมาคมกีฬา');
    const normOp = normalizeOperationStatus(opStatus, mainCategory);
    if (normOp === NOT_SUBMITTED_OP_STATUS) {
        return NO_PAY_STATUS;
    }
    if (s === NO_PAY_STATUS) {
        return resolvePaymentForOpChange(normOp, NO_PAY_STATUS, isAssoc);
    }
    if (s === 'อยู่ระหว่างดำเนินโครงการ' || s === 'อยู่ระหว่างดำเนินงาน') {
        return 'อยู่ระหว่างดำเนินงาน';
    }
    if (s === 'อยู่ระหว่างการเบิกจ่าย' || s === 'รอเบิกจ่าย' || s === 'รอเบิกจ่าย (สมาคม)' || s === 'รอเบิกจ่าย (กกท.)') {
        return getWaitingPayLabel(isAssoc);
    }
    if (s === 'ส่งเบิกจ่าย') {
        return 'ส่งเบิกจ่าย';
    }
    if (s === 'เบิกจ่ายเรียบร้อย' || s === 'โอนเงินแล้ว') {
        return 'โอนเงินแล้ว';
    }
    if (s === 'ส่งเงินคืนกองทุนฯ' || s === 'ส่งเงินคืน') {
        return 'ส่งเงินคืน';
    }
    return resolvePaymentForOpChange(normOp, '', isAssoc);
}

function getAllowedPaymentStatuses(opStatus, isAssoc) {
    const normOp = normalizeOperationStatus(opStatus, isAssoc ? 'สมาคมกีฬา' : 'การกีฬา');
    const waitingLabel = getWaitingPayLabel(isAssoc);
    if (normOp === NOT_SUBMITTED_OP_STATUS) {
        return [NO_PAY_STATUS];
    }
    if (normOp === 'ยกเลิก') {
        return ['ส่งเงินคืน'];
    }
    if (normOp === 'ดำเนินงานเสร็จสิ้น') {
        return [waitingLabel, 'ส่งเบิกจ่าย', 'โอนเงินแล้ว', 'ส่งเงินคืน'];
    }
    if (isPreMouOpStatus(normOp)) {
        return ['อยู่ระหว่างดำเนินงาน'];
    }
    // เสร็จสิ้นการพิจารณา (MOU แล้ว) หรือ ดำเนินงาน (โดย กกท./สมาคม)
    return ['อยู่ระหว่างดำเนินงาน', waitingLabel, 'ส่งเบิกจ่าย', 'โอนเงินแล้ว'];
}

function resolvePaymentForOpChange(opStatus, currentPay, isAssoc) {
    const normOp = normalizeOperationStatus(opStatus, isAssoc ? 'สมาคมกีฬา' : 'การกีฬา');
    const allowed = getAllowedPaymentStatuses(normOp, isAssoc);
    const waitingLabel = getWaitingPayLabel(isAssoc);
    let mappedPay = String(currentPay || '').trim();
    if (mappedPay === 'อยู่ระหว่างดำเนินโครงการ') mappedPay = 'อยู่ระหว่างดำเนินงาน';
    else if (mappedPay === 'อยู่ระหว่างการเบิกจ่าย' || mappedPay === 'รอเบิกจ่าย (สมาคม)' || mappedPay === 'รอเบิกจ่าย (กกท.)') mappedPay = waitingLabel;
    else if (mappedPay === 'เบิกจ่ายเรียบร้อย') mappedPay = 'โอนเงินแล้ว';
    else if (mappedPay === 'ส่งเงินคืนกองทุนฯ') mappedPay = 'ส่งเงินคืน';

    if (normOp === NOT_SUBMITTED_OP_STATUS) return NO_PAY_STATUS;
    if (normOp === 'ยกเลิก') return 'ส่งเงินคืน';
    if (isPreMouOpStatus(normOp)) return 'อยู่ระหว่างดำเนินงาน';
    if (normOp === 'ดำเนินงานเสร็จสิ้น') {
        if (mappedPay && mappedPay !== 'อยู่ระหว่างดำเนินงาน' && allowed.includes(mappedPay)) {
            return mappedPay;
        }
        return waitingLabel;
    }
    if (mappedPay && allowed.includes(mappedPay)) return mappedPay;
    return 'อยู่ระหว่างดำเนินงาน';
}

function getOpOptionClass(status) {
    if (status === 'ดำเนินงานเสร็จสิ้น') return 'text-green-600 font-medium';
    if (status === 'ยกเลิก') return 'text-red-600 font-bold';
    if (status === NOT_SUBMITTED_OP_STATUS) return 'text-rose-700 font-semibold';
    if (status === 'ตรวจคำขอ (โดยกองทุน)') return 'text-sky-700';
    if (status === 'ตรวจคำขอ (โดยผจก.)') return 'text-indigo-700';
    if (status === 'ส่งกลับเพื่อปรับปรุง (โดยผจก.)') return 'text-orange-600 font-medium';
    if (status === 'เสร็จสิ้นการพิจารณา (MOU แล้ว)') return 'text-teal-700 font-medium';
    return 'text-amber-600';
}

function buildOpStatusOptionsHtml(isAssoc, selectedStatus = '', isInlineTable = false) {
    const list = isAssoc ? ASSOC_OP_STATUSES : SAT_OP_STATUSES;
    const current = normalizeOperationStatus(selectedStatus, isAssoc ? 'สมาคมกีฬา' : 'การกีฬา');
    const optionsList = list.includes(current) ? list : [...list, current];
    return optionsList.map(status => {
        const cls = `${isInlineTable ? 'bg-white ' : ''}${getOpOptionClass(status)}`;
        const sel = status === current ? ' selected' : '';
        return `<option class="${cls}" value="${escapeHtml(status)}"${sel}>${escapeHtml(status)}</option>`;
    }).join('');
}

function getPayOptionClass(status) {
    if (status === 'โอนเงินแล้ว') return 'text-emerald-700 font-bold';
    if (status === 'ส่งเงินคืน') return 'text-purple-700 font-bold';
    if (status === NO_PAY_STATUS) return 'text-gray-500 font-medium';
    if (status === 'ส่งเบิกจ่าย') return 'text-sky-700 font-semibold';
    if (status === 'อยู่ระหว่างดำเนินงาน') return 'text-slate-700 font-medium';
    return 'text-amber-700 font-medium';
}

function buildPayStatusOptionsHtml(opStatus, isAssoc, selectedPay = '', isInlineTable = false) {
    const allowed = getAllowedPaymentStatuses(opStatus, isAssoc);
    const current = resolvePaymentForOpChange(opStatus, selectedPay, isAssoc);
    return allowed.map(status => {
        const cls = `${isInlineTable ? 'bg-white ' : ''}${getPayOptionClass(status)}`;
        const sel = status === current ? ' selected' : '';
        return `<option class="${cls}" value="${escapeHtml(status)}"${sel}>${escapeHtml(status)}</option>`;
    }).join('');
}

function syncPaySelectForOp(payEl, opStatus, isAssoc, preferredPay = '') {
    if (!payEl) return DEFAULT_PAY_STATUS;
    const allowed = getAllowedPaymentStatuses(opStatus, isAssoc);
    const resolved = resolvePaymentForOpChange(opStatus, preferredPay, isAssoc);
    payEl.innerHTML = buildPayStatusOptionsHtml(opStatus, isAssoc, resolved, false);
    payEl.value = resolved;
    const isLocked = allowed.length <= 1;
    payEl.disabled = isLocked;
    payEl.classList.toggle('bg-gray-100', isLocked);
    payEl.classList.toggle('cursor-not-allowed', isLocked);
    payEl.classList.toggle('opacity-80', isLocked);
    const normOpForHint = normalizeOperationStatus(opStatus);
    payEl.title = isLocked
        ? (normOpForHint === NOT_SUBMITTED_OP_STATUS
            ? 'ล็อกอัตโนมัติ: รายการไม่ส่งจัดอบรมไม่มีการเบิกจ่าย'
            : normOpForHint === 'ยกเลิก'
                ? 'ล็อกอัตโนมัติ: รายการที่ยกเลิกต้องมีสถานะ "ส่งเงินคืน"'
                : 'ล็อกอัตโนมัติ: ต้องผ่านการพิจารณา (MOU) ก่อน จึงจะส่งเบิกจ่ายได้')
        : 'เลือกสถานะการเบิกจ่าย';
    return resolved;
}

const defaultOpOptions = buildOpStatusOptionsHtml(false, DEFAULT_OP_STATUS, false);
const assocOpOptions = buildOpStatusOptionsHtml(true, DEFAULT_OP_STATUS, false);

opStatusSelect.innerHTML = defaultOpOptions;
syncPaySelectForOp(payStatusSelect, DEFAULT_OP_STATUS, false, DEFAULT_PAY_STATUS);

function populateFormSubCategoryOptions(mainCatVal, clearValue = true) {
    if (clearValue) {
        document.getElementById('subCategory').value = '';
        document.getElementById('projectLevel').value = '';
        const trainSel = document.getElementById('trainingLevel');
        trainSel.value = '';
        delete trainSel.dataset.manual;
        setTrainingLevelHint('trainingLevelHint', '', '');
    }
    document.getElementById('subCategoryOptions').innerHTML = '';
    let currentOp = opStatusSelect.value; let currentPay = payStatusSelect.value;

    if (mainCatVal === 'การพัฒนาบุคลากรโดยการกีฬาแห่งประเทศไทย') {
        document.getElementById('subCategoryDiv').classList.remove('hidden');
        document.getElementById('projectLevelsWrapper').classList.remove('hidden');
        document.getElementById('projectActivityDiv').classList.add('hidden'); document.getElementById('projectNameDiv').classList.add('hidden');
        document.getElementById('specialistDetailDiv').classList.add('hidden');
        document.getElementById('specialistDetail').required = false;
        document.getElementById('subCategoryLabel').innerHTML = '2. หลักสูตร <span class="text-red-500">*</span>';
        const coursesList = getSatCoursesForId(document.getElementById('projectIdPrefix').value);
        coursesList.forEach(c => {
            const opt = document.createElement('option');
            opt.value = c;
            document.getElementById('subCategoryOptions').appendChild(opt);
        });
        const nextOp = currentOp ? normalizeOperationStatus(currentOp, mainCatVal) : DEFAULT_OP_STATUS;
        opStatusSelect.innerHTML = buildOpStatusOptionsHtml(false, nextOp, false);
        opStatusSelect.value = nextOp;
        syncPaySelectForOp(payStatusSelect, nextOp, false, currentPay);
    } else if (mainCatVal === 'การพัฒนาบุคลากรโดยสมาคมกีฬาแห่งประเทศไทย') {
        document.getElementById('subCategoryDiv').classList.remove('hidden');
        document.getElementById('projectLevelsWrapper').classList.remove('hidden');
        document.getElementById('projectActivityDiv').classList.remove('hidden'); document.getElementById('projectNameDiv').classList.remove('hidden');
        toggleSpecialistDetail('projectActivity', 'specialistDetailDiv', 'specialistDetail', false);
        document.getElementById('subCategoryLabel').innerHTML = '2. สมาคมกีฬา <span class="text-red-500">*</span>';
        const dl = document.getElementById('subCategoryOptions');
        const assocChoices = (currentUser && currentUser.role === 'STAFF')
            ? (currentUser.allowedAssociations || [])
            : associations;
        assocChoices.forEach(a => {
            const opt = document.createElement('option');
            opt.value = a;
            dl.appendChild(opt);
        });
        if (!currentUser || isAdmin()) {
            const otherOpt = document.createElement('option');
            otherOpt.value = 'อื่นๆ (โปรดพิมพ์ระบุเอง)';
            dl.appendChild(otherOpt);
        }
        const nextOp = currentOp ? normalizeOperationStatus(currentOp, mainCatVal) : DEFAULT_OP_STATUS;
        opStatusSelect.innerHTML = buildOpStatusOptionsHtml(true, nextOp, false);
        opStatusSelect.value = nextOp;
        syncPaySelectForOp(payStatusSelect, nextOp, true, currentPay);
    } else {
        document.getElementById('subCategoryDiv').classList.add('hidden');
        document.getElementById('projectLevelsWrapper').classList.add('hidden');
        document.getElementById('projectActivityDiv').classList.add('hidden'); document.getElementById('projectNameDiv').classList.add('hidden');
        document.getElementById('specialistDetailDiv').classList.add('hidden');
        document.getElementById('specialistDetail').required = false;
        opStatusSelect.innerHTML = defaultOpOptions;
        syncPaySelectForOp(payStatusSelect, DEFAULT_OP_STATUS, false, DEFAULT_PAY_STATUS);
    }
}

document.getElementById('mainCategory').addEventListener('change', function() {
    populateFormSubCategoryOptions(this.value, true);
});

['subCategory', 'projectName'].forEach(id => {
    document.getElementById(id).addEventListener('input', function() {
        applyTrainingLevelAutoSuggest('subCategory', 'projectName', 'trainingLevel', 'trainingLevelHint');
    });
});
document.getElementById('trainingLevel').addEventListener('change', function() {
    if (this.value) {
        this.dataset.manual = '1';
        setTrainingLevelHint('trainingLevelHint', '', '');
    } else {
        delete this.dataset.manual;
    }
});

['editSubCategory', 'editProjectName'].forEach(id => {
    document.getElementById(id).addEventListener('input', function() {
        applyTrainingLevelAutoSuggest('editSubCategory', 'editProjectName', 'editTrainingLevel', 'editTrainingLevelHint');
    });
});
document.getElementById('editTrainingLevel').addEventListener('change', function() {
    if (this.value) {
        this.dataset.manual = '1';
        setTrainingLevelHint('editTrainingLevelHint', '', '');
    } else {
        delete this.dataset.manual;
    }
});

document.getElementById('projectActivity').addEventListener('change', function() {
    toggleSpecialistDetail('projectActivity', 'specialistDetailDiv', 'specialistDetail', true);
});

document.getElementById('editProjectActivity').addEventListener('change', function() {
    toggleSpecialistDetail('editProjectActivity', 'editSpecialistDetailDiv', 'editSpecialistDetail', true);
});

opStatusSelect.addEventListener('change', function() {
    const isAssoc = document.getElementById('mainCategory').value.includes('สมาคมกีฬา');
    const prevPay = payStatusSelect.value;
    const nextPay = syncPaySelectForOp(payStatusSelect, this.value, isAssoc, prevPay);
    if (this.value === 'ยกเลิก' || this.value === NOT_SUBMITTED_OP_STATUS) {
        document.getElementById('passedPeople').value = '0';
        document.getElementById('usedBudget').value = '0';
        payStatusSelect.classList.add('bg-purple-50', 'border-purple-300');
        setTimeout(() => payStatusSelect.classList.remove('bg-purple-50', 'border-purple-300'), 1500);
    } else if (nextPay !== prevPay) {
        payStatusSelect.classList.add('bg-amber-50', 'border-amber-300');
        setTimeout(() => payStatusSelect.classList.remove('bg-amber-50', 'border-amber-300'), 1200);
    }
});

// ลอจิกควบคุมหน้าต่าง Pop-up แก้ไขข้อมูล (Edit Modal)
const editOpSelect = document.getElementById('editOperationStatus');
const editPaySelect = document.getElementById('editPaymentStatus');

function updateEditCategoryUI(mainCatVal, clearSub = true, projectIdRef = '') {
    const subOptions = document.getElementById('editSubCategoryOptions');
    const subLabel = document.getElementById('editSubCategoryLabel');
    const actDiv = document.getElementById('editProjectActivityDiv');
    const curOp = editOpSelect.value;
    const curPay = editPaySelect.value;

    if (clearSub) document.getElementById('editSubCategory').value = '';
    subOptions.innerHTML = '';

    if (mainCatVal === 'การพัฒนาบุคลากรโดยการกีฬาแห่งประเทศไทย') {
        actDiv.classList.add('hidden');
        document.getElementById('editSpecialistDetailDiv').classList.add('hidden');
        document.getElementById('editSpecialistDetail').required = false;
        subLabel.innerHTML = '2. หลักสูตร <span class="text-red-500">*</span>';
        const idForCourse = projectIdRef || document.getElementById('editProjectIdHidden').value;
        getSatCoursesForId(idForCourse).forEach(c => {
            const opt = document.createElement('option');
            opt.value = c;
            subOptions.appendChild(opt);
        });
        const nextOp = curOp ? normalizeOperationStatus(curOp, mainCatVal) : DEFAULT_OP_STATUS;
        editOpSelect.innerHTML = buildOpStatusOptionsHtml(false, nextOp, false);
        editOpSelect.value = nextOp;
        syncPaySelectForOp(editPaySelect, nextOp, false, curPay);
    } else if (mainCatVal === 'การพัฒนาบุคลากรโดยสมาคมกีฬาแห่งประเทศไทย') {
        actDiv.classList.remove('hidden');
        subLabel.innerHTML = '2. สมาคมกีฬา <span class="text-red-500">*</span>';
        const assocChoices = (currentUser && currentUser.role === 'STAFF')
            ? (currentUser.allowedAssociations || [])
            : associations;
        assocChoices.forEach(a => {
            const opt = document.createElement('option');
            opt.value = a;
            subOptions.appendChild(opt);
        });
        if (!currentUser || isAdmin()) {
            const otherOpt = document.createElement('option');
            otherOpt.value = 'อื่นๆ (โปรดพิมพ์ระบุเอง)';
            subOptions.appendChild(otherOpt);
        }
        const nextOp = curOp ? normalizeOperationStatus(curOp, mainCatVal) : DEFAULT_OP_STATUS;
        editOpSelect.innerHTML = buildOpStatusOptionsHtml(true, nextOp, false);
        editOpSelect.value = nextOp;
        syncPaySelectForOp(editPaySelect, nextOp, true, curPay);
    } else {
        actDiv.classList.add('hidden');
        document.getElementById('editSpecialistDetailDiv').classList.add('hidden');
        document.getElementById('editSpecialistDetail').required = false;
        subLabel.innerHTML = '2. หลักสูตร / สมาคม <span class="text-red-500">*</span>';
        editOpSelect.innerHTML = defaultOpOptions;
        syncPaySelectForOp(editPaySelect, DEFAULT_OP_STATUS, false, DEFAULT_PAY_STATUS);
    }
}

document.getElementById('editMainCategory').addEventListener('change', function() {
    updateEditCategoryUI(this.value, true);
});

editOpSelect.addEventListener('change', function() {
    const isAssoc = document.getElementById('editMainCategory').value.includes('สมาคมกีฬา');
    const prevPay = editPaySelect.value;
    const nextPay = syncPaySelectForOp(editPaySelect, this.value, isAssoc, prevPay);
    if (this.value === 'ยกเลิก' || this.value === NOT_SUBMITTED_OP_STATUS) {
        document.getElementById('editPassedPeople').value = '0';
        document.getElementById('editUsedBudget').value = '0';
        editPaySelect.classList.add('bg-purple-50', 'border-purple-300');
        setTimeout(() => editPaySelect.classList.remove('bg-purple-50', 'border-purple-300'), 1500);
    } else if (nextPay !== prevPay) {
        editPaySelect.classList.add('bg-amber-50', 'border-amber-300');
        setTimeout(() => editPaySelect.classList.remove('bg-amber-50', 'border-amber-300'), 1200);
    }
});

function openEditModal(projectId) {
    if (!isLoggedIn()) { openLoginModal(); return; }
    const item = globalData.find(d => d.ID === projectId);
    if (!item) return;
    if (!canUserEditItem(item)) {
        showToast('คุณไม่มีสิทธิ์แก้ไขข้อมูลของสมาคมนี้', true);
        return;
    }

    document.getElementById('editProjectIdDisplay').innerText = item.ID;
    document.getElementById('editProjectIdHidden').value = item.ID;
    const idPrefixEl = document.getElementById('editProjectIdPrefix');
    const idSuffixEl = document.getElementById('editProjectIdSuffix');
    const fy2Pattern = SUPPORTED_FISCAL_YEARS.map(y => String(y).slice(-2)).filter(Boolean).join('|') || '69|70|71';
    const idMatch = String(item.ID || '').trim().match(new RegExp(`^(NSDF-(?:${fy2Pattern})-01\\/)(.+)$`, 'i'));
    if (idMatch) {
        idPrefixEl.value = idMatch[1].toUpperCase();
        idSuffixEl.value = idMatch[2];
        idSuffixEl.placeholder = '02142';
    } else {
        idPrefixEl.value = '__CUSTOM__';
        idSuffixEl.value = String(item.ID || '').trim();
        idSuffixEl.placeholder = 'ระบุรหัส ID โครงการ...';
    }
    updateEditProjectIdPreview();
    const updEl = document.getElementById('editUpdatedByDisplay');
    if (updEl) updEl.innerText = (isAdmin() && item.Updated_By) ? `• แก้ไขล่าสุดโดย: ${item.Updated_By}` : '';

    const mainCat = item.Main_Category || '';
    document.getElementById('editMainCategory').value = mainCat;
    updateEditCategoryUI(mainCat, false, item.ID);

    document.getElementById('editSubCategory').value = item.Sub_Category || '';
    document.getElementById('editProjectLevel').value = normalizeProjectLevel(item.Project_Level);
    const editTrainSel = document.getElementById('editTrainingLevel');
    const savedTrain = normalizeTrainingLevel(item.Training_Level);
    if (savedTrain) {
        editTrainSel.value = savedTrain;
        editTrainSel.dataset.manual = '1';
        setTrainingLevelHint('editTrainingLevelHint', '', '');
    } else {
        delete editTrainSel.dataset.manual;
        const { level: effLevel, source: effSource } = getEffectiveTrainingLevel(item);
        if (effSource === 'auto') {
            editTrainSel.value = effLevel;
            setTrainingLevelHint('editTrainingLevelHint', 'auto', `✨ ระบบแนะนำระดับ ${effLevel} อัตโนมัติ (กดบันทึกเพื่อยืนยัน หรือเปลี่ยนเองได้)`);
        } else {
            editTrainSel.value = '';
            setTrainingLevelHint('editTrainingLevelHint', 'warn', '⚠️ จัดกลุ่มอัตโนมัติไม่ได้ กรุณาเลือกระดับหลักสูตรเอง');
        }
    }
    if (mainCat.includes('สมาคมกีฬา')) {
        const parsedAct = parseActivityForForm(item.Project_Activity);
        document.getElementById('editProjectActivity').value = parsedAct.activity;
        document.getElementById('editSpecialistDetail').value = parsedAct.detail;
        toggleSpecialistDetail('editProjectActivity', 'editSpecialistDetailDiv', 'editSpecialistDetail', false);
        document.getElementById('editProjectName').value = (item.Project_Name && item.Project_Name !== '-') ? item.Project_Name : '';
    } else {
        document.getElementById('editProjectActivity').value = '';
        document.getElementById('editSpecialistDetail').value = '';
        document.getElementById('editSpecialistDetailDiv').classList.add('hidden');
        document.getElementById('editSpecialistDetail').required = false;
        document.getElementById('editProjectName').value = '';
    }

    document.getElementById('editLocation').value = (item.Location && item.Location !== '-') ? item.Location : '';
    setDateFieldValue('editStartDate', item.Start_Date);
    setDateFieldValue('editEndDate', item.End_Date);

    document.getElementById('editTargetPeople').value = formatNumberInput(parseSafeNumber(item.Target_People)) || '0';
    document.getElementById('editPassedPeople').value = formatNumberInput(parseSafeNumber(item.Passed_People)) || '0';
    document.getElementById('editApprovedBudget').value = formatNumberInput(parseSafeNumber(item.Approved_Budget)) || '0';
    document.getElementById('editUsedBudget').value = formatNumberInput(parseSafeNumber(item.Used_Budget)) || '0';

    const isAssocEdit = mainCat.includes('สมาคมกีฬา');
    const normalizedOp = normalizeOperationStatus(item.Operation_Status, mainCat);
    editOpSelect.innerHTML = buildOpStatusOptionsHtml(isAssocEdit, normalizedOp, false);
    editOpSelect.value = normalizedOp;
    syncPaySelectForOp(editPaySelect, normalizedOp, isAssocEdit, item.Payment_Status);

    const modal = document.getElementById('editProjectModal');
    const content = document.getElementById('editProjectModalContent');
    if (typeof updateEditFyMismatchHint === 'function') updateEditFyMismatchHint();
    modal.classList.remove('hidden');
    setTimeout(() => {
        content.classList.remove('scale-95', 'opacity-0');
    }, 10);
}

function computeEditedProjectId() {
    const prefix = (document.getElementById('editProjectIdPrefix') || {}).value || '';
    const suffix = String((document.getElementById('editProjectIdSuffix') || {}).value || '').trim();
    if (prefix === '__CUSTOM__') return suffix;
    return suffix ? (prefix + suffix) : '';
}

function updateEditProjectIdPreview() {
    const hintEl = document.getElementById('editIdHint');
    if (!hintEl) return;
    const origId = String((document.getElementById('editProjectIdHidden') || {}).value || '').trim();
    const prefix = (document.getElementById('editProjectIdPrefix') || {}).value || '';
    const suffix = String((document.getElementById('editProjectIdSuffix') || {}).value || '').trim();
    const nextId = computeEditedProjectId();
    const displayEl = document.getElementById('editProjectIdDisplay');

    if (!nextId) {
        hintEl.className = 'text-xs mt-1.5 text-amber-700 font-medium';
        hintEl.innerText = '⚠️ กรุณากรอกเลขรหัส ID โครงการให้ครบถ้วน';
        hintEl.classList.remove('hidden');
        return;
    }
    if (displayEl) displayEl.innerText = nextId;
    if (nextId !== origId) {
        const isDup = globalData.some(d => String(d.ID || '').trim() === nextId);
        if (isDup) {
            hintEl.className = 'text-xs mt-1.5 text-red-600 font-bold';
            hintEl.innerText = `⚠️ รหัส "${nextId}" มีอยู่ในระบบแล้ว ไม่สามารถเปลี่ยนเป็นรหัสซ้ำได้`;
        } else {
            const fyText = getFiscalYear({ ID: nextId });
            hintEl.className = 'text-xs mt-1.5 text-indigo-700 font-semibold';
            hintEl.innerText = `🔄 จะเปลี่ยนรหัสจาก ${origId} → ${nextId}${fyText ? ` (ปีงบประมาณ ${fyText})` : ''}`;
        }
        hintEl.classList.remove('hidden');
    } else {
        hintEl.classList.add('hidden');
    }
}

document.getElementById('editProjectIdPrefix').addEventListener('change', function() {
    const suffixEl = document.getElementById('editProjectIdSuffix');
    if (suffixEl) {
        suffixEl.placeholder = this.value === '__CUSTOM__' ? 'ระบุรหัส ID โครงการ...' : '02142';
    }
    updateEditProjectIdPreview();
    const mainCatVal = document.getElementById('editMainCategory').value;
    if (mainCatVal === 'การพัฒนาบุคลากรโดยการกีฬาแห่งประเทศไทย') {
        updateEditCategoryUI(mainCatVal, false, computeEditedProjectId() || this.value);
    }
    if (typeof updateEditFyMismatchHint === 'function') updateEditFyMismatchHint();
});
document.getElementById('editProjectIdSuffix').addEventListener('input', function() {
    updateEditProjectIdPreview();
    if (typeof updateEditFyMismatchHint === 'function') updateEditFyMismatchHint();
});

function closeEditModal() {
    const modal = document.getElementById('editProjectModal');
    const content = document.getElementById('editProjectModalContent');
    if (!modal || modal.classList.contains('hidden')) return;
    content.classList.add('scale-95', 'opacity-0');
    setTimeout(() => {
        modal.classList.add('hidden');
    }, 200);
}

function setDeleteReason(text) {
    const inp = document.getElementById('deleteReasonInput');
    if (inp) {
        inp.value = text;
        inp.focus();
    }
}

function openDeleteProjectModal(projectId) {
    if (!isLoggedIn()) { openLoginModal(); return; }
    const cleanId = String(projectId || '').trim();
    const item = globalData.find(d => String(d.ID || '').trim() === cleanId);
    if (!item) { showToast('ไม่พบข้อมูลโครงการที่ต้องการลบ', true); return; }
    if (!canUserEditItem(item)) {
        showToast('คุณไม่มีสิทธิ์ลบข้อมูลของสมาคมหรือหน่วยงานนี้', true);
        return;
    }

    document.getElementById('deleteProjectIdHidden').value = item.ID;
    document.getElementById('deleteReasonInput').value = '';
    const appAmt = parseSafeNumber(item.Approved_Budget).toLocaleString();
    const actDesc = (item.Project_Activity && item.Project_Activity !== '-' ? item.Project_Activity : '')
        + (item.Project_Name && item.Project_Name !== '-' ? ` (${item.Project_Name})` : '');
    document.getElementById('deleteProjectSummary').innerHTML = `
        <div class="flex items-center gap-2 flex-wrap">
            <span class="font-mono font-bold text-red-800 bg-white px-2 py-0.5 rounded border border-red-200">${escapeHtml(item.ID || '')}</span>
            ${getFiscalYearBadgeHtml(item)}
        </div>
        <div class="font-bold text-gray-900 pt-1">${escapeHtml(item.Sub_Category || item.Main_Category || '-')}</div>
        ${actDesc ? `<div class="text-xs text-gray-600">${escapeHtml(actDesc)}</div>` : ''}
        <div class="text-xs text-gray-600">💰 งบประมาณอนุมัติ: <b class="text-red-700">${appAmt} บาท</b></div>
    `;

    const modal = document.getElementById('deleteProjectModal');
    const content = document.getElementById('deleteProjectModalContent');
    modal.classList.remove('hidden');
    setTimeout(() => {
        content.classList.remove('scale-95', 'opacity-0');
    }, 10);
}

function closeDeleteProjectModal() {
    const modal = document.getElementById('deleteProjectModal');
    const content = document.getElementById('deleteProjectModalContent');
    if (!modal || modal.classList.contains('hidden')) return;
    content.classList.add('scale-95', 'opacity-0');
    setTimeout(() => {
        modal.classList.add('hidden');
    }, 200);
}

document.getElementById('deleteProjectForm').addEventListener('submit', async function(e) {
    e.preventDefault();
    const projectId = String(document.getElementById('deleteProjectIdHidden').value || '').trim();
    const reason = String(document.getElementById('deleteReasonInput').value || '').trim();
    const idx = globalData.findIndex(d => String(d.ID || '').trim() === projectId);
    if (idx === -1) { closeDeleteProjectModal(); return; }
    if (!canUserEditItem(globalData[idx])) {
        showToast('คุณไม่มีสิทธิ์ลบรายการนี้', true);
        return;
    }
    if (!reason) {
        alert('กรุณาระบุเหตุผลการลบรายการ');
        return;
    }

    const btn = document.getElementById('deleteConfirmBtn');
    if (btn.disabled) return;
    const origText = btn.innerText;
    btn.innerText = 'กำลังสำรองและลบข้อมูล...';
    btn.disabled = true;

    try {
        const result = await fetchWithRetry(SCRIPT_URL, {
            method: 'POST',
            body: JSON.stringify({
                action: 'deleteProject',
                token: authToken,
                projectId: projectId,
                reason: reason
            }),
            headers: { 'Content-Type': 'text/plain;charset=utf-8' }
        }, 6, 1800, btn);

        if (handleUnauthorizedResponse(result)) return;
        if (result.status === 'success') {
            const rmIdx = globalData.findIndex(d => String(d.ID || '').trim() === projectId);
            if (rmIdx !== -1) globalData.splice(rmIdx, 1);
            if (typeof traineeCountsMap !== 'undefined') delete traineeCountsMap[projectId];
            closeDeleteProjectModal();
            closeEditModal();
            closeProjectDetailModal();
            refreshDashboardAfterEdit();
            updateLastSyncTimestamp();
            showToast(result.message || `ลบรายการ ${projectId} เรียบร้อยแล้ว`);
        } else {
            alert('ไม่สามารถลบรายการได้: ' + (result.message || 'ไม่ทราบสาเหตุ'));
        }
    } catch (error) {
        console.error('deleteProject error:', error);
        alert('ส่งคำขอลบข้อมูลไม่สำเร็จ กรุณาตรวจสอบอินเทอร์เน็ตแล้วลองใหม่');
    } finally {
        btn.innerText = origText;
        btn.disabled = false;
    }
});

document.getElementById('editProjectForm').addEventListener('submit', async function(e) {
    e.preventDefault();
    const origProjectId = String(document.getElementById('editProjectIdHidden').value || '').trim();
    const item = globalData.find(d => String(d.ID || '').trim() === origProjectId);
    if (!item) return;

    const newProjectId = computeEditedProjectId();
    const isRename = Boolean(newProjectId && newProjectId !== origProjectId);
    if (!newProjectId) {
        alert('กรุณากรอกรหัส ID โครงการให้ครบถ้วน');
        return;
    }
    if (isRename && globalData.some(d => String(d.ID || '').trim() === newProjectId)) {
        alert(`รหัสโครงการใหม่ "${newProjectId}" มีอยู่ในระบบแล้ว กรุณาตรวจสอบเลขรหัสอีกครั้ง`);
        return;
    }

    const mainCat = sanitizeGeneralWord(document.getElementById('editMainCategory').value).trim();
    const isAssociation = mainCat.includes('สมาคมกีฬา');
    const sResEdit = syncThaiDateFromText('editStartDate', true);
    const eResEdit = syncThaiDateFromText('editEndDate', true);
    if (!sResEdit.ok) {
        alert(`วันที่เริ่มต้นไม่ถูกต้อง: ${sResEdit.error || 'กรุณาตรวจสอบ (เช่น 19/03/2570)'}`);
        document.getElementById('editStartDateThai')?.focus();
        return;
    }
    if (!eResEdit.ok) {
        alert(`วันที่สิ้นสุดไม่ถูกต้อง: ${eResEdit.error || 'กรุณาตรวจสอบ (เช่น 21/03/2570)'}`);
        document.getElementById('editEndDateThai')?.focus();
        return;
    }
    const startDateVal = normalizeDateToAD(document.getElementById('editStartDate').value) || '-';
    const endDateVal = normalizeDateToAD(document.getElementById('editEndDate').value) || '-';
    const approvedBudgetVal = parseSafeNumber(document.getElementById('editApprovedBudget').value);
    const usedBudgetVal = parseSafeNumber(document.getElementById('editUsedBudget').value);

    if (startDateVal !== '-' && endDateVal !== '-' && endDateVal < startDateVal) {
        alert('วันที่สิ้นสุดต้องไม่น้อยกว่าวันที่เริ่มต้น กรุณาตรวจสอบวันที่อีกครั้ง');
        return;
    }
    if (!confirmSmartValidationWarnings({
        projectId: newProjectId,
        startDate: startDateVal,
        targetPeople: parseSafeNumber(document.getElementById('editTargetPeople').value),
        passedPeople: parseSafeNumber(document.getElementById('editPassedPeople').value),
        approvedBudget: approvedBudgetVal,
        usedBudget: usedBudgetVal,
        operationStatus: editOpSelect.value,
        paymentStatus: editPaySelect.value
    })) {
        return;
    }

    const btn = document.getElementById('editSubmitBtn');
    if (btn.disabled) return;
    const originalText = btn.innerText;
    btn.innerText = 'กำลังบันทึกการแก้ไข...';
    btn.disabled = true;

    const payload = {
        originalProjectId: origProjectId,
        projectId: newProjectId,
        expectedLastUpdated: item.Last_Updated || '',
        mainCategory: mainCat,
        subCategory: isAssociation ? normalizeAssociationName(sanitizeGeneralWord(document.getElementById('editSubCategory').value)) : sanitizeGeneralWord(document.getElementById('editSubCategory').value).trim(),
        projectLevel: document.getElementById('editProjectLevel').value.trim(),
        trainingLevel: document.getElementById('editTrainingLevel').value.trim(),
        projectActivity: isAssociation ? formatActivityForSave(document.getElementById('editProjectActivity').value, document.getElementById('editSpecialistDetail').value) : "-",
        projectName: isAssociation ? sanitizeGeneralWord(document.getElementById('editProjectName').value || '-').trim() : "-",
        location: sanitizeGeneralWord(document.getElementById('editLocation').value || '-').trim(),
        startDate: startDateVal,
        endDate: endDateVal,
        targetPeople: parseSafeNumber(document.getElementById('editTargetPeople').value),
        passedPeople: parseSafeNumber(document.getElementById('editPassedPeople').value),
        approvedBudget: approvedBudgetVal,
        usedBudget: usedBudgetVal,
        operationStatus: editOpSelect.value,
        paymentStatus: editPaySelect.value,
        pdfBase64: null,
        pdfFileName: null
    };

    if (!canUserEditItem({ Main_Category: mainCat, Sub_Category: payload.subCategory })) {
        alert('คุณไม่มีสิทธิ์บันทึกข้อมูลไปยังหน่วยงานหรือสมาคมกีฬาที่เลือก');
        btn.innerText = originalText;
        btn.disabled = false;
        return;
    }

    try {
        const result = await fetchWithRetry(SCRIPT_URL, {
            method: 'POST',
            body: JSON.stringify({ action: 'saveProjects', token: authToken, item: payload }),
            headers: { 'Content-Type': 'text/plain;charset=utf-8' }
        }, 6, 1800, btn);

        if (handleUnauthorizedResponse(result)) return;
        if (handleConflictResponse(result)) return;
        if (result.status === 'success') {
            item.ID = newProjectId;
            item.Main_Category = payload.mainCategory;
            item.Sub_Category = payload.subCategory;
            item.Project_Level = payload.projectLevel;
            item.Training_Level = payload.trainingLevel;
            item.Project_Activity = payload.projectActivity;
            item.Project_Name = payload.projectName;
            item.Location = payload.location;
            item.Start_Date = payload.startDate;
            item.End_Date = payload.endDate;
            item.Target_People = payload.targetPeople;
            item.Passed_People = payload.passedPeople;
            item.Approved_Budget = payload.approvedBudget;
            item.Used_Budget = payload.usedBudget;
            item.Operation_Status = payload.operationStatus;
            item.Payment_Status = payload.paymentStatus;
            if (result.updatedBy) item.Updated_By = result.updatedBy;
            if (result.lastUpdated) item.Last_Updated = result.lastUpdated;

            if (isRename && typeof traineeCountsMap !== 'undefined' && traineeCountsMap[origProjectId]) {
                traineeCountsMap[newProjectId] = traineeCountsMap[origProjectId];
                delete traineeCountsMap[origProjectId];
            }
            closeEditModal();
            refreshDashboardAfterEdit();
            updateLastSyncTimestamp();
            showToast(isRename ? `เปลี่ยนรหัส ${origProjectId} → ${newProjectId} และบันทึกเรียบร้อยแล้ว` : `อัปเดตข้อมูล ${newProjectId} เรียบร้อยแล้ว`);
        } else {
            alert('เกิดข้อผิดพลาดในการบันทึก: ' + result.message);
        }
    } catch (error) {
        console.error('editProjectForm error:', error);
        alert('ส่งข้อมูลไม่สำเร็จ กรุณาตรวจสอบสัญญาณอินเทอร์เน็ตแล้วลองใหม่');
    } finally {
        btn.innerText = originalText;
        btn.disabled = false;
    }
});

// จัดรูปแบบตัวเลขรองรับทั้งจำนวนเต็มและทศนิยม 2 ตำแหน่ง
function formatNumberInput(value) {
    let str = String(value ?? '').replace(/,/g, '');
    let parts = str.split('.');
    let intPart = parts[0].replace(/\D/g, '');
    if (!intPart && parts.length === 1) return '';
    let formattedInt = intPart ? parseInt(intPart, 10).toLocaleString('en-US') : '0';
    if (parts.length > 1) {
        let decPart = parts[1].replace(/\D/g, '').slice(0, 2);
        return formattedInt + '.' + decPart;
    }
    return formattedInt;
}

document.querySelectorAll('.comma-input').forEach(input => {
    input.addEventListener('input', function() {
        let cursorPosition = this.selectionStart || 0;
        let oldLength = this.value.length;
        this.value = formatNumberInput(this.value);
        let newLength = this.value.length;
        let newPos = Math.max(0, cursorPosition + (newLength - oldLength));
        try { this.setSelectionRange(newPos, newPos); } catch (e) {}
    });
    input.addEventListener('blur', function() { if(this.value === '' || this.value === '.') this.value = '0'; });
    input.addEventListener('focus', function() { if(this.value === '0') this.value = ''; });
});

function resetFormToNewMode() {
    const submitBtn = document.getElementById('submitBtn');
    const hintEl = document.getElementById('idSearchHint');
    hintEl.classList.add('hidden');
    hintEl.className = 'text-xs text-emerald-600 mt-1 hidden';
    hintEl.innerText = '✓ พบข้อมูลโครงการเดิมในระบบ (ดึงข้อมูลให้แล้ว)';
    submitBtn.disabled = false;
    const badge = document.getElementById('formStatusBadge');
    badge.classList.remove('hidden', 'bg-emerald-100', 'text-emerald-700'); badge.classList.add('bg-blue-100', 'text-blue-700'); badge.innerText = 'โครงการใหม่';
    submitBtn.innerText = 'บันทึกโครงการใหม่'; submitBtn.className = "w-full bg-blue-900 hover:bg-yellow-500 hover:text-blue-900 text-white font-bold py-3 px-4 rounded-lg transition duration-300 shadow-md";
    const isAssocForm = document.getElementById('mainCategory').value.includes('สมาคมกีฬา');
    opStatusSelect.innerHTML = buildOpStatusOptionsHtml(isAssocForm, DEFAULT_OP_STATUS, false);
    opStatusSelect.value = DEFAULT_OP_STATUS;
    syncPaySelectForOp(payStatusSelect, DEFAULT_OP_STATUS, isAssocForm, DEFAULT_PAY_STATUS);
    if (typeof updateFormLiveRatioPreview === 'function') updateFormLiveRatioPreview();
    if (typeof syncAllThaiDateDisplays === 'function') syncAllThaiDateDisplays();
}

function lookupExistingProjectById() {
    const idInput = document.getElementById('projectIdInput');
    const prefix = document.getElementById('projectIdPrefix').value;
    idInput.value = idInput.value.replace(/\D/g, '');
    if (idInput.value.length === 5) {
        const fullIdToSearch = (prefix + idInput.value).trim();
        const existingData = globalData.find(item => String(item.ID).trim() === fullIdToSearch);
        if(existingData) {
            if (isLoggedIn() && !canUserEditItem(existingData)) {
                const hintEl = document.getElementById('idSearchHint');
                hintEl.className = 'text-xs text-red-600 font-semibold mt-1';
                hintEl.innerText = `⛔ รหัสนี้เป็นของ "${existingData.Sub_Category || existingData.Main_Category}" ซึ่งอยู่นอกเหนือสิทธิ์ของคุณ`;
                const submitBtn = document.getElementById('submitBtn');
                submitBtn.disabled = true;
                submitBtn.innerText = 'ไม่มีสิทธิ์แก้ไขรหัสโครงการนี้';
                submitBtn.className = "w-full bg-gray-400 text-white font-bold py-3 px-4 rounded-lg cursor-not-allowed";
                return;
            }
            document.getElementById('submitBtn').disabled = false;
            document.getElementById('mainCategory').value = existingData.Main_Category || '';
            populateFormSubCategoryOptions(existingData.Main_Category || '', false);
            setTimeout(() => {
                document.getElementById('subCategory').value = existingData.Sub_Category || '';
                document.getElementById('projectLevel').value = normalizeProjectLevel(existingData.Project_Level);
                const trainSel = document.getElementById('trainingLevel');
                const savedTrain = normalizeTrainingLevel(existingData.Training_Level);
                if (savedTrain) {
                    trainSel.value = savedTrain;
                    trainSel.dataset.manual = '1';
                    setTrainingLevelHint('trainingLevelHint', '', '');
                } else {
                    delete trainSel.dataset.manual;
                    const { level: effLevel, source: effSource } = getEffectiveTrainingLevel(existingData);
                    if (effSource === 'auto') {
                        trainSel.value = effLevel;
                        setTrainingLevelHint('trainingLevelHint', 'auto', `✨ ระบบแนะนำระดับ ${effLevel} อัตโนมัติ (เปลี่ยนเองได้)`);
                    } else {
                        trainSel.value = '';
                        setTrainingLevelHint('trainingLevelHint', 'warn', '⚠️ จัดกลุ่มอัตโนมัติไม่ได้ กรุณาเลือกระดับหลักสูตรเอง');
                    }
                }
                if((existingData.Main_Category || '').includes('สมาคมกีฬา')) {
                    const parsedAct = parseActivityForForm(existingData.Project_Activity);
                    document.getElementById('projectActivity').value = parsedAct.activity;
                    document.getElementById('specialistDetail').value = parsedAct.detail;
                    toggleSpecialistDetail('projectActivity', 'specialistDetailDiv', 'specialistDetail', false);
                    document.getElementById('projectName').value = (existingData.Project_Name && existingData.Project_Name !== '-') ? existingData.Project_Name : '';
                } else {
                    document.getElementById('projectActivity').value = '';
                    document.getElementById('specialistDetail').value = '';
                    document.getElementById('specialistDetailDiv').classList.add('hidden');
                    document.getElementById('specialistDetail').required = false;
                    document.getElementById('projectName').value = '';
                }
                document.getElementById('location').value = (existingData.Location && existingData.Location !== '-') ? existingData.Location : '';
                setDateFieldValue('startDate', existingData.Start_Date);
                setDateFieldValue('endDate', existingData.End_Date);
                document.getElementById('targetPeople').value = formatNumberInput(parseSafeNumber(existingData.Target_People));
                document.getElementById('passedPeople').value = formatNumberInput(parseSafeNumber(existingData.Passed_People));
                document.getElementById('approvedBudget').value = formatNumberInput(parseSafeNumber(existingData.Approved_Budget));
                document.getElementById('usedBudget').value = formatNumberInput(parseSafeNumber(existingData.Used_Budget));
                const isAssocExist = (existingData.Main_Category || '').includes('สมาคมกีฬา');
                const normalizedOp = normalizeOperationStatus(existingData.Operation_Status, existingData.Main_Category);
                opStatusSelect.innerHTML = buildOpStatusOptionsHtml(isAssocExist, normalizedOp, false);
                opStatusSelect.value = normalizedOp;
                syncPaySelectForOp(payStatusSelect, normalizedOp, isAssocExist, existingData.Payment_Status);
                document.getElementById('idSearchHint').classList.remove('hidden');
                const badge = document.getElementById('formStatusBadge'); badge.classList.remove('hidden', 'bg-blue-100', 'text-blue-700'); badge.classList.add('bg-emerald-100', 'text-emerald-700'); badge.innerText = 'โหมดแก้ไขข้อมูล';
                const submitBtn = document.getElementById('submitBtn'); submitBtn.innerText = 'อัปเดตข้อมูลทับของเดิม'; submitBtn.className = "w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-3 px-4 rounded-lg transition duration-300 shadow-md";
                if (typeof updateFormLiveRatioPreview === 'function') updateFormLiveRatioPreview();
            }, 100);
        } else {
            resetFormToNewMode();
        }
    } else {
        resetFormToNewMode();
    }
}

document.getElementById('projectIdInput').addEventListener('input', lookupExistingProjectById);
document.getElementById('projectIdPrefix').addEventListener('change', function() {
    const mainCatVal = document.getElementById('mainCategory').value;
    if (mainCatVal === 'การพัฒนาบุคลากรโดยการกีฬาแห่งประเทศไทย') {
        populateFormSubCategoryOptions(mainCatVal, false);
    }
    lookupExistingProjectById();
});

let adminUpdatedByMap = {};
function applyAdminUpdatedByMapToGlobalData() {
    if (!isAdmin() || !Array.isArray(globalData)) return;
    globalData.forEach(item => {
        if (!item || !item.ID) return;
        if (Object.prototype.hasOwnProperty.call(adminUpdatedByMap, item.ID)) {
            item.Updated_By = adminUpdatedByMap[item.ID];
        }
    });
}

async function fetchAdminProjectMeta() {
    if (!isAdmin() || !authToken) return;
    try {
        const res = await postApiAction({ action: 'getAdminProjectMeta', token: authToken }, 1);
        if (res && res.status === 'success' && res.updatedByMap && typeof res.updatedByMap === 'object') {
            adminUpdatedByMap = res.updatedByMap;
            applyAdminUpdatedByMapToGlobalData();
        }
    } catch (e) {}
}

async function loadData(retryCount = 3, preserveState = false, showSuccessToast = false, silent = false) {
    lastLoadPreserveState = preserveState;
    lastLoadShowToast = showSuccessToast;
    const overlay = document.getElementById('loadingOverlay');
    const loadingText = document.getElementById('loadingText');
    const btnRetry = document.getElementById('btnRetryLoad');
    const btnRefresh = document.getElementById('btnManualRefresh');

    if (!silent) {
        overlay.classList.remove('hidden');
        btnRetry.classList.add('hidden');
        loadingText.innerHTML = preserveState ? 'กำลังดึงข้อมูลล่าสุดจากฐานข้อมูล...' : 'เชื่อมต่อฐานข้อมูล กกท...';
    }
    if (btnRefresh) btnRefresh.disabled = true;

    for (let i = 0; i < retryCount; i++) {
        try {
            if (!silent && i > 0) loadingText.innerHTML = `<span class="text-orange-500 font-bold">การเชื่อมต่อขัดข้อง กำลังพยายามใหม่ (${i + 1}/${retryCount})...</span>`;

            const response = await fetch(SCRIPT_URL);
            if (!response.ok) throw new Error('HTTP ' + response.status);
            const result = await response.json();

            if (result.status === 'success') {
                if (result.masterConfig && typeof applyMasterConfig === 'function') {
                    applyMasterConfig(result.masterConfig, { silent: false });
                }
                if (result.assocYearStatuses && typeof applyAssocYearStatuses === 'function') {
                    applyAssocYearStatuses(result.assocYearStatuses);
                }
                rawLegacyAssocRowCount = countLegacyAssocRowsInRaw(result.data);
                globalData = normalizeProjectRows(result.data);
                if (isAdmin()) applyAdminUpdatedByMapToGlobalData();
                saveCachedProjectsData(globalData, result.masterConfig || null);
                updateLegacyAssocMigrateBanner();

                if (preserveState) {
                    refreshDashboardAfterEdit();
                } else {
                    applyGlobalFilter();
                    if (!thailandGeoJson) initMap();
                }

                updateLastSyncTimestamp();
                overlay.classList.add('hidden');
                if (typeof maybeAutoShowStaffUrgentPopup === 'function') maybeAutoShowStaffUrgentPopup();
                if (isLoggedIn() && typeof fetchTraineeCounts === 'function') fetchTraineeCounts();
                if (typeof fetchPublicPersonnelSummary === 'function') fetchPublicPersonnelSummary(Boolean(showSuccessToast));
                if (isAdmin()) fetchAdminProjectMeta();
                if (btnRefresh) btnRefresh.disabled = false;
                if (showSuccessToast) showToast('รีเฟรชข้อมูลล่าสุดจากฐานข้อมูลเรียบร้อยแล้ว');
                return;
            }
        } catch (error) {
            console.error('Error loading data:', error);
            await new Promise(res => setTimeout(res, 2000));
        }
    }

    if (btnRefresh) btnRefresh.disabled = false;
    if (!silent) {
        loadingText.innerHTML = '<span class="text-red-600 font-bold">ไม่สามารถดึงข้อมูลได้<br>โปรดตรวจสอบสัญญาณอินเทอร์เน็ต</span>';
        btnRetry.classList.remove('hidden');
    } else if (globalData.length > 0) {
        updateLastSyncTimestamp();
    }
}

function computeGlobalScopedData(yearData) {
    const categoryFilter = document.getElementById('globalFilterCategory').value;
    const coordEl = document.getElementById('globalFilterCoordinator');
    const coordFilter = (coordEl && !coordEl.classList.contains('hidden')) ? coordEl.value : '';

    let scoped = [];
    if (categoryFilter === '') {
        scoped = [...yearData];
    } else if (categoryFilter === 'กกท.') {
        scoped = yearData.filter(i => (i.Main_Category || '').includes('การกีฬา'));
    } else {
        scoped = yearData.filter(i => (i.Main_Category || '').includes('สมาคมกีฬา'));
    }

    if (coordFilter === UNASSIGNED_COORD_KEY && categoryFilter !== 'กกท.') {
        const unassignedSet = new Set(getUnassignedAssociations());
        scoped = scoped.filter(i => (i.Main_Category || '').includes('สมาคมกีฬา') && unassignedSet.has(String(i.Sub_Category || '').trim()));
    } else if (coordFilter && COORDINATORS_MAP[coordFilter] && categoryFilter !== 'กกท.') {
        const coordAssocs = new Set(COORDINATORS_MAP[coordFilter]);
        scoped = scoped.filter(i => (i.Main_Category || '').includes('สมาคมกีฬา') && coordAssocs.has(String(i.Sub_Category || '').trim()));
    }
    return scoped;
}

// รีเฟรช UI ทั้งระบบหลังแก้ไขหรือกดรีเฟรช โดยรักษาหน้าปัจจุบัน คำค้นหา ตัวกรองสมาคม/หลักสูตร และตัวกรองกราฟ/บุคลากรไว้
function refreshDashboardAfterEdit() {
    saveCachedProjectsData(globalData);
    const yearData = getYearFilteredData(globalData);
    currentFilteredData = computeGlobalScopedData(yearData);

    updateDashboardHeaderTitle();
    updateDashboardCardsAndCharts(currentFilteredData);
    renderStaffAssocListPanel();
    populateSubCategoryFilter(true);
    if (typeof updateTableLevelFilterCounts === 'function') updateTableLevelFilterCounts();
    filterTableDataset();
    updateSubCategorySummaryBar();
    if (typeof updateTableFilterStatusStrip === 'function') updateTableFilterStatusStrip();
    renderPaginatedView();
    renderAnalytics(yearData);
    if (canViewTracker()) renderCoordinatorTracker();
    if (!thailandGeoJson) initMap(); else processMapData();
    if (typeof renderDashboardPersonnelSummaryCard === 'function') renderDashboardPersonnelSummaryCard();
}

// Auto-Save สถานะการเบิกจ่ายจากตาราง (ตรวจสอบความสอดคล้องกับสถานะงาน)
async function updatePaymentStatus(projectId, newStatus) {
    const item = globalData.find(d => d.ID === projectId);
    if(!item || !canUserEditItem(item)) { renderPaginatedView(); return; }

    const isAssociation = (item.Main_Category || '').includes('สมาคมกีฬา');
    const normOp = normalizeOperationStatus(item.Operation_Status, item.Main_Category);
    const allowedPays = getAllowedPaymentStatuses(normOp, isAssociation);
    if (!allowedPays.includes(newStatus)) {
        showToast(`สถานะงาน "${normOp}" ไม่รองรับสถานะเบิกจ่าย "${newStatus}"`, true);
        renderPaginatedView();
        return;
    }

    const overlay = document.getElementById('loadingOverlay');
    const loadingText = document.getElementById('loadingText');
    document.getElementById('btnRetryLoad').classList.add('hidden');
    loadingText.innerHTML = `<span class="text-blue-600 font-bold">กำลังบันทึกสถานะเบิกจ่าย...<br>${escapeHtml(projectId)}</span>`;
    overlay.classList.remove('hidden');

    const payload = {
        projectId: item.ID,
        expectedLastUpdated: item.Last_Updated || '',
        mainCategory: item.Main_Category,
        subCategory: item.Sub_Category, 
        projectLevel: item.Project_Level || '',
        trainingLevel: item.Training_Level || '',
        projectActivity: isAssociation ? item.Project_Activity : "-",
        projectName: isAssociation ? item.Project_Name : "-",
        location: item.Location,
        startDate: item.Start_Date, endDate: item.End_Date,
        targetPeople: parseSafeNumber(item.Target_People),
        passedPeople: parseSafeNumber(item.Passed_People),
        approvedBudget: parseSafeNumber(item.Approved_Budget),
        usedBudget: parseSafeNumber(item.Used_Budget),
        operationStatus: normOp, 
        paymentStatus: newStatus,
        pdfBase64: null, pdfFileName: null
    };

    try {
        const result = await fetchWithRetry(SCRIPT_URL, { 
            method: 'POST', 
            body: JSON.stringify({ action: 'saveProjects', token: authToken, item: payload }), 
            headers: { 'Content-Type': 'text/plain;charset=utf-8' } 
        }, 6, 1800, loadingText);
        
        if (handleUnauthorizedResponse(result)) { overlay.classList.add('hidden'); return; }
        if (handleConflictResponse(result)) { overlay.classList.add('hidden'); renderPaginatedView(); return; }
        if (result.status === 'success') {
            item.Operation_Status = normOp;
            item.Payment_Status = newStatus;
            if (result.updatedBy) item.Updated_By = result.updatedBy;
            if (result.lastUpdated) item.Last_Updated = result.lastUpdated;
            refreshDashboardAfterEdit();
            updateLastSyncTimestamp();
            overlay.classList.add('hidden');
            showToast(`อัปเดตสถานะเบิกจ่าย ${projectId} เป็น "${newStatus}"`);
        } else {
            alert('เกิดข้อผิดพลาดในการบันทึก: ' + result.message);
            overlay.classList.add('hidden');
            renderPaginatedView(); 
        }
    } catch (error) {
        console.error('updatePaymentStatus error:', error);
        alert('ส่งข้อมูลไม่สำเร็จ กรุณาตรวจสอบสัญญาณอินเทอร์เน็ตแล้วลองใหม่');
        overlay.classList.add('hidden');
        renderPaginatedView(); 
    }
}

// Auto-Save สถานะการดำเนินงานจากตาราง (ผูก Logic ปรับสถานะเบิกจ่ายอัตโนมัติ)
async function updateOperationStatus(projectId, newStatus) {
    const item = globalData.find(d => d.ID === projectId);
    if (!item || !canUserEditItem(item)) { renderPaginatedView(); return; }

    const isAssociation = (item.Main_Category || '').includes('สมาคมกีฬา');
    const normOp = normalizeOperationStatus(newStatus, item.Main_Category);
    const prevPayStatus = normalizePaymentStatus(item.Payment_Status, item.Main_Category, item.Operation_Status);
    let updatedPayStatus = resolvePaymentForOpChange(normOp, prevPayStatus, isAssociation);
    let updatedPassed = parseSafeNumber(item.Passed_People);
    let updatedUsed = parseSafeNumber(item.Used_Budget);

    if (normOp === 'ยกเลิก') {
        const confirmed = confirm(`ยืนยันเปลี่ยนสถานะโครงการ ${projectId} เป็น "ยกเลิก" หรือไม่?\n\nระบบจะปรับอัตโนมัติ:\n• ผู้ผ่านการอบรม = 0 คน\n• งบประมาณที่ใช้จริง = 0 บาท\n• สถานะเบิกจ่าย = ส่งเงินคืน`);
        if (!confirmed) {
            renderPaginatedView();
            return;
        }
        updatedPayStatus = 'ส่งเงินคืน';
        updatedPassed = 0;
        updatedUsed = 0;
    } else if (normOp === NOT_SUBMITTED_OP_STATUS) {
        const confirmed = confirm(`ยืนยันเปลี่ยนสถานะโครงการ ${projectId} เป็น "ไม่ส่งจัดอบรม" หรือไม่?\n\nระบบจะปรับอัตโนมัติ:\n• ผู้ผ่านการอบรม = 0 คน\n• งบประมาณที่ใช้จริง = 0 บาท\n• สถานะเบิกจ่าย = ไม่มีการเบิกจ่าย`);
        if (!confirmed) {
            renderPaginatedView();
            return;
        }
        updatedPayStatus = NO_PAY_STATUS;
        updatedPassed = 0;
        updatedUsed = 0;
    }

    const overlay = document.getElementById('loadingOverlay');
    const loadingText = document.getElementById('loadingText');
    document.getElementById('btnRetryLoad').classList.add('hidden');
    loadingText.innerHTML = `<span class="text-blue-600 font-bold">กำลังบันทึกสถานะงาน...<br>${escapeHtml(projectId)}</span>`;
    overlay.classList.remove('hidden');

    const payload = {
        projectId: item.ID,
        expectedLastUpdated: item.Last_Updated || '',
        mainCategory: item.Main_Category,
        subCategory: item.Sub_Category,
        projectLevel: item.Project_Level || '',
        trainingLevel: item.Training_Level || '',
        projectActivity: isAssociation ? item.Project_Activity : "-",
        projectName: isAssociation ? item.Project_Name : "-",
        location: item.Location,
        startDate: item.Start_Date, endDate: item.End_Date,
        targetPeople: parseSafeNumber(item.Target_People),
        passedPeople: updatedPassed,
        approvedBudget: parseSafeNumber(item.Approved_Budget),
        usedBudget: updatedUsed,
        operationStatus: normOp,
        paymentStatus: updatedPayStatus,
        pdfBase64: null, pdfFileName: null
    };

    try {
        const result = await fetchWithRetry(SCRIPT_URL, {
            method: 'POST',
            body: JSON.stringify({ action: 'saveProjects', token: authToken, item: payload }),
            headers: { 'Content-Type': 'text/plain;charset=utf-8' }
        }, 6, 1800, loadingText);

        if (handleUnauthorizedResponse(result)) { overlay.classList.add('hidden'); return; }
        if (handleConflictResponse(result)) { overlay.classList.add('hidden'); renderPaginatedView(); return; }
        if (result.status === 'success') {
            const payAutoChanged = (updatedPayStatus !== prevPayStatus);
            item.Operation_Status = normOp;
            item.Payment_Status = updatedPayStatus;
            item.Passed_People = updatedPassed;
            item.Used_Budget = updatedUsed;
            if (result.updatedBy) item.Updated_By = result.updatedBy;
            if (result.lastUpdated) item.Last_Updated = result.lastUpdated;
            refreshDashboardAfterEdit();
            updateLastSyncTimestamp();
            overlay.classList.add('hidden');
            showToast(payAutoChanged
                ? `อัปเดต ${projectId} เป็น "${normOp}" (ปรับเบิกจ่ายเป็น "${updatedPayStatus}" อัตโนมัติ)`
                : `อัปเดตสถานะงาน ${projectId} เป็น "${normOp}"`);
        } else {
            alert('เกิดข้อผิดพลาดในการบันทึก: ' + result.message);
            overlay.classList.add('hidden');
            renderPaginatedView();
        }
    } catch (error) {
        console.error('updateOperationStatus error:', error);
        alert('ส่งข้อมูลไม่สำเร็จ กรุณาตรวจสอบสัญญาณอินเทอร์เน็ตแล้วลองใหม่');
        overlay.classList.add('hidden');
        renderPaginatedView();
    }
}

// Auto-Save ระดับหลักสูตรการฝึกอบรมจากตาราง (สำหรับผู้ใช้ที่มีสิทธิ์คลิกจัดกลุ่มได้ทันที)
async function updateTrainingLevel(projectId, newLevel) {
    if (!newLevel) return;
    const item = globalData.find(d => d.ID === projectId);
    if (!item || !canUserEditItem(item)) { renderPaginatedView(); return; }

    const overlay = document.getElementById('loadingOverlay');
    const loadingText = document.getElementById('loadingText');
    document.getElementById('btnRetryLoad').classList.add('hidden');
    loadingText.innerHTML = `<span class="text-blue-600 font-bold">กำลังบันทึกระดับหลักสูตร...<br>${escapeHtml(projectId)}</span>`;
    overlay.classList.remove('hidden');

    const isAssociation = (item.Main_Category || '').includes('สมาคมกีฬา');
    const payload = {
        projectId: item.ID,
        expectedLastUpdated: item.Last_Updated || '',
        mainCategory: item.Main_Category,
        subCategory: item.Sub_Category,
        projectLevel: item.Project_Level || '',
        trainingLevel: newLevel,
        projectActivity: isAssociation ? item.Project_Activity : "-",
        projectName: isAssociation ? item.Project_Name : "-",
        location: item.Location,
        startDate: item.Start_Date, endDate: item.End_Date,
        targetPeople: parseSafeNumber(item.Target_People),
        passedPeople: parseSafeNumber(item.Passed_People),
        approvedBudget: parseSafeNumber(item.Approved_Budget),
        usedBudget: parseSafeNumber(item.Used_Budget),
        operationStatus: item.Operation_Status,
        paymentStatus: item.Payment_Status,
        pdfBase64: null, pdfFileName: null
    };

    try {
        const result = await fetchWithRetry(SCRIPT_URL, {
            method: 'POST',
            body: JSON.stringify({ action: 'saveProjects', token: authToken, item: payload }),
            headers: { 'Content-Type': 'text/plain;charset=utf-8' }
        }, 6, 1800, loadingText);

        if (handleUnauthorizedResponse(result)) { overlay.classList.add('hidden'); return; }
        if (handleConflictResponse(result)) { overlay.classList.add('hidden'); renderPaginatedView(); return; }
        if (result.status === 'success') {
            item.Training_Level = newLevel;
            if (result.updatedBy) item.Updated_By = result.updatedBy;
            if (result.lastUpdated) item.Last_Updated = result.lastUpdated;
            refreshDashboardAfterEdit();
            updateLastSyncTimestamp();
            overlay.classList.add('hidden');
            showToast(`อัปเดตระดับหลักสูตร ${projectId} เป็น "${getTrainingLevelDisplayLabel(newLevel)}"`);
        } else {
            alert('เกิดข้อผิดพลาดในการบันทึก: ' + result.message);
            overlay.classList.add('hidden');
            renderPaginatedView();
        }
    } catch (error) {
        console.error('updateTrainingLevel error:', error);
        alert('ส่งข้อมูลไม่สำเร็จ กรุณาตรวจสอบสัญญาณอินเทอร์เน็ตแล้วลองใหม่');
        overlay.classList.add('hidden');
        renderPaginatedView();
    }
}

function applyGlobalFilter() {
    const yearData = getYearFilteredData(globalData);
    clearChartFilter(false);
    currentFilteredData = computeGlobalScopedData(yearData);

    updateDashboardHeaderTitle();
    updateDashboardCardsAndCharts(currentFilteredData);
    renderStaffAssocListPanel();
    populateSubCategoryFilter(true);
    if (typeof updateTableLevelFilterCounts === 'function') updateTableLevelFilterCounts();
    applyTableSearch();
    renderAnalytics(yearData);
    if (canViewTracker()) renderCoordinatorTracker();
    if (!document.getElementById('tab-personnel')?.classList.contains('hidden') && typeof loadPersonnelAnalyticsData === 'function') {
        loadPersonnelAnalyticsData();
    }
    if (!document.getElementById('tab-pathway')?.classList.contains('hidden') && typeof renderPathwayView === 'function') {
        renderPathwayView();
    }
    if (typeof renderDashboardPersonnelSummaryCard === 'function') renderDashboardPersonnelSummaryCard();
    processMapData();
}

function handleChartClick(chartType, label) {
    selectedRoleBreakdown = null;
    if (typeof renderRoleBreakdownPanel === 'function') renderRoleBreakdownPanel(currentFilteredData);
    selectedTrainingLevelBreakdown = null;
    if (typeof renderTrainingLevelBreakdownPanel === 'function') renderTrainingLevelBreakdownPanel(currentFilteredData);
    selectedProjectLevelBreakdown = null;
    if (typeof renderProjectLevelBreakdownPanel === 'function') renderProjectLevelBreakdownPanel(currentFilteredData);
    activeChartFilter = { type: chartType, label: label };
    const btnClear = document.getElementById('btnClearChartFilter');
    btnClear.innerHTML = `❌ ยกเลิกตัวกรอง (${escapeHtml(label)})`;
    btnClear.classList.remove('hidden'); btnClear.classList.add('flex');
    applyTableSearch(); document.getElementById('view-section-table').parentElement.scrollIntoView({ behavior: 'smooth' });
}

function handleRoleCardClick(roleKey, roleTitle) {
    if (selectedRoleBreakdown && selectedRoleBreakdown.roleKey === roleKey) {
        closeRoleBreakdownPanel();
        return;
    }
    selectedTrainingLevelBreakdown = null;
    if (typeof renderTrainingLevelBreakdownPanel === 'function') {
        renderTrainingLevelBreakdownPanel(currentFilteredData);
    }
    selectedProjectLevelBreakdown = null;
    if (typeof renderProjectLevelBreakdownPanel === 'function') {
        renderProjectLevelBreakdownPanel(currentFilteredData);
    }
    selectedRoleBreakdown = { roleKey, roleTitle };
    const tlSel = document.getElementById('trainingLevelFilter');
    if (tlSel) tlSel.value = '';
    const plSel = document.getElementById('projectLevelFilter');
    if (plSel) plSel.value = '';
    activeChartFilter = { type: 'role', label: roleKey, roleTitle };
    const btnClear = document.getElementById('btnClearChartFilter');
    btnClear.innerHTML = `❌ ยกเลิกตัวกรอง (${escapeHtml(roleTitle)} • ไม่รวมยกเลิก/ไม่ส่ง)`;
    btnClear.classList.remove('hidden'); btnClear.classList.add('flex');
    if (typeof renderRoleBreakdownPanel === 'function') {
        renderRoleBreakdownPanel(currentFilteredData);
    }
    applyTableSearch();
}

function closeRoleBreakdownPanel() {
    selectedRoleBreakdown = null;
    if (typeof renderRoleBreakdownPanel === 'function') {
        renderRoleBreakdownPanel(currentFilteredData);
    }
    if (activeChartFilter.type === 'role') {
        clearChartFilter(true);
    }
}

function switchRoleBreakdownMode(mode) {
    const nextMode = (mode === 'projectLevel') ? 'projectLevel' : 'trainingLevel';
    if (selectedRoleBreakdownMode === nextMode) return;
    selectedRoleBreakdownMode = nextMode;
    const tlSel = document.getElementById('trainingLevelFilter');
    const plSel = document.getElementById('projectLevelFilter');
    if (nextMode === 'trainingLevel') {
        if (plSel) plSel.value = '';
    } else {
        if (tlSel) tlSel.value = '';
    }
    if (typeof renderRoleBreakdownPanel === 'function') {
        renderRoleBreakdownPanel(currentFilteredData);
    }
    applyTableSearch();
}

function handleRoleBreakdownClick(tierKey) {
    const tlSel = document.getElementById('trainingLevelFilter');
    if (tlSel) tlSel.value = tierKey || '';
    const plSel = document.getElementById('projectLevelFilter');
    if (plSel) plSel.value = '';
    if (typeof renderRoleBreakdownPanel === 'function') {
        renderRoleBreakdownPanel(currentFilteredData);
    }
    applyTableSearch();
    scrollToFilteredProjectTable();
}

function handleRoleProjectBreakdownClick(projLevelKey) {
    const plSel = document.getElementById('projectLevelFilter');
    if (plSel) plSel.value = projLevelKey || '';
    const tlSel = document.getElementById('trainingLevelFilter');
    if (tlSel) tlSel.value = '';
    if (typeof renderRoleBreakdownPanel === 'function') {
        renderRoleBreakdownPanel(currentFilteredData);
    }
    applyTableSearch();
    scrollToFilteredProjectTable();
}

function switchTrainingLevelBreakdownMode(mode) {
    const nextMode = (mode === 'projectLevel') ? 'projectLevel' : 'role';
    if (selectedTrainingBreakdownMode === nextMode) return;
    selectedTrainingBreakdownMode = nextMode;
    if (nextMode === 'role') {
        const plSel = document.getElementById('projectLevelFilter');
        if (plSel) plSel.value = '';
    } else if (activeChartFilter.type === 'trainingLevelRole' && selectedTrainingLevelBreakdown) {
        activeChartFilter = { type: 'trainingLevel', label: selectedTrainingLevelBreakdown.levelKey };
        const btnClear = document.getElementById('btnClearChartFilter');
        if (btnClear) {
            btnClear.innerHTML = `❌ ยกเลิกตัวกรอง (${escapeHtml(selectedTrainingLevelBreakdown.title)} • ไม่รวมยกเลิก/ไม่ส่ง)`;
        }
    }
    if (typeof renderTrainingLevelBreakdownPanel === 'function') {
        renderTrainingLevelBreakdownPanel(currentFilteredData);
    }
    applyTableSearch();
}

function handleTrainingLevelCardClick(levelKey, title) {
    if (selectedTrainingLevelBreakdown && selectedTrainingLevelBreakdown.levelKey === levelKey) {
        closeTrainingLevelBreakdownPanel();
        return;
    }
    selectedRoleBreakdown = null;
    if (typeof renderRoleBreakdownPanel === 'function') {
        renderRoleBreakdownPanel(currentFilteredData);
    }
    selectedProjectLevelBreakdown = null;
    if (typeof renderProjectLevelBreakdownPanel === 'function') {
        renderProjectLevelBreakdownPanel(currentFilteredData);
    }
    selectedTrainingLevelBreakdown = { levelKey, title };
    const plSel = document.getElementById('projectLevelFilter');
    if (plSel) plSel.value = '';
    activeChartFilter = { type: 'trainingLevel', label: levelKey };
    const tlSel = document.getElementById('trainingLevelFilter');
    if (tlSel) tlSel.value = levelKey || '';
    const btnClear = document.getElementById('btnClearChartFilter');
    btnClear.innerHTML = `❌ ยกเลิกตัวกรอง (${escapeHtml(title)} • ไม่รวมยกเลิก/ไม่ส่ง)`;
    btnClear.classList.remove('hidden'); btnClear.classList.add('flex');
    renderTrainingLevelBreakdownPanel(currentFilteredData);
    applyTableSearch();
}

function handleTrainingLevelRoleBreakdownClick(roleKey, roleLabel) {
    if (!selectedTrainingLevelBreakdown) return;
    const { levelKey, title } = selectedTrainingLevelBreakdown;
    activeChartFilter = { type: 'trainingLevelRole', label: levelKey, roleKey, roleLabel };
    const tlSel = document.getElementById('trainingLevelFilter');
    if (tlSel) tlSel.value = levelKey || '';
    const btnClear = document.getElementById('btnClearChartFilter');
    btnClear.innerHTML = `❌ ยกเลิกตัวกรอง (${escapeHtml(title)} • ${escapeHtml(roleLabel)} • ไม่รวมยกเลิก/ไม่ส่ง)`;
    btnClear.classList.remove('hidden'); btnClear.classList.add('flex');
    if (typeof renderTrainingLevelBreakdownPanel === 'function') {
        renderTrainingLevelBreakdownPanel(currentFilteredData);
    }
    applyTableSearch();
    scrollToFilteredProjectTable();
}

function closeTrainingLevelBreakdownPanel() {
    selectedTrainingLevelBreakdown = null;
    if (typeof renderTrainingLevelBreakdownPanel === 'function') {
        renderTrainingLevelBreakdownPanel(currentFilteredData);
    }
    if (activeChartFilter.type === 'trainingLevel' || activeChartFilter.type === 'trainingLevelRole') {
        clearChartFilter(true);
    }
}

function handleTrainingLevelBreakdownClick(projLevelKey) {
    const plSel = document.getElementById('projectLevelFilter');
    if (plSel) plSel.value = projLevelKey || '';
    if (typeof renderTrainingLevelBreakdownPanel === 'function') {
        renderTrainingLevelBreakdownPanel(currentFilteredData);
    }
    applyTableSearch();
    scrollToFilteredProjectTable();
}

function switchProjectLevelBreakdownMode(mode) {
    const nextMode = (mode === 'role') ? 'role' : 'trainingLevel';
    if (selectedProjectBreakdownMode === nextMode) return;
    selectedProjectBreakdownMode = nextMode;
    if (nextMode === 'role') {
        const tlSel = document.getElementById('trainingLevelFilter');
        if (tlSel) tlSel.value = '';
    } else if (activeChartFilter.type === 'projectLevelRole' && selectedProjectLevelBreakdown) {
        activeChartFilter = { type: 'projectLevel', label: selectedProjectLevelBreakdown.projLevelKey };
        const btnClear = document.getElementById('btnClearChartFilter');
        if (btnClear) {
            btnClear.innerHTML = `❌ ยกเลิกตัวกรอง (${escapeHtml(selectedProjectLevelBreakdown.title)} • ไม่รวมยกเลิก/ไม่ส่ง)`;
        }
    }
    if (typeof renderProjectLevelBreakdownPanel === 'function') {
        renderProjectLevelBreakdownPanel(currentFilteredData);
    }
    applyTableSearch();
}

function handleProjectLevelCardClick(projLevelKey, title) {
    if (selectedProjectLevelBreakdown && selectedProjectLevelBreakdown.projLevelKey === projLevelKey) {
        closeProjectLevelBreakdownPanel();
        return;
    }
    selectedRoleBreakdown = null;
    if (typeof renderRoleBreakdownPanel === 'function') {
        renderRoleBreakdownPanel(currentFilteredData);
    }
    selectedTrainingLevelBreakdown = null;
    if (typeof renderTrainingLevelBreakdownPanel === 'function') {
        renderTrainingLevelBreakdownPanel(currentFilteredData);
    }
    selectedProjectLevelBreakdown = { projLevelKey, title };
    const tlSel = document.getElementById('trainingLevelFilter');
    if (tlSel) tlSel.value = '';
    activeChartFilter = { type: 'projectLevel', label: projLevelKey };
    const plSel = document.getElementById('projectLevelFilter');
    if (plSel) plSel.value = projLevelKey || '';
    const btnClear = document.getElementById('btnClearChartFilter');
    btnClear.innerHTML = `❌ ยกเลิกตัวกรอง (${escapeHtml(title)} • ไม่รวมยกเลิก/ไม่ส่ง)`;
    btnClear.classList.remove('hidden'); btnClear.classList.add('flex');
    if (typeof renderProjectLevelBreakdownPanel === 'function') {
        renderProjectLevelBreakdownPanel(currentFilteredData);
    }
    applyTableSearch();
}

function closeProjectLevelBreakdownPanel() {
    selectedProjectLevelBreakdown = null;
    if (typeof renderProjectLevelBreakdownPanel === 'function') {
        renderProjectLevelBreakdownPanel(currentFilteredData);
    }
    if (activeChartFilter.type === 'projectLevel' || activeChartFilter.type === 'projectLevelRole') {
        clearChartFilter(true);
    }
}

function handleProjectLevelBreakdownClick(tierKey) {
    const tlSel = document.getElementById('trainingLevelFilter');
    if (tlSel) tlSel.value = tierKey || '';
    if (typeof renderProjectLevelBreakdownPanel === 'function') {
        renderProjectLevelBreakdownPanel(currentFilteredData);
    }
    applyTableSearch();
    scrollToFilteredProjectTable();
}

function handleProjectLevelRoleBreakdownClick(roleKey, roleLabel) {
    if (!selectedProjectLevelBreakdown) return;
    const { projLevelKey, title } = selectedProjectLevelBreakdown;
    activeChartFilter = { type: 'projectLevelRole', label: projLevelKey, roleKey, roleLabel };
    const plSel = document.getElementById('projectLevelFilter');
    if (plSel) plSel.value = projLevelKey || '';
    const tlSel = document.getElementById('trainingLevelFilter');
    if (tlSel) tlSel.value = '';
    const btnClear = document.getElementById('btnClearChartFilter');
    btnClear.innerHTML = `❌ ยกเลิกตัวกรอง (${escapeHtml(title)} • ${escapeHtml(roleLabel)} • ไม่รวมยกเลิก/ไม่ส่ง)`;
    btnClear.classList.remove('hidden'); btnClear.classList.add('flex');
    if (typeof renderProjectLevelBreakdownPanel === 'function') {
        renderProjectLevelBreakdownPanel(currentFilteredData);
    }
    applyTableSearch();
    scrollToFilteredProjectTable();
}

function scrollToFilteredProjectTable() {
    const tableWrap = document.getElementById('view-section-table');
    if (tableWrap && tableWrap.parentElement) {
        tableWrap.parentElement.scrollIntoView({ behavior: 'smooth' });
    }
}

function clearChartFilter(applySearch = true) {
    const prevType = activeChartFilter.type;
    const prevLabel = activeChartFilter.label;
    activeChartFilter = { type: null, label: null };
    if (prevType === 'role') {
        selectedRoleBreakdown = null;
        if (typeof renderRoleBreakdownPanel === 'function') {
            renderRoleBreakdownPanel(currentFilteredData);
        }
    }
    if (prevType === 'trainingLevel' || prevType === 'trainingLevelRole') {
        selectedTrainingLevelBreakdown = null;
        if (typeof renderTrainingLevelBreakdownPanel === 'function') {
            renderTrainingLevelBreakdownPanel(currentFilteredData);
        }
    }
    if (prevType === 'projectLevel' || prevType === 'projectLevelRole') {
        selectedProjectLevelBreakdown = null;
        if (typeof renderProjectLevelBreakdownPanel === 'function') {
            renderProjectLevelBreakdownPanel(currentFilteredData);
        }
    }
    if (applySearch && (prevType === 'role' || prevType === 'trainingLevel' || prevType === 'trainingLevelRole' || prevType === 'projectLevelRole' || (prevType === 'alert' && prevLabel === 'unassigned_tier'))) {
        const tlSel = document.getElementById('trainingLevelFilter');
        if (tlSel) tlSel.value = '';
    }
    if (applySearch && (prevType === 'role' || prevType === 'projectLevel' || prevType === 'projectLevelRole')) {
        const plSel = document.getElementById('projectLevelFilter');
        if (plSel) plSel.value = '';
    }
    const btnClear = document.getElementById('btnClearChartFilter');
    btnClear.classList.remove('flex'); btnClear.classList.add('hidden');
    btnClear.innerHTML = '❌ ยกเลิกตัวกรอง';
    if (applySearch) applyTableSearch();
}

function onTrainingLevelFilterChange() {
    if (activeChartFilter.type === 'trainingLevel' || activeChartFilter.type === 'trainingLevelRole' || (activeChartFilter.type === 'alert' && activeChartFilter.label === 'unassigned_tier')) {
        clearChartFilter(false);
    }
    if (selectedRoleBreakdown && typeof renderRoleBreakdownPanel === 'function') {
        renderRoleBreakdownPanel(currentFilteredData);
    }
    if (selectedProjectLevelBreakdown && typeof renderProjectLevelBreakdownPanel === 'function') {
        renderProjectLevelBreakdownPanel(currentFilteredData);
    }
    applyTableSearch();
}

function onProjectLevelFilterChange() {
    if (activeChartFilter.type === 'projectLevel' || activeChartFilter.type === 'projectLevelRole') {
        clearChartFilter(false);
    }
    if (selectedRoleBreakdown && typeof renderRoleBreakdownPanel === 'function') {
        renderRoleBreakdownPanel(currentFilteredData);
    }
    if (selectedTrainingLevelBreakdown && typeof renderTrainingLevelBreakdownPanel === 'function') {
        renderTrainingLevelBreakdownPanel(currentFilteredData);
    }
    applyTableSearch();
}

function onOpStatusTableFilterChange() {
    if (activeChartFilter.type === 'operation' || (activeChartFilter.type === 'alert' && ['returned', 'overdue', 'done_unpaid'].includes(activeChartFilter.label))) {
        clearChartFilter(false);
    }
    applyTableSearch();
}

function onPayStatusTableFilterChange() {
    if (activeChartFilter.type === 'payment' || (activeChartFilter.type === 'alert' && activeChartFilter.label === 'done_unpaid')) {
        clearChartFilter(false);
    }
    applyTableSearch();
}

function resetAllTableFilters() {
    const plSel = document.getElementById('projectLevelFilter');
    const tlSel = document.getElementById('trainingLevelFilter');
    const opSel = document.getElementById('opStatusTableFilter');
    const paySel = document.getElementById('payStatusTableFilter');
    const searchEl = document.getElementById('searchInput');
    if (plSel) plSel.value = '';
    if (tlSel) tlSel.value = '';
    if (opSel) opSel.value = '';
    if (paySel) paySel.value = '';
    if (searchEl) searchEl.value = '';
    clearChartFilter(false);
    if (typeof selectSubCategoryOption === 'function') {
        selectSubCategoryOption('');
    } else {
        applyTableSearch();
    }
}

function updateTableLevelFilterCounts() {
    const list = Array.isArray(currentFilteredData) ? currentFilteredData : [];
    const tCounts = { L1: 0, L2: 0, L3: 0, 'อื่นๆ': 0, unassigned: 0 };
    const pCounts = { 'ระดับชาติ': 0, 'ระดับนานาชาติ': 0, 'อื่นๆ': 0, unspecified: 0 };

    list.forEach(item => {
        const tLv = getEffectiveTrainingLevel(item).level;
        if (Object.prototype.hasOwnProperty.call(tCounts, tLv)) tCounts[tLv]++;
        else tCounts.unassigned++;

        const pLv = getEffectiveProjectLevel(item).level;
        if (pLv === 'ระดับชาติ') pCounts['ระดับชาติ']++;
        else if (pLv === 'ระดับนานาชาติ') pCounts['ระดับนานาชาติ']++;
        else if (pLv === 'อื่นๆ') pCounts['อื่นๆ']++;
        else pCounts.unspecified++;
    });

    const tlSel = document.getElementById('trainingLevelFilter');
    if (tlSel) {
        const tlLabels = {
            '': `🎓 ทุกระดับหลักสูตร (${list.length})`,
            'L1': `🟢 L1 - ระดับพื้นฐาน (${tCounts.L1})`,
            'L2': `🟡 L2 - ระดับกลาง (${tCounts.L2})`,
            'L3': `🟣 L3 - ระดับสูง (${tCounts.L3})`,
            'อื่นๆ': `⚪ อื่นๆ / ผู้บริหาร (${tCounts['อื่นๆ']})`,
            'unassigned': `⚠️ รอระบุระดับ (${tCounts.unassigned})`
        };
        Array.from(tlSel.options).forEach(opt => {
            if (Object.prototype.hasOwnProperty.call(tlLabels, opt.value)) {
                opt.text = tlLabels[opt.value];
            }
        });
    }

    const plSel = document.getElementById('projectLevelFilter');
    if (plSel) {
        const plLabels = {
            '': `🌐 ทุกระดับโครงการ (${list.length})`,
            'ระดับชาติ': `🇹🇭 ระดับชาติ (${pCounts['ระดับชาติ']})`,
            'ระดับนานาชาติ': `🌍 ระดับนานาชาติ (${pCounts['ระดับนานาชาติ']})`,
            'อื่นๆ': `⚪ อื่นๆ (${pCounts['อื่นๆ']})`,
            'unspecified': `📌 ไม่ระบุระดับโครงการ (${pCounts.unspecified})`
        };
        Array.from(plSel.options).forEach(opt => {
            if (Object.prototype.hasOwnProperty.call(plLabels, opt.value)) {
                opt.text = plLabels[opt.value];
            }
        });
    }
}

function updateTableFilterStatusStrip() {
    const strip = document.getElementById('tableFilterStatusStrip');
    if (!strip) return;

    const selectedSub = (document.getElementById('subCategoryFilter') || {}).value || '';
    const selectedProjectLevel = (document.getElementById('projectLevelFilter') || {}).value || '';
    const selectedTrainingLevel = (document.getElementById('trainingLevelFilter') || {}).value || '';
    const selectedOpStatus = (document.getElementById('opStatusTableFilter') || {}).value || '';
    const selectedPayStatus = (document.getElementById('payStatusTableFilter') || {}).value || '';
    const keyword = String((document.getElementById('searchInput') || {}).value || '').trim();
    const hasChart = Boolean(activeChartFilter && activeChartFilter.type);

    const hasAnyTableFilter = Boolean(
        selectedSub || selectedProjectLevel || selectedTrainingLevel ||
        selectedOpStatus || selectedPayStatus || keyword || hasChart
    );

    if (!hasAnyTableFilter) {
        strip.classList.add('hidden');
        strip.innerHTML = '';
        return;
    }

    const totalScoped = (Array.isArray(currentFilteredData) ? currentFilteredData : []).length;
    const filteredList = Array.isArray(finalDataForTable) ? finalDataForTable : [];
    const inactiveInFiltered = filteredList.filter(i => isInactiveOp(i.Operation_Status)).length;
    const activeInFiltered = filteredList.length - inactiveInFiltered;

    const chips = [];
    if (selectedProjectLevel) {
        const pLabel = selectedProjectLevel === 'unspecified'
            ? 'ไม่ระบุระดับโครงการ'
            : selectedProjectLevel === 'อื่นๆ'
                ? 'ระดับโครงการ: อื่นๆ'
                : selectedProjectLevel;
        chips.push(`<span class="px-2 py-0.5 rounded-full bg-sky-100 text-sky-800 font-semibold">${escapeHtml(pLabel)}</span>`);
    }
    if (selectedTrainingLevel) {
        chips.push(`<span class="px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-800 font-semibold">${escapeHtml(getTrainingLevelDisplayLabel(selectedTrainingLevel))}</span>`);
    }
    if (activeChartFilter.type === 'role' && activeChartFilter.roleTitle) {
        chips.push(`<span class="px-2 py-0.5 rounded-full bg-purple-100 text-purple-800 font-semibold">${escapeHtml(activeChartFilter.roleTitle)}</span>`);
    }
    if (activeChartFilter.type === 'trainingLevelRole' && activeChartFilter.roleLabel) {
        chips.push(`<span class="px-2 py-0.5 rounded-full bg-purple-100 text-purple-800 font-semibold">${escapeHtml(activeChartFilter.roleLabel)}</span>`);
    }
    if (activeChartFilter.type === 'projectLevelRole' && activeChartFilter.roleLabel) {
        chips.push(`<span class="px-2 py-0.5 rounded-full bg-purple-100 text-purple-800 font-semibold">${escapeHtml(activeChartFilter.roleLabel)}</span>`);
    }
    if (selectedOpStatus) chips.push(`<span class="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 font-semibold">${escapeHtml(selectedOpStatus)}</span>`);
    if (selectedPayStatus) chips.push(`<span class="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 font-semibold">${escapeHtml(selectedPayStatus)}</span>`);
    if (keyword) chips.push(`<span class="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 font-semibold">คำค้น: "${escapeHtml(keyword)}"</span>`);

    let scopeNote = '';
    if (activeChartFilter.type === 'role' || activeChartFilter.type === 'trainingLevel' || activeChartFilter.type === 'trainingLevelRole' || activeChartFilter.type === 'projectLevel' || activeChartFilter.type === 'projectLevelRole') {
        scopeNote = `<span class="text-indigo-700 font-medium">• มุมมองการ์ด (ไม่รวมยกเลิก/ไม่ส่งจัดอบรม)</span>`;
    } else if (inactiveInFiltered > 0) {
        scopeNote = `<span class="text-slate-600">(ดำเนินงานปกติ <b>${activeInFiltered.toLocaleString()}</b> • ยกเลิก/ไม่ส่ง <b>${inactiveInFiltered.toLocaleString()}</b> — การ์ดสรุปด้านบนไม่นับรายการยกเลิก/ไม่ส่ง)</span>`;
    }

    strip.innerHTML = `
        <div class="flex flex-wrap items-center gap-1.5">
            <span>🔍 พบ <b class="text-blue-900">${filteredList.length.toLocaleString()}</b> / ${totalScoped.toLocaleString()} โครงการ</span>
            ${chips.join('')}
            ${scopeNote}
        </div>
        <button type="button" onclick="resetAllTableFilters()" class="px-2.5 py-1 rounded-lg bg-white hover:bg-rose-50 text-rose-700 border border-rose-200 font-bold transition whitespace-nowrap">🔄 ล้างตัวกรองตารางทั้งหมด</button>
    `;
    strip.classList.remove('hidden');
}

function updateDashboardCardsAndCharts(data) {
    updateExecutiveKpiAndAlerts(data);
    const categoryFilter = document.getElementById('globalFilterCategory').value;
    const coordFilter = (document.getElementById('globalFilterCoordinator') || {}).value || '';
    const satSection = document.getElementById('cards-sat-section'); const assocSection = document.getElementById('cards-assoc-section');
    let satData = (categoryFilter === '' && !coordFilter) ? data.filter(i => (i.Main_Category || '').includes('การกีฬา')) : categoryFilter === 'กกท.' ? data : [];
    let assocData = (categoryFilter === '' || coordFilter) ? data.filter(i => (i.Main_Category || '').includes('สมาคมกีฬา')) : categoryFilter === 'สมาคมกีฬา' ? data : [];
    
    (categoryFilter === 'สมาคมกีฬา' || Boolean(coordFilter)) ? satSection.classList.add('hidden') : satSection.classList.remove('hidden');
    categoryFilter === 'กกท.' ? assocSection.classList.add('hidden') : assocSection.classList.remove('hidden');

    function updateCardSet(prefix, dataset) {
        const activeBudgetList = dataset.filter(i => !isNotSubmittedOp(i.Operation_Status));
        let app = activeBudgetList.reduce((sum, i) => sum + parseSafeNumber(i.Approved_Budget), 0); let used = activeBudgetList.reduce((sum, i) => sum + parseSafeNumber(i.Used_Budget), 0);
        let target = activeBudgetList.reduce((sum, i) => sum + parseSafeNumber(i.Target_People), 0); let passed = activeBudgetList.reduce((sum, i) => sum + parseSafeNumber(i.Passed_People), 0);
        document.getElementById(`card-${prefix}-approved`).innerText = app.toLocaleString() + ' บาท'; document.getElementById(`card-${prefix}-used`).innerText = used.toLocaleString() + ' บาท';
        document.getElementById(`card-${prefix}-remaining`).innerText = (app - used).toLocaleString() + ' บาท'; document.getElementById(`card-${prefix}-remaining`).className = (app - used) < 0 ? "text-2xl font-bold text-red-600 mt-1" : "text-2xl font-bold text-blue-600 mt-1";
        document.getElementById(`card-${prefix}-participants`).innerHTML = `${passed.toLocaleString()} <span class="text-lg text-gray-400 font-medium">/ ${target.toLocaleString()} คน</span>`;
    }
    updateCardSet('sat', satData); updateCardSet('assoc', assocData);
    updatePersonnelRoleSummary(data);
    updateTrainingLevelSummary(data);
    updateProjectLevelSummary(data);
    renderCharts(data);
}

function filterTableDataset() {
    const keyword = document.getElementById('searchInput').value.toLowerCase();
    const selectedSub = (document.getElementById('subCategoryFilter') || {}).value || '';
    const selectedProjectLevel = (document.getElementById('projectLevelFilter') || {}).value || '';
    const selectedTrainingLevel = (document.getElementById('trainingLevelFilter') || {}).value || '';
    const selectedOpStatus = (document.getElementById('opStatusTableFilter') || {}).value || '';
    const selectedPayStatus = (document.getElementById('payStatusTableFilter') || {}).value || '';
    const categoryFilter = document.getElementById('globalFilterCategory').value;
    const isSatMode = (categoryFilter === 'กกท.');
    const todayIso = getLocalTodayIso();

    finalDataForTable = currentFilteredData.filter(item => {
        const effLevel = getEffectiveTrainingLevel(item).level;
        const effLabel = getTrainingLevelDisplayLabel(effLevel);
        const effProjLevel = getEffectiveProjectLevel(item).level;
        const matchKeyword = [item.ID, item.Main_Category, item.Sub_Category, item.Project_Level, effProjLevel, item.Training_Level, effLabel, item.Project_Activity, item.Project_Name, item.Location].some(val => String(val || '').toLowerCase().includes(keyword));
        let matchSubCategory = true;
        if (selectedSub) {
            const catMatch = isSatMode
                ? (item.Main_Category || '').includes('การกีฬา')
                : (item.Main_Category || '').includes('สมาคมกีฬา');
            matchSubCategory = catMatch && (String(item.Sub_Category || '').trim() === selectedSub);
        }

        const matchProjectLevel = !selectedProjectLevel || (selectedProjectLevel === 'unspecified' ? !effProjLevel : effProjLevel === selectedProjectLevel);
        const matchTrainingLevel = !selectedTrainingLevel || (effLevel === selectedTrainingLevel);
        const normOp = normalizeOperationStatus(item.Operation_Status, item.Main_Category);
        const matchOpStatus = !selectedOpStatus || normOp === selectedOpStatus || String(item.Operation_Status || '').trim() === selectedOpStatus;
        const matchPayStatus = !selectedPayStatus || String(item.Payment_Status || '').trim() === selectedPayStatus;

        let matchChart = true;
        if (activeChartFilter.type === 'operation') {
            if (activeChartFilter.label === 'ดำเนินงานเสร็จสิ้น') {
                matchChart = (item.Operation_Status === 'ดำเนินงานเสร็จสิ้น');
            } else if (activeChartFilter.label === 'ยกเลิก') {
                matchChart = (item.Operation_Status === 'ยกเลิก');
            } else if (activeChartFilter.label === NOT_SUBMITTED_OP_STATUS) {
                matchChart = isNotSubmittedOp(item.Operation_Status);
            } else {
                matchChart = (item.Operation_Status !== 'ดำเนินงานเสร็จสิ้น' && !isInactiveOp(item.Operation_Status));
            }
        } else if (activeChartFilter.type === 'payment') {
            if (activeChartFilter.label === 'รอเบิกจ่าย') {
                matchChart = isWaitingPayStatus(item.Payment_Status);
            } else {
                matchChart = (item.Payment_Status === activeChartFilter.label);
            }
        } else if (activeChartFilter.type === 'role') {
            matchChart = (item.Main_Category || '').includes('สมาคมกีฬา') && !isInactiveOp(item.Operation_Status) && (classifyPersonnelCategory(item) === activeChartFilter.label);
        } else if (activeChartFilter.type === 'trainingLevel') {
            matchChart = !isInactiveOp(item.Operation_Status) && (effLevel === activeChartFilter.label);
        } else if (activeChartFilter.type === 'trainingLevelRole') {
            matchChart = !isInactiveOp(item.Operation_Status) && (effLevel === activeChartFilter.label) && (getEffectiveRoleKeyForBreakdown(item) === activeChartFilter.roleKey);
        } else if (activeChartFilter.type === 'projectLevel') {
            const cardProjMatch = (activeChartFilter.label === 'unspecified') ? !effProjLevel : (effProjLevel === activeChartFilter.label);
            matchChart = !isInactiveOp(item.Operation_Status) && cardProjMatch;
        } else if (activeChartFilter.type === 'projectLevelRole') {
            const cardProjMatch = (activeChartFilter.label === 'unspecified') ? !effProjLevel : (effProjLevel === activeChartFilter.label);
            matchChart = !isInactiveOp(item.Operation_Status) && cardProjMatch && (getEffectiveRoleKeyForBreakdown(item) === activeChartFilter.roleKey);
        } else if (activeChartFilter.type === 'alert') {
            const op = String(item.Operation_Status || '').trim();
            const pay = String(item.Payment_Status || '').trim();
            const endStr = formatDateForInput(item.End_Date);
            if (activeChartFilter.label === 'returned') {
                matchChart = op === 'ส่งกลับเพื่อปรับปรุง (โดยผจก.)';
            } else if (activeChartFilter.label === 'overdue') {
                matchChart = op !== 'ดำเนินงานเสร็จสิ้น' && !isInactiveOp(op) && Boolean(endStr && endStr < todayIso);
            } else if (activeChartFilter.label === 'done_unpaid') {
                matchChart = op === 'ดำเนินงานเสร็จสิ้น' && isWaitingPayStatus(pay);
            } else if (activeChartFilter.label === 'missing_roster') {
                matchChart = typeof isProjectMissingRoster === 'function'
                    ? isProjectMissingRoster(item, typeof traineeCountsMap !== 'undefined' ? traineeCountsMap : {})
                    : false;
            } else if (activeChartFilter.label === 'unassigned_tier') {
                matchChart = !isInactiveOp(op) && effLevel === 'unassigned';
            }
        }
        return matchKeyword && matchSubCategory && matchProjectLevel && matchTrainingLevel && matchOpStatus && matchPayStatus && matchChart;
    });

    if (tableSort.key) {
        const factor = tableSort.dir === 'asc' ? 1 : -1;
        finalDataForTable.sort((a, b) => {
            if (tableSort.key === 'Approved_Budget' || tableSort.key === 'Target_People') {
                return (parseSafeNumber(a[tableSort.key]) - parseSafeNumber(b[tableSort.key])) * factor;
            }
            if (tableSort.key === 'Start_Date') {
                const da = formatDateForInput(a.Start_Date) || '9999-99-99';
                const db = formatDateForInput(b.Start_Date) || '9999-99-99';
                return da.localeCompare(db) * factor;
            }
            const sa = String(a[tableSort.key] || '');
            const sb = String(b[tableSort.key] || '');
            return sa.localeCompare(sb, 'th') * factor;
        });
    }

    if (typeof pruneBulkSelectionToDataset === 'function') {
        pruneBulkSelectionToDataset(finalDataForTable);
    }
}

function applyTableSearch() {
    filterTableDataset();
    updateSubCategorySummaryBar();
    if (typeof updateTableFilterStatusStrip === 'function') updateTableFilterStatusStrip();
    currentPage = 1; renderPaginatedView();
}

function renderPaginatedView() {
    const totalPages = Math.max(Math.ceil(finalDataForTable.length / itemsPerPage), 1);
    if (currentPage > totalPages) currentPage = totalPages; if (currentPage < 1) currentPage = 1;
    const startIndex = (currentPage - 1) * itemsPerPage; const pagedData = finalDataForTable.slice(startIndex, startIndex + itemsPerPage);
    renderTimeline(pagedData); currentDataView === 'table' ? renderTable(pagedData) : renderKanban(finalDataForTable);
    renderPaginationControls(finalDataForTable.length, totalPages, startIndex, pagedData.length);
}

function renderKanban(data) {
    const cols = { prog: document.getElementById('kanban-col-prog'), done: document.getElementById('kanban-col-done'), cancel: document.getElementById('kanban-col-cancel') };
    cols.prog.innerHTML = ''; cols.done.innerHTML = ''; cols.cancel.innerHTML = ''; let counts = { prog: 0, done: 0, cancel: 0 };
    if(data.length === 0) { const msg = `<div class="text-center text-sm text-gray-400 p-4">ไม่มีโครงการในหมวดหมู่นี้</div>`; cols.prog.innerHTML = msg; cols.done.innerHTML = msg; cols.cancel.innerHTML = msg; document.getElementById('kanban-count-prog').innerText = 0; document.getElementById('kanban-count-done').innerText = 0; document.getElementById('kanban-count-cancel').innerText = 0; return; }
    data.forEach(item => {
        let status = item.Operation_Status || ''; let amt = parseSafeNumber(item.Approved_Budget); let title = item.Sub_Category || 'ไม่ระบุ';
        let activityName = (item.Project_Activity && item.Project_Activity !== '-' ? item.Project_Activity : '') + (item.Project_Name && item.Project_Name !== '-' ? ` (${item.Project_Name})` : ''); activityName = activityName || '-';
        let payClass = getPaymentBadgeClass(item.Payment_Status);
        let opClass = getOperationBadgeClass(item.Operation_Status);
        let safeId = escapeJsString(item.ID);
        let fyBadge = getFiscalYearBadgeHtml(item);
        let levelBadge = getProjectLevelBadgeHtml(item);
        let trainingBadge = getTrainingLevelBadgeHtml(item);
        let canEditCard = canUserEditItem(item);
        let adminEditFooter = `
            <div class="mt-1 flex gap-1.5 no-print">
                <button type="button" onclick="openProjectDetailModal('${safeId}')" class="${canEditCard ? 'flex-1' : 'w-full'} bg-gray-50 hover:bg-gray-100 text-gray-700 border border-gray-200 text-xs font-semibold py-1.5 rounded-md transition flex items-center justify-center gap-1">👁️ ดู</button>
                ${canEditCard ? `<button type="button" onclick="openEditModal('${safeId}')" class="flex-1 bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 text-xs font-semibold py-1.5 rounded-md transition flex items-center justify-center gap-1">✏️ แก้ไข</button><button type="button" onclick="openDeleteProjectModal('${safeId}')" class="px-2.5 bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 text-xs font-semibold py-1.5 rounded-md transition flex items-center justify-center gap-1">🗑️ ลบ</button>` : ''}
            </div>`;

        let cardHtml = `<div class="kanban-card bg-white p-3 rounded-lg shadow-sm border border-gray-100 flex flex-col gap-2">
            <div class="flex justify-between items-start gap-2">
                <div class="flex items-center gap-1.5 flex-wrap">
                    <button type="button" onclick="openProjectDetailModal('${safeId}')" class="text-xs font-mono font-bold text-blue-700 hover:underline bg-blue-50 px-2 py-0.5 rounded">${escapeHtml(item.ID || '')}</button>
                    ${fyBadge}${levelBadge}${trainingBadge}
                </div>
                <span class="text-[10px] text-gray-400 whitespace-nowrap">${escapeHtml(item.Start_Date && item.Start_Date !== '-' ? formatIsoToThaiShort(item.Start_Date) : 'ไม่ระบุวัน')}</span>
            </div>
            <div>
                <div class="font-bold text-sm text-gray-800 line-clamp-2" title="${escapeHtml(title)}">${escapeHtml(title)}</div>
                <div class="text-xs text-gray-500 line-clamp-1" title="${escapeHtml(activityName)}">${escapeHtml(activityName)}</div>
            </div>
            <div>
                <span class="inline-block px-2 py-0.5 text-[10px] rounded-full ${opClass}">${escapeHtml(item.Operation_Status || '-')}</span>
            </div>
            <div class="mt-1 flex justify-between items-center border-t border-gray-50 pt-2 gap-2">
                <span class="px-2 py-0.5 text-[10px] rounded-full ${payClass}">${escapeHtml(item.Payment_Status || '-')}</span>
                <div class="font-bold text-sm text-gray-800 whitespace-nowrap">${amt.toLocaleString()} ฿</div>
            </div>
            ${adminEditFooter}
        </div>`;
        if (status === 'ดำเนินงานเสร็จสิ้น') { cols.done.innerHTML += cardHtml; counts.done++; } else if (isInactiveOp(status)) { cols.cancel.innerHTML += cardHtml; counts.cancel++; } else { cols.prog.innerHTML += cardHtml; counts.prog++; }
    });
    document.getElementById('kanban-count-prog').innerText = counts.prog; document.getElementById('kanban-count-done').innerText = counts.done; document.getElementById('kanban-count-cancel').innerText = counts.cancel;
}

function changePage(direction) { currentPage += direction; renderPaginatedView(); }

function renderPaginationControls(total, totalPages, startIndex, pageItemCount) {
    const textInfo = total === 0 ? `แสดงรายการที่ 0 - 0 จากทั้งหมด 0 โครงการ` : `แสดงรายการที่ ${startIndex + 1} - ${startIndex + pageItemCount} จากทั้งหมด ${total} โครงการ`;
    const textPage = `หน้า ${currentPage}/${totalPages}`; const isPrevDisabled = currentPage === 1; const isNextDisabled = currentPage === totalPages || total === 0;
    ['timeline', 'table'].forEach(type => {
        document.getElementById(`${type}-pagination-info`).innerText = textInfo; document.getElementById(`${type}-page-num`).innerText = textPage;
        document.getElementById(`btn-prev-${type}`).disabled = isPrevDisabled; document.getElementById(`btn-next-${type}`).disabled = isNextDisabled;
    });
}

// วาด Timeline ตามปีงบประมาณไทย (ต.ค. = 0 ถึง ก.ย. = 11)
function renderTimeline(data) {
    const tbody = document.getElementById('timelineBody'); let html = '';
    if(data.length === 0) { tbody.innerHTML = `<tr><td colspan="13" class="p-4 text-center text-gray-400">ไม่พบข้อมูลที่ตรงกับเงื่อนไข</td></tr>`; return; }
    data.forEach(item => {
        let start = parseDateSafe(item.Start_Date);
        let end = parseDateSafe(item.End_Date);
        let hasValidDate = Boolean(start && end);
        let invalidOrder = false;
        let startFiscal = -1; let endFiscal = -1; let spanMonths = 0;

        if (hasValidDate) {
            if (end < start) {
                hasValidDate = false;
                invalidOrder = true;
            } else {
                startFiscal = getFiscalMonthIndex(start.getMonth());
                endFiscal = getFiscalMonthIndex(end.getMonth());
                spanMonths = (end.getFullYear() - start.getFullYear()) * 12 + (end.getMonth() - start.getMonth());
            }
        }

        let name = (item.Project_Activity && item.Project_Activity !== '-' ? item.Project_Activity : (item.Sub_Category || 'ไม่ระบุ')) + (item.Project_Name && item.Project_Name !== '-' ? ` (${item.Project_Name})` : '');
        let barClass = 'gantt-bar' + (item.Operation_Status === 'ดำเนินงานเสร็จสิ้น' ? ' done' : item.Operation_Status === 'ยกเลิก' ? ' cancel' : isNotSubmittedOp(item.Operation_Status) ? ' notsubmitted' : '');
        let fyBadge = getFiscalYearBadgeHtml(item);

        html += `<tr><td class="p-2 border-r border-b text-gray-700 truncate max-w-[250px]" title="${escapeHtml(name)}"><div class="font-medium truncate">${escapeHtml(name)}</div><div class="flex items-center gap-1.5 mt-0.5"><span class="text-[10px] text-gray-400 font-mono">${escapeHtml(item.ID || '')}</span>${fyBadge}</div></td>`;
        if (hasValidDate) {
            let isFullYear = spanMonths >= 11;
            let isCrossFiscal = startFiscal > endFiscal;
            for(let i = 0; i < 12; i++) {
                let isActive = isFullYear ? true : (isCrossFiscal ? (i >= startFiscal || i <= endFiscal) : (i >= startFiscal && i <= endFiscal));
                let isStart = !isFullYear && (i === startFiscal);
                let isEnd = !isFullYear && (i === endFiscal);
                html += `<td class="border-r border-b gantt-cell p-0 h-10 border-gray-100">${isActive ? `<div class="${barClass}${isStart?' start':''}${isEnd?' end':''}"></div>` : ''}</td>`;
            }
        } else {
            const warnMsg = invalidOrder
                ? '⚠️ วันที่สิ้นสุดอยู่ก่อนวันที่เริ่มต้น'
                : '⚠️ ไม่สามารถวาดกราฟได้ (ไม่มีข้อมูลวันที่ หรือรูปแบบผิด)';
            html += `<td colspan="12" class="border-b text-center text-xs text-red-500 bg-red-50/50 font-medium tracking-wide">${warnMsg}</td>`;
        }
        html += `</tr>`;
    });
    tbody.innerHTML = html;
}

function renderTable(data) {
    const showAct = document.getElementById('globalFilterCategory').value !== 'กกท.'; 
    const showBulkCol = typeof canUseBulkUpdate === 'function' && canUseBulkUpdate();
    document.getElementById('th-activity').classList.toggle('hidden', !showAct);
    document.getElementById('th-bulk-select')?.classList.toggle('hidden', !showBulkCol);
    const tbody = document.getElementById('dataTableBody');
    const mobileEl = document.getElementById('mobileDataCards');
    
    if(data.length === 0) { 
        tbody.innerHTML = `<tr><td colspan="${(showAct ? 9 : 8) + (showBulkCol ? 1 : 0)}" class="p-4 text-center text-gray-400">ไม่พบข้อมูลที่ตรงกับเงื่อนไข</td></tr>`; 
        if (mobileEl) mobileEl.innerHTML = `<div class="p-6 text-center text-sm text-gray-400 bg-white rounded-xl border border-gray-200">ไม่พบข้อมูลที่ตรงกับเงื่อนไข</div>`;
        if (typeof syncBulkSelectionUI === 'function') syncBulkSelectionUI([]);
        return; 
    }

    const mobileCardsHtml = [];
    tbody.innerHTML = data.map(item => {
        let app = parseSafeNumber(item.Approved_Budget); let used = parseSafeNumber(item.Used_Budget); let remaining = app - used;
        let targetP = parseSafeNumber(item.Target_People); let passedP = parseSafeNumber(item.Passed_People);
        let opClass = getOperationBadgeClass(item.Operation_Status);
        let payClass = getPaymentBadgeClass(item.Payment_Status);
        let safeId = escapeJsString(item.ID);
        let isAssoc = (item.Main_Category || '').includes('สมาคมกีฬา');
        let fyBadge = getFiscalYearBadgeHtml(item);
        let levelBadge = getProjectLevelBadgeHtml(item);
        let trainingBadge = getTrainingLevelBadgeHtml(item);
        let trainingControlHtml = trainingBadge;
        const canEditRow = canUserEditItem(item);

        if (canEditRow) {
            const effTrain = getEffectiveTrainingLevel(item);
            const trainOpts = ['L1', 'L2', 'L3', 'อื่นๆ'].map(lv =>
                `<option class="bg-white text-gray-800" value="${lv}" ${effTrain.source === 'manual' && effTrain.level === lv ? 'selected' : ''}>${getTrainingLevelDisplayLabel(lv)}</option>`
            ).join('');
            const autoOrWarnOpt = effTrain.source === 'auto'
                ? `<option class="bg-white text-emerald-700" value="" selected>✨ ${effTrain.level} (อัตโนมัติ)</option>`
                : effTrain.source === 'none'
                    ? `<option class="bg-white text-rose-700 font-bold" value="" selected>⚠️ รอระบุระดับ</option>`
                    : '';
            const trainSelectCls = effTrain.level === 'unassigned'
                ? 'bg-rose-50 text-rose-700 border-rose-300'
                : 'bg-slate-50 text-slate-700 border-slate-200';
            trainingControlHtml = `<select onchange="updateTrainingLevel('${safeId}', this.value)" title="เลือกระดับหลักสูตรเพื่อบันทึกลงระบบ" class="mt-1.5 block text-[11px] font-sans font-semibold rounded border px-1.5 py-0.5 cursor-pointer outline-none focus:ring-1 focus:ring-blue-400 no-print ${trainSelectCls}">${autoOrWarnOpt}${trainOpts}</select>`;
        }

        const loggedInUser = isLoggedIn();
        const trCountObj = (loggedInUser && typeof traineeCountsMap !== 'undefined' && traineeCountsMap) ? traineeCountsMap[item.ID] : null;
        const trCountBadge = trCountObj && trCountObj.total > 0 ? ` (${trCountObj.total})` : '';
        let actionBtnsHtml = `<div class="mt-2 flex items-center gap-1 flex-wrap no-print">
            <button type="button" onclick="openProjectDetailModal('${safeId}')" class="inline-flex items-center gap-1 px-2 py-1 bg-gray-50 hover:bg-gray-100 text-gray-700 border border-gray-200 rounded-md text-[11px] font-sans font-semibold transition shadow-xs">👁️ ดู</button>
            ${loggedInUser ? `<button type="button" onclick="openTraineesModal('${safeId}')" title="จัดการรายชื่อผู้ผ่านการอบรม" class="inline-flex items-center gap-1 px-2 py-1 bg-teal-50 hover:bg-teal-100 text-teal-700 border border-teal-200 rounded-md text-[11px] font-sans font-semibold transition shadow-xs">👥 รายชื่อ${trCountBadge}</button>` : ''}
            ${canEditRow ? `<button type="button" onclick="openEditModal('${safeId}')" class="inline-flex items-center gap-1 px-2 py-1 bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 rounded-md text-[11px] font-sans font-semibold transition shadow-xs">✏️ แก้ไข</button><button type="button" onclick="duplicateProject('${safeId}')" title="คัดลอกไปสร้างโครงการใหม่" class="inline-flex items-center gap-1 px-2 py-1 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 rounded-md text-[11px] font-sans font-semibold transition shadow-xs">📋 คัดลอก</button><button type="button" onclick="openDeleteProjectModal('${safeId}')" class="inline-flex items-center gap-1 px-2 py-1 bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 rounded-md text-[11px] font-sans font-semibold transition shadow-xs">🗑️ ลบ</button>` : ''}
        </div>`;

        let operationCellHtml = '';
        let paymentCellHtml = '';

        if (canEditRow) {
            const normalizedOp = normalizeOperationStatus(item.Operation_Status, item.Main_Category);
            const normalizedPay = resolvePaymentForOpChange(normalizedOp, item.Payment_Status, isAssoc);
            const allowedPayList = getAllowedPaymentStatuses(normalizedOp, isAssoc);
            const isPayLocked = allowedPayList.length <= 1;
            const opOpts = buildOpStatusOptionsHtml(isAssoc, normalizedOp, true);
            operationCellHtml = `<select onchange="updateOperationStatus('${safeId}', this.value)" title="${escapeHtml(normalizedOp)}" class="admin-inline-select text-xs font-medium rounded-full cursor-pointer border-0 outline-none shadow-sm hover:shadow transition-all focus:ring-2 focus:ring-blue-400 ${opClass}" style="min-width: 185px; max-width: 240px; padding-top: 4px; padding-bottom: 4px;">${opOpts}</select>`;

            const payOpts = buildPayStatusOptionsHtml(normalizedOp, isAssoc, normalizedPay, true);
            const payLockAttr = isPayLocked ? `disabled title="${normalizedOp === NOT_SUBMITTED_OP_STATUS ? 'ล็อกอัตโนมัติ: รายการไม่ส่งจัดอบรมไม่มีการเบิกจ่าย' : normalizedOp === 'ยกเลิก' ? 'ล็อกอัตโนมัติ: รายการยกเลิกต้องส่งเงินคืน' : 'ล็อกอัตโนมัติ: ต้องผ่าน MOU ก่อนจึงเบิกจ่ายได้'}"` : `title="${escapeHtml(normalizedPay)}"`;
            paymentCellHtml = `<select onchange="updatePaymentStatus('${safeId}', this.value)" ${payLockAttr} class="admin-inline-select text-xs font-medium rounded-full ${isPayLocked ? 'cursor-not-allowed opacity-85' : 'cursor-pointer'} border-0 outline-none shadow-sm hover:shadow transition-all focus:ring-2 focus:ring-blue-400 ${payClass}" style="min-width: 165px; padding-top: 4px; padding-bottom: 4px;">${payOpts}</select>`;
        } else {
            operationCellHtml = `<span title="${escapeHtml(item.Operation_Status || '-')}" class="inline-block px-2 py-1 text-xs rounded-full ${opClass}">${escapeHtml(item.Operation_Status || '-')}</span>`;
            paymentCellHtml = `<span class="inline-block px-2 py-1 text-xs rounded-full ${payClass}">${escapeHtml(item.Payment_Status || '-')}</span>`;
        }

        const coordTag = getProjectCoordinatorTagInfo(item);
        const updatedByHtml = isLoggedIn()
            ? `<div class="text-[10px] ${coordTag.cls} font-sans font-medium mt-1 truncate max-w-[165px]" title="${escapeHtml(coordTag.title)}">${escapeHtml(coordTag.text)}</div>`
            : '';

        let mobileStatusBlockHtml = '';
        if (canEditRow) {
            const mNormOp = normalizeOperationStatus(item.Operation_Status, item.Main_Category);
            const mNormPay = resolvePaymentForOpChange(mNormOp, item.Payment_Status, isAssoc);
            const mAllowedPays = getAllowedPaymentStatuses(mNormOp, isAssoc);
            const mPayLocked = mAllowedPays.length <= 1;
            const mOpOpts = buildOpStatusOptionsHtml(isAssoc, mNormOp, true);
            const mPayOpts = buildPayStatusOptionsHtml(mNormOp, isAssoc, mNormPay, true);
            const mPayLabel = mPayLocked ? 'สถานะการเบิกจ่าย (ผูกอัตโนมัติตามสถานะงาน)' : 'สถานะการเบิกจ่าย (แตะเพื่อเปลี่ยน)';
            mobileStatusBlockHtml = `<div class="space-y-2 pt-1 no-print">
                <div>
                    <div class="text-[10px] font-semibold text-gray-500 mb-0.5">สถานะการดำเนินงาน (แตะเพื่อเปลี่ยน)</div>
                    <select onchange="updateOperationStatus('${safeId}', this.value)" class="w-full min-h-[42px] rounded-xl border border-gray-200 px-3 py-2 text-xs font-semibold shadow-xs outline-none focus:ring-2 focus:ring-blue-400 ${opClass}">${mOpOpts}</select>
                </div>
                <div>
                    <div class="text-[10px] font-semibold text-gray-500 mb-0.5">${mPayLabel}</div>
                    <select onchange="updatePaymentStatus('${safeId}', this.value)" ${mPayLocked ? 'disabled' : ''} class="w-full min-h-[42px] rounded-xl border border-gray-200 px-3 py-2 text-xs font-semibold shadow-xs outline-none focus:ring-2 focus:ring-blue-400 ${mPayLocked ? 'opacity-80 cursor-not-allowed' : ''} ${payClass}">${mPayOpts}</select>
                </div>
            </div>`;
        } else {
            mobileStatusBlockHtml = `<div class="flex flex-wrap gap-1.5">
                <span class="px-2.5 py-1 text-[11px] rounded-full ${opClass}">${escapeHtml(item.Operation_Status || '-')}</span>
                <span class="px-2.5 py-1 text-[11px] rounded-full ${payClass}">${escapeHtml(item.Payment_Status || '-')}</span>
            </div>`;
        }

        mobileCardsHtml.push(`<div class="bg-white rounded-2xl border border-gray-200 p-3.5 shadow-sm space-y-2.5">
            <div class="flex justify-between items-start gap-2">
                <div class="flex items-center gap-1.5 flex-wrap">
                    <button type="button" onclick="openProjectDetailModal('${safeId}')" class="font-mono text-xs font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded-md hover:underline">${escapeHtml(item.ID || '')}</button>
                    ${fyBadge}${levelBadge}${canEditRow ? '' : trainingBadge}
                </div>
                <span class="text-[11px] text-gray-400 whitespace-nowrap">${escapeHtml(formatIsoToThaiShort(item.Start_Date))}</span>
            </div>
            <div>
                <div class="font-bold text-sm text-gray-800 leading-snug">${escapeHtml(item.Sub_Category || '-')}</div>
                ${showAct && item.Project_Activity && item.Project_Activity !== '-' ? `<div class="text-xs text-blue-700 mt-0.5">${escapeHtml(item.Project_Activity)}${item.Project_Name && item.Project_Name !== '-' ? ' (' + escapeHtml(item.Project_Name) + ')' : ''}</div>` : ''}
                <div class="text-xs text-gray-500 mt-0.5">📍 ${escapeHtml(item.Location || '-')}</div>
                ${canEditRow ? `<div class="mt-1.5">${trainingControlHtml}</div>` : ''}
            </div>
            <div class="grid grid-cols-2 gap-2 bg-gray-50 rounded-xl p-2.5 text-xs">
                <div><span class="text-gray-400">บุคลากร:</span> <b class="text-emerald-700">${passedP.toLocaleString()}</b> / ${targetP.toLocaleString()} คน</div>
                <div class="text-right"><span class="text-gray-400">งบอนุมัติ:</span> <b class="text-blue-700">${app.toLocaleString()} ฿</b></div>
                <div><span class="text-gray-400">ใช้จริง:</span> <b class="text-orange-600">${used.toLocaleString()} ฿</b></div>
                <div class="text-right"><span class="text-gray-400">คงเหลือ:</span> <b class="${remaining < 0 ? 'text-red-600' : 'text-blue-700'}">${remaining.toLocaleString()} ฿</b></div>
            </div>
            ${mobileStatusBlockHtml}
            ${loggedInUser ? `<div class="text-[11px] ${coordTag.cls} font-medium truncate" title="${escapeHtml(coordTag.title)}">${escapeHtml(coordTag.text)}</div>` : ''}
            ${loggedInUser ? `<button type="button" onclick="openTraineesModal('${safeId}')" class="w-full min-h-[38px] px-3 py-1.5 bg-teal-50 hover:bg-teal-100 text-teal-800 border border-teal-200 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition no-print">👥 รายชื่อผู้ผ่านการอบรม${trCountBadge}</button>` : ''}
            <div class="grid ${canEditRow ? 'grid-cols-4' : 'grid-cols-1'} gap-1.5 pt-1.5 border-t border-gray-100 no-print">
                <button type="button" onclick="openProjectDetailModal('${safeId}')" class="min-h-[42px] px-1.5 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl text-[11px] sm:text-xs font-bold flex items-center justify-center gap-1 transition">👁️ ดู</button>
                ${canEditRow ? `<button type="button" onclick="openEditModal('${safeId}')" class="min-h-[42px] px-1.5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-[11px] sm:text-xs font-bold flex items-center justify-center gap-1 transition shadow-xs">✏️ แก้ไข</button><button type="button" onclick="duplicateProject('${safeId}')" class="min-h-[42px] px-1.5 py-2 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 rounded-xl text-[11px] sm:text-xs font-bold flex items-center justify-center gap-1 transition">📋 คัดลอก</button><button type="button" onclick="openDeleteProjectModal('${safeId}')" class="min-h-[42px] px-1.5 py-2 bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 rounded-xl text-[11px] sm:text-xs font-bold flex items-center justify-center gap-1 transition">🗑️ ลบ</button>` : ''}
            </div>
        </div>`);

        const isBulkChecked = showBulkCol && canEditRow && selectedBulkIds.has(item.ID);
        const bulkTdHtml = showBulkCol
            ? `<td class="p-3 border-b text-center align-top no-print">${canEditRow ? `<input type="checkbox" ${isBulkChecked ? 'checked' : ''} onchange="toggleBulkRowSelect('${safeId}', this.checked)" class="w-4 h-4 mt-0.5 rounded border-gray-300 text-indigo-700 focus:ring-indigo-500 cursor-pointer" title="เลือกรายการนี้">` : `<span class="text-gray-300 text-xs" title="อยู่นอกขอบเขตสิทธิ์แก้ไข">—</span>`}</td>`
            : '';

        return `<tr class="${isBulkChecked ? 'bg-indigo-50/70 ' : ''}hover:bg-blue-50/50 border-gray-100 transition">
            ${bulkTdHtml}
            <td class="p-3 border-b font-mono text-xs font-semibold text-blue-700 align-top">
                <div class="flex items-center gap-1 flex-wrap"><button type="button" onclick="openProjectDetailModal('${safeId}')" class="hover:underline text-left font-bold">${escapeHtml(item.ID || '')}</button> ${item.Evidence_File ? `<a href="${escapeHtml(item.Evidence_File)}" target="_blank" rel="noopener noreferrer" class="text-blue-500 hover:text-blue-700" title="เปิดไฟล์หลักฐาน">📄</a>` : ''}</div>
                <div class="mt-1 flex items-center gap-1 flex-wrap">${fyBadge}${levelBadge}${canEditRow ? '' : trainingBadge}</div>
                ${canEditRow ? trainingControlHtml : ''}
                ${actionBtnsHtml}
                ${updatedByHtml}
            </td>
            <td class="p-3 border-b"><div class="font-medium text-gray-800">${escapeHtml(item.Sub_Category || '')}</div><div class="text-xs text-gray-400">${escapeHtml(item.Main_Category || '')}</div></td>
            ${showAct ? `<td class="p-3 border-b"><div class="text-gray-700">${escapeHtml(item.Project_Activity || '-')}</div><div class="text-xs text-blue-600 font-medium">${item.Project_Name && item.Project_Name !== '-' ? '(' + escapeHtml(item.Project_Name) + ')' : ''}</div></td>` : ''}
            <td class="p-3 border-b text-gray-600">${escapeHtml(item.Location || '-')}</td>
            <td class="p-3 border-b text-gray-600 text-xs text-center"><div>${escapeHtml(formatIsoToThaiShort(item.Start_Date))}</div><div class="text-gray-400">ถึง</div><div>${escapeHtml(formatIsoToThaiShort(item.End_Date))}</div></td>
            <td class="p-3 border-b text-center"><div class="text-gray-500 text-xs">เป้าหมาย: ${targetP.toLocaleString()}</div><div class="text-green-600 font-bold text-sm mt-0.5">ผ่าน: ${passedP.toLocaleString()}</div></td>
            <td class="p-3 border-b text-right"><div class="text-green-600 font-bold text-sm mb-1">อนุมัติ: ${app.toLocaleString()}</div><div class="text-orange-500 font-semibold text-sm border-t border-gray-200 pt-1">ใช้ไป: ${used.toLocaleString()}</div><div class="${remaining < 0 ? 'text-red-600' : 'text-blue-600'} font-bold text-sm border-t border-gray-200 pt-1 mt-1">คงเหลือ: ${remaining.toLocaleString()}</div></td>
            <td class="p-3 border-b text-center align-middle">${operationCellHtml}</td>
            <td class="p-3 border-b text-center align-middle">${paymentCellHtml}</td>
        </tr>`;
    }).join('');

    if (mobileEl) mobileEl.innerHTML = mobileCardsHtml.join('');
    if (typeof syncBulkSelectionUI === 'function') syncBulkSelectionUI(data);
}

function renderCharts(data) {
    let opDone = data.filter(i => i.Operation_Status === 'ดำเนินงานเสร็จสิ้น').length;
    let opCancel = data.filter(i => i.Operation_Status === 'ยกเลิก').length;
    let opNotSub = data.filter(i => isNotSubmittedOp(i.Operation_Status)).length;
    let opProg = data.length - opDone - opCancel - opNotSub;

    let payOngoing = data.filter(i => i.Payment_Status === 'อยู่ระหว่างดำเนินงาน').length;
    let paySubmitted = data.filter(i => i.Payment_Status === 'ส่งเบิกจ่าย').length;
    let payTransfer = data.filter(i => i.Payment_Status === 'โอนเงินแล้ว').length;
    let payReturn = data.filter(i => i.Payment_Status === 'ส่งเงินคืน').length;
    let payNone = data.filter(i => i.Payment_Status === NO_PAY_STATUS).length;
    let payWaiting = data.length - payOngoing - paySubmitted - payTransfer - payReturn - payNone;

    const doughnutOptions = { responsive: true, maintainAspectRatio: false, cutout: '65%', onClick: (event, elements, chart) => { if (elements.length > 0) handleChartClick(chart.canvas.id === 'opStatusChart' ? 'operation' : 'payment', chart.data.labels[elements[0].index]); }, onHover: (event, chartElement) => { event.native.target.style.cursor = chartElement[0] ? 'pointer' : 'default'; }, plugins: { legend: { position: 'top' }, datalabels: { color: '#ffffff', font: { weight: 'bold', family: 'Prompt', size: 14 }, formatter: (value, context) => value === 0 ? null : Math.round((value / context.chart.data.datasets[0].data.reduce((a, b) => a + b, 0)) * 100) + '%' } } };

    if(opChartInstance) opChartInstance.destroy();
    opChartInstance = new Chart(document.getElementById('opStatusChart').getContext('2d'), {
        type: 'doughnut',
        data: {
            labels: ['อยู่ระหว่างดำเนินการ', 'ดำเนินงานเสร็จสิ้น', 'ยกเลิก', 'ไม่ส่งจัดอบรม'],
            datasets: [{
                data: [opProg, opDone, opCancel, opNotSub],
                backgroundColor: ['#f59e0b', '#10b981', '#ef4444', '#be123c'],
                borderWidth: 2
            }]
        },
        options: doughnutOptions,
        plugins: [centerTextPlugin]
    });

    if(payChartInstance) payChartInstance.destroy();
    payChartInstance = new Chart(document.getElementById('payStatusChart').getContext('2d'), {
        type: 'doughnut',
        data: {
            labels: ['อยู่ระหว่างดำเนินงาน', 'รอเบิกจ่าย', 'ส่งเบิกจ่าย', 'โอนเงินแล้ว', 'ส่งเงินคืน', 'ไม่มีการเบิกจ่าย'],
            datasets: [{
                data: [payOngoing, payWaiting, paySubmitted, payTransfer, payReturn, payNone],
                backgroundColor: ['#64748b', '#f59e0b', '#0ea5e9', '#10b981', '#8b5cf6', '#9ca3af'],
                borderWidth: 2
            }]
        },
        options: doughnutOptions,
        plugins: [centerTextPlugin]
    });
}

function renderInteractiveTable(assocData, filterType) {
    const container = document.getElementById('interactive-table-content');
    if (!assocData || assocData.length === 0) { container.innerHTML = `<div class="p-6 bg-gray-50 text-gray-500 text-center">ไม่มีข้อมูลสมาคมกีฬาในปีงบประมาณที่เลือก</div>`; return; }
    
    let filteredList = filterType === 'cancel' ? assocData.filter(i => i.Operation_Status === 'ยกเลิก' || i.Payment_Status === 'ส่งเงินคืน') : filterType === 'not_submitted' ? assocData.filter(i => isNotSubmittedOp(i.Operation_Status)) : filterType === 'done' ? assocData.filter(i => i.Operation_Status === 'ดำเนินงานเสร็จสิ้น') : filterType === 'op_progress' ? assocData.filter(i => i.Operation_Status !== 'ดำเนินงานเสร็จสิ้น' && !isInactiveOp(i.Operation_Status)) : filterType === 'pay_ongoing' ? assocData.filter(i => i.Payment_Status === 'อยู่ระหว่างดำเนินงาน') : filterType === 'pay_submitted' ? assocData.filter(i => i.Payment_Status === 'ส่งเบิกจ่าย') : filterType === 'transferred' ? assocData.filter(i => i.Payment_Status === 'โอนเงินแล้ว') : assocData.filter(i => isWaitingPayStatus(i.Payment_Status));
    
    if (filteredList.length === 0) { container.innerHTML = `<div class="p-6 bg-blue-50 text-blue-700 text-center flex items-center justify-center gap-2"><span class="text-xl">✨</span> <span class="font-medium">ไม่พบข้อมูลโครงการในสถานะนี้</span></div>`; return; }
    
    let uniqueAssoc = new Set(); let totalBudget = 0; let valueLabel = filterType === 'cancel' ? "ยอดเงินต้องส่งคืน (บาท)" : "งบประมาณอนุมัติ (บาท)"; 
    let amountColor = filterType === 'cancel' ? "text-purple-600" : filterType === 'not_submitted' ? "text-rose-700" : filterType === 'done' ? "text-green-600" : filterType === 'transferred' ? "text-emerald-600" : filterType === 'pay_submitted' ? "text-sky-600" : filterType === 'pay_ongoing' ? "text-slate-600" : "text-amber-600";
    
    let listHtml = `<div class="overflow-x-auto max-h-[400px]"><table class="w-full text-left text-sm border-collapse relative"><thead class="bg-gray-100 text-gray-700 border-b border-gray-200 sticky top-0 shadow-sm"><tr><th class="p-3">รหัส ID</th><th class="p-3">สมาคมกีฬา</th><th class="p-3">กิจกรรม / หลักสูตร</th><th class="p-3 text-right">${valueLabel}</th></tr></thead><tbody class="divide-y divide-gray-100">`;
    filteredList.forEach(item => {
        let amt = parseSafeNumber(item.Approved_Budget); totalBudget += amt; uniqueAssoc.add(item.Sub_Category || '-');
        let act = item.Project_Activity && item.Project_Activity !== '-' ? item.Project_Activity : ''; let subAct = item.Project_Name && item.Project_Name !== '-' ? item.Project_Name : ''; let activityName = (act + (subAct ? (act ? ` (${subAct})` : subAct) : '')) || '-';
        listHtml += `<tr class="hover:bg-blue-50/50 transition"><td class="p-3 font-mono text-xs text-gray-600">${escapeHtml(item.ID)}</td><td class="p-3 font-medium">${escapeHtml(item.Sub_Category || '-')}</td><td class="p-3 text-gray-600">${escapeHtml(activityName)}</td><td class="p-3 text-right font-bold ${amountColor}">${amt.toLocaleString()}</td></tr>`;
    });
    listHtml += `</tbody><tfoot class="bg-gray-50 border-t-2 border-gray-200 sticky bottom-0"><tr><td colspan="3" class="p-4 text-right font-medium text-gray-700">สรุป: <span class="font-bold text-blue-700">${uniqueAssoc.size}</span> สมาคม | <span class="font-bold text-blue-700">${filteredList.length}</span> โครงการ | ยอดเงินรวม:</td><td class="p-4 text-right font-bold ${amountColor} text-lg">${totalBudget.toLocaleString()} บาท</td></tr></tfoot></table></div>`;
    container.innerHTML = listHtml;
}

window.currentAssocDataForTable = [];
document.getElementById('interactiveTableFilter').addEventListener('change', function() { renderInteractiveTable(window.currentAssocDataForTable, this.value); });

function exportInteractiveTable() {
    const filterElement = document.getElementById('interactiveTableFilter'); const filterType = filterElement.value; const filterText = filterElement.options[filterElement.selectedIndex].text.replace(/[\uD83C-\uDBFF\uDC00-\uDFFF]+/g, '').trim(); 
    const yearFilter = document.getElementById('globalFilterYear').value;
    const yearSuffix = yearFilter ? `ปีงบประมาณ_${yearFilter}` : 'รวมทุกปีงบประมาณ';
    const assocData = window.currentAssocDataForTable; if (!assocData || assocData.length === 0) { alert("ไม่มีข้อมูลให้ Export"); return; }
    
    let filteredList = filterType === 'cancel' ? assocData.filter(i => i.Operation_Status === 'ยกเลิก' || i.Payment_Status === 'ส่งเงินคืน') : filterType === 'not_submitted' ? assocData.filter(i => isNotSubmittedOp(i.Operation_Status)) : filterType === 'done' ? assocData.filter(i => i.Operation_Status === 'ดำเนินงานเสร็จสิ้น') : filterType === 'op_progress' ? assocData.filter(i => i.Operation_Status !== 'ดำเนินงานเสร็จสิ้น' && !isInactiveOp(i.Operation_Status)) : filterType === 'pay_ongoing' ? assocData.filter(i => i.Payment_Status === 'อยู่ระหว่างดำเนินงาน') : filterType === 'pay_submitted' ? assocData.filter(i => i.Payment_Status === 'ส่งเบิกจ่าย') : filterType === 'transferred' ? assocData.filter(i => i.Payment_Status === 'โอนเงินแล้ว') : assocData.filter(i => isWaitingPayStatus(i.Payment_Status));
    
    if (filteredList.length === 0) { alert("หมวดหมู่นี้ไม่มีข้อมูลให้ Export"); return; }
    let exportData = [["รหัส ID", "สมาคมกีฬา", "กิจกรรม / หลักสูตร", filterType === 'cancel' ? "ยอดเงินต้องส่งคืน (บาท)" : "งบประมาณอนุมัติ (บาท)"]];
    let uniqueAssoc = new Set(); let totalBudget = 0;
    filteredList.forEach(item => { let amt = parseSafeNumber(item.Approved_Budget); totalBudget += amt; uniqueAssoc.add(item.Sub_Category || '-'); let act = item.Project_Activity && item.Project_Activity !== '-' ? item.Project_Activity : ''; let subAct = item.Project_Name && item.Project_Name !== '-' ? item.Project_Name : ''; let activityName = (act + (subAct ? (act ? ` (${subAct})` : subAct) : '')) || '-'; exportData.push([item.ID || '-', item.Sub_Category || '-', activityName, amt]); });
    exportData.push([]); exportData.push(["สรุป", `รวม ${uniqueAssoc.size} สมาคม`, `รวม ${filteredList.length} โครงการ`, totalBudget]);
    const wb = XLSX.utils.book_new(); const ws = XLSX.utils.aoa_to_sheet(exportData); ws['!cols'] = [{wch: 20}, {wch: 40}, {wch: 30}, {wch: 25}];
    XLSX.utils.book_append_sheet(wb, ws, "รายงานเจาะลึกสมาคม"); XLSX.writeFile(wb, `${sanitizeFileName(filterText)}_${yearSuffix}.xlsx`);
}

// วาดกราฟเปรียบเทียบข้ามปีงบประมาณ พ.ศ. 2569 – 2571 (งบประมาณ / บุคลากร / โครงการ)
let analyticsYearCompareMode = 'budget';

function setAnalyticsYearCompareMode(mode) {
    if (!['budget', 'people', 'projects'].includes(mode)) return;
    analyticsYearCompareMode = mode;
    ['budget', 'people', 'projects'].forEach(k => {
        const btn = document.getElementById(`btn-ycmp-${k}`);
        if (!btn) return;
        btn.className = k === mode
            ? 'px-3 py-1.5 rounded-md bg-white text-blue-900 shadow-xs font-bold transition'
            : 'px-3 py-1.5 rounded-md text-gray-600 hover:text-blue-900 transition';
    });
    renderYearComparisonChart(getAccessibleData(globalData));
}

function renderYearComparisonChart(allData) {
    const yearStats = SUPPORTED_FISCAL_YEARS.map(yr => {
        const list = (Array.isArray(allData) ? allData : []).filter(i => getFiscalYear(i) === yr);
        const activeYearList = list.filter(i => !isInactiveOp(i.Operation_Status));
        const budgetList = list.filter(i => !isNotSubmittedOp(i.Operation_Status));
        return {
            year: yr,
            count: list.length,
            completed: list.filter(i => i.Operation_Status === 'ดำเนินงานเสร็จสิ้น').length,
            approved: budgetList.reduce((s, i) => s + parseSafeNumber(i.Approved_Budget), 0),
            used: budgetList.reduce((s, i) => s + parseSafeNumber(i.Used_Budget), 0),
            targetPeople: activeYearList.reduce((s, i) => s + parseSafeNumber(i.Target_People), 0),
            passedPeople: activeYearList.reduce((s, i) => s + parseSafeNumber(i.Passed_People), 0)
        };
    });

    const summaryEl = document.getElementById('year-compare-summary');
    if (summaryEl) {
        if (analyticsYearCompareMode === 'people') {
            summaryEl.innerText = yearStats.map(s => `ปี ${s.year}: ผ่าน ${s.passedPeople.toLocaleString()}/${s.targetPeople.toLocaleString()} คน`).join(' | ');
        } else if (analyticsYearCompareMode === 'projects') {
            summaryEl.innerText = yearStats.map(s => `ปี ${s.year}: ${s.completed}/${s.count} โครงการเสร็จ`).join(' | ');
        } else {
            summaryEl.innerText = yearStats.map(s => `ปี ${s.year}: ${s.count.toLocaleString()} โครงการ`).join(' | ');
        }
    }

    let datasets;
    if (analyticsYearCompareMode === 'people') {
        datasets = [
            { label: '🎯 เป้าหมาย (คน)', data: yearStats.map(s => s.targetPeople), backgroundColor: '#6366f1', borderRadius: 6 },
            { label: '🎓 ผ่านการอบรม (คน)', data: yearStats.map(s => s.passedPeople), backgroundColor: '#10b981', borderRadius: 6 }
        ];
    } else if (analyticsYearCompareMode === 'projects') {
        datasets = [
            { label: '📁 โครงการทั้งหมด', data: yearStats.map(s => s.count), backgroundColor: '#2563eb', borderRadius: 6 },
            { label: '✅ ดำเนินงานเสร็จสิ้น', data: yearStats.map(s => s.completed), backgroundColor: '#10b981', borderRadius: 6 }
        ];
    } else {
        datasets = [
            { label: 'งบอนุมัติ (บาท)', data: yearStats.map(s => s.approved), backgroundColor: '#2563eb', borderRadius: 6 },
            { label: 'งบใช้จริง (บาท)', data: yearStats.map(s => s.used), backgroundColor: '#10b981', borderRadius: 6 }
        ];
    }

    if (yearCompareChartInstance) yearCompareChartInstance.destroy();
    yearCompareChartInstance = new Chart(document.getElementById('yearCompareChart').getContext('2d'), {
        type: 'bar',
        data: {
            labels: yearStats.map(s => `ปีงบประมาณ พ.ศ. ${s.year}`),
            datasets
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                datalabels: { display: false },
                legend: { position: 'top' }
            },
            scales: { y: { beginAtZero: true } }
        }
    });
}

function renderAnalytics(data) {
    const accessibleAll = getAccessibleData(globalData);
    const yearCounts = { '': accessibleAll.length };
    SUPPORTED_FISCAL_YEARS.forEach(yr => {
        yearCounts[yr] = accessibleAll.filter(i => getFiscalYear(i) === yr).length;
    });
    renderQuickYearPills('analyticsYearPills', yearCounts);
    renderYearComparisonChart(accessibleAll);

    const datasetSafe = Array.isArray(data) ? data : [];
    const activeAnalyticsList = datasetSafe.filter(i => !isNotSubmittedOp(i.Operation_Status));
    const peopleActiveList = datasetSafe.filter(i => !isInactiveOp(i.Operation_Status));
    let totalAppBudget = activeAnalyticsList.reduce((sum, item) => sum + parseSafeNumber(item.Approved_Budget), 0);
    let totalUsedBudget = activeAnalyticsList.reduce((sum, item) => sum + parseSafeNumber(item.Used_Budget), 0);
    let totalTarget = peopleActiveList.reduce((sum, item) => sum + parseSafeNumber(item.Target_People), 0);
    let totalPassed = peopleActiveList.reduce((sum, item) => sum + parseSafeNumber(item.Passed_People), 0);

    const completedCnt = datasetSafe.filter(i => i.Operation_Status === 'ดำเนินงานเสร็จสิ้น').length;
    const cancelCnt = datasetSafe.filter(i => i.Operation_Status === 'ยกเลิก').length;
    const notSubCnt = datasetSafe.filter(i => isNotSubmittedOp(i.Operation_Status)).length;
    const ongoingCnt = datasetSafe.length - completedCnt - cancelCnt - notSubCnt;

    const bottlenecks = getBottleneckCountsAndLists(datasetSafe);
    const overBudgetCnt = activeAnalyticsList.filter(i => parseSafeNumber(i.Used_Budget) > parseSafeNumber(i.Approved_Budget)).length;
    const totalAlerts = bottlenecks.overdueItems.length + bottlenecks.returnedItems.length + overBudgetCnt;

    document.getElementById('analytics-budget-percent').innerText = (totalAppBudget > 0 ? ((totalUsedBudget / totalAppBudget) * 100).toFixed(2) : 0) + '%';
    const budSubEl = document.getElementById('analytics-budget-sub');
    if (budSubEl) budSubEl.innerText = `ใช้จริง ${totalUsedBudget.toLocaleString()} / ${totalAppBudget.toLocaleString()} ฿`;

    document.getElementById('analytics-people-percent').innerText = (totalTarget > 0 ? ((totalPassed / totalTarget) * 100).toFixed(2) : 0) + '%';
    const pplSubEl = document.getElementById('analytics-people-sub');
    if (pplSubEl) pplSubEl.innerText = `ผ่าน ${totalPassed.toLocaleString()} / เป้าหมาย ${totalTarget.toLocaleString()} คน`;

    const projCntEl = document.getElementById('analytics-project-count');
    const projSubEl = document.getElementById('analytics-project-sub');
    if (projCntEl) projCntEl.innerText = `${datasetSafe.length.toLocaleString()} โครงการ`;
    if (projSubEl) projSubEl.innerText = `เสร็จสิ้น ${completedCnt} | ดำเนินงาน ${ongoingCnt}`;

    const alertCntEl = document.getElementById('analytics-alert-count');
    const alertSubEl = document.getElementById('analytics-alert-sub');
    if (alertCntEl) alertCntEl.innerText = `${totalAlerts.toLocaleString()} รายการ`;
    if (alertSubEl) alertSubEl.innerText = `เลยกำหนด ${bottlenecks.overdueItems.length} | ส่งกลับ ${bottlenecks.returnedItems.length} | เกินงบ ${overBudgetCnt}`;

    let satData = datasetSafe.filter(i => (i.Main_Category || '').includes('การกีฬา'));
    let assocData = datasetSafe.filter(i => (i.Main_Category || '').includes('สมาคมกีฬา'));
    window.currentAssocDataForTable = assocData;
    const interactiveBox = document.getElementById('interactive-summary-box');
    if(assocData.length > 0) {
        interactiveBox.classList.remove('hidden');
        renderInteractiveTable(assocData, document.getElementById('interactiveTableFilter').value);
    } else {
        interactiveBox.classList.add('hidden');
    }

    function generateInsightBlock(title, dataset, isAssoc) {
        if (!dataset || dataset.length === 0) return `<div class="mb-4"><h4 class="font-bold text-blue-900 text-lg border-b-2 border-gray-200 pb-2 mb-3">${title}</h4><p class="text-gray-500">ยังไม่มีข้อมูลโครงการในปีงบประมาณที่เลือก</p></div>`;
        const activeInsightSet = dataset.filter(i => !isNotSubmittedOp(i.Operation_Status));
        let appBudget = activeInsightSet.reduce((sum, i) => sum + parseSafeNumber(i.Approved_Budget), 0); let useBudget = activeInsightSet.reduce((sum, i) => sum + parseSafeNumber(i.Used_Budget), 0);
        let targPeople = activeInsightSet.reduce((sum, i) => sum + parseSafeNumber(i.Target_People), 0); let passPeople = activeInsightSet.reduce((sum, i) => sum + parseSafeNumber(i.Passed_People), 0);
        let completedCount = dataset.filter(i => i.Operation_Status === 'ดำเนินงานเสร็จสิ้น').length; let cancelledCount = dataset.filter(i => i.Operation_Status === 'ยกเลิก').length; let notSubCount = dataset.filter(i => isNotSubmittedOp(i.Operation_Status)).length; let inProgressCount = dataset.length - completedCount - cancelledCount - notSubCount;

        let payOngoingCount = dataset.filter(i => i.Payment_Status === 'อยู่ระหว่างดำเนินงาน').length;
        let paySubmittedCount = dataset.filter(i => i.Payment_Status === 'ส่งเบิกจ่าย').length;
        let payTransferCount = dataset.filter(i => i.Payment_Status === 'โอนเงินแล้ว').length;
        let payReturnCount = dataset.filter(i => i.Payment_Status === 'ส่งเงินคืน').length;
        let payNoneCount = dataset.filter(i => i.Payment_Status === NO_PAY_STATUS).length;
        let payWaitingCount = dataset.length - payOngoingCount - paySubmittedCount - payTransferCount - payReturnCount - payNoneCount;

        let overB = []; let highB = []; let lowB = []; let surpTotal = 0; let retTotal = 0;
        dataset.forEach(item => {
            let approved = parseSafeNumber(item.Approved_Budget); let used = parseSafeNumber(item.Used_Budget); let remaining = approved - used; let percentUsed = approved > 0 ? (used / approved) * 100 : 0; let status = item.Operation_Status; let idName = `<b>${escapeHtml(item.ID)}</b>`;
            if (isNotSubmittedOp(status)) return;
            if (status === 'ยกเลิก') retTotal += approved;
            else { if (used > approved) overB.push(`${idName} (เกิน ${Math.abs(remaining).toLocaleString()} ฿)`); else if (percentUsed >= 90 && status !== 'ดำเนินงานเสร็จสิ้น') highB.push(`${idName} (${percentUsed.toFixed(1)}%)`); else if (percentUsed > 0 && percentUsed < 30 && status !== 'ดำเนินงานเสร็จสิ้น') lowB.push(idName); if (status === 'ดำเนินงานเสร็จสิ้น' && remaining > 0) surpTotal += remaining; }
        });

        let html = `<div class="mb-6"><h4 class="font-bold text-blue-900 text-lg border-b-2 border-yellow-400 pb-2 mb-3">${title}</h4>`;
        let projectText = `มีทั้งหมด <b>${dataset.length} โครงการ</b><br>
        <div class="flex flex-col gap-2 mt-2 mb-3">
            <span class="text-xs sm:text-sm text-gray-700 bg-gray-100 px-3 py-1.5 rounded-md inline-block border border-gray-200"><b>📊 สถานะงาน:</b> ⏳ กำลังดำเนินงาน: <b>${inProgressCount}</b> | ✅ เสร็จสิ้น: <b>${completedCount}</b> | ❌ ยกเลิก: <b>${cancelledCount}</b>${notSubCount > 0 ? ` | 🚫 ไม่ส่งจัดอบรม: <b>${notSubCount}</b>` : ''}</span>
            <span class="text-xs sm:text-sm text-gray-700 bg-blue-50 px-3 py-1.5 rounded-md inline-block border border-blue-100"><b>💸 สถานะเงิน:</b> 🛠️ อยู่ระหว่างดำเนินงาน: <b>${payOngoingCount}</b> | ⏳ รอเบิกจ่าย: <b>${payWaitingCount}</b> | 📤 ส่งเบิกจ่าย: <b>${paySubmittedCount}</b> | 💳 โอนเงินแล้ว: <b>${payTransferCount}</b> | 🔙 ส่งเงินคืน: <b>${payReturnCount}</b>${payNoneCount > 0 ? ` | ⚪ ไม่มีการเบิกจ่าย: <b>${payNoneCount}</b>` : ''}</span>
        </div>`;
        
        html += `<p class="text-gray-700 mb-3">${projectText}<br>เบิกจ่ายแล้ว <b>${appBudget > 0 ? ((useBudget / appBudget) * 100).toFixed(2) : 0}%</b> | ผ่านการอบรม <b>${targPeople > 0 ? ((passPeople / targPeople) * 100).toFixed(2) : 0}%</b> ของเป้าหมาย</p>`;
        if (isAssoc) {
            let interCount = 0, nationalCount = 0, otherProjCount = 0, noneCount = 0;
            let interBudget = 0, nationalBudget = 0, otherProjBudget = 0, noneBudget = 0;
            dataset.forEach(item => {
                const approved = parseSafeNumber(item.Approved_Budget);
                const levelVal = getEffectiveProjectLevel(item).level;
                if (levelVal === 'ระดับนานาชาติ') {
                    interCount++; interBudget += approved;
                } else if (levelVal === 'ระดับชาติ') {
                    nationalCount++; nationalBudget += approved;
                } else if (levelVal === 'อื่นๆ') {
                    otherProjCount++; otherProjBudget += approved;
                } else {
                    noneCount++; noneBudget += approved;
                }
            });
            html += `<div class="bg-indigo-50 p-4 rounded-lg border border-indigo-100 mb-4 text-sm text-gray-800 print:break-inside-avoid"><div class="font-bold text-indigo-900 mb-2">🎯 สัดส่วนโครงการจำแนกตามระดับ</div><div class="grid grid-cols-2 sm:grid-cols-4 gap-3"><div class="bg-white p-3 rounded-md shadow-sm border-l-4 border-blue-500"><div class="text-base sm:text-lg">🌍 นานาชาติ</div><div class="font-bold text-xl text-blue-700">${interCount} <span class="text-sm font-normal text-gray-500">รายการ</span></div><div class="text-xs text-gray-500 mt-1">งบรวม: ${interBudget.toLocaleString()} ฿</div></div><div class="bg-white p-3 rounded-md shadow-sm border-l-4 border-red-500"><div class="text-base sm:text-lg">🇹🇭 ระดับชาติ</div><div class="font-bold text-xl text-red-700">${nationalCount} <span class="text-sm font-normal text-gray-500">รายการ</span></div><div class="text-xs text-gray-500 mt-1">งบรวม: ${nationalBudget.toLocaleString()} ฿</div></div><div class="bg-white p-3 rounded-md shadow-sm border-l-4 border-slate-500"><div class="text-base sm:text-lg">⚪ อื่นๆ</div><div class="font-bold text-xl text-slate-700">${otherProjCount} <span class="text-sm font-normal text-gray-500">รายการ</span></div><div class="text-xs text-gray-500 mt-1">งบรวม: ${otherProjBudget.toLocaleString()} ฿</div></div><div class="bg-white p-3 rounded-md shadow-sm border-l-4 border-amber-400"><div class="text-base sm:text-lg">📌 ไม่ระบุ</div><div class="font-bold text-xl text-amber-700">${noneCount} <span class="text-sm font-normal text-gray-500">รายการ</span></div><div class="text-xs text-gray-500 mt-1">งบรวม: ${noneBudget.toLocaleString()} ฿</div></div></div></div>`;
        }
        const tierStats = {
            L1: { count: 0, budget: 0 },
            L2: { count: 0, budget: 0 },
            L3: { count: 0, budget: 0 },
            'อื่นๆ': { count: 0, budget: 0 },
            unassigned: { count: 0, budget: 0 }
        };
        dataset.forEach(item => {
            if (isInactiveOp(item.Operation_Status)) return;
            const { level } = getEffectiveTrainingLevel(item);
            const b = tierStats[level] || tierStats.unassigned;
            b.count++;
            b.budget += parseSafeNumber(item.Approved_Budget);
        });
        html += `<div class="bg-emerald-50/60 p-4 rounded-lg border border-emerald-100 mb-4 text-sm text-gray-800 print:break-inside-avoid">
            <div class="font-bold text-emerald-900 mb-2">🎓 สัดส่วนตามระดับหลักสูตร (L1 / L2 / L3 / อื่นๆ — ตัดรายการยกเลิกออก)</div>
            <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div class="bg-white p-3 rounded-md shadow-sm border-l-4 border-emerald-500"><div class="text-sm font-medium">🟢 L1 พื้นฐาน</div><div class="font-bold text-xl text-emerald-700">${tierStats.L1.count} <span class="text-xs font-normal text-gray-500">รายการ</span></div><div class="text-xs text-gray-500 mt-1">งบรวม: ${tierStats.L1.budget.toLocaleString()} ฿</div></div>
                <div class="bg-white p-3 rounded-md shadow-sm border-l-4 border-amber-500"><div class="text-sm font-medium">🟡 L2 กลาง</div><div class="font-bold text-xl text-amber-700">${tierStats.L2.count} <span class="text-xs font-normal text-gray-500">รายการ</span></div><div class="text-xs text-gray-500 mt-1">งบรวม: ${tierStats.L2.budget.toLocaleString()} ฿</div></div>
                <div class="bg-white p-3 rounded-md shadow-sm border-l-4 border-purple-500"><div class="text-sm font-medium">🟣 L3 สูง</div><div class="font-bold text-xl text-purple-700">${tierStats.L3.count} <span class="text-xs font-normal text-gray-500">รายการ</span></div><div class="text-xs text-gray-500 mt-1">งบรวม: ${tierStats.L3.budget.toLocaleString()} ฿</div></div>
                <div class="bg-white p-3 rounded-md shadow-sm border-l-4 border-slate-400"><div class="text-sm font-medium">⚪ อื่นๆ / ผู้บริหาร</div><div class="font-bold text-xl text-slate-700">${tierStats['อื่นๆ'].count} <span class="text-xs font-normal text-gray-500">รายการ</span></div><div class="text-xs text-gray-500 mt-1">งบรวม: ${tierStats['อื่นๆ'].budget.toLocaleString()} ฿</div></div>
            </div>
            ${tierStats.unassigned.count > 0 ? `<div class="mt-2 text-xs text-rose-700 font-medium">⚠️ ยังมีโครงการที่รอระบุระดับหลักสูตรอีก <b>${tierStats.unassigned.count}</b> รายการ (งบรวม ${tierStats.unassigned.budget.toLocaleString()} ฿)</div>` : ''}
        </div>`;
        html += `<ul class="space-y-2 text-sm text-gray-700 bg-white p-4 rounded-lg border border-blue-50 shadow-sm print:break-inside-avoid">`; let hasAdvice = false;
        if (overB.length > 0) { html += `<li class="flex items-start gap-2"><span class="text-red-500">🚨</span> <span><b>พบการใช้งบเกิน:</b> ${overB.join(', ')} แนะนำให้ตรวจสอบสาเหตุด่วน</span></li>`; hasAdvice = true; }
        if (highB.length > 0) { html += `<li class="flex items-start gap-2"><span class="text-orange-500">⚠️</span> <span><b>เฝ้าระวังงบใกล้หมด (&gt;90%):</b> ${highB.join(', ')} ควบคุมค่าใช้จ่ายส่วนที่เหลืออย่างรัดกุม</span></li>`; hasAdvice = true; }
        if (lowB.length > 0) { html += `<li class="flex items-start gap-2"><span class="text-yellow-500">⏱️</span> <span><b>การเบิกจ่ายล่าช้า (&lt;30%):</b> ${lowB.join(', ')} ติดตามเร่งรัดการดำเนินงานให้เป็นตามแผน</span></li>`; hasAdvice = true; }
        if (surpTotal > 0) { html += `<li class="flex items-start gap-2"><span class="text-green-600">💸</span> <span><b>งบเหลือจ่ายส่งคืน (โครงการเสร็จแล้ว):</b> <b>${surpTotal.toLocaleString()} บาท</b> รวบรวมเอกสารส่งคืนเงินกองทุนฯ</span></li>`; hasAdvice = true; }
        if (!hasAdvice) html += `<li class="text-green-600 flex items-start gap-2"><span>✨</span> <span>ภาพรวมการบริหารงบประมาณอยู่ในเกณฑ์ปกติ เป็นไปตามแผน</span></li>`;
        html += `</ul></div>`; return html;
    }
    document.getElementById('smart-insights-text').innerHTML = generateInsightBlock('🏢 การกีฬาแห่งประเทศไทย (กกท.)', satData, false) + generateInsightBlock('🏅 สมาคมกีฬาแห่งประเทศไทย', assocData, true);

    // กราฟความหนาแน่นรายเดือนตามปีงบประมาณ (ต.ค. – ก.ย.)
    let monthlyCounts = Array(12).fill(0);
    datasetSafe.forEach(item => {
        if(!isInactiveOp(item.Operation_Status)) {
            let dt = parseDateSafe(item.Start_Date);
            if(dt) {
                let fMonth = getFiscalMonthIndex(dt.getMonth());
                monthlyCounts[fMonth]++;
            }
        }
    });
    if(monthlyDensityChartInstance) monthlyDensityChartInstance.destroy();
    monthlyDensityChartInstance = new Chart(document.getElementById('monthlyDensityChart').getContext('2d'), { type: 'bar', data: { labels: FISCAL_MONTH_LABELS, datasets: [{ label: 'จำนวนโครงการ', data: monthlyCounts, backgroundColor: '#eab308', borderRadius: 4 }] }, options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false }, datalabels: { display: true, color: '#1e3a8a', font: { weight: 'bold' }, anchor: 'end', align: 'top', formatter: (val) => val > 0 ? val : '' } }, scales: { y: { beginAtZero: true, ticks: { stepSize: 1 } } } } });

    const barOptions = { responsive: true, maintainAspectRatio: false, plugins: { datalabels: { display: false } } };
    if(agencyChartInstance) agencyChartInstance.destroy();
    const activeSatBar = satData.filter(i => !isNotSubmittedOp(i.Operation_Status));
    const activeAssocBar = assocData.filter(i => !isNotSubmittedOp(i.Operation_Status));
    agencyChartInstance = new Chart(document.getElementById('agencyCompareChart').getContext('2d'), { type: 'bar', data: { labels: ['การกีฬาแห่งประเทศไทย', 'สมาคมกีฬาแห่งประเทศไทย'], datasets: [ { label: 'งบอนุมัติ', data: [activeSatBar.reduce((s, i) => s + parseSafeNumber(i.Approved_Budget), 0), activeAssocBar.reduce((s, i) => s + parseSafeNumber(i.Approved_Budget), 0)], backgroundColor: '#3b82f6', borderRadius: 4 }, { label: 'งบใช้จริง', data: [activeSatBar.reduce((s, i) => s + parseSafeNumber(i.Used_Budget), 0), activeAssocBar.reduce((s, i) => s + parseSafeNumber(i.Used_Budget), 0)], backgroundColor: '#10b981', borderRadius: 4 } ] }, options: barOptions });

    let aggregatedBudget = {};
    activeAnalyticsList.forEach(item => { let name = item.Sub_Category || 'ไม่ระบุ'; if(!aggregatedBudget[name]) aggregatedBudget[name] = { app: 0, used: 0 }; aggregatedBudget[name].app += parseSafeNumber(item.Approved_Budget); aggregatedBudget[name].used += parseSafeNumber(item.Used_Budget); });
    let sortedBudgets = Object.keys(aggregatedBudget).map(key => ({ name: String(key).length > 20 ? String(key).substring(0, 20) + '...' : String(key), app: aggregatedBudget[key].app, used: aggregatedBudget[key].used })).sort((a, b) => b.app - a.app).slice(0, 15);
    if(budgetChartInstance) budgetChartInstance.destroy();
    budgetChartInstance = new Chart(document.getElementById('budgetCompareChart').getContext('2d'), { type: 'bar', data: { labels: sortedBudgets.map(i => i.name), datasets: [ { label: 'งบอนุมัติ', data: sortedBudgets.map(i => i.app), backgroundColor: '#60a5fa', borderRadius: 4 }, { label: 'งบใช้จริง', data: sortedBudgets.map(i => i.used), backgroundColor: '#34d399', borderRadius: 4 } ] }, options: barOptions });
}
