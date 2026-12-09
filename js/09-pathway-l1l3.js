// Module: js/09-pathway-l1l3.js — 5-Year L1-L3 Development Pathway Analytics, Recommendations & Exports
// ======================== 🧭 เส้นทางพัฒนาบุคลากร L1–L3 (ย้อนหลังสูงสุด 5 ปี) ========================
const PATHWAY_THRESHOLDS_KEY = 'srtd_pathway_thresholds_v1';

const pathwayState = {
    selectedYears: null,
    track: 'all',
    scope: 'assoc_all',
    statusFilter: '',
    search: '',
    sortBy: 'priority',
    chartMetric: 'people',
    minL1ForL2: 30,
    minL2ForL3: 15,
    activeModalEntity: ''
};

let pathwayFunnelChartInstance = null;
let pathwayYearlyChartInstance = null;
let pathwayLastComputed = null;

function clampPathwayThreshold(val, fallback) {
    const n = parseInt(val, 10);
    if (!Number.isFinite(n) || n < 1) return fallback;
    return Math.min(n, 9999);
}

function loadPathwayThresholds() {
    try {
        const raw = localStorage.getItem(PATHWAY_THRESHOLDS_KEY);
        if (!raw) return;
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
            pathwayState.minL1ForL2 = clampPathwayThreshold(parsed.minL1ForL2, 30);
            pathwayState.minL2ForL3 = clampPathwayThreshold(parsed.minL2ForL3, 15);
        }
    } catch (e) {}
}

function savePathwayThresholds() {
    try {
        localStorage.setItem(PATHWAY_THRESHOLDS_KEY, JSON.stringify({
            minL1ForL2: pathwayState.minL1ForL2,
            minL2ForL3: pathwayState.minL2ForL3
        }));
    } catch (e) {}
}

loadPathwayThresholds();

function getPathwayAvailableYears(data) {
    const yearSet = new Set();
    (Array.isArray(data) ? data : []).forEach(item => {
        const fy = String(getFiscalYear(item) || '').trim();
        if (/^25\d{2}$/.test(fy)) {
            yearSet.add(fy);
        }
    });
    const allYears = Array.from(yearSet).sort((a, b) => Number(a) - Number(b));
    return {
        allYears,
        defaultYears: allYears.slice(-5)
    };
}

function getPathwayTrackKey(item) {
    const role = classifyPersonnelCategory(item);
    if (role === 'coach') return 'coach';
    if (role === 'referee') return 'referee';
    return 'other';
}

function getPathwayTrackLabel(trackKey) {
    if (trackKey === 'coach') return '📣 ผู้ฝึกสอน (Coach)';
    if (trackKey === 'referee') return '⚖️ ผู้ตัดสิน (Referee)';
    if (trackKey === 'other') return '🎯 เฉพาะทาง / อื่นๆ';
    return '🌐 ทุกสายงานรวมกัน';
}

function makeEmptyPathwayLevelBucket() {
    return {
        actualProjects: 0,
        actualPeople: 0,
        ongoingProjects: 0,
        ongoingTarget: 0,
        totalProjects: 0,
        budgetApproved: 0,
        budgetSpent: 0
    };
}

function makeEmptyPathwayLevelsMap() {
    return {
        L1: makeEmptyPathwayLevelBucket(),
        L2: makeEmptyPathwayLevelBucket(),
        L3: makeEmptyPathwayLevelBucket(),
        'อื่นๆ': makeEmptyPathwayLevelBucket(),
        unassigned: makeEmptyPathwayLevelBucket()
    };
}

function accumulatePathwayBucket(bucket, item, isCompleted) {
    const passed = parseSafeNumber(item.Passed_People);
    const target = parseSafeNumber(item.Target_People);
    const appBudget = parseSafeNumber(item.Approved_Budget);
    const usedBudget = parseSafeNumber(item.Used_Budget);
    bucket.totalProjects += 1;
    bucket.budgetApproved += appBudget;
    bucket.budgetSpent += usedBudget;
    if (isCompleted) {
        bucket.actualProjects += 1;
        bucket.actualPeople += passed;
    } else {
        bucket.ongoingProjects += 1;
        bucket.ongoingTarget += target;
    }
}

function isPathwayProjectCompleted(item) {
    const op = String(item.Operation_Status || '').trim();
    return op === 'ดำเนินงานเสร็จสิ้น' || parseSafeNumber(item.Passed_People) > 0;
}

function evaluateAssociationPathwayStatus(levels, thresholds = {}) {
    const minL1ForL2 = clampPathwayThreshold(thresholds.minL1ForL2, 30);
    const minL2ForL3 = clampPathwayThreshold(thresholds.minL2ForL3, 15);
    const lv = levels || makeEmptyPathwayLevelsMap();
    const l1 = lv.L1 || makeEmptyPathwayLevelBucket();
    const l2 = lv.L2 || makeEmptyPathwayLevelBucket();
    const l3 = lv.L3 || makeEmptyPathwayLevelBucket();
    const other = lv['อื่นๆ'] || makeEmptyPathwayLevelBucket();
    const un = lv.unassigned || makeEmptyPathwayLevelBucket();

    const totalActiveProj = l1.totalProjects + l2.totalProjects + l3.totalProjects + other.totalProjects + un.totalProjects;

    if (l1.totalProjects > 0 && l2.totalProjects > 0 && l3.totalProjects > 0) {
        const fmtPart = (lbl, b) => `${lbl}: ${b.actualPeople.toLocaleString()} คน${b.ongoingTarget > 0 ? ` (+กำลังจัด ${b.ongoingTarget.toLocaleString()})` : ''}`;
        return {
            code: 'complete',
            label: '🏆 ครบเส้นทาง L1–L3',
            shortLabel: 'ครบ L1–L3',
            badgeClass: 'bg-purple-100 text-purple-800 border-purple-200',
            priority: 4,
            reason: `พัฒนาครบทั้ง 3 ระดับ (${fmtPart('L1', l1)}, ${fmtPart('L2', l2)}, ${fmtPart('L3', l3)})`
        };
    }

    if (l2.actualPeople >= minL2ForL3 && l3.totalProjects === 0) {
        return {
            code: 'ready_l3',
            label: '⭐ พร้อมขึ้น L3',
            shortLabel: 'พร้อม L3',
            badgeClass: 'bg-amber-100 text-amber-900 border-amber-300',
            priority: 2,
            reason: `มี L2 ผ่านจริง ${l2.actualPeople.toLocaleString()} คน (${l2.actualProjects} โครงการ) ยังไม่เคยจัด L3 — ควรของบต่อยอด L3`
        };
    }

    if (
        (l1.actualPeople >= minL1ForL2 && l2.totalProjects === 0) ||
        (l1.actualPeople >= minL1ForL2 && l2.actualPeople < minL2ForL3 && l2.ongoingProjects === 0 && l3.totalProjects === 0)
    ) {
        const reason = l2.totalProjects === 0
            ? `มี L1 ผ่านจริง ${l1.actualPeople.toLocaleString()} คน (${l1.actualProjects} โครงการ) ยังไม่เคยจัด L2 — ควรของบต่อยอด L2`
            : `มีฐาน L1 แน่น (${l1.actualPeople.toLocaleString()} คน) แต่ L2 เพิ่งมี ${l2.actualPeople.toLocaleString()} คน — ควรเพิ่มรอบ L2`;
        return {
            code: 'ready_l2',
            label: '🚀 พร้อมขึ้น L2',
            shortLabel: 'พร้อม L2',
            badgeClass: 'bg-emerald-100 text-emerald-900 border-emerald-300',
            priority: 1,
            reason
        };
    }

    if (l2.ongoingProjects > 0 || l3.ongoingProjects > 0) {
        const lvlText = (l2.ongoingProjects > 0 && l3.ongoingProjects > 0) ? 'L2 และ L3' : (l3.ongoingProjects > 0 ? 'L3' : 'L2');
        const ongProj = l2.ongoingProjects + l3.ongoingProjects;
        const ongTgt = l2.ongoingTarget + l3.ongoingTarget;
        return {
            code: 'in_progress',
            label: '⏳ กำลังต่อยอด L2/L3',
            shortLabel: 'กำลังจัด L2/L3',
            badgeClass: 'bg-sky-100 text-sky-900 border-sky-200',
            priority: 3,
            reason: `กำลังจัด ${lvlText} อยู่แล้ว ${ongProj} โครงการ (เป้าหมาย ${ongTgt.toLocaleString()} คน) — ติดตามผลก่อนเปิดรอบถัดไป`
        };
    }

    if (totalActiveProj > 0) {
        let reason = '';
        if (l1.actualPeople > 0 && l1.actualPeople < minL1ForL2) {
            reason = `มี L1 ผ่านจริง ${l1.actualPeople.toLocaleString()} คน (ยังไม่ถึงเกณฑ์ ${minL1ForL2.toLocaleString()} คน) — ควรสะสมฐาน L1 เพิ่ม`;
        } else if (l1.ongoingProjects > 0) {
            reason = `กำลังจัด L1 อยู่ ${l1.ongoingProjects} โครงการ (เป้าหมาย ${l1.ongoingTarget.toLocaleString()} คน) — รอสรุปผลผ่านจริง`;
        } else if (l2.actualPeople > 0) {
            reason = `มี L2 ผ่านจริง ${l2.actualPeople.toLocaleString()} คน (ยังไม่ถึงเกณฑ์ ${minL2ForL3.toLocaleString()} คนสำหรับ L3) — ควรเสริมฐาน L1/L2`;
        } else {
            reason = `มีเฉพาะโครงการระดับอื่นๆ/รอระบุระดับ (${totalActiveProj} โครงการ) — ควรวางแผนจัดหลักสูตร L1`;
        }
        return {
            code: 'build_l1',
            label: '🌱 ควรเติมฐาน L1',
            shortLabel: 'เติมฐาน L1',
            badgeClass: 'bg-indigo-50 text-indigo-800 border-indigo-200',
            priority: 5,
            reason
        };
    }

    return {
        code: 'none',
        label: '⚪ ยังไม่เคยจัด L1–L3',
        shortLabel: 'ยังไม่เคยจัด',
        badgeClass: 'bg-gray-100 text-gray-600 border-gray-200',
        priority: 6,
        reason: 'ยังไม่มีโครงการที่ใช้งานอยู่ในช่วงปีและสายงานที่เลือก — พิจารณาเปิดฐาน L1'
    };
}

