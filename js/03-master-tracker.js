// Module: js/03-master-tracker.js — Tab Router, Master Data Defaults/Sync, Data Quality Guard & Coordinator Tracker
function switchTab(tabName) {
    if (tabName === 'tracker') {
        if (!isLoggedIn()) { openLoginModal(); return; }
        if (!canViewTracker()) { showToast('เฉพาะผู้บริหาร (EXECUTIVE) หรือผู้ดูแลระบบ (ADMIN) เท่านั้น', true); return; }
    }
    if (tabName === 'form') {
        if (!isLoggedIn()) { openLoginModal(); return; }
        if (!canWriteAnyProject()) { showToast('บัญชีผู้บริหาร (EXECUTIVE) ดูรายงานอย่างเดียว ไม่สามารถบันทึกข้อมูลได้', true); return; }
    }
    if (tabName === 'personnel' && !isLoggedIn()) { openLoginModal(); return; }
    if (tabName === 'audit' && !isLoggedIn()) { openLoginModal(); return; }
    if (tabName === 'users' && !isAdmin()) { showToast('เฉพาะผู้ดูแลระบบ (ADMIN) เท่านั้น', true); return; }
    if (tabName === 'master' && !isAdmin()) { showToast('เฉพาะผู้ดูแลระบบ (ADMIN) เท่านั้น', true); return; }

    ['dashboard', 'analytics', 'pathway', 'map', 'tracker', 'personnel', 'form', 'audit', 'users', 'master'].forEach(t => {
        const sec = document.getElementById(`tab-${t}`);
        if (sec) sec.classList.add('hidden');
    });
    const targetSec = document.getElementById(`tab-${tabName}`);
    if (targetSec) targetSec.classList.remove('hidden');
    closeAllNavDropdowns();
    syncNavbarActiveState(tabName);

    if (tabName === 'form') {
        applyFormCategoryConstraints();
        const yearFilter = document.getElementById('globalFilterYear').value;
        const prefixEl = document.getElementById('projectIdPrefix');
        if (prefixEl && !document.getElementById('projectIdInput').value) {
            prefixEl.value = (yearFilter && SUPPORTED_FISCAL_YEARS.includes(yearFilter))
                ? `NSDF-${yearFilter.slice(-2)}-01/`
                : DEFAULT_FORM_PREFIX;
            if (!prefixEl.value && prefixEl.options.length > 0) prefixEl.selectedIndex = 0;
            const mainCatVal = document.getElementById('mainCategory').value;
            if (mainCatVal === 'การพัฒนาบุคลากรโดยการกีฬาแห่งประเทศไทย') {
                populateFormSubCategoryOptions(mainCatVal, false);
            }
        }
        if (!skipNextDraftPrompt && typeof checkAndShowFormDraftBanner === 'function') {
            checkAndShowFormDraftBanner();
        }
        skipNextDraftPrompt = false;
        if (typeof updateFormFyMismatchHint === 'function') updateFormFyMismatchHint();
    }

    if (typeof closeMobileMoreSheet === 'function') closeMobileMoreSheet();
    if (typeof syncMobileBottomNavActive === 'function') syncMobileBottomNavActive(tabName);
    if (window.innerWidth < 768) {
        window.scrollTo({ top: 0, behavior: 'smooth' });
    }
    if (tabName === 'tracker') renderCoordinatorTracker();
    if (tabName === 'personnel' && typeof loadPersonnelAnalyticsData === 'function') {
        if (typeof populatePersonnelAssocFilter === 'function') populatePersonnelAssocFilter();
        loadPersonnelAnalyticsData();
    }
    if(tabName === 'dashboard' || tabName === 'analytics') loadData(2, true, false, globalData.length > 0);
    if (tabName === 'pathway') {
        if (typeof renderPathwayView === 'function') renderPathwayView();
        loadData(2, true, false, globalData.length > 0);
    }
    if(tabName === 'audit') loadAuditLogs();
    if(tabName === 'users') loadUsersList();
    if(tabName === 'master' && typeof openMasterDataTab === 'function') openMasterDataTab();
    
    if(tabName === 'map') {
        if (typeof renderQuickYearPills === 'function') renderQuickYearPills('mapYearPills');
        if (typeof updateMapHeaderMeta === 'function') updateMapHeaderMeta(currentFilteredData, null, null);
        if(!mapInstance) initMap();
        setTimeout(() => { if(mapInstance) mapInstance.invalidateSize(); }, 200);
    }
}

function switchDataView(viewMode) {
    currentDataView = viewMode;
    const btnTable = document.getElementById('btn-view-table');
    const btnKanban = document.getElementById('btn-view-kanban');
    const secTable = document.getElementById('view-section-table');
    const secKanban = document.getElementById('view-section-kanban');

    if(viewMode === 'table') {
        btnTable.className = "px-3.5 py-1 bg-white shadow-sm rounded-md text-sm font-bold text-blue-800 w-1/2 sm:w-auto transition whitespace-nowrap";
        btnKanban.className = "px-3.5 py-1 text-sm font-medium text-gray-600 hover:text-blue-800 rounded-md w-1/2 sm:w-auto transition whitespace-nowrap";
        secTable.classList.remove('hidden'); secKanban.classList.add('hidden');
    } else {
        btnKanban.className = "px-3.5 py-1 bg-white shadow-sm rounded-md text-sm font-bold text-blue-800 w-1/2 sm:w-auto transition whitespace-nowrap";
        btnTable.className = "px-3.5 py-1 text-sm font-medium text-gray-600 hover:text-blue-800 rounded-md w-1/2 sm:w-auto transition whitespace-nowrap";
        secTable.classList.add('hidden'); secKanban.classList.remove('hidden');
    }
    renderPaginatedView();
}

function switchFormMode(mode) {
    const btnSingle = document.getElementById('btn-mode-single');
    const btnBatch = document.getElementById('btn-mode-batch');
    if (mode === 'single') {
        btnSingle.className = "pb-2 border-b-2 border-blue-600 font-bold text-blue-900";
        btnBatch.className = "pb-2 border-b-2 border-transparent text-gray-500 hover:text-blue-600";
        document.getElementById('section-single').classList.remove('hidden');
        document.getElementById('section-batch').classList.add('hidden');
    } else {
        btnBatch.className = "pb-2 border-b-2 border-blue-600 font-bold text-blue-900";
        btnSingle.className = "pb-2 border-b-2 border-transparent text-gray-500 hover:text-blue-600";
        document.getElementById('section-batch').classList.remove('hidden');
        document.getElementById('section-single').classList.add('hidden');
    }
}

// ชุดหลักสูตร กกท. แยกตามปีงบประมาณ (สามารถเพิ่มชื่อหลักสูตรใหม่ของแต่ละปีในภายหลังได้ตรงนี้)
const satCoursesDefault = [
    "การเพิ่มศักยภาพในการบริหารจัดการกีฬาไปสู่ความเป็นเลิศฯ (ธรรมาภิบาล)",
    "การจัดการกีฬาขั้นสูงตามแนวทาง International Olympic Academy",
    "การพัฒนานักจัดระดับความพิการ (National Classifier)",
    "การพัฒนาบุคลากรกีฬาสู่นักบริหารจัดการองค์กรกีฬาเพื่อความยั่งยืน",
    "การสร้างมาตรฐานบุคลากรกีฬาสู่ผู้นำกีฬา"
];
const satCoursesByYear = {
    '2569': [...satCoursesDefault],
    '2570': [...satCoursesDefault],
    '2571': [...satCoursesDefault]
};

function getSatCoursesForId(prefixOrId) {
    const match = String(prefixOrId || '').match(/NSDF\s*-\s*(\d{2})\s*-/i);
    const fy = match ? ('25' + match[1]) : '2570';
    return satCoursesByYear[fy] || satCoursesDefault;
}

const DEFAULT_ASSOCIATIONS = ["ราชยานยนต์สมาคมแห่งประเทศไทย ในพระบรมราชูปถัมภ์","สมาคมกีฬากระดานโต้คลื่นแห่งประเทศไทย","สมาคมกีฬากรีฑาแห่งประเทศไทย ในพระบรมราชูปถัมภ์","สมาคมกีฬากอล์ฟแห่งประเทศไทย ในพระบรมราชูปถัมภ์","สมาคมกีฬากาบัดดี้แห่งประเทศไทย","สมาคมกีฬากีฬาไทยแห่งประเทศไทย ในพระบรมราชูปถัมภ์","สมาคมกีฬาขี่ม้าโปโลแห่งประเทศไทย","สมาคมกีฬาขี่ม้าแห่งประเทศไทย","สมาคมกีฬาแข่งรถจักรยานยนต์แห่งประเทศไทย","สมาคมกีฬาแข่งเรือใบแห่งประเทศไทย ในพระบรมราชูปถัมภ์","สมาคมกีฬาคนตาบอดแห่งประเทศไทย","สมาคมกีฬาคนพิการทางปัญญาแห่งประเทศไทย","สมาคมกีฬาคนพิการทางสมองแห่งประเทศไทย","สมาคมกีฬาคนพิการแห่งประเทศไทย ในพระบรมราชูปถัมภ์","สมาคมกีฬาคนหูหนวกแห่งประเทศไทย","สมาคมกีฬาคริกเก็ตแห่งประเทศไทย","สมาคมกีฬาคอร์ฟบอลแห่งประเทศไทย","สมาคมกีฬาคาราเต้แห่งประเทศไทย","สมาคมกีฬาคิกบ็อกซิ่งแห่งประเทศไทย","สมาคมกีฬาคูราชแห่งประเทศไทย","สมาคมกีฬาเคอร์ลิงแห่งประเทศไทย","สมาคมกีฬางัดข้อแห่งประเทศไทย","สมาคมกีฬาจักรยานแห่งประเทศไทย ในพระบรมราชูปถัมภ์","สมาคมกีฬาจานร่อนแห่งประเทศไทย","สมาคมกีฬาเจ็ตสกีแห่งประเทศไทย ในพระอุปถัมภ์ของทูลกระหม่อมหญิงอุบลรัตนราชกัญญาสิริวัฒนาพรรณวดี","สมาคมกีฬาชักกะเย่อแห่งประเทศไทย","สมาคมกีฬาเชียร์แห่งประเทศไทย","สมาคมกีฬาซอฟท์เทนนิสแห่งประเทศไทย","สมาคมกีฬาซอฟท์บอลแห่งประเทศไทย","สมาคมกีฬาซูโม่แห่งประเทศไทย","สมาคมกีฬาดาร์ทแห่งประเทศไทย","สมาคมกีฬาดำน้ำแห่งประเทศไทย","สมาคมกีฬาตะกร้อแห่งประเทศไทย","สมาคมกีฬาไตรกีฬาแห่งประเทศไทย","สมาคมกีฬาทางน้ำแห่งประเทศไทย","สมาคมกีฬาทางอากาศและการบินแห่งประเทศไทย ในพระบรมราชูปถัมภ์","สมาคมกีฬาเทคบอลแห่งประเทศไทย","สมาคมกีฬาเทควันโดแห่งประเทศไทย","สมาคมกีฬาเทเบิลเทนนิสแห่งประเทศไทย","สมาคมกีฬาเนตบอลแห่งประเทศไทย","สมาคมกีฬาบริดจ์แห่งประเทศไทย","สมาคมกีฬาบาสเกตบอลแห่งประเทศไทย","สมาคมกีฬาบิลเลียดแห่งประเทศไทย","สมาคมกีฬาเบสบอลแห่งประเทศไทย","สมาคมกีฬาแบดมินตันแห่งประเทศไทย ในพระบรมราชูปถัมภ์","สมาคมกีฬาโบว์ลิ่งแห่งประเทศไทย","สมาคมกีฬาปัญจกีฬาแห่งประเทศไทย","สมาคมกีฬาปันจักสีลัตแห่งประเทศไทย","สมาคมกีฬาปีนหน้าผาแห่งประเทศไทย","สมาคมกีฬาเปตองแห่งประเทศไทย ในพระราชูปถัมภ์สมเด็จพระศรีนครินทราบรมราชชนนี","สมาคมกีฬาผู้เปลี่ยนอวัยวะแห่งประเทศไทย","สมาคมกีฬาพาวเวอร์ลิฟติ้งแห่งประเทศไทย","สมาคมกีฬาเพาะกายและฟิตเนสแห่งประเทศไทย","สมาคมกีฬาฟันดาบแห่งประเทศไทย ในพระราชูปถัมภ์ของสมเด็จพระบรมโอรสาธิราชฯ สยามมกุฏราชกุมาร","สมาคมกีฬาฟิกเกอร์และสปีดสเก็ตติ้งแห่งประเทศไทย","สมาคมกีฬาฟุตบอลแห่งประเทศไทย ในพระบรมราชูปถัมภ์","สมาคมกีฬาฟุตวอลเลย์แห่งประเทศไทย","สมาคมกีฬามวยไทยแห่งประเทศไทย ในพระราชูปถัมภ์","สมาคมกีฬามวยปล้ำแห่งประเทศไทย","สมาคมกีฬามวยสากลแห่งประเทศไทย","สมาคมกีฬาม้าแข่งแห่งประเทศไทย","สมาคมกีฬามิกซ์มาเชียลอาร์ตแห่งประเทศไทย","สมาคมกีฬายกน้ำหนักสมัครเล่นแห่งประเทศไทย","สมาคมกีฬายิงธนูแห่งประเทศไทย","สมาคมกีฬายิงปืนรณยุทธแห่งประเทศไทย","สมาคมกีฬายิงปืนแห่งประเทศไทย ในพระบรมราชูปถัมภ์","สมาคมกีฬายิงเป้าบินแห่งประเทศไทย","สมาคมกีฬายิมนาสติกแห่งประเทศไทย","สมาคมกีฬายูโดแห่งประเทศไทย ในพระบรมราชูปถัมภ์","สมาคมกีฬายูยิตสูแห่งประเทศไทย","สมาคมกีฬารักบี้ฟุตบอลแห่งประเทศไทย ในพระบรมราชูปถัมภ์","สมาคมกีฬาเรือพายแห่งประเทศไทย","สมาคมกีฬาเรือเร็วแห่งประเทศไทย","สมาคมกีฬาลอนเทนนิสแห่งประเทศไทย ในพระบรมราชูปถัมภ์","สมาคมกีฬาลอนโบวล์สแห่งประเทศไทย","สมาคมกีฬาลีลาศแห่งประเทศไทย","สมาคมกีฬาวอลเลย์บอลแห่งประเทศไทย","สมาคมกีฬาวินด์เซิร์ฟแห่งประเทศไทย","สมาคมกีฬาวูซูแห่งประเทศไทย","สมาคมกีฬาวู้ดบอลแห่งประเทศไทย","สมาคมกีฬาโววีนัมแห่งประเทศไทย","สมาคมกีฬาสกีและสโนว์บอร์ดแห่งประเทศไทย","สมาคมกีฬาสควอชแห่งประเทศไทย ในพระบรมราชูปถัมภ์","สมาคมกีฬาสเปเชียลโอลิมปิคแห่งประเทศไทย","สมาคมกีฬาหมากรุกเซี่ยงฉีแห่งประเทศไทย","สมาคมกีฬาหมากรุกสากลแห่งประเทศไทย","สมาคมกีฬาหมากล้อมแห่งประเทศไทย","สมาคมกีฬาอเมริกันฟุตบอลแห่งประเทศไทย","สมาคมกีฬาอีสปอร์ตแห่งประเทศไทย","สมาคมกีฬาเอ็กซ์ตรีมแห่งประเทศไทย","สมาคมกีฬาโอเรียนเทียริ่งแห่งประเทศไทย","สมาคมกีฬาฮอกกี้น้ำแข็งแห่งประเทศไทย","สมาคมกีฬาฮอกกี้แห่งประเทศไทย","สมาคมกีฬาแฮนด์บอลแห่งประเทศไทย"];
let associations = [...DEFAULT_ASSOCIATIONS];

const DEFAULT_COORDINATORS_MAP = {
    "นายวีรเทพ ศุภศิลป์ (พี่ก้อย)": [
        "สมาคมกีฬาคนพิการทางสมองแห่งประเทศไทย",
        "สมาคมกีฬาเจ็ตสกีแห่งประเทศไทย ในพระอุปถัมภ์ของทูลกระหม่อมหญิงอุบลรัตนราชกัญญาสิริวัฒนาพรรณวดี",
        "สมาคมกีฬาเชียร์แห่งประเทศไทย",
        "สมาคมกีฬาบริดจ์แห่งประเทศไทย",
        "สมาคมกีฬาโบว์ลิ่งแห่งประเทศไทย",
        "สมาคมกีฬากีฬาไทยแห่งประเทศไทย ในพระบรมราชูปถัมภ์",
        "สมาคมกีฬายูโดแห่งประเทศไทย ในพระบรมราชูปถัมภ์",
        "สมาคมกีฬางัดข้อแห่งประเทศไทย",
        "สมาคมกีฬาสเปเชียลโอลิมปิคแห่งประเทศไทย",
        "สมาคมกีฬาชักกะเย่อแห่งประเทศไทย"
    ],
    "น.ส.จินดา สุริยะวงค์ (พี่นาย)": [
        "สมาคมกีฬาแข่งเรือใบแห่งประเทศไทย ในพระบรมราชูปถัมภ์",
        "สมาคมกีฬาซอฟท์เทนนิสแห่งประเทศไทย",
        "สมาคมกีฬาแบดมินตันแห่งประเทศไทย ในพระบรมราชูปถัมภ์",
        "สมาคมกีฬาปัญจกีฬาแห่งประเทศไทย",
        "สมาคมกีฬาปีนหน้าผาแห่งประเทศไทย",
        "สมาคมกีฬาเพาะกายและฟิตเนสแห่งประเทศไทย",
        "สมาคมกีฬามวยไทยแห่งประเทศไทย ในพระราชูปถัมภ์",
        "สมาคมกีฬามวยปล้ำแห่งประเทศไทย",
        "สมาคมกีฬาเรือพายแห่งประเทศไทย",
        "สมาคมกีฬาเทคบอลแห่งประเทศไทย"
    ],
    "นายศิวกร ชินสีห์ (พี่แจ๊บ)": [
        "สมาคมกีฬาลีลาศแห่งประเทศไทย",
        "สมาคมกีฬาฟิกเกอร์และสปีดสเก็ตติ้งแห่งประเทศไทย",
        "สมาคมกีฬาคาราเต้แห่งประเทศไทย",
        "สมาคมกีฬาเบสบอลแห่งประเทศไทย",
        "สมาคมกีฬาซอฟท์บอลแห่งประเทศไทย",
        "สมาคมกีฬากอล์ฟแห่งประเทศไทย ในพระบรมราชูปถัมภ์",
        "สมาคมกีฬาขี่ม้าแห่งประเทศไทย",
        "สมาคมกีฬายิงปืนรณยุทธแห่งประเทศไทย",
        "ราชยานยนต์สมาคมแห่งประเทศไทย ในพระบรมราชูปถัมภ์",
        "สมาคมกีฬาม้าแข่งแห่งประเทศไทย"
    ],
    "น.ส.จิตติมา จีนเสถียร (พี่ต้อม)": [
        "สมาคมกีฬาแข่งรถจักรยานยนต์แห่งประเทศไทย",
        "สมาคมกีฬาจักรยานแห่งประเทศไทย ในพระบรมราชูปถัมภ์",
        "สมาคมกีฬากรีฑาแห่งประเทศไทย ในพระบรมราชูปถัมภ์",
        "สมาคมกีฬาบาสเกตบอลแห่งประเทศไทย",
        "สมาคมกีฬาบิลเลียดแห่งประเทศไทย",
        "สมาคมกีฬายิงปืนแห่งประเทศไทย ในพระบรมราชูปถัมภ์",
        "สมาคมกีฬายูยิตสูแห่งประเทศไทย",
        "สมาคมกีฬาเรือเร็วแห่งประเทศไทย",
        "สมาคมกีฬาคิกบ็อกซิ่งแห่งประเทศไทย",
        "สมาคมกีฬาพาวเวอร์ลิฟติ้งแห่งประเทศไทย",
        "สมาคมกีฬาไตรกีฬาแห่งประเทศไทย"
    ],
    "น.ส.ศิญารัตน์ ฐิติพงศ์ตระการ (พี่แป้ง)": [
        "สมาคมกีฬาเอ็กซ์ตรีมแห่งประเทศไทย",
        "สมาคมกีฬาคูราชแห่งประเทศไทย",
        "สมาคมกีฬาเทควันโดแห่งประเทศไทย",
        "สมาคมกีฬารักบี้ฟุตบอลแห่งประเทศไทย ในพระบรมราชูปถัมภ์",
        "สมาคมกีฬาฮอกกี้แห่งประเทศไทย",
        "สมาคมกีฬาหมากล้อมแห่งประเทศไทย",
        "สมาคมกีฬาคอร์ฟบอลแห่งประเทศไทย",
        "สมาคมกีฬาคนหูหนวกแห่งประเทศไทย",
        "สมาคมกีฬาเทเบิลเทนนิสแห่งประเทศไทย",
        "สมาคมกีฬาผู้เปลี่ยนอวัยวะแห่งประเทศไทย"
    ],
    "นายมงคล ศัพทะนาวิน (พี่เบสท์)": [
        "สมาคมกีฬาทางอากาศและการบินแห่งประเทศไทย ในพระบรมราชูปถัมภ์",
        "สมาคมกีฬาทางน้ำแห่งประเทศไทย",
        "สมาคมกีฬาคนพิการแห่งประเทศไทย ในพระบรมราชูปถัมภ์",
        "สมาคมกีฬาจานร่อนแห่งประเทศไทย",
        "สมาคมกีฬายิงธนูแห่งประเทศไทย",
        "สมาคมกีฬาสกีและสโนว์บอร์ดแห่งประเทศไทย",
        "สมาคมกีฬาฮอกกี้น้ำแข็งแห่งประเทศไทย",
        "สมาคมกีฬากระดานโต้คลื่นแห่งประเทศไทย",
        "สมาคมกีฬามิกซ์มาเชียลอาร์ตแห่งประเทศไทย",
        "สมาคมกีฬาหมากรุกเซี่ยงฉีแห่งประเทศไทย"
    ],
    "น.ส.ปถมาภรณ์ จันทร์เพ็ญ (พี่เหมียว)": [
        "สมาคมกีฬากาบัดดี้แห่งประเทศไทย",
        "สมาคมกีฬายิงเป้าบินแห่งประเทศไทย",
        "สมาคมกีฬาคนพิการทางปัญญาแห่งประเทศไทย",
        "สมาคมกีฬาดำน้ำแห่งประเทศไทย",
        "สมาคมกีฬาโววีนัมแห่งประเทศไทย",
        "สมาคมกีฬาฟุตวอลเลย์แห่งประเทศไทย",
        "สมาคมกีฬามวยสากลแห่งประเทศไทย",
        "สมาคมกีฬาลอนเทนนิสแห่งประเทศไทย ในพระบรมราชูปถัมภ์",
        "สมาคมกีฬาวู้ดบอลแห่งประเทศไทย",
        "สมาคมกีฬาอีสปอร์ตแห่งประเทศไทย"
    ],
    "น.ส.คนึงนิจ ทองปลื้ม (พี่ก้อย)": [
        "สมาคมกีฬาหมากรุกสากลแห่งประเทศไทย",
        "สมาคมกีฬาคริกเก็ตแห่งประเทศไทย",
        "สมาคมกีฬาสควอชแห่งประเทศไทย ในพระบรมราชูปถัมภ์",
        "สมาคมกีฬาตะกร้อแห่งประเทศไทย",
        "สมาคมกีฬาเนตบอลแห่งประเทศไทย",
        "สมาคมกีฬาเปตองแห่งประเทศไทย ในพระราชูปถัมภ์สมเด็จพระศรีนครินทราบรมราชชนนี",
        "สมาคมกีฬายกน้ำหนักสมัครเล่นแห่งประเทศไทย",
        "สมาคมกีฬาลอนโบวล์สแห่งประเทศไทย",
        "สมาคมกีฬาแฮนด์บอลแห่งประเทศไทย",
        "สมาคมกีฬาปันจักสีลัตแห่งประเทศไทย"
    ],
    "น.ส.ณัฏฐ์ชามา อภิเดชพนาสัณฑ์ (มีน)": [
        "สมาคมกีฬาซูโม่แห่งประเทศไทย",
        "สมาคมกีฬาฟันดาบแห่งประเทศไทย ในพระราชูปถัมภ์ของสมเด็จพระบรมโอรสาธิราชฯ สยามมกุฏราชกุมาร",
        "สมาคมกีฬายิมนาสติกแห่งประเทศไทย",
        "สมาคมกีฬาวินด์เซิร์ฟแห่งประเทศไทย",
        "สมาคมกีฬาวูซูแห่งประเทศไทย",
        "สมาคมกีฬาฟุตบอลแห่งประเทศไทย ในพระบรมราชูปถัมภ์"
    ]
};

