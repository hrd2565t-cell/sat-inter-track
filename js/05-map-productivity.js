// Module: js/05-map-productivity.js — Leaflet Map, Form Submit & Staff Productivity Tools (Duplicate, Auto-Draft, Bulk)
// 🌟 สคริปต์แผนที่ GeoJSON 🌟
const thProvinceMap = {
    "กรุงเทพ": "bangkok", "กทม": "bangkok", "เชียงใหม่": "chiangmai", "เชียงราย": "chiangrai",
    "ภูเก็ต": "phuket", "ชลบุรี": "chonburi", "พัทยา": "chonburi", "ระยอง": "rayong",
    "ขอนแก่น": "khonkaen", "นครราชสีมา": "nakhonratchasima", "โคราช": "nakhonratchasima",
    "สงขลา": "songkhla", "หาดใหญ่": "songkhla", "สุราษฎร์ธานี": "suratthani", "สมุย": "suratthani",
    "สมุทรปราการ": "samutprakan", "นนทบุรี": "nonthaburi", "ปทุมธานี": "pathumthani",
    "พระนครศรีอยุธยา": "phranakhonsiayutthaya", "อยุธยา": "phranakhonsiayutthaya", "สมุทรสาคร": "samutsakhon",
    "นครปฐม": "nakhonpathom", "สมุทรสงคราม": "samutsongkhram", "สุพรรณบุรี": "suphanburi",
    "ราชบุรี": "ratchaburi", "เพชรบุรี": "phetchaburi", "ชะอำ": "phetchaburi", "ประจวบคีรีขันธ์": "prachuapkhirikhan",
    "หัวหิน": "prachuapkhirikhan", "กาญจนบุรี": "kanchanaburi", "ฉะเชิงเทรา": "chachoengsao",
    "อ่างทอง": "angthong", "ลพบุรี": "lopburi", "สิงห์บุรี": "singburi", "ชัยนาท": "chainat",
    "สระบุรี": "saraburi", "จันทบุรี": "chanthaburi", "ตราด": "trat", "ปราจีนบุรี": "prachinburi",
    "นครนายก": "nakhonnayok", "สระแก้ว": "sakaeo", "บุรีรัมย์": "buriram", "สุรินทร์": "surin",
    "ศรีสะเกษ": "sisaket", "อุบลราชธานี": "ubonratchathani", "ยโสธร": "yasothon", "ชัยภูมิ": "chaiyaphum",
    "อำนาจเจริญ": "amnatcharoen", "บึงกาฬ": "buengkan", "หนองบัวลำภู": "nongbualamphu", "อุดรธานี": "udonthani",
    "เลย": "loei", "หนองคาย": "nongkhai", "มหาสารคาม": "mahasarakham", "ร้อยเอ็ด": "roiet",
    "กาฬสินธุ์": "kalasin", "สกลนคร": "sakonnakhon", "นครพนม": "nakhonphanom", "มุกดาหาร": "mukdahan",
    "ลำพูน": "lamphun", "ลำปาง": "lampang", "อุตรดิตถ์": "uttaradit", "แพร่": "phrae", "น่าน": "nan",
    "พะเยา": "phayao", "แม่ฮ่องสอน": "maehongson", "นครสวรรค์": "nakhonsawan", "อุทัยธานี": "uthaithani",
    "กำแพงเพชร": "kamphaengphet", "ตาก": "tak", "สุโขทัย": "sukhothai", "พิษณุโลก": "phitsanulok",
    "พิจิตร": "phichit", "เพชรบูรณ์": "phetchabun", "นครศรีธรรมราช": "nakhonsithammarat", "กระบี่": "krabi",
    "พังงา": "phangnga", "ระนอง": "ranong", "ชุมพร": "chumphon", "สตูล": "satun", "ตรัง": "trang",
    "พัทลุง": "phatthalung", "ปัตตานี": "pattani", "ยะลา": "yala", "นราธิวาส": "narathiwat"
};

let mapInstance = null;
let geoJsonLayer = null;
let thailandGeoJson = null;
let currentMapData = {}; 
let mapDisplayMode = 'count'; 

async function initMap() {
    if (mapInstance) return; 
    mapInstance = L.map('map-container').setView([13.736717, 100.523186], 6);
    
    L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}', {
        attribution: 'Tiles &copy; Esri &mdash; Esri, DeLorme, NAVTEQ',
        maxZoom: 16
    }).addTo(mapInstance);

    try {
        const response = await fetch('https://cdn.jsdelivr.net/gh/apisit/thailand.json@master/thailand.json');
        thailandGeoJson = await response.json();
        processMapData();
    } catch (error) {
        console.error("โหลดข้อมูลแผนที่ GeoJSON ล้มเหลว:", error);
        document.getElementById('map-container').innerHTML = `<div class="flex items-center justify-center h-full text-red-500 font-bold">ไม่สามารถโหลดข้อมูลพิกัดแผนที่ได้ กรุณาลองรีเฟรชหน้าเว็บ</div>`;
    }
}

function changeMapMode() {
    mapDisplayMode = document.getElementById('mapDataSelector').value;
    renderMapLayer();
}

function updateMapHeaderMeta(scopedData, plottedCount, totalActiveCount) {
    const yrEl = document.getElementById('globalFilterYear');
    const catEl = document.getElementById('globalFilterCategory');
    const badge = document.getElementById('mapScopeBadge');
    if (badge) {
        const yr = yrEl ? yrEl.value : '';
        const cat = catEl ? catEl.value : '';
        const yrTxt = yr ? `ปีงบ ${yr}` : 'ทุกปีงบประมาณ';
        const catTxt = cat === 'กกท.' ? ' • กกท.' : cat === 'สมาคมกีฬา' ? ' • สมาคมกีฬาฯ' : '';
        badge.innerText = `${yrTxt}${catTxt}`;
    }
    const pctEl = document.getElementById('map-plot-pct');
    if (pctEl && plottedCount !== null && totalActiveCount !== null) {
        const pct = totalActiveCount > 0 ? ((plottedCount / totalActiveCount) * 100).toFixed(1) : '0.0';
        pctEl.innerText = `${pct}% ของโครงการ`;
    }
}

