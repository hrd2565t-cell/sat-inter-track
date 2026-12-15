// Module: js/07-personnel-batch.js — Phase 3B Personnel Analytics & Excel Batch Import
// ======================== 🌟 Phase 3B: Personnel History Registry & Analytics 🌟 ========================
let personnelAnalyticsCache = null;
let personnelYearlyChartInstance = null;
let personnelLevelChartInstance = null;
let publicPersonnelSummaryCache = null;
let publicPersonnelSummaryLoading = false;

function selectDashboardPersonnelSlice(cache, yearFilter = '', categoryFilter = '') {
    const empty = { enrollments: 0, uniquePersons: 0, newPersons: 0, returningPersons: 0, returningSameSportPersons: 0, returningCrossSportPersons: 0, returningBothPersons: 0, upgradedPersons: 0 };
    if (!cache || !cache.byFilter || typeof cache.byFilter !== 'object') return empty;
    const yrKey = String(yearFilter || '').trim() || 'all';
    let catKey = 'all';
    if (categoryFilter === 'กกท.') catKey = 'sat';
    else if (categoryFilter === 'สมาคมกีฬา') catKey = 'assoc';
    return cache.byFilter[`${yrKey}|${catKey}`] || empty;
}

function renderDashboardPersonnelSummaryCard() {
    const uniqEl = document.getElementById('dash-pers-unique');
    if (!uniqEl) return;

    const yrFilter = (document.getElementById('globalFilterYear') || {}).value || '';
    const catFilter = (document.getElementById('globalFilterCategory') || {}).value || '';
    const loggedIn = (typeof isLoggedIn === 'function') ? isLoggedIn() : false;

    const openBtn = document.getElementById('btnDashOpenPersonnel');
    const guestHint = document.getElementById('dash-pers-guest-hint');
    if (openBtn) openBtn.classList.toggle('hidden', !loggedIn);
    if (guestHint) guestHint.classList.toggle('hidden', loggedIn);

    const scopePill = document.getElementById('dash-pers-scope-pill');
    if (scopePill) {
        const parts = [yrFilter ? `ปีงบ ${yrFilter}` : 'ทุกปีงบประมาณ'];
        if (catFilter === 'กกท.') parts.push('กกท.');
        else if (catFilter === 'สมาคมกีฬา') parts.push('สมาคมกีฬาฯ');
        if (publicPersonnelSummaryCache && publicPersonnelSummaryCache.scopedForStaff) parts.push('เฉพาะสมาคมที่รับผิดชอบ');
        scopePill.innerText = parts.join(' • ');
    }

    const enrEl = document.getElementById('dash-pers-enrollments');
    const newEl = document.getElementById('dash-pers-new');
    const newPctEl = document.getElementById('dash-pers-new-pct');
    const newDescEl = document.getElementById('dash-pers-new-desc');
    const retEl = document.getElementById('dash-pers-returning');
    const retPctEl = document.getElementById('dash-pers-returning-pct');
    const retDescEl = document.getElementById('dash-pers-returning-desc');
    const upgEl = document.getElementById('dash-pers-upgraded');
    const noteEl = document.getElementById('dash-pers-status-note');
    const barNew = document.getElementById('dash-pers-bar-new');
    const barRet = document.getElementById('dash-pers-bar-returning');
    const covPill = document.getElementById('dash-pers-coverage-pill');
    const missingBtn = document.getElementById('btnDashMissingRoster');

    const updateRosterCoverageBadge = () => {
        if (loggedIn && typeof traineeCountsLoaded !== 'undefined' && traineeCountsLoaded && typeof computeRosterCoverageAndMissing === 'function') {
            const scopedData = typeof currentFilteredData !== 'undefined' ? currentFilteredData : [];
            const countsRef = typeof traineeCountsMap !== 'undefined' ? traineeCountsMap : {};
            const cov = computeRosterCoverageAndMissing(scopedData, countsRef);
            if (covPill) {
                covPill.classList.remove('hidden');
                if (cov.eligibleCount === 0) {
                    covPill.className = 'px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 border border-slate-200 text-[10px] font-bold';
                    covPill.innerText = 'ยังไม่มีโครงการที่เสร็จสิ้นในช่วงนี้';
                } else {
                    const colorCls = cov.coveragePct >= 80
                        ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                        : cov.coveragePct >= 30
                            ? 'bg-amber-50 text-amber-800 border-amber-200'
                            : 'bg-rose-50 text-rose-800 border-rose-200';
                    covPill.className = `px-2 py-0.5 rounded-full border text-[10px] font-bold ${colorCls}`;
                    covPill.innerText = cov.missingItems.length === 0
                        ? `✅ ลงรายชื่อครบ ${cov.filledCount}/${cov.eligibleCount} โครงการ (100%)`
                        : `ความครบถ้วนรายชื่อ: ${cov.filledCount}/${cov.eligibleCount} โครงการ (${cov.coveragePct}%)`;
                }
            }
            if (missingBtn) {
                const hasMissing = cov.missingItems.length > 0;
                missingBtn.classList.toggle('hidden', !hasMissing);
                if (hasMissing) {
                    missingBtn.innerText = `⚠️ ค้างลงรายชื่อ ${cov.missingItems.length} โครงการ (${cov.missingAssocCount} หน่วยงาน) →`;
                }
            }
            return;
        }
        if (missingBtn) missingBtn.classList.add('hidden');
        if (covPill) {
            const allData = typeof globalData !== 'undefined' && Array.isArray(globalData) ? globalData : [];
            const eligibleAll = typeof isProjectEligibleForRoster === 'function'
                ? allData.filter(i => isProjectEligibleForRoster(i)).length
                : 0;
            const projCnt = publicPersonnelSummaryCache ? parseSafeNumber(publicPersonnelSummaryCache.projectsWithTrainees) : 0;
            if (!yrFilter && !catFilter && eligibleAll > 0 && publicPersonnelSummaryCache) {
                const pct = Math.min(100, Math.round((projCnt / eligibleAll) * 100));
                covPill.className = 'px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-200 text-[10px] font-bold';
                covPill.innerText = `ความครบถ้วนรายชื่อรวม: ${projCnt}/${eligibleAll} โครงการ (${pct}%)`;
                covPill.classList.remove('hidden');
            } else {
                covPill.classList.add('hidden');
            }
        }
    };

    if (!publicPersonnelSummaryCache) {
        uniqEl.innerText = '-';
        if (newEl) newEl.innerText = '-';
        if (retEl) retEl.innerText = '-';
        if (upgEl) upgEl.innerText = '-';
        if (newPctEl) newPctEl.innerText = '0%';
        if (retPctEl) retPctEl.innerText = '0%';
        if (barNew) barNew.style.width = '0%';
        if (barRet) barRet.style.width = '0%';
        if (enrEl) enrEl.innerText = publicPersonnelSummaryLoading ? 'กำลังโหลดจากทะเบียนรายชื่อ...' : 'ยังไม่มีข้อมูลจากทะเบียนรายชื่อ';
        updateRosterCoverageBadge();
        return;
    }

    const slice = selectDashboardPersonnelSlice(publicPersonnelSummaryCache, yrFilter, catFilter);
    const uniq = parseSafeNumber(slice.uniquePersons);
    const enr = parseSafeNumber(slice.enrollments);
    const newP = parseSafeNumber(slice.newPersons);
    const retP = parseSafeNumber(slice.returningPersons);
    const retSameP = parseSafeNumber(slice.returningSameSportPersons);
    const retCrossP = parseSafeNumber(slice.returningCrossSportPersons);
    const retBothP = parseSafeNumber(slice.returningBothPersons);
    const upgP = parseSafeNumber(slice.upgradedPersons);
    const newPct = uniq > 0 ? ((newP / uniq) * 100).toFixed(1) : '0.0';
    const retPct = uniq > 0 ? ((retP / uniq) * 100).toFixed(1) : '0.0';

    uniqEl.innerText = uniq.toLocaleString();
    if (enrEl) {
        enrEl.innerText = enr > 0
            ? `ผ่านอบรมรวม ${enr.toLocaleString()} ครั้ง/ที่นั่ง`
            : 'ยังไม่มีรายชื่อผู้ผ่านอบรมในช่วงที่เลือก';
    }
    if (newEl) newEl.innerText = newP.toLocaleString();
    if (newPctEl) newPctEl.innerText = `${newPct}%`;
    if (newDescEl) {
        newDescEl.innerText = yrFilter
            ? `ยังไม่เคยมีประวัติอบรมก่อนปีงบ ${yrFilter}`
            : 'อบรม 1 โครงการ (ยังไม่พบประวัติซ้ำ)';
    }
    if (retEl) retEl.innerText = retP.toLocaleString();
    if (retPctEl) retPctEl.innerText = `${retPct}%`;
    if (retDescEl) {
        if (retP > 0 && (retSameP + retCrossP + retBothP) > 0) {
            const parts = [`🎯 กีฬาเดิม ${retSameP.toLocaleString()}`, `🔀 ข้ามกีฬา ${retCrossP.toLocaleString()}`];
            if (retBothP > 0) parts.push(`ทั้งคู่ ${retBothP.toLocaleString()}`);
            retDescEl.innerText = parts.join(' • ');
        } else {
            retDescEl.innerText = 'เคยผ่านการอบรมมาก่อนแล้ว';
        }
    }
    if (upgEl) upgEl.innerText = upgP.toLocaleString();
    if (noteEl) {
        const projCnt = parseSafeNumber(publicPersonnelSummaryCache.projectsWithTrainees);
        noteEl.innerText = projCnt > 0
            ? `อ้างอิงรายชื่อจาก ${projCnt.toLocaleString()} โครงการ`
            : 'อ้างอิงรายชื่อที่นำเข้าจริง';
    }
    if (barNew) barNew.style.width = uniq > 0 ? `${(newP / uniq) * 100}%` : '0%';
    if (barRet) barRet.style.width = uniq > 0 ? `${(retP / uniq) * 100}%` : '0%';
    updateRosterCoverageBadge();
}