function deepCloneCoordinatorsMap(mapObj) {
    const out = {};
    if (!mapObj || typeof mapObj !== 'object' || Array.isArray(mapObj)) return out;
    Object.keys(mapObj).forEach(k => {
        const cleanKey = String(k || '').trim();
        if (!cleanKey) return;
        const list = Array.isArray(mapObj[k]) ? mapObj[k] : [];
        out[cleanKey] = Array.from(new Set(list.map(v => String(v || '').trim()).filter(Boolean)));
    });
    return out;
}

let COORDINATORS_MAP = deepCloneCoordinatorsMap(DEFAULT_COORDINATORS_MAP);
let ASSOC_TO_COORDINATOR = {};

function rebuildCoordinatorLookup() {
    ASSOC_TO_COORDINATOR = {};
    Object.keys(COORDINATORS_MAP).forEach(coordName => {
        (COORDINATORS_MAP[coordName] || []).forEach(assoc => {
            ASSOC_TO_COORDINATOR[assoc] = coordName;
        });
    });
}
rebuildCoordinatorLookup();

function getCoordinatorForAssociation(assocName) {
    return ASSOC_TO_COORDINATOR[String(assocName || '').trim()] || '-';
}

function getCoordinatorShortDisplay(fullCoordName) {
    const clean = String(fullCoordName || '').trim();
    if (!clean || clean === '-') return '-';
    const nickMatch = clean.match(/\(([^()]+)\)\s*$/);
    return nickMatch ? nickMatch[1].trim() : clean;
}

function getProjectCoordinatorTagInfo(item) {
    if (!item) return { text: '-', title: '', cls: 'text-gray-400' };
    if ((item.Main_Category || '').includes('สมาคมกีฬา')) {
        const fullCoord = getCoordinatorForAssociation(item.Sub_Category);
        if (fullCoord && fullCoord !== '-') {
            return {
                text: `👤 ผู้ประสานงาน: ${getCoordinatorShortDisplay(fullCoord)}`,
                title: `ผู้ประสานงาน: ${fullCoord}`,
                cls: 'text-indigo-700/80'
            };
        }
        return {
            text: '📌 รอจัดสรรผู้ประสานงาน',
            title: 'สมาคมนี้ยังไม่ได้ระบุผู้ประสานงาน',
            cls: 'text-amber-700'
        };
    }
    return {
        text: '🏢 ดำเนินการโดย กกท.',
        title: 'การพัฒนาบุคลากรโดยการกีฬาแห่งประเทศไทย',
        cls: 'text-blue-700/80'
    };
}

const UNASSIGNED_COORD_KEY = '__UNASSIGNED__';
function getUnassignedAssociations() {
    return associations.filter(a => !ASSOC_TO_COORDINATOR[a]);
}

function syncFiscalYearSelectors() {
    const ascYears = Array.from(new Set(SUPPORTED_FISCAL_YEARS.map(y => String(y || '').trim()).filter(y => /^25\d{2}$/.test(y)))).sort();
    const descYears = [...ascYears].reverse();

    const globalYearEl = document.getElementById('globalFilterYear');
    if (globalYearEl) {
        const prev = globalYearEl.value;
        globalYearEl.innerHTML = `<option value="">📅 รวมทุกปีงบประมาณ</option>` +
            ascYears.map(yr => `<option value="${yr}">📅 ปีงบประมาณ พ.ศ. ${yr}</option>`).join('');
        globalYearEl.value = (prev && ascYears.includes(prev)) ? prev : '';
    }

    const formPrefixEl = document.getElementById('projectIdPrefix');
    if (formPrefixEl) {
        const prev = formPrefixEl.value;
        const options = descYears.map(yr => `NSDF-${yr.slice(-2)}-01/`);
        formPrefixEl.innerHTML = options.map(p => `<option value="${p}">${p}</option>`).join('');
        if (prev && options.includes(prev)) {
            formPrefixEl.value = prev;
        } else if (options.includes(DEFAULT_FORM_PREFIX)) {
            formPrefixEl.value = DEFAULT_FORM_PREFIX;
        } else if (options.length > 0) {
            formPrefixEl.value = options[0];
        }
    }

    const editPrefixEl = document.getElementById('editProjectIdPrefix');
    if (editPrefixEl) {
        const prev = editPrefixEl.value;
        const options = descYears.map(yr => ({ val: `NSDF-${yr.slice(-2)}-01/`, yr }));
        editPrefixEl.innerHTML = options.map(o => `<option value="${o.val}">${o.val} (ปี ${o.yr.slice(-2)})</option>`).join('') +
            `<option value="__CUSTOM__">รหัสอื่น (ระบุเอง)</option>`;
        if (prev && (prev === '__CUSTOM__' || options.some(o => o.val === prev))) {
            editPrefixEl.value = prev;
        } else if (options.length > 0) {
            editPrefixEl.value = options[0].val;
        }
    }
}

function syncDynamicMasterCountLabels() {
    const coordCount = Object.keys(COORDINATORS_MAP).length;
    const assocCount = associations.length;
    const btnTracker = document.getElementById('btn-tracker');
    if (btnTracker) btnTracker.innerText = `👥 ติดตามงานผู้ประสานงาน (${coordCount} ท่าน)`;
    const trackerHeading = document.getElementById('trackerPageHeadingTitle');
    if (trackerHeading) trackerHeading.innerText = `👥 ติดตามความคืบหน้าผู้ประสานงาน (${coordCount} ท่าน)`;
    const trackerTotalSub = document.getElementById('trackerTotalAssocSubtitle');
    if (trackerTotalSub) trackerTotalSub.innerText = String(assocCount);
    const trackerFilterAllOpt = document.getElementById('trackerFilterAllOption');
    if (trackerFilterAllOpt) trackerFilterAllOpt.innerText = `📋 แสดงสมาคมทั้งหมด (${assocCount} สมาคม)`;
    const legacyCountLabel = document.getElementById('legacyAssocCountLabel');
    if (legacyCountLabel) legacyCountLabel.innerText = `(${assocCount} สมาคม)`;
    const execOpt = document.getElementById('umRoleExecutiveOption');
    if (execOpt) execOpt.innerText = `EXECUTIVE (ผู้บริหาร — ดูภาพรวม & ติดตามงานผู้ประสานงาน ${coordCount} ท่าน อ่านอย่างเดียว)`;
}

function applyMasterConfig(cfg, opts = {}) {
    const hasAssocs = Boolean(cfg && Array.isArray(cfg.associations) && cfg.associations.length > 0);
    const hasCoords = Boolean(cfg && cfg.coordinatorsMap && typeof cfg.coordinatorsMap === 'object' && !Array.isArray(cfg.coordinatorsMap));
    const hasYears = Boolean(cfg && Array.isArray(cfg.fiscalYears) && cfg.fiscalYears.length > 0);

    associations = hasAssocs
        ? Array.from(new Set(cfg.associations.map(v => String(v || '').replace(/\s+/g, ' ').trim()).filter(Boolean)))
        : [...DEFAULT_ASSOCIATIONS];

    COORDINATORS_MAP = hasCoords
        ? deepCloneCoordinatorsMap(cfg.coordinatorsMap)
        : deepCloneCoordinatorsMap(DEFAULT_COORDINATORS_MAP);

    const nextYears = hasYears
        ? Array.from(new Set(cfg.fiscalYears.map(y => String(y || '').trim()).filter(y => /^25\d{2}$/.test(y)))).sort()
        : [...DEFAULT_FISCAL_YEARS];
    SUPPORTED_FISCAL_YEARS = nextYears.length > 0 ? nextYears : [...DEFAULT_FISCAL_YEARS];

    masterConfigMeta = {
        lastUpdated: (cfg && cfg.lastUpdated) ? String(cfg.lastUpdated) : '',
        updatedBy: (cfg && cfg.updatedBy) ? String(cfg.updatedBy) : '',
        isCustom: Boolean(hasAssocs || hasCoords || hasYears)
    };

    rebuildCoordinatorLookup();
    syncFiscalYearSelectors();
    populateCoordinatorFilter();
    syncDynamicMasterCountLabels();

    if (!opts.silent) {
        if (typeof populateSubCategoryFilter === 'function') populateSubCategoryFilter(true);
        if (typeof populatePersonnelAssocFilter === 'function') populatePersonnelAssocFilter();
        const mainEl = document.getElementById('mainCategory');
        const subEl = document.getElementById('subCategory');
        if (mainEl && subEl && mainEl.value.includes('สมาคมกีฬา')) {
            const prevSub = subEl.value;
            populateFormSubCategoryOptions(mainEl.value, false);
            subEl.value = prevSub;
        }
        const editMainEl = document.getElementById('editMainCategory');
        const editSubEl = document.getElementById('editSubCategory');
        if (editMainEl && editSubEl && editMainEl.value.includes('สมาคมกีฬา')) {
            const prevEditSub = editSubEl.value;
            updateEditCategoryUI(editMainEl.value, false, document.getElementById('editProjectIdHidden')?.value || '');
            editSubEl.value = prevEditSub;
        }
        if (typeof renderMasterMetaBadge === 'function') renderMasterMetaBadge();
    }
}

function populateCoordinatorFilter() {
    const sel = document.getElementById('globalFilterCoordinator');
    if (!sel) return;
    const prev = sel.value;
    const coordNames = Object.keys(COORDINATORS_MAP);
    let html = `<option value="">👤 ผู้ประสานงานทั้งหมด (${coordNames.length} ท่าน)</option>`;
    coordNames.forEach(name => {
        const cnt = COORDINATORS_MAP[name].length;
        html += `<option value="${escapeHtml(name)}">👤 ${escapeHtml(name)} (${cnt} สมาคม)</option>`;
    });
    const unassigned = getUnassignedAssociations();
    if (unassigned.length > 0) {
        html += `<option value="${UNASSIGNED_COORD_KEY}">📌 ยังไม่ระบุผู้ประสานงาน (${unassigned.length} สมาคม)</option>`;
    }
    sel.innerHTML = html;
    if (prev && (prev === UNASSIGNED_COORD_KEY || Object.prototype.hasOwnProperty.call(COORDINATORS_MAP, prev))) {
        sel.value = prev;
    }
}

function toggleStaffAssocList() {
    staffAssocListExpanded = !staffAssocListExpanded;
    const panel = document.getElementById('staffAssocListPanel');
    const btn = document.getElementById('btnToggleStaffAssocs');
    const cnt = (currentUser && Array.isArray(currentUser.allowedAssociations)) ? currentUser.allowedAssociations.length : 0;
    if (panel) panel.classList.toggle('hidden', !staffAssocListExpanded);
    if (btn) btn.innerText = `📋 ดูรายชื่อสมาคมที่ฉันรับผิดชอบ (${cnt}) ${staffAssocListExpanded ? '▲' : '▼'}`;
}

function openQuickFormForAssociation(assocName) {
    if (!isLoggedIn()) { openLoginModal(); return; }
    skipNextDraftPrompt = true;
    document.getElementById('formDraftBanner')?.classList.add('hidden');
    document.getElementById('duplicateSourceBanner')?.classList.add('hidden');
    switchTab('form');
    switchFormMode('single');
    const mainEl = document.getElementById('mainCategory');
    if (mainEl) {
        mainEl.value = 'การพัฒนาบุคลากรโดยสมาคมกีฬาแห่งประเทศไทย';
        populateFormSubCategoryOptions(mainEl.value, true);
    }
    const subEl = document.getElementById('subCategory');
    if (subEl) {
        subEl.value = assocName;
        applyTrainingLevelAutoSuggest('subCategory', 'projectName', 'trainingLevel', 'trainingLevelHint');
    }
    const idInput = document.getElementById('projectIdInput');
    if (idInput) idInput.focus();
}

function renderStaffAssocListPanel() {
    const panel = document.getElementById('staffAssocListPanel');
    const btn = document.getElementById('btnToggleStaffAssocs');
    if (!panel || !isStaff()) return;

    const assocs = Array.isArray(currentUser.allowedAssociations) ? currentUser.allowedAssociations : [];
    if (btn) btn.innerText = `📋 ดูรายชื่อสมาคมที่ฉันรับผิดชอบ (${assocs.length}) ${staffAssocListExpanded ? '▲' : '▼'}`;
    panel.classList.toggle('hidden', !staffAssocListExpanded);

    if (assocs.length === 0) {
        panel.innerHTML = currentUser.allowSat
            ? `<div class="text-xs text-indigo-700">บัญชีนี้ได้รับมอบหมายให้ดูแลเฉพาะโครงการฝั่ง กกท.</div>`
            : `<div class="text-xs text-rose-600 font-semibold">ยังไม่มีสมาคมกีฬาที่ได้รับมอบหมาย กรุณาติดต่อผู้ดูแลระบบ</div>`;
        return;
    }

    const yearData = getYearFilteredData(globalData);
    const countMap = {};
    yearData.forEach(item => {
        if (!(item.Main_Category || '').includes('สมาคมกีฬา')) return;
        const sub = String(item.Sub_Category || '').trim();
        if (sub) countMap[sub] = (countMap[sub] || 0) + 1;
    });

    const yearFilter = document.getElementById('globalFilterYear').value;
    const yearNote = yearFilter ? `ปีงบประมาณ พ.ศ. ${yearFilter}` : 'ทุกปีงบประมาณ';

    panel.innerHTML = `
        <div class="flex flex-wrap items-center justify-between gap-2 mb-2 text-xs text-indigo-800">
            <span>📌 รายชื่อสมาคมกีฬาฯ ในความรับผิดชอบของ <b>${escapeHtml(currentUser.displayName)}</b> (นับจำนวนโครงการตามช่วง: <b>${yearNote}</b>)</span>
        </div>
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            ${assocs.map((name, idx) => {
                const cnt = countMap[name] || 0;
                const safeName = escapeJsString(name);
                const badge = cnt > 0
                    ? `<span class="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[11px] font-bold whitespace-nowrap">${cnt} โครงการ</span>`
                    : `<span class="px-2 py-0.5 rounded-full bg-gray-100 text-gray-500 text-[11px] font-medium whitespace-nowrap">ยังไม่มีโครงการ</span>`;
                return `<div class="bg-white border border-indigo-100 hover:border-indigo-300 rounded-lg p-2.5 flex items-center justify-between gap-2 shadow-xs transition">
                    <button type="button" onclick="selectSubCategoryOption('${safeName}'); document.getElementById('view-section-table').parentElement.scrollIntoView({ behavior: 'smooth' });" class="text-left flex-1 min-w-0 group" title="คลิกเพื่อกรองดูโครงการของ ${escapeHtml(name)}">
                        <div class="text-xs font-semibold text-gray-800 group-hover:text-indigo-700 truncate">${idx + 1}. ${escapeHtml(name)}</div>
                    </button>
                    <div class="flex items-center gap-1.5 shrink-0">
                        ${badge}
                        <button type="button" onclick="openQuickFormForAssociation('${safeName}')" title="เพิ่มโครงการใหม่ให้สมาคมนี้" class="px-2 py-0.5 bg-indigo-50 hover:bg-indigo-600 text-indigo-700 hover:text-white border border-indigo-200 rounded text-[11px] font-bold transition">+</button>
                    </div>
                </div>`;
            }).join('')}
        </div>
    `;
}

let activeDashboardInsightTab = 'charts';
let dashboardInsightsCollapsed = false;
let lastAppliedDashboardRole = null;

function switchDashboardInsightTab(tabKey, autoExpand = true) {
    const validTabs = ['charts', 'agency', 'roles', 'levels', 'projectLevels', 'timeline'];
    const nextTab = validTabs.includes(tabKey) ? tabKey : 'charts';
    activeDashboardInsightTab = nextTab;

    validTabs.forEach(k => {
        document.getElementById(`insight-pane-${k}`)?.classList.toggle('hidden', k !== nextTab);
        const btn = document.getElementById(`btn-insight-${k}`);
        if (btn) {
            btn.className = k === nextTab
                ? 'px-3 py-1.5 rounded-lg text-xs font-bold bg-blue-900 text-white shadow-xs transition whitespace-nowrap'
                : 'px-3 py-1.5 rounded-lg text-xs font-semibold text-gray-600 hover:bg-white hover:text-blue-900 border border-transparent hover:border-gray-200 transition whitespace-nowrap';
        }
    });

    if (autoExpand && dashboardInsightsCollapsed) {
        toggleInsightsPanelCollapse(false);
    }
    if (nextTab === 'charts') {
        requestAnimationFrame(() => {
            if (opChartInstance) opChartInstance.resize();
            if (payChartInstance) payChartInstance.resize();
        });
    }
}

function toggleInsightsPanelCollapse(forceCollapse) {
    const body = document.getElementById('dashboard-insights-body');
    const btn = document.getElementById('btnToggleInsightsPanel');
    if (!body) return;
    const willCollapse = (typeof forceCollapse === 'boolean') ? forceCollapse : !dashboardInsightsCollapsed;
    dashboardInsightsCollapsed = willCollapse;
    body.classList.toggle('hidden', willCollapse);
    if (btn) {
        btn.innerText = willCollapse ? '▼ กางมุมมองวิเคราะห์' : '▲ พับเก็บ';
        btn.classList.toggle('bg-blue-50', willCollapse);
        btn.classList.toggle('text-blue-900', willCollapse);
        btn.classList.toggle('border-blue-300', willCollapse);
    }
    if (!willCollapse && activeDashboardInsightTab === 'charts') {
        requestAnimationFrame(() => {
            if (opChartInstance) opChartInstance.resize();
            if (payChartInstance) payChartInstance.resize();
        });
    }
}

function applyRoleDashboardDefaults() {
    const roleKey = isLoggedIn() ? currentUser.role : 'GUEST';
    if (roleKey === lastAppliedDashboardRole) return;
    lastAppliedDashboardRole = roleKey;
    if (roleKey === 'STAFF') {
        toggleInsightsPanelCollapse(true);
    } else {
        switchDashboardInsightTab('charts', false);
        toggleInsightsPanelCollapse(false);
    }
}

function toggleDashboardSection(sectionId, btnEl) {
    const mapToTab = {
        'dashboard-cards-container': 'agency',
        'personnel-role-summary': 'roles',
        'training-level-summary': 'levels',
        'project-level-summary': 'projectLevels',
        'timeline-section': 'timeline'
    };
    if (mapToTab[sectionId]) {
        switchDashboardInsightTab(mapToTab[sectionId], true);
    }
}

function getLocalTodayIso() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
}

function isProjectEligibleForRoster(item) {
    if (!item) return false;
    const op = String(item.Operation_Status || '').trim();
    if (isInactiveOp(op)) return false;
    return op === 'ดำเนินงานเสร็จสิ้น' || parseSafeNumber(item.Passed_People) > 0;
}

function isProjectMissingRoster(item, countsMap) {
    if (!isProjectEligibleForRoster(item)) return false;
    const id = String(item.ID || '').trim();
    if (!id) return false;
    const rec = countsMap && countsMap[id];
    const total = rec ? parseSafeNumber(rec.total) : 0;
    return total === 0;
}

function computeRosterCoverageAndMissing(data, countsMap) {
    const list = Array.isArray(data) ? data : [];
    const map = countsMap || {};
    let eligibleCount = 0;
    let filledCount = 0;
    const missingItems = [];
    const mismatchItems = [];
    const missingAssocSet = new Set();
    const coordMap = {};

    list.forEach(item => {
        if (!isProjectEligibleForRoster(item)) return;
        eligibleCount++;
        const id = String(item.ID || '').trim();
        const rec = id ? map[id] : null;
        const total = rec ? parseSafeNumber(rec.total) : 0;
        const passedRoster = rec ? parseSafeNumber(rec.passed) : 0;
        const projPassed = parseSafeNumber(item.Passed_People);

        if (total > 0) {
            filledCount++;
            if (projPassed > 0 && passedRoster !== projPassed) {
                mismatchItems.push({ item, rosterPassed: passedRoster, projectPassed: projPassed });
            }
            return;
        }

        missingItems.push(item);
        const mainCat = String(item.Main_Category || '').trim();
        const isSat = mainCat.includes('การกีฬา');
        const subName = String(item.Sub_Category || mainCat || 'ไม่ระบุหน่วยงาน').trim();
        missingAssocSet.add(subName);

        const coordName = isSat
            ? 'การกีฬาแห่งประเทศไทย (กกท.)'
            : (getCoordinatorForAssociation(subName) || 'ยังไม่ระบุผู้ประสานงาน (รอจัดสรร)');

        if (!coordMap[coordName]) {
            coordMap[coordName] = {
                coordName,
                isSat,
                missingCount: 0,
                assocsMap: {}
            };
        }
        coordMap[coordName].missingCount++;
        if (!coordMap[coordName].assocsMap[subName]) {
            coordMap[coordName].assocsMap[subName] = {
                assocName: subName,
                projects: []
            };
        }
        coordMap[coordName].assocsMap[subName].projects.push(item);
    });

    const coveragePct = eligibleCount > 0 ? Math.round((filledCount / eligibleCount) * 100) : 0;
    const byCoordinator = Object.values(coordMap).map(c => ({
        coordName: c.coordName,
        isSat: c.isSat,
        missingCount: c.missingCount,
        assocs: Object.values(c.assocsMap).sort((a, b) => (b.projects.length - a.projects.length) || a.assocName.localeCompare(b.assocName, 'th'))
    })).sort((a, b) => (b.missingCount - a.missingCount) || a.coordName.localeCompare(b.coordName, 'th'));

    return {
        eligibleCount,
        filledCount,
        missingItems,
        mismatchItems,
        coveragePct,
        missingAssocCount: missingAssocSet.size,
        byCoordinator
    };
}