function processMapData() {
    renderQuickYearPills('mapYearPills');
    updateMapHeaderMeta(currentFilteredData, null, null);
    if (!thailandGeoJson) return;
    currentMapData = {};
    let mapPlotCount = 0; let mapPlotBudget = 0;
    let unspecCount = 0; let unspecBudget = 0;

    currentFilteredData.forEach(item => {
        if(isInactiveOp(item.Operation_Status)) return;

        let locText = String(item.Location || '').replace(/\s/g, '').toLowerCase();
        let budget = parseSafeNumber(item.Approved_Budget);
        
        let matchedProvinceEN = null;
        for (let thKey in thProvinceMap) {
            if (locText.includes(thKey)) {
                matchedProvinceEN = thProvinceMap[thKey];
                break;
            }
        }

        if (matchedProvinceEN) {
            if (!currentMapData[matchedProvinceEN]) {
                currentMapData[matchedProvinceEN] = { count: 0, budget: 0, thName: Object.keys(thProvinceMap).find(k => thProvinceMap[k] === matchedProvinceEN) };
            }
            currentMapData[matchedProvinceEN].count += 1;
            currentMapData[matchedProvinceEN].budget += budget;
            mapPlotCount++; mapPlotBudget += budget;
        } else {
            unspecCount++; unspecBudget += budget;
        }
    });

    document.getElementById('map-plot-count').innerText = `${mapPlotCount.toLocaleString()} โครงการ`;
    document.getElementById('map-plot-budget').innerText = `${mapPlotBudget.toLocaleString()} บาท`;
    document.getElementById('map-unspec-count').innerText = `${unspecCount.toLocaleString()} โครงการ`;
    document.getElementById('map-unspec-budget').innerText = `${unspecBudget.toLocaleString()} บาท`;
    updateMapHeaderMeta(currentFilteredData, mapPlotCount, mapPlotCount + unspecCount);

    renderMapLayer();
}

function getFeatureColor(d, mode) {
    if (!d) return 'rgba(0,0,0,0)'; 
    if (mode === 'count') {
        return d > 20 ? '#7f1d1d' : d > 10 ? '#b91c1c' : d > 5 ? '#ef4444' : d > 2 ? '#f97316' : d > 0 ? '#fcd34d' : 'rgba(0,0,0,0)';
    } else { 
        return d > 10000000 ? '#1e3a8a' : d > 5000000 ? '#1d4ed8' : d > 1000000 ? '#2563eb' : d > 500000 ? '#3b82f6' : d > 0 ? '#93c5fd' : 'rgba(0,0,0,0)';
    }
}

function renderMapLayer() {
    if (!mapInstance || !thailandGeoJson) return;
    if (geoJsonLayer) mapInstance.removeLayer(geoJsonLayer); 

    geoJsonLayer = L.geoJson(thailandGeoJson, {
        style: function (feature) {
            let geoName = feature.properties.NAME_1 || feature.properties.name || feature.properties.pro_en || feature.properties.NAME_ENG || '';
            let enName = String(geoName).replace(/province|metropolis/gi, '').replace(/\s/g, '').toLowerCase();
            if(enName.includes('krungthep') || enName.includes('bangkok')) enName = 'bangkok';

            let stat = currentMapData[enName];
            let val = stat ? (mapDisplayMode === 'count' ? stat.count : stat.budget) : 0;
            
            return {
                fillColor: getFeatureColor(val, mapDisplayMode),
                weight: 1, 
                opacity: 1,
                color: val > 0 ? 'white' : '#cbd5e1', 
                dashArray: '3',
                fillOpacity: val > 0 ? 0.7 : 0.1 
            };
        },
        onEachFeature: function (feature, layer) {
            let geoName = feature.properties.NAME_1 || feature.properties.name || feature.properties.pro_en || feature.properties.NAME_ENG || '';
            let enName = String(geoName).replace(/province|metropolis/gi, '').replace(/\s/g, '').toLowerCase();
            if(enName.includes('krungthep') || enName.includes('bangkok')) enName = 'bangkok';

            let stat = currentMapData[enName];
            
            if (stat) {
                let tooltipContent = `
                    <div class="p-1">
                        <div class="font-bold text-blue-900 border-b pb-1 mb-1">📍 จ.${escapeHtml(stat.thName || geoName)}</div>
                        <div class="text-gray-700">จัดโครงการ: <span class="font-bold text-orange-600">${stat.count.toLocaleString()}</span> รายการ</div>
                        <div class="text-gray-700">งบประมาณ: <span class="font-bold text-green-600">${stat.budget.toLocaleString()}</span> บาท</div>
                    </div>
                `;
                layer.bindTooltip(tooltipContent, { className: 'map-tooltip', sticky: true });
                
                layer.on({
                    mouseover: function (e) {
                        var l = e.target;
                        l.setStyle({ weight: 3, color: '#1e3a8a', fillOpacity: 0.9 });
                        if (!L.Browser.ie && !L.Browser.opera && !L.Browser.edge) l.bringToFront();
                    },
                    mouseout: function (e) { geoJsonLayer.resetStyle(e.target); }
                });
            }
        }
    }).addTo(mapInstance);

    updateMapLegend();
    renderTop5Provinces(); 
}

function updateMapLegend() {
    const legendDiv = document.getElementById('map-legend');
    if(!legendDiv) return;
    let html = `<strong>${mapDisplayMode === 'count' ? '📊 จำนวนโครงการ (แห่ง)' : '💰 งบประมาณ (บาท)'}</strong><br><br>`;
    
    const countGrades = [0, 1, 3, 6, 11, 21];
    const countLabels = ["0", "1 - 2", "3 - 5", "6 - 10", "11 - 20", "มากกว่า 20"];
    
    const budgetGrades = [0, 1, 500001, 1000001, 5000001, 10000001];
    const budgetLabels = ["0", "ไม่เกิน 5 แสน", "5 แสน - 1 ล้าน", "1 - 5 ล้าน", "5 - 10 ล้าน", "มากกว่า 10 ล้าน"];

    const grades = mapDisplayMode === 'count' ? countGrades : budgetGrades;
    const labelsText = mapDisplayMode === 'count' ? countLabels : budgetLabels;

    for (var i = 0; i < grades.length; i++) {
        html += '<i style="background:' + getFeatureColor(grades[i] + 1, mapDisplayMode) + '"></i> ' + labelsText[i] + '<br>';
    }
    legendDiv.innerHTML = html;
}

function renderTop5Provinces() {
    const listContainer = document.getElementById('top5-list');
    const titleContainer = document.getElementById('top5-title');
    
    let arr = [];
    for (let key in currentMapData) {
        arr.push({ id: key, ...currentMapData[key] });
    }
    
    if (arr.length === 0) {
        listContainer.innerHTML = '<p class="text-sm text-gray-500 text-center py-4 bg-gray-50 rounded-lg">ยังไม่มีข้อมูลในพื้นที่นี้</p>';
        return;
    }

    arr.sort((a, b) => b[mapDisplayMode] - a[mapDisplayMode]);
    let top5 = arr.slice(0, 5); 
    let maxVal = top5[0][mapDisplayMode]; 

    let titleIcon = mapDisplayMode === 'count' ? '📊' : '💰';
    let titleText = mapDisplayMode === 'count' ? '5 อันดับจัดโครงการสูงสุด' : '5 อันดับใช้งบสูงสุด';
    titleContainer.innerHTML = `<span>${titleIcon}</span> ${titleText}`;

    let html = '';
    const medals = ['🥇', '🥈', '🥉', '4.', '5.'];
    
    top5.forEach((item, index) => {
        let val = item[mapDisplayMode];
        let percent = maxVal > 0 ? (val / maxVal) * 100 : 0;
        let valStr = mapDisplayMode === 'count' ? `${val.toLocaleString()} แห่ง` : `${val.toLocaleString()} ฿`;
        
        let barColor = mapDisplayMode === 'count' ? 'bg-orange-500' : 'bg-blue-600';
        let textColor = mapDisplayMode === 'count' ? 'text-orange-700' : 'text-blue-700';

        html += `
        <div class="group cursor-pointer hover:bg-blue-50 p-2.5 rounded-lg transition-all border border-transparent hover:border-blue-200" onclick="zoomToProvince('${escapeJsString(item.id)}')">
            <div class="flex justify-between items-center mb-1.5">
                <div class="flex items-center gap-2">
                    <span class="w-6 text-center font-bold ${index < 3 ? 'text-xl' : 'text-sm text-gray-400'}">${medals[index]}</span>
                    <span class="font-medium text-gray-800 text-sm group-hover:text-blue-700 transition-colors">จ.${escapeHtml(item.thName)}</span>
                </div>
                <span class="font-bold text-sm ${textColor}">${valStr}</span>
            </div>
            <div class="w-full bg-gray-100 rounded-full h-1.5 ml-8 max-w-[calc(100%-2rem)]">
                <div class="${barColor} h-1.5 rounded-full shadow-sm" style="width: ${percent}%"></div>
            </div>
        </div>`;
    });
    
    listContainer.innerHTML = html;
}