function computePathwayMatrixData(data, options = {}) {
    const sourceData = Array.isArray(data) ? data : [];
    const { allYears, defaultYears } = getPathwayAvailableYears(sourceData);
    const chosenYears = (Array.isArray(options.years) && options.years.length > 0)
        ? [...options.years].sort((a, b) => Number(a) - Number(b))
        : [...defaultYears];
    const yearSet = new Set(chosenYears);
    const track = options.track || 'all';
    const scope = options.scope || 'assoc_all';
    const thresholds = {
        minL1ForL2: clampPathwayThreshold(options.thresholds?.minL1ForL2, 30),
        minL2ForL3: clampPathwayThreshold(options.thresholds?.minL2ForL3, 15)
    };
    const masterAssocs = Array.isArray(options.masterAssociations)
        ? options.masterAssociations
        : (typeof associations !== 'undefined' && Array.isArray(associations) ? associations : []);

    const entityMap = new Map();
    const ensureEntity = (name, isSat = false) => {
        if (!entityMap.has(name)) {
            entityMap.set(name, {
                entityName: name,
                isSat,
                levels: makeEmptyPathwayLevelsMap(),
                byYear: {},
                projects: []
            });
        } else if (isSat) {
            entityMap.get(name).isSat = true;
        }
        return entityMap.get(name);
    };

    if (scope === 'assoc_all') {
        masterAssocs.forEach(aName => {
            const clean = String(aName || '').trim();
            if (clean) ensureEntity(clean, false);
        });
    }

    const totals = makeEmptyPathwayLevelsMap();
    const yearlySeriesMap = {};
    chosenYears.forEach(yr => {
        yearlySeriesMap[yr] = makeEmptyPathwayLevelsMap();
    });

    sourceData.forEach(item => {
        if (isInactiveOp(item.Operation_Status)) return;
        const fy = String(getFiscalYear(item) || '').trim();
        if (yearSet.size > 0 && !yearSet.has(fy)) return;

        const mainCat = String(item.Main_Category || '').trim();
        const isSat = mainCat.includes('การกีฬา');
        if (scope !== 'all_with_sat' && isSat) return;

        const itemTrack = getPathwayTrackKey(item);
        if (track !== 'all' && itemTrack !== track) return;

        const entityName = String(item.Sub_Category || mainCat || 'ไม่ระบุหน่วยงาน').trim();
        const entity = ensureEntity(entityName, isSat);
        const lvInfo = getEffectiveTrainingLevel(item);
        const lvKey = lvInfo.level || 'unassigned';
        const completed = isPathwayProjectCompleted(item);

        accumulatePathwayBucket(entity.levels[lvKey] || entity.levels.unassigned, item, completed);
        accumulatePathwayBucket(totals[lvKey] || totals.unassigned, item, completed);

        if (fy) {
            if (!entity.byYear[fy]) entity.byYear[fy] = makeEmptyPathwayLevelsMap();
            accumulatePathwayBucket(entity.byYear[fy][lvKey] || entity.byYear[fy].unassigned, item, completed);
            if (!yearlySeriesMap[fy]) yearlySeriesMap[fy] = makeEmptyPathwayLevelsMap();
            accumulatePathwayBucket(yearlySeriesMap[fy][lvKey] || yearlySeriesMap[fy].unassigned, item, completed);
        }

        entity.projects.push({
            id: String(item.ID || '').trim(),
            fy,
            name: String(item.Project_Name || '').trim(),
            activity: String(item.Project_Activity || '').trim(),
            level: lvKey,
            levelSource: lvInfo.source,
            track: itemTrack,
            status: String(item.Operation_Status || '').trim(),
            isCompleted: completed,
            passedPeople: parseSafeNumber(item.Passed_People),
            targetPeople: parseSafeNumber(item.Target_People),
            approvedBudget: parseSafeNumber(item.Approved_Budget),
            usedBudget: parseSafeNumber(item.Used_Budget)
        });
    });

    const statusCounts = {
        ready_l2: 0,
        ready_l3: 0,
        in_progress: 0,
        complete: 0,
        build_l1: 0,
        none: 0
    };

    let rows = Array.from(entityMap.values()).map(ent => {
        const status = evaluateAssociationPathwayStatus(ent.levels, thresholds);
        const lvKeys = ['L1', 'L2', 'L3', 'อื่นๆ', 'unassigned'];
        let totalProjects = 0, totalActualPeople = 0, totalOngoingProjects = 0, totalOngoingTarget = 0;
        let totalBudgetApproved = 0, totalBudgetSpent = 0;
        lvKeys.forEach(k => {
            const b = ent.levels[k];
            totalProjects += b.totalProjects;
            totalActualPeople += b.actualPeople;
            totalOngoingProjects += b.ongoingProjects;
            totalOngoingTarget += b.ongoingTarget;
            totalBudgetApproved += b.budgetApproved;
            totalBudgetSpent += b.budgetSpent;
        });
        const l1l2l3ActualPeople = ent.levels.L1.actualPeople + ent.levels.L2.actualPeople + ent.levels.L3.actualPeople;
        const l1l2l3Projects = ent.levels.L1.totalProjects + ent.levels.L2.totalProjects + ent.levels.L3.totalProjects;
        const l1l2l3OngoingTarget = ent.levels.L1.ongoingTarget + ent.levels.L2.ongoingTarget + ent.levels.L3.ongoingTarget;

        return {
            entityName: ent.entityName,
            isSat: ent.isSat,
            levels: ent.levels,
            byYear: ent.byYear,
            projects: ent.projects,
            status,
            totalProjects,
            totalActualPeople,
            totalOngoingProjects,
            totalOngoingTarget,
            totalBudgetApproved,
            totalBudgetSpent,
            l1l2l3Projects,
            l1l2l3ActualPeople,
            l1l2l3OngoingTarget
        };
    });

    if (scope === 'assoc_active') {
        rows = rows.filter(r => r.totalProjects > 0);
    }

    rows.forEach(r => {
        if (Object.prototype.hasOwnProperty.call(statusCounts, r.status.code)) {
            statusCounts[r.status.code] += 1;
        }
    });

    const yearlySeries = Object.keys(yearlySeriesMap)
        .sort((a, b) => Number(a) - Number(b))
        .map(yr => ({ fiscalYear: yr, levels: yearlySeriesMap[yr] }));

    return {
        years: chosenYears,
        allYears,
        defaultYears,
        rows,
        totals,
        yearlySeries,
        statusCounts,
        thresholds
    };
}

function computeAssociationPathwayDetail(data, entityName, options = {}) {
    const sourceData = Array.isArray(data) ? data : [];
    const { allYears, defaultYears } = getPathwayAvailableYears(sourceData);
    const chosenYears = (Array.isArray(options.years) && options.years.length > 0)
        ? [...options.years].sort((a, b) => Number(a) - Number(b))
        : [...defaultYears];
    const yearSet = new Set(chosenYears);
    const thresholds = {
        minL1ForL2: clampPathwayThreshold(options.thresholds?.minL1ForL2, 30),
        minL2ForL3: clampPathwayThreshold(options.thresholds?.minL2ForL3, 15)
    };
    const cleanTarget = String(entityName || '').trim();

    const overallLevels = makeEmptyPathwayLevelsMap();
    const trackLevels = {
        coach: makeEmptyPathwayLevelsMap(),
        referee: makeEmptyPathwayLevelsMap(),
        other: makeEmptyPathwayLevelsMap()
    };
    const yearMap = {};
    chosenYears.forEach(yr => {
        yearMap[yr] = makeEmptyPathwayLevelsMap();
    });

    const projects = [];
    sourceData.forEach(item => {
        if (isInactiveOp(item.Operation_Status)) return;
        const fy = String(getFiscalYear(item) || '').trim();
        if (yearSet.size > 0 && !yearSet.has(fy)) return;

        const mainCat = String(item.Main_Category || '').trim();
        const ent = String(item.Sub_Category || mainCat || 'ไม่ระบุหน่วยงาน').trim();
        if (ent !== cleanTarget) return;

        const lvInfo = getEffectiveTrainingLevel(item);
        const lvKey = lvInfo.level || 'unassigned';
        const trk = getPathwayTrackKey(item);
        const completed = isPathwayProjectCompleted(item);

        accumulatePathwayBucket(overallLevels[lvKey] || overallLevels.unassigned, item, completed);
        accumulatePathwayBucket(trackLevels[trk][lvKey] || trackLevels[trk].unassigned, item, completed);
        if (fy) {
            if (!yearMap[fy]) yearMap[fy] = makeEmptyPathwayLevelsMap();
            accumulatePathwayBucket(yearMap[fy][lvKey] || yearMap[fy].unassigned, item, completed);
        }

        projects.push({
            id: String(item.ID || '').trim(),
            fy,
            name: String(item.Project_Name || '').trim(),
            activity: String(item.Project_Activity || '').trim(),
            level: lvKey,
            levelSource: lvInfo.source,
            track: trk,
            status: String(item.Operation_Status || '').trim(),
            isCompleted: completed,
            passedPeople: parseSafeNumber(item.Passed_People),
            targetPeople: parseSafeNumber(item.Target_People),
            approvedBudget: parseSafeNumber(item.Approved_Budget),
            usedBudget: parseSafeNumber(item.Used_Budget)
        });
    });

    projects.sort((a, b) => {
        const yDiff = Number(b.fy || 0) - Number(a.fy || 0);
        if (yDiff !== 0) return yDiff;
        return b.id.localeCompare(a.id);
    });

    const yearRows = Object.keys(yearMap)
        .sort((a, b) => Number(a) - Number(b))
        .map(yr => {
            const lv = yearMap[yr];
            const keys = ['L1', 'L2', 'L3', 'อื่นๆ', 'unassigned'];
            let totalProjects = 0, totalActualPeople = 0, totalOngoingTarget = 0, totalBudgetApproved = 0, totalBudgetSpent = 0;
            keys.forEach(k => {
                totalProjects += lv[k].totalProjects;
                totalActualPeople += lv[k].actualPeople;
                totalOngoingTarget += lv[k].ongoingTarget;
                totalBudgetApproved += lv[k].budgetApproved;
                totalBudgetSpent += lv[k].budgetSpent;
            });
            return { fiscalYear: yr, levels: lv, totalProjects, totalActualPeople, totalOngoingTarget, totalBudgetApproved, totalBudgetSpent };
        });

    const coachStatus = evaluateAssociationPathwayStatus(trackLevels.coach, thresholds);
    const refereeStatus = evaluateAssociationPathwayStatus(trackLevels.referee, thresholds);
    const otherStatus = evaluateAssociationPathwayStatus(trackLevels.other, thresholds);
    const overallStatus = evaluateAssociationPathwayStatus(overallLevels, thresholds);

    let totalProjects = 0, totalActualPeople = 0, totalOngoingTarget = 0, totalBudgetApproved = 0, totalBudgetSpent = 0;
    ['L1', 'L2', 'L3', 'อื่นๆ', 'unassigned'].forEach(k => {
        totalProjects += overallLevels[k].totalProjects;
        totalActualPeople += overallLevels[k].actualPeople;
        totalOngoingTarget += overallLevels[k].ongoingTarget;
        totalBudgetApproved += overallLevels[k].budgetApproved;
        totalBudgetSpent += overallLevels[k].budgetSpent;
    });

    return {
        entityName: cleanTarget,
        years: chosenYears,
        allYears,
        thresholds,
        overallLevels,
        overallStatus,
        tracks: {
            coach: { levels: trackLevels.coach, status: coachStatus },
            referee: { levels: trackLevels.referee, status: refereeStatus },
            other: { levels: trackLevels.other, status: otherStatus }
        },
        yearRows,
        projects,
        totalProjects,
        totalActualPeople,
        totalOngoingTarget,
        totalBudgetApproved,
        totalBudgetSpent
    };
}