function getBottleneckCountsAndLists(data) {
    const todayIso = getLocalTodayIso();
    const returnedItems = [];
    const overdueItems = [];
    const doneUnpaidItems = [];
    const unassignedTierItems = [];
    const missingRosterItems = [];
    const canCheckRoster = typeof traineeCountsLoaded !== 'undefined' && traineeCountsLoaded;
    const countsRef = (typeof traineeCountsMap !== 'undefined' && traineeCountsMap) ? traineeCountsMap : {};

    (Array.isArray(data) ? data : []).forEach(item => {
        const op = String(item.Operation_Status || '').trim();
        const pay = String(item.Payment_Status || '').trim();
        const endStr = formatDateForInput(item.End_Date);

        if (op === 'ส่งกลับเพื่อปรับปรุง (โดยผจก.)') {
            returnedItems.push(item);
        }
        if (op !== 'ดำเนินงานเสร็จสิ้น' && !isInactiveOp(op) && endStr && endStr < todayIso) {
            overdueItems.push(item);
        }
        if (op === 'ดำเนินงานเสร็จสิ้น' && isWaitingPayStatus(pay)) {
            doneUnpaidItems.push(item);
        }
        if (!isInactiveOp(op) && getEffectiveTrainingLevel(item).level === 'unassigned') {
            unassignedTierItems.push(item);
        }
        if (canCheckRoster && isProjectMissingRoster(item, countsRef)) {
            missingRosterItems.push(item);
        }
    });

    return { returnedItems, overdueItems, doneUnpaidItems, unassignedTierItems, missingRosterItems };
}

let assocYearStatusesMap = {};

function applyAssocYearStatuses(map) {
    assocYearStatusesMap = (map && typeof map === 'object') ? map : {};
}

function getTargetFiscalYearForNoBudget() {
    const yr = String((document.getElementById('globalFilterYear') || {}).value || '').trim();
    if (/^25\d{2}$/.test(yr)) return yr;
    const yrs = (typeof SUPPORTED_FISCAL_YEARS !== 'undefined' && Array.isArray(SUPPORTED_FISCAL_YEARS) && SUPPORTED_FISCAL_YEARS.length > 0)
        ? [...SUPPORTED_FISCAL_YEARS].sort((a, b) => Number(a) - Number(b))
        : ['2570'];
    return yrs[yrs.length - 1] || '2570';
}

function getAssocNoBudgetInfo(assocName, fiscalYear) {
    const fy = String(fiscalYear || '').trim();
    const clean = String(assocName || '').trim();
    if (!fy || !clean || !assocYearStatusesMap || !assocYearStatusesMap[fy]) return null;
    const entry = assocYearStatusesMap[fy][clean];
    return (entry && entry.status === 'no_budget') ? entry : null;
}

function getInactiveAssociationsContext() {
    const coordFilter = (document.getElementById('globalFilterCoordinator') || {}).value || '';
    const categoryFilter = (document.getElementById('globalFilterCategory') || {}).value || '';
    const yr = String((document.getElementById('globalFilterYear') || {}).value || '').trim();

    let scopedAssociations = [];
    if (currentUser && currentUser.role === 'STAFF') {
        scopedAssociations = Array.isArray(currentUser.allowedAssociations) ? [...currentUser.allowedAssociations] : [];
    } else if (coordFilter === UNASSIGNED_COORD_KEY) {
        scopedAssociations = getUnassignedAssociations();
    } else if (coordFilter && COORDINATORS_MAP[coordFilter]) {
        scopedAssociations = [...COORDINATORS_MAP[coordFilter]];
    } else {
        scopedAssociations = [...associations];
    }

    if (categoryFilter === 'กกท.') {
        return { scopedAssociations: [], activeCount: 0, inactiveAssociations: [], noBudgetAssociations: [], fiscalYear: yr };
    }

    const yearData = getYearFilteredData(globalData);
    const activeSet = new Set();
    yearData.forEach(item => {
        if (!(item.Main_Category || '').includes('สมาคมกีฬา')) return;
        const sub = String(item.Sub_Category || '').trim();
        if (sub && sub !== '-') activeSet.add(sub);
    });

    const inactiveAssociations = [];
    const noBudgetAssociations = [];
    scopedAssociations.forEach(name => {
        if (activeSet.has(name)) return;
        const nb = yr ? getAssocNoBudgetInfo(name, yr) : null;
        if (nb) {
            noBudgetAssociations.push({ name, reason: nb.reason || 'ไม่ได้รับงบประมาณ', updatedAt: nb.updatedAt || '' });
        } else {
            inactiveAssociations.push(name);
        }
    });

    return {
        scopedAssociations,
        activeCount: scopedAssociations.length - (inactiveAssociations.length + noBudgetAssociations.length),
        inactiveAssociations,
        noBudgetAssociations,
        fiscalYear: yr
    };
}