async function fetchPublicPersonnelSummary(forceRefresh = false) {
    if (publicPersonnelSummaryLoading) return;
    if (publicPersonnelSummaryCache && !forceRefresh) {
        renderDashboardPersonnelSummaryCard();
        return;
    }
    publicPersonnelSummaryLoading = true;
    renderDashboardPersonnelSummaryCard();
    try {
        const res = await postApiAction({
            action: 'getPublicPersonnelSummary',
            token: (typeof authToken !== 'undefined' && authToken) ? authToken : ''
        }, 1);
        if (res && res.status === 'success' && res.byFilter) {
            publicPersonnelSummaryCache = res;
        }
    } catch (e) {
    } finally {
        publicPersonnelSummaryLoading = false;
        renderDashboardPersonnelSummaryCard();
    }
}

function populatePersonnelAssocFilter() {
    const sel = document.getElementById('personnelAssocFilter');
    if (!sel) return;
    const prev = sel.value;
    let choices = [];
    if (typeof isStaff === 'function' && isStaff() && currentUser) {
        if (currentUser.allowSat) {
            choices = choices.concat(getSatCoursesForId('NSDF-70-01/'));
        }
        choices = choices.concat(currentUser.allowedAssociations || []);
    } else {
        choices = [...associations];
        const satNames = getSatCoursesForId('NSDF-70-01/');
        satNames.forEach(s => { if (!choices.includes(s)) choices.unshift(s); });
    }
    const uniqueChoices = Array.from(new Set(choices.filter(Boolean)));
    sel.innerHTML = '<option value="">🏅 ทุกสมาคม / หลักสูตร</option>' +
        uniqueChoices.map(name => `<option value="${escapeHtml(name)}">${escapeHtml(name)}</option>`).join('');
    if (prev && uniqueChoices.includes(prev)) sel.value = prev;
}

function switchPersonnelSubTab(sub) {
    ['dir', 'assoc'].forEach(key => {
        document.getElementById(`pers-pane-${key}`)?.classList.toggle('hidden', key !== sub);
        const btn = document.getElementById(`btn-pers-sub-${key}`);
        if (btn) {
            btn.className = key === sub
                ? 'pb-2.5 border-b-2 border-blue-800 text-blue-950 font-bold text-xs sm:text-sm whitespace-nowrap transition'
                : 'pb-2.5 border-b-2 border-transparent text-gray-500 hover:text-blue-800 font-semibold text-xs sm:text-sm whitespace-nowrap transition';
        }
    });
}

async function loadPersonnelAnalyticsData() {
    if (!isLoggedIn()) { openLoginModal(); return; }
    const stateBanner = document.getElementById('personnelStateBanner');
    const yrFilter = (document.getElementById('globalFilterYear') || {}).value || '';
    const yrLabelEl = document.getElementById('personnelYearLabel');
    if (yrLabelEl) yrLabelEl.innerText = yrFilter ? `ปีงบประมาณ พ.ศ. ${yrFilter}` : 'ทุกปีงบประมาณ';

    if (stateBanner) {
        stateBanner.innerHTML = '⏳ กำลังประมวลผลทะเบียนประวัติบุคลากรกีฬา (แยกหน้าใหม่ vs เดิม)...';
        stateBanner.classList.remove('hidden');
    }

    try {
        const res = await postApiAction({
            action: 'getPersonnelAnalytics',
            token: authToken,
            fiscalYear: yrFilter,
            subCategory: (document.getElementById('personnelAssocFilter') || {}).value || '',
            roleType: (document.getElementById('personnelRoleFilter') || {}).value || '',
            trainingLevel: (document.getElementById('personnelLevelFilter') || {}).value || '',
            statusFilter: (document.getElementById('personnelStatusFilter') || {}).value || '',
            searchQuery: (document.getElementById('personnelSearchInput') || {}).value.trim() || ''
        }, 2);
        if (handleUnauthorizedResponse(res)) return;
        if (res && res.status === 'success') {
            personnelAnalyticsCache = res;
            renderPersonnelDashboard(res, yrFilter);
        } else if (stateBanner) {
            stateBanner.innerText = (res && res.message) || 'ไม่สามารถโหลดข้อมูลทะเบียนบุคลากรได้';
            stateBanner.classList.remove('hidden');
        }
    } catch (err) {
        if (stateBanner) {
            stateBanner.innerText = 'เกิดข้อผิดพลาดในการเชื่อมต่อฐานข้อมูลรายชื่อบุคลากร';
            stateBanner.classList.remove('hidden');
        }
    }
}

function renderPersonnelDashboard(res, yrFilter) {
    const stateBanner = document.getElementById('personnelStateBanner');
    const kpi = res.kpi || {};
    const totalEnr = parseSafeNumber(kpi.totalEnrollments);
    const uniq = parseSafeNumber(kpi.uniquePersons);
    const newP = parseSafeNumber(kpi.newPersons);
    const retP = parseSafeNumber(kpi.returningPersons);
    const retSameP = parseSafeNumber(kpi.returningSameSportPersons);
    const retCrossP = parseSafeNumber(kpi.returningCrossSportPersons);
    const retBothP = parseSafeNumber(kpi.returningBothPersons);
    const upgP = parseSafeNumber(kpi.upgradedPersons);
    const l2l3NoteCnt = parseSafeNumber(kpi.l2l3FirstSeenNoteCount);

    if (!res.hasAnyData) {
        if (stateBanner) {
            stateBanner.innerHTML = '📭 ยังไม่มีรายชื่อผู้ผ่านการอบรมในฐานข้อมูล — กรุณาไปที่ตารางโครงการแล้วกดปุ่ม <b>"👥 รายชื่อ"</b> เพื่อนำเข้าข้อมูลรายชื่อจาก Excel หรือวางจาก Clipboard ก่อนครับ';
            stateBanner.classList.remove('hidden');
        }
    } else {
        stateBanner?.classList.add('hidden');
    }

    const newPct = uniq > 0 ? ((newP / uniq) * 100).toFixed(1) : '0.0';
    const retPct = uniq > 0 ? ((retP / uniq) * 100).toFixed(1) : '0.0';

    document.getElementById('pkpi-enrollments').innerText = totalEnr.toLocaleString();
    document.getElementById('pkpi-unique').innerText = uniq.toLocaleString();
    document.getElementById('pkpi-new').innerText = newP.toLocaleString();
    document.getElementById('pkpi-new-pct').innerText = `${newPct}%`;
    document.getElementById('pkpi-returning').innerText = retP.toLocaleString();
    document.getElementById('pkpi-returning-pct').innerText = `${retPct}%`;
    const retSplitEl = document.getElementById('pkpi-returning-split');
    if (retSplitEl) {
        if (retP > 0 && (retSameP + retCrossP + retBothP) > 0) {
            const splitParts = [`🎯 กีฬาเดิม: ${retSameP.toLocaleString()}`, `🔀 ข้ามกีฬา: ${retCrossP.toLocaleString()}`];
            if (retBothP > 0) splitParts.push(`ทั้งคู่: ${retBothP.toLocaleString()}`);
            retSplitEl.innerText = splitParts.join(' • ');
        } else {
            retSplitEl.innerText = retP > 0 ? 'เคยผ่านการอบรมมาก่อนแล้ว' : 'ยังไม่มีบุคลากรเดิมในช่วงนี้';
        }
    }
    document.getElementById('pkpi-new-desc').innerText = yrFilter
        ? `ยังไม่เคยมีประวัติผ่านอบรมก่อนปีงบ ${yrFilter}`
        : 'อบรม 1 โครงการ (ยังไม่พบประวัติต่อเนื่องหลายครั้ง)';
    document.getElementById('pkpi-upgraded-note').innerText = `⬆️ อัปเกรดระดับ (L1→L3): ${upgP.toLocaleString()} คน`;

    const baselineNote = document.getElementById('personnelBaselineNote');
    if (baselineNote) {
        if (l2l3NoteCnt > 0) {
            baselineNote.innerHTML = `💡 <b>ข้อสังเกตข้อมูลตั้งต้น (Baseline):</b> มีบุคคลหน้าใหม่ในระบบจำนวน <b>${l2l3NoteCnt.toLocaleString()} คน</b> ที่ประวัติแรกสุดในระบบเริ่มที่ระดับ <b>L2 หรือ L3</b> (อาจเป็นบุคลากรเดิมที่ผ่าน L1 ก่อนเปิดใช้งานระบบ — สามารถนำเข้ารายชื่อย้อนหลังปีก่อนๆ เพื่อเชื่อมเส้นทางอัตโนมัติได้)`;
            baselineNote.classList.remove('hidden');
        } else {
            baselineNote.classList.add('hidden');
        }
    }

    renderPersonnelCharts(res.yearlySeries || [], res.demographics || {});
    renderPersonnelDirectoryTable();
    renderPersonnelByAssocTable();
}