function zoomToProvince(enNameTarget) {
    if (!mapInstance || !geoJsonLayer) return;
    
    let targetLayer = null;
    
    geoJsonLayer.eachLayer(function(layer) {
        let geoName = layer.feature.properties.NAME_1 || layer.feature.properties.name || layer.feature.properties.pro_en || layer.feature.properties.NAME_ENG || '';
        let enName = String(geoName).replace(/province|metropolis/gi, '').replace(/\s/g, '').toLowerCase();
        if(enName.includes('krungthep') || enName.includes('bangkok')) enName = 'bangkok';
        
        if (enName === enNameTarget) {
            targetLayer = layer;
        }
    });

    if (targetLayer) {
        mapInstance.flyToBounds(targetLayer.getBounds(), { padding: [30, 30], maxZoom: 8, duration: 1.5 });
        
        targetLayer.setStyle({ weight: 4, color: '#facc15', fillOpacity: 0.9 });
        setTimeout(() => {
            geoJsonLayer.resetStyle(targetLayer); 
        }, 3000);
    }
}

document.getElementById('submitBtn').addEventListener('click', function(e) {
    const form = document.getElementById('projectForm');
    const requiredFields = form.querySelectorAll('[required]');
    requiredFields.forEach(field => {
        if (field.closest('.hidden')) return;
        if (!field.value) { field.classList.remove('border-gray-300'); field.classList.add('input-error'); setTimeout(() => { field.classList.remove('input-error'); field.classList.add('border-gray-300'); }, 3000); }
    });
});

async function fetchWithRetry(url, options, maxRetries = 6, retryDelay = 1800, statusElement = null) {
    for (let i = 0; i < maxRetries; i++) {
        const waitMs = Math.min(Math.round(retryDelay * Math.pow(1.35, i)), 7000) + Math.floor(Math.random() * 1200);
        try {
            const response = await fetch(url, options);
            if (!response.ok) throw new Error('HTTP ' + response.status);
            const result = await response.json();
            if (result.status === 'locked') {
                if (i < maxRetries - 1) {
                    if (statusElement) statusElement.innerText = `กำลังต่อคิวบันทึกข้อมูล (${i + 1}/${maxRetries})... กรุณารอสักครู่`;
                    await new Promise(res => setTimeout(res, waitMs));
                    continue;
                } else {
                    return { status: 'error', message: 'ขณะนี้มีผู้ใช้งานบันทึกข้อมูลพร้อมกันจำนวนมาก โปรดลองกดบันทึกใหม่อีกครั้ง' };
                }
            }
            return result; 
        } catch (error) {
            if (i < maxRetries - 1) {
                if (statusElement) statusElement.innerText = `กำลังต่อคิวเชื่อมต่อใหม่ (${i + 1}/${maxRetries})...`;
                await new Promise(res => setTimeout(res, waitMs));
            } else {
                throw error;
            }
        }
    }
}