function getEffectivePathwayYears() {
    const data = Array.isArray(globalData) ? globalData : [];
    const { allYears, defaultYears } = getPathwayAvailableYears(data);
    if (!Array.isArray(pathwayState.selectedYears) || pathwayState.selectedYears.length === 0) {
        pathwayState.selectedYears = [...defaultYears];
        return pathwayState.selectedYears;
    }
    const valid = pathwayState.selectedYears.filter(y => allYears.includes(y));
    pathwayState.selectedYears = valid.length > 0 ? valid.sort((a, b) => Number(a) - Number(b)) : [...defaultYears];
    return pathwayState.selectedYears;
}

function getFilteredSortedPathwayRows(rows) {
    const q = String(pathwayState.search || '').trim().toLowerCase();
    const st = pathwayState.statusFilter || '';
    const list = (Array.isArray(rows) ? rows : []).filter(r => {
        if (st && r.status.code !== st) return false;
        if (q && !r.entityName.toLowerCase().includes(q) && !r.status.reason.toLowerCase().includes(q)) return false;
        return true;
    });

    const sortBy = pathwayState.sortBy || 'priority';
    list.sort((a, b) => {
        if (sortBy === 'l1_desc') {
            return (b.levels.L1.actualPeople - a.levels.L1.actualPeople) || (b.l1l2l3ActualPeople - a.l1l2l3ActualPeople) || a.entityName.localeCompare(b.entityName, 'th');
        }
        if (sortBy === 'total_people_desc') {
            return (b.totalActualPeople - a.totalActualPeople) || (b.totalOngoingTarget - a.totalOngoingTarget) || a.entityName.localeCompare(b.entityName, 'th');
        }
        if (sortBy === 'budget_desc') {
            return (b.totalBudgetApproved - a.totalBudgetApproved) || (b.totalProjects - a.totalProjects) || a.entityName.localeCompare(b.entityName, 'th');
        }
        if (sortBy === 'name_asc') {
            return a.entityName.localeCompare(b.entityName, 'th');
        }
        const pDiff = a.status.priority - b.status.priority;
        if (pDiff !== 0) return pDiff;
        const pplDiff = (b.levels.L1.actualPeople + b.levels.L2.actualPeople * 2 + b.levels.L3.actualPeople * 3)
            - (a.levels.L1.actualPeople + a.levels.L2.actualPeople * 2 + a.levels.L3.actualPeople * 3);
        if (pplDiff !== 0) return pplDiff;
        return (b.totalBudgetApproved - a.totalBudgetApproved) || a.entityName.localeCompare(b.entityName, 'th');
    });
    return list;
}

function formatPathwayYearsLabel(years) {
    if (!Array.isArray(years) || years.length === 0) return 'ยังไม่มีข้อมูลปีงบประมาณ';
    if (years.length === 1) return `พ.ศ. ${years[0]} (1 ปี)`;
    return `พ.ศ. ${years[0]}–${years[years.length - 1]} (${years.length} ปี)`;
}

function renderPathwayView() {
    const data = Array.isArray(globalData) ? globalData : [];
    const activeYears = getEffectivePathwayYears();
    const computed = computePathwayMatrixData(data, {
        years: activeYears,
        track: pathwayState.track,
        scope: pathwayState.scope,
        thresholds: { minL1ForL2: pathwayState.minL1ForL2, minL2ForL3: pathwayState.minL2ForL3 }
    });
    pathwayLastComputed = computed;

    const covBadge = document.getElementById('pathwayYearCoverageBadge');
    if (covBadge) {
        const spanText = formatPathwayYearsLabel(computed.years);
        covBadge.innerText = computed.allYears.length < 5
            ? `ข้อมูลที่มี: ${spanText} • รองรับสูงสุด 5 ปีย้อนหลังอัตโนมัติ`
            : `หน้าต่าง 5 ปี: ${spanText}`;
    }

    renderPathwayControlsUI(computed);
    renderPathwayKpiCards(computed);
    renderPathwayCharts(computed);
    renderPathwayMatrixTable(computed);
}

function renderPathwayControlsUI(computed) {
    const yearPillsEl = document.getElementById('pathwayYearPills');
    if (yearPillsEl) {
        const selectedSet = new Set(computed.years);
        if (computed.allYears.length === 0) {
            yearPillsEl.innerHTML = '<span class="text-xs text-gray-400">ยังไม่มีข้อมูลโครงการ</span>';
        } else {
            const pills = computed.allYears.map(yr => {
                const isActive = selectedSet.has(yr);
                const cls = isActive
                    ? 'px-2.5 py-1 rounded-lg bg-blue-900 text-white font-bold text-xs shadow-xs transition'
                    : 'px-2.5 py-1 rounded-lg bg-gray-100 hover:bg-blue-50 text-gray-600 font-semibold text-xs transition';
                return `<button type="button" onclick="togglePathwayYear('${escapeJsString(yr)}')" class="${cls}">ปี ${escapeHtml(yr.slice(-2))}</button>`;
            }).join('');
            const presetBtn = computed.allYears.length > 1
                ? `<button type="button" onclick="setPathwayYearPreset('latest5')" class="px-2.5 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-200 font-bold text-xs transition">🔄 ${computed.allYears.length >= 5 ? '5 ปีล่าสุด' : 'เลือกทุกปีที่มี'}</button>`
                : '';
            yearPillsEl.innerHTML = pills + presetBtn;
        }
    }

    ['all', 'coach', 'referee', 'other'].forEach(tKey => {
        const btn = document.getElementById(`pathway-track-${tKey}`);
        if (!btn) return;
        const active = pathwayState.track === tKey;
        btn.className = active
            ? 'px-3 py-1.5 rounded-lg bg-blue-900 text-white font-bold text-xs shadow-xs transition whitespace-nowrap'
            : 'px-3 py-1.5 rounded-lg text-gray-600 hover:text-blue-900 hover:bg-white/70 font-semibold text-xs transition whitespace-nowrap';
    });

    const scopeSel = document.getElementById('pathwayScopeSelect');
    if (scopeSel) scopeSel.value = pathwayState.scope;
    const sortSel = document.getElementById('pathwaySortSelect');
    if (sortSel) sortSel.value = pathwayState.sortBy;
    const minL1El = document.getElementById('pathwayMinL1Input');
    if (minL1El && document.activeElement !== minL1El) minL1El.value = pathwayState.minL1ForL2;
    const minL2El = document.getElementById('pathwayMinL2Input');
    if (minL2El && document.activeElement !== minL2El) minL2El.value = pathwayState.minL2ForL3;
    const searchEl = document.getElementById('pathwaySearchInput');
    if (searchEl && document.activeElement !== searchEl) searchEl.value = pathwayState.search;

    const peopleBtn = document.getElementById('btn-pathway-metric-people');
    const projBtn = document.getElementById('btn-pathway-metric-projects');
    if (peopleBtn && projBtn) {
        const isPeople = pathwayState.chartMetric !== 'projects';
        peopleBtn.className = isPeople
            ? 'px-2.5 py-1 rounded-md bg-white text-blue-900 font-bold shadow-xs transition'
            : 'px-2.5 py-1 rounded-md text-gray-600 hover:text-blue-900 font-medium transition';
        projBtn.className = !isPeople
            ? 'px-2.5 py-1 rounded-md bg-white text-blue-900 font-bold shadow-xs transition'
            : 'px-2.5 py-1 rounded-md text-gray-600 hover:text-blue-900 font-medium transition';
    }
}