function updateExecutiveKpiAndAlerts(data) {
    const list = Array.isArray(data) ? data : [];
    let app = 0, used = 0, target = 0, passed = 0;
    let done = 0, prog = 0, cancel = 0, notSub = 0;

    list.forEach(item => {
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
    const budgetPct = app > 0 ? Math.min((used / app) * 100, 999) : 0;
    const peoplePct = target > 0 ? Math.min((passed / target) * 100, 999) : 0;

    const elApp = document.getElementById('exec-budget-approved');
    const elPct = document.getElementById('exec-budget-pct');
    const elBar = document.getElementById('exec-budget-bar');
    const elSub = document.getElementById('exec-budget-sub');
    if (elApp) elApp.innerText = `${app.toLocaleString()} ฿`;
    if (elPct) elPct.innerText = `เบิกจ่าย ${budgetPct.toFixed(1)}%`;
    if (elBar) elBar.style.width = `${Math.min(budgetPct, 100).toFixed(1)}%`;
    if (elSub) elSub.innerHTML = `<span>ใช้ไป: ${used.toLocaleString()} ฿</span><span>คงเหลือ: ${rem.toLocaleString()} ฿</span>`;

    const elPpl = document.getElementById('exec-people-main');
    const elPplPct = document.getElementById('exec-people-pct');
    const elPplBar = document.getElementById('exec-people-bar');
    if (elPpl) elPpl.innerHTML = `${passed.toLocaleString()} <span class="text-base text-gray-400 font-medium">/ ${target.toLocaleString()} คน</span>`;
    if (elPplPct) elPplPct.innerText = `${peoplePct.toFixed(1)}%`;
    if (elPplBar) elPplBar.style.width = `${Math.min(peoplePct, 100).toFixed(1)}%`;

    const elTot = document.getElementById('exec-proj-total');
    const elDone = document.getElementById('exec-proj-done');
    const elProg = document.getElementById('exec-proj-prog');
    const elCancel = document.getElementById('exec-proj-cancel');
    if (elTot) elTot.innerText = `${list.length.toLocaleString()} โครงการ`;
    if (elDone) elDone.innerText = `✅ เสร็จสิ้น ${done}`;
    if (elProg) elProg.innerText = `⏳ ดำเนินงาน ${prog}`;
    if (elCancel) elCancel.innerText = notSub > 0 ? `❌ ยกเลิก ${cancel} | 🚫 ไม่ส่ง ${notSub}` : `❌ ยกเลิก ${cancel}`;

    const cov = getInactiveAssociationsContext();
    const totalScope = cov.scopedAssociations.length;
    const activeScope = cov.activeCount;
    const covPct = totalScope > 0 ? Math.round((activeScope / totalScope) * 100) : 0;
    const elAssocMain = document.getElementById('exec-assoc-main');
    const elAssocPct = document.getElementById('exec-assoc-pct');
    const btnInactive = document.getElementById('btnOpenInactiveAssocs');
    const guestAssocNote = document.getElementById('exec-assoc-guest-note');
    const loggedInView = isLoggedIn();
    if (totalScope === 0) {
        if (elAssocMain) elAssocMain.innerHTML = `- <span class="text-sm text-gray-400 font-normal">(โหมด กกท.)</span>`;
        if (elAssocPct) elAssocPct.innerText = '-';
        if (btnInactive) btnInactive.classList.add('hidden');
        if (guestAssocNote) guestAssocNote.classList.add('hidden');
    } else {
        if (elAssocMain) elAssocMain.innerHTML = `${activeScope} <span class="text-base text-gray-400 font-medium">/ ${totalScope} สมาคม</span>`;
        if (elAssocPct) elAssocPct.innerText = `${covPct}%`;
        if (btnInactive) {
            btnInactive.classList.toggle('hidden', !loggedInView);
            if (loggedInView) {
                const nbCnt = cov.noBudgetAssociations ? cov.noBudgetAssociations.length : 0;
                const nbTxt = nbCnt > 0 ? ` • ไม่ได้รับงบ ${nbCnt}` : '';
                btnInactive.innerText = cov.inactiveAssociations.length > 0
                    ? `ดูสมาคมที่ยังไม่มีโครงการ (${cov.inactiveAssociations.length}${nbTxt}) →`
                    : `✅ รายงานครบทุกสมาคมแล้ว${nbCnt > 0 ? ` (ไม่ได้รับงบ ${nbCnt})` : ''}`;
            }
        }
        if (guestAssocNote) {
            guestAssocNote.classList.toggle('hidden', loggedInView);
        }
    }

    // Unified Role-Based Action Hub (ซ่อนสำหรับ Guest เพื่อความสะอาดตา)
    if (typeof renderRoleActionHub === 'function') {
        renderRoleActionHub(list);
    }
}

const ROLE_HUB_COLLAPSE_KEY = 'srtd_role_hub_collapsed_v1';
let roleHubCollapsed = false;
try {
    roleHubCollapsed = localStorage.getItem(ROLE_HUB_COLLAPSE_KEY) === '1';
} catch (e) {}

function toggleRoleActionHub(forceState = null) {
    roleHubCollapsed = (forceState !== null) ? Boolean(forceState) : !roleHubCollapsed;
    try { localStorage.setItem(ROLE_HUB_COLLAPSE_KEY, roleHubCollapsed ? '1' : '0'); } catch (e) {}
    const body = document.getElementById('roleHubBody');
    const btn = document.getElementById('btnToggleRoleHub');
    if (body) body.classList.toggle('hidden', roleHubCollapsed);
    if (btn) btn.innerText = roleHubCollapsed ? '▼ กางออก' : '▲ พับเก็บ';
}

function computeRoleActionHubModel(role, scopedData, allData) {
    const cleanRole = String(role || 'GUEST').trim().toUpperCase();
    const list = Array.isArray(scopedData) ? scopedData : [];
    const fullData = Array.isArray(allData) ? allData : (typeof globalData !== 'undefined' ? globalData : list);

    const { returnedItems, overdueItems, doneUnpaidItems, unassignedTierItems, missingRosterItems } = getBottleneckCountsAndLists(list);
    const dq = computeDataQualityIssues(list);
    const urgentDateErrs = dq.buddhistDates.length + dq.invertedDates.length;
    const fyMismatchCount = dq.fyMismatch.length;
    const cov = getInactiveAssociationsContext();
    const inactiveAssocs = Array.isArray(cov.inactiveAssociations) ? cov.inactiveAssociations.length : 0;

    const counts = {
        returned: returnedItems.length,
        overdue: overdueItems.length,
        missingRoster: missingRosterItems.length,
        doneUnpaid: doneUnpaidItems.length,
        unassignedTier: unassignedTierItems.length,
        urgentDateErrs,
        fyMismatch: fyMismatchCount,
        inactiveAssocs
    };

    const todoItems = [];
    if (counts.returned > 0) {
        todoItems.push({
            key: 'returned',
            priority: 1,
            urgencyLabel: 'ด่วนที่สุด',
            badgeCls: 'bg-rose-100 text-rose-800 border-rose-300',
            rowCls: 'bg-rose-50/70 border-rose-200',
            btnCls: 'bg-rose-600 hover:bg-rose-700 text-white',
            title: '🔴 แก้ไขรายการที่ถูกส่งกลับ (โดยผจก.)',
            desc: 'ตรวจสอบหมายเหตุแล้วกดแก้ไขข้อมูลเพื่อส่งตรวจใหม่',
            count: counts.returned,
            unit: 'โครงการ',
            actionText: 'ดูและแก้ไข →',
            onclickAttr: "handleAlertFilterClick('returned', 'ส่งกลับเพื่อปรับปรุง (โดยผจก.)')"
        });
    }
    if (counts.overdue > 0) {
        todoItems.push({
            key: 'overdue',
            priority: 2,
            urgencyLabel: 'เร่งด่วน',
            badgeCls: 'bg-orange-100 text-orange-800 border-orange-300',
            rowCls: 'bg-orange-50/70 border-orange-200',
            btnCls: 'bg-orange-600 hover:bg-orange-700 text-white',
            title: '🟠 ปิดงานโครงการที่เลยวันอบรมแล้ว',
            desc: 'เลยวันสิ้นสุดโครงการแล้ว — อัปเดตสถานะเสร็จสิ้นและยอดผู้ผ่าน',
            count: counts.overdue,
            unit: 'โครงการ',
            actionText: 'อัปเดตสถานะ →',
            onclickAttr: "handleAlertFilterClick('overdue', 'เลยกำหนดวันอบรมแล้วยังไม่ปิดงาน')"
        });
    }
    if (counts.missingRoster > 0) {
        todoItems.push({
            key: 'missing_roster',
            priority: 3,
            urgencyLabel: 'สำคัญ',
            badgeCls: 'bg-teal-100 text-teal-900 border-teal-300',
            rowCls: 'bg-teal-50/70 border-teal-200',
            btnCls: 'bg-teal-700 hover:bg-teal-800 text-white',
            title: '👥 นำเข้ารายชื่อผู้ผ่านการอบรม (ยังค้างอยู่)',
            desc: 'โครงการเสร็จ/มียอดผ่านแล้ว — กดปุ่ม 👥 รายชื่อ เพื่อนำเข้า Excel/วางข้อมูล',
            count: counts.missingRoster,
            unit: 'โครงการ',
            actionText: 'ลงรายชื่อ →',
            onclickAttr: "handleAlertFilterClick('missing_roster', 'เสร็จสิ้น/มียอดผ่านแต่ยังไม่ลงรายชื่อ')"
        });
    }
    if (counts.urgentDateErrs > 0) {
        const initTab = dq.buddhistDates.length > 0 ? 'buddhist' : 'inverted';
        todoItems.push({
            key: 'date_errors',
            priority: 4,
            urgencyLabel: 'ข้อมูลผิด',
            badgeCls: 'bg-amber-100 text-amber-950 border-amber-400',
            rowCls: 'bg-amber-50/70 border-amber-300',
            btnCls: 'bg-amber-600 hover:bg-amber-700 text-white',
            title: '🩺 แก้ไขวันที่ผิดรูปแบบ (พ.ศ.ปน ค.ศ. / วันกลับ)',
            desc: 'กรุณาตรวจแก้ให้เป็นรูปแบบวันที่ถูกต้อง',
            count: counts.urgentDateErrs,
            unit: 'รายการ',
            actionText: 'เปิดตรวจแก้ →',
            onclickAttr: `openDataQualityModal('${initTab}')`
        });
    }
    if (counts.doneUnpaid > 0) {
        todoItems.push({
            key: 'done_unpaid',
            priority: 5,
            urgencyLabel: 'ติดตามเบิกจ่าย',
            badgeCls: 'bg-yellow-100 text-yellow-900 border-yellow-300',
            rowCls: 'bg-yellow-50/60 border-yellow-200',
            btnCls: 'bg-yellow-500 hover:bg-yellow-600 text-blue-950',
            title: '🟡 ดำเนินงานเสร็จสิ้นแต่ยังรอเบิกจ่าย',
            desc: 'ติดตามเอกสารเบิกจ่ายเพื่ออัปเดตสถานะเป็นส่งเบิก/โอนแล้ว',
            count: counts.doneUnpaid,
            unit: 'โครงการ',
            actionText: 'ตามเบิกจ่าย →',
            onclickAttr: "handleAlertFilterClick('done_unpaid', 'ดำเนินงานเสร็จสิ้นแต่รอเบิกจ่าย')"
        });
    }
    if (counts.unassignedTier > 0) {
        todoItems.push({
            key: 'unassigned_tier',
            priority: 6,
            urgencyLabel: 'เก็บตกข้อมูล',
            badgeCls: 'bg-slate-100 text-slate-800 border-slate-300',
            rowCls: 'bg-slate-50/80 border-slate-200',
            btnCls: 'bg-slate-700 hover:bg-slate-800 text-white',
            title: '⚠️ ระบุระดับหลักสูตร (L1 / L2 / L3 / อื่นๆ)',
            desc: 'เพื่อให้ระบบวิเคราะห์เส้นทางพัฒนา L1–L3 ของสมาคมได้แม่นยำ',
            count: counts.unassignedTier,
            unit: 'โครงการ',
            actionText: 'ระบุระดับ →',
            onclickAttr: "handleAlertFilterClick('unassigned_tier', 'รอระบุระดับหลักสูตร (L1–L3)')"
        });
    }
    if (counts.inactiveAssocs > 0 && cleanRole === 'STAFF') {
        todoItems.push({
            key: 'inactive_assocs',
            priority: 7,
            urgencyLabel: 'ยังไม่มีโครงการ',
            badgeCls: 'bg-indigo-100 text-indigo-800 border-indigo-200',
            rowCls: 'bg-indigo-50/60 border-indigo-200',
            btnCls: 'bg-indigo-700 hover:bg-indigo-800 text-white',
            title: '🏅 สมาคมในความดูแลที่ยังไม่มีโครงการในช่วงนี้',
            desc: 'ตรวจสอบว่าได้รับอนุมัติหรือมีแผนจัดอบรมในปีงบประมาณนี้หรือไม่',
            count: counts.inactiveAssocs,
            unit: 'สมาคม',
            actionText: 'ดูรายชื่อ →',
            onclickAttr: 'openInactiveAssocsModal()'
        });
    }

    let pathwaySummary = { readyL2: 0, readyL3: 0, inProgress: 0, none: 0 };
    if ((cleanRole === 'EXECUTIVE' || cleanRole === 'ADMIN') && typeof computePathwayMatrixData === 'function') {
        const thresholds = (typeof pathwayState !== 'undefined' && pathwayState)
            ? { minL1ForL2: pathwayState.minL1ForL2, minL2ForL3: pathwayState.minL2ForL3 }
            : { minL1ForL2: 30, minL2ForL3: 15 };
        const pwRes = computePathwayMatrixData(fullData, {
            scope: 'assoc_all',
            track: 'all',
            thresholds
        });
        if (pwRes && pwRes.statusCounts) {
            pathwaySummary = {
                readyL2: pwRes.statusCounts.ready_l2 || 0,
                readyL3: pwRes.statusCounts.ready_l3 || 0,
                inProgress: pwRes.statusCounts.in_progress || 0,
                none: pwRes.statusCounts.none || 0
            };
        }
    }

    const totalPendingCount = todoItems.reduce((s, it) => s + it.count, 0);
    const urgentCount = counts.returned + counts.overdue + counts.missingRoster + counts.urgentDateErrs;

    return {
        role: cleanRole,
        todoItems,
        totalPendingCount,
        urgentCount,
        counts,
        pathwaySummary
    };
}

function buildExecutiveBottleneckPillsHtml(model) {
    const c = model.counts;
    const pills = [];
    if (c.returned > 0) {
        pills.push(`<button type="button" onclick="handleAlertFilterClick('returned', 'ส่งกลับเพื่อปรับปรุง (โดยผจก.)')" class="px-2 py-1 rounded-full bg-rose-100 hover:bg-rose-200 text-rose-800 border border-rose-300 text-[11px] font-bold transition">🔴 ส่งกลับ ${c.returned}</button>`);
    }
    if (c.overdue > 0) {
        pills.push(`<button type="button" onclick="handleAlertFilterClick('overdue', 'เลยกำหนดวันอบรมแล้วยังไม่ปิดงาน')" class="px-2 py-1 rounded-full bg-orange-100 hover:bg-orange-200 text-orange-800 border border-orange-300 text-[11px] font-bold transition">🟠 เลยกำหนด ${c.overdue}</button>`);
    }
    if (c.missingRoster > 0) {
        pills.push(`<button type="button" onclick="openMissingRosterModal()" class="px-2 py-1 rounded-full bg-teal-100 hover:bg-teal-200 text-teal-900 border border-teal-300 text-[11px] font-bold transition">👥 ค้างลงรายชื่อ ${c.missingRoster}</button>`);
    }
    if (c.doneUnpaid > 0) {
        pills.push(`<button type="button" onclick="handleAlertFilterClick('done_unpaid', 'ดำเนินงานเสร็จสิ้นแต่รอเบิกจ่าย')" class="px-2 py-1 rounded-full bg-yellow-100 hover:bg-yellow-200 text-yellow-900 border border-yellow-300 text-[11px] font-bold transition">🟡 รอเบิกจ่าย ${c.doneUnpaid}</button>`);
    }
    return pills;
}

function renderRoleActionHub(data) {
    const hub = document.getElementById('role-action-hub');
    const headerEl = document.getElementById('roleHubHeader');
    const titleEl = document.getElementById('roleHubTitle');
    const badgeEl = document.getElementById('roleHubBadge');
    const bodyEl = document.getElementById('roleHubBody');
    const toggleBtn = document.getElementById('btnToggleRoleHub');
    if (!hub || !bodyEl) return;

    if (!isLoggedIn()) {
        hub.classList.add('hidden');
        bodyEl.innerHTML = '';
        return;
    }

    hub.classList.remove('hidden');
    bodyEl.classList.toggle('hidden', roleHubCollapsed);
    if (toggleBtn) toggleBtn.innerText = roleHubCollapsed ? '▼ กางออก' : '▲ พับเก็บ';

    const model = computeRoleActionHubModel(currentUser.role, data, globalData);
    const displayName = escapeHtml(currentUser.displayName || currentUser.username || '');

    if (model.role === 'STAFF') {
        if (headerEl) headerEl.className = 'px-4 py-3 bg-gradient-to-r from-indigo-50 via-blue-50 to-white border-b border-indigo-200 flex flex-wrap items-center justify-between gap-2';
        if (titleEl) titleEl.innerText = `✅ สิ่งที่ต้องทำวันนี้ • ${currentUser.displayName || ''}`;
        if (badgeEl) {
            badgeEl.className = model.urgentCount > 0
                ? 'px-2.5 py-0.5 rounded-full bg-rose-100 text-rose-800 border border-rose-300 text-[11px] font-bold whitespace-nowrap'
                : 'px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300 text-[11px] font-bold whitespace-nowrap';
            badgeEl.innerText = model.urgentCount > 0
                ? `⚠️ เร่งด่วน ${model.urgentCount.toLocaleString()} รายการ`
                : (model.totalPendingCount > 0 ? `เก็บตก ${model.totalPendingCount.toLocaleString()} รายการ` : '✅ ครบถ้วน');
        }

        const listHtml = model.todoItems.length === 0
            ? `<div class="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div class="text-xs sm:text-sm font-bold">🎉 เยี่ยมมาก! ไม่มีงานค้างด่วนในความรับผิดชอบของ ${displayName} ในช่วงที่เลือก</div>
                <span class="text-xs text-emerald-700">หากมีโครงการใหม่เพิ่มเติม สามารถกด "+ บันทึกโครงการใหม่" ด้านล่างได้ทันที</span>
               </div>`
            : `<div class="space-y-2">${model.todoItems.map((it, idx) => `<div class="p-2.5 sm:px-3.5 rounded-xl border ${it.rowCls} flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div class="flex items-start sm:items-center gap-2.5 min-w-0">
                    <span class="w-6 h-6 rounded-full bg-white border border-gray-300 text-gray-800 text-xs font-extrabold flex items-center justify-center shrink-0">${idx + 1}</span>
                    <div class="min-w-0">
                        <div class="flex flex-wrap items-center gap-1.5">
                            <span class="font-bold text-xs sm:text-sm text-gray-900">${escapeHtml(it.title)}</span>
                            <span class="px-2 py-0.5 rounded-full border text-[10px] font-bold ${it.badgeCls}">${it.count.toLocaleString()} ${escapeHtml(it.unit)}</span>
                        </div>
                        <div class="text-[11px] text-gray-600 mt-0.5">${escapeHtml(it.desc)}</div>
                    </div>
                </div>
                <button type="button" onclick="${it.onclickAttr}" class="px-3 py-1.5 rounded-lg text-xs font-bold shadow-xs transition whitespace-nowrap self-end sm:self-center ${it.btnCls}">${escapeHtml(it.actionText)}</button>
               </div>`).join('')}</div>`;

        bodyEl.innerHTML = `${listHtml}
            <div class="mt-3 pt-3 border-t border-gray-100 flex flex-wrap items-center justify-between gap-2">
                <span class="text-[11px] text-gray-500 font-medium">ทางลัดใช้งานบ่อยสำหรับเจ้าหน้าที่:</span>
                <div class="flex flex-wrap items-center gap-2">
                    ${model.urgentCount > 0 ? `<button type="button" onclick="openUrgentAlertModal(false)" class="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-xs transition">🚨 ดูรายการด่วน (${model.urgentCount})</button>` : ''}
                    <button type="button" onclick="switchTab('form')" class="px-3 py-1.5 rounded-lg bg-blue-900 hover:bg-blue-800 text-white text-xs font-bold shadow-xs transition">➕ บันทึกโครงการใหม่</button>
                    <button type="button" onclick="openMissingRosterModal()" class="px-3 py-1.5 rounded-lg bg-teal-50 hover:bg-teal-100 text-teal-900 border border-teal-200 text-xs font-bold transition">👥 สรุปค้างลงรายชื่อ</button>
                    <button type="button" onclick="switchTab('personnel')" class="px-3 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-900 border border-indigo-200 text-xs font-bold transition">🎓 ทะเบียนบุคลากร</button>
                </div>
            </div>`;
        return;
    }

    const isAdminRole = (model.role === 'ADMIN');
    if (headerEl) {
        headerEl.className = isAdminRole
            ? 'px-4 py-3 bg-gradient-to-r from-slate-100 via-blue-50 to-white border-b border-blue-200 flex flex-wrap items-center justify-between gap-2'
            : 'px-4 py-3 bg-gradient-to-r from-amber-50 via-blue-50 to-white border-b border-amber-200 flex flex-wrap items-center justify-between gap-2';
    }
    if (titleEl) {
        titleEl.innerText = isAdminRole
            ? `⚡ ศูนย์ควบคุมและติดตามงาน (ADMIN) • ${currentUser.displayName || ''}`
            : `🏛️ 3 จุดสำคัญสำหรับผู้บริหาร • ${currentUser.displayName || ''}`;
    }
    if (badgeEl) {
        badgeEl.className = model.urgentCount > 0
            ? 'px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300 text-[11px] font-bold whitespace-nowrap'
            : 'px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300 text-[11px] font-bold whitespace-nowrap';
        badgeEl.innerText = model.urgentCount > 0
            ? `🔔 จุดติดตามเร่งด่วน ${model.urgentCount.toLocaleString()} รายการ`
            : '✅ ภาพรวมปกติ';
    }

    const bottleneckPills = buildExecutiveBottleneckPillsHtml(model);
    const pillsBlock = bottleneckPills.length > 0
        ? `<div class="flex flex-wrap gap-1.5 mt-2">${bottleneckPills.join('')}</div>`
        : '<div class="text-xs text-emerald-700 font-semibold mt-2">✅ ไม่มีรายการส่งกลับ / เลยกำหนด / ค้างลงรายชื่อในช่วงนี้</div>';

    const adminExtraStrip = isAdminRole ? (() => {
        const extraBtns = [];
        if (model.counts.urgentDateErrs > 0) {
            const initTab = (computeDataQualityIssues(data).buddhistDates.length > 0) ? 'buddhist' : 'inverted';
            extraBtns.push(`<button type="button" onclick="openDataQualityModal('${initTab}')" class="px-2.5 py-1 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-950 border border-amber-400 text-[11px] font-bold transition">🩺 วันที่ผิดรูปแบบ (${model.counts.urgentDateErrs})</button>`);
        } else if (model.counts.fyMismatch > 0) {
            extraBtns.push(`<button type="button" onclick="openDataQualityModal('fyMismatch')" class="px-2.5 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-900 border border-blue-200 text-[11px] font-bold transition">🩺 ปีงบไม่ตรงวันเริ่ม (${model.counts.fyMismatch})</button>`);
        }
        if (model.counts.unassignedTier > 0) {
            extraBtns.push(`<button type="button" onclick="handleAlertFilterClick('unassigned_tier', 'รอระบุระดับหลักสูตร (L1–L3)')" class="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-300 text-[11px] font-bold transition">⚠️ รอ L1–L3 (${model.counts.unassignedTier})</button>`);
        }
        return `<div class="mt-3 pt-3 border-t border-gray-100 flex flex-wrap items-center justify-between gap-2">
            <div class="flex flex-wrap items-center gap-1.5">
                <span class="text-[11px] font-bold text-gray-500 mr-1">🛠️ ดูแลข้อมูล &amp; ระบบ:</span>
                ${extraBtns.join('') || '<span class="text-[11px] text-emerald-700 font-semibold">✅ สุขภาพข้อมูลเรียบร้อยดี</span>'}
            </div>
            <div class="flex flex-wrap items-center gap-1.5">
                <button type="button" onclick="switchTab('form')" class="px-2.5 py-1 rounded-lg bg-blue-900 hover:bg-blue-800 text-white text-[11px] font-bold transition">➕ บันทึกโครงการ</button>
                <button type="button" onclick="switchTab('master')" class="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-300 text-[11px] font-bold transition">⚙️ Master Data</button>
            </div>
        </div>`;
    })() : '';

    bodyEl.innerHTML = `<div class="grid grid-cols-1 lg:grid-cols-3 gap-3">
        <div class="rounded-xl border border-amber-200 bg-amber-50/40 p-3.5 flex flex-col justify-between">
            <div>
                <div class="text-xs font-extrabold text-amber-950 flex items-center gap-1.5"><span>🚨</span><span>1. งานค้างที่ต้องติดตาม / เร่งรัด</span></div>
                ${pillsBlock}
            </div>
            <div class="mt-3 pt-2.5 border-t border-amber-200/70 flex flex-wrap gap-1.5">
                <button type="button" onclick="switchTab('tracker')" class="px-2.5 py-1.5 rounded-lg bg-blue-900 hover:bg-blue-800 text-white text-[11px] font-bold transition">👥 ติดตามผู้ประสานงาน →</button>
                <button type="button" onclick="openUrgentAlertModal(false)" class="px-2.5 py-1.5 rounded-lg bg-white hover:bg-rose-50 text-rose-800 border border-rose-300 text-[11px] font-bold transition">🚨 ดูงานด่วนทั้งหมด</button>
                <button type="button" onclick="copyUrgentTasksLineSummary()" class="px-2.5 py-1.5 rounded-lg bg-white hover:bg-emerald-50 text-emerald-800 border border-emerald-300 text-[11px] font-bold transition">📋 แจ้งเตือนงานด่วน LINE</button>
                <button type="button" onclick="openMissingRosterModal()" class="px-2.5 py-1.5 rounded-lg bg-white hover:bg-teal-50 text-teal-900 border border-teal-300 text-[11px] font-bold transition">👥 ดูค้างลงรายชื่อ</button>
            </div>
        </div>

        <div class="rounded-xl border border-emerald-200 bg-emerald-50/40 p-3.5 flex flex-col justify-between">
            <div>
                <div class="text-xs font-extrabold text-emerald-950 flex items-center gap-1.5"><span>🧭</span><span>2. แผนต่อยอดงบ (เส้นทาง L1–L3)</span></div>
                <div class="flex flex-wrap items-center gap-2 mt-2 text-xs">
                    <span class="px-2.5 py-1 rounded-lg bg-emerald-100 text-emerald-900 font-bold border border-emerald-200">🚀 พร้อมขึ้น L2: ${model.pathwaySummary.readyL2} แห่ง</span>
                    <span class="px-2.5 py-1 rounded-lg bg-amber-100 text-amber-900 font-bold border border-amber-200">⭐ พร้อมขึ้น L3: ${model.pathwaySummary.readyL3} แห่ง</span>
                </div>
                <div class="text-[11px] text-gray-600 mt-1.5">คัดกรองจากประวัติการอบรม 5 ปีย้อนหลัง (ตัดรายการยกเลิก/ไม่ส่งแล้ว)</div>
            </div>
            <div class="mt-3 pt-2.5 border-t border-emerald-200/70">
                <button type="button" onclick="switchTab('pathway')" class="px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-[11px] font-bold transition">🧭 เปิดเส้นทางพัฒนา L1–L3 →</button>
            </div>
        </div>

        <div class="rounded-xl border border-indigo-200 bg-indigo-50/40 p-3.5 flex flex-col justify-between">
            <div>
                <div class="text-xs font-extrabold text-indigo-950 flex items-center gap-1.5"><span>🎓</span><span>3. ทะเบียนบุคลากร &amp; ออกรายงาน</span></div>
                <div class="text-[11px] text-gray-600 mt-2 leading-relaxed">ดูสถิติบุคลากรหน้าใหม่ vs เดิม/Re-skill รายคน หรือออกไฟล์ PDF สรุปสำหรับนำเสนอเข้าประชุม</div>
            </div>
            <div class="mt-3 pt-2.5 border-t border-indigo-200/70 flex flex-wrap gap-1.5">
                <button type="button" onclick="switchTab('personnel')" class="px-2.5 py-1.5 rounded-lg bg-indigo-700 hover:bg-indigo-800 text-white text-[11px] font-bold transition">🎓 ทะเบียนบุคลากร →</button>
                <button type="button" onclick="exportDashboardSnapshotPdf('current')" class="px-2.5 py-1.5 rounded-lg bg-white hover:bg-rose-50 text-rose-800 border border-rose-200 text-[11px] font-bold transition">📄 PDF หน้านี้</button>
                <button type="button" onclick="exportExecutiveOverviewPdf()" class="px-2.5 py-1.5 rounded-lg bg-white hover:bg-rose-50 text-rose-800 border border-rose-200 text-[11px] font-bold transition">📊 PDF ผู้บริหาร</button>
            </div>
        </div>
    </div>${adminExtraStrip}`;
}

function openRoleGuideModal() {
    renderRoleGuideModal();
    const modal = document.getElementById('roleGuideModal');
    const content = document.getElementById('roleGuideModalContent');
    if (modal && content) {
        modal.classList.remove('hidden');
        setTimeout(() => content.classList.remove('scale-95', 'opacity-0'), 10);
    }
}

function closeRoleGuideModal() {
    const modal = document.getElementById('roleGuideModal');
    const content = document.getElementById('roleGuideModalContent');
    if (!modal || modal.classList.contains('hidden')) return;
    if (content) content.classList.add('scale-95', 'opacity-0');
    setTimeout(() => modal.classList.add('hidden'), 200);
}

function jumpFromRoleGuide(tabName) {
    closeRoleGuideModal();
    switchTab(tabName);
}

function renderRoleGuideModal() {
    const titleEl = document.getElementById('roleGuideTitle');
    const subEl = document.getElementById('roleGuideSubtitle');
    const bodyEl = document.getElementById('roleGuideBody');
    if (!bodyEl) return;

    const role = isLoggedIn() ? String(currentUser.role || '').toUpperCase() : 'GUEST';
    const guides = {
        STAFF: {
            title: '❓ คู่มือสำหรับผู้รับผิดชอบโครงการ (STAFF)',
            sub: `สิทธิ์ของคุณ: ดูแลเฉพาะสมาคมที่ได้รับมอบหมาย (${(currentUser?.allowedAssociations || []).length} สมาคม)`,
            steps: [
                { step: '1', title: 'ตรวจกล่อง "สิ่งที่ต้องทำวันนี้" บนสุดของหน้าแรก', desc: 'ไล่จัดการตามลำดับความด่วน: (1) แก้รายการถูกส่งกลับ → (2) ปิดงานโครงการที่เลยวันอบรม → (3) กดปุ่ม 👥 รายชื่อ เพื่อนำเข้ารายชื่อผู้ผ่านอบรม', btnText: 'ไปหน้าภาพรวม', action: "jumpFromRoleGuide('dashboard')" },
                { step: '2', title: 'บันทึกโครงการใหม่ / นำเข้าหลายรายการ', desc: 'ใช้เมนู "+ บันทึกข้อมูลโครงการ" เมื่อได้รับอนุมัติโครงการใหม่ พร้อมระบุระดับ L1–L3 ให้ครบ', btnText: 'เปิดฟอร์มบันทึก', action: "jumpFromRoleGuide('form')" },
                { step: '3', title: 'นำเข้ารายชื่อผู้ผ่านการอบรม (Excel / วางตาราง)', desc: 'เปิดตารางโครงการแล้วกดปุ่ม "👥 รายชื่อ" ของโครงการนั้นๆ — เผลอลบก็กู้คืนจากถังขยะรายชื่อได้', btnText: 'ดูสรุปค้างรายชื่อ', action: "closeRoleGuideModal(); openMissingRosterModal()" },
                { step: '4', title: 'ดูภาพรวมคนผ่านอบรมหน้าใหม่ vs เดิม', desc: 'ตรวจข้อมูลเฉพาะสมาคมที่รับผิดชอบได้ที่หน้า "🎓 ทะเบียนบุคลากร" และ "🧭 เส้นทางพัฒนา L1–L3"', btnText: 'เปิดทะเบียนบุคลากร', action: "jumpFromRoleGuide('personnel')" }
            ]
        },
        EXECUTIVE: {
            title: '❓ คู่มือสำหรับผู้บริหาร (EXECUTIVE)',
            sub: 'ดูรายงานภาพรวม ติดตามงาน 9 ผู้ประสานงาน และวางแผนงบ L1–L3',
            steps: [
                { step: '1', title: 'ดู 3 โฟกัสบนสุดของหน้าแรก (Executive Focus)', desc: 'เช็กยอดค้างทั้งหมด, สมาคมที่พร้อมขึ้น L2/L3, และปุ่มออก PDF ภายใน 1 คลิก', btnText: 'ไปหน้าภาพรวม', action: "jumpFromRoleGuide('dashboard')" },
                { step: '2', title: 'ติดตามงานผู้ประสานงาน 9 ท่าน & สมาคมที่ค้าง', desc: 'ดูความคืบหน้ารายผู้รับผิดชอบ (ยังไม่กรอก / เลยกำหนด / ค้างลงรายชื่อ) พร้อมก๊อปส่ง LINE หรือ PDF', btnText: 'เปิดหน้าติดตามงาน', action: "jumpFromRoleGuide('tracker')" },
                { step: '3', title: 'วางแผนสนับสนุนงบตามเส้นทาง L1–L3 (5 ปี)', desc: 'ตรวจสมาคมที่มีฐาน L1/L2 แน่นพอจะต่อยอดระดับถัดไป แยกสายผู้ฝึกสอนและผู้ตัดสิน', btnText: 'เปิดเส้นทาง L1–L3', action: "jumpFromRoleGuide('pathway')" },
                { step: '4', title: 'ดูสถิติบุคลากรหน้าใหม่ vs เดิม / Re-skill', desc: 'ติดตามการกลับมาอบรมต่อยอดข้ามปีและระดับสูงสุดของบุคลากรในระบบ', btnText: 'เปิดทะเบียนบุคลากร', action: "jumpFromRoleGuide('personnel')" }
            ]
        },
        ADMIN: {
            title: '❓ คู่มือสำหรับผู้ดูแลระบบ (ADMIN)',
            sub: 'จัดการข้อมูลทั้งระบบ ตรวจสอบคุณภาพข้อมูล สิทธิ์ผู้ใช้ และ Master Data',
            steps: [
                { step: '1', title: 'เช็ก "ศูนย์ควบคุมแอดมิน" หน้าแรก', desc: 'ดูทั้งงานค้าง, ความสมบูรณ์รายชื่อ, วันที่ผิดรูปแบบ, ปีงบไม่ตรง และความพร้อม L1–L3 ในจุดเดียว', btnText: 'ไปหน้าภาพรวม', action: "jumpFromRoleGuide('dashboard')" },
                { step: '2', title: 'ติดตามผู้ประสานงาน 9 ท่าน & รายการค้างลงรายชื่อ', desc: 'กดดูภาพรวมการลงข้อมูลโครงการและรายชื่อผู้ผ่านอบรมของทุกสมาคม', btnText: 'เปิดหน้าติดตามงาน', action: "jumpFromRoleGuide('tracker')" },
                { step: '3', title: 'จัดการผู้ใช้งาน สิทธิ์สมาคม และ Master Data', desc: 'ปรับรายชื่อสมาคม ปีงบประมาณที่รองรับ และผูกผู้ประสานงานแต่ละท่าน', btnText: 'เปิด Master Data', action: "jumpFromRoleGuide('master')" },
                { step: '4', title: 'ตรวจสอบประวัติแก้ไข & กู้คืนรายการ', desc: 'ดู Audit Log ย้อนหลังและกู้คืนโครงการหรือรายชื่อที่ถูกลบได้ตลอด', btnText: 'เปิด Audit Log', action: "jumpFromRoleGuide('audit')" }
            ]
        },
        GUEST: {
            title: '❓ คู่มือสำหรับผู้เข้าชมทั่วไป',
            sub: 'สามารถดูภาพรวม วิเคราะห์แผนที่ เส้นทาง L1–L3 และส่งออก PDF รายงานสรุปได้ทันที',
            steps: [
                { step: '1', title: 'หน้าภาพรวม (📊)', desc: 'ดูตัวเลขงบประมาณ ผู้ผ่านการอบรม ประเภทบุคลากร ระดับ L1–L3 และยอดรวมหน้าใหม่ vs เดิม (PDPA-safe)', btnText: 'ไปหน้าภาพรวม', action: "jumpFromRoleGuide('dashboard')" },
                { step: '2', title: 'เส้นทางพัฒนา L1–L3 (🧭)', desc: 'วิเคราะห์ความพร้อมต่อยอด L1→L2→L3 ของแต่ละสมาคมกีฬาฯ พร้อมส่งออก Excel/PDF', btnText: 'เปิดเส้นทาง L1–L3', action: "jumpFromRoleGuide('pathway')" },
                { step: '3', title: 'เข้าสู่ระบบ (สำหรับเจ้าหน้าที่ / ผู้บริหาร)', desc: 'เข้าสู่ระบบเพื่อบันทึกข้อมูล นำเข้ารายชื่อ ติดตามผู้ประสานงาน และดูทะเบียนประวัติบุคลากร', btnText: 'เข้าสู่ระบบ', action: 'closeRoleGuideModal(); openLoginModal()' }
            ]
        }
    };

    const g = guides[role] || guides.GUEST;
    if (titleEl) titleEl.innerText = g.title;
    if (subEl) subEl.innerText = g.sub;
    bodyEl.innerHTML = g.steps.map(s => `<div class="p-3.5 rounded-xl bg-white border border-gray-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
        <div class="flex items-start gap-3 min-w-0">
            <span class="w-7 h-7 rounded-full bg-blue-900 text-yellow-300 text-xs font-extrabold flex items-center justify-center shrink-0">${s.step}</span>
            <div class="min-w-0">
                <div class="font-bold text-xs sm:text-sm text-gray-900">${escapeHtml(s.title)}</div>
                <div class="text-xs text-gray-600 mt-0.5 leading-relaxed">${escapeHtml(s.desc)}</div>
            </div>
        </div>
        <button type="button" onclick="${s.action}" class="px-3 py-1.5 rounded-lg bg-blue-50 hover:bg-blue-900 text-blue-900 hover:text-white border border-blue-200 text-xs font-bold transition whitespace-nowrap self-end sm:self-center">${escapeHtml(s.btnText)} →</button>
    </div>`).join('');
}

const URGENT_POPUP_ACK_KEY = 'srtd_urgent_popup_ack_v1';
let urgentPopupShownThisSessionKey = '';
let lastUrgentModalAckSignature = '';

function computeUrgentActionTasks(data) {
    const todayIso = getLocalTodayIso();
    const list = Array.isArray(data) ? data : [];
    const tasks = [];
    const seen = new Set();

    const addTask = (item, type, priority, icon, typeLabel, reason) => {
        const id = String(item.ID || '').trim();
        if (!id) return;
        const key = `${type}:${id}`;
        if (seen.has(key)) return;
        seen.add(key);

        const mainCat = String(item.Main_Category || '').trim();
        const isSat = mainCat.includes('การกีฬา');
        const subName = String(item.Sub_Category || mainCat || 'ไม่ระบุหน่วยงาน').trim();
        const coordName = isSat
            ? 'การกีฬาแห่งประเทศไทย (กกท.)'
            : (getCoordinatorForAssociation(subName) !== '-' ? getCoordinatorForAssociation(subName) : 'ยังไม่ระบุผู้ประสานงาน (รอจัดสรร)');

        tasks.push({
            id,
            fy: getFiscalYear(item),
            subName,
            projectName: String(item.Project_Name || item.Project_Activity || '').trim(),
            coordName,
            isSat,
            type,
            priority,
            icon,
            typeLabel,
            reason
        });
    };

    const dq = computeDataQualityIssues(list);
    dq.buddhistDates.forEach(entry => {
        addTask(entry.item, 'date_error', 2, '🩺', 'วันที่ผิดรูปแบบ (พ.ศ.)', `กรุณาแก้ปีวันที่เป็น ค.ศ. (${entry.startIso} – ${entry.endIso})`);
    });
    dq.invertedDates.forEach(entry => {
        addTask(entry.item, 'date_error', 2, '🩺', 'วันสิ้นสุดอยู่ก่อนวันเริ่ม', `วันเริ่ม ${entry.startIso} → สิ้นสุด ${entry.endIso} (กรุณาตรวจสอบแก้ไข)`);
    });

    list.forEach(item => {
        const op = String(item.Operation_Status || '').trim();
        if (op === 'ส่งกลับเพื่อปรับปรุง (โดยผจก.)') {
            addTask(item, 'returned', 1, '🔴', 'ถูกส่งกลับเพื่อปรับปรุง (โดยผจก.)', 'ถูกส่งกลับเพื่อปรับปรุง (โดยผจก.) กรุณาแก้ไขและส่งตรวจใหม่');
        }
        const endStr = formatDateForInput(item.End_Date);
        if (op !== 'ดำเนินงานเสร็จสิ้น' && !isInactiveOp(op) && endStr && endStr < todayIso) {
            const fy = getFiscalYear(item);
            const yrHint = (fy === '2571' && endStr.startsWith('2026-')) ? ' (อาจกรอกปีผิดเป็น 2026 แทน 2027)' : '';
            addTask(item, 'overdue', 3, '🟠', 'เลยกำหนดปิดงาน', `เลยกำหนดวันสิ้นสุด (${formatIsoToThaiShort(endStr)}) แล้วยังไม่ปิดงาน${yrHint}`);
        }
    });

    tasks.sort((a, b) => (a.priority - b.priority) || a.id.localeCompare(b.id));

    const coordMap = {};
    tasks.forEach(t => {
        if (!coordMap[t.coordName]) {
            coordMap[t.coordName] = { coordName: t.coordName, isSat: t.isSat, count: 0, tasks: [] };
        }
        coordMap[t.coordName].count++;
        coordMap[t.coordName].tasks.push(t);
    });
    const byCoordinator = Object.values(coordMap).sort((a, b) => (b.count - a.count) || a.coordName.localeCompare(b.coordName, 'th'));

    const signature = tasks.map(t => `${t.type}:${t.id}`).sort().join('|');
    return {
        tasks,
        byCoordinator,
        counts: {
            returned: tasks.filter(t => t.type === 'returned').length,
            dateError: tasks.filter(t => t.type === 'date_error').length,
            overdue: tasks.filter(t => t.type === 'overdue').length,
            total: tasks.length
        },
        signature
    };
}

function buildUrgentTasksLineText(urgentObj) {
    if (!urgentObj || !urgentObj.tasks || urgentObj.tasks.length === 0) return '';
    const lines = [
        `🚨 แจ้งเตือนรายการเร่งด่วนในระบบ SRTD (ทั้งหมด ${urgentObj.tasks.length} รายการ)`,
        `• ส่งกลับแก้ไข: ${urgentObj.counts.returned} | วันที่ผิดรูปแบบ: ${urgentObj.counts.dateError} | เลยกำหนดปิดงาน: ${urgentObj.counts.overdue}`,
        ``
    ];
    urgentObj.byCoordinator.forEach((c, idx) => {
        lines.push(`${idx + 1}. ${c.coordName} — ${c.count} รายการ`);
        c.tasks.forEach(t => {
            lines.push(`• ${t.id} ${t.subName} — ${t.reason}`);
        });
        lines.push('');
    });
    return lines.join('\n').trim();
}

function copyUrgentTasksLineSummary() {
    if (!isLoggedIn()) { openLoginModal(); return; }
    const dataset = isStaff() ? getAccessibleData(globalData) : globalData;
    const urgent = computeUrgentActionTasks(dataset);
    if (urgent.tasks.length === 0) {
        showToast('✅ ขณะนี้ไม่มีรายการเร่งด่วนระดับ 1 ในระบบแล้วครับ');
        return;
    }
    copyTextToClipboard(buildUrgentTasksLineText(urgent), `คัดลอกแจ้งเตือนงานด่วน ${urgent.tasks.length} รายการ (${urgent.byCoordinator.length} ผู้รับผิดชอบ) ส่ง LINE แล้ว`);
}

function renderUrgentAlertModal() {
    const titleEl = document.getElementById('urgentAlertModalTitle');
    const subEl = document.getElementById('urgentAlertModalSubtitle');
    const bodyEl = document.getElementById('urgentAlertModalBody');
    const lineBtn = document.getElementById('btnUrgentCopyLine');
    const ackBtn = document.getElementById('btnUrgentAckToday');
    if (!bodyEl || !isLoggedIn()) return false;

    const staffMode = isStaff();
    const dataset = staffMode ? getAccessibleData(globalData) : globalData;
    const urgent = computeUrgentActionTasks(dataset);
    lastUrgentModalAckSignature = urgent.signature;

    if (lineBtn) lineBtn.classList.toggle('hidden', staffMode || urgent.tasks.length === 0);
    if (ackBtn) ackBtn.classList.toggle('hidden', urgent.tasks.length === 0);

    if (titleEl) {
        titleEl.innerText = staffMode
            ? `🚨 แจ้งเตือนงานเร่งด่วนของคุณ (${urgent.tasks.length} รายการ)`
            : `🚨 รายการเร่งด่วนระดับ 1 ทั้งระบบ (${urgent.tasks.length} รายการ • ${urgent.byCoordinator.length} ผู้รับผิดชอบ)`;
    }
    if (subEl) {
        subEl.innerText = urgent.tasks.length > 0
            ? `ส่งกลับแก้ไข ${urgent.counts.returned} • วันที่ผิดรูปแบบ ${urgent.counts.dateError} • เลยกำหนดปิดงาน ${urgent.counts.overdue} (รวมทุกปีงบประมาณ)`
            : 'ไม่มีรายการเร่งด่วนค้างดำเนินการ';
    }

    if (urgent.tasks.length === 0) {
        bodyEl.innerHTML = `<div class="p-8 text-center bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-800 font-bold text-sm">
            🎉 ยอดเยี่ยม! ไม่มีรายการเร่งด่วนระดับ 1 (ส่งกลับ / วันที่ผิด / เลยกำหนด) ค้างอยู่ในระบบแล้ว
        </div>`;
        return false;
    }

    const renderTaskRow = (t) => {
        const safeId = escapeJsString(t.id);
        const canEditRow = canWriteAnyProject() && (!staffMode || canUserEditItem(globalData.find(d => String(d.ID || '').trim() === t.id)));
        const pillCls = t.type === 'returned'
            ? 'bg-rose-100 text-rose-800 border-rose-300'
            : t.type === 'date_error'
                ? 'bg-amber-100 text-amber-950 border-amber-400'
                : 'bg-orange-100 text-orange-800 border-orange-300';
        return `<div class="p-3 rounded-xl bg-white border border-gray-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div class="min-w-0 space-y-1">
                <div class="flex flex-wrap items-center gap-1.5">
                    <span class="font-mono font-bold text-xs text-blue-900">${escapeHtml(t.id)}</span>
                    <span class="px-2 py-0.5 rounded-full border text-[10px] font-bold ${pillCls}">${t.icon} ${escapeHtml(t.typeLabel)}</span>
                    <span class="text-xs font-bold text-gray-800">${escapeHtml(t.subName)}</span>
                </div>
                ${t.projectName ? `<div class="text-[11px] text-gray-500 truncate">${escapeHtml(t.projectName)}</div>` : ''}
                <div class="text-xs font-medium text-rose-700">${escapeHtml(t.reason)}</div>
            </div>
            <div class="flex items-center gap-1.5 shrink-0 self-end sm:self-center">
                ${canEditRow ? `<button type="button" onclick="closeUrgentAlertModal(false); openEditModal('${safeId}')" class="px-2.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-xs transition whitespace-nowrap">✏️ แก้ไขเลย →</button>` : ''}
                <button type="button" onclick="openProjectDetailModal('${safeId}')" class="px-2.5 py-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-800 border border-blue-200 text-xs font-bold transition whitespace-nowrap">📋 ดู</button>
            </div>
        </div>`;
    };

    if (staffMode) {
        bodyEl.innerHTML = urgent.tasks.map(renderTaskRow).join('');
    } else {
        bodyEl.innerHTML = urgent.byCoordinator.map(c => `<div class="bg-slate-50 border border-gray-200 rounded-xl overflow-hidden">
            <div class="px-4 py-2.5 bg-gradient-to-r from-rose-50 to-white border-b border-gray-200 flex flex-wrap items-center justify-between gap-2">
                <div class="font-bold text-sm text-blue-950">${c.isSat ? '🏢' : '👤'} ${escapeHtml(c.coordName)}</div>
                <span class="px-2.5 py-0.5 rounded-full bg-rose-100 text-rose-800 border border-rose-200 text-xs font-bold">${c.count} รายการ</span>
            </div>
            <div class="p-3 space-y-2">${c.tasks.map(renderTaskRow).join('')}</div>
        </div>`).join('');
    }
    return true;
}

function openUrgentAlertModal(isAuto = false) {
    if (!isLoggedIn()) return;
    renderUrgentAlertModal();
    const modal = document.getElementById('urgentAlertModal');
    const content = document.getElementById('urgentAlertModalContent');
    if (modal && content) {
        modal.classList.remove('hidden');
        setTimeout(() => content.classList.remove('scale-95', 'opacity-0'), 10);
    }
}

function closeUrgentAlertModal(ackToday = false) {
    if (ackToday && isLoggedIn() && lastUrgentModalAckSignature) {
        const ackKey = `${currentUser.username}|${getLocalTodayIso()}|${lastUrgentModalAckSignature}`;
        urgentPopupShownThisSessionKey = ackKey;
        try { localStorage.setItem(URGENT_POPUP_ACK_KEY, ackKey); } catch (e) {}
    }
    const modal = document.getElementById('urgentAlertModal');
    const content = document.getElementById('urgentAlertModalContent');
    if (!modal || modal.classList.contains('hidden')) return;
    if (content) content.classList.add('scale-95', 'opacity-0');
    setTimeout(() => modal.classList.add('hidden'), 200);
}

function maybeAutoShowStaffUrgentPopup() {
    if (!isLoggedIn() || !isStaff()) return false;
    if (!Array.isArray(globalData) || globalData.length === 0) return false;
    const urgent = computeUrgentActionTasks(getAccessibleData(globalData));
    if (urgent.tasks.length === 0) return false;

    const ackKey = `${currentUser.username}|${getLocalTodayIso()}|${urgent.signature}`;
    if (urgentPopupShownThisSessionKey === ackKey) return false;
    try {
        if (localStorage.getItem(URGENT_POPUP_ACK_KEY) === ackKey) return false;
    } catch (e) {}

    urgentPopupShownThisSessionKey = ackKey;
    openUrgentAlertModal(true);
    return true;
}

function handleAlertFilterClick(alertKey, title) {
    activeChartFilter = { type: 'alert', label: alertKey };
    const tlSel = document.getElementById('trainingLevelFilter');
    if (tlSel && alertKey === 'unassigned_tier') tlSel.value = 'unassigned';
    const btnClear = document.getElementById('btnClearChartFilter');
    btnClear.innerHTML = `❌ ยกเลิกตัวกรอง (${escapeHtml(title)})`;
    btnClear.classList.remove('hidden'); btnClear.classList.add('flex');
    applyTableSearch();
    document.getElementById('view-section-table').parentElement.scrollIntoView({ behavior: 'smooth' });
}

function openMissingRosterModal() {
    if (!isLoggedIn()) { openLoginModal(); return; }
    renderMissingRosterModal();
    const modal = document.getElementById('missingRosterModal');
    const content = document.getElementById('missingRosterModalContent');
    if (modal && content) {
        modal.classList.remove('hidden');
        setTimeout(() => content.classList.remove('scale-95', 'opacity-0'), 10);
    }
}

function closeMissingRosterModal() {
    const modal = document.getElementById('missingRosterModal');
    const content = document.getElementById('missingRosterModalContent');
    if (!modal || modal.classList.contains('hidden')) return;
    if (content) content.classList.add('scale-95', 'opacity-0');
    setTimeout(() => modal.classList.add('hidden'), 200);
}

function renderMissingRosterModal() {
    const sumEl = document.getElementById('missingRosterModalSummary');
    const bodyEl = document.getElementById('missingRosterModalBody');
    if (!bodyEl) return;

    if (typeof traineeCountsLoaded === 'undefined' || !traineeCountsLoaded) {
        if (sumEl) sumEl.innerText = '⏳ กำลังโหลดยอดรายชื่อจากฐานข้อมูล...';
        bodyEl.innerHTML = '<div class="p-6 text-center text-gray-500 text-sm">กำลังตรวจสอบรายการค้างลงรายชื่อ...</div>';
        return;
    }

    const cov = computeRosterCoverageAndMissing(currentFilteredData, traineeCountsMap);
    const yr = (document.getElementById('globalFilterYear') || {}).value || '';
    const yrLabel = yr ? `ปีงบประมาณ พ.ศ. ${yr}` : 'ทุกปีงบประมาณ';

    if (sumEl) {
        sumEl.innerText = `${yrLabel} • ลงรายชื่อแล้ว ${cov.filledCount}/${cov.eligibleCount} โครงการ (${cov.coveragePct}%) • ค้าง ${cov.missingItems.length} โครงการ (${cov.missingAssocCount} หน่วยงาน)`;
    }

    if (cov.missingItems.length === 0) {
        bodyEl.innerHTML = `<div class="p-8 text-center bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-800 font-bold text-sm">
            ✅ ยอดเยี่ยม! ทุกโครงการที่ดำเนินงานเสร็จสิ้นหรือมียอดผ่านอบรมในช่วงที่เลือก ลงรายชื่อครบ 100% แล้ว
        </div>`;
        return;
    }

    bodyEl.innerHTML = cov.byCoordinator.map(c => {
        const assocRows = c.assocs.map(a => {
            const safeAssoc = escapeJsString(a.assocName);
            const projChips = a.projects.map(p => {
                const safeId = escapeJsString(p.ID);
                const passedTxt = parseSafeNumber(p.Passed_People) > 0 ? ` (${parseSafeNumber(p.Passed_People)} คน)` : '';
                return `<button type="button" onclick="openProjectDetailModal('${safeId}')" title="${escapeHtml(p.Project_Name || p.Project_Activity || '')}" class="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white hover:bg-blue-50 text-blue-800 border border-blue-200 font-mono text-[11px] font-bold transition">${escapeHtml(p.ID)}${escapeHtml(passedTxt)}</button>`;
            }).join('');
            return `<div class="p-3 bg-white border border-gray-200 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div class="min-w-0 space-y-1.5">
                    <div class="font-bold text-xs sm:text-sm text-gray-800">${escapeHtml(a.assocName)} <span class="ml-1 px-2 py-0.5 rounded-full bg-rose-100 text-rose-700 text-[10px] font-bold">ค้าง ${a.projects.length} โครงการ</span></div>
                    <div class="flex flex-wrap gap-1.5">${projChips}</div>
                </div>
                <button type="button" onclick="jumpToMissingRosterAssoc('${safeAssoc}')" class="px-2.5 py-1.5 rounded-lg bg-teal-50 hover:bg-teal-600 text-teal-800 hover:text-white border border-teal-200 text-xs font-bold transition whitespace-nowrap self-start sm:self-center">กรองดูในตาราง →</button>
            </div>`;
        }).join('');

        return `<div class="bg-slate-50 border border-gray-200 rounded-xl overflow-hidden">
            <div class="px-4 py-2.5 bg-gradient-to-r from-slate-100 to-white border-b border-gray-200 flex flex-wrap items-center justify-between gap-2">
                <div class="font-bold text-sm text-blue-950">${c.isSat ? '🏢' : '👤'} ${escapeHtml(c.coordName)}</div>
                <span class="px-2.5 py-0.5 rounded-full bg-rose-100 text-rose-800 text-xs font-bold">ค้าง ${c.missingCount} โครงการ (${c.assocs.length} หน่วยงาน)</span>
            </div>
            <div class="p-3 space-y-2">${assocRows}</div>
        </div>`;
    }).join('');
}

function jumpToMissingRosterAssoc(assocName) {
    closeMissingRosterModal();
    switchTab('dashboard');
    const subSel = document.getElementById('subCategoryFilter');
    if (subSel) subSel.value = assocName || '';
    handleAlertFilterClick('missing_roster', `${assocName || 'ทั้งหมด'} • ยังไม่ลงรายชื่อ`);
}

function filterAllMissingRostersInTable() {
    closeMissingRosterModal();
    switchTab('dashboard');
    const subSel = document.getElementById('subCategoryFilter');
    if (subSel) subSel.value = '';
    handleAlertFilterClick('missing_roster', 'เสร็จสิ้น/มียอดผ่านแต่ยังไม่ลงรายชื่อ');
}

function copyMissingRosterLineSummary() {
    if (typeof traineeCountsLoaded === 'undefined' || !traineeCountsLoaded) {
        showToast('กำลังโหลดข้อมูลรายชื่อ กรุณารอสักครู่', true);
        return;
    }
    const yr = (document.getElementById('globalFilterYear') || {}).value || '';
    const yrLabel = yr ? `ปีงบประมาณ พ.ศ. ${yr}` : 'ทุกปีงบประมาณ';
    const cov = computeRosterCoverageAndMissing(currentFilteredData, traineeCountsMap);
    if (cov.missingItems.length === 0) {
        showToast('ทุกโครงการลงรายชื่อครบ 100% แล้ว');
        return;
    }
    const lines = [
        `👥 แจ้งเตือนโครงการที่เสร็จสิ้นแต่ยังไม่ลงรายชื่อผู้ผ่านอบรม (${yrLabel})`,
        `• ความครบถ้วน: ${cov.filledCount}/${cov.eligibleCount} โครงการ (${cov.coveragePct}%) | ค้าง ${cov.missingItems.length} โครงการ (${cov.missingAssocCount} หน่วยงาน)`,
        ``
    ];
    cov.byCoordinator.forEach((c, idx) => {
        const assocTxt = c.assocs.map(a => `${a.assocName} (${a.projects.map(p => p.ID).join(', ')})`).join('; ');
        lines.push(`${idx + 1}. ${c.coordName} [ค้าง ${c.missingCount}]: ${assocTxt}`);
    });
    copyTextToClipboard(lines.join('\n'), 'คัดลอกแจ้งเตือนค้างลงรายชื่อส่ง LINE แล้ว');
}

// ======================== Data Quality Guard (Phase 4 Step 1) ========================
let activeDataQualityTab = 'buddhist';

function computeDataQualityIssues(dataset) {
    const buddhistDates = [];
    const invertedDates = [];
    const fyMismatch = [];

    (Array.isArray(dataset) ? dataset : []).forEach(item => {
        const startIso = formatDateForInput(item.Start_Date);
        const endIso = formatDateForInput(item.End_Date);
        const startY = startIso ? parseInt(startIso.slice(0, 4), 10) : 0;
        const endY = endIso ? parseInt(endIso.slice(0, 4), 10) : 0;
        const isBuddhistStart = startY >= 2400 && startY <= 2700;
        const isBuddhistEnd = endY >= 2400 && endY <= 2700;

        if (isBuddhistStart || isBuddhistEnd) {
            buddhistDates.push({
                item,
                startIso: startIso || '-',
                endIso: endIso || '-',
                fixedStart: isBuddhistStart ? normalizeDateToAD(startIso) : (startIso || '-'),
                fixedEnd: isBuddhistEnd ? normalizeDateToAD(endIso) : (endIso || '-')
            });
        } else if (startIso && endIso && endIso < startIso) {
            invertedDates.push({ item, startIso, endIso });
        }

        if (startIso && !isBuddhistStart && typeof getFiscalYearFromProjectId === 'function' && typeof getThaiFiscalYearFromDateStr === 'function') {
            const idFy = getFiscalYearFromProjectId(item.ID);
            const dateFy = getThaiFiscalYearFromDateStr(startIso);
            if (idFy && dateFy && idFy !== dateFy) {
                fyMismatch.push({ item, startIso, idFy, dateFy });
            }
        }
    });

    return { buddhistDates, invertedDates, fyMismatch };
}

function openDataQualityModal(initialTab = 'buddhist') {
    if (!isLoggedIn()) { openLoginModal(); return; }
    activeDataQualityTab = ['buddhist', 'inverted', 'fyMismatch'].includes(initialTab) ? initialTab : 'buddhist';
    renderDataQualityModalBody();
    const modal = document.getElementById('dataQualityModal');
    const content = document.getElementById('dataQualityModalContent');
    if (!modal || !content) return;
    modal.classList.remove('hidden');
    setTimeout(() => content.classList.remove('scale-95', 'opacity-0'), 10);
}

function closeDataQualityModal() {
    const modal = document.getElementById('dataQualityModal');
    const content = document.getElementById('dataQualityModalContent');
    if (!modal || modal.classList.contains('hidden')) return;
    content.classList.add('scale-95', 'opacity-0');
    setTimeout(() => modal.classList.add('hidden'), 200);
}

function switchDataQualityTab(tabKey) {
    if (!['buddhist', 'inverted', 'fyMismatch'].includes(tabKey)) return;
    activeDataQualityTab = tabKey;
    renderDataQualityModalBody();
}

function renderDataQualityModalBody() {
    const scoped = getAccessibleData(globalData);
    const dq = computeDataQualityIssues(scoped);
    const cBud = document.getElementById('dqCountBuddhist');
    const cInv = document.getElementById('dqCountInverted');
    const cFy = document.getElementById('dqCountFy');
    if (cBud) cBud.innerText = dq.buddhistDates.length;
    if (cInv) cInv.innerText = dq.invertedDates.length;
    if (cFy) cFy.innerText = dq.fyMismatch.length;

    if (activeDataQualityTab === 'buddhist' && dq.buddhistDates.length === 0) {
        if (dq.invertedDates.length > 0) activeDataQualityTab = 'inverted';
        else if (dq.fyMismatch.length > 0) activeDataQualityTab = 'fyMismatch';
    }

    ['buddhist', 'inverted', 'fyMismatch'].forEach(k => {
        const btn = document.getElementById(`btn-dq-tab-${k}`);
        if (!btn) return;
        btn.className = k === activeDataQualityTab
            ? 'pb-2.5 px-2 border-b-2 border-amber-700 text-amber-900 font-bold text-xs sm:text-sm whitespace-nowrap transition'
            : 'pb-2.5 px-2 border-b-2 border-transparent text-gray-500 hover:text-amber-800 font-semibold text-xs sm:text-sm whitespace-nowrap transition';
    });

    const fixBar = document.getElementById('dqFixBuddhistBar');
    if (fixBar) {
        fixBar.classList.toggle('hidden', !(activeDataQualityTab === 'buddhist' && dq.buddhistDates.length > 0 && isAdmin()));
    }

    const body = document.getElementById('dataQualityModalBody');
    if (!body) return;

    const renderEmpty = msg => `<div class="bg-white border border-gray-200 rounded-xl p-8 text-center text-gray-500 font-medium">✅ ${msg}</div>`;

    if (activeDataQualityTab === 'buddhist') {
        if (dq.buddhistDates.length === 0) {
            body.innerHTML = renderEmpty('ไม่พบโครงการที่กรอกวันที่เป็นปี พ.ศ. ในขอบเขตข้อมูลของคุณ');
            return;
        }
        body.innerHTML = dq.buddhistDates.map((entry, idx) => {
            const it = entry.item;
            const safeId = escapeJsString(it.ID);
            const canEdit = canUserEditItem(it);
            return `<div class="bg-white border border-amber-200 rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div class="min-w-0 space-y-1">
                    <div class="flex items-center gap-2 flex-wrap">
                        <span class="text-xs font-bold text-gray-400">#${idx + 1}</span>
                        <span class="font-mono text-xs font-bold text-blue-800 bg-blue-50 px-2 py-0.5 rounded">${escapeHtml(it.ID)}</span>
                        ${getFiscalYearBadgeHtml(it)}
                        <span class="text-xs font-semibold text-gray-800 truncate">${escapeHtml(it.Sub_Category || it.Main_Category || '-')}</span>
                    </div>
                    <div class="text-xs text-gray-600">
                        เดิม: <span class="font-mono text-rose-700 font-bold">${escapeHtml(entry.startIso)} → ${escapeHtml(entry.endIso)}</span>
                        <span class="mx-1.5 text-gray-400">|</span>
                        แปลงเป็น ค.ศ.: <span class="font-mono text-emerald-700 font-bold">${escapeHtml(entry.fixedStart)} → ${escapeHtml(entry.fixedEnd)}</span>
                    </div>
                </div>
                <div class="flex items-center gap-1.5 shrink-0">
                    ${canEdit ? `<button type="button" onclick="closeDataQualityModal(); openEditModal('${safeId}');" class="px-2.5 py-1.5 bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 rounded-lg text-xs font-bold transition whitespace-nowrap">✏️ แก้ไข</button>` : ''}
                </div>
            </div>`;
        }).join('');
    } else if (activeDataQualityTab === 'inverted') {
        if (dq.invertedDates.length === 0) {
            body.innerHTML = renderEmpty('ไม่พบโครงการที่วันสิ้นสุดน้อยกว่าวันเริ่มต้น');
            return;
        }
        body.innerHTML = dq.invertedDates.map((entry, idx) => {
            const it = entry.item;
            const safeId = escapeJsString(it.ID);
            const canEdit = canUserEditItem(it);
            return `<div class="bg-white border border-rose-200 rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div class="min-w-0 space-y-1">
                    <div class="flex items-center gap-2 flex-wrap">
                        <span class="text-xs font-bold text-gray-400">#${idx + 1}</span>
                        <span class="font-mono text-xs font-bold text-blue-800 bg-blue-50 px-2 py-0.5 rounded">${escapeHtml(it.ID)}</span>
                        ${getFiscalYearBadgeHtml(it)}
                        <span class="text-xs font-semibold text-gray-800 truncate">${escapeHtml(it.Sub_Category || it.Main_Category || '-')}</span>
                    </div>
                    <div class="text-xs text-rose-700 font-semibold font-mono">
                        วันเริ่มต้น ${escapeHtml(entry.startIso)} &gt; วันสิ้นสุด ${escapeHtml(entry.endIso)}
                    </div>
                    ${it.Project_Name && it.Project_Name !== '-' ? `<div class="text-xs text-gray-500 truncate">${escapeHtml(it.Project_Name)}</div>` : ''}
                </div>
                <div class="flex items-center gap-1.5 shrink-0">
                    ${canEdit ? `<button type="button" onclick="closeDataQualityModal(); openEditModal('${safeId}');" class="px-3 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-lg text-xs font-bold transition whitespace-nowrap">✏️ แก้ไขวันที่</button>` : '<span class="text-xs text-gray-400">นอกสิทธิ์แก้ไข</span>'}
                </div>
            </div>`;
        }).join('');
    } else {
        if (dq.fyMismatch.length === 0) {
            body.innerHTML = renderEmpty('ทุกโครงการมีรหัสปีงบประมาณสอดคล้องกับวันเริ่มต้นอบรม');
            return;
        }
        body.innerHTML = dq.fyMismatch.map((entry, idx) => {
            const it = entry.item;
            const safeId = escapeJsString(it.ID);
            const canEdit = canUserEditItem(it);
            return `<div class="bg-white border border-blue-200 rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div class="min-w-0 space-y-1">
                    <div class="flex items-center gap-2 flex-wrap">
                        <span class="text-xs font-bold text-gray-400">#${idx + 1}</span>
                        <span class="font-mono text-xs font-bold text-blue-800 bg-blue-50 px-2 py-0.5 rounded">${escapeHtml(it.ID)}</span>
                        <span class="px-2 py-0.5 rounded bg-amber-100 text-amber-900 text-[11px] font-bold">รหัสปี ${escapeHtml(entry.idFy)} แต่วันเริ่มตกปีงบ ${escapeHtml(entry.dateFy)}</span>
                    </div>
                    <div class="text-xs text-gray-700 font-medium truncate">${escapeHtml(it.Sub_Category || it.Main_Category || '-')} • <span class="font-mono">เริ่ม ${escapeHtml(entry.startIso)}</span></div>
                </div>
                <div class="flex items-center gap-1.5 shrink-0">
                    ${canEdit ? `<button type="button" onclick="closeDataQualityModal(); openEditModal('${safeId}');" class="px-3 py-1.5 bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 rounded-lg text-xs font-bold transition whitespace-nowrap">✏️ ตรวจสอบ/แก้ไข</button>` : ''}
                </div>
            </div>`;
        }).join('');
    }
}

async function runFixBuddhistDatesFromUI() {
    if (!isAdmin()) { showToast('เฉพาะผู้ดูแลระบบ (ADMIN) เท่านั้น', true); return; }
    const dq = computeDataQualityIssues(globalData);
    if (dq.buddhistDates.length === 0) {
        showToast('ไม่พบวันที่ปี พ.ศ. ที่ต้องแปลงแล้ว');
        renderDataQualityModalBody();
        return;
    }
    if (!confirm(`ยืนยันแปลงวันที่ปี พ.ศ. → ค.ศ. ใน Google Sheet จำนวน ${dq.buddhistDates.length} โครงการหรือไม่?\n\n(ระบบจะบันทึก Audit Log ให้ครบถ้วน)`)) return;

    const btn = document.getElementById('btnRunFixBuddhistDates');
    const origText = btn ? btn.innerText : '';
    if (btn) { btn.disabled = true; btn.innerText = '⏳ กำลังแปลงวันที่ใน Google Sheet...'; }

    try {
        const res = await fetchWithRetry(SCRIPT_URL, {
            method: 'POST',
            body: JSON.stringify({ action: 'fixBuddhistEraDates', token: authToken }),
            headers: { 'Content-Type': 'text/plain;charset=utf-8' }
        }, 4, 1500, btn);

        if (handleUnauthorizedResponse(res)) return;
        if (res && res.status === 'success') {
            await loadData(3, true, false, false);
            renderDataQualityModalBody();
            showToast(res.message || 'แปลงวันที่ปี พ.ศ. → ค.ศ. สำเร็จแล้ว');
        } else {
            alert((res && res.message) || 'แปลงวันที่ไม่สำเร็จ');
        }
    } catch (err) {
        console.error('runFixBuddhistDatesFromUI error:', err);
        alert('เชื่อมต่อเซิร์ฟเวอร์ไม่สำเร็จ กรุณาลองใหม่อีกครั้ง');
    } finally {
        if (btn) { btn.disabled = false; btn.innerText = origText; }
    }
}

function sortTableBy(key) {
    if (tableSort.key === key) {
        tableSort.dir = tableSort.dir === 'asc' ? 'desc' : 'asc';
    } else {
        tableSort.key = key;
        tableSort.dir = (key === 'Approved_Budget' || key === 'Target_People') ? 'desc' : 'asc';
    }
    updateSortIndicators();
    applyTableSearch();
}

function updateSortIndicators() {
    ['ID', 'Sub_Category', 'Start_Date', 'Target_People', 'Approved_Budget'].forEach(k => {
        const el = document.getElementById(`sort-ind-${k}`);
        if (!el) return;
        if (tableSort.key === k) {
            el.innerText = tableSort.dir === 'asc' ? '▲' : '▼';
            el.className = 'text-blue-700 font-bold ml-0.5';
        } else {
            el.innerText = '↕';
            el.className = 'text-gray-400 ml-0.5';
        }
    });
}

function copyTextToClipboard(text, successMsg) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(() => showToast(successMsg)).catch(() => fallbackCopyText(text, successMsg));
    } else {
        fallbackCopyText(text, successMsg);
    }
}