document.getElementById('projectForm').addEventListener('submit', async function(e) {
    e.preventDefault();
    if (!isLoggedIn()) { openLoginModal(); return; }

    const isAssociation = document.getElementById('mainCategory').value.includes('สมาคมกีฬา');
    const selectedPrefix = document.getElementById('projectIdPrefix').value;
    const finalProjectId = (selectedPrefix + document.getElementById('projectIdInput').value).trim();
    const sResForm = syncThaiDateFromText('startDate', true);
    const eResForm = syncThaiDateFromText('endDate', true);
    if (!sResForm.ok || sResForm.empty) {
        alert(!sResForm.ok ? `วันที่เริ่มต้นไม่ถูกต้อง: ${sResForm.error}` : 'กรุณากรอกวันที่เริ่มต้น (เช่น 19/03/2570)');
        document.getElementById('startDateThai')?.focus();
        return;
    }
    if (!eResForm.ok || eResForm.empty) {
        alert(!eResForm.ok ? `วันที่สิ้นสุดไม่ถูกต้อง: ${eResForm.error}` : 'กรุณากรอกวันที่สิ้นสุด (เช่น 21/03/2570)');
        document.getElementById('endDateThai')?.focus();
        return;
    }
    const startDateVal = normalizeDateToAD(document.getElementById('startDate').value);
    const endDateVal = normalizeDateToAD(document.getElementById('endDate').value);
    const approvedBudgetVal = parseSafeNumber(document.getElementById('approvedBudget').value);
    const usedBudgetVal = parseSafeNumber(document.getElementById('usedBudget').value);

    if (startDateVal && endDateVal && endDateVal < startDateVal) {
        alert('วันที่สิ้นสุดต้องไม่น้อยกว่าวันที่เริ่มต้น กรุณาตรวจสอบวันที่อีกครั้ง');
        return;
    }
    if (!confirmSmartValidationWarnings({
        projectId: finalProjectId,
        startDate: startDateVal,
        targetPeople: parseSafeNumber(document.getElementById('targetPeople').value),
        passedPeople: parseSafeNumber(document.getElementById('passedPeople').value),
        approvedBudget: approvedBudgetVal,
        usedBudget: usedBudgetVal,
        operationStatus: document.getElementById('operationStatus').value,
        paymentStatus: document.getElementById('paymentStatus').value
    })) {
        return;
    }

    const existingItem = globalData.find(d => String(d.ID || '').trim() === finalProjectId);
    const btn = document.getElementById('submitBtn');
    if (btn.disabled) return;
    const originalText = btn.innerText; btn.innerText = 'กำลังส่งข้อมูล...'; btn.disabled = true;
    const payload = {
        projectId: finalProjectId,
        expectedLastUpdated: existingItem ? (existingItem.Last_Updated || '') : '',
        mainCategory: sanitizeGeneralWord(document.getElementById('mainCategory').value).trim(),
        subCategory: isAssociation ? normalizeAssociationName(sanitizeGeneralWord(document.getElementById('subCategory').value)) : sanitizeGeneralWord(document.getElementById('subCategory').value).trim(), 
        projectLevel: document.getElementById('projectLevel').value.trim(),
        trainingLevel: document.getElementById('trainingLevel').value.trim(),
        projectActivity: isAssociation ? formatActivityForSave(document.getElementById('projectActivity').value, document.getElementById('specialistDetail').value) : "-",
        projectName: isAssociation ? sanitizeGeneralWord(document.getElementById('projectName').value || "-").trim() : "-",
        location: sanitizeGeneralWord(document.getElementById('location').value || "-").trim(),
        startDate: startDateVal, endDate: endDateVal,
        targetPeople: parseSafeNumber(document.getElementById('targetPeople').value),
        passedPeople: parseSafeNumber(document.getElementById('passedPeople').value),
        approvedBudget: approvedBudgetVal,
        usedBudget: usedBudgetVal,
        operationStatus: document.getElementById('operationStatus').value, paymentStatus: document.getElementById('paymentStatus').value,
        pdfBase64: null, pdfFileName: null
    };

    if (!canUserEditItem({ Main_Category: payload.mainCategory, Sub_Category: payload.subCategory })) {
        alert('คุณไม่มีสิทธิ์บันทึกข้อมูลไปยังหน่วยงานหรือสมาคมกีฬาที่เลือก');
        btn.innerText = originalText;
        btn.disabled = false;
        return;
    }

    let savedOk = false;
    try {
        const result = await fetchWithRetry(SCRIPT_URL, { method: 'POST', body: JSON.stringify({ action: 'saveProjects', token: authToken, item: payload }), headers: { 'Content-Type': 'text/plain;charset=utf-8' } }, 6, 1800, btn);
        if (handleUnauthorizedResponse(result)) return;
        if (handleConflictResponse(result)) return;
        if (result.status === 'success') {
            savedOk = true;
            alert(result.message);
            document.getElementById('projectForm').reset();
            resetFormToNewMode();
            document.getElementById('subCategoryDiv').classList.add('hidden');
            document.getElementById('projectLevelsWrapper').classList.add('hidden');
            document.getElementById('projectActivityDiv').classList.add('hidden');
            document.getElementById('projectNameDiv').classList.add('hidden');
            document.getElementById('specialistDetailDiv').classList.add('hidden');
            document.getElementById('specialistDetail').required = false;
            delete document.getElementById('trainingLevel').dataset.manual;
            setTrainingLevelHint('trainingLevelHint', '', '');
            clearFormDraft();
            document.getElementById('duplicateSourceBanner')?.classList.add('hidden');
            document.getElementById('formFyMismatchHint')?.classList.add('hidden');
            switchTab('dashboard');
        }
        else { alert('เกิดข้อผิดพลาด: ' + result.message); }
    } catch (error) { alert('ส่งข้อมูลไม่สำเร็จ กรุณาตรวจสอบอินเทอร์เน็ตแล้วลองใหม่'); } 
    finally {
        if (!savedOk) btn.innerText = originalText;
        btn.disabled = false;
    }
});

// ======================== 🌟 Phase 2: Staff Productivity Tools 🌟 ========================
const FORM_DRAFT_STORAGE_KEY = 'srtd_form_draft_v1';
let isProgrammaticFormFill = false;
let skipNextDraftPrompt = false;
let formDraftSaveTimer = null;
const selectedBulkIds = new Set();

// --- 2.4 Smart Pre-Submit Validation Helpers ---
function getFiscalYearFromProjectId(projectId) {
    const m = String(projectId || '').trim().match(/NSDF-(\d{2})-/i);
    return m ? (2500 + parseInt(m[1], 10)) : null;
}

function getThaiFiscalYearFromDateStr(dateStr) {
    const m = String(dateStr || '').trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (!m) return null;
    const year = parseInt(m[1], 10);
    const month = parseInt(m[2], 10);
    if (!year || month < 1 || month > 12) return null;
    return month >= 10 ? (year + 544) : (year + 543);
}

function collectSmartValidationWarnings({ projectId, startDate, targetPeople, passedPeople, approvedBudget, usedBudget, operationStatus, paymentStatus }) {
    const warnings = [];
    const idFy = getFiscalYearFromProjectId(projectId);
    const dateFy = getThaiFiscalYearFromDateStr(startDate);
    if (idFy && dateFy && idFy !== dateFy) {
        warnings.push(`• ปีงบประมาณไม่ตรงกัน: รหัส ${projectId} เป็นปีงบ ${idFy} แต่วันที่เริ่มต้น (${formatIsoToThaiShort(startDate)}) ตรงกับปีงบประมาณ พ.ศ. ${dateFy}`);
    }
    if (approvedBudget > 0 && usedBudget > approvedBudget) {
        warnings.push(`• งบประมาณที่ใช้จริง (${usedBudget.toLocaleString()} บาท) สูงกว่างบประมาณที่อนุมัติ (${approvedBudget.toLocaleString()} บาท)`);
    }
    if (paymentStatus === 'โอนเงินแล้ว' && usedBudget <= 0) {
        warnings.push('• เลือกสถานะเบิกจ่าย "โอนเงินแล้ว" แต่งบประมาณที่ใช้จริงยังเป็น 0 บาท');
    }
    if (operationStatus === 'ดำเนินงานเสร็จสิ้น' && passedPeople <= 0) {
        warnings.push('• เลือกสถานะดำเนินงาน "ดำเนินงานเสร็จสิ้น" แต่จำนวนคนผ่านการอบรมยังเป็น 0 คน');
    }
    if (targetPeople > 0 && passedPeople > targetPeople) {
        warnings.push(`• จำนวนคนผ่านการอบรม (${passedPeople.toLocaleString()} คน) สูงกว่าค่าเป้าหมาย (${targetPeople.toLocaleString()} คน)`);
    }
    return warnings;
}

function confirmSmartValidationWarnings(params) {
    const warnings = collectSmartValidationWarnings(params);
    if (warnings.length === 0) return true;
    return confirm('⚠️ พบจุดที่น่าสังเกตก่อนบันทึกข้อมูล:\n\n' + warnings.join('\n') + '\n\nต้องการยืนยันบันทึกข้อมูลนี้ต่อหรือไม่?');
}

function renderFyMismatchHint(hintId, projectIdOrPrefix, startDateStr) {
    const hintEl = document.getElementById(hintId);
    if (!hintEl) return;
    const idFy = getFiscalYearFromProjectId(projectIdOrPrefix);
    const dateFy = getThaiFiscalYearFromDateStr(startDateStr);
    if (idFy && dateFy && idFy !== dateFy) {
        hintEl.innerText = `⚠️ ข้อสังเกต: วันที่เริ่มต้น (${formatIsoToThaiShort(startDateStr)}) อยู่ในปีงบประมาณ พ.ศ. ${dateFy} ซึ่งไม่ตรงกับปีงบ ${idFy} ในรหัสโครงการ (ตรวจสอบปีงบให้ตรงก่อนบันทึก หรือบันทึกต่อได้หากถูกต้องแล้ว)`;
        hintEl.classList.remove('hidden');
    } else {
        hintEl.classList.add('hidden');
    }
}