function renderPathwayKpiCards(computed) {
    const container = document.getElementById('pathwayKpiCards');
    if (!container) return;
    const sc = computed.statusCounts;
    const defs = [
        { code: 'ready_l2', title: '🚀 พร้อมขึ้น L2', desc: `L1 ≥ ${computed.thresholds.minL1ForL2} คน ยังไม่มี L2`, border: 'border-l-emerald-500', numCls: 'text-emerald-700', ringCls: 'ring-emerald-500' },
        { code: 'ready_l3', title: '⭐ พร้อมขึ้น L3', desc: `L2 ≥ ${computed.thresholds.minL2ForL3} คน ยังไม่มี L3`, border: 'border-l-amber-500', numCls: 'text-amber-700', ringCls: 'ring-amber-500' },
        { code: 'in_progress', title: '⏳ กำลังต่อยอด', desc: 'มี L2 หรือ L3 กำลังจัดอยู่', border: 'border-l-sky-500', numCls: 'text-sky-700', ringCls: 'ring-sky-500' },
        { code: 'complete', title: '🏆 ครบ L1–L3', desc: 'จัดครบทั้ง 3 ระดับแล้ว', border: 'border-l-purple-600', numCls: 'text-purple-800', ringCls: 'ring-purple-500' },
        { code: 'build_l1', title: '🌱 เติมฐาน L1', desc: 'ฐาน L1/L2 ยังไม่ถึงเกณฑ์', border: 'border-l-indigo-500', numCls: 'text-indigo-700', ringCls: 'ring-indigo-500' },
        { code: 'none', title: '⚪ ยังไม่เคยจัด', desc: 'เป็นช่องว่าง (0 โครงการ)', border: 'border-l-gray-400', numCls: 'text-gray-600', ringCls: 'ring-gray-500' }
    ];

    container.innerHTML = defs.map(d => {
        const count = sc[d.code] || 0;
        const isActive = pathwayState.statusFilter === d.code;
        const activeStyle = isActive ? `ring-2 ${d.ringCls} bg-blue-50/40 shadow-md` : 'hover:shadow-md hover:border-blue-200';
        return `<button type="button" onclick="setPathwayStatusFilter('${d.code}')" class="text-left bg-white p-3.5 rounded-xl shadow-xs border border-gray-200 border-l-4 ${d.border} ${activeStyle} transition flex flex-col justify-between">
            <div class="text-xs font-bold text-gray-700 truncate">${d.title}</div>
            <div class="text-2xl font-extrabold ${d.numCls} mt-1 tabular-nums">${count.toLocaleString()} <span class="text-xs font-semibold text-gray-400">แห่ง</span></div>
            <div class="text-[11px] text-gray-500 mt-0.5 truncate">${escapeHtml(d.desc)}</div>
        </button>`;
    }).join('');
}

function renderPathwayCharts(computed) {
    if (typeof Chart !== 'function') return;
    const isProjects = pathwayState.chartMetric === 'projects';
    const unit = isProjects ? 'โครงการ' : 'คน';
    const t = computed.totals;

    const funnelCanvas = document.getElementById('pathwayFunnelChart');
    if (funnelCanvas && typeof funnelCanvas.getContext === 'function') {
        if (pathwayFunnelChartInstance) {
            pathwayFunnelChartInstance.destroy();
            pathwayFunnelChartInstance = null;
        }
        const levelKeys = ['L1', 'L2', 'L3', 'อื่นๆ'];
        const labels = ['L1 พื้นฐาน', 'L2 ระดับกลาง', 'L3 ระดับสูง', 'อื่นๆ / ไม่แบ่งระดับ'];
        const actualVals = levelKeys.map(k => isProjects ? t[k].actualProjects : t[k].actualPeople);
        const ongoingVals = levelKeys.map(k => isProjects ? t[k].ongoingProjects : t[k].ongoingTarget);

        pathwayFunnelChartInstance = new Chart(funnelCanvas.getContext('2d'), {
            type: 'bar',
            data: {
                labels,
                datasets: [
                    {
                        label: `✅ ผ่านจริง / เสร็จสิ้น (${unit})`,
                        data: actualVals,
                        backgroundColor: ['#10b981', '#f59e0b', '#8b5cf6', '#64748b'],
                        borderRadius: 6
                    },
                    {
                        label: `⏳ กำลังดำเนินการ / เป้าหมาย (${unit})`,
                        data: ongoingVals,
                        backgroundColor: ['rgba(16,185,129,0.28)', 'rgba(245,158,11,0.28)', 'rgba(139,92,246,0.28)', 'rgba(100,116,139,0.28)'],
                        borderColor: ['#059669', '#d97706', '#7c3aed', '#475569'],
                        borderWidth: 1,
                        borderRadius: 6
                    }
                ]
            },
            options: {
                indexAxis: 'y',
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: { position: 'top', labels: { font: { size: 11 } } },
                    datalabels: {
                        color: (ctx) => ctx.datasetIndex === 0 ? '#ffffff' : '#1e293b',
                        font: { weight: 'bold', size: 11 },
                        formatter: (v) => v > 0 ? v.toLocaleString() : null
                    }
                },
                scales: {
                    x: { stacked: true, beginAtZero: true, ticks: { precision: 0 } },
                    y: { stacked: true }
                }
            }
        });
    }

    const yearlyCanvas = document.getElementById('pathwayYearlyChart');
    if (yearlyCanvas && typeof yearlyCanvas.getContext === 'function') {
        if (pathwayYearlyChartInstance) {
            pathwayYearlyChartInstance.destroy();
            pathwayYearlyChartInstance = null;
        }
        const series = computed.yearlySeries || [];
        const getVal = (yrObj, lvKey) => {
            const b = (yrObj.levels && yrObj.levels[lvKey]) || makeEmptyPathwayLevelBucket();
            return isProjects ? b.totalProjects : (b.actualPeople + b.ongoingTarget);
        };

        pathwayYearlyChartInstance = new Chart(yearlyCanvas.getContext('2d'), {
            type: 'bar',
            data: {
                labels: series.map(s => `ปีงบ ${s.fiscalYear}`),
                datasets: [
                    { label: `🟢 L1 (${unit})`, data: series.map(s => getVal(s, 'L1')), backgroundColor: '#10b981', borderRadius: 4 },
                    { label: `🟡 L2 (${unit})`, data: series.map(s => getVal(s, 'L2')), backgroundColor: '#f59e0b', borderRadius: 4 },
                    { label: `🟣 L3 (${unit})`, data: series.map(s => getVal(s, 'L3')), backgroundColor: '#8b5cf6', borderRadius: 4 }
                ]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: { position: 'top', labels: { font: { size: 11 } } },
                    datalabels: {
                        color: '#ffffff',
                        font: { weight: 'bold', size: 10 },
                        formatter: (v) => v > 0 ? v.toLocaleString() : null
                    }
                },
                scales: {
                    x: { stacked: true },
                    y: { stacked: true, beginAtZero: true, ticks: { precision: 0 } }
                }
            }
        });
    }
}

function renderPathwayLevelCellHtml(bucket) {
    const b = bucket || makeEmptyPathwayLevelBucket();
    if (b.totalProjects === 0) {
        return '<div class="text-gray-300 text-xs font-mono">-</div>';
    }
    const mainPart = b.actualProjects > 0
        ? `<div class="font-bold text-gray-900 tabular-nums">${b.actualPeople.toLocaleString()} <span class="text-[10px] font-normal text-gray-500">คน</span></div><div class="text-[10px] text-gray-500">${b.actualProjects} โครงการ</div>`
        : '';
    const ongoingPart = b.ongoingProjects > 0
        ? `<div class="mt-0.5 inline-block px-1.5 py-0.5 rounded bg-sky-50 border border-sky-200 text-sky-800 text-[10px] font-semibold whitespace-nowrap" title="โครงการที่กำลังดำเนินการอยู่ (เป้าหมาย)">⏳ +${b.ongoingTarget.toLocaleString()} เป้าหมาย (${b.ongoingProjects})</div>`
        : '';
    return `${mainPart}${ongoingPart}`;
}

function renderPathwayMatrixTable(computed) {
    const tbody = document.getElementById('pathwayMatrixTableBody');
    const infoEl = document.getElementById('pathwayMatrixCountInfo');
    const clearBtn = document.getElementById('btnClearPathwayStatusFilter');
    if (!tbody) return;

    if (clearBtn) {
        clearBtn.classList.toggle('hidden', !pathwayState.statusFilter);
    }

    const filtered = getFilteredSortedPathwayRows(computed.rows);
    if (infoEl) {
        const trackLabel = getPathwayTrackLabel(pathwayState.track);
        infoEl.innerText = `แสดง ${filtered.length.toLocaleString()} จากทั้งหมด ${computed.rows.length.toLocaleString()} หน่วยงาน • ${trackLabel}`;
    }

    if (filtered.length === 0) {
        tbody.innerHTML = '<tr><td colspan="9" class="p-8 text-center text-gray-400 text-sm">ไม่พบสมาคมกีฬา / หน่วยงานที่ตรงกับเงื่อนไขการกรอง</td></tr>';
        return;
    }

    tbody.innerHTML = filtered.map((r, idx) => {
        const safeEnt = escapeJsString(r.entityName);
        const l1 = r.levels.L1;
        const l2 = r.levels.L2;
        const l3 = r.levels.L3;
        const otherCnt = r.levels['อื่นๆ'].totalProjects + r.levels.unassigned.totalProjects;
        const otherPpl = r.levels['อื่นๆ'].actualPeople + r.levels.unassigned.actualPeople;
        const otherOng = r.levels['อื่นๆ'].ongoingTarget + r.levels.unassigned.ongoingTarget;

        const wTotal = Math.max(1, (l1.actualPeople + l1.ongoingTarget) + (l2.actualPeople + l2.ongoingTarget) + (l3.actualPeople + l3.ongoingTarget));
        const hasBar = (l1.totalProjects + l2.totalProjects + l3.totalProjects) > 0;
        const p1 = hasBar ? (((l1.actualPeople + l1.ongoingTarget) / wTotal) * 100).toFixed(1) : 0;
        const p2 = hasBar ? (((l2.actualPeople + l2.ongoingTarget) / wTotal) * 100).toFixed(1) : 0;
        const p3 = hasBar ? (((l3.actualPeople + l3.ongoingTarget) / wTotal) * 100).toFixed(1) : 0;
        const barHtml = hasBar
            ? `<div class="mt-1.5 w-full h-1.5 rounded-full bg-gray-100 overflow-hidden flex" title="สัดส่วน L1:L2:L3">
                <div style="width:${p1}%" class="bg-emerald-500"></div>
                <div style="width:${p2}%" class="bg-amber-500"></div>
                <div style="width:${p3}%" class="bg-purple-500"></div>
               </div>`
            : '';

        const satPill = r.isSat
            ? '<span class="ml-1.5 px-1.5 py-0.5 rounded bg-blue-100 text-blue-800 text-[10px] font-bold">กกท.</span>'
            : '';

        const otherHtml = otherCnt > 0
            ? `<div class="text-xs font-semibold text-slate-700">${otherPpl > 0 ? `${otherPpl.toLocaleString()} คน` : '-'}</div><div class="text-[10px] text-gray-500">${otherCnt} โครงการ${otherOng > 0 ? ` (+${otherOng.toLocaleString()})` : ''}</div>`
            : '<span class="text-gray-300 text-xs">-</span>';

        return `<tr onclick="openPathwayDetailModal('${safeEnt}')" class="hover:bg-blue-50/50 cursor-pointer transition">
            <td class="p-3 text-center text-gray-400 font-mono text-xs">${idx + 1}</td>
            <td class="p-3 min-w-[210px]">
                <div class="font-bold text-gray-800 text-xs sm:text-sm">${escapeHtml(r.entityName)}${satPill}</div>
                <div class="text-[11px] text-gray-500 mt-0.5">รวม ${r.totalProjects.toLocaleString()} โครงการ • งบอนุมัติ ${r.totalBudgetApproved.toLocaleString()} ฿</div>
                ${barHtml}
            </td>
            <td class="p-3 text-right align-top bg-emerald-50/20">${renderPathwayLevelCellHtml(l1)}</td>
            <td class="p-3 text-right align-top bg-amber-50/20">${renderPathwayLevelCellHtml(l2)}</td>
            <td class="p-3 text-right align-top bg-purple-50/20">${renderPathwayLevelCellHtml(l3)}</td>
            <td class="p-3 text-right align-top">${otherHtml}</td>
            <td class="p-3 text-right align-top font-mono text-xs">
                <div class="font-bold text-blue-900">${r.totalActualPeople.toLocaleString()} <span class="font-normal text-gray-500">คน</span></div>
                ${r.totalOngoingTarget > 0 ? `<div class="text-[10px] text-sky-700">+${r.totalOngoingTarget.toLocaleString()} เป้าหมาย</div>` : ''}
            </td>
            <td class="p-3 min-w-[230px] align-top">
                <span class="inline-block px-2 py-0.5 rounded-full text-[11px] font-bold border ${r.status.badgeClass}">${escapeHtml(r.status.label)}</span>
                <div class="text-[11px] text-gray-600 mt-1 leading-snug">${escapeHtml(r.status.reason)}</div>
            </td>
            <td class="p-3 text-center align-middle whitespace-nowrap" onclick="event.stopPropagation()">
                <button type="button" onclick="openPathwayDetailModal('${safeEnt}')" class="px-2.5 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-200 text-xs font-bold transition">🔎 เจาะลึก</button>
            </td>
        </tr>`;
    }).join('');
}