function fallbackCopyText(text, successMsg) {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try {
        document.execCommand('copy');
        showToast(successMsg);
    } catch (e) {
        showToast('ไม่สามารถคัดลอกอัตโนมัติได้', true);
    }
    document.body.removeChild(ta);
}

function copyShareableFilterUrl() {
    const url = new URL(window.location.href.split('?')[0]);
    const year = (document.getElementById('globalFilterYear') || {}).value || '';
    const cat = (document.getElementById('globalFilterCategory') || {}).value || '';
    const coord = (document.getElementById('globalFilterCoordinator') || {}).value || '';
    const assoc = (document.getElementById('subCategoryFilter') || {}).value || '';
    if (year) url.searchParams.set('year', year);
    if (cat) url.searchParams.set('category', cat);
    if (coord) url.searchParams.set('coord', coord);
    if (assoc) url.searchParams.set('assoc', assoc);
    copyTextToClipboard(url.toString(), 'คัดลอกลิงก์มุมมองปัจจุบันแล้ว');
}

function applyUrlParamsOnInit() {
    const params = new URLSearchParams(window.location.search);
    if (![...params.keys()].length) return;
    const yr = params.get('year');
    const cat = params.get('category');
    const coord = params.get('coord');
    const assoc = params.get('assoc');
    const projId = params.get('id');

    let changed = false;
    const yearEl = document.getElementById('globalFilterYear');
    if (yr && yearEl && Array.from(yearEl.options).some(o => o.value === yr)) {
        yearEl.value = yr; changed = true;
    }
    const catEl = document.getElementById('globalFilterCategory');
    if (cat && catEl && Array.from(catEl.options).some(o => o.value === cat && !o.disabled)) {
        catEl.value = cat; changed = true;
    }
    const coordEl = document.getElementById('globalFilterCoordinator');
    if (coord && coordEl && !coordEl.classList.contains('hidden') && (coord === UNASSIGNED_COORD_KEY || Object.prototype.hasOwnProperty.call(COORDINATORS_MAP, coord))) {
        coordEl.value = coord; changed = true;
    }
    if (changed) applyGlobalFilter();

    if (assoc) {
        const hasOpt = subCategoryOptionsData.some(o => o.name === assoc);
        if (hasOpt) selectSubCategoryOption(assoc);
    }
    if (projId) {
        const exists = getAccessibleData(globalData).some(i => String(i.ID || '').trim() === projId.trim());
        if (exists) openProjectDetailModal(projId.trim());
    }
}