function updateFormFyMismatchHint() {
    const prefix = (document.getElementById('projectIdPrefix') || {}).value || '';
    const num = (document.getElementById('projectIdInput') || {}).value || '';
    const startDate = (document.getElementById('startDate') || {}).value || '';
    renderFyMismatchHint('formFyMismatchHint', prefix + num, startDate);
}

function updateEditFyMismatchHint() {
    const nextId = typeof computeEditedProjectId === 'function' ? computeEditedProjectId() : '';
    const startDate = (document.getElementById('editStartDate') || {}).value || '';
    renderFyMismatchHint('editFyMismatchHint', nextId, startDate);
}

['startDate', 'projectIdPrefix'].forEach(elId => {
    const el = document.getElementById(elId);
    if (el) {
        el.addEventListener('input', updateFormFyMismatchHint);
        el.addEventListener('change', updateFormFyMismatchHint);
    }
});
const editStartDateEl = document.getElementById('editStartDate');
if (editStartDateEl) {
    editStartDateEl.addEventListener('input', updateEditFyMismatchHint);
    editStartDateEl.addEventListener('change', updateEditFyMismatchHint);
}

// --- 2.1 Duplicate Project + Shared Single-Form Populator ---
function updateFormLiveRatioPreview() {
    const box = document.getElementById('formLiveRatioPreview');
    if (!box) return;
    const target = parseSafeNumber((document.getElementById('targetPeople') || {}).value);
    const passed = parseSafeNumber((document.getElementById('passedPeople') || {}).value);
    const approved = parseSafeNumber((document.getElementById('approvedBudget') || {}).value);
    const used = parseSafeNumber((document.getElementById('usedBudget') || {}).value);

    const passPct = target > 0 ? ((passed / target) * 100).toFixed(1) : '0.0';
    const payPct = approved > 0 ? ((used / approved) * 100).toFixed(1) : '0.0';
    const remBudget = approved - used;
    const remCls = remBudget < 0 ? 'text-rose-700 font-bold' : 'text-blue-700 font-bold';
    const pplCls = (target > 0 && passed > target) ? 'text-amber-700 font-bold' : 'text-emerald-700 font-bold';

    box.innerHTML = `
        <span>📊 ผ่านการอบรม: <b class="${pplCls}">${passPct}%</b> (${passed.toLocaleString()} / ${target.toLocaleString()} คน)</span>
        <span>💰 เบิกจ่าย: <b class="${remCls}">${payPct}%</b> (คงเหลือ ${remBudget.toLocaleString()} ฿)</span>
    `;
}

['targetPeople', 'passedPeople', 'approvedBudget', 'usedBudget'].forEach(elId => {
    const el = document.getElementById(elId);
    if (el) {
        el.addEventListener('input', updateFormLiveRatioPreview);
        el.addEventListener('change', updateFormLiveRatioPreview);
    }
});

function populateSingleFormFields(fields, options = {}) {
    const { resetProgress = false, sourceIdForBanner = '' } = options;
    isProgrammaticFormFill = true;
    try {
        document.getElementById('projectForm').reset();
        resetFormToNewMode();

        const prefixEl = document.getElementById('projectIdPrefix');
        if (prefixEl && fields.projectIdPrefix && Array.from(prefixEl.options).some(o => o.value === fields.projectIdPrefix)) {
            prefixEl.value = fields.projectIdPrefix;
        }
        document.getElementById('projectIdInput').value = resetProgress ? '' : String(fields.projectIdInput || '').replace(/\D/g, '').slice(0, 5);

        const mainCat = String(fields.mainCategory || '');
        document.getElementById('mainCategory').value = mainCat;
        populateFormSubCategoryOptions(mainCat, false);

        if (mainCat) {
            document.getElementById('subCategory').value = String(fields.subCategory || '');
            document.getElementById('projectLevel').value = normalizeProjectLevel(fields.projectLevel);

            const trainSel = document.getElementById('trainingLevel');
            const normTrain = normalizeTrainingLevel(fields.trainingLevel);
            if (normTrain) {
                trainSel.value = normTrain;
                trainSel.dataset.manual = '1';
                setTrainingLevelHint('trainingLevelHint', '', '');
            } else {
                delete trainSel.dataset.manual;
                applyTrainingLevelAutoSuggest('subCategory', 'projectName', 'trainingLevel', 'trainingLevelHint');
            }

            if (mainCat.includes('สมาคมกีฬา')) {
                document.getElementById('projectActivity').value = String(fields.projectActivity || '');
                document.getElementById('specialistDetail').value = String(fields.specialistDetail || '');
                toggleSpecialistDetail('projectActivity', 'specialistDetailDiv', 'specialistDetail', false);
                document.getElementById('projectName').value = String(fields.projectName || '');
            }
        }

        document.getElementById('location').value = String(fields.location || '');
        setDateFieldValue('startDate', fields.startDate || '');
        setDateFieldValue('endDate', fields.endDate || '');
        document.getElementById('targetPeople').value = formatNumberInput(parseSafeNumber(fields.targetPeople)) || '0';
        document.getElementById('approvedBudget').value = formatNumberInput(parseSafeNumber(fields.approvedBudget)) || '0';

        if (resetProgress) {
            document.getElementById('passedPeople').value = '0';
            document.getElementById('usedBudget').value = '0';
        } else {
            document.getElementById('passedPeople').value = formatNumberInput(parseSafeNumber(fields.passedPeople)) || '0';
            document.getElementById('usedBudget').value = formatNumberInput(parseSafeNumber(fields.usedBudget)) || '0';
        }

        const isAssoc = mainCat.includes('สมาคมกีฬา');
        const nextOp = resetProgress ? DEFAULT_OP_STATUS : normalizeOperationStatus(fields.operationStatus || DEFAULT_OP_STATUS, mainCat);
        const nextPay = resetProgress ? DEFAULT_PAY_STATUS : (fields.paymentStatus || DEFAULT_PAY_STATUS);
        opStatusSelect.innerHTML = buildOpStatusOptionsHtml(isAssoc, nextOp, false);
        opStatusSelect.value = nextOp;
        syncPaySelectForOp(payStatusSelect, nextOp, isAssoc, nextPay);

        const dupBanner = document.getElementById('duplicateSourceBanner');
        const dupLabel = document.getElementById('duplicateSourceIdLabel');
        if (dupBanner && sourceIdForBanner) {
            if (dupLabel) dupLabel.innerText = sourceIdForBanner;
            dupBanner.classList.remove('hidden');
        } else if (dupBanner) {
            dupBanner.classList.add('hidden');
        }
        updateFormFyMismatchHint();
        if (typeof updateFormLiveRatioPreview === 'function') updateFormLiveRatioPreview();
    } finally {
        isProgrammaticFormFill = false;
    }
}