function setPathwayTrack(trackKey) {
    pathwayState.track = ['all', 'coach', 'referee', 'other'].includes(trackKey) ? trackKey : 'all';
    renderPathwayView();
}

function setPathwayScope(scopeVal) {
    pathwayState.scope = ['assoc_all', 'assoc_active', 'all_with_sat'].includes(scopeVal) ? scopeVal : 'assoc_all';
    renderPathwayView();
}

function setPathwaySort(sortVal) {
    pathwayState.sortBy = sortVal || 'priority';
    if (pathwayLastComputed) renderPathwayMatrixTable(pathwayLastComputed);
    else renderPathwayView();
}

function setPathwaySearch(val) {
    pathwayState.search = String(val || '');
    if (pathwayLastComputed) renderPathwayMatrixTable(pathwayLastComputed);
    else renderPathwayView();
}

function setPathwayStatusFilter(code) {
    pathwayState.statusFilter = (pathwayState.statusFilter === code) ? '' : (code || '');
    if (pathwayLastComputed) {
        renderPathwayKpiCards(pathwayLastComputed);
        renderPathwayMatrixTable(pathwayLastComputed);
    } else {
        renderPathwayView();
    }
}

function setPathwayChartMetric(metric) {
    pathwayState.chartMetric = (metric === 'projects') ? 'projects' : 'people';
    if (pathwayLastComputed) {
        renderPathwayControlsUI(pathwayLastComputed);
        renderPathwayCharts(pathwayLastComputed);
    } else {
        renderPathwayView();
    }
}

function togglePathwayYear(yr) {
    const clean = String(yr || '').trim();
    if (!clean) return;
    const active = new Set(getEffectivePathwayYears());
    if (active.has(clean)) {
        if (active.size <= 1) {
            showToast('ต้องเลือกอย่างน้อย 1 ปีงบประมาณ', true);
            return;
        }
        active.delete(clean);
    } else {
        active.add(clean);
    }
    pathwayState.selectedYears = Array.from(active).sort((a, b) => Number(a) - Number(b));
    renderPathwayView();
}

function setPathwayYearPreset(preset) {
    const data = Array.isArray(globalData) ? globalData : [];
    const { allYears, defaultYears } = getPathwayAvailableYears(data);
    pathwayState.selectedYears = (preset === 'all') ? [...allYears] : [...defaultYears];
    renderPathwayView();
}

function onPathwayThresholdChange() {
    const l1El = document.getElementById('pathwayMinL1Input');
    const l2El = document.getElementById('pathwayMinL2Input');
    pathwayState.minL1ForL2 = clampPathwayThreshold(l1El ? l1El.value : 30, 30);
    pathwayState.minL2ForL3 = clampPathwayThreshold(l2El ? l2El.value : 15, 15);
    savePathwayThresholds();
    renderPathwayView();
}

function resetPathwayThresholds() {
    pathwayState.minL1ForL2 = 30;
    pathwayState.minL2ForL3 = 15;
    savePathwayThresholds();
    renderPathwayView();
    showToast('รีเซ็ตเกณฑ์แนะนำเป็นค่าเริ่มต้น (L1 ≥ 30 คน / L2 ≥ 15 คน) แล้ว');
}

function openPathwayDetailModal(entityName) {
    const clean = String(entityName || '').trim();
    if (!clean) return;
    pathwayState.activeModalEntity = clean;

    const detail = computeAssociationPathwayDetail(globalData, clean, {
        years: getEffectivePathwayYears(),
        thresholds: { minL1ForL2: pathwayState.minL1ForL2, minL2ForL3: pathwayState.minL2ForL3 }
    });

    const titleEl = document.getElementById('pathwayModalTitle');
    const subEl = document.getElementById('pathwayModalSubtitle');
    const exportBtn = document.getElementById('btnExportPathwayEntityPdf');
    if (titleEl) titleEl.innerText = `🧭 ${detail.entityName}`;
    if (subEl) {
        subEl.innerText = `ช่วงข้อมูล: ${formatPathwayYearsLabel(detail.years)} • รวม ${detail.totalProjects.toLocaleString()} โครงการ • ผ่านจริง ${detail.totalActualPeople.toLocaleString()} คน${detail.totalOngoingTarget > 0 ? ` (+กำลังจัด ${detail.totalOngoingTarget.toLocaleString()} คน)` : ''} • งบอนุมัติ ${detail.totalBudgetApproved.toLocaleString()} ฿`;
    }
    if (exportBtn) {
        exportBtn.onclick = () => exportPathwayAssociationPdf(detail.entityName);
    }

    const trackBoxEl = document.getElementById('pathwayModalTrackCards');
    if (trackBoxEl) {
        const renderTrackCard = (title, icon, trObj, accentCls) => {
            const l = trObj.levels;
            const st = trObj.status;
            const fmtLv = (k, bg) => `<div class="p-2 rounded-lg ${bg} text-center">
                <div class="text-[10px] font-bold text-gray-600">${k}</div>
                <div class="text-base font-extrabold text-gray-900 tabular-nums">${l[k].actualPeople.toLocaleString()} <span class="text-[10px] font-normal">คน</span></div>
                <div class="text-[10px] text-gray-500">${l[k].actualProjects} โครงการ${l[k].ongoingProjects > 0 ? ` • ⏳+${l[k].ongoingTarget.toLocaleString()}` : ''}</div>
            </div>`;
            return `<div class="bg-white rounded-xl border border-gray-200 border-t-4 ${accentCls} p-4 shadow-xs space-y-2.5">
                <div class="flex flex-wrap items-center justify-between gap-2">
                    <div class="font-bold text-sm text-gray-900">${icon} ${title}</div>
                    <span class="px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${st.badgeClass}">${escapeHtml(st.label)}</span>
                </div>
                <p class="text-xs text-gray-600 leading-relaxed">${escapeHtml(st.reason)}</p>
                <div class="grid grid-cols-3 gap-2">
                    ${fmtLv('L1', 'bg-emerald-50/70 border border-emerald-100')}
                    ${fmtLv('L2', 'bg-amber-50/70 border border-amber-100')}
                    ${fmtLv('L3', 'bg-purple-50/70 border border-purple-100')}
                </div>
            </div>`;
        };
        trackBoxEl.innerHTML =
            renderTrackCard('สายผู้ฝึกสอน (Coach)', '📣', detail.tracks.coach, 'border-t-emerald-600') +
            renderTrackCard('สายผู้ตัดสิน (Referee)', '⚖️', detail.tracks.referee, 'border-t-indigo-600');
    }

    const yrTbody = document.getElementById('pathwayModalYearTableBody');
    if (yrTbody) {
        if (detail.yearRows.length === 0) {
            yrTbody.innerHTML = '<tr><td colspan="7" class="p-4 text-center text-gray-400">ยังไม่มีโครงการในช่วงปีที่เลือก</td></tr>';
        } else {
            const cellFmt = (b) => {
                if (!b || b.totalProjects === 0) return '<span class="text-gray-300">-</span>';
                const actualStr = b.actualProjects > 0 ? `<b>${b.actualPeople.toLocaleString()}</b> คน <span class="text-[10px] text-gray-500">(${b.actualProjects})</span>` : '';
                const ongStr = b.ongoingProjects > 0 ? `<div class="text-[10px] text-sky-700 font-semibold">⏳+${b.ongoingTarget.toLocaleString()} (${b.ongoingProjects})</div>` : '';
                return `${actualStr}${ongStr}`;
            };
            yrTbody.innerHTML = detail.yearRows.map(yr => `<tr class="hover:bg-gray-50">
                <td class="p-2.5 font-bold text-blue-900 whitespace-nowrap">ปีงบ ${escapeHtml(yr.fiscalYear)}</td>
                <td class="p-2.5 text-right">${cellFmt(yr.levels.L1)}</td>
                <td class="p-2.5 text-right">${cellFmt(yr.levels.L2)}</td>
                <td class="p-2.5 text-right">${cellFmt(yr.levels.L3)}</td>
                <td class="p-2.5 text-right">${yr.levels['อื่นๆ'].totalProjects + yr.levels.unassigned.totalProjects > 0 ? `${(yr.levels['อื่นๆ'].actualPeople + yr.levels.unassigned.actualPeople).toLocaleString()} คน (${yr.levels['อื่นๆ'].totalProjects + yr.levels.unassigned.totalProjects})` : '<span class="text-gray-300">-</span>'}</td>
                <td class="p-2.5 text-right font-mono font-bold text-gray-800">${yr.totalActualPeople.toLocaleString()} คน${yr.totalOngoingTarget > 0 ? ` <span class="text-[10px] text-sky-700">(+${yr.totalOngoingTarget.toLocaleString()})</span>` : ''}</td>
                <td class="p-2.5 text-right font-mono text-gray-700">${yr.totalBudgetApproved.toLocaleString()} ฿</td>
            </tr>`).join('');
        }
    }

    const projTbody = document.getElementById('pathwayModalProjectsBody');
    if (projTbody) {
        if (detail.projects.length === 0) {
            projTbody.innerHTML = '<tr><td colspan="7" class="p-6 text-center text-gray-400">ยังไม่มีโครงการที่ใช้งานอยู่ในช่วงปีที่เลือก (ไม่นับรายการยกเลิก/ไม่ส่ง)</td></tr>';
        } else {
            projTbody.innerHTML = detail.projects.map((p, i) => {
                const lvBadge = p.level === 'L1'
                    ? '<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">L1</span>'
                    : p.level === 'L2'
                        ? '<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800">L2</span>'
                        : p.level === 'L3'
                            ? '<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-purple-100 text-purple-800">L3</span>'
                            : `<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-gray-100 text-gray-700">${escapeHtml(p.level === 'unassigned' ? 'รอระบุ' : p.level)}</span>`;
                const trkBadge = p.track === 'coach'
                    ? '<span class="text-[11px] text-emerald-700 font-semibold">📣 ผู้ฝึกสอน</span>'
                    : p.track === 'referee'
                        ? '<span class="text-[11px] text-indigo-700 font-semibold">⚖️ ผู้ตัดสิน</span>'
                        : '<span class="text-[11px] text-slate-600">🎯 เฉพาะทาง/อื่นๆ</span>';
                const pplCell = p.isCompleted
                    ? `<span class="font-bold text-emerald-700">${p.passedPeople.toLocaleString()}</span> <span class="text-[10px] text-gray-400">/ ${p.targetPeople.toLocaleString()}</span>`
                    : `<span class="text-sky-700 font-semibold">เป้า ${p.targetPeople.toLocaleString()}</span>`;
                const safeId = escapeJsString(p.id);
                return `<tr class="hover:bg-blue-50/40">
                    <td class="p-2.5 text-center text-gray-400 font-mono text-xs">${i + 1}</td>
                    <td class="p-2.5 font-mono text-xs whitespace-nowrap">
                        <button type="button" onclick="openProjectDetailModal('${safeId}')" class="text-blue-700 hover:underline font-bold" title="ดูรายละเอียดโครงการ">${escapeHtml(p.id || '-')}</button>
                        <div class="text-[10px] text-gray-400">ปี ${escapeHtml(p.fy || '-')}</div>
                    </td>
                    <td class="p-2.5 text-xs text-gray-800">
                        <div class="font-semibold">${escapeHtml(p.name || p.activity || '-')}</div>
                        ${p.name && p.activity && p.name !== p.activity ? `<div class="text-[10px] text-gray-500">${escapeHtml(p.activity)}</div>` : ''}
                    </td>
                    <td class="p-2.5 text-center">${lvBadge}</td>
                    <td class="p-2.5 whitespace-nowrap">${trkBadge}</td>
                    <td class="p-2.5 text-right font-mono text-xs whitespace-nowrap">${pplCell}</td>
                    <td class="p-2.5 text-right font-mono text-xs whitespace-nowrap">
                        <div class="font-semibold text-gray-800">${p.approvedBudget.toLocaleString()} ฿</div>
                        <div class="text-[10px] ${p.isCompleted ? 'text-emerald-700' : 'text-amber-700'}">${escapeHtml(p.status || '-')}</div>
                    </td>
                </tr>`;
            }).join('');
        }
    }

    const modal = document.getElementById('pathwayDetailModal');
    const content = document.getElementById('pathwayDetailModalContent');
    if (modal && content) {
        modal.classList.remove('hidden');
        setTimeout(() => content.classList.remove('scale-95', 'opacity-0'), 10);
    }
}