function openProjectDetailModal(projectId) {
    const item = getAccessibleData(globalData).find(d => String(d.ID || '').trim() === String(projectId || '').trim());
    if (!item) { showToast('ไม่พบข้อมูลโครงการหรืออยู่นอกขอบเขตสิทธิ์', true); return; }

    const modal = document.getElementById('projectDetailModal');
    const headerMeta = document.getElementById('detailModalHeaderMeta');
    const body = document.getElementById('projectDetailModalBody');
    const btnEdit = document.getElementById('btnDetailEdit');
    const btnDup = document.getElementById('btnDetailDuplicate');
    const btnTrainees = document.getElementById('btnDetailTrainees');
    const btnCopy = document.getElementById('btnCopyDetailLink');

    const isAssoc = (item.Main_Category || '').includes('สมาคมกีฬา');
    const coordName = isAssoc ? getCoordinatorForAssociation(item.Sub_Category) : '-';
    const app = parseSafeNumber(item.Approved_Budget);
    const used = parseSafeNumber(item.Used_Budget);
    const rem = app - used;
    const budPct = app > 0 ? ((used / app) * 100).toFixed(1) : '0.0';
    const target = parseSafeNumber(item.Target_People);
    const passed = parseSafeNumber(item.Passed_People);
    const pplPct = target > 0 ? ((passed / target) * 100).toFixed(1) : '0.0';
    const effTrain = getEffectiveTrainingLevel(item);
    const projLevel = normalizeProjectLevel(item.Project_Level) || '-';
    const safeId = escapeJsString(item.ID);

    if (headerMeta) headerMeta.innerText = `รหัส ID: ${item.ID || '-'}`;
    if (body) {
        body.innerHTML = `
            <div class="flex flex-wrap gap-1.5 items-center">
                ${getFiscalYearBadgeHtml(item)}
                ${getProjectLevelBadgeHtml(item)}
                ${getTrainingLevelBadgeHtml(item)}
                <span class="px-2 py-0.5 rounded-full text-xs font-semibold ${getOperationBadgeClass(item.Operation_Status)}">${escapeHtml(item.Operation_Status || '-')}</span>
                <span class="px-2 py-0.5 rounded-full text-xs font-semibold ${getPaymentBadgeClass(item.Payment_Status)}">${escapeHtml(item.Payment_Status || '-')}</span>
            </div>
            <div class="bg-blue-50/70 border border-blue-100 rounded-xl p-4 space-y-1.5">
                <div class="text-xs text-blue-700 font-semibold">${escapeHtml(item.Main_Category || '-')}</div>
                <div class="text-base font-bold text-blue-950">${escapeHtml(item.Sub_Category || '-')}</div>
                ${isAssoc && isLoggedIn() ? `<div class="text-xs text-gray-600">👤 ผู้ประสานงานกองฯ: <b>${escapeHtml(coordName)}</b></div>` : ''}
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs sm:text-sm">
                <div class="p-3 rounded-lg bg-gray-50 border border-gray-100"><div class="text-xs text-gray-400">ระดับโครงการ / หลักสูตร</div><div class="font-semibold text-gray-800 mt-0.5">${escapeHtml(projLevel)} • ${escapeHtml(getTrainingLevelDisplayLabel(effTrain.level))}</div></div>
                <div class="p-3 rounded-lg bg-gray-50 border border-gray-100"><div class="text-xs text-gray-400">กิจกรรม</div><div class="font-semibold text-gray-800 mt-0.5">${escapeHtml(item.Project_Activity || '-')}</div></div>
                <div class="p-3 rounded-lg bg-gray-50 border border-gray-100 sm:col-span-2"><div class="text-xs text-gray-400">ชื่อรายการโครงการย่อย</div><div class="font-semibold text-gray-800 mt-0.5">${escapeHtml(item.Project_Name || '-')}</div></div>
                <div class="p-3 rounded-lg bg-gray-50 border border-gray-100"><div class="text-xs text-gray-400">📍 สถานที่จัดอบรม</div><div class="font-semibold text-gray-800 mt-0.5">${escapeHtml(item.Location || '-')}</div></div>
                <div class="p-3 rounded-lg bg-gray-50 border border-gray-100"><div class="text-xs text-gray-400">📅 ระยะเวลาดำเนินงาน</div><div class="font-semibold text-gray-800 mt-0.5">${escapeHtml(formatIsoToThaiShort(item.Start_Date))} ถึง ${escapeHtml(formatIsoToThaiShort(item.End_Date))}</div></div>
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div class="p-3.5 rounded-xl bg-emerald-50/70 border border-emerald-200">
                    <div class="text-xs text-emerald-800 font-bold">👥 ผู้ผ่านการอบรม / เป้าหมาย (${pplPct}%)</div>
                    <div class="text-xl font-bold text-emerald-700 mt-1">${passed.toLocaleString()} <span class="text-sm font-normal text-gray-500">/ ${target.toLocaleString()} คน</span></div>
                </div>
                <div class="p-3.5 rounded-xl bg-blue-50/70 border border-blue-200 space-y-0.5 text-xs">
                    <div class="text-blue-900 font-bold mb-1">💰 งบประมาณ (เบิกจ่าย ${budPct}%)</div>
                    <div class="flex justify-between"><span>อนุมัติ:</span><b>${app.toLocaleString()} ฿</b></div>
                    <div class="flex justify-between"><span>ใช้จริง:</span><b class="text-orange-600">${used.toLocaleString()} ฿</b></div>
                    <div class="flex justify-between border-t border-blue-200 pt-1"><span>คงเหลือ:</span><b class="${rem < 0 ? 'text-red-600' : 'text-blue-700'}">${rem.toLocaleString()} ฿</b></div>
                </div>
            </div>
            <div class="flex flex-wrap justify-between items-center text-xs text-gray-500 border-t border-gray-100 pt-2 gap-2">
                <div>🕒 อัปเดตล่าสุด: <b>${escapeHtml(item.Last_Updated || '-')}</b> ${isAdmin() && item.Updated_By ? `• โดย <b>${escapeHtml(item.Updated_By)}</b>` : ''}</div>
                ${item.Evidence_File ? `<a href="${escapeHtml(item.Evidence_File)}" target="_blank" rel="noopener noreferrer" class="text-blue-700 font-bold hover:underline">📄 เปิดไฟล์หลักฐานเดิม ↗</a>` : ''}
            </div>
        `;
    }

    const canEditDetail = canUserEditItem(item);
    if (btnTrainees) {
        const loggedIn = isLoggedIn();
        const tCntObj = (typeof traineeCountsMap !== 'undefined' && traineeCountsMap) ? traineeCountsMap[item.ID] : null;
        btnTrainees.classList.toggle('hidden', !loggedIn);
        btnTrainees.innerText = `👥 รายชื่อผู้ผ่านอบรม${tCntObj && tCntObj.total > 0 ? ` (${tCntObj.total})` : ''}`;
        btnTrainees.onclick = () => { closeProjectDetailModal(); openTraineesModal(item.ID); };
    }
    if (btnDup) {
        btnDup.classList.toggle('hidden', !canEditDetail);
        btnDup.onclick = () => { closeProjectDetailModal(); duplicateProject(item.ID); };
    }
    if (btnEdit) {
        btnEdit.classList.toggle('hidden', !canEditDetail);
        btnEdit.onclick = () => { closeProjectDetailModal(); openEditModal(item.ID); };
    }
    if (btnCopy) {
        btnCopy.onclick = () => {
            const u = new URL(window.location.href.split('?')[0]);
            u.searchParams.set('id', item.ID);
            copyTextToClipboard(u.toString(), `คัดลอกลิงก์โครงการ ${item.ID} แล้ว`);
        };
    }

    modal.classList.remove('hidden');
    setTimeout(() => {
        document.getElementById('projectDetailModalContent').classList.remove('scale-95', 'opacity-0');
    }, 10);
}

function closeProjectDetailModal() {
    const modal = document.getElementById('projectDetailModal');
    if (!modal || modal.classList.contains('hidden')) return;
    document.getElementById('projectDetailModalContent').classList.add('scale-95', 'opacity-0');
    setTimeout(() => modal.classList.add('hidden'), 200);
}

function openInactiveAssocsModal() {
    const modal = document.getElementById('inactiveAssocsModal');
    const sub = document.getElementById('inactiveAssocsSubtitle');
    const searchEl = document.getElementById('inactiveAssocsSearch');
    if (searchEl) searchEl.value = '';
    const ctx = getInactiveAssociationsContext();
    const yr = ctx.fiscalYear;
    const nbCnt = ctx.noBudgetAssociations ? ctx.noBudgetAssociations.length : 0;
    if (sub) {
        sub.innerText = `${yr ? 'ปีงบประมาณ พ.ศ. ' + yr : 'ทุกปีงบประมาณ'} • รอรายงาน/ยังไม่กรอก ${ctx.inactiveAssociations.length} สมาคม${nbCnt > 0 ? ` • ไม่ได้รับงบ ${nbCnt} สมาคม` : ''} (จาก ${ctx.scopedAssociations.length} สมาคม)`;
    }
    renderInactiveAssocsList();
    modal.classList.remove('hidden');
    setTimeout(() => {
        document.getElementById('inactiveAssocsModalContent').classList.remove('scale-95', 'opacity-0');
    }, 10);
}

function closeInactiveAssocsModal() {
    const modal = document.getElementById('inactiveAssocsModal');
    if (!modal || modal.classList.contains('hidden')) return;
    document.getElementById('inactiveAssocsModalContent').classList.add('scale-95', 'opacity-0');
    setTimeout(() => modal.classList.add('hidden'), 200);
}