function duplicateProject(projectId) {
    if (!isLoggedIn()) { openLoginModal(); return; }
    if (!canWriteAnyProject()) { showToast('บัญชีนี้ไม่มีสิทธิ์บันทึกข้อมูลโครงการ', true); return; }
    const cleanId = String(projectId || '').trim();
    const item = getAccessibleData(globalData).find(d => String(d.ID || '').trim() === cleanId);
    if (!item || !canUserEditItem(item)) {
        showToast('ไม่พบข้อมูลโครงการหรืออยู่นอกเหนือสิทธิ์ของคุณ', true);
        return;
    }

    skipNextDraftPrompt = true;
    document.getElementById('formDraftBanner')?.classList.add('hidden');
    switchTab('form');
    switchFormMode('single');

    const prefixMatch = String(item.ID || '').trim().match(/^(NSDF-\d{2}-01\/)/i);
    const parsedPrefix = prefixMatch ? prefixMatch[1].toUpperCase() : document.getElementById('projectIdPrefix').value;
    const isAssoc = (item.Main_Category || '').includes('สมาคมกีฬา');
    const parsedAct = isAssoc ? parseActivityForForm(item.Project_Activity) : { activity: '', detail: '' };

    populateSingleFormFields({
        projectIdPrefix: parsedPrefix,
        projectIdInput: '',
        mainCategory: item.Main_Category || '',
        subCategory: item.Sub_Category || '',
        projectLevel: item.Project_Level || '',
        trainingLevel: item.Training_Level || '',
        projectActivity: parsedAct.activity,
        specialistDetail: parsedAct.detail,
        projectName: (item.Project_Name && item.Project_Name !== '-') ? item.Project_Name : '',
        location: (item.Location && item.Location !== '-') ? item.Location : '',
        startDate: formatDateForInput(item.Start_Date),
        endDate: formatDateForInput(item.End_Date),
        targetPeople: parseSafeNumber(item.Target_People),
        passedPeople: 0,
        approvedBudget: parseSafeNumber(item.Approved_Budget),
        usedBudget: 0,
        operationStatus: DEFAULT_OP_STATUS,
        paymentStatus: DEFAULT_PAY_STATUS
    }, { resetProgress: true, sourceIdForBanner: item.ID });

    window.scrollTo({ top: 0, behavior: 'smooth' });
    const idInput = document.getElementById('projectIdInput');
    if (idInput) setTimeout(() => idInput.focus(), 60);
    showToast(`คัดลอกข้อมูลจาก ${item.ID} แล้ว กรุณากรอกเลขรหัส ID 5 หลักใหม่`);
}

// --- 2.2 Form Auto-Draft (localStorage) ---
function getFormDraftFieldSnapshot() {
    return {
        projectIdPrefix: (document.getElementById('projectIdPrefix') || {}).value || DEFAULT_FORM_PREFIX,
        projectIdInput: (document.getElementById('projectIdInput') || {}).value || '',
        mainCategory: (document.getElementById('mainCategory') || {}).value || '',
        subCategory: (document.getElementById('subCategory') || {}).value || '',
        projectLevel: (document.getElementById('projectLevel') || {}).value || '',
        trainingLevel: (document.getElementById('trainingLevel') || {}).value || '',
        projectActivity: (document.getElementById('projectActivity') || {}).value || '',
        specialistDetail: (document.getElementById('specialistDetail') || {}).value || '',
        projectName: (document.getElementById('projectName') || {}).value || '',
        location: (document.getElementById('location') || {}).value || '',
        startDate: (document.getElementById('startDate') || {}).value || '',
        endDate: (document.getElementById('endDate') || {}).value || '',
        targetPeople: (document.getElementById('targetPeople') || {}).value || '0',
        passedPeople: (document.getElementById('passedPeople') || {}).value || '0',
        approvedBudget: (document.getElementById('approvedBudget') || {}).value || '0',
        usedBudget: (document.getElementById('usedBudget') || {}).value || '0',
        operationStatus: (document.getElementById('operationStatus') || {}).value || DEFAULT_OP_STATUS,
        paymentStatus: (document.getElementById('paymentStatus') || {}).value || DEFAULT_PAY_STATUS
    };
}

function hasMeaningfulDraftContent(fields) {
    if (!fields || typeof fields !== 'object') return false;
    return Boolean(
        String(fields.projectIdInput || '').trim() ||
        String(fields.mainCategory || '').trim() ||
        String(fields.subCategory || '').trim() ||
        String(fields.projectName || '').trim() ||
        String(fields.location || '').trim() ||
        String(fields.startDate || '').trim() ||
        String(fields.endDate || '').trim() ||
        parseSafeNumber(fields.targetPeople) > 0 ||
        parseSafeNumber(fields.approvedBudget) > 0
    );
}

function isFormInEditExistingMode() {
    const badge = document.getElementById('formStatusBadge');
    return Boolean(badge && !badge.classList.contains('hidden') && badge.innerText.includes('โหมดแก้ไขข้อมูล'));
}

function scheduleFormDraftSave() {
    if (!isLoggedIn() || !canWriteAnyProject() || isProgrammaticFormFill || isFormInEditExistingMode()) return;
    clearTimeout(formDraftSaveTimer);
    formDraftSaveTimer = setTimeout(() => {
        if (!isLoggedIn() || !canWriteAnyProject() || isProgrammaticFormFill || isFormInEditExistingMode()) return;
        const fields = getFormDraftFieldSnapshot();
        if (!hasMeaningfulDraftContent(fields)) return;
        try {
            localStorage.setItem(FORM_DRAFT_STORAGE_KEY, JSON.stringify({
                username: currentUser.username,
                savedAt: new Date().toISOString(),
                fields
            }));
        } catch (err) {}
    }, 500);
}

function formatDraftSavedTime(isoStr) {
    const d = new Date(isoStr);
    if (isNaN(d.getTime())) return 'ก่อนหน้านี้';
    const now = new Date();
    const hhmm = d.toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' }) + ' น.';
    if (d.toDateString() === now.toDateString()) return `วันนี้ เวลา ${hhmm}`;
    const datePart = d.toLocaleDateString('th-TH', { day: 'numeric', month: 'short' });
    return `${datePart} เวลา ${hhmm}`;
}

function checkAndShowFormDraftBanner() {
    const banner = document.getElementById('formDraftBanner');
    const timeEl = document.getElementById('formDraftTime');
    if (!banner) return;
    try {
        const raw = localStorage.getItem(FORM_DRAFT_STORAGE_KEY);
        if (!raw) { banner.classList.add('hidden'); return; }
        const draft = JSON.parse(raw);
        if (!draft || !currentUser || draft.username !== currentUser.username || !hasMeaningfulDraftContent(draft.fields)) {
            banner.classList.add('hidden');
            return;
        }
        if (timeEl) timeEl.innerText = formatDraftSavedTime(draft.savedAt);
        banner.classList.remove('hidden');
    } catch (err) {
        banner.classList.add('hidden');
    }
}