function closePathwayDetailModal() {
    const modal = document.getElementById('pathwayDetailModal');
    const content = document.getElementById('pathwayDetailModalContent');
    if (!modal || modal.classList.contains('hidden')) return;
    if (content) content.classList.add('scale-95', 'opacity-0');
    setTimeout(() => modal.classList.add('hidden'), 200);
}

function exportPathwayMatrixExcel() {
    if (typeof XLSX === 'undefined' || !XLSX || !XLSX.utils) {
        showToast('ไม่พบไลบรารีสำหรับสร้างไฟล์ Excel กรุณารีเฟรชหน้าจอ', true);
        return;
    }
    const computed = pathwayLastComputed || computePathwayMatrixData(globalData, {
        years: getEffectivePathwayYears(),
        track: pathwayState.track,
        scope: pathwayState.scope,
        thresholds: { minL1ForL2: pathwayState.minL1ForL2, minL2ForL3: pathwayState.minL2ForL3 }
    });
    const rows = getFilteredSortedPathwayRows(computed.rows);
    if (rows.length === 0) {
        showToast('ไม่มีข้อมูลสำหรับ Export Excel ในเงื่อนไขที่เลือก', true);
        return;
    }

    const wb = XLSX.utils.book_new();
    const matrixHeaders = [
        'ลำดับ', 'สมาคมกีฬา / หน่วยงาน', 'ช่วงปีงบประมาณ', 'สายงานที่กรอง',
        'L1 ผ่านจริง (คน)', 'L1 เสร็จสิ้น (โครงการ)', 'L1 กำลังจัดเป้าหมาย (คน)', 'L1 กำลังจัด (โครงการ)',
        'L2 ผ่านจริง (คน)', 'L2 เสร็จสิ้น (โครงการ)', 'L2 กำลังจัดเป้าหมาย (คน)', 'L2 กำลังจัด (โครงการ)',
        'L3 ผ่านจริง (คน)', 'L3 เสร็จสิ้น (โครงการ)', 'L3 กำลังจัดเป้าหมาย (คน)', 'L3 กำลังจัด (โครงการ)',
        'อื่นๆ/รอระบุ (คน)', 'อื่นๆ/รอระบุ (โครงการ)', 'รวมผ่านจริงทั้งหมด (คน)', 'รวมกำลังจัดเป้าหมาย (คน)',
        'รวมโครงการทั้งหมด', 'งบประมาณอนุมัติรวม (บาท)', 'งบประมาณใช้จริงรวม (บาท)',
        'คำแนะนำเส้นทางพัฒนา', 'เหตุผลประกอบคำแนะนำ'
    ];
    const yrsText = formatPathwayYearsLabel(computed.years);
    const trackText = getPathwayTrackLabel(pathwayState.track);
    const matrixAoa = [matrixHeaders];
    rows.forEach((r, idx) => {
        const otherPeople = r.levels['อื่นๆ'].actualPeople + r.levels.unassigned.actualPeople;
        const otherProj = r.levels['อื่นๆ'].totalProjects + r.levels.unassigned.totalProjects;
        matrixAoa.push([
            idx + 1, r.entityName, yrsText, trackText,
            r.levels.L1.actualPeople, r.levels.L1.actualProjects, r.levels.L1.ongoingTarget, r.levels.L1.ongoingProjects,
            r.levels.L2.actualPeople, r.levels.L2.actualProjects, r.levels.L2.ongoingTarget, r.levels.L2.ongoingProjects,
            r.levels.L3.actualPeople, r.levels.L3.actualProjects, r.levels.L3.ongoingTarget, r.levels.L3.ongoingProjects,
            otherPeople, otherProj, r.totalActualPeople, r.totalOngoingTarget,
            r.totalProjects, r.totalBudgetApproved, r.totalBudgetSpent,
            r.status.label, r.status.reason
        ]);
    });
    const ws1 = XLSX.utils.aoa_to_sheet(matrixAoa);
    ws1['!cols'] = [
        { wch: 6 }, { wch: 38 }, { wch: 22 }, { wch: 20 },
        { wch: 15 }, { wch: 16 }, { wch: 18 }, { wch: 16 },
        { wch: 15 }, { wch: 16 }, { wch: 18 }, { wch: 16 },
        { wch: 15 }, { wch: 16 }, { wch: 18 }, { wch: 16 },
        { wch: 16 }, { wch: 16 }, { wch: 18 }, { wch: 18 },
        { wch: 16 }, { wch: 20 }, { wch: 20 }, { wch: 22 }, { wch: 48 }
    ];
    XLSX.utils.book_append_sheet(wb, ws1, 'เมทริกซ์ L1-L3 รายสมาคม');

    const yrHeaders = [
        'ปีงบประมาณ',
        'L1 ผ่านจริง (คน)', 'L1 กำลังจัดเป้าหมาย (คน)', 'L1 โครงการรวม',
        'L2 ผ่านจริง (คน)', 'L2 กำลังจัดเป้าหมาย (คน)', 'L2 โครงการรวม',
        'L3 ผ่านจริง (คน)', 'L3 กำลังจัดเป้าหมาย (คน)', 'L3 โครงการรวม',
        'อื่นๆ/รอระบุ โครงการรวม', 'งบอนุมัติรวม (บาท)'
    ];
    const yrAoa = [yrHeaders];
    (computed.yearlySeries || []).forEach(s => {
        const l = s.levels;
        const yrApp = l.L1.budgetApproved + l.L2.budgetApproved + l.L3.budgetApproved + l['อื่นๆ'].budgetApproved + l.unassigned.budgetApproved;
        yrAoa.push([
            `พ.ศ. ${s.fiscalYear}`,
            l.L1.actualPeople, l.L1.ongoingTarget, l.L1.totalProjects,
            l.L2.actualPeople, l.L2.ongoingTarget, l.L2.totalProjects,
            l.L3.actualPeople, l.L3.ongoingTarget, l.L3.totalProjects,
            l['อื่นๆ'].totalProjects + l.unassigned.totalProjects,
            yrApp
        ]);
    });
    const ws2 = XLSX.utils.aoa_to_sheet(yrAoa);
    ws2['!cols'] = [{ wch: 14 }, { wch: 16 }, { wch: 20 }, { wch: 14 }, { wch: 16 }, { wch: 20 }, { wch: 14 }, { wch: 16 }, { wch: 20 }, { wch: 14 }, { wch: 18 }, { wch: 18 }];
    XLSX.utils.book_append_sheet(wb, ws2, 'สรุปแนวโน้มรายปี');

    const fname = `เส้นทางพัฒนา_L1-L3_${sanitizeFileName(computed.years.join('-'))}.xlsx`;
    XLSX.writeFile(wb, fname);
    showToast(`Export Excel เส้นทาง L1–L3 (${rows.length} หน่วยงาน) สำเร็จ`);
}