function renderInactiveAssocsList() {
    const body = document.getElementById('inactiveAssocsListBody');
    if (!body) return;
    const q = String((document.getElementById('inactiveAssocsSearch') || {}).value || '').trim().toLowerCase();
    const ctx = getInactiveAssociationsContext();
    const targetYr = getTargetFiscalYearForNoBudget();
    const matchFilter = (name) => {
        if (!q) return true;
        const coord = getCoordinatorForAssociation(name);
        return name.toLowerCase().includes(q) || coord.toLowerCase().includes(q);
    };

    const filteredInactive = ctx.inactiveAssociations.filter(matchFilter);
    const filteredNoBudget = (ctx.noBudgetAssociations || []).filter(item => matchFilter(item.name));

    if (filteredInactive.length === 0 && filteredNoBudget.length === 0) {
        const emptyMsg = (ctx.inactiveAssociations.length === 0 && (!ctx.noBudgetAssociations || ctx.noBudgetAssociations.length === 0))
            ? '🎉 ทุกสมาคมในขอบเขตนี้มีโครงการเรียบร้อยแล้ว!'
            : (ctx.inactiveAssociations.length === 0 ? '✅ ทุกสมาคมที่เหลือยืนยันไม่ได้รับงบเรียบร้อยแล้ว (ไม่มีรายการค้าง)' : 'ไม่พบสมาคมที่ตรงกับคำค้นหา');
        body.innerHTML = `<div class="p-6 text-center text-gray-500">${emptyMsg}</div>`;
        return;
    }

    const canEditAssoc = (name) => canWriteAnyProject() && (isAdmin() || (Array.isArray(currentUser?.allowedAssociations) && currentUser.allowedAssociations.includes(name)));
    const chunks = [];

    if (filteredInactive.length > 0) {
        if (filteredNoBudget.length > 0) {
            chunks.push(`<div class="text-xs font-extrabold text-rose-800 px-1 pt-1">🔴 ยังไม่มีโครงการ / รอยืนยัน (${filteredInactive.length} สมาคม)</div>`);
        }
        chunks.push(filteredInactive.map((name, idx) => {
            const coord = getCoordinatorForAssociation(name);
            const canAdd = canEditAssoc(name);
            const safeName = escapeJsString(name);
            const safeYr = escapeJsString(targetYr);
            const actionBtns = canAdd
                ? `<div class="flex flex-wrap items-center gap-1.5 shrink-0">
                    <button type="button" onclick="confirmSetAssociationNoBudget('${safeName}', '${safeYr}');" class="px-2.5 py-1.5 bg-slate-100 hover:bg-slate-700 text-slate-700 hover:text-white border border-slate-300 rounded-lg text-xs font-bold transition whitespace-nowrap">🚫 ไม่ได้รับงบปี ${escapeHtml(targetYr)}</button>
                    <button type="button" onclick="closeInactiveAssocsModal(); openQuickFormForAssociation('${safeName}');" class="px-3 py-1.5 bg-indigo-50 hover:bg-indigo-600 text-indigo-700 hover:text-white border border-indigo-200 rounded-lg text-xs font-bold transition whitespace-nowrap">+ บันทึกโครงการ</button>
                   </div>`
                : '';
            return `<div class="p-3 rounded-xl border border-gray-200 hover:border-indigo-300 bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                    <div class="font-semibold text-gray-800">${idx + 1}. ${escapeHtml(name)}</div>
                    <div class="text-xs text-gray-500 mt-0.5">👤 ผู้ประสานงาน: ${escapeHtml(coord)}</div>
                </div>
                ${actionBtns}
            </div>`;
        }).join(''));
    }

    if (filteredNoBudget.length > 0) {
        chunks.push(`<div class="text-xs font-extrabold text-slate-700 px-1 pt-2">🚫 ยืนยันไม่ได้รับงบในปี ${escapeHtml(ctx.fiscalYear || targetYr)} แล้ว (${filteredNoBudget.length} สมาคม)</div>`);
        chunks.push(filteredNoBudget.map((item, idx) => {
            const coord = getCoordinatorForAssociation(item.name);
            const canUndo = canEditAssoc(item.name);
            const safeName = escapeJsString(item.name);
            const safeYr = escapeJsString(ctx.fiscalYear || targetYr);
            return `<div class="p-3 rounded-xl border border-slate-200 bg-slate-50/80 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                    <div class="font-semibold text-slate-700">${idx + 1}. ${escapeHtml(item.name)} <span class="ml-1 px-2 py-0.5 rounded-full bg-slate-200 text-slate-700 text-[10px] font-bold">🚫 ${escapeHtml(item.reason)}</span></div>
                    <div class="text-xs text-gray-500 mt-0.5">👤 ผู้ประสานงาน: ${escapeHtml(coord)}</div>
                </div>
                ${canUndo ? `<button type="button" onclick="confirmClearAssociationNoBudget('${safeName}', '${safeYr}');" class="px-2.5 py-1.5 bg-white hover:bg-rose-50 text-gray-600 hover:text-rose-700 border border-gray-300 rounded-lg text-xs font-bold transition whitespace-nowrap self-start sm:self-center">↩️ ยกเลิกสถานะ</button>` : ''}
            </div>`;
        }).join(''));
    }

    body.innerHTML = chunks.join('');
}

async function confirmSetAssociationNoBudget(assocName, fiscalYear) {
    if (!isLoggedIn()) { openLoginModal(); return; }
    const yr = String(fiscalYear || getTargetFiscalYearForNoBudget()).trim();
    const clean = String(assocName || '').trim();
    if (!clean || !yr) return;
    const reason = prompt(`ยืนยันว่า "${clean}" ไม่ได้รับการสนับสนุนงบประมาณในปีงบ ${yr}?\n(ระบุเหตุผลสั้นๆ หรือกด ตกลง เพื่อใช้ค่าเริ่มต้น — จะไม่นับว่าผู้รับผิดชอบกรอกข้อมูลไม่ครบ)`, 'ไม่ได้รับการสนับสนุนงบประมาณ');
    if (reason === null) return;

    try {
        const res = await postApiAction({
            action: 'setAssociationYearStatus',
            token: authToken,
            fiscalYear: yr,
            association: clean,
            status: 'no_budget',
            reason: reason.trim() || 'ไม่ได้รับการสนับสนุนงบประมาณ'
        }, 2);
        if (handleUnauthorizedResponse(res)) return;
        if (res && res.status === 'success') {
            if (res.assocYearStatuses) applyAssocYearStatuses(res.assocYearStatuses);
            if (typeof saveCachedProjectsData === 'function' && Array.isArray(globalData)) saveCachedProjectsData(globalData);
            applyGlobalFilter();
            const modal = document.getElementById('inactiveAssocsModal');
            if (modal && !modal.classList.contains('hidden')) openInactiveAssocsModal();
            showToast(res.message || `บันทึกสถานะไม่ได้รับงบปี ${yr} แล้ว`);
        } else {
            alert((res && res.message) || 'ไม่สามารถบันทึกสถานะได้');
        }
    } catch (e) {
        alert('เชื่อมต่อเซิร์ฟเวอร์ไม่สำเร็จ กรุณาลองใหม่');
    }
}

async function confirmClearAssociationNoBudget(assocName, fiscalYear) {
    if (!isLoggedIn()) { openLoginModal(); return; }
    const yr = String(fiscalYear || getTargetFiscalYearForNoBudget()).trim();
    const clean = String(assocName || '').trim();
    if (!clean || !yr) return;
    if (!confirm(`ต้องการยกเลิกสถานะ "ไม่ได้รับงบปี ${yr}" ของ "${clean}" เพื่อกลับมาติดตามข้อมูลตามปกติใช่หรือไม่?`)) return;

    try {
        const res = await postApiAction({
            action: 'setAssociationYearStatus',
            token: authToken,
            fiscalYear: yr,
            association: clean,
            status: 'clear',
            reason: ''
        }, 2);
        if (handleUnauthorizedResponse(res)) return;
        if (res && res.status === 'success') {
            if (res.assocYearStatuses) applyAssocYearStatuses(res.assocYearStatuses);
            if (typeof saveCachedProjectsData === 'function' && Array.isArray(globalData)) saveCachedProjectsData(globalData);
            applyGlobalFilter();
            const modal = document.getElementById('inactiveAssocsModal');
            if (modal && !modal.classList.contains('hidden')) openInactiveAssocsModal();
            showToast(res.message || `ยกเลิกสถานะไม่ได้รับงบปี ${yr} แล้ว`);
        } else {
            alert((res && res.message) || 'ไม่สามารถยกเลิกสถานะได้');
        }
    } catch (e) {
        alert('เชื่อมต่อเซิร์ฟเวอร์ไม่สำเร็จ กรุณาลองใหม่');
    }
}

function copyInactiveAssocsList() {
    const ctx = getInactiveAssociationsContext();
    if (ctx.inactiveAssociations.length === 0) {
        showToast('ไม่มีสมาคมที่ยังไม่มีโครงการให้คัดลอก');
        return;
    }
    const lines = ctx.inactiveAssociations.map((name, idx) => `${idx + 1}. ${name} (${getCoordinatorForAssociation(name)})`);
    copyTextToClipboard(lines.join('\n'), `คัดลอกรายชื่อ ${ctx.inactiveAssociations.length} สมาคมแล้ว`);
}

// ======================== Executive 9-Coordinator Tracker Tab ========================
const trackerExpandedSet = new Set();

function computeCoordinatorTrackerStats() {
    const todayIso = getLocalTodayIso();
    const yearData = getYearFilteredData(globalData).filter(i => (i.Main_Category || '').includes('สมาคมกีฬา'));
    const canCheckRoster = typeof traineeCountsLoaded !== 'undefined' && traineeCountsLoaded;
    const countsRef = (typeof traineeCountsMap !== 'undefined' && traineeCountsMap) ? traineeCountsMap : {};
    const byAssoc = {};
    yearData.forEach(item => {
        const sub = String(item.Sub_Category || '').trim();
        if (!sub || sub === '-') return;
        if (!byAssoc[sub]) {
            byAssoc[sub] = {
                items: [],
                budget: 0,
                usedBudget: 0,
                target: 0,
                passed: 0,
                overdueCount: 0,
                unassignedCount: 0,
                returnedCount: 0,
                missingRosterCount: 0,
                latestUpdated: ''
            };
        }
        const bucket = byAssoc[sub];
        bucket.items.push(item);
        const op = String(item.Operation_Status || '').trim();
        const isNotSub = isNotSubmittedOp(op);
        const isInactive = op === 'ยกเลิก' || isNotSub;
        const endStr = formatDateForInput(item.End_Date);
        if (!isNotSub) {
            bucket.budget += parseSafeNumber(item.Approved_Budget);
            bucket.usedBudget += parseSafeNumber(item.Used_Budget);
        }
        if (!isInactive) {
            bucket.target += parseSafeNumber(item.Target_People);
            bucket.passed += parseSafeNumber(item.Passed_People);
            if (getEffectiveTrainingLevel(item).level === 'unassigned') bucket.unassignedCount++;
            if (op !== 'ดำเนินงานเสร็จสิ้น' && endStr && endStr < todayIso) bucket.overdueCount++;
            if (canCheckRoster && isProjectMissingRoster(item, countsRef)) bucket.missingRosterCount++;
        }
        if (op === 'ส่งกลับเพื่อปรับปรุง (โดยผจก.)') bucket.returnedCount++;
        const upd = String(item.Last_Updated || '').trim();
        if (upd && upd > bucket.latestUpdated) bucket.latestUpdated = upd;
    });

    function buildCoordGroup(coordName, assocs, idx, isUnassignedGroup = false) {
        const yr = String((document.getElementById('globalFilterYear') || {}).value || '').trim();
        let filledCount = 0;
        let noBudgetCount = 0;
        let missingCount = 0;
        let totalProjects = 0;
        let totalBudget = 0;
        let overdueCount = 0;
        let unassignedCount = 0;
        let returnedCount = 0;
        let missingRosterCount = 0;
        let latestUpdated = '';

        const assocDetails = assocs.map(assocName => {
            const b = byAssoc[assocName];
            const count = b ? b.items.length : 0;
            let noBudgetInfo = null;
            if (count > 0) {
                filledCount++;
                totalProjects += count;
                totalBudget += b.budget;
                overdueCount += b.overdueCount;
                unassignedCount += b.unassignedCount;
                returnedCount += b.returnedCount;
                missingRosterCount += b.missingRosterCount;
                if (b.latestUpdated && b.latestUpdated > latestUpdated) latestUpdated = b.latestUpdated;
            } else {
                noBudgetInfo = yr ? getAssocNoBudgetInfo(assocName, yr) : null;
                if (noBudgetInfo) noBudgetCount++;
                else missingCount++;
            }
            return {
                name: assocName,
                count: count,
                noBudgetInfo: noBudgetInfo,
                budget: b ? b.budget : 0,
                usedBudget: b ? b.usedBudget : 0,
                target: b ? b.target : 0,
                passed: b ? b.passed : 0,
                overdueCount: b ? b.overdueCount : 0,
                unassignedCount: b ? b.unassignedCount : 0,
                returnedCount: b ? b.returnedCount : 0,
                missingRosterCount: b ? b.missingRosterCount : 0,
                latestUpdated: b ? b.latestUpdated : ''
            };
        });

        const totalAssocs = assocs.length;
        const pct = totalAssocs > 0 ? Math.round(((filledCount + noBudgetCount) / totalAssocs) * 100) : 0;
        return {
            idx,
            isUnassignedGroup,
            name: coordName,
            totalAssocs,
            filledCount,
            noBudgetCount,
            missingCount,
            pct,
            totalProjects,
            totalBudget,
            overdueCount,
            unassignedCount,
            returnedCount,
            missingRosterCount,
            latestUpdated,
            assocDetails
        };
    }

    const coordKeys = Object.keys(COORDINATORS_MAP);
    const coords = coordKeys.map((coordName, idx) =>
        buildCoordGroup(coordName, COORDINATORS_MAP[coordName] || [], idx, false)
    );
    const unassignedAssocs = getUnassignedAssociations();
    if (unassignedAssocs.length > 0) {
        coords.push(buildCoordGroup('ยังไม่ระบุผู้ประสานงาน (รอจัดสรร)', unassignedAssocs, coordKeys.length, true));
    }

    const unassignedCoordObj = coords.find(c => c.isUnassignedGroup);
    const totals = {
        totalAssocs: coords.reduce((s, c) => s + c.totalAssocs, 0),
        filledAssocs: coords.reduce((s, c) => s + c.filledCount, 0),
        noBudgetAssocs: coords.reduce((s, c) => s + c.noBudgetCount, 0),
        missingAssocs: coords.reduce((s, c) => s + c.missingCount, 0),
        coordsWithMissing: coords.filter(c => !c.isUnassignedGroup && c.missingCount > 0).length,
        unassignedMissing: unassignedCoordObj ? unassignedCoordObj.missingCount : 0,
        totalProjects: coords.reduce((s, c) => s + c.totalProjects, 0),
        totalBudget: coords.reduce((s, c) => s + c.totalBudget, 0),
        overdueCount: coords.reduce((s, c) => s + c.overdueCount, 0),
        unassignedCount: coords.reduce((s, c) => s + c.unassignedCount, 0),
        returnedCount: coords.reduce((s, c) => s + c.returnedCount, 0),
        missingRosterCount: coords.reduce((s, c) => s + c.missingRosterCount, 0)
    };

    return { coords, totals };
}

function setTrackerFiscalYear(yearVal) {
    const yrEl = document.getElementById('globalFilterYear');
    if (yrEl) yrEl.value = yearVal || '';
    applyGlobalFilter();
}

function renderQuickYearPills(containerId, countMap = null, suffixBuilder = null) {
    const container = document.getElementById(containerId);
    if (!container) return;
    const currentYear = (document.getElementById('globalFilterYear') || {}).value || '';
    const pillItems = [{ val: '', label: 'รวมทุกปี' }].concat(
        SUPPORTED_FISCAL_YEARS.map(yr => ({ val: yr, label: `ปี ${yr}` }))
    );
    container.innerHTML = pillItems.map(p => {
        const isActive = currentYear === p.val;
        const cls = isActive
            ? 'bg-indigo-700 text-white shadow-sm border border-indigo-700'
            : 'bg-white hover:bg-indigo-100 text-indigo-900 border border-indigo-200';
        const countCls = isActive ? 'text-yellow-300' : 'text-indigo-600';
        const suffix = suffixBuilder ? suffixBuilder(p, countMap, countCls) : (countMap && countMap[p.val] !== undefined ? ` <span class="${countCls}">(${countMap[p.val]})</span>` : '');
        return `<button type="button" onclick="setTrackerFiscalYear('${escapeJsString(p.val)}')" class="px-3 py-1.5 rounded-lg text-xs font-bold transition whitespace-nowrap ${cls}">
            ${escapeHtml(p.label)}${suffix}
        </button>`;
    }).join('');
}

function renderTrackerYearPills() {
    const officialSet = new Set(associations);
    const totalAssocs = officialSet.size;
    const yearCoverage = { '': new Set() };
    SUPPORTED_FISCAL_YEARS.forEach(yr => { yearCoverage[yr] = new Set(); });

    (Array.isArray(globalData) ? globalData : []).forEach(item => {
        if (!(item.Main_Category || '').includes('สมาคมกีฬา')) return;
        const sub = String(item.Sub_Category || '').trim();
        if (!officialSet.has(sub)) return;
        yearCoverage[''].add(sub);
        const fy = getFiscalYear(item);
        if (yearCoverage[fy]) yearCoverage[fy].add(sub);
    });

    renderQuickYearPills('trackerYearPills', yearCoverage, (p, map, countCls) => {
        const filled = map[p.val] ? map[p.val].size : 0;
        return ` <span class="${countCls}">(${filled}/${totalAssocs})</span>`;
    });
}