function restoreFormDraft() {
    try {
        const raw = localStorage.getItem(FORM_DRAFT_STORAGE_KEY);
        if (!raw) { showToast('ไม่พบฉบับร่างในเครื่อง', true); return; }
        const draft = JSON.parse(raw);
        if (!draft || !currentUser || draft.username !== currentUser.username || !draft.fields) {
            showToast('ไม่พบฉบับร่างสำหรับบัญชีนี้', true);
            return;
        }
        populateSingleFormFields(draft.fields, { resetProgress: false });
        if (draft.fields.projectIdInput && String(draft.fields.projectIdInput).length === 5) {
            lookupExistingProjectById();
        }
        document.getElementById('formDraftBanner')?.classList.add('hidden');
        showToast('กู้คืนฉบับร่างเรียบร้อยแล้ว');
    } catch (err) {
        showToast('ไม่สามารถกู้คืนฉบับร่างได้', true);
    }
}

function clearFormDraft() {
    clearTimeout(formDraftSaveTimer);
    try { localStorage.removeItem(FORM_DRAFT_STORAGE_KEY); } catch (err) {}
    document.getElementById('formDraftBanner')?.classList.add('hidden');
}

function discardFormDraft() {
    clearFormDraft();
    showToast('ล้างฉบับร่างที่ค้างไว้เรียบร้อยแล้ว');
}

const singleProjectFormEl = document.getElementById('projectForm');
if (singleProjectFormEl) {
    singleProjectFormEl.addEventListener('input', scheduleFormDraftSave);
    singleProjectFormEl.addEventListener('change', scheduleFormDraftSave);
}

// --- 2.3 Bulk Status Update (Desktop Table) ---
function canUseBulkUpdate() {
    return isLoggedIn() && canWriteAnyProject();
}

function onBulkFieldTypeChange() {
    const typeEl = document.getElementById('bulkFieldType');
    const targetEl = document.getElementById('bulkTargetStatus');
    if (!typeEl || !targetEl) return;
    if (typeEl.value === 'payment') {
        targetEl.innerHTML = [
            { val: 'อยู่ระหว่างดำเนินงาน', label: '1. อยู่ระหว่างดำเนินงาน' },
            { val: '__WAITING_PAY__', label: '2. รอเบิกจ่าย (สมาคม / กกท. อัตโนมัติ)' },
            { val: 'ส่งเบิกจ่าย', label: '3. ส่งเบิกจ่าย' },
            { val: 'โอนเงินแล้ว', label: '4. โอนเงินแล้ว' },
            { val: 'ส่งเงินคืน', label: '5. ส่งเงินคืน' }
        ].map(opt => `<option value="${escapeHtml(opt.val)}">${escapeHtml(opt.label)}</option>`).join('');
    } else {
        targetEl.innerHTML = [
            { val: 'ตรวจคำขอ (โดยกองทุน)', label: '1. ตรวจคำขอ (โดยกองทุน)' },
            { val: 'ตรวจคำขอ (โดยผจก.)', label: '2. ตรวจคำขอ (โดยผจก.)' },
            { val: 'ส่งกลับเพื่อปรับปรุง (โดยผจก.)', label: '3. ส่งกลับเพื่อปรับปรุง (โดยผจก.)' },
            { val: 'เสร็จสิ้นการพิจารณา (MOU แล้ว)', label: '4. เสร็จสิ้นการพิจารณา (MOU แล้ว)' },
            { val: '__IN_PROGRESS__', label: '5. ดำเนินงาน (โดยสมาคม / กกท. อัตโนมัติ)' },
            { val: 'ดำเนินงานเสร็จสิ้น', label: '6. ดำเนินงานเสร็จสิ้น' },
            { val: 'ยกเลิก', label: '7. ยกเลิก' },
            { val: NOT_SUBMITTED_OP_STATUS, label: '8. ไม่ส่งจัดอบรม' }
        ].map(opt => `<option value="${escapeHtml(opt.val)}">${escapeHtml(opt.label)}</option>`).join('');
    }
}
onBulkFieldTypeChange();

function toggleBulkRowSelect(projectId, isChecked) {
    if (!canUseBulkUpdate()) return;
    const cleanId = String(projectId || '').trim();
    if (!cleanId) return;
    if (isChecked) selectedBulkIds.add(cleanId);
    else selectedBulkIds.delete(cleanId);
    const totalPages = Math.max(Math.ceil(finalDataForTable.length / itemsPerPage), 1);
    const safePage = Math.min(Math.max(currentPage, 1), totalPages);
    const startIdx = (safePage - 1) * itemsPerPage;
    renderTable(finalDataForTable.slice(startIdx, startIdx + itemsPerPage));
}

function toggleBulkSelectAllPage(isChecked) {
    if (!canUseBulkUpdate()) return;
    const startIdx = (currentPage - 1) * itemsPerPage;
    const pageData = finalDataForTable.slice(startIdx, startIdx + itemsPerPage);
    pageData.forEach(item => {
        if (!canUserEditItem(item)) return;
        if (isChecked) selectedBulkIds.add(item.ID);
        else selectedBulkIds.delete(item.ID);
    });
    renderTable(pageData);
}

function clearBulkSelection() {
    selectedBulkIds.clear();
    const startIdx = (currentPage - 1) * itemsPerPage;
    if (Array.isArray(finalDataForTable) && finalDataForTable.length > 0 && currentDataView === 'table') {
        renderTable(finalDataForTable.slice(startIdx, startIdx + itemsPerPage));
    } else {
        syncBulkSelectionUI([]);
    }
}

function pruneBulkSelectionToDataset(visibleDataset) {
    if (selectedBulkIds.size === 0) return;
    const visibleIds = new Set((visibleDataset || []).map(i => i.ID));
    Array.from(selectedBulkIds).forEach(id => {
        if (!visibleIds.has(id)) selectedBulkIds.delete(id);
    });
}

function syncBulkSelectionUI(pageData) {
    const bar = document.getElementById('bulkActionBar');
    const countEl = document.getElementById('bulkSelectedCount');
    const selectAllEl = document.getElementById('bulkSelectAllCheckbox');
    const allowed = canUseBulkUpdate();

    if (!allowed) selectedBulkIds.clear();
    if (countEl) countEl.innerText = selectedBulkIds.size.toLocaleString();
    if (bar) {
        bar.classList.toggle('hidden', !allowed || selectedBulkIds.size === 0);
    }
    if (selectAllEl) {
        const editableOnPage = (pageData || []).filter(item => canUserEditItem(item));
        if (!allowed || editableOnPage.length === 0) {
            selectAllEl.checked = false;
            selectAllEl.indeterminate = false;
            selectAllEl.disabled = true;
        } else {
            const checkedCount = editableOnPage.filter(item => selectedBulkIds.has(item.ID)).length;
            selectAllEl.disabled = false;
            selectAllEl.checked = checkedCount === editableOnPage.length;
            selectAllEl.indeterminate = checkedCount > 0 && checkedCount < editableOnPage.length;
        }
    }
}