function buildPathwayOverviewPdfHtml() {
    const computed = pathwayLastComputed || computePathwayMatrixData(globalData, {
        years: getEffectivePathwayYears(),
        track: pathwayState.track,
        scope: pathwayState.scope,
        thresholds: { minL1ForL2: pathwayState.minL1ForL2, minL2ForL3: pathwayState.minL2ForL3 }
    });
    const rows = getFilteredSortedPathwayRows(computed.rows);
    const sc = computed.statusCounts;
    const printedAt = new Date().toLocaleString('th-TH', { year: 'numeric', month: 'short', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false }) + ' น.';
    const actorLabel = (typeof currentUser !== 'undefined' && currentUser && currentUser.displayName) ? currentUser.displayName : 'ผู้เข้าชมทั่วไป';
    const yearsText = formatPathwayYearsLabel(computed.years);
    const trackText = getPathwayTrackLabel(pathwayState.track);

    const fmtCell = (b) => {
        if (!b || b.totalProjects === 0) return '<span style="color:#cbd5e1">-</span>';
        const act = b.actualProjects > 0 ? `<b>${b.actualPeople.toLocaleString()}</b> (${b.actualProjects})` : '';
        const ong = b.ongoingProjects > 0 ? `<div style="color:#0369a1;font-size:8.5px">⏳+${b.ongoingTarget.toLocaleString()} (${b.ongoingProjects})</div>` : '';
        return `${act}${ong}`;
    };

    const tableRowsHtml = rows.slice(0, 120).map((r, i) => `<tr>
        <td style="text-align:center;color:#64748b">${i + 1}</td>
        <td><b>${escapeHtml(r.entityName)}</b><div style="font-size:8px;color:#64748b">${r.totalProjects} โครงการ • ${r.totalBudgetApproved.toLocaleString()} ฿</div></td>
        <td style="text-align:right">${fmtCell(r.levels.L1)}</td>
        <td style="text-align:right">${fmtCell(r.levels.L2)}</td>
        <td style="text-align:right">${fmtCell(r.levels.L3)}</td>
        <td style="text-align:right"><b>${r.totalActualPeople.toLocaleString()}</b>${r.totalOngoingTarget > 0 ? `<div style="font-size:8px;color:#0369a1">+${r.totalOngoingTarget.toLocaleString()}</div>` : ''}</td>
        <td><span style="font-weight:700">${escapeHtml(r.status.label)}</span><div style="font-size:8px;color:#475569">${escapeHtml(r.status.reason)}</div></td>
    </tr>`).join('');

    return `<!DOCTYPE html>
<html lang="th">
<head>
<meta charset="UTF-8">
<title>รายงานวิเคราะห์เส้นทางพัฒนา L1–L3 (${escapeHtml(yearsText)})</title>
<link href="https://fonts.googleapis.com/css2?family=Prompt:wght@300;400;500;600;700&display=swap" rel="stylesheet">
<style>
@page { size: A4 landscape; margin: 7mm; }
* { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
body { font-family: 'Prompt', sans-serif; margin: 0; padding: 12px; background: #eef2f7; color: #1e293b; font-size: 9.5px; }
.bar { max-width: 1120px; margin: 0 auto 10px; background: #1e293b; color: #fff; padding: 8px 14px; border-radius: 10px; display: flex; justify-content: space-between; align-items: center; }
.bar button { border: none; border-radius: 7px; padding: 6px 14px; font-family: inherit; font-weight: 700; cursor: pointer; font-size: 12px; }
.btn-p { background: #eab308; color: #1e3a8a; margin-right: 6px; }
.btn-c { background: rgba(255,255,255,0.15); color: #fff; }
.wrap { max-width: 1120px; margin: 0 auto; background: #fff; border-radius: 10px; padding: 12px 14px; box-shadow: 0 4px 18px rgba(15,23,42,.08); }
.hdr { background: linear-gradient(135deg,#1e3a8a,#1d4ed8); color: #fff; padding: 10px 14px; border-radius: 9px; border-bottom: 3px solid #facc15; display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px; }
.hdr h1 { margin: 0; font-size: 14px; }
.kpi-6 { display: grid; grid-template-columns: repeat(6, 1fr); gap: 6px; margin-bottom: 8px; }
.kbox { border: 1px solid #e2e8f0; border-left: 3px solid #3b82f6; border-radius: 7px; padding: 6px 8px; background: #f8fafc; }
.kbox .t { font-size: 8.5px; font-weight: 700; color: #475569; }
.kbox .v { font-size: 15px; font-weight: 800; color: #0f172a; }
table { width: 100%; border-collapse: collapse; font-size: 9px; }
th, td { border: 1px solid #e2e8f0; padding: 4px 6px; vertical-align: top; }
th { background: #f1f5f9; color: #1e3a8a; font-weight: 700; text-align: left; }
@media print { body { background: #fff; padding: 0; } .wrap { box-shadow: none; padding: 0; max-width: 100%; } .no-print { display: none !important; } thead { display: table-header-group; } tr { page-break-inside: avoid; } }
</style>
</head>
<body>
<div class="bar no-print">
    <div>📄 รายงานวิเคราะห์เส้นทางพัฒนาบุคลากร L1–L3 (A4 แนวนอน)</div>
    <div><button class="btn-p" onclick="window.print()">🖨️ บันทึกเป็น PDF / พิมพ์</button><button class="btn-c" onclick="window.close()">✖ ปิด</button></div>
</div>
<div class="wrap">
    <div class="hdr">
        <div>
            <h1>🧭 รายงานวิเคราะห์เส้นทางพัฒนาบุคลากรระดับ L1–L3 รายสมาคมกีฬาฯ</h1>
            <div style="font-size:10px;opacity:.92">ช่วงข้อมูล: ${escapeHtml(yearsText)} • สายงาน: ${escapeHtml(trackText)} • เกณฑ์ต่อยอด: L1≥${computed.thresholds.minL1ForL2} / L2≥${computed.thresholds.minL2ForL3} คน</div>
        </div>
        <div style="text-align:right;font-size:9px">
            <div>แสดง ${rows.length.toLocaleString()} / ${computed.rows.length.toLocaleString()} หน่วยงาน</div>
            <div>พิมพ์เมื่อ: ${escapeHtml(printedAt)} • โดย: ${escapeHtml(actorLabel)}</div>
        </div>
    </div>
    <div class="kpi-6">
        <div class="kbox" style="border-left-color:#10b981"><div class="t">🚀 พร้อมขึ้น L2</div><div class="v">${sc.ready_l2} แห่ง</div></div>
        <div class="kbox" style="border-left-color:#f59e0b"><div class="t">⭐ พร้อมขึ้น L3</div><div class="v">${sc.ready_l3} แห่ง</div></div>
        <div class="kbox" style="border-left-color:#0284c7"><div class="t">⏳ กำลังต่อยอด L2/L3</div><div class="v">${sc.in_progress} แห่ง</div></div>
        <div class="kbox" style="border-left-color:#7c3aed"><div class="t">🏆 ครบ L1–L3</div><div class="v">${sc.complete} แห่ง</div></div>
        <div class="kbox" style="border-left-color:#4f46e5"><div class="t">🌱 ควรเติมฐาน L1</div><div class="v">${sc.build_l1} แห่ง</div></div>
        <div class="kbox" style="border-left-color:#94a3b8"><div class="t">⚪ ยังไม่เคยจัด</div><div class="v">${sc.none} แห่ง</div></div>
    </div>
    <table>
        <thead>
            <tr>
                <th style="width:28px;text-align:center">#</th>
                <th style="width:23%">สมาคมกีฬา / หน่วยงาน</th>
                <th style="width:10%;text-align:right">L1 พื้นฐาน</th>
                <th style="width:10%;text-align:right">L2 กลาง</th>
                <th style="width:10%;text-align:right">L3 สูง</th>
                <th style="width:9%;text-align:right">รวมคน</th>
                <th>คำแนะนำเส้นทางพัฒนาต่อ &amp; เหตุผล</th>
            </tr>
        </thead>
        <tbody>${tableRowsHtml}</tbody>
    </table>
    ${rows.length > 120 ? `<div style="margin-top:6px;font-size:8.5px;color:#64748b;text-align:right">* แสดง 120 อันดับแรกจากทั้งหมด ${rows.length.toLocaleString()} หน่วยงาน (ใช้ Export Excel เพื่อดูทั้งหมด)</div>` : ''}
</div>
<script>(function(){const t=()=>setTimeout(()=>window.print(),350);if(document.fonts&&document.fonts.ready)document.fonts.ready.then(t).catch(t);else window.addEventListener('load',t);})();<\/script>
</body>
</html>`;
}

function exportPathwayOverviewPdf() {
    const computed = pathwayLastComputed || computePathwayMatrixData(globalData, {
        years: getEffectivePathwayYears(),
        track: pathwayState.track,
        scope: pathwayState.scope,
        thresholds: { minL1ForL2: pathwayState.minL1ForL2, minL2ForL3: pathwayState.minL2ForL3 }
    });
    const rows = getFilteredSortedPathwayRows(computed.rows);
    if (rows.length === 0) {
        showToast('ไม่มีข้อมูลสำหรับสร้างรายงาน PDF ในเงื่อนไขที่เลือก', true);
        return;
    }
    const win = window.open('', '_blank', 'width=1240,height=860');
    if (!win) {
        showToast('เบราว์เซอร์บล็อกหน้าต่างป๊อปอัป กรุณาอนุญาต Pop-up แล้วลองใหม่อีกครั้ง', true);
        return;
    }
    win.document.open();
    win.document.write(buildPathwayOverviewPdfHtml());
    win.document.close();
}