function renderCoordinatorTracker() {
    const listEl = document.getElementById('trackerCoordinatorList');
    if (!listEl || !canViewTracker()) return;

    renderTrackerYearPills();
    const yr = document.getElementById('globalFilterYear').value;
    const yrLabel = yr ? `ปีงบประมาณ พ.ศ. ${yr}` : 'ทุกปีงบประมาณ';
    const yrEl = document.getElementById('trackerYearLabel');
    if (yrEl) yrEl.innerText = yrLabel;

    const { coords, totals } = computeCoordinatorTrackerStats();
    const covPct = totals.totalAssocs > 0 ? ((totals.filledAssocs / totals.totalAssocs) * 100).toFixed(1) : '0.0';

    const subTotalEl = document.getElementById('trackerTotalAssocSubtitle');
    if (subTotalEl) subTotalEl.innerText = String(totals.totalAssocs);
    const modeAllOpt = document.querySelector('#trackerAssocMode option[value="all"]');
    if (modeAllOpt) modeAllOpt.innerText = `📋 แสดงสมาคมทั้งหมด (${totals.totalAssocs} สมาคม)`;

    const kpiCov = document.getElementById('tracker-kpi-coverage');
    const kpiCovSub = document.getElementById('tracker-kpi-coverage-sub');
    const kpiMiss = document.getElementById('tracker-kpi-missing');
    const kpiMissSub = document.getElementById('tracker-kpi-missing-sub');
    const kpiProj = document.getElementById('tracker-kpi-projects');
    const kpiBudSub = document.getElementById('tracker-kpi-budget-sub');
    const kpiAlert = document.getElementById('tracker-kpi-alerts');
    const kpiAlertSub = document.getElementById('tracker-kpi-alerts-sub');

    if (kpiCov) kpiCov.innerText = `${totals.filledAssocs} / ${totals.totalAssocs} สมาคม`;
    if (kpiCovSub) kpiCovSub.innerText = `คิดเป็น ${covPct}%${totals.noBudgetAssocs > 0 ? ` • ไม่ได้รับงบ ${totals.noBudgetAssocs} สมาคม` : ''}`;
    if (kpiMiss) kpiMiss.innerText = `${totals.missingAssocs} สมาคม`;
    if (kpiMissSub) {
        const unText = totals.unassignedMissing > 0 ? ` (+รอจัดสรร ${totals.unassignedMissing} สมาคม)` : '';
        const coordCount = Object.keys(COORDINATORS_MAP).length;
        kpiMissSub.innerText = totals.coordsWithMissing > 0
            ? `ผู้ประสานงานที่ยังค้าง ${totals.coordsWithMissing} ท่าน${unText}`
            : (totals.unassignedMissing > 0 ? `ผู้ประสานงานทั้ง ${coordCount} ท่านครบแล้ว${unText}` : '✅ ครบทุกท่านแล้ว');
    }
    if (kpiProj) kpiProj.innerText = `${totals.totalProjects.toLocaleString()} โครงการ`;
    if (kpiBudSub) kpiBudSub.innerText = `งบอนุมัติรวม: ${totals.totalBudget.toLocaleString()} ฿`;
    const totalAlertItems = totals.overdueCount + totals.returnedCount + totals.unassignedCount + totals.missingRosterCount;
    if (kpiAlert) kpiAlert.innerText = `${totalAlertItems.toLocaleString()} รายการ`;
    const rosterSubTxt = (typeof traineeCountsLoaded !== 'undefined' && traineeCountsLoaded) ? ` | ค้างรายชื่อ: ${totals.missingRosterCount}` : '';
    if (kpiAlertSub) kpiAlertSub.innerText = `เลยกำหนด: ${totals.overdueCount} | ส่งกลับ: ${totals.returnedCount} | รอ L1–L3: ${totals.unassignedCount}${rosterSubTxt}`;

    const query = String((document.getElementById('trackerSearchInput') || {}).value || '').trim().toLowerCase();
    const mode = (document.getElementById('trackerAssocMode') || {}).value || 'all';
    const sortMode = (document.getElementById('trackerSortMode') || {}).value || 'default';

    let sorted = [...coords];
    if (sortMode === 'missing_desc') {
        sorted.sort((a, b) => (b.missingCount - a.missingCount) || (a.pct - b.pct) || (a.idx - b.idx));
    } else if (sortMode === 'missing_roster_desc') {
        sorted.sort((a, b) => (b.missingRosterCount - a.missingRosterCount) || (b.missingCount - a.missingCount) || (a.idx - b.idx));
    } else if (sortMode === 'alerts_desc') {
        const alertSum = c => c.overdueCount + c.returnedCount + c.unassignedCount + c.missingRosterCount;
        sorted.sort((a, b) => (alertSum(b) - alertSum(a)) || (b.overdueCount - a.overdueCount) || (a.idx - b.idx));
    } else if (sortMode === 'pct_desc') {
        sorted.sort((a, b) => (b.pct - a.pct) || (b.totalProjects - a.totalProjects) || (a.idx - b.idx));
    } else if (sortMode === 'projects_desc') {
        sorted.sort((a, b) => (b.totalProjects - a.totalProjects) || (b.filledCount - a.filledCount) || (a.idx - b.idx));
    }

    const rendered = sorted.map(coord => {
        const coordNameMatches = query && coord.name.toLowerCase().includes(query);
        const visibleAssocs = coord.assocDetails.filter(a => {
            if (mode === 'missing' && (a.count > 0 || a.noBudgetInfo)) return false;
            if (mode === 'no_budget' && !a.noBudgetInfo) return false;
            if (mode === 'filled' && a.count === 0) return false;
            if (mode === 'missing_roster' && a.missingRosterCount === 0) return false;
            if (mode === 'alerts' && (a.overdueCount + a.returnedCount + a.unassignedCount + a.missingRosterCount) === 0) return false;
            if (query && !coordNameMatches && !a.name.toLowerCase().includes(query)) return false;
            return true;
        });

        if (query && !coordNameMatches && visibleAssocs.length === 0) return '';
        if (mode !== 'all' && visibleAssocs.length === 0 && !query) return '';

        const isExpanded = Boolean(query) || trackerExpandedSet.has(coord.idx);
        const barColor = coord.pct === 100 ? 'bg-emerald-500' : coord.pct >= 50 ? 'bg-blue-600' : 'bg-amber-500';
        const statusBadge = coord.missingCount === 0
            ? `<span class="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold">✅ รายงานครบทุกสมาคม</span>`
            : `<span class="px-2.5 py-0.5 rounded-full bg-rose-100 text-rose-700 text-xs font-bold">🔴 ยังไม่กรอก ${coord.missingCount} สมาคม</span>`;
        const avatarHtml = coord.isUnassignedGroup
            ? `<span class="w-8 h-8 rounded-full bg-amber-100 text-amber-800 border border-amber-300 text-sm font-bold flex items-center justify-center shrink-0">📌</span>`
            : `<span class="w-8 h-8 rounded-full bg-blue-900 text-white text-sm font-bold flex items-center justify-center shrink-0">${coord.idx + 1}</span>`;

        const rowsHtml = visibleAssocs.length === 0
            ? `<tr><td colspan="6" class="p-4 text-center text-xs text-gray-400">ไม่มีสมาคมที่ตรงกับตัวกรองในขณะนี้</td></tr>`
            : visibleAssocs.map((a, rIdx) => {
                const safeAssoc = escapeJsString(a.name);
                const safeYr = escapeJsString(yr);
                const stCell = a.count > 0
                    ? `<span class="inline-block px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 text-xs font-bold">✅ กรอกแล้ว (${a.count} โครงการ)</span>`
                    : (a.noBudgetInfo
                        ? `<span class="inline-block px-2 py-0.5 rounded-full bg-slate-200 text-slate-700 text-xs font-bold" title="${escapeHtml(a.noBudgetInfo.reason || 'ไม่ได้รับงบประมาณ')}">🚫 ไม่ได้รับงบ (${escapeHtml(a.noBudgetInfo.reason || 'ไม่ได้รับงบ')})</span>`
                        : `<span class="inline-block px-2 py-0.5 rounded-full bg-rose-100 text-rose-700 text-xs font-bold">🔴 ยังไม่กรอก</span>`);
                const qualityTag = [
                    a.overdueCount > 0 ? `<span class="ml-1 px-1.5 py-0.5 rounded bg-orange-50 text-orange-700 border border-orange-200 text-[10px] font-bold">⏰ เลยกำหนด ${a.overdueCount}</span>` : '',
                    a.returnedCount > 0 ? `<span class="ml-1 px-1.5 py-0.5 rounded bg-rose-50 text-rose-700 border border-rose-200 text-[10px] font-bold">ส่งกลับ ${a.returnedCount}</span>` : '',
                    a.missingRosterCount > 0 ? `<span class="ml-1 px-1.5 py-0.5 rounded bg-teal-50 text-teal-800 border border-teal-200 text-[10px] font-bold">👥 ค้างรายชื่อ ${a.missingRosterCount}</span>` : '',
                    a.unassignedCount > 0 ? `<span class="ml-1 px-1.5 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200 text-[10px] font-bold">รอ L1-L3: ${a.unassignedCount}</span>` : ''
                ].join('');
                const actionBtn = a.count > 0
                    ? `<button type="button" onclick="jumpToAssociationFromTracker('${safeAssoc}')" class="px-2.5 py-1 bg-blue-50 hover:bg-blue-600 text-blue-700 hover:text-white border border-blue-200 rounded-lg text-xs font-bold transition whitespace-nowrap">ดูรายการ →</button>`
                    : (isAdmin() && yr
                        ? (a.noBudgetInfo
                            ? `<button type="button" onclick="confirmClearAssociationNoBudget('${safeAssoc}', '${safeYr}')" class="px-2 py-1 bg-white hover:bg-rose-50 text-gray-600 hover:text-rose-700 border border-gray-300 rounded-lg text-[11px] font-bold transition whitespace-nowrap">↩️ ยกเลิก</button>`
                            : `<button type="button" onclick="confirmSetAssociationNoBudget('${safeAssoc}', '${safeYr}')" class="px-2 py-1 bg-slate-100 hover:bg-slate-700 text-slate-700 hover:text-white border border-slate-300 rounded-lg text-[11px] font-bold transition whitespace-nowrap">🚫 ไม่ได้รับงบ</button>`)
                        : `<span class="text-xs text-gray-400">-</span>`);
                const rowBg = a.count === 0 ? (a.noBudgetInfo ? 'bg-slate-50/70' : 'bg-rose-50/40') : 'hover:bg-blue-50/30';
                return `<tr class="${rowBg} border-b border-gray-100">
                    <td class="p-2.5 text-center text-xs text-gray-500">${rIdx + 1}</td>
                    <td class="p-2.5 text-xs sm:text-sm font-medium text-gray-800">${escapeHtml(a.name)}${qualityTag}</td>
                    <td class="p-2.5 text-center">${stCell}</td>
                    <td class="p-2.5 text-right text-xs sm:text-sm font-semibold tabular-nums ${a.budget > 0 ? 'text-blue-700' : 'text-gray-400'}">${a.budget > 0 ? a.budget.toLocaleString() + ' ฿' : '-'}</td>
                    <td class="p-2.5 text-center font-mono text-xs text-gray-500">${escapeHtml(a.latestUpdated || '-')}</td>
                    <td class="p-2.5 text-center">${actionBtn}</td>
                </tr>`;
            }).join('');

        return `<div class="bg-white rounded-xl shadow-sm border ${coord.isUnassignedGroup ? 'border-amber-300 bg-amber-50/20' : 'border-gray-200'} overflow-hidden">
            <div onclick="toggleTrackerCard(${coord.idx})" class="p-4 hover:bg-gray-50/80 cursor-pointer transition flex flex-col xl:flex-row xl:items-center justify-between gap-3">
                <div class="flex items-start sm:items-center gap-3 flex-1 min-w-0">
                    ${avatarHtml}
                    <div class="flex-1 min-w-0">
                        <div class="flex flex-wrap items-center gap-2">
                            <h3 class="font-bold text-gray-900 text-sm sm:text-base">${escapeHtml(coord.name)}</h3>
                            ${statusBadge}
                            ${coord.noBudgetCount > 0 ? `<span class="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-300 text-[11px] font-bold">🚫 ไม่ได้รับงบ ${coord.noBudgetCount}</span>` : ''}
                            ${coord.overdueCount > 0 ? `<span class="px-2 py-0.5 rounded-full bg-orange-50 text-orange-700 border border-orange-200 text-[11px] font-bold">⏰ เลยกำหนด ${coord.overdueCount}</span>` : ''}
                            ${coord.returnedCount > 0 ? `<span class="px-2 py-0.5 rounded-full bg-red-50 text-red-700 border border-red-200 text-[11px] font-bold">ส่งกลับ ${coord.returnedCount}</span>` : ''}
                            ${coord.missingRosterCount > 0 ? `<span class="px-2 py-0.5 rounded-full bg-teal-50 text-teal-800 border border-teal-200 text-[11px] font-bold">👥 ค้างรายชื่อ ${coord.missingRosterCount}</span>` : ''}
                            ${coord.unassignedCount > 0 ? `<span class="px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-[11px] font-bold">⚠️ รอ L1–L3: ${coord.unassignedCount}</span>` : ''}
                        </div>
                        <div class="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-gray-500 mt-1 tabular-nums">
                            <span>กรอกแล้ว: <b class="text-blue-800">${coord.filledCount}/${coord.totalAssocs} สมาคม</b></span>
                            <span>โครงการรวม: <b class="text-gray-800">${coord.totalProjects.toLocaleString()}</b></span>
                            <span>งบอนุมัติรวม: <b class="text-emerald-700">${coord.totalBudget.toLocaleString()} ฿</b></span>
                            <span>อัปเดตล่าสุด: <b class="font-mono text-gray-700">${escapeHtml(coord.latestUpdated || 'ยังไม่มีข้อมูล')}</b></span>
                        </div>
                    </div>
                </div>
                <div class="flex items-center gap-3 shrink-0">
                    <div class="w-36 sm:w-44">
                        <div class="flex justify-between text-xs font-bold mb-1">
                            <span class="text-gray-600">ความคืบหน้า</span>
                            <span class="${coord.pct === 100 ? 'text-emerald-700' : 'text-blue-800'}">${coord.pct}%</span>
                        </div>
                        <div class="w-full bg-gray-200 rounded-full h-2 overflow-hidden">
                            <div class="${barColor} h-2 rounded-full transition-all duration-300" style="width:${coord.pct}%"></div>
                        </div>
                    </div>
                    <span class="px-2.5 py-1.5 rounded-lg border border-gray-200 bg-gray-50 text-xs font-bold text-blue-900 whitespace-nowrap">${isExpanded ? '▲ ซ่อน' : `▼ ดู (${visibleAssocs.length})`}</span>
                </div>
            </div>
            <div class="${isExpanded ? '' : 'hidden'} border-t border-gray-200 overflow-x-auto bg-gray-50/40">
                <table class="w-full text-left border-collapse text-sm">
                    <thead>
                        <tr class="bg-gray-100/80 text-gray-600 text-xs uppercase border-b border-gray-200">
                            <th class="p-2.5 text-center w-12">#</th>
                            <th class="p-2.5">สมาคมกีฬา</th>
                            <th class="p-2.5 text-center w-44">สถานะการกรอก</th>
                            <th class="p-2.5 text-right w-36">งบอนุมัติรวม</th>
                            <th class="p-2.5 text-center w-40">อัปเดตล่าสุด</th>
                            <th class="p-2.5 text-center w-28">จัดการ</th>
                        </tr>
                    </thead>
                    <tbody class="bg-white divide-y divide-gray-100">${rowsHtml}</tbody>
                </table>
            </div>
        </div>`;
    }).filter(Boolean);

    listEl.innerHTML = rendered.length > 0
        ? rendered.join('')
        : `<div class="bg-white p-8 rounded-xl border border-gray-200 text-center text-gray-500 text-sm">ไม่พบผู้ประสานงานหรือสมาคมกีฬาที่ตรงกับตัวกรอง</div>`;
}

function toggleTrackerCard(coordIdx) {
    if (trackerExpandedSet.has(coordIdx)) trackerExpandedSet.delete(coordIdx);
    else trackerExpandedSet.add(coordIdx);
    renderCoordinatorTracker();
}

function toggleAllTrackerCards(expandAll) {
    trackerExpandedSet.clear();
    if (expandAll) {
        computeCoordinatorTrackerStats().coords.forEach(c => trackerExpandedSet.add(c.idx));
    }
    renderCoordinatorTracker();
}

function jumpToAssociationFromTracker(assocName) {
    const catEl = document.getElementById('globalFilterCategory');
    if (catEl && catEl.value === 'กกท.') catEl.value = '';
    const coordEl = document.getElementById('globalFilterCoordinator');
    if (coordEl) coordEl.value = '';
    switchTab('dashboard');
    applyGlobalFilter();
    setTimeout(() => {
        selectSubCategoryOption(assocName);
        const tblWrap = document.getElementById('view-section-table');
        if (tblWrap && tblWrap.parentElement) {
            tblWrap.parentElement.scrollIntoView({ behavior: 'smooth' });
        }
    }, 50);
}

function copyTrackerLineSummary() {
    const yr = document.getElementById('globalFilterYear').value;
    const yrLabel = yr ? `ปีงบประมาณ พ.ศ. ${yr}` : 'ทุกปีงบประมาณ';
    const { coords, totals } = computeCoordinatorTrackerStats();
    const covPct = totals.totalAssocs > 0 ? Math.round((totals.filledAssocs / totals.totalAssocs) * 100) : 0;

    const canRoster = typeof traineeCountsLoaded !== 'undefined' && traineeCountsLoaded;
    const rosterTotTxt = (canRoster && totals.missingRosterCount > 0) ? ` | 👥 ค้างลงรายชื่อ ${totals.missingRosterCount} โครงการ` : '';
    const coordCount = Object.keys(COORDINATORS_MAP).length;
    const lines = [
        `📊 สรุปความคืบหน้าการกรอกข้อมูลผู้ประสานงาน ${coordCount} ท่าน (${yrLabel})`,
        `• ภาพรวม: กรอกแล้ว ${totals.filledAssocs}/${totals.totalAssocs} สมาคม (${covPct}%)${totals.noBudgetAssocs > 0 ? ` | ไม่ได้รับงบ ${totals.noBudgetAssocs} สมาคม` : ''} | ยังไม่กรอก ${totals.missingAssocs} สมาคม${totals.overdueCount > 0 ? ` | ⏰ เลยกำหนด ${totals.overdueCount} รายการ` : ''}${rosterTotTxt}`,
        ``
    ];

    coords.forEach((c, i) => {
        const labelPrefix = c.isUnassignedGroup ? '📌 ' : `${i + 1}. `;
        const overdueNote = c.overdueCount > 0 ? ` [เลยกำหนด ${c.overdueCount}]` : '';
        const rosterNote = (canRoster && c.missingRosterCount > 0) ? ` [ค้างรายชื่อ ${c.missingRosterCount}]` : '';
        const nbNote = c.noBudgetCount > 0 ? ` (ไม่ได้รับงบ ${c.noBudgetCount})` : '';
        const missingNames = c.assocDetails.filter(a => a.count === 0 && !a.noBudgetInfo).map(a => a.name);
        if (missingNames.length === 0) {
            lines.push(`${labelPrefix}${c.name}: ✅ ครบ ${c.filledCount + c.noBudgetCount}/${c.totalAssocs} สมาคม${nbNote} (${c.totalProjects} โครงการ)${overdueNote}${rosterNote}`);
        } else {
            lines.push(`${labelPrefix}${c.name}: ${c.filledCount}/${c.totalAssocs} สมาคม${nbNote} (ค้าง ${missingNames.length}): ${missingNames.join(', ')}${overdueNote}${rosterNote}`);
        }
    });

    copyTextToClipboard(lines.join('\n'), 'คัดลอกสรุปส่ง LINE แล้ว');
}

function exportTrackerPdf() {
    const yr = document.getElementById('globalFilterYear').value;
    const yrLabel = yr ? `ปีงบประมาณ พ.ศ. ${yr}` : 'ทุกปีงบประมาณ';
    const printedAt = new Date().toLocaleString('th-TH', { year: 'numeric', month: 'short', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false }) + ' น.';
    const { coords, totals } = computeCoordinatorTrackerStats();
    const covPct = totals.totalAssocs > 0 ? ((totals.filledAssocs / totals.totalAssocs) * 100).toFixed(1) : '0.0';

    const summaryRows = coords.map((c, i) => {
        const missingNames = c.assocDetails.filter(a => a.count === 0 && !a.noBudgetInfo).map(a => a.name);
        return `<tr>
            <td class="text-center">${c.isUnassignedGroup ? '📌' : (i + 1)}</td>
            <td><b>${escapeHtml(c.name)}</b></td>
            <td class="text-center">${c.filledCount} / ${c.totalAssocs} (${c.pct}%)${c.noBudgetCount > 0 ? `<div style="font-size:8.5px;color:#64748b">ไม่ได้รับงบ ${c.noBudgetCount}</div>` : ''}</td>
            <td class="text-center" style="color:${c.missingCount > 0 ? '#dc2626' : '#059669'};font-weight:700">${c.missingCount}</td>
            <td class="text-center">${c.totalProjects}</td>
            <td class="text-center" style="color:${c.overdueCount > 0 ? '#c2410c' : '#64748b'};font-weight:700">${c.overdueCount}</td>
            <td class="text-center" style="color:${c.missingRosterCount > 0 ? '#0f766e' : '#64748b'};font-weight:700">${c.missingRosterCount}</td>
            <td class="text-right">${c.totalBudget.toLocaleString()}</td>
            <td class="text-center">${escapeHtml(c.latestUpdated || '-')}</td>
            <td style="font-size:9.5px">${missingNames.length > 0 ? escapeHtml(missingNames.join(', ')) : '<span style="color:#059669;font-weight:700">✅ ครบทุกสมาคม</span>'}</td>
        </tr>`;
    }).join('');

    const coordCount = Object.keys(COORDINATORS_MAP).length;
    const html = `<!DOCTYPE html>
<html lang="th">
<head>
<meta charset="UTF-8">
<title>รายงานติดตามงานผู้ประสานงาน ${coordCount} ท่าน SRTD</title>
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
.kpi { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; margin-bottom: 12px; }
.card { border: 1px solid #e5e7eb; border-radius: 8px; padding: 8px 10px; background: #f8fafc; }
.lbl { font-size: 9.5px; color: #64748b; font-weight: 600; }
.val { font-size: 15px; font-weight: 700; color: #1e3a8a; margin-top: 2px; }
table { width: 100%; border-collapse: collapse; font-size: 10px; }
th { background: #1e3a8a; color: #fff; padding: 6px; border: 1px solid #1e40af; text-align: left; }
td { padding: 6px; border: 1px solid #e5e7eb; vertical-align: top; }
tr { break-inside: avoid; }
tbody tr:nth-child(even) { background: #f8fafc; }
.text-center { text-align: center; }
.text-right { text-align: right; }
@media print { body { background: #fff; padding: 0; } .wrap { box-shadow: none; padding: 0; max-width: 100%; } .no-print { display: none !important; } }
</style>
</head>
<body>
<div class="bar no-print">
    <div>📄 ตัวอย่างรายงานติดตามงานผู้ประสานงาน (${coordCount} ท่าน — A4 แนวนอน)</div>
    <div><button class="btn-p" onclick="window.print()">🖨️ บันทึกเป็น PDF / พิมพ์</button><button class="btn-c" onclick="window.close()">✖ ปิด</button></div>
</div>
<div class="wrap">
    <div class="hdr">
<div>
    <h1>👥 รายงานติดตามความคืบหน้าผู้ประสานงาน ${coordCount} ท่าน (${totals.totalAssocs} สมาคมกีฬาฯ)</h1>
    <div style="font-size:11px;opacity:.92">ขอบเขต: ${escapeHtml(yrLabel)}</div>
</div>
<div style="text-align:right;font-size:10.5px"><div><b>พิมพ์เมื่อ:</b> ${escapeHtml(printedAt)}</div></div>
    </div>
    <div class="kpi">
<div class="card"><div class="lbl">กรอกแล้วทั้งหมด</div><div class="val">${totals.filledAssocs} / ${totals.totalAssocs} สมาคม (${covPct}%)</div></div>
<div class="card"><div class="lbl">ยังไม่กรอกข้อมูล</div><div class="val" style="color:#dc2626">${totals.missingAssocs} สมาคม</div></div>
<div class="card"><div class="lbl">โครงการรวม (สมาคมฯ)</div><div class="val">${totals.totalProjects.toLocaleString()} โครงการ</div></div>
<div class="card"><div class="lbl">เลยกำหนด / ส่งกลับ / งบรวม</div><div class="val" style="color:#b45309;font-size:13px">${totals.overdueCount} / ${totals.returnedCount} | ${totals.totalBudget.toLocaleString()} ฿</div></div>
    </div>
    <table>
<thead>
    <tr>
        <th class="text-center" style="width:28px">#</th>
        <th style="width:170px">ผู้ประสานงาน</th>
        <th class="text-center" style="width:82px">กรอกแล้ว (%)</th>
        <th class="text-center" style="width:55px">ยังไม่กรอก</th>
        <th class="text-center" style="width:52px">โครงการ</th>
        <th class="text-center" style="width:55px">เลยกำหนด</th>
        <th class="text-center" style="width:62px">ค้างรายชื่อ</th>
        <th class="text-right" style="width:80px">งบอนุมัติ (฿)</th>
        <th class="text-center" style="width:100px">อัปเดตล่าสุด</th>
        <th>รายชื่อสมาคมที่ยังไม่กรอก (0 โครงการ)</th>
    </tr>
</thead>
<tbody>${summaryRows}</tbody>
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

function exportTrackerExcel() {
    const yr = document.getElementById('globalFilterYear').value;
    const yrTag = yr ? `ปี${yr}` : 'ทุกปีงบประมาณ';
    const { coords } = computeCoordinatorTrackerStats();

    const summaryHeaders = [
        'ลำดับ', 'ผู้ประสานงาน', 'สมาคมที่รับผิดชอบ', 'กรอกแล้ว (สมาคม)', 'ยังไม่กรอก (สมาคม)',
        '% ความคืบหน้า', 'จำนวนโครงการ', 'งบอนุมัติรวม (บาท)', 'เลยกำหนดปิดงาน', 'รอระบุระดับ (L1-L3)', 'ส่งกลับปรับปรุง',
        'อัปเดตล่าสุด', 'รายชื่อสมาคมที่ยังไม่กรอก'
    ];
    const summaryRows = coords.map((c, i) => [
        c.isUnassignedGroup ? 'รอจัดสรร' : (i + 1), c.name, c.totalAssocs, c.filledCount, c.missingCount,
        c.pct + '%', c.totalProjects, c.totalBudget, c.overdueCount, c.unassignedCount, c.returnedCount,
        c.latestUpdated || '-', c.assocDetails.filter(a => a.count === 0 && !a.noBudgetInfo).map(a => a.name).join(', ') || (c.noBudgetCount > 0 ? `ครบ (ไม่ได้รับงบ ${c.noBudgetCount})` : 'ครบทุกสมาคม')
    ]);

    const detailHeaders = [
        'ลำดับผู้ประสานงาน', 'ผู้ประสานงาน', 'สมาคมกีฬา', 'สถานะ', 'จำนวนโครงการ',
        'งบอนุมัติรวม (บาท)', 'งบใช้จริงรวม (บาท)', 'ผ่านอบรม (คน)', 'เป้าหมาย (คน)', 'เลยกำหนดปิดงาน', 'อัปเดตล่าสุด'
    ];
    const detailRows = [];
    coords.forEach((c, i) => {
        c.assocDetails.forEach(a => {
            const stText = a.count > 0 ? 'กรอกแล้ว' : (a.noBudgetInfo ? `ไม่ได้รับงบ (${a.noBudgetInfo.reason || ''})` : 'ยังไม่กรอก');
            detailRows.push([
                c.isUnassignedGroup ? 'รอจัดสรร' : (i + 1), c.name, a.name, stText, a.count,
                a.budget, a.usedBudget, a.passed, a.target, a.overdueCount, a.latestUpdated || '-'
            ]);
        });
    });

    const wb = XLSX.utils.book_new();
    const ws1 = XLSX.utils.aoa_to_sheet([summaryHeaders, ...summaryRows]);
    ws1['!cols'] = [{ wch: 10 }, { wch: 30 }, { wch: 18 }, { wch: 16 }, { wch: 16 }, { wch: 14 }, { wch: 14 }, { wch: 18 }, { wch: 15 }, { wch: 18 }, { wch: 16 }, { wch: 20 }, { wch: 55 }];
    XLSX.utils.book_append_sheet(wb, ws1, 'สรุปผู้ประสานงาน');

    const ws2 = XLSX.utils.aoa_to_sheet([detailHeaders, ...detailRows]);
    ws2['!cols'] = [{ wch: 16 }, { wch: 30 }, { wch: 48 }, { wch: 14 }, { wch: 14 }, { wch: 18 }, { wch: 18 }, { wch: 14 }, { wch: 14 }, { wch: 15 }, { wch: 20 }];
    XLSX.utils.book_append_sheet(wb, ws2, 'รายละเอียด_สมาคมกีฬา');

    XLSX.writeFile(wb, `SRTD_ติดตามงานผู้ประสานงาน_${yrTag}.xlsx`);
    showToast('Export ไฟล์ Excel ติดตามงานผู้ประสานงานสำเร็จ');
}