async function applyBulkStatusUpdate() {
    if (!isLoggedIn()) { openLoginModal(); return; }
    if (!canWriteAnyProject()) { showToast('บัญชีนี้ไม่มีสิทธิ์แก้ไขข้อมูลโครงการ', true); return; }
    if (selectedBulkIds.size === 0) { showToast('กรุณาเลือกอย่างน้อย 1 โครงการก่อน', true); return; }

    const fieldType = (document.getElementById('bulkFieldType') || {}).value || 'operation';
    const targetEl = document.getElementById('bulkTargetStatus');
    const targetVal = targetEl ? targetEl.value : '';
    const targetLabel = targetEl && targetEl.selectedIndex >= 0 ? targetEl.options[targetEl.selectedIndex].text : targetVal;

    const selectedItems = globalData.filter(d => selectedBulkIds.has(d.ID) && canUserEditItem(d));
    if (selectedItems.length === 0) {
        showToast('ไม่พบรายการที่เลือกอยู่ในขอบเขตสิทธิ์ของคุณ', true);
        clearBulkSelection();
        return;
    }

    const updatesToSend = [];
    const skippedLocked = [];
    let unchangedCount = 0;

    selectedItems.forEach(item => {
        const isAssoc = (item.Main_Category || '').includes('สมาคมกีฬา');
        const curNormOp = normalizeOperationStatus(item.Operation_Status, item.Main_Category);
        const curNormPay = resolvePaymentForOpChange(curNormOp, item.Payment_Status, isAssoc);

        if (fieldType === 'operation') {
            const newOp = (targetVal === '__IN_PROGRESS__')
                ? (isAssoc ? 'ดำเนินงาน (โดยสมาคม)' : 'ดำเนินงาน (โดย กกท.)')
                : targetVal;
            const newPay = resolvePaymentForOpChange(newOp, curNormPay, isAssoc);
            if (curNormOp === newOp && curNormPay === newPay) {
                unchangedCount++;
                return;
            }
            updatesToSend.push({ item, newOp, newPay });
        } else {
            const newPay = (targetVal === '__WAITING_PAY__') ? getWaitingPayLabel(isAssoc) : targetVal;
            const allowedPays = getAllowedPaymentStatuses(curNormOp, isAssoc);
            if (!allowedPays.includes(newPay)) {
                skippedLocked.push(`${item.ID} (สถานะงาน "${curNormOp}" ไม่อนุญาต)`);
                return;
            }
            if (curNormPay === newPay) {
                unchangedCount++;
                return;
            }
            updatesToSend.push({ item, newOp: curNormOp, newPay });
        }
    });

    if (updatesToSend.length === 0) {
        const reasons = [];
        if (skippedLocked.length > 0) reasons.push(`ติดล็อกตามเงื่อนไขสถานะงาน ${skippedLocked.length} รายการ:\n- ${skippedLocked.slice(0, 5).join('\n- ')}`);
        if (unchangedCount > 0) reasons.push(`อยู่ในสถานะนี้อยู่แล้ว ${unchangedCount} รายการ`);
        alert('ไม่มีรายการที่ต้องอัปเดต\n\n' + reasons.join('\n'));
        return;
    }

    let confirmMsg = `ยืนยันเปลี่ยนสถานะพร้อมกัน ${updatesToSend.length} รายการ\nเป็น: ${targetLabel}`;
    if (fieldType === 'operation') {
        confirmMsg += '\n(ระบบจะปรับ "สถานะการเบิกจ่าย" ที่ผูกกันให้อัตโนมัติตาม Logic 8+6)';
    }
    if (skippedLocked.length > 0) {
        confirmMsg += `\n\n⚠️ ข้ามอัตโนมัติ ${skippedLocked.length} รายการที่ติดล็อกตามเงื่อนไขสถานะงาน:\n- ${skippedLocked.slice(0, 5).join('\n- ')}${skippedLocked.length > 5 ? `\n...และอีก ${skippedLocked.length - 5} รายการ` : ''}`;
    }
    if (!confirm(confirmMsg)) return;

    const btn = document.getElementById('btnApplyBulkStatus');
    const origText = btn ? btn.innerText : '✅ อัปเดตสถานะที่เลือก';
    if (btn) {
        if (btn.disabled) return;
        btn.innerText = `กำลังอัปเดต ${updatesToSend.length} รายการ...`;
        btn.disabled = true;
    }

    const batchPayloads = updatesToSend.map(({ item, newOp, newPay }) => ({
        projectId: item.ID,
        mainCategory: item.Main_Category || '',
        subCategory: item.Sub_Category || '',
        projectLevel: normalizeProjectLevel(item.Project_Level),
        trainingLevel: normalizeTrainingLevel(item.Training_Level),
        projectActivity: item.Project_Activity || '-',
        projectName: item.Project_Name || '-',
        location: item.Location || '-',
        startDate: item.Start_Date || '-',
        endDate: item.End_Date || '-',
        targetPeople: parseSafeNumber(item.Target_People),
        passedPeople: parseSafeNumber(item.Passed_People),
        approvedBudget: parseSafeNumber(item.Approved_Budget),
        usedBudget: parseSafeNumber(item.Used_Budget),
        operationStatus: newOp,
        paymentStatus: newPay,
        pdfBase64: null,
        pdfFileName: null
    }));

    try {
        const result = await fetchWithRetry(SCRIPT_URL, {
            method: 'POST',
            body: JSON.stringify({ action: 'saveProjects', token: authToken, isBatch: true, items: batchPayloads }),
            headers: { 'Content-Type': 'text/plain;charset=utf-8' }
        }, 6, 2200, btn);

        if (handleUnauthorizedResponse(result)) return;
        if (result.status === 'success') {
            updatesToSend.forEach(({ item, newOp, newPay }) => {
                item.Operation_Status = newOp;
                item.Payment_Status = newPay;
                if (result.updatedBy) item.Updated_By = result.updatedBy;
                if (result.lastUpdated) item.Last_Updated = result.lastUpdated;
            });
            clearBulkSelection();
            refreshDashboardAfterEdit();
            updateLastSyncTimestamp();
            showToast(`อัปเดตสถานะสำเร็จ ${updatesToSend.length} รายการ${skippedLocked.length ? ` (ข้าม ${skippedLocked.length} รายการที่ติดล็อก)` : ''}`);
        } else {
            alert('เกิดข้อผิดพลาดในการอัปเดตหลายรายการ: ' + result.message);
        }
    } catch (error) {
        alert('ส่งข้อมูลไม่สำเร็จ กรุณาตรวจสอบสัญญาณอินเทอร์เน็ตแล้วลองใหม่');
    } finally {
        if (btn) {
            btn.innerText = origText;
            btn.disabled = false;
        }
    }
}