function buildPathwayAssociationPdfHtml(entityName) {
    const detail = computeAssociationPathwayDetail(globalData, entityName, {
        years: getEffectivePathwayYears(),
        thresholds: { minL1ForL2: pathwayState.minL1ForL2, minL2ForL3: pathwayState.minL2ForL3 }
    });
    const printedAt = new Date().toLocaleString('th-TH', { year: 'numeric', month: 'short', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false }) + ' น.';
    const actorLabel = (typeof currentUser !== 'undefined' && currentUser && currentUser.displayName) ? currentUser.displayName : 'ผู้เข้าชมทั่วไป';
    const yearsText = formatPathwayYearsLabel(detail.years);

    const fmtLvBox = (lbl, b) => `<div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:6px;padding:4px 6px;text-align:center">
        <div style="font-size:8.5px;color:#475569;font-weight:700">${lbl}</div>
        <div style="font-size:13px;font-weight:800;color:#0f172a">${b.actualPeople.toLocaleString()} คน</div>
        <div style="font-size:8px;color:#64748b">${b.actualProjects} โครงการ${b.ongoingProjects > 0 ? ` • ⏳+${b.ongoingTarget.toLocaleString()}` : ''}</div>
    </div>`;

    const yrRowsHtml = detail.yearRows.map(y => `<tr>
        <td><b>ปีงบ ${escapeHtml(y.fiscalYear)}</b></td>
        <td style="text-align:right">${y.levels.L1.actualPeople.toLocaleString()} คน (${y.levels.L1.actualProjects})${y.levels.L1.ongoingProjects ? ` <span style="color:#0369a1">+${y.levels.L1.ongoingTarget}</span>` : ''}</td>
        <td style="text-align:right">${y.levels.L2.actualPeople.toLocaleString()} คน (${y.levels.L2.actualProjects})${y.levels.L2.ongoingProjects ? ` <span style="color:#0369a1">+${y.levels.L2.ongoingTarget}</span>` : ''}</td>
        <td style="text-align:right">${y.levels.L3.actualPeople.toLocaleString()} คน (${y.levels.L3.actualProjects})${y.levels.L3.ongoingProjects ? ` <span style="color:#0369a1">+${y.levels.L3.ongoingTarget}</span>` : ''}</td>
        <td style="text-align:right"><b>${y.totalActualPeople.toLocaleString()}</b>${y.totalOngoingTarget ? ` (+${y.totalOngoingTarget.toLocaleString()})` : ''}</td>
        <td style="text-align:right">${y.totalBudgetApproved.toLocaleString()} ฿</td>
    </tr>`).join('');

    const projRowsHtml = detail.projects.length === 0
        ? '<tr><td colspan="6" style="text-align:center;color:#94a3b8;padding:10px">ยังไม่มีโครงการที่ใช้งานอยู่ในช่วงปีที่เลือก</td></tr>'
        : detail.projects.map((p, i) => `<tr>
            <td style="text-align:center">${i + 1}</td>
            <td><b>${escapeHtml(p.id)}</b> (ปี ${escapeHtml(p.fy)})</td>
            <td>${escapeHtml(p.name || p.activity || '-')}</td>
            <td style="text-align:center"><b>${escapeHtml(p.level === 'unassigned' ? 'รอระบุ' : p.level)}</b></td>
            <td>${escapeHtml(p.track === 'coach' ? 'ผู้ฝึกสอน' : p.track === 'referee' ? 'ผู้ตัดสิน' : 'เฉพาะทาง/อื่นๆ')}</td>
            <td style="text-align:right">${p.isCompleted ? `${p.passedPeople.toLocaleString()} / ${p.targetPeople.toLocaleString()} คน` : `เป้า ${p.targetPeople.toLocaleString()} คน`} • ${p.approvedBudget.toLocaleString()} ฿</td>
        </tr>`).join('');

    return `<!DOCTYPE html>
<html lang="th">
<head>
<meta charset="UTF-8">
<title>ใบวิเคราะห์เส้นทางพัฒนา L1–L3 • ${escapeHtml(detail.entityName)}</title>
<link href="https://fonts.googleapis.com/css2?family=Prompt:wght@300;400;500;600;700&display=swap" rel="stylesheet">
<style>
@page { size: A4 landscape; margin: 7mm; }
* { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
body { font-family: 'Prompt', sans-serif; margin: 0; padding: 12px; background: #eef2f7; color: #1e293b; font-size: 9.5px; }
.bar { max-width: 1120px; margin: 0 auto 10px; background: #1e293b; color: #fff; padding: 8px 14px; border-radius: 10px; display: flex; justify-content: space-between; align-items: center; }
.bar button { border: none; border-radius: 7px; padding: 6px 14px; font-family: inherit; font-weight: 700; cursor: pointer; font-size: 12px; }
.btn-p { background: #eab308; color: #1e3a8a; margin-right: 6px; }
.btn-c { background: rgba(255,255,255,0.15); color: #fff; }
.wrap { max-width: 1120px; margin: 0 auto; background: #fff; border-radius: 10px; padding: 12px 14px; box-shadow: 0 4px 18px rgba(15,23,42,.08); }
.hdr { background: linear-gradient(135deg,#1e3a8a,#1d4ed8); color: #fff; padding: 10px 14px; border-radius: 9px; border-bottom: 3px solid #facc15; display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px; }
.hdr h1 { margin: 0; font-size: 13.5px; }
.grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-bottom: 8px; }
.card { border: 1px solid #cbd5e1; border-radius: 8px; padding: 8px 10px; }
.grid-3 { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; margin-top: 6px; }
table { width: 100%; border-collapse: collapse; font-size: 9px; margin-bottom: 8px; }
th, td { border: 1px solid #e2e8f0; padding: 4px 6px; }
th { background: #f1f5f9; color: #1e3a8a; font-weight: 700; text-align: left; }
@media print { body { background: #fff; padding: 0; } .wrap { box-shadow: none; padding: 0; max-width: 100%; } .no-print { display: none !important; } tr { page-break-inside: avoid; } }
</style>
</head>
<body>
<div class="bar no-print">
    <div>📄 ใบวิเคราะห์เส้นทางพัฒนาบุคลากร L1–L3 รายสมาคม (A4 แนวนอน)</div>
    <div><button class="btn-p" onclick="window.print()">🖨️ บันทึกเป็น PDF / พิมพ์</button><button class="btn-c" onclick="window.close()">✖ ปิด</button></div>
</div>
<div class="wrap">
    <div class="hdr">
        <div>
            <h1>🧭 ใบวิเคราะห์เส้นทางพัฒนาบุคลากร L1–L3: ${escapeHtml(detail.entityName)}</h1>
            <div style="font-size:10px;opacity:.92">ช่วงข้อมูล: ${escapeHtml(yearsText)} • รวม ${detail.totalProjects} โครงการ • ผ่านจริง ${detail.totalActualPeople.toLocaleString()} คน • งบอนุมัติ ${detail.totalBudgetApproved.toLocaleString()} ฿</div>
        </div>
        <div style="text-align:right;font-size:9px">
            <div>เกณฑ์: L1≥${detail.thresholds.minL1ForL2} / L2≥${detail.thresholds.minL2ForL3} คน</div>
            <div>พิมพ์เมื่อ: ${escapeHtml(printedAt)} • โดย: ${escapeHtml(actorLabel)}</div>
        </div>
    </div>
    <div class="grid-2">
        <div class="card">
            <div style="display:flex;justify-content:space-between;align-items:center"><b>📣 สายผู้ฝึกสอน (Coach)</b><b>${escapeHtml(detail.tracks.coach.status.label)}</b></div>
            <div style="font-size:8.5px;color:#475569;margin-top:2px">${escapeHtml(detail.tracks.coach.status.reason)}</div>
            <div class="grid-3">${fmtLvBox('L1', detail.tracks.coach.levels.L1)}${fmtLvBox('L2', detail.tracks.coach.levels.L2)}${fmtLvBox('L3', detail.tracks.coach.levels.L3)}</div>
        </div>
        <div class="card">
            <div style="display:flex;justify-content:space-between;align-items:center"><b>⚖️ สายผู้ตัดสิน (Referee)</b><b>${escapeHtml(detail.tracks.referee.status.label)}</b></div>
            <div style="font-size:8.5px;color:#475569;margin-top:2px">${escapeHtml(detail.tracks.referee.status.reason)}</div>
            <div class="grid-3">${fmtLvBox('L1', detail.tracks.referee.levels.L1)}${fmtLvBox('L2', detail.tracks.referee.levels.L2)}${fmtLvBox('L3', detail.tracks.referee.levels.L3)}</div>
        </div>
    </div>
    <table>
        <thead><tr><th>ปีงบประมาณ</th><th style="text-align:right">L1</th><th style="text-align:right">L2</th><th style="text-align:right">L3</th><th style="text-align:right">รวมคน (ผ่านจริง)</th><th style="text-align:right">งบอนุมัติ</th></tr></thead>
        <tbody>${yrRowsHtml}</tbody>
    </table>
    <table>
        <thead><tr><th style="width:26px;text-align:center">#</th><th style="width:17%">รหัส / ปี</th><th>ชื่อโครงการ / กิจกรรม</th><th style="width:55px;text-align:center">ระดับ</th><th style="width:90px">สายงาน</th><th style="width:170px;text-align:right">บุคลากร • งบอนุมัติ</th></tr></thead>
        <tbody>${projRowsHtml}</tbody>
    </table>
</div>
<script>(function(){const t=()=>setTimeout(()=>window.print(),350);if(document.fonts&&document.fonts.ready)document.fonts.ready.then(t).catch(t);else window.addEventListener('load',t);})();<\/script>
</body>
</html>`;
}

function exportPathwayAssociationPdf(entityName) {
    const clean = String(entityName || pathwayState.activeModalEntity || '').trim();
    if (!clean) return;
    const win = window.open('', '_blank', 'width=1240,height=860');
    if (!win) {
        showToast('เบราว์เซอร์บล็อกหน้าต่างป๊อปอัป กรุณาอนุญาต Pop-up แล้วลองใหม่อีกครั้ง', true);
        return;
    }
    win.document.open();
    win.document.write(buildPathwayAssociationPdfHtml(clean));
    win.document.close();
}