function renderPersonnelCharts(yearlySeries, demographics) {
    const barCanvas = document.getElementById('personnelYearlyChart');
    if (barCanvas) {
        if (personnelYearlyChartInstance) personnelYearlyChartInstance.destroy();
        personnelYearlyChartInstance = new Chart(barCanvas.getContext('2d'), {
            type: 'bar',
            data: {
                labels: yearlySeries.map(s => `ปีงบ ${s.fiscalYear}`),
                datasets: [
                    { label: '🆕 บุคลากรหน้าใหม่ (คน)', data: yearlySeries.map(s => s.newPersons), backgroundColor: '#10b981', borderRadius: 6 },
                    { label: '🔁 บุคลากรเดิม / ต่อยอด (คน)', data: yearlySeries.map(s => s.returningPersons), backgroundColor: '#4f46e5', borderRadius: 6 }
                ]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { position: 'top' }, datalabels: { color: '#ffffff', font: { weight: 'bold', size: 11 }, formatter: v => v > 0 ? v : null } },
                scales: { x: { stacked: true }, y: { stacked: true, beginAtZero: true, ticks: { precision: 0 } } }
            }
        });
    }

    const hl = (demographics && demographics.highestLevel) || {};
    const levelCanvas = document.getElementById('personnelLevelChart');
    if (levelCanvas) {
        if (personnelLevelChartInstance) personnelLevelChartInstance.destroy();
        personnelLevelChartInstance = new Chart(levelCanvas.getContext('2d'), {
            type: 'doughnut',
            data: {
                labels: ['L1 (พื้นฐาน)', 'L2 (กลาง)', 'L3 (สูง)', 'อื่นๆ', 'รอระบุระดับ'],
                datasets: [{
                    data: [hl.L1 || 0, hl.L2 || 0, hl.L3 || 0, hl['อื่นๆ'] || 0, hl.unassigned || 0],
                    backgroundColor: ['#10b981', '#f59e0b', '#8b5cf6', '#64748b', '#e11d48'],
                    borderWidth: 2
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                cutout: '60%',
                plugins: {
                    legend: { position: 'right' },
                    datalabels: { color: '#ffffff', font: { weight: 'bold', size: 11 }, formatter: v => v > 0 ? v : null }
                }
            }
        });
    }

    const pillsEl = document.getElementById('personnelDemographicsPills');
    if (pillsEl) {
        const g = demographics.gender || {};
        const rt = demographics.roleType || {};
        const gHtml = [
            `<span class="px-2.5 py-1 rounded-full bg-blue-50 text-blue-800 border border-blue-200 font-semibold">👨 ชาย: <b>${(g['ชาย'] || 0).toLocaleString()}</b></span>`,
            `<span class="px-2.5 py-1 rounded-full bg-pink-50 text-pink-800 border border-pink-200 font-semibold">👩 หญิง: <b>${(g['หญิง'] || 0).toLocaleString()}</b></span>`
        ];
        if (g['ไม่ระบุ']) gHtml.push(`<span class="px-2.5 py-1 rounded-full bg-gray-100 text-gray-700 font-medium">ไม่ระบุเพศ: ${g['ไม่ระบุ'].toLocaleString()}</span>`);
        Object.keys(rt).forEach(roleName => {
            gHtml.push(`<span class="px-2.5 py-1 rounded-full bg-slate-100 text-slate-800 border border-slate-200 font-medium">${escapeHtml(roleName)}: <b>${rt[roleName].toLocaleString()}</b></span>`);
        });
        pillsEl.innerHTML = gHtml.join('');
    }
}

function getPersLevelBadgeHtml(lv) {
    if (lv === 'L1') return '<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-700">🟢 L1</span>';
    if (lv === 'L2') return '<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800">🟡 L2</span>';
    if (lv === 'L3') return '<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-purple-100 text-purple-800">🟣 L3</span>';
    if (lv === 'อื่นๆ') return '<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700">⚪ อื่นๆ</span>';
    return '<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-gray-100 text-gray-500">-</span>';
}

function formatShortSportLabel(name) {
    let s = String(name || '').trim();
    if (!s) return '-';
    s = s.replace(/ในพระบรมราชูปถัมภ์/g, '')
        .replace(/ในพระราชูปถัมภ์/g, '')
        .replace(/แห่งประเทศไทย/g, '')
        .trim();
    if (s.startsWith('สมาคมกีฬา')) {
        const rest = s.slice('สมาคมกีฬา'.length).trim();
        if (rest) s = rest;
    }
    s = s.replace(/\s+/g, ' ').trim() || String(name || '').trim();
    return s.length > 26 ? `${s.slice(0, 25)}…` : s;
}

function deriveSportsTrained(person) {
    if (person && Array.isArray(person.sportsTrained) && person.sportsTrained.length > 0) {
        return person.sportsTrained;
    }
    const map = {};
    const order = [];
    const rankMap = { L1: 1, L2: 2, L3: 3 };
    const hist = (person && Array.isArray(person.history)) ? person.history : [];
    hist.forEach(h => {
        if (!h || !h.isPassed) return;
        const sp = h.subCategory || 'ไม่ระบุสมาคม';
        if (!map[sp]) {
            map[sp] = { subCategory: sp, count: 0, highestLevel: 'unassigned', _r: -1 };
            order.push(sp);
        }
        map[sp].count++;
        const r = rankMap[h.trainingLevel] || 0;
        if (r > map[sp]._r) {
            map[sp]._r = r;
            map[sp].highestLevel = h.trainingLevel || 'unassigned';
        }
    });
    return order.map(sp => ({ subCategory: map[sp].subCategory, count: map[sp].count, highestLevel: map[sp].highestLevel }));
}

function renderPersonnelSportBadgesHtml(sportsTrained) {
    const list = Array.isArray(sportsTrained) ? sportsTrained : [];
    if (list.length === 0) return '<span class="text-xs text-gray-400">-</span>';
    const isMulti = list.length >= 2;
    const shown = list.slice(0, 3);
    const pills = shown.map(s => {
        const full = String(s.subCategory || 'ไม่ระบุสมาคม');
        const shortLabel = formatShortSportLabel(full);
        const cnt = parseSafeNumber(s.count) || 1;
        const lvlNote = s.highestLevel && s.highestLevel !== 'unassigned' ? ` • สูงสุด ${s.highestLevel}` : '';
        const title = `${full} (ผ่าน ${cnt} ครั้ง${lvlNote})`;
        const cls = isMulti
            ? 'bg-teal-50 text-teal-800 border-teal-200'
            : (cnt >= 2 ? 'bg-indigo-50 text-indigo-800 border-indigo-200' : 'bg-slate-100 text-slate-700 border-slate-200');
        const cntTag = cnt > 1 ? ` <span class="opacity-75 font-mono">×${cnt}</span>` : '';
        return `<span class="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full border text-[10px] font-semibold ${cls}" title="${escapeHtml(title)}">🏅 ${escapeHtml(shortLabel)}${cntTag}</span>`;
    });
    if (list.length > 3) {
        const restTitle = list.slice(3).map(s => `${s.subCategory} (×${parseSafeNumber(s.count) || 1})`).join(', ');
        pills.push(`<span class="inline-flex items-center px-2 py-0.5 rounded-full border bg-gray-100 text-gray-700 border-gray-300 text-[10px] font-bold" title="${escapeHtml(restTitle)}">+${list.length - 3} กีฬา</span>`);
    }
    return `<div class="flex flex-wrap gap-1 max-w-[260px]">${pills.join('')}</div>`;
}

function renderPersonnelDirectoryTable() {
    const tbody = document.getElementById('personnelDirectoryBody');
    const infoEl = document.getElementById('personnelDirCountInfo');
    if (!tbody || !personnelAnalyticsCache) return;
    const list = personnelAnalyticsCache.directory || [];
    const totalMatched = parseSafeNumber(personnelAnalyticsCache.totalMatchedPersons);

    if (infoEl) {
        infoEl.innerText = totalMatched > list.length
            ? `แสดง ${list.length.toLocaleString()} จากทั้งหมด ${totalMatched.toLocaleString()} คน (ใช้ช่องค้นหาหรือตัวกรองเพื่อเจาะจงรายคน)`
            : `พบทั้งหมด ${list.length.toLocaleString()} คน`;
    }

    if (list.length === 0) {
        tbody.innerHTML = '<tr><td colspan="8" class="p-6 text-center text-gray-400">ไม่พบประวัติบุคลากรที่ตรงกับเงื่อนไข</td></tr>';
        return;
    }

    tbody.innerHTML = list.map((p, idx) => {
        const fullName = `${p.prefix || ''}${p.firstName || ''} ${p.lastName || ''}`.trim();
        const sports = deriveSportsTrained(p);
        const sportCount = parseSafeNumber(p.distinctSportsCount) || sports.length;
        const rType = p.returningType || (p.isReturning ? (sportCount >= 2 ? 'cross_sport' : 'same_sport') : 'new');

        let statusBadge = `<span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-700">🆕 หน้าใหม่</span>`;
        let retSubPill = '';
        if (p.isReturning) {
            const isCrossOnly = rType === 'cross_sport';
            const badgeCls = isCrossOnly ? 'bg-teal-100 text-teal-800' : 'bg-indigo-100 text-indigo-800';
            statusBadge = `<span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold ${badgeCls}">🔁 เดิม (${p.totalPassedCount} ครั้ง)</span>`;
            if (rType === 'both') {
                retSubPill = '<div class="mt-1"><span class="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-sky-50 text-sky-800 border border-sky-200">🎯 กีฬาเดิม + 🔀 ข้ามกีฬา</span></div>';
            } else if (isCrossOnly) {
                retSubPill = `<div class="mt-1"><span class="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-teal-50 text-teal-800 border border-teal-200">🔀 ข้ามกีฬา (${sportCount} กีฬา)</span></div>`;
            } else {
                retSubPill = '<div class="mt-1"><span class="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-indigo-50 text-indigo-800 border border-indigo-200">🎯 กีฬาเดิม</span></div>';
            }
        }
        const upgPill = p.isUpgraded
            ? '<div class="mt-1"><span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-purple-100 text-purple-800">⬆️ อัปเกรดระดับ</span></div>'
            : (p.l2l3FirstSeen ? '<div class="mt-1"><span class="px-1.5 py-0.5 rounded text-[10px] bg-amber-50 text-amber-800 border border-amber-200" title="ยังไม่พบประวัติ L1 ในระบบ">เริ่มที่ L2/L3</span></div>' : '');
        const sportsHtml = renderPersonnelSportBadgesHtml(sports);
        const trailHtml = (p.levelTrail && p.levelTrail.length > 0)
            ? p.levelTrail.map(lv => getPersLevelBadgeHtml(lv)).join(' <span class="text-gray-400 text-[10px]">→</span> ')
            : getPersLevelBadgeHtml(p.highestLevel);
        const idBadge = p.hasCitizenId
            ? `<span class="font-mono text-[11px] text-gray-600">${escapeHtml(p.citizenId || '-')}</span>`
            : '<span class="text-[10px] text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded">จับคู่ด้วยชื่อ-สกุล</span>';
        const yrSpan = p.firstFiscalYear === p.latestFiscalYear
            ? `ปี ${p.firstFiscalYear}`
            : `ปี ${p.firstFiscalYear} → ${p.latestFiscalYear}`;
        const safeKey = escapeJsString(p.personKey);

        return `<tr class="hover:bg-blue-50/40">
            <td class="p-3 text-center text-gray-400 font-mono">${idx + 1}</td>
            <td class="p-3">
                <div class="font-bold text-gray-800">${escapeHtml(fullName || '-')}</div>
                <div class="mt-0.5">${idBadge}</div>
            </td>
            <td class="p-3 text-center">${statusBadge}${retSubPill}${upgPill}</td>
            <td class="p-3">${sportsHtml}</td>
            <td class="p-3"><div class="flex items-center flex-wrap gap-1">${trailHtml}</div></td>
            <td class="p-3 text-xs">
                <div class="font-medium text-gray-800">${escapeHtml(p.roleType || '-')} (${escapeHtml(p.gender || '-')})</div>
                <div class="text-gray-500">${escapeHtml(p.organization || '-')}${p.province ? ` • ${escapeHtml(p.province)}` : ''}</div>
            </td>
            <td class="p-3 text-center text-xs font-mono text-gray-700 whitespace-nowrap">${escapeHtml(yrSpan)}</td>
            <td class="p-3 text-center">
                <button type="button" onclick="openPersonnelDetailModal('${safeKey}')" class="px-2.5 py-1 bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-200 rounded-lg text-xs font-bold transition whitespace-nowrap">📜 Timeline</button>
            </td>
        </tr>`;
    }).join('');
}

function renderPersonnelByAssocTable() {
    const tbody = document.getElementById('personnelByAssocBody');
    if (!tbody || !personnelAnalyticsCache) return;
    const q = String((document.getElementById('personnelAssocTableSearch') || {}).value || '').trim().toLowerCase();
    const list = (personnelAnalyticsCache.byAssociation || []).filter(r => !q || String(r.subCategory || '').toLowerCase().includes(q));

    if (list.length === 0) {
        tbody.innerHTML = '<tr><td colspan="8" class="p-6 text-center text-gray-400">ไม่พบข้อมูลสรุปรายสมาคม</td></tr>';
        return;
    }

    tbody.innerHTML = list.map((r, idx) => {
        const u = parseSafeNumber(r.uniquePersons);
        const sameCnt = r.returningSameSport != null ? parseSafeNumber(r.returningSameSport) : parseSafeNumber(r.returningPersons);
        const crossCnt = parseSafeNumber(r.returningCrossSport);
        const newPct = u > 0 ? ((r.newPersons / u) * 100).toFixed(0) : '0';
        const samePct = u > 0 ? ((sameCnt / u) * 100).toFixed(0) : '0';
        const crossPct = u > 0 ? ((crossCnt / u) * 100).toFixed(0) : '0';
        return `<tr class="hover:bg-blue-50/40">
            <td class="p-3 text-center text-gray-400 font-mono">${idx + 1}</td>
            <td class="p-3 font-medium text-gray-800">${escapeHtml(r.subCategory)}</td>
            <td class="p-3 text-right font-mono">${r.enrollments.toLocaleString()}</td>
            <td class="p-3 text-right font-mono font-bold text-gray-900">${u.toLocaleString()}</td>
            <td class="p-3 text-right font-mono font-bold text-emerald-700">${r.newPersons.toLocaleString()} <span class="text-[10px] font-normal text-gray-500">(${newPct}%)</span></td>
            <td class="p-3 text-right font-mono font-bold text-indigo-700">${sameCnt.toLocaleString()} <span class="text-[10px] font-normal text-gray-500">(${samePct}%)</span></td>
            <td class="p-3 text-right font-mono font-bold text-teal-700">${crossCnt.toLocaleString()} <span class="text-[10px] font-normal text-gray-500">(${crossPct}%)</span></td>
            <td class="p-3 text-right font-mono font-bold text-purple-700">${r.upgradedPersons.toLocaleString()}</td>
        </tr>`;
    }).join('');
}

function openPersonnelDetailModal(personKey) {
    if (!personnelAnalyticsCache || !Array.isArray(personnelAnalyticsCache.directory)) return;
    const p = personnelAnalyticsCache.directory.find(item => item.personKey === personKey);
    if (!p) { showToast('ไม่พบข้อมูลประวัติบุคคลนี้', true); return; }

    const fullName = `${p.prefix || ''}${p.firstName || ''} ${p.lastName || ''}`.trim();
    const sports = deriveSportsTrained(p);
    const sportCount = parseSafeNumber(p.distinctSportsCount) || sports.length;
    const rType = p.returningType || (p.isReturning ? (sportCount >= 2 ? 'cross_sport' : 'same_sport') : 'new');

    document.getElementById('persModalFullName').innerText = `🎓 ${fullName || '-'}`;
    const badgeEl = document.getElementById('persModalStatusBadge');
    if (badgeEl) {
        if (!p.isReturning) {
            badgeEl.className = 'text-xs px-2.5 py-0.5 rounded-full font-bold bg-emerald-500/30 border border-emerald-200/50 text-white';
            badgeEl.innerText = '🆕 บุคลากรหน้าใหม่';
        } else if (rType === 'both') {
            badgeEl.className = 'text-xs px-2.5 py-0.5 rounded-full font-bold bg-sky-500/30 border border-sky-200/50 text-white';
            badgeEl.innerText = `🔁 เดิม ${p.totalPassedCount} ครั้ง (🎯 กีฬาเดิม + 🔀 ข้ามกีฬา)`;
        } else if (rType === 'cross_sport') {
            badgeEl.className = 'text-xs px-2.5 py-0.5 rounded-full font-bold bg-teal-500/30 border border-teal-200/50 text-white';
            badgeEl.innerText = `🔁 เดิม ${p.totalPassedCount} ครั้ง (🔀 ข้ามกีฬา ${sportCount} กีฬา)`;
        } else {
            badgeEl.className = 'text-xs px-2.5 py-0.5 rounded-full font-bold bg-indigo-500/30 border border-indigo-200/50 text-white';
            badgeEl.innerText = `🔁 เดิม ${p.totalPassedCount} ครั้ง (🎯 กีฬาเดิม)`;
        }
    }
    document.getElementById('persModalSubInfo').innerText = `เลขบัตร (PDPA): ${p.citizenId || 'ไม่ได้ระบุ (จับคู่จากชื่อ-สกุล)'}${p.phone ? ' • 📞 ' + p.phone : ''}`;

    const modalSportsHtml = sports.length > 0
        ? `<div class="sm:col-span-3 p-3 rounded-xl bg-teal-50/60 border border-teal-200">
            <div class="text-xs text-teal-800 font-bold mb-1.5">🏅 ชนิดกีฬา / สมาคมที่ผ่านการอบรม (${sports.length} รายการ)</div>
            <div class="flex flex-wrap gap-1.5">${sports.map(s => `<span class="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white border border-teal-200 text-xs font-semibold text-teal-900">🏅 ${escapeHtml(s.subCategory)} <span class="text-[11px] font-mono text-teal-700">×${parseSafeNumber(s.count) || 1}</span></span>`).join('')}</div>
           </div>`
        : '';

    document.getElementById('persModalProfileMeta').innerHTML = `
        <div class="p-3 rounded-xl bg-gray-50 border border-gray-200"><div class="text-xs text-gray-400">ประเภทบุคลากร / เพศ</div><div class="font-bold text-gray-800 mt-0.5">${escapeHtml(p.roleType || '-')} (${escapeHtml(p.gender || '-')})</div></div>
        <div class="p-3 rounded-xl bg-gray-50 border border-gray-200"><div class="text-xs text-gray-400">สังกัด / จังหวัด</div><div class="font-bold text-gray-800 mt-0.5">${escapeHtml(p.organization || '-')}${p.province ? ` (${escapeHtml(p.province)})` : ''}</div></div>
        <div class="p-3 rounded-xl bg-indigo-50/70 border border-indigo-200"><div class="text-xs text-indigo-700 font-bold">ระดับสูงสุด / ผ่านสะสม</div><div class="mt-0.5 flex items-center gap-2">${getPersLevelBadgeHtml(p.highestLevel)} <span class="font-bold text-indigo-950">ผ่าน ${p.totalPassedCount} โครงการ</span></div></div>
        ${modalSportsHtml}
    `;

    const histBody = document.getElementById('personnelTimelineBody');
    const history = Array.isArray(p.history) ? p.history : [];
    histBody.innerHTML = history.map((h, i) => {
        const safePid = escapeJsString(h.projectId);
        const dotCls = h.entryType === 'new'
            ? 'bg-emerald-600 text-white'
            : h.entryType === 'returning'
                ? (h.isCrossSport ? 'bg-teal-600 text-white' : 'bg-indigo-600 text-white')
                : 'bg-gray-400 text-white';
        const stepPill = h.entryType === 'new'
            ? '<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-700">🆕 หน้าใหม่ (ครั้งแรก)</span>'
            : h.entryType === 'returning'
                ? (h.isCrossSport
                    ? `<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-teal-100 text-teal-800">🔀 ข้ามชนิดกีฬา (ครั้งที่ ${h.occurrenceNo})</span>`
                    : `<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-100 text-indigo-800">🎯 ต่อยอดกีฬาเดิม (ครั้งที่ ${h.sportOccurrenceNo || h.occurrenceNo} ในกีฬานี้)</span>`)
                : `<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-red-100 text-red-700">${escapeHtml(h.resultStatus)}</span>`;
        const upgTag = h.isLevelUpgrade
            ? '<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-purple-100 text-purple-800">⬆️ อัปเกรดระดับ</span>'
            : '';
        return `<div class="flex gap-3 items-start">
            <div class="w-7 h-7 rounded-full ${dotCls} flex items-center justify-center text-xs font-bold shrink-0 mt-1">${i + 1}</div>
            <div class="flex-1 p-3.5 rounded-xl border border-gray-200 bg-gray-50/60 space-y-1">
                <div class="flex flex-wrap items-center justify-between gap-2">
                    <div class="flex items-center gap-1.5 flex-wrap">
                        <span class="px-2 py-0.5 rounded bg-blue-100 text-blue-900 text-[11px] font-bold">ปีงบ ${escapeHtml(h.fiscalYear || '-')}</span>
                        ${getPersLevelBadgeHtml(h.trainingLevel)}
                        ${stepPill}
                        ${upgTag}
                    </div>
                    <button type="button" onclick="closePersonnelDetailModal(); openProjectDetailModal('${safePid}');" class="font-mono text-xs font-bold text-blue-700 hover:underline">${escapeHtml(h.projectId)}</button>
                </div>
                <div class="font-bold text-gray-800 text-xs sm:text-sm">${escapeHtml(h.subCategory || '-')}</div>
                ${h.projectName && h.projectName !== '-' ? `<div class="text-xs text-gray-600">${escapeHtml(h.projectName)}</div>` : ''}
                <div class="flex flex-wrap gap-x-4 gap-y-0.5 text-[11px] text-gray-500 pt-0.5">
                    <span>📅 ${escapeHtml(formatIsoToThaiShort(h.startDate))}</span>
                    <span>👤 ${escapeHtml(h.roleType || '-')}</span>
                    ${h.certificateNo ? `<span>📜 วุฒิบัตร: <b class="font-mono text-gray-700">${escapeHtml(h.certificateNo)}</b></span>` : ''}
                </div>
            </div>
        </div>`;
    }).join('');

    const modal = document.getElementById('personnelDetailModal');
    const content = document.getElementById('personnelDetailModalContent');
    modal.classList.remove('hidden');
    setTimeout(() => content.classList.remove('scale-95', 'opacity-0'), 10);
}

function closePersonnelDetailModal() {
    const modal = document.getElementById('personnelDetailModal');
    const content = document.getElementById('personnelDetailModalContent');
    if (!modal || modal.classList.contains('hidden')) return;
    content.classList.add('scale-95', 'opacity-0');
    setTimeout(() => modal.classList.add('hidden'), 200);
}

function exportPersonnelByAssocExcel() {
    if (!personnelAnalyticsCache || !Array.isArray(personnelAnalyticsCache.byAssociation) || personnelAnalyticsCache.byAssociation.length === 0) {
        showToast('ยังไม่มีข้อมูลสรุปรายสมาคมให้ Export', true);
        return;
    }
    const yrFilter = (document.getElementById('globalFilterYear') || {}).value || '';
    const yrLabel = yrFilter ? `ปีงบ_${yrFilter}` : 'รวมทุกปีงบ';
    const kpi = personnelAnalyticsCache.kpi || {};
    const headers = ['ลำดับ', 'สมาคมกีฬา / หลักสูตร', 'ผ่านอบรม (ครั้ง)', 'บุคลากรไม่ซ้ำคน (Unique)', 'หน้าใหม่ (คน)', 'สัดส่วนหน้าใหม่ (%)', 'เดิม-กีฬาเดิม (คน)', 'สัดส่วนกีฬาเดิม (%)', 'เดิม-ข้ามกีฬา (คน)', 'สัดส่วนข้ามกีฬา (%)', 'อัปเกรดระดับ L1→L3 (คน)'];
    const aoa = [headers];
    personnelAnalyticsCache.byAssociation.forEach((r, idx) => {
        const u = parseSafeNumber(r.uniquePersons);
        const sameCnt = r.returningSameSport != null ? parseSafeNumber(r.returningSameSport) : parseSafeNumber(r.returningPersons);
        const crossCnt = parseSafeNumber(r.returningCrossSport);
        const newPct = u > 0 ? Number(((r.newPersons / u) * 100).toFixed(1)) : 0;
        const samePct = u > 0 ? Number(((sameCnt / u) * 100).toFixed(1)) : 0;
        const crossPct = u > 0 ? Number(((crossCnt / u) * 100).toFixed(1)) : 0;
        aoa.push([idx + 1, r.subCategory, r.enrollments, u, r.newPersons, newPct, sameCnt, samePct, crossCnt, crossPct, r.upgradedPersons]);
    });
    aoa.push([]);
    const totUniq = parseSafeNumber(kpi.uniquePersons);
    const totRetSame = kpi.returningSameSportPersons != null ? parseSafeNumber(kpi.returningSameSportPersons) : parseSafeNumber(kpi.returningPersons);
    const totRetCross = parseSafeNumber(kpi.returningCrossSportPersons);
    const totRetBoth = parseSafeNumber(kpi.returningBothPersons);
    const totNewPct = totUniq > 0 ? Number(((parseSafeNumber(kpi.newPersons) / totUniq) * 100).toFixed(1)) : 0;
    const totSamePct = totUniq > 0 ? Number(((totRetSame / totUniq) * 100).toFixed(1)) : 0;
    const totCrossPct = totUniq > 0 ? Number(((totRetCross / totUniq) * 100).toFixed(1)) : 0;
    const bothNote = totRetBoth > 0 ? `; เดิมทั้ง 2 แบบ ${totRetBoth} คน` : '';
    aoa.push(['รวมทั้งระบบ', `(Unique จริงข้ามสมาคมอาจน้อยกว่าผลรวมรายแถว${bothNote})`, parseSafeNumber(kpi.totalEnrollments), totUniq, parseSafeNumber(kpi.newPersons), totNewPct, totRetSame, totSamePct, totRetCross, totCrossPct, parseSafeNumber(kpi.upgradedPersons)]);

    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.aoa_to_sheet(aoa);
    ws['!cols'] = [{ wch: 8 }, { wch: 45 }, { wch: 16 }, { wch: 22 }, { wch: 15 }, { wch: 18 }, { wch: 17 }, { wch: 18 }, { wch: 17 }, { wch: 18 }, { wch: 20 }];
    XLSX.utils.book_append_sheet(wb, ws, 'หน้าใหม่_vs_เดิม');
    XLSX.writeFile(wb, `สรุปบุคลากรหน้าใหม่_vs_เดิม_${yrLabel}_SRTD.xlsx`);
    showToast('Export รายงานบุคลากรหน้าใหม่ vs เดิมเรียบร้อยแล้ว');
}

function exportPersonnelExecutivePdf() {
    if (!isLoggedIn()) {
        showToast('กรุณาเข้าสู่ระบบก่อนใช้งานรายงาน PDF บุคลากร', true);
        openLoginModal();
        return;
    }
    if (!personnelAnalyticsCache || !personnelAnalyticsCache.hasAnyData) {
        showToast('ยังไม่มีข้อมูลทะเบียนประวัติบุคลากรสำหรับสร้างรายงาน PDF', true);
        return;
    }

    const res = personnelAnalyticsCache;
    const kpi = res.kpi || {};
    const totalEnr = parseSafeNumber(kpi.totalEnrollments);
    const uniq = parseSafeNumber(kpi.uniquePersons);
    const newP = parseSafeNumber(kpi.newPersons);
    const retP = parseSafeNumber(kpi.returningPersons);
    const retSameP = kpi.returningSameSportPersons != null ? parseSafeNumber(kpi.returningSameSportPersons) : retP;
    const retCrossP = parseSafeNumber(kpi.returningCrossSportPersons);
    const retBothP = parseSafeNumber(kpi.returningBothPersons);
    const upgP = parseSafeNumber(kpi.upgradedPersons);
    const newPct = uniq > 0 ? ((newP / uniq) * 100).toFixed(1) : '0.0';
    const retPct = uniq > 0 ? ((retP / uniq) * 100).toFixed(1) : '0.0';
    const retSamePct = uniq > 0 ? ((retSameP / uniq) * 100).toFixed(1) : '0.0';
    const retCrossPct = uniq > 0 ? ((retCrossP / uniq) * 100).toFixed(1) : '0.0';

    const yrFilter = (document.getElementById('globalFilterYear') || {}).value || '';
    const assocFilter = (document.getElementById('personnelAssocFilter') || {}).value || '';
    const roleFilter = (document.getElementById('personnelRoleFilter') || {}).value || '';
    const levelFilter = (document.getElementById('personnelLevelFilter') || {}).value || '';
    const statusFilter = (document.getElementById('personnelStatusFilter') || {}).value || '';
    const statusLabels = {
        new: 'เฉพาะหน้าใหม่',
        returning: 'เฉพาะบุคลากรเดิม',
        returning_same: 'เดิมในชนิดกีฬาเดียวกัน',
        returning_cross: 'เดิมข้ามชนิดกีฬา',
        multi_sport: 'ผ่านหลายชนิดกีฬา (≥2 กีฬา)',
        upgraded: 'เฉพาะผู้อัปเกรดระดับ'
    };
    const scopeParts = [
        yrFilter ? `ปีงบประมาณ พ.ศ. ${yrFilter}` : 'ทุกปีงบประมาณ',
        assocFilter || 'ทุกสมาคม/หลักสูตร',
        roleFilter ? `ประเภท: ${roleFilter}` : '',
        levelFilter ? `ระดับ: ${levelFilter}` : '',
        statusFilter ? (statusLabels[statusFilter] || statusFilter) : ''
    ].filter(Boolean);
    const scopeLabel = scopeParts.join(' • ');
    const printedAt = new Date().toLocaleString('th-TH', { year: 'numeric', month: 'short', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false }) + ' น.';

    const yearlyRows = (Array.isArray(res.yearlySeries) ? res.yearlySeries : []).map(s => {
        const yrTot = parseSafeNumber(s.newPersons) + parseSafeNumber(s.returningPersons);
        const yNewPct = yrTot > 0 ? ((parseSafeNumber(s.newPersons) / yrTot) * 100).toFixed(1) : '0.0';
        const yRetPct = yrTot > 0 ? ((parseSafeNumber(s.returningPersons) / yrTot) * 100).toFixed(1) : '0.0';
        return `<tr>
            <td class="text-center"><b>ปีงบ ${escapeHtml(s.fiscalYear)}</b></td>
            <td class="text-right">${yrTot.toLocaleString()}</td>
            <td class="text-right" style="color:#047857;font-weight:700">${parseSafeNumber(s.newPersons).toLocaleString()} (${yNewPct}%)</td>
            <td class="text-right" style="color:#4338ca;font-weight:700">${parseSafeNumber(s.returningPersons).toLocaleString()} (${yRetPct}%)</td>
        </tr>`;
    }).join('') || '<tr><td colspan="4" class="text-center">ไม่มีข้อมูลรายปี</td></tr>';

    const demo = res.demographics || {};
    const hl = demo.highestLevel || {};
    const gender = demo.gender || {};
    const assocList = Array.isArray(res.byAssociation) ? res.byAssociation : [];
    const assocRows = assocList.map((r, i) => {
        const u = parseSafeNumber(r.uniquePersons);
        const sameCnt = r.returningSameSport != null ? parseSafeNumber(r.returningSameSport) : parseSafeNumber(r.returningPersons);
        const crossCnt = parseSafeNumber(r.returningCrossSport);
        const np = u > 0 ? ((parseSafeNumber(r.newPersons) / u) * 100).toFixed(1) : '0.0';
        const sp = u > 0 ? ((sameCnt / u) * 100).toFixed(1) : '0.0';
        const cp = u > 0 ? ((crossCnt / u) * 100).toFixed(1) : '0.0';
        return `<tr>
            <td class="text-center">${i + 1}</td>
            <td>${escapeHtml(r.subCategory || '-')}</td>
            <td class="text-right">${parseSafeNumber(r.enrollments).toLocaleString()}</td>
            <td class="text-right"><b>${u.toLocaleString()}</b></td>
            <td class="text-right" style="color:#047857;font-weight:700">${parseSafeNumber(r.newPersons).toLocaleString()} (${np}%)</td>
            <td class="text-right" style="color:#4338ca;font-weight:700">${sameCnt.toLocaleString()} (${sp}%)</td>
            <td class="text-right" style="color:#0f766e;font-weight:700">${crossCnt.toLocaleString()} (${cp}%)</td>
            <td class="text-right" style="color:#7e22ce;font-weight:700">${parseSafeNumber(r.upgradedPersons).toLocaleString()}</td>
        </tr>`;
    }).join('') || '<tr><td colspan="8" class="text-center">ไม่มีข้อมูลรายสมาคม</td></tr>';

    const html = `<!DOCTYPE html>
<html lang="th">
<head>
<meta charset="UTF-8">
<title>รายงานผู้บริหาร: ทะเบียนบุคลากรหน้าใหม่ vs เดิม SRTD</title>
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
.hdr h1 { margin: 0 0 3px; font-size: 15.5px; }
.kpi { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; margin-bottom: 12px; }
.card { border: 1px solid #e5e7eb; border-radius: 8px; padding: 8px 10px; background: #f8fafc; }
.lbl { font-size: 9.5px; color: #64748b; font-weight: 600; }
.val { font-size: 15px; font-weight: 700; color: #1e3a8a; margin-top: 2px; }
.sub { font-size: 9px; color: #64748b; margin-top: 2px; }
.two-col { display: grid; grid-template-columns: 1.2fr 1fr; gap: 10px; margin-bottom: 12px; }
.box { border: 1px solid #e5e7eb; border-radius: 8px; padding: 10px; background: #fff; }
.box h3 { margin: 0 0 6px; font-size: 11.5px; color: #1e3a8a; border-bottom: 1px solid #e5e7eb; padding-bottom: 4px; }
table { width: 100%; border-collapse: collapse; font-size: 10px; }
th { background: #1e3a8a; color: #fff; padding: 5px 6px; border: 1px solid #1e40af; text-align: left; }
td { padding: 5px 6px; border: 1px solid #e5e7eb; vertical-align: top; }
tr { break-inside: avoid; }
tbody tr:nth-child(even) { background: #f8fafc; }
tfoot td { background: #eff6ff; font-weight: 700; color: #1e3a8a; }
.text-center { text-align: center; }
.text-right { text-align: right; }
.pill { display: inline-block; padding: 2px 7px; border-radius: 999px; background: #f1f5f9; border: 1px solid #cbd5e1; font-size: 9.5px; margin: 2px 4px 2px 0; }
@media print { body { background: #fff; padding: 0; } .wrap { box-shadow: none; padding: 0; max-width: 100%; } .no-print { display: none !important; } }
</style>
</head>
<body>
<div class="bar no-print">
    <div>📄 ตัวอย่างรายงานผู้บริหาร: ทะเบียนบุคลากรหน้าใหม่ vs เดิม (A4 แนวนอน)</div>
    <div><button class="btn-p" onclick="window.print()">🖨️ บันทึกเป็น PDF / พิมพ์</button><button class="btn-c" onclick="window.close()">✖ ปิด</button></div>
</div>
<div class="wrap">
    <div class="hdr">
<div>
    <h1>🎓 รายงานทะเบียนประวัติบุคลากรกีฬา (หน้าใหม่ vs บุคลากรเดิม) — SRTD</h1>
    <div style="font-size:10.5px;opacity:.92">ขอบเขต: ${escapeHtml(scopeLabel)}</div>
</div>
<div style="text-align:right;font-size:10px"><div><b>พิมพ์เมื่อ:</b> ${escapeHtml(printedAt)}</div><div><b>โดย:</b> ${escapeHtml((currentUser && currentUser.displayName) || '-')}</div></div>
    </div>
    <div class="kpi">
<div class="card"><div class="lbl">ผ่านอบรมสะสม (ครั้ง/ที่นั่ง)</div><div class="val">${totalEnr.toLocaleString()}</div><div class="sub">นับผู้มีผลประเมิน "ผ่านการอบรม"</div></div>
<div class="card"><div class="lbl">บุคลากรตัวจริงไม่ซ้ำคน (Unique)</div><div class="val">${uniq.toLocaleString()} คน</div><div class="sub">จับคู่เลขบัตร 13 หลัก + ชื่อ-สกุล</div></div>
<div class="card"><div class="lbl">🆕 บุคลากรหน้าใหม่</div><div class="val" style="color:#047857">${newP.toLocaleString()} คน (${newPct}%)</div><div class="sub">ยังไม่เคยมีประวัติอบรมในปีก่อน</div></div>
<div class="card"><div class="lbl">🔁 บุคลากรเดิม (ต่อยอด)</div><div class="val" style="color:#4338ca">${retP.toLocaleString()} คน (${retPct}%)</div><div class="sub">🎯 กีฬาเดิม ${retSameP.toLocaleString()} • 🔀 ข้ามกีฬา ${retCrossP.toLocaleString()}${retBothP > 0 ? ` • ทั้งคู่ ${retBothP.toLocaleString()}` : ''} • ⬆️ อัปเกรด ${upgP.toLocaleString()}</div></div>
    </div>
    <div class="two-col">
<div class="box">
    <h3>📊 สรุปบุคลากรหน้าใหม่ vs เดิม แยกรายปีงบประมาณ</h3>
    <table>
        <thead><tr><th class="text-center">ปีงบประมาณ</th><th class="text-right">รวม (Unique)</th><th class="text-right">🆕 หน้าใหม่</th><th class="text-right">🔁 เดิม</th></tr></thead>
        <tbody>${yearlyRows}</tbody>
    </table>
</div>
<div class="box">
    <h3>🏅 โครงสร้างระดับสูงสุด (L1–L3) &amp; ประชากร</h3>
    <div>
        <span class="pill">🟢 L1 พื้นฐาน: <b>${parseSafeNumber(hl.L1).toLocaleString()}</b></span>
        <span class="pill">🟡 L2 กลาง: <b>${parseSafeNumber(hl.L2).toLocaleString()}</b></span>
        <span class="pill">🟣 L3 สูง: <b>${parseSafeNumber(hl.L3).toLocaleString()}</b></span>
        <span class="pill">⚪ อื่นๆ: <b>${parseSafeNumber(hl['อื่นๆ']).toLocaleString()}</b></span>
        <span class="pill">รอระบุระดับ: <b>${parseSafeNumber(hl.unassigned).toLocaleString()}</b></span>
    </div>
    <div style="margin-top:6px">
        <span class="pill">👨 ชาย: <b>${parseSafeNumber(gender['ชาย']).toLocaleString()}</b></span>
        <span class="pill">👩 หญิง: <b>${parseSafeNumber(gender['หญิง']).toLocaleString()}</b></span>
        ${gender['ไม่ระบุ'] ? `<span class="pill">ไม่ระบุเพศ: <b>${parseSafeNumber(gender['ไม่ระบุ']).toLocaleString()}</b></span>` : ''}
    </div>
    <div style="margin-top:6px;font-size:9.5px;color:#64748b">* บุคลากร 1 คนที่เข้าอบรมหลายสมาคมจะนับเป็น Unique ในแต่ละสมาคมแยกกัน แต่รวมทั้งระบบจะตัดซ้ำให้เหลือตัวจริง</div>
</div>
    </div>
    <div class="box">
<h3>📋 รายละเอียดบุคลากรหน้าใหม่ vs เดิม แยกรายสมาคมกีฬา / หลักสูตร (${assocList.length} รายการ)</h3>
<table>
    <thead>
        <tr>
            <th class="text-center" style="width:28px">#</th>
            <th>สมาคมกีฬา / หลักสูตร</th>
            <th class="text-right" style="width:75px">ผ่าน (ครั้ง)</th>
            <th class="text-right" style="width:80px">ไม่ซ้ำคน</th>
            <th class="text-right" style="width:90px">🆕 หน้าใหม่</th>
            <th class="text-right" style="width:92px">🎯 เดิม (กีฬาเดิม)</th>
            <th class="text-right" style="width:92px">🔀 เดิม (ข้ามกีฬา)</th>
            <th class="text-right" style="width:76px">⬆️ อัปเกรด</th>
        </tr>
    </thead>
    <tbody>${assocRows}</tbody>
    <tfoot>
        <tr>
            <td colspan="2">รวมทั้งระบบ (ตัดซ้ำข้ามสมาคมแล้ว${retBothP > 0 ? ` • เดิมทั้ง 2 แบบ ${retBothP.toLocaleString()} คน` : ''})</td>
            <td class="text-right">${totalEnr.toLocaleString()}</td>
            <td class="text-right">${uniq.toLocaleString()}</td>
            <td class="text-right">${newP.toLocaleString()} (${newPct}%)</td>
            <td class="text-right">${retSameP.toLocaleString()} (${retSamePct}%)</td>
            <td class="text-right">${retCrossP.toLocaleString()} (${retCrossPct}%)</td>
            <td class="text-right">${upgP.toLocaleString()}</td>
        </tr>
    </tfoot>
</table>
    </div>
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

function downloadTemplate() {
    const headers = ["รหัส ID โครงการ", "หมวดหมู่หลัก", "หลักสูตร/สมาคม", "ระดับโครงการ", "ระดับหลักสูตร (L1/L2/L3/อื่นๆ)", "กิจกรรม", "ชื่อรายการย่อย", "สถานที่", "วันที่เริ่มต้น (YYYY-MM-DD)", "วันที่สิ้นสุด (YYYY-MM-DD)", "เป้าหมาย(คน)", "ผ่านการอบรม(คน)", "งบอนุมัติ(บาท)", "งบใช้จริง(บาท)", "สถานะการดำเนินงาน", "สถานะการเบิกจ่าย"];
    const exampleData2569 = ["NSDF-69-01/00001", "การพัฒนาบุคลากรโดยสมาคมกีฬาแห่งประเทศไทย", "สมาคมกีฬาเทควันโดแห่งประเทศไทย", "ระดับชาติ", "L1", "อบรมผู้ฝึกสอน", "อบรมโค้ชระดับ 1", "กรุงเทพมหานคร", "2026-05-01", "2026-05-05", 50, 45, 150000, 145000, "ดำเนินงานเสร็จสิ้น", "โอนเงินแล้ว"];
    const exampleData2570 = ["NSDF-70-01/00001", "การพัฒนาบุคลากรโดยสมาคมกีฬาแห่งประเทศไทย", "สมาคมกีฬากรีฑาแห่งประเทศไทย ในพระบรมราชูปถัมภ์", "ระดับชาติ", "L2", "อบรมผู้ตัดสิน", "อบรมผู้ตัดสินระดับ 2", "เชียงใหม่", "2026-11-10", "2026-11-15", 40, 0, 200000, 0, "ตรวจคำขอ (โดยกองทุน)", "อยู่ระหว่างดำเนินงาน"];
    const exampleData2571 = ["NSDF-71-01/00001", "การพัฒนาบุคลากรโดยสมาคมกีฬาแห่งประเทศไทย", "สมาคมกีฬาทางน้ำแห่งประเทศไทย", "ระดับนานาชาติ", "L3", "อบรมผู้ฝึกสอน", "อบรมผู้ฝึกสอนระดับ 3", "ภูเก็ต", "2027-11-10", "2027-11-15", 30, 0, 250000, 0, "ดำเนินงาน (โดยสมาคม)", "อยู่ระหว่างดำเนินงาน"];
    const wb = XLSX.utils.book_new(); const ws = XLSX.utils.aoa_to_sheet([headers, exampleData2569, exampleData2570, exampleData2571]); ws['!cols'] = headers.map(h => ({wch: Math.max(h.length, 18)}));
    XLSX.utils.book_append_sheet(wb, ws, "Template"); XLSX.writeFile(wb, "Template_บันทึกข้อมูลโครงการ_SRTD.xlsx");
}

const dropAreaBatch = document.getElementById('batch-drop-area'); const fileInputBatch = document.getElementById('excelFileInput');
dropAreaBatch.addEventListener('dragover', (e) => { e.preventDefault(); dropAreaBatch.classList.add('active'); }); dropAreaBatch.addEventListener('dragleave', () => dropAreaBatch.classList.remove('active'));
dropAreaBatch.addEventListener('drop', (e) => { e.preventDefault(); dropAreaBatch.classList.remove('active'); if (e.dataTransfer.files.length) { fileInputBatch.files = e.dataTransfer.files; processExcelFile(fileInputBatch.files[0]); } });
fileInputBatch.addEventListener('change', function() { if (this.files.length) processExcelFile(this.files[0]); });

function processExcelFile(file) {
    const reader = new FileReader();
    reader.onload = function(e) {
        const data = new Uint8Array(e.target.result); const workbook = XLSX.read(data, {type: 'array', cellDates: true}); const jsonData = XLSX.utils.sheet_to_json(workbook.Sheets[workbook.SheetNames[0]], {raw: false, dateNF: 'yyyy-mm-dd'});
        if(jsonData.length === 0) { alert("ไม่พบข้อมูลในไฟล์ Excel"); return; }

        function hasRawBuddhistYear(rawVal) {
            const s = String(rawVal || '').trim();
            const m = s.match(/(?:^|\D)(2[4-6]\d{2})(?:\D|$)/);
            return Boolean(m && Number(m[1]) >= 2400 && Number(m[1]) <= 2700);
        }

        parsedBatchPayloads = jsonData.map(row => {
            const mCat = sanitizeGeneralWord(String(row["หมวดหมู่หลัก"] || "")).trim();
            const rawSub = sanitizeGeneralWord(String(row["หลักสูตร/สมาคม"] || "")).trim();
            const normSub = mCat.includes('สมาคมกีฬา') ? normalizeAssociationName(rawSub) : rawSub;
            const rawStart = row["วันที่เริ่มต้น (YYYY-MM-DD)"] || "";
            const rawEnd = row["วันที่สิ้นสุด (YYYY-MM-DD)"] || "";
            const normStart = normalizeDateToAD(rawStart || "-");
            const normEnd = normalizeDateToAD(rawEnd || "-");
            const projectId = String(row["รหัส ID โครงการ"] || "").trim();

            const buddhistAutoFixed = hasRawBuddhistYear(rawStart) || hasRawBuddhistYear(rawEnd);
            const hasValidIsoRange = /^\d{4}-\d{2}-\d{2}$/.test(normStart) && /^\d{4}-\d{2}-\d{2}$/.test(normEnd);
            const invertedDate = hasValidIsoRange && normEnd < normStart;

            let fyMismatch = false;
            const idFyMatch = projectId.match(/NSDF\s*-\s*(\d{2})\s*-/i);
            const startIsoMatch = normStart.match(/^(\d{4})-(\d{2})-(\d{2})$/);
            if (idFyMatch && startIsoMatch) {
                const idFy = '25' + idFyMatch[1];
                const dtFy = String(Number(startIsoMatch[2]) >= 10 ? (Number(startIsoMatch[1]) + 544) : (Number(startIsoMatch[1]) + 543));
                if (dtFy !== idFy) fyMismatch = true;
            }

            return {
                projectId, mainCategory: mCat, subCategory: normSub,
                projectLevel: normalizeProjectLevel(row["ระดับโครงการ"] || ""),
                trainingLevel: normalizeTrainingLevel(row["ระดับหลักสูตร (L1/L2/L3/อื่นๆ)"] || row["ระดับหลักสูตร"] || ""),
                projectActivity: sanitizeGeneralWord(String(row["กิจกรรม"] || "-")).trim(), projectName: sanitizeGeneralWord(String(row["ชื่อรายการย่อย"] || "-")).trim(), location: sanitizeGeneralWord(String(row["สถานที่"] || "-")).trim(),
                startDate: normStart, endDate: normEnd, targetPeople: parseSafeNumber(row["เป้าหมาย(คน)"]), passedPeople: parseSafeNumber(row["ผ่านการอบรม(คน)"]),
                approvedBudget: parseSafeNumber(row["งบอนุมัติ(บาท)"]), usedBudget: parseSafeNumber(row["งบใช้จริง(บาท)"]), operationStatus: normalizeOperationStatus(row["สถานะการดำเนินงาน"] || DEFAULT_OP_STATUS, mCat), paymentStatus: normalizePaymentStatus(row["สถานะการเบิกจ่าย"] || "", mCat, row["สถานะการดำเนินงาน"] || DEFAULT_OP_STATUS),
                _batchFlags: { buddhistAutoFixed, invertedDate, fyMismatch }
            };
        }).filter(item => item.projectId);
        if (parsedBatchPayloads.length === 0) { alert("รูปแบบไฟล์ไม่ถูกต้อง หรือไม่พบข้อมูลในคอลัมน์ 'รหัส ID โครงการ'"); return; }

        const invertedCount = parsedBatchPayloads.filter(i => i._batchFlags.invertedDate).length;
        const buddhistCount = parsedBatchPayloads.filter(i => i._batchFlags.buddhistAutoFixed).length;
        const fyMismatchCount = parsedBatchPayloads.filter(i => i._batchFlags.fyMismatch).length;
        const bannerEl = document.getElementById('batchValidationBanner');
        if (bannerEl) {
            const msgs = [];
            if (invertedCount > 0) msgs.push(`<div class="text-red-700 font-bold">⛔ พบ ${invertedCount} แถวที่วันที่สิ้นสุดก่อนวันเริ่มต้น (กรุณาแก้ไขใน Excel ก่อนนำเข้า)</div>`);
            if (buddhistCount > 0) msgs.push(`<div class="text-blue-800 font-semibold">📅 แปลงวันที่ พ.ศ. → ค.ศ. ให้อัตโนมัติ ${buddhistCount} แถวแล้ว</div>`);
            if (fyMismatchCount > 0) msgs.push(`<div class="text-amber-800 font-semibold">⚠️ พบ ${fyMismatchCount} แถวที่วันเริ่มต้นอยู่คนละปีงบประมาณกับรหัสโครงการ (ตรวจสอบก่อนยืนยัน)</div>`);
            if (msgs.length > 0) {
                bannerEl.className = `rounded-xl p-3 text-xs space-y-1 border ${invertedCount > 0 ? 'bg-red-50 border-red-300' : 'bg-amber-50 border-amber-200'}`;
                bannerEl.innerHTML = msgs.join('');
                bannerEl.classList.remove('hidden');
            } else {
                bannerEl.classList.add('hidden');
            }
        }

        document.getElementById('batch-drop-area').classList.add('hidden'); document.getElementById('preview-area').classList.remove('hidden'); document.getElementById('preview-count').innerText = parsedBatchPayloads.length;
        document.getElementById('preview-tbody').innerHTML = parsedBatchPayloads.map(item => {
            const allowed = canUserEditItem({ Main_Category: item.mainCategory, Sub_Category: item.subCategory });
            const flags = item._batchFlags || {};
            const isBad = !allowed || flags.invertedDate;
            const dateBadges = [
                flags.buddhistAutoFixed ? `<span class="px-1.5 py-0.5 rounded bg-blue-100 text-blue-800 text-[10px] font-bold">แปลง พ.ศ.</span>` : '',
                flags.invertedDate ? `<span class="px-1.5 py-0.5 rounded bg-red-100 text-red-700 text-[10px] font-bold">⛔ วันย้อนกลับ</span>` : '',
                flags.fyMismatch ? `<span class="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px] font-bold">⚠️ คนละปีงบ</span>` : ''
            ].filter(Boolean).join(' ');
            const dateText = `${escapeHtml(formatIsoToThaiShort(item.startDate))} – ${escapeHtml(formatIsoToThaiShort(item.endDate))}`;
            return `<tr class="${isBad ? 'bg-red-50' : ''}"><td class="p-2 border-b font-mono text-blue-700">${escapeHtml(item.projectId)}</td><td class="p-2 border-b truncate max-w-[150px]" title="${escapeHtml(item.mainCategory)}">${escapeHtml(item.mainCategory)}</td><td class="p-2 border-b truncate max-w-[150px]">${escapeHtml(item.subCategory)}${allowed ? '' : ' <span class="text-red-600 font-bold">(⛔ ไม่มีสิทธิ์)</span>'}</td><td class="p-2 border-b"><div class="text-[11px] text-gray-700">${dateText}</div>${dateBadges ? `<div class="mt-0.5 flex flex-wrap gap-1">${dateBadges}</div>` : ''}</td><td class="p-2 border-b text-green-600">${item.approvedBudget.toLocaleString()}</td><td class="p-2 border-b text-orange-600">${escapeHtml(item.operationStatus)}</td></tr>`;
        }).join('');
    }; reader.readAsArrayBuffer(file);
}

function resetBatchUpload() { fileInputBatch.value = ""; parsedBatchPayloads = []; document.getElementById('batch-drop-area').classList.remove('hidden'); document.getElementById('preview-area').classList.add('hidden'); }

async function submitBatchData() {
    if (!isLoggedIn()) { openLoginModal(); return; }
    const forbiddenRows = parsedBatchPayloads.filter(item => !canUserEditItem({ Main_Category: item.mainCategory, Sub_Category: item.subCategory }));
    if (forbiddenRows.length > 0) {
        alert(`พบ ${forbiddenRows.length} รายการที่อยู่นอกเหนือสิทธิ์ของคุณ (แถวสีแดง) กรุณานำออกก่อนนำเข้าข้อมูล`);
        return;
    }
    const invertedRows = parsedBatchPayloads.filter(item => item._batchFlags && item._batchFlags.invertedDate);
    if (invertedRows.length > 0) {
        alert(`พบ ${invertedRows.length} รายการที่วันที่สิ้นสุดอยู่ก่อนวันเริ่มต้น (${invertedRows.slice(0, 3).map(r => r.projectId).join(', ')}) กรุณาแก้ไขในไฟล์ Excel ก่อนนำเข้า`);
        return;
    }
    const cleanItems = parsedBatchPayloads.map(({ _batchFlags, ...rest }) => rest);
    const btn = document.getElementById('submitBatchBtn');
    if (btn.disabled) return;
    btn.innerText = 'กำลังเตรียมข้อมูล...'; btn.disabled = true;
    try { const result = await fetchWithRetry(SCRIPT_URL, { method: 'POST', body: JSON.stringify({ action: 'saveProjects', token: authToken, isBatch: true, items: cleanItems }), headers: { 'Content-Type': 'text/plain;charset=utf-8' } }, 6, 2200, btn);
        if (handleUnauthorizedResponse(result)) { btn.innerText = 'ยืนยันนำเข้าข้อมูลทั้งหมด'; return; }
        if (result.status === 'success') { alert(result.message); resetBatchUpload(); switchTab('dashboard'); } else { alert('เกิดข้อผิดพลาด: ' + result.message); btn.innerText = 'ยืนยันนำเข้าข้อมูลทั้งหมด'; }
    } catch (error) { alert('ส่งข้อมูลไม่สำเร็จ กรุณาตรวจสอบอินเทอร์เน็ตแล้วลองใหม่'); btn.innerText = 'ยืนยันนำเข้าข้อมูลทั้งหมด'; } finally { btn.disabled = false; }
}
