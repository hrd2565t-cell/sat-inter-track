const fs = require('fs');
const vm = require('vm');
const assert = require('assert');
const path = require('path');
const crypto = require('crypto');

const ROOT = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
const gas = fs.readFileSync(path.join(ROOT, 'gas/รหัส.js'), 'utf8');
const cssPath = path.join(ROOT, 'css/styles.css');

const MODULE_FILES = [
  'js/01-core-export.js',
  'js/02-auth-admin.js',
  'js/03-master-tracker.js',
  'js/04-forms-dashboard.js',
  'js/05-map-productivity.js',
  'js/06-trainees.js',
  'js/07-personnel-batch.js',
  'js/08-pwa-master-init.js',
  'js/09-pathway-l1l3.js'
];

console.log('=== 1. HTML & CSS Build Checks ===');
assert(!html.includes('cdn.tailwindcss.com'), 'index.html must not load runtime cdn.tailwindcss.com');
assert(html.includes('href="css/styles.css"'), 'index.html must link compiled css/styles.css');
assert(!/<script(?![^>]*\bsrc=)[^>]*>[\s\S]{500,}<\/script>/i.test(html), 'index.html must not have large inline <script>');

const scriptTags = [...html.matchAll(/<script\s+defer\s+src="(js\/[^"]+)"><\/script>/g)].map(m => m[1]);
assert.deepStrictEqual(scriptTags, MODULE_FILES, 'index.html must defer-load all 8 modules in exact order');

const htmlIds = [...html.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]);
const dupIds = htmlIds.filter((id, i) => htmlIds.indexOf(id) !== i);
assert.deepStrictEqual(dupIds, [], `Duplicate HTML IDs found: ${dupIds.join(', ')}`);

assert(fs.existsSync(cssPath), 'Compiled css/styles.css must exist');
const css = fs.readFileSync(cssPath, 'utf8');
assert(css.length > 5000, 'Compiled css/styles.css looks unexpectedly small');
['.shadow-xs', '.gantt-bar', '.admin-inline-select', '.bg-blue-900', '.hidden'].forEach(tok => {
  assert(css.includes(tok), `Compiled css/styles.css missing required selector: ${tok}`);
});
console.log(`PASS: index.html (${(Buffer.byteLength(html, 'utf8') / 1024).toFixed(1)} KB, ${htmlIds.length} unique IDs), css/styles.css (${(Buffer.byteLength(css, 'utf8') / 1024).toFixed(1)} KB)`);

console.log('\n=== 2. SW Precache & GAS Checks ===');
new vm.Script(sw, { filename: 'sw.js' });
new vm.Script(gas, { filename: 'gas/รหัส.js' });
MODULE_FILES.forEach(f => {
  assert(sw.includes(`'./${f}'`), `sw.js PRECACHE_ASSETS missing ./${f}`);
});
assert(sw.includes("'./css/styles.css'"), 'sw.js PRECACHE_ASSETS missing ./css/styles.css');

const gasFns = [...gas.matchAll(/^function\s+([A-Za-z0-9_$]+)\s*\(/gm)].map(m => m[1]);
assert.deepStrictEqual(gasFns.filter((n, i) => gasFns.indexOf(n) !== i), []);
assert(gas.includes('deleteTraineesBatch'), 'gas/รหัส.js missing deleteTraineesBatch action');
assert(gas.includes('listDeletedTrainees'), 'gas/รหัส.js missing listDeletedTrainees action');
assert(gas.includes('restoreDeletedTrainees'), 'gas/รหัส.js missing restoreDeletedTrainees action');
assert(gas.includes('deleteSheetRowIndicesFast'), 'gas/รหัส.js missing deleteSheetRowIndicesFast helper');
assert(gas.includes('payload.targetProjectId || payload.projectId'), 'gas/รหัส.js deleteTraineesBatch should accept targetProjectId');
assert(gas.includes('action && action !== "saveProjects"'), 'gas/รหัส.js must guard against unknown actions falling through to saveProjects');
assert(gas.includes('getPublicPersonnelSummary'), 'gas/รหัส.js missing getPublicPersonnelSummary action');
assert(gas.includes('computePublicPersonnelSummary'), 'gas/รหัส.js missing computePublicPersonnelSummary helper');
assert(gas.includes('makeProjectDedupTracker'), 'gas/รหัส.js missing makeProjectDedupTracker helper');
assert(gas.includes('computePreviewCidToken'), 'gas/รหัส.js missing computePreviewCidToken helper');
assert(gas.includes('ASSOC_YEAR_STATUS_SHEET_NAME'), 'gas/รหัส.js missing ASSOC_YEAR_STATUS_SHEET_NAME');
assert(gas.includes('loadAssocYearStatusesCore'), 'gas/รหัส.js missing loadAssocYearStatusesCore');
assert(gas.includes('setAssocYearStatusCore'), 'gas/รหัส.js missing setAssocYearStatusCore');
assert(gas.includes('setAssociationYearStatus'), 'gas/รหัส.js missing setAssociationYearStatus action');
console.log(`PASS: sw.js precaches CSS + all ${MODULE_FILES.length} modules, gas/รหัส.js OK (${gasFns.length} fns, 0 duplicates)`);

console.log('\n=== 3. Modular JS Syntax, Duplicate & Cross-Module Runtime Checks ===');
let allFeFns = [];
const moduleSources = MODULE_FILES.map(f => {
  const src = fs.readFileSync(path.join(ROOT, f), 'utf8');
  new vm.Script(src, { filename: f });
  const fns = [...src.matchAll(/^[ \t]*(?:async\s+)?function\s+([A-Za-z0-9_$]+)\s*\(/gm)].map(m => m[1]);
  allFeFns = allFeFns.concat(fns);
  return { file: f, src };
});
const dupFeFns = allFeFns.filter((n, i) => allFeFns.indexOf(n) !== i);
assert.deepStrictEqual(dupFeFns, [], `Duplicate FE functions across modules: ${dupFeFns.join(', ')}`);
console.log(`PASS: All 8 JS modules syntax OK (${allFeFns.length} functions total, 0 duplicates)`);

// Execute all 8 modules sequentially in a single VM context with minimal DOM/Browser mocks
const elements = {};
function makeMockEl(id) {
  return {
    id,
    value: '',
    innerText: '',
    innerHTML: '',
    disabled: false,
    checked: false,
    dataset: {},
    style: {},
    options: [],
    classList: { contains: () => true, add: () => {}, remove: () => {}, toggle: () => {} },
    querySelector: () => null,
    querySelectorAll: () => [],
    addEventListener: () => {},
    focus: () => {},
    setAttribute: () => {},
    getAttribute: () => '',
    setCustomValidity: () => {},
    reportValidity: () => true,
    getContext: () => ({})
  };
}
const mockStorage = () => {
  const s = {};
  return { getItem: k => s[k] ?? null, setItem: (k, v) => { s[k] = String(v); }, removeItem: k => { delete s[k]; } };
};

const browserCtx = vm.createContext({
  console, Date, Math, JSON, Set, Map, Array, Object, String, Number, Boolean, RegExp, Error, Promise, URLSearchParams,
  encodeURIComponent, decodeURIComponent, parseInt, parseFloat, isNaN, setTimeout, clearTimeout,
  sessionStorage: mockStorage(),
  localStorage: mockStorage(),
  navigator: { userAgent: 'node-test', platform: 'Win32', maxTouchPoints: 0, clipboard: { writeText: async () => {} } },
  location: { origin: 'http://localhost', search: '', href: 'http://localhost/' },
  matchMedia: () => ({ matches: false }),
  fetch: async () => ({ ok: true, json: async () => ({ status: 'success', data: [] }) }),
  alert: () => {},
  confirm: () => true,
  Chart: Object.assign(function() { return { destroy: () => {}, update: () => {} }; }, { register: () => {} }),
  ChartDataLabels: {},
  XLSX: {},
  L: {},
  addEventListener: () => {},
  window: null,
  document: {
    getElementById: (id) => {
      if (!elements[id]) elements[id] = makeMockEl(id);
      return elements[id];
    },
    querySelector: () => null,
    querySelectorAll: () => [],
    addEventListener: () => {},
    createElement: () => makeMockEl('tmp')
  }
});
browserCtx.window = browserCtx;

moduleSources.forEach(({ file, src }) => {
  // Replace final `initApp();` call so unit test controls lifecycle cleanly
  const prepared = file === 'js/08-pwa-master-init.js' ? src.replace(/\ninitApp\(\);\s*$/, '\n') : src;
  vm.runInContext(prepared, browserCtx, { filename: file });
});

// Verify cross-module calls work cleanly
browserCtx.applyMasterConfig({
  associations: ['สมาคม A', 'สมาคม B', 'สมาคมกีฬาฮอกกี้น้ำแข็งแห่งประเทศไทย'],
  coordinatorsMap: { 'นายมงคล ศัพทะนาวิน (พี่เบส)': ['สมาคมกีฬาฮอกกี้น้ำแข็งแห่งประเทศไทย'] },
  fiscalYears: ['2569', '2570', '2571', '2572']
}, { silent: true });

assert.strictEqual(
  browserCtx.getProjectCoordinatorTagInfo({
    Main_Category: 'การพัฒนาบุคลากรโดยสมาคมกีฬาแห่งประเทศไทย',
    Sub_Category: 'สมาคมกีฬาฮอกกี้น้ำแข็งแห่งประเทศไทย'
  }).text,
  '👤 ผู้ประสานงาน: พี่เบส'
);
assert(elements['btn-tracker'].innerText.includes('1 ท่าน'));
assert(elements['trackerFilterAllOption'].innerText.includes('3 สมาคม'));

// Verify Project_Level "อื่นๆ" & Training-Level Project Breakdown logic
assert.strictEqual(browserCtx.normalizeProjectLevel('อื่นๆ'), 'อื่นๆ');
assert.strictEqual(browserCtx.normalizeProjectLevel('other'), 'อื่นๆ');
assert.strictEqual(browserCtx.normalizeProjectLevel(''), '');
assert.deepStrictEqual(
  JSON.parse(JSON.stringify(browserCtx.getEffectiveProjectLevel({ Project_Level: 'อื่นๆ', Project_Name: 'อบรมระดับชาติ' }))),
  { level: 'อื่นๆ', source: 'manual' }
);
assert(browserCtx.getProjectLevelBadgeHtml({ Project_Level: 'อื่นๆ' }).includes('⚪ อื่นๆ'));

const sampleRows = [
  { Training_Level: 'L1', Project_Level: 'ระดับชาติ', Operation_Status: 'ดำเนินงานเสร็จสิ้น', Passed_People: 30, Target_People: 40 },
  { Training_Level: 'L1', Project_Level: 'ระดับนานาชาติ', Operation_Status: 'ตรวจคำขอ (โดยกองทุน)', Passed_People: 10, Target_People: 20 },
  { Training_Level: 'L1', Project_Level: 'อื่นๆ', Operation_Status: 'ดำเนินงาน (โดยสมาคม)', Passed_People: 5, Target_People: 15 },
  { Training_Level: 'L1', Project_Level: '', Project_Name: 'โครงการทั่วไป', Operation_Status: 'ตรวจคำขอ (โดยกองทุน)', Passed_People: 0, Target_People: 25 },
  { Training_Level: 'L1', Project_Level: 'ระดับชาติ', Operation_Status: 'ยกเลิก', Passed_People: 99, Target_People: 99 },
  { Training_Level: 'L2', Project_Level: 'ระดับชาติ', Operation_Status: 'ดำเนินงานเสร็จสิ้น', Passed_People: 12, Target_People: 15 }
];
const bd = browserCtx.computeTrainingLevelProjectBreakdown(sampleRows, 'L1');
assert.strictEqual(bd.totalCount, 4);
assert.strictEqual(bd.totalPassed, 45);
assert.strictEqual(bd.totalTarget, 100);
assert.strictEqual(bd.buckets['ระดับชาติ'].count, 1);
assert.strictEqual(bd.buckets['ระดับชาติ'].passed, 30);
assert.strictEqual(bd.buckets['ระดับชาติ'].target, 40);
assert.strictEqual(bd.buckets['ระดับนานาชาติ'].count, 1);
assert.strictEqual(bd.buckets['อื่นๆ'].count, 1);
assert.strictEqual(bd.buckets['อื่นๆ'].passed, 5);
assert.strictEqual(bd.buckets.unspecified.count, 1);
assert.strictEqual(bd.buckets.unspecified.target, 25);

// Verify Project-Level Tab summary, budgets, L1-L3 breakdown, Role L1-L3 breakdown & filterTableDataset parity
const richRows = [
  { ID: 'NSDF-70-01/00001', Main_Category: 'การพัฒนาบุคลากรโดยสมาคมกีฬาแห่งประเทศไทย', Project_Activity: 'อบรมผู้ฝึกสอน', Project_Name: 'โค้ช L1', Project_Level: 'ระดับชาติ', Training_Level: 'L1', Operation_Status: 'ดำเนินงานเสร็จสิ้น', Passed_People: 30, Target_People: 40, Approved_Budget: 100000, Used_Budget: 80000 },
  { ID: 'NSDF-70-01/00002', Main_Category: 'การพัฒนาบุคลากรโดยสมาคมกีฬาแห่งประเทศไทย', Project_Activity: 'อบรมผู้ตัดสิน', Project_Name: 'ผู้ตัดสิน L1', Project_Level: 'ระดับชาติ', Training_Level: 'L1', Operation_Status: 'ตรวจคำขอ (โดยกองทุน)', Passed_People: 10, Target_People: 20, Approved_Budget: 50000, Used_Budget: 10000 },
  { ID: 'NSDF-70-01/00003', Main_Category: 'การพัฒนาบุคลากรโดยสมาคมกีฬาแห่งประเทศไทย', Project_Activity: 'ส่งบุคลากรไปต่างประเทศ', Project_Name: 'ส่งออก L1', Project_Level: 'ระดับนานาชาติ', Training_Level: 'L1', Operation_Status: 'ดำเนินงาน (โดยสมาคม)', Passed_People: 5, Target_People: 10, Approved_Budget: 300000, Used_Budget: 150000 },
  { ID: 'NSDF-70-01/00004', Main_Category: 'การพัฒนาบุคลากรโดยสมาคมกีฬาแห่งประเทศไทย', Project_Activity: 'บุคลากรกีฬาเฉพาะทาง', Project_Name: 'เฉพาะทาง L1', Project_Level: 'อื่นๆ', Training_Level: 'L1', Operation_Status: 'ดำเนินงาน (โดยสมาคม)', Passed_People: 8, Target_People: 12, Approved_Budget: 75000, Used_Budget: 25000 },
  { ID: 'NSDF-70-01/00005', Main_Category: 'การพัฒนาบุคลากรโดยการกีฬาแห่งประเทศไทย', Project_Activity: '-', Project_Name: '-', Sub_Category: 'หลักสูตร กกท.', Project_Level: '', Training_Level: 'L1', Operation_Status: 'ดำเนินงานเสร็จสิ้น', Passed_People: 15, Target_People: 15, Approved_Budget: 40000, Used_Budget: 40000 },
  { ID: 'NSDF-70-01/00006', Main_Category: 'การพัฒนาบุคลากรโดยสมาคมกีฬาแห่งประเทศไทย', Project_Activity: 'อบรมผู้ฝึกสอน', Project_Name: 'ยกเลิก L1', Project_Level: 'ระดับชาติ', Training_Level: 'L1', Operation_Status: 'ยกเลิก', Passed_People: 99, Target_People: 99, Approved_Budget: 999000, Used_Budget: 999000 },
  { ID: 'NSDF-70-01/00007', Main_Category: 'การพัฒนาบุคลากรโดยสมาคมกีฬาแห่งประเทศไทย', Project_Activity: 'อบรมผู้ฝึกสอน', Project_Name: 'โค้ช L2', Project_Level: 'ระดับชาติ', Training_Level: 'L2', Operation_Status: 'ดำเนินงานเสร็จสิ้น', Passed_People: 20, Target_People: 25, Approved_Budget: 120000, Used_Budget: 110000 }
];

const plSum = browserCtx.computeProjectLevelSummary(richRows);
assert.strictEqual(plSum.totalCount, 6);
assert.strictEqual(plSum.buckets['ระดับชาติ'].count, 3);
assert.strictEqual(plSum.buckets['ระดับชาติ'].approvedBudget, 270000);
assert.strictEqual(plSum.buckets['ระดับชาติ'].usedBudget, 200000);
assert.strictEqual(plSum.buckets['ระดับนานาชาติ'].count, 1);
assert.strictEqual(plSum.buckets['ระดับนานาชาติ'].approvedBudget, 300000);
assert.strictEqual(plSum.buckets['ระดับนานาชาติ'].usedBudget, 150000);
assert.strictEqual(plSum.buckets['อื่นๆ'].count, 1);
assert.strictEqual(plSum.buckets['อื่นๆ'].approvedBudget, 75000);
assert.strictEqual(plSum.buckets['อื่นๆ'].usedBudget, 25000);
assert.strictEqual(plSum.buckets.unspecified.count, 1);
assert.strictEqual(plSum.buckets.unspecified.approvedBudget, 40000);
assert.strictEqual(plSum.buckets.unspecified.usedBudget, 40000);
assert.strictEqual(plSum.totalApprovedBudget, 685000);
assert.strictEqual(plSum.totalUsedBudget, 415000);

const plTierBd = browserCtx.computeProjectLevelTrainingBreakdown(richRows, 'ระดับชาติ');
assert.strictEqual(plTierBd.totalCount, 3);
assert.strictEqual(plTierBd.buckets.L1.count, 2);
assert.strictEqual(plTierBd.buckets.L2.count, 1);
assert.strictEqual(plTierBd.buckets.L1.passed, 40);
assert.strictEqual(plTierBd.buckets.L1.target, 60);
assert.strictEqual(plTierBd.buckets.L1.approvedBudget, 150000);
assert.strictEqual(plTierBd.buckets.L1.usedBudget, 90000);
assert.strictEqual(plTierBd.buckets.L2.approvedBudget, 120000);
assert.strictEqual(plTierBd.buckets.L2.usedBudget, 110000);
assert.strictEqual(plTierBd.totalApprovedBudget, 270000);
assert.strictEqual(plTierBd.totalUsedBudget, 200000);

const roleBd = browserCtx.computeTrainingLevelRoleBreakdown(richRows, 'L1');
assert.strictEqual(roleBd.totalCount, 5);
assert.strictEqual(roleBd.buckets.coach.count, 1);
assert.strictEqual(roleBd.buckets.referee.count, 1);
assert.strictEqual(roleBd.buckets.abroad.count, 1);
assert.strictEqual(roleBd.buckets.specialist.count, 1);
assert.strictEqual(roleBd.buckets.other.count, 1); // SAT row belongs in other so sum === 5!
const roleSumCount = ['coach', 'referee', 'abroad', 'specialist', 'other'].reduce((s, k) => s + roleBd.buckets[k].count, 0);
assert.strictEqual(roleSumCount, roleBd.totalCount, 'Role 5-group sum MUST match L1 card count 100%');

const roleTierBd = browserCtx.computeRoleTrainingBreakdown(richRows, 'coach');
assert.strictEqual(roleTierBd.totalCount, 2);
assert.strictEqual(roleTierBd.totalPassed, 50);
assert.strictEqual(roleTierBd.totalTarget, 65);
assert.strictEqual(roleTierBd.totalApprovedBudget, 220000);
assert.strictEqual(roleTierBd.totalUsedBudget, 190000);
assert.strictEqual(roleTierBd.buckets.L1.count, 1);
assert.strictEqual(roleTierBd.buckets.L1.passed, 30);
assert.strictEqual(roleTierBd.buckets.L1.target, 40);
assert.strictEqual(roleTierBd.buckets.L2.count, 1);
assert.strictEqual(roleTierBd.buckets.L2.passed, 20);
assert.strictEqual(roleTierBd.buckets.L2.target, 25);

const roleProjBd = browserCtx.computeRoleProjectBreakdown(richRows, 'coach');
assert.strictEqual(roleProjBd.totalCount, 2);
assert.strictEqual(roleProjBd.buckets['ระดับชาติ'].count, 2);
assert.strictEqual(roleProjBd.buckets['ระดับชาติ'].approvedBudget, 220000);

const plRoleBd = browserCtx.computeProjectLevelRoleBreakdown(richRows, 'ระดับชาติ');
assert.strictEqual(plRoleBd.totalCount, 3);
assert.strictEqual(plRoleBd.buckets.coach.count, 2);
assert.strictEqual(plRoleBd.buckets.referee.count, 1);
assert.strictEqual(plRoleBd.totalApprovedBudget, 270000);

// Verify end-to-end filterTableDataset parity for all 6 Style B 3x2 combinations
vm.runInContext('currentFilteredData = ' + JSON.stringify(richRows) + ';', browserCtx);
browserCtx.handleRoleCardClick('coach', 'ผู้ฝึกสอน');
assert.strictEqual(vm.runInContext('finalDataForTable.length', browserCtx), roleTierBd.totalCount);
browserCtx.handleRoleBreakdownClick('L1');
assert.strictEqual(vm.runInContext('finalDataForTable.length', browserCtx), roleTierBd.buckets.L1.count);
browserCtx.switchRoleBreakdownMode('projectLevel');
browserCtx.handleRoleProjectBreakdownClick('ระดับชาติ');
assert.strictEqual(vm.runInContext('finalDataForTable.length', browserCtx), roleProjBd.buckets['ระดับชาติ'].count);

browserCtx.handleTrainingLevelCardClick('L1', 'ระดับ L1 (พื้นฐาน)');
assert.strictEqual(vm.runInContext('finalDataForTable.length', browserCtx), 5);
browserCtx.handleTrainingLevelRoleBreakdownClick('coach', '📣 อบรมผู้ฝึกสอน');
assert.strictEqual(vm.runInContext('finalDataForTable.length', browserCtx), roleBd.buckets.coach.count);
browserCtx.switchTrainingLevelBreakdownMode('projectLevel');
browserCtx.handleTrainingLevelBreakdownClick('ระดับชาติ');
assert.strictEqual(vm.runInContext('finalDataForTable.length', browserCtx), 2);

browserCtx.handleProjectLevelCardClick('ระดับชาติ', '🇹🇭 ระดับชาติ');
assert.strictEqual(vm.runInContext('finalDataForTable.length', browserCtx), plSum.buckets['ระดับชาติ'].count);
browserCtx.handleProjectLevelBreakdownClick('L1');
assert.strictEqual(vm.runInContext('finalDataForTable.length', browserCtx), plTierBd.buckets.L1.count);
browserCtx.switchProjectLevelBreakdownMode('role');
browserCtx.handleProjectLevelRoleBreakdownClick('referee', '⚖️ อบรมผู้ตัดสิน');
assert.strictEqual(vm.runInContext('finalDataForTable.length', browserCtx), plRoleBd.buckets.referee.count);

// Verify Trainee Prefix/Name Parser, Header/Content Detection, Preview & Bulk Selection
const j = (v) => JSON.parse(JSON.stringify(v));
assert.deepStrictEqual(j(browserCtx.splitThaiFullName('นายโสภณ\u00A0ใจดี')), { prefix: 'นาย', firstName: 'โสภณ', lastName: 'ใจดี' });
assert.deepStrictEqual(j(browserCtx.splitThaiFullName('นางสาวเฌอปราง อารีย์กุล')), { prefix: 'นางสาว', firstName: 'เฌอปราง', lastName: 'อารีย์กุล' });
assert.deepStrictEqual(j(browserCtx.splitThaiFullName('นายเอกชัย มั่นคง')), { prefix: 'นาย', firstName: 'เอกชัย', lastName: 'มั่นคง' });
assert.deepStrictEqual(j(browserCtx.splitThaiFullName('นางสาวแพรวา สุขใจ')), { prefix: 'นางสาว', firstName: 'แพรวา', lastName: 'สุขใจ' });
assert.deepStrictEqual(j(browserCtx.splitThaiFullName('นายไพศาล ศรีสุข')), { prefix: 'นาย', firstName: 'ไพศาล', lastName: 'ศรีสุข' });
assert.deepStrictEqual(j(browserCtx.splitThaiFullName('นางสาวใบบัว ทองคำ')), { prefix: 'นางสาว', firstName: 'ใบบัว', lastName: 'ทองคำ' });
assert.deepStrictEqual(j(browserCtx.splitThaiFullName('ว่าที่ ร.ต.หญิง สมหญิง เก่งมาก')), { prefix: 'ว่าที่ ร.ต.หญิง', firstName: 'สมหญิง', lastName: 'เก่งมาก' });
assert.deepStrictEqual(j(browserCtx.splitThaiFullName('พ.ต.อ.สมชาย ใจดี')), { prefix: 'พ.ต.อ.', firstName: 'สมชาย', lastName: 'ใจดี' });
assert.strictEqual(browserCtx.inferGenderFromPrefix('ว่าที่ ร.ต.หญิง'), 'หญิง');
assert.strictEqual(browserCtx.inferGenderFromPrefix('พ.ต.อ.'), '');
assert.strictEqual(browserCtx.inferGenderFromPrefix('นาย'), 'ชาย');

// Header mapping + "ชื่อ" + "ชื่อสกุล" disambiguation + spaces/dashes
assert.strictEqual(browserCtx.mapTraineeHeaderNameToField('ลำดับที่'), 'ignore');
assert.strictEqual(browserCtx.mapTraineeHeaderNameToField('ชื่อ นามสกุล'), 'fullName');
assert.strictEqual(browserCtx.mapTraineeHeaderNameToField('ชื่อ – นามสกุล'), 'fullName');
assert.deepStrictEqual(
  j(browserCtx.detectTraineeColumnMappings([['ลำดับ', 'คำนำหน้า', 'ชื่อ', 'ชื่อสกุล', 'สังกัด']], true)),
  ['ignore', 'prefix', 'firstName', 'lastName', 'organization']
);

// Headerless detection (no fixed prefix trap when col 1 is index and col 2 has prefixed names)
assert.deepStrictEqual(
  j(browserCtx.detectTraineeColumnMappings([['1', 'นายโสภณ', 'ใจดี'], ['2', 'นางสาวฐิตินันท์', 'รักกีฬา']], false)),
  ['ignore', 'firstName', 'lastName']
);
assert.deepStrictEqual(
  j(browserCtx.detectTraineeColumnMappings([['1', 'นางสาวฐิตินันท์ ใจดี'], ['2', 'นายโสภณ รักกีฬา']], false)),
  ['ignore', 'fullName']
);

// Skip report title rows automatically when detecting Excel header row
assert.strictEqual(
  browserCtx.detectHeaderRowIndex([
    ['รายงานรายชื่อผู้ผ่านการอบรมโครงการ...'],
    ['สมาคมกีฬามวยสากลแห่งประเทศไทย'],
    ['ลำดับ', 'คำนำหน้า', 'ชื่อ', 'นามสกุล', 'สังกัด'],
    ['1', 'นาย', 'โสภณ', 'ใจดี', 'กกท.']
  ]),
  2
);

// Preview builder: prefix extraction when firstName & lastName separated + no dropping fullName + missingLastName warning
const previewTest = browserCtx.buildTraineeImportPreview([
  { firstName: 'นายโสภณ', lastName: 'ใจดี' },
  { firstName: 'สมเกียรติ', lastName: '' },
  { firstName: 'ฐิตินันท์', fullName: 'แสงแก้ว' }
], [], true, 'ผู้ฝึกสอน');
assert.strictEqual(previewTest[0].prefix, 'นาย');
assert.strictEqual(previewTest[0].firstName, 'โสภณ');
assert.strictEqual(previewTest[0].lastName, 'ใจดี');
assert.strictEqual(previewTest[0].gender, 'ชาย');
assert.strictEqual(previewTest[0]._missingLastName, false);
assert.strictEqual(previewTest[1]._missingLastName, true);
assert.strictEqual(previewTest[2].firstName, 'ฐิตินันท์');
assert.strictEqual(previewTest[2].lastName, 'แสงแก้ว');
assert.strictEqual(previewTest[2]._missingLastName, false);

// Single form blur auto-split
const stPrefEl = browserCtx.document.getElementById('stPrefix');
const stFirstEl = browserCtx.document.getElementById('stFirstName');
const stLastEl = browserCtx.document.getElementById('stLastName');
const stGenEl = browserCtx.document.getElementById('stGender');
stPrefEl.value = '';
stFirstEl.value = 'นายโสภณ ใจดี';
stLastEl.value = '';
stGenEl.dataset = {};
stGenEl.value = '';
browserCtx.onSingleTraineeFirstNameBlur();
assert.strictEqual(stPrefEl.value, 'นาย');
assert.strictEqual(stFirstEl.value, 'โสภณ');
assert.strictEqual(stLastEl.value, 'ใจดี');
assert.strictEqual(stGenEl.value, 'ชาย');

// Bulk selection toggles
vm.runInContext('activeTraineesList = [{traineeId:"TR-1", prefix:"นาย", firstName:"โสภณ", lastName:"ใจดี"}, {traineeId:"TR-2", prefix:"นางสาว", firstName:"ฐิตินันท์", lastName:"แสงแก้ว"}]; activeTraineesCanEdit = true;', browserCtx);
browserCtx.toggleSelectAllTrainees(true);
assert.strictEqual(vm.runInContext('selectedTraineeIds.size', browserCtx), 2);
browserCtx.toggleTraineeSelection('TR-1', false);
assert.strictEqual(vm.runInContext('selectedTraineeIds.size', browserCtx), 1);
browserCtx.clearTraineeSelection();
assert.strictEqual(vm.runInContext('selectedTraineeIds.size', browserCtx), 0);

// Guest 1-Page Executive Snapshot PDF tests ('current' + breakdown sub-panel, and 'all3')
vm.runInContext('currentUser = null; activeDashboardInsightTab = "projectLevels"; selectedProjectLevelBreakdown = { projLevelKey: "ระดับชาติ", title: "🇹🇭 ระดับชาติ" }; selectedProjectBreakdownMode = "trainingLevel";', browserCtx);
const snapCurrent = browserCtx.buildDashboardSnapshotPdfHtml('current');
assert(snapCurrent.includes('ผู้เข้าชมทั่วไป'), 'Snapshot PDF must support Guest users');
assert(snapCurrent.includes('270,000 ฿'), 'Snapshot PDF current tab must show ระดับชาติ approved budget');
assert(snapCurrent.includes('300,000 ฿'), 'Snapshot PDF current tab must show ระดับนานาชาติ approved budget');
assert(snapCurrent.includes('แยกระดับหลักสูตรภายใน'), 'Snapshot PDF current tab must include open breakdown sub-panel');

const snapAll3 = browserCtx.buildDashboardSnapshotPdfHtml('all3');
assert(snapAll3.includes('สรุปโครงการจำแนกตามระดับโครงการ'), 'Snapshot PDF all3 must include Project Level section');
assert(snapAll3.includes('สรุปหลักสูตรการฝึกอบรมจำแนกตามระดับ L1–L3'), 'Snapshot PDF all3 must include Training Level section');
assert(snapAll3.includes('สรุปจำนวนบุคลากรสมาคมกีฬาฯ จำแนกตามประเภท'), 'Snapshot PDF all3 must include Personnel Role section');

// Sub-header auto-skip & per-row preview exclude/restore tests
const strippedSub = browserCtx.stripLeadingSubHeaderRows([
  { prefix: 'นาย/นาง/น.ส./ยศ', firstName: '', lastName: '' },
  { prefix: 'นาย', firstName: 'ธีรพงษ์', lastName: 'ลิ้มรักษา', citizenId: '1929900126131', province: 'กรุงเทพมหานคร' },
  { prefix: 'นางสาว', firstName: 'ฐิตินันท์', lastName: 'แสงแก้ว' }
]);
assert.strictEqual(strippedSub.skippedCount, 1);
assert.strictEqual(strippedSub.rows.length, 2);
assert.strictEqual(strippedSub.rows[0].firstName, 'ธีรพงษ์');

browserCtx.document.getElementById('traineesPasteHasHeader').checked = true;
browserCtx.document.getElementById('traineesPasteSkipDup').checked = true;
browserCtx.document.getElementById('traineesPasteInput').value = 'คำนำหน้า\tชื่อ\tนามสกุล\nนาย/นาง/น.ส./ยศ\t\t\nนาย\tธีรพงษ์\tลิ้มรักษา\nนางสาว\tฐิตินันท์\tแสงแก้ว';
browserCtx.parseTraineesPasteInput();
assert.strictEqual(vm.runInContext('parsedPasteTrainees.length', browserCtx), 2);
assert.strictEqual(vm.runInContext('parsedPasteTrainees[0].firstName', browserCtx), 'ธีรพงษ์');
browserCtx.removeTraineeImportPreviewRow('paste', 0);
assert.strictEqual(vm.runInContext('parsedPasteTrainees.length', browserCtx), 1);
assert.strictEqual(vm.runInContext('parsedPasteTrainees[0].firstName', browserCtx), 'ฐิตินันท์');
assert.strictEqual(vm.runInContext('parsedPasteTrainees[0].rowNo', browserCtx), 1);
browserCtx.restoreExcludedImportRows('paste');
assert.strictEqual(vm.runInContext('parsedPasteTrainees.length', browserCtx), 2);

// Deleted trainees trash selection toggles
vm.runInContext('deletedTraineesList = [{traineeId:"TR-DEL-1", prefix:"นาย", firstName:"สมชาย", lastName:"ใจดี", deletedAt:"2026-12-08 15:00:00", deletedBy:"Admin", deleteReason:"ลบ"}, {traineeId:"TR-DEL-2", prefix:"นางสาว", firstName:"สุดา", lastName:"รักกีฬา", deletedAt:"2026-12-08 15:00:00", deletedBy:"Admin", deleteReason:"ลบ"}]; activeTraineesCanEdit = true;', browserCtx);
browserCtx.toggleSelectAllDeletedTrainees(true);
assert.strictEqual(vm.runInContext('selectedDeletedTraineeIds.size', browserCtx), 2);
browserCtx.toggleDeletedTraineeSelection('TR-DEL-1', false);
assert.strictEqual(vm.runInContext('selectedDeletedTraineeIds.size', browserCtx), 1);
browserCtx.toggleSelectAllDeletedTrainees(false);
assert.strictEqual(vm.runInContext('selectedDeletedTraineeIds.size', browserCtx), 0);

// 5-Year L1-L3 Development Pathway tests
const pwAvail7 = browserCtx.getPathwayAvailableYears([
  { ID: 'NSDF-65-01/1' }, { ID: 'NSDF-66-01/1' }, { ID: 'NSDF-67-01/1' },
  { ID: 'NSDF-68-01/1' }, { ID: 'NSDF-69-01/1' }, { ID: 'NSDF-70-01/1' }, { ID: 'NSDF-71-01/1' }
]);
assert.deepStrictEqual(pwAvail7.defaultYears, ['2567', '2568', '2569', '2570', '2571']);
const pwAvail2 = browserCtx.getPathwayAvailableYears([{ ID: 'NSDF-69-01/1' }, { ID: 'NSDF-70-01/1' }]);
assert.deepStrictEqual(pwAvail2.defaultYears, ['2569', '2570']);

const pwSampleProjects = [
  // สมาคม A: L1 coach passed = 45, no L2 -> ready_l2; also has a cancelled L2 that MUST be ignored!
  { ID: 'NSDF-69-01/001', Main_Category: 'สมาคมกีฬา', Sub_Category: 'สมาคม A', Project_Name: 'อบรมผู้ฝึกสอน L1', Project_Activity: 'อบรมผู้ฝึกสอน', Training_Level: 'L1', Operation_Status: 'ดำเนินงานเสร็จสิ้น', Passed_People: 45, Target_People: 45, Approved_Budget: 100000, Used_Budget: 95000 },
  { ID: 'NSDF-70-01/002', Main_Category: 'สมาคมกีฬา', Sub_Category: 'สมาคม A', Project_Name: 'อบรมผู้ฝึกสอน L2', Project_Activity: 'อบรมผู้ฝึกสอน', Training_Level: 'L2', Operation_Status: 'ยกเลิก', Passed_People: 0, Target_People: 30, Approved_Budget: 120000, Used_Budget: 0 },
  // สมาคม A referee: L1 passed = 12 (<30) -> build_l1 when filtered by referee!
  { ID: 'NSDF-69-01/003', Main_Category: 'สมาคมกีฬา', Sub_Category: 'สมาคม A', Project_Name: 'อบรมผู้ตัดสิน L1', Project_Activity: 'อบรมผู้ตัดสิน', Training_Level: 'L1', Operation_Status: 'ดำเนินงานเสร็จสิ้น', Passed_People: 12, Target_People: 15, Approved_Budget: 50000, Used_Budget: 48000 },
  // สมาคม B: L1 passed = 40, L2 ongoing target = 30 -> in_progress (do NOT double-recommend L2!)
  { ID: 'NSDF-69-01/004', Main_Category: 'สมาคมกีฬา', Sub_Category: 'สมาคม B', Project_Name: 'อบรมโค้ช L1', Project_Activity: 'อบรมผู้ฝึกสอน', Training_Level: 'L1', Operation_Status: 'ดำเนินงานเสร็จสิ้น', Passed_People: 40, Target_People: 40, Approved_Budget: 90000, Used_Budget: 88000 },
  { ID: 'NSDF-70-01/005', Main_Category: 'สมาคมกีฬา', Sub_Category: 'สมาคม B', Project_Name: 'อบรมโค้ช L2', Project_Activity: 'อบรมผู้ฝึกสอน', Training_Level: 'L2', Operation_Status: 'ดำเนินงาน (โดยสมาคม)', Passed_People: 0, Target_People: 30, Approved_Budget: 140000, Used_Budget: 0 },
  // สมาคม C: L1=35, L2=20 actual, L3=0 -> ready_l3
  { ID: 'NSDF-69-01/006', Main_Category: 'สมาคมกีฬา', Sub_Category: 'สมาคม C', Project_Name: 'อบรมโค้ช L1', Project_Activity: 'อบรมผู้ฝึกสอน', Training_Level: 'L1', Operation_Status: 'ดำเนินงานเสร็จสิ้น', Passed_People: 35, Target_People: 35, Approved_Budget: 80000, Used_Budget: 75000 },
  { ID: 'NSDF-70-01/007', Main_Category: 'สมาคมกีฬา', Sub_Category: 'สมาคม C', Project_Name: 'อบรมโค้ช L2', Project_Activity: 'อบรมผู้ฝึกสอน', Training_Level: 'L2', Operation_Status: 'ดำเนินงานเสร็จสิ้น', Passed_People: 20, Target_People: 25, Approved_Budget: 110000, Used_Budget: 105000 },
  // สมาคม D: L1+L2+L3 -> complete; plus ไม่ส่งจัดอบรม that must be ignored
  { ID: 'NSDF-69-01/008', Main_Category: 'สมาคมกีฬา', Sub_Category: 'สมาคม D', Project_Name: 'โค้ช L1', Project_Activity: 'อบรมผู้ฝึกสอน', Training_Level: 'L1', Operation_Status: 'ดำเนินงานเสร็จสิ้น', Passed_People: 30, Target_People: 30, Approved_Budget: 60000, Used_Budget: 60000 },
  { ID: 'NSDF-69-01/009', Main_Category: 'สมาคมกีฬา', Sub_Category: 'สมาคม D', Project_Name: 'โค้ช L2', Project_Activity: 'อบรมผู้ฝึกสอน', Training_Level: 'L2', Operation_Status: 'ดำเนินงานเสร็จสิ้น', Passed_People: 18, Target_People: 20, Approved_Budget: 90000, Used_Budget: 90000 },
  { ID: 'NSDF-70-01/010', Main_Category: 'สมาคมกีฬา', Sub_Category: 'สมาคม D', Project_Name: 'โค้ช L3', Project_Activity: 'อบรมผู้ฝึกสอน', Training_Level: 'L3', Operation_Status: 'ดำเนินงาน (โดยสมาคม)', Passed_People: 0, Target_People: 15, Approved_Budget: 150000, Used_Budget: 0 },
  { ID: 'NSDF-70-01/011', Main_Category: 'สมาคมกีฬา', Sub_Category: 'สมาคม D', Project_Name: 'อบรมพิเศษ', Project_Activity: 'อบรมผู้ฝึกสอน', Training_Level: 'L1', Operation_Status: 'ไม่ส่งจัดอบรม', Passed_People: 0, Target_People: 20, Approved_Budget: 0, Used_Budget: 0 },
  // SAT project excluded unless scope=all_with_sat
  { ID: 'NSDF-70-01/012', Main_Category: 'การพัฒนาบุคลากรโดยการกีฬาแห่งประเทศไทย', Sub_Category: 'หลักสูตร กกท.', Project_Name: 'อบรม L1', Project_Activity: 'อบรมผู้ฝึกสอน', Training_Level: 'L1', Operation_Status: 'ดำเนินงานเสร็จสิ้น', Passed_People: 50, Target_People: 50, Approved_Budget: 200000, Used_Budget: 190000 }
];
const pwMasterAssocs = ['สมาคม A', 'สมาคม B', 'สมาคม C', 'สมาคม D', 'สมาคม E (ว่าง)'];
const pwMatrixAll = browserCtx.computePathwayMatrixData(pwSampleProjects, {
  years: ['2569', '2570'],
  track: 'all',
  scope: 'assoc_all',
  thresholds: { minL1ForL2: 30, minL2ForL3: 15 },
  masterAssociations: pwMasterAssocs
});
assert.strictEqual(pwMatrixAll.rows.length, 5, 'assoc_all must include 0-project association');
const pwMap = Object.fromEntries(pwMatrixAll.rows.map(r => [r.entityName, r]));
assert.strictEqual(pwMap['สมาคม A'].status.code, 'ready_l2');
assert.strictEqual(pwMap['สมาคม A'].levels.L2.totalProjects, 0, 'Cancelled L2 must be excluded');
assert.strictEqual(pwMap['สมาคม A'].levels.L1.actualPeople, 57, 'All tracks sums coach(45)+referee(12)');
assert.strictEqual(pwMap['สมาคม B'].status.code, 'in_progress', 'Ongoing L2 must prevent duplicate ready_l2 recommendation');
assert.strictEqual(pwMap['สมาคม B'].levels.L2.ongoingTarget, 30);
assert.strictEqual(pwMap['สมาคม C'].status.code, 'ready_l3');
assert.strictEqual(pwMap['สมาคม D'].status.code, 'complete');
assert.strictEqual(pwMap['สมาคม D'].levels.L1.totalProjects, 1, 'ไม่ส่งจัดอบรม must be excluded');
assert.strictEqual(pwMap['สมาคม E (ว่าง)'].status.code, 'none');

// Track filter isolates referee vs coach
const pwMatrixRef = browserCtx.computePathwayMatrixData(pwSampleProjects, {
  years: ['2569', '2570'],
  track: 'referee',
  scope: 'assoc_active',
  thresholds: { minL1ForL2: 30, minL2ForL3: 15 },
  masterAssociations: pwMasterAssocs
});
assert.strictEqual(pwMatrixRef.rows.length, 1);
assert.strictEqual(pwMatrixRef.rows[0].entityName, 'สมาคม A');
assert.strictEqual(pwMatrixRef.rows[0].levels.L1.actualPeople, 12);
assert.strictEqual(pwMatrixRef.rows[0].status.code, 'build_l1');

// Lower threshold dynamically flips สมาคม A referee from build_l1 to ready_l2
const pwMatrixRefLow = browserCtx.computePathwayMatrixData(pwSampleProjects, {
  years: ['2569', '2570'],
  track: 'referee',
  scope: 'assoc_active',
  thresholds: { minL1ForL2: 10, minL2ForL3: 5 },
  masterAssociations: pwMasterAssocs
});
assert.strictEqual(pwMatrixRefLow.rows[0].status.code, 'ready_l2');

// Detail modal data & PDF builders (Guest-ready)
const pwDetailA = browserCtx.computeAssociationPathwayDetail(pwSampleProjects, 'สมาคม A', {
  years: ['2569', '2570'],
  thresholds: { minL1ForL2: 30, minL2ForL3: 15 }
});
assert.strictEqual(pwDetailA.tracks.coach.status.code, 'ready_l2');
assert.strictEqual(pwDetailA.tracks.referee.status.code, 'build_l1');
assert.strictEqual(pwDetailA.projects.length, 2);

vm.runInContext('globalData = ' + JSON.stringify(pwSampleProjects) + '; associations = ' + JSON.stringify(pwMasterAssocs) + '; currentUser = null;', browserCtx);
browserCtx.pathwayLastComputed = null;
const pwOverviewPdf = browserCtx.buildPathwayOverviewPdfHtml();
assert(pwOverviewPdf.includes('สมาคม A') && pwOverviewPdf.includes('พร้อมขึ้น L2'), 'Overview PDF must render association & status');
const pwAssocPdf = browserCtx.buildPathwayAssociationPdfHtml('สมาคม C');
assert(pwAssocPdf.includes('สมาคม C') && pwAssocPdf.includes('พร้อมขึ้น L3'), 'Association PDF must render Coach/Referee diagnosis');

// PDPA-safe Overview Personnel Summary (GAS computePublicPersonnelSummary + FE card rendering)
const gasCtx = vm.createContext({
  console, Date, Math, JSON, Set, Map, Array, Object, String, Number, Boolean, RegExp, Error,
  parseInt, parseFloat, isNaN
});
vm.runInContext(gas, gasCtx, { filename: 'gas/รหัส.js' });
const gasSampleRecords = [
  { traineeId: 'T1', projectId: 'NSDF-69-01/1', personKey: 'P1', firstName: 'สมชาย', lastName: 'A', fiscalYear: '2569', fiscalYearNum: 2569, trainingLevel: 'L1', mainCategory: 'สมาคมกีฬา', subCategory: 'สมาคม A', isPassed: true, startDate: '2025-11-01', createdAt: '2025-11-01 09:00:00' },
  { traineeId: 'T2', projectId: 'NSDF-70-01/2', personKey: 'P1', firstName: 'สมชาย', lastName: 'A', fiscalYear: '2570', fiscalYearNum: 2570, trainingLevel: 'L2', mainCategory: 'สมาคมกีฬา', subCategory: 'สมาคม A', isPassed: true, startDate: '2026-11-01', createdAt: '2026-11-01 09:00:00' },
  { traineeId: 'T3', projectId: 'NSDF-70-01/2', personKey: 'P2', firstName: 'สมหญิง', lastName: 'B', fiscalYear: '2570', fiscalYearNum: 2570, trainingLevel: 'L1', mainCategory: 'สมาคมกีฬา', subCategory: 'สมาคม A', isPassed: true, startDate: '2026-11-01', createdAt: '2026-11-01 09:00:00' },
  { traineeId: 'T4', projectId: 'NSDF-70-01/3', personKey: 'P3', firstName: 'วิชัย', lastName: 'C', fiscalYear: '2570', fiscalYearNum: 2570, trainingLevel: 'L1', mainCategory: 'การกีฬาแห่งประเทศไทย', subCategory: 'กกท.', isPassed: true, startDate: '2026-11-05', createdAt: '2026-11-05 09:00:00' },
  { traineeId: 'T5', projectId: 'NSDF-70-01/3', personKey: 'P4', firstName: 'ไม่ผ่าน', lastName: 'D', fiscalYear: '2570', fiscalYearNum: 2570, trainingLevel: 'L1', mainCategory: 'การกีฬาแห่งประเทศไทย', subCategory: 'กกท.', isPassed: false, startDate: '2026-11-05', createdAt: '2026-11-05 09:00:00' }
];
const pubSum = gasCtx.computePublicPersonnelSummary(gasSampleRecords, { supportedYears: ['2569', '2570'] });
assert.strictEqual(pubSum.hasAnyData, true);
assert.strictEqual(pubSum.projectsWithTrainees, 3);
assert.strictEqual(pubSum.byFilter['all|all'].uniquePersons, 3);
assert.strictEqual(pubSum.byFilter['all|all'].enrollments, 4);
assert.strictEqual(pubSum.byFilter['all|all'].newPersons, 2);
assert.strictEqual(pubSum.byFilter['all|all'].returningPersons, 1);
assert.strictEqual(pubSum.byFilter['all|all'].upgradedPersons, 1);
assert.strictEqual(pubSum.byFilter['2570|assoc'].uniquePersons, 2);
assert.strictEqual(pubSum.byFilter['2570|assoc'].newPersons, 1);
assert.strictEqual(pubSum.byFilter['2570|assoc'].returningPersons, 1);
assert.strictEqual(pubSum.byFilter['2570|sat'].uniquePersons, 1);
const serializedPubSum = JSON.stringify(pubSum);
['สมชาย', 'สมหญิง', 'วิชัย', 'directory', 'firstName', 'citizenId'].forEach(pii => {
  assert(!serializedPubSum.includes(pii), `Public summary MUST NOT contain PII token: ${pii}`);
});

// FE card selection & rendering tests (Guest, Filtered, Logged-In, Empty)
vm.runInContext('publicPersonnelSummaryCache = ' + serializedPubSum + '; currentUser = null; authToken = "";', browserCtx);
browserCtx.document.getElementById('globalFilterYear').value = '';
browserCtx.document.getElementById('globalFilterCategory').value = '';
browserCtx.renderDashboardPersonnelSummaryCard();
assert.strictEqual(elements['dash-pers-unique'].innerText, '3');
assert.strictEqual(elements['dash-pers-new'].innerText, '2');
assert.strictEqual(elements['dash-pers-returning'].innerText, '1');
assert.strictEqual(elements['dash-pers-upgraded'].innerText, '1');
assert.strictEqual(elements['dash-pers-new-pct'].innerText, '66.7%');
assert.strictEqual(elements['dash-pers-returning-pct'].innerText, '33.3%');

browserCtx.document.getElementById('globalFilterYear').value = '2570';
browserCtx.document.getElementById('globalFilterCategory').value = 'สมาคมกีฬา';
browserCtx.renderDashboardPersonnelSummaryCard();
assert.strictEqual(elements['dash-pers-unique'].innerText, '2');
assert.strictEqual(elements['dash-pers-new'].innerText, '1');
assert.strictEqual(elements['dash-pers-returning'].innerText, '1');

browserCtx.document.getElementById('globalFilterYear').value = '2571';
browserCtx.renderDashboardPersonnelSummaryCard();
assert.strictEqual(elements['dash-pers-unique'].innerText, '0');
assert.strictEqual(elements['dash-pers-new-pct'].innerText, '0.0%');

// Roster Coverage & Missing-Roster Executive Alerts tests
const mrProjects = [
  { ID: 'NSDF-69-01/100', Main_Category: 'การพัฒนาบุคลากรโดยสมาคมกีฬาแห่งประเทศไทย', Sub_Category: 'สมาคมกีฬาฮอกกี้น้ำแข็งแห่งประเทศไทย', Project_Name: 'เสร็จสิ้น+ลงรายชื่อแล้ว', Operation_Status: 'ดำเนินงานเสร็จสิ้น', Passed_People: 25, Target_People: 25 },
  { ID: 'NSDF-69-01/101', Main_Category: 'การพัฒนาบุคลากรโดยสมาคมกีฬาแห่งประเทศไทย', Sub_Category: 'สมาคมกีฬาฮอกกี้น้ำแข็งแห่งประเทศไทย', Project_Name: 'เสร็จสิ้น+ค้างรายชื่อ', Operation_Status: 'ดำเนินงานเสร็จสิ้น', Passed_People: 30, Target_People: 30 },
  { ID: 'NSDF-70-01/102', Main_Category: 'การพัฒนาบุคลากรโดยสมาคมกีฬาแห่งประเทศไทย', Sub_Category: 'สมาคม A', Project_Name: 'กำลังจัด+มียอดผ่านแล้ว+ค้างรายชื่อ', Operation_Status: 'ดำเนินงาน (โดยสมาคม)', Passed_People: 12, Target_People: 30 },
  { ID: 'NSDF-70-01/103', Main_Category: 'การพัฒนาบุคลากรโดยสมาคมกีฬาแห่งประเทศไทย', Sub_Category: 'สมาคม A', Project_Name: 'กำลังจัด+ยังไม่ผ่าน (ไม่นับค้าง)', Operation_Status: 'ดำเนินงาน (โดยสมาคม)', Passed_People: 0, Target_People: 30 },
  { ID: 'NSDF-70-01/104', Main_Category: 'การพัฒนาบุคลากรโดยสมาคมกีฬาแห่งประเทศไทย', Sub_Category: 'สมาคม B', Project_Name: 'ยกเลิก (ไม่นับค้าง)', Operation_Status: 'ยกเลิก', Passed_People: 10, Target_People: 20 },
  { ID: 'NSDF-70-01/105', Main_Category: 'การพัฒนาบุคลากรโดยสมาคมกีฬาแห่งประเทศไทย', Sub_Category: 'สมาคม B', Project_Name: 'ไม่ส่ง (ไม่นับค้าง)', Operation_Status: 'ไม่ส่งจัดอบรม', Passed_People: 0, Target_People: 20 }
];
const mrCounts = { 'NSDF-69-01/100': { total: 25, passed: 25 } };
assert.strictEqual(browserCtx.isProjectEligibleForRoster(mrProjects[0]), true);
assert.strictEqual(browserCtx.isProjectEligibleForRoster(mrProjects[2]), true);
assert.strictEqual(browserCtx.isProjectEligibleForRoster(mrProjects[3]), false, 'Ongoing with 0 passed is NOT eligible');
assert.strictEqual(browserCtx.isProjectEligibleForRoster(mrProjects[4]), false, 'Cancelled is NOT eligible');
assert.strictEqual(browserCtx.isProjectMissingRoster(mrProjects[0], mrCounts), false);
assert.strictEqual(browserCtx.isProjectMissingRoster(mrProjects[1], mrCounts), true);

const mrCov = browserCtx.computeRosterCoverageAndMissing(mrProjects, mrCounts);
assert.strictEqual(mrCov.eligibleCount, 3);
assert.strictEqual(mrCov.filledCount, 1);
assert.strictEqual(mrCov.missingItems.length, 2);
assert.strictEqual(mrCov.missingAssocCount, 2);
assert.strictEqual(mrCov.coveragePct, 33);
const mrCoordBest = mrCov.byCoordinator.find(c => c.coordName === 'นายมงคล ศัพทะนาวิน (พี่เบส)');
assert(mrCoordBest && mrCoordBest.missingCount === 1 && mrCoordBest.assocs[0].assocName === 'สมาคมกีฬาฮอกกี้น้ำแข็งแห่งประเทศไทย');

vm.runInContext('currentFilteredData = ' + JSON.stringify(mrProjects) + '; traineeCountsMap = ' + JSON.stringify(mrCounts) + '; traineeCountsLoaded = true; currentUser = { username: "exec", displayName: "ผู้บริหาร", role: "EXECUTIVE" }; authToken = "tok";', browserCtx);
browserCtx.document.getElementById('globalFilterYear').value = '';
browserCtx.document.getElementById('globalFilterCategory').value = '';
browserCtx.renderDashboardPersonnelSummaryCard();
assert(elements['dash-pers-coverage-pill'].innerText.includes('1/3 โครงการ (33%)'));
assert(elements['btnDashMissingRoster'].innerText.includes('ค้างลงรายชื่อ 2 โครงการ (2 หน่วยงาน)'));

const mrBottle = browserCtx.getBottleneckCountsAndLists(mrProjects);
assert.strictEqual(mrBottle.missingRosterItems.length, 2);

// Role-Based Action Hub & Role Guide Modal tests
const rhProjects = [
  { ID: 'NSDF-69-01/200', Main_Category: 'สมาคมกีฬา', Sub_Category: 'สมาคม A', Operation_Status: 'ส่งกลับเพื่อปรับปรุง (โดยผจก.)', Start_Date: '2025-11-01', End_Date: '2025-11-03', Training_Level: 'L1', Passed_People: 0, Target_People: 30 },
  { ID: 'NSDF-69-01/201', Main_Category: 'สมาคมกีฬา', Sub_Category: 'สมาคม A', Operation_Status: 'ดำเนินงาน (โดยสมาคม)', Start_Date: '2025-11-01', End_Date: '2025-11-05', Training_Level: 'L1', Passed_People: 0, Target_People: 30 },
  { ID: 'NSDF-69-01/202', Main_Category: 'สมาคมกีฬา', Sub_Category: 'สมาคม A', Operation_Status: 'ดำเนินงานเสร็จสิ้น', Start_Date: '2025-11-01', End_Date: '2025-11-05', Training_Level: 'L1', Passed_People: 40, Target_People: 40 }
];
vm.runInContext('globalData = ' + JSON.stringify(rhProjects) + '; traineeCountsMap = {}; traineeCountsLoaded = true;', browserCtx);

// 1. Guest hides Role Hub cleanly
vm.runInContext('currentUser = null; authToken = "";', browserCtx);
browserCtx.renderRoleActionHub(rhProjects);
assert.strictEqual(elements['roleHubBody'].innerHTML, '');

// 2. STAFF gets priority-ordered My To-Do (returned -> overdue -> missing_roster)
vm.runInContext('currentUser = { username: "staff1", displayName: "พี่เหมียว", role: "STAFF", allowedAssociations: ["สมาคม A"] }; authToken = "tok";', browserCtx);
const staffModel = browserCtx.computeRoleActionHubModel('STAFF', rhProjects, rhProjects);
assert.strictEqual(staffModel.todoItems[0].key, 'returned');
assert.strictEqual(staffModel.todoItems[1].key, 'overdue');
assert.strictEqual(staffModel.todoItems[2].key, 'missing_roster');
browserCtx.renderRoleActionHub(rhProjects);
assert(elements['roleHubTitle'].innerText.includes('สิ่งที่ต้องทำวันนี้'));
assert(elements['roleHubBody'].innerHTML.includes('ดูและแก้ไข'));

// 3. STAFF with clean projects & no bottlenecks gets celebration message
const cleanStaffProj = [{ ID: 'NSDF-69-01/299', Main_Category: 'สมาคมกีฬา', Sub_Category: 'สมาคม A', Operation_Status: 'ดำเนินงานเสร็จสิ้น', Payment_Status: 'โอนเงินแล้ว', Start_Date: '2025-11-01', End_Date: '2025-11-05', Training_Level: 'L1', Passed_People: 30, Target_People: 30 }];
vm.runInContext('globalData = ' + JSON.stringify(cleanStaffProj) + '; traineeCountsMap = {"NSDF-69-01/299": {total: 30, passed: 30}};', browserCtx);
browserCtx.renderRoleActionHub(cleanStaffProj);
assert(elements['roleHubBody'].innerHTML.includes('ไม่มีงานค้างด่วน'));

// 4. EXECUTIVE gets 3-pillar focus with L1-L3 counts
vm.runInContext('globalData = ' + JSON.stringify(rhProjects) + '; currentUser = { username: "exec1", displayName: "ผู้บริหาร", role: "EXECUTIVE" };', browserCtx);
browserCtx.renderRoleActionHub(rhProjects);
assert(elements['roleHubTitle'].innerText.includes('3 จุดสำคัญสำหรับผู้บริหาร'));
assert(elements['roleHubBody'].innerHTML.includes('พร้อมขึ้น L2: 1 แห่ง'));
assert(elements['roleHubBody'].innerHTML.includes('เปิดเส้นทางพัฒนา L1–L3'));

// 5. ADMIN gets control center + Role Guide Modal renders per role
vm.runInContext('currentUser = { username: "admin1", displayName: "Admin", role: "ADMIN" };', browserCtx);
browserCtx.renderRoleActionHub(rhProjects);
assert(elements['roleHubTitle'].innerText.includes('ศูนย์ควบคุมและติดตามงาน'));
assert(elements['roleHubBody'].innerHTML.includes('Master Data'));
browserCtx.renderRoleGuideModal();
assert(elements['roleGuideTitle'].innerText.includes('ADMIN'));

// Dual-key Citizen ID + Name deduplication tests (GAS + FE Preview)
const nodeSha = (s) => crypto.createHash('sha256').update(s, 'utf8').digest('hex');
['', 'abc', 'preview-salt-123:1100100100101', 'สวัสดีประเทศไทย-1929900126131'].forEach(sample => {
  assert.strictEqual(browserCtx.sha256HexSync(sample), nodeSha(sample), `sha256HexSync mismatch for: ${sample}`);
});

const gasTracker = gasCtx.makeProjectDedupTracker();
gasTracker.add('HASH_111', 'สมชาย', 'ใจดี');
gasTracker.add('', 'สุชาติ', 'ไม่มีบัตร');
assert.strictEqual(gasTracker.hasDuplicate('HASH_111', 'สมชาย', 'นามสกุลใหม่'), 'cid', 'Same Citizen ID with different name must be duplicate');
assert.strictEqual(gasTracker.hasDuplicate('HASH_222', 'สุชาติ', 'ไม่มีบัตร'), 'name', 'Old record without CID + new record with same name and CID must be duplicate');
assert.strictEqual(gasTracker.hasDuplicate('', 'สมชาย', 'ใจดี'), 'name', 'Old record with CID + new record without CID and same name must be duplicate');
assert.strictEqual(gasTracker.hasDuplicate('HASH_999', 'สมชาย', 'ใจดี'), '', 'Same name with DIFFERENT Citizen IDs must NOT be duplicate');

const pvSalt = 'uuid-test-salt-999';
const tok111 = nodeSha(`${pvSalt}:1100100100101`).slice(0, 16);
const pvExisting = [
  { firstName: 'สมชาย', lastName: 'ใจดี', citizenId: '1-10xx-xxxxx-01-1', previewCidToken: tok111 },
  { firstName: 'สุชาติ', lastName: 'ไม่มีบัตร', citizenId: '', previewCidToken: '' }
];
const pvIncoming = [
  { prefix: 'นาย', firstName: 'สมชาย', lastName: 'เปลี่ยนสกุล', citizenId: '1100100100101' }, // same CID, new surname -> existing (cid)
  { prefix: 'นาย', firstName: 'สุชาติ', lastName: 'ไม่มีบัตร', citizenId: '1234567890123' },   // old had no CID, same name -> existing (name)
  { prefix: 'นาย', firstName: 'สมชาย', lastName: 'ใจดี', citizenId: '9999999999999' },        // same name, DIFFERENT CID -> NOT dup!
  { prefix: 'นาง', firstName: 'สมหญิง', lastName: 'คู่แฝด', citizenId: '3100100100109' },     // fresh
  { prefix: 'นาง', firstName: 'สมหญิง', lastName: 'เปลี่ยนชื่อ', citizenId: '3100100100109' } // batch CID dup -> batch (cid)
];
const pvRes = browserCtx.buildTraineeImportPreview(pvIncoming, pvExisting, true, 'ผู้ฝึกสอน', pvSalt);
assert.strictEqual(pvRes[0]._dupSource, 'existing');
assert.strictEqual(pvRes[0]._dupReason, 'cid');
assert.strictEqual(pvRes[1]._dupSource, 'existing');
assert.strictEqual(pvRes[1]._dupReason, 'name');
assert.strictEqual(pvRes[2]._dupSource, '', 'Different Citizen ID with same name must NOT be flagged as duplicate');
assert.strictEqual(pvRes[3]._dupSource, '');
assert.strictEqual(pvRes[4]._dupSource, 'batch');
assert.strictEqual(pvRes[4]._dupReason, 'cid');

// Association No-Budget Per-Year Status (Option 1B) tests
const nbProjects = [
  { ID: 'NSDF-69-01/301', Main_Category: 'สมาคมกีฬา', Sub_Category: 'สมาคม B', Operation_Status: 'ดำเนินงานเสร็จสิ้น', Approved_Budget: 50000, Used_Budget: 50000, Passed_People: 20, Target_People: 20 },
  { ID: 'NSDF-70-01/302', Main_Category: 'สมาคมกีฬา', Sub_Category: 'สมาคม A', Operation_Status: 'ดำเนินงาน (โดยสมาคม)', Approved_Budget: 80000, Used_Budget: 0, Passed_People: 0, Target_People: 30 }
];
browserCtx.applyMasterConfig({ associations: ['สมาคม A', 'สมาคม B'], coordinatorsMap: { 'ผู้ประสานงาน 1': ['สมาคม A', 'สมาคม B'] }, fiscalYears: ['2569', '2570'] }, { silent: true });
vm.runInContext('currentUser = { username: "staffB", displayName: "Staff B", role: "STAFF", allowedAssociations: ["สมาคม B"] };', browserCtx);
vm.runInContext('globalData = ' + JSON.stringify(nbProjects) + ';', browserCtx);
browserCtx.applyAssocYearStatuses({ '2570': { 'สมาคม B': { status: 'no_budget', reason: 'ไม่ได้รับงบปี 2570' } } });

// Year 2570: สมาคม B has no projects in 2570, but is marked no_budget -> inactiveAssociations is empty for staffB!
browserCtx.document.getElementById('globalFilterYear').value = '2570';
browserCtx.document.getElementById('globalFilterCategory').value = '';
const nbCtx2570 = browserCtx.getInactiveAssociationsContext();
assert.strictEqual(nbCtx2570.inactiveAssociations.length, 0, 'No-budget association must NOT count as inactive/missing');
assert.strictEqual(nbCtx2570.noBudgetAssociations.length, 1);
assert.strictEqual(nbCtx2570.noBudgetAssociations[0].name, 'สมาคม B');

// Coordinator Tracker (EXECUTIVE/ADMIN) in 2570: 1 filled (สมาคม A) + 1 no_budget (สมาคม B) + 0 missing -> 100% progress!
vm.runInContext('currentUser = { username: "exec", displayName: "Exec", role: "EXECUTIVE" };', browserCtx);
const nbTracker2570 = browserCtx.computeCoordinatorTrackerStats();
assert.strictEqual(nbTracker2570.totals.filledAssocs, 1);
assert.strictEqual(nbTracker2570.totals.noBudgetAssocs, 1);
assert.strictEqual(nbTracker2570.totals.missingAssocs, 0);
assert.strictEqual(nbTracker2570.coords[0].pct, 100);

// Year 2569: สมาคม B has project in 2569, สมาคม A has no project and is NOT marked no_budget in 2569
vm.runInContext('currentUser = { username: "admin", displayName: "Admin", role: "ADMIN" };', browserCtx);
browserCtx.document.getElementById('globalFilterYear').value = '2569';
const nbTracker2569 = browserCtx.computeCoordinatorTrackerStats();
assert.strictEqual(nbTracker2569.totals.filledAssocs, 1);
assert.strictEqual(nbTracker2569.totals.noBudgetAssocs, 0);
assert.strictEqual(nbTracker2569.totals.missingAssocs, 1);

// Reset no-budget state cleanly
browserCtx.applyAssocYearStatuses({});
browserCtx.document.getElementById('globalFilterYear').value = '';

// Urgent Tasks Auto-Popup & Admin/Executive LINE Alert tests
browserCtx.applyMasterConfig({
  associations: ['สมาคมกีฬาตะกร้อแห่งประเทศไทย', 'สมาคมกีฬาคอร์ฟบอลแห่งประเทศไทย', 'สมาคมกีฬาหมากล้อมแห่งประเทศไทย'],
  coordinatorsMap: {
    'น.ส.คนึงนิจ ทองปลื้ม (พี่ก้อย)': ['สมาคมกีฬาตะกร้อแห่งประเทศไทย'],
    'น.ส.ศิญารัตน์ ฐิติพงศ์ตระการ (พี่แป้ง)': ['สมาคมกีฬาคอร์ฟบอลแห่งประเทศไทย', 'สมาคมกีฬาหมากล้อมแห่งประเทศไทย']
  },
  fiscalYears: ['2569', '2570', '2571']
}, { silent: true });

const urgProjects = [
  { ID: 'NSDF-70-01/01188', Main_Category: 'สมาคมกีฬา', Sub_Category: 'สมาคมกีฬาตะกร้อแห่งประเทศไทย', Project_Name: 'ผู้ตัดสิน', Operation_Status: 'ส่งกลับเพื่อปรับปรุง (โดยผจก.)', Start_Date: '2026-09-01', End_Date: '2027-09-30' },
  { ID: 'NSDF-69-01/00688', Main_Category: 'สมาคมกีฬา', Sub_Category: 'สมาคมกีฬาคอร์ฟบอลแห่งประเทศไทย', Project_Name: 'คอร์ฟบอล', Operation_Status: 'ดำเนินงานเสร็จสิ้น', Start_Date: '2026-01-20', End_Date: '2026-01-16' },
  { ID: 'NSDF-71-01/01732', Main_Category: 'สมาคมกีฬา', Sub_Category: 'สมาคมกีฬาหมากล้อมแห่งประเทศไทย', Project_Name: 'หมากล้อม', Operation_Status: 'ตรวจคำขอ (โดยกองทุน)', Start_Date: '2026-12-04', End_Date: '2026-12-06' },
  { ID: 'NSDF-71-01/01999', Main_Category: 'สมาคมกีฬา', Sub_Category: 'สมาคมกีฬาหมากล้อมแห่งประเทศไทย', Project_Name: 'ยกเลิกแล้ว', Operation_Status: 'ยกเลิก', Start_Date: '2026-12-04', End_Date: '2026-12-06' }
];
const urgRes = browserCtx.computeUrgentActionTasks(urgProjects);
assert.strictEqual(urgRes.tasks.length, 3, 'Cancelled item must be excluded from urgent tasks');
assert.strictEqual(urgRes.tasks[0].type, 'returned');
assert.strictEqual(urgRes.tasks[1].type, 'date_error');
assert.strictEqual(urgRes.tasks[2].type, 'overdue');
assert(urgRes.tasks[2].reason.includes('2026 แทน 2027'), 'Must hint 2026 vs 2027 typo for FY 2571');
assert.strictEqual(urgRes.byCoordinator[0].coordName, 'น.ส.ศิญารัตน์ ฐิติพงศ์ตระการ (พี่แป้ง)');
assert.strictEqual(urgRes.byCoordinator[0].count, 2);
const urgLineText = browserCtx.buildUrgentTasksLineText(urgRes);
assert(urgLineText.includes('น.ส.คนึงนิจ ทองปลื้ม (พี่ก้อย)') && urgLineText.includes('NSDF-70-01/01188'));

// Staff auto-popup triggers once per day+signature, remembers daily ack, and re-triggers on new urgent item
vm.runInContext('globalData = ' + JSON.stringify(urgProjects) + '; currentUser = { username: "pang", displayName: "พี่แป้ง", role: "STAFF", allowedAssociations: ["สมาคมกีฬาคอร์ฟบอลแห่งประเทศไทย", "สมาคมกีฬาหมากล้อมแห่งประเทศไทย"] }; authToken = "tok"; urgentPopupShownThisSessionKey = ""; localStorage.removeItem("srtd_urgent_popup_ack_v1");', browserCtx);
assert.strictEqual(browserCtx.maybeAutoShowStaffUrgentPopup(), true, 'First login with urgent items must trigger popup');
assert(elements['urgentAlertModalTitle'].innerText.includes('2 รายการ'));
assert.strictEqual(browserCtx.maybeAutoShowStaffUrgentPopup(), false, 'Second call in same session must not re-open');
browserCtx.closeUrgentAlertModal(true);
vm.runInContext('urgentPopupShownThisSessionKey = "";', browserCtx);
assert.strictEqual(browserCtx.maybeAutoShowStaffUrgentPopup(), false, 'Same day after ack must stay suppressed for same signature');
vm.runInContext('globalData = globalData.concat([{ ID: "NSDF-70-01/02222", Main_Category: "สมาคมกีฬา", Sub_Category: "สมาคมกีฬาหมากล้อมแห่งประเทศไทย", Operation_Status: "ส่งกลับเพื่อปรับปรุง (โดยผจก.)", Start_Date: "2026-10-01", End_Date: "2027-01-01" }]);', browserCtx);
assert.strictEqual(browserCtx.maybeAutoShowStaffUrgentPopup(), true, 'New urgent item appearing same day must re-trigger popup');

// Personnel Sport Badges & Same-Sport vs Cross-Sport Returning Split tests
const sportSplitRecords = [
  // P_NEW: Sport A once in 2570
  { traineeId: 'S1', projectId: 'NSDF-70-01/901', personKey: 'P_NEW', firstName: 'ใหม่', lastName: 'หนึ่ง', fiscalYear: '2570', fiscalYearNum: 2570, trainingLevel: 'L1', mainCategory: 'สมาคมกีฬา', subCategory: 'สมาคมกีฬาเทควันโดแห่งประเทศไทย', isPassed: true, startDate: '2026-11-01', createdAt: '2026-11-01 09:00:00' },
  // P_SAME: Sport A twice (L1 in 2569, L2 in 2570)
  { traineeId: 'S2', projectId: 'NSDF-69-01/902', personKey: 'P_SAME', firstName: 'เดิม', lastName: 'กีฬาเดียว', fiscalYear: '2569', fiscalYearNum: 2569, trainingLevel: 'L1', mainCategory: 'สมาคมกีฬา', subCategory: 'สมาคมกีฬาเทควันโดแห่งประเทศไทย', isPassed: true, startDate: '2025-11-01', createdAt: '2025-11-01 09:00:00' },
  { traineeId: 'S3', projectId: 'NSDF-70-01/901', personKey: 'P_SAME', firstName: 'เดิม', lastName: 'กีฬาเดียว', fiscalYear: '2570', fiscalYearNum: 2570, trainingLevel: 'L2', mainCategory: 'สมาคมกีฬา', subCategory: 'สมาคมกีฬาเทควันโดแห่งประเทศไทย', isPassed: true, startDate: '2026-11-01', createdAt: '2026-11-01 09:00:00' },
  // P_CROSS: Sport A in 2569 + Sport B in 2570
  { traineeId: 'S4', projectId: 'NSDF-69-01/902', personKey: 'P_CROSS', firstName: 'ข้าม', lastName: 'สองกีฬา', fiscalYear: '2569', fiscalYearNum: 2569, trainingLevel: 'L1', mainCategory: 'สมาคมกีฬา', subCategory: 'สมาคมกีฬาเทควันโดแห่งประเทศไทย', isPassed: true, startDate: '2025-11-01', createdAt: '2025-11-01 09:00:00' },
  { traineeId: 'S5', projectId: 'NSDF-70-01/903', personKey: 'P_CROSS', firstName: 'ข้าม', lastName: 'สองกีฬา', fiscalYear: '2570', fiscalYearNum: 2570, trainingLevel: 'L1', mainCategory: 'สมาคมกีฬา', subCategory: 'สมาคมกีฬาฟุตบอลแห่งประเทศไทย ในพระบรมราชูปถัมภ์', isPassed: true, startDate: '2026-12-01', createdAt: '2026-12-01 09:00:00' },
  // P_BOTH: Sport A twice (2569, 2570) + Sport B once (2570)
  { traineeId: 'S6', projectId: 'NSDF-69-01/902', personKey: 'P_BOTH', firstName: 'ทั้งคู่', lastName: 'สามครั้ง', fiscalYear: '2569', fiscalYearNum: 2569, trainingLevel: 'L1', mainCategory: 'สมาคมกีฬา', subCategory: 'สมาคมกีฬาเทควันโดแห่งประเทศไทย', isPassed: true, startDate: '2025-11-01', createdAt: '2025-11-01 09:00:00' },
  { traineeId: 'S7', projectId: 'NSDF-70-01/901', personKey: 'P_BOTH', firstName: 'ทั้งคู่', lastName: 'สามครั้ง', fiscalYear: '2570', fiscalYearNum: 2570, trainingLevel: 'L2', mainCategory: 'สมาคมกีฬา', subCategory: 'สมาคมกีฬาเทควันโดแห่งประเทศไทย', isPassed: true, startDate: '2026-11-01', createdAt: '2026-11-01 09:00:00' },
  { traineeId: 'S8', projectId: 'NSDF-70-01/903', personKey: 'P_BOTH', firstName: 'ทั้งคู่', lastName: 'สามครั้ง', fiscalYear: '2570', fiscalYearNum: 2570, trainingLevel: 'L1', mainCategory: 'สมาคมกีฬา', subCategory: 'สมาคมกีฬาฟุตบอลแห่งประเทศไทย ในพระบรมราชูปถัมภ์', isPassed: true, startDate: '2026-12-01', createdAt: '2026-12-01 09:00:00' }
];

const repAll = gasCtx.computePersonnelAnalyticsReport(sportSplitRecords, { supportedYears: ['2569', '2570'] });
assert.strictEqual(repAll.kpi.uniquePersons, 4);
assert.strictEqual(repAll.kpi.newPersons, 1);
assert.strictEqual(repAll.kpi.returningPersons, 3);
assert.strictEqual(repAll.kpi.returningSameSportPersons, 1);
assert.strictEqual(repAll.kpi.returningCrossSportPersons, 1);
assert.strictEqual(repAll.kpi.returningBothPersons, 1);
assert.strictEqual(repAll.kpi.returningSameSportPersons + repAll.kpi.returningCrossSportPersons + repAll.kpi.returningBothPersons, repAll.kpi.returningPersons);
assert.strictEqual(repAll.kpi.multiSportPersons, 2);

const findP = (rep, pk) => rep.directory.find(d => d.personKey === pk);
assert.strictEqual(findP(repAll, 'P_NEW').returningType, 'new');
assert.strictEqual(findP(repAll, 'P_NEW').sportsTrained.length, 1);
assert.strictEqual(findP(repAll, 'P_SAME').returningType, 'same_sport');
assert.strictEqual(findP(repAll, 'P_SAME').sportsTrained.length, 1);
assert.strictEqual(findP(repAll, 'P_SAME').sportsTrained[0].count, 2);
assert.strictEqual(findP(repAll, 'P_SAME').sportsTrained[0].highestLevel, 'L2');
assert.strictEqual(findP(repAll, 'P_CROSS').returningType, 'cross_sport');
assert.strictEqual(findP(repAll, 'P_CROSS').isMultiSport, true);
assert.strictEqual(findP(repAll, 'P_CROSS').sportsTrained.length, 2);
assert.strictEqual(findP(repAll, 'P_BOTH').returningType, 'both');

// byAssociation splits returningSameSport vs returningCrossSport cleanly
const tkdRow = repAll.byAssociation.find(a => a.subCategory === 'สมาคมกีฬาเทควันโดแห่งประเทศไทย');
const ftbRow = repAll.byAssociation.find(a => a.subCategory === 'สมาคมกีฬาฟุตบอลแห่งประเทศไทย ในพระบรมราชูปถัมภ์');
assert.strictEqual(tkdRow.uniquePersons, 4);
assert.strictEqual(tkdRow.newPersons, 1);
assert.strictEqual(tkdRow.returningSameSport, 2); // P_SAME, P_BOTH
assert.strictEqual(tkdRow.returningCrossSport, 1); // P_CROSS (only 1 time in TKD)
assert.strictEqual(tkdRow.newPersons + tkdRow.returningSameSport + tkdRow.returningCrossSport, tkdRow.uniquePersons);
assert.strictEqual(ftbRow.uniquePersons, 2);
assert.strictEqual(ftbRow.newPersons, 0);
assert.strictEqual(ftbRow.returningSameSport, 0);
assert.strictEqual(ftbRow.returningCrossSport, 2); // P_CROSS & P_BOTH (1 time in FTB)

// Filter by Sport A / Sport B + YoY 2570
const rep2570A = gasCtx.computePersonnelAnalyticsReport(sportSplitRecords, { fiscalYear: '2570', subCategory: 'สมาคมกีฬาเทควันโดแห่งประเทศไทย', supportedYears: ['2569', '2570'] });
assert.strictEqual(findP(rep2570A, 'P_BOTH').returningType, 'same_sport');
const repAllB = gasCtx.computePersonnelAnalyticsReport(sportSplitRecords, { subCategory: 'สมาคมกีฬาฟุตบอลแห่งประเทศไทย ในพระบรมราชูปถัมภ์', supportedYears: ['2569', '2570'] });
assert.strictEqual(findP(repAllB, 'P_CROSS').returningType, 'cross_sport');

// statusFilter checks
const repFiltCross = gasCtx.computePersonnelAnalyticsReport(sportSplitRecords, { statusFilter: 'returning_cross', supportedYears: ['2569', '2570'] });
assert.deepStrictEqual(JSON.parse(JSON.stringify(repFiltCross.directory.map(d => d.personKey).sort())), ['P_BOTH', 'P_CROSS']);
const repFiltSame = gasCtx.computePersonnelAnalyticsReport(sportSplitRecords, { statusFilter: 'returning_same', supportedYears: ['2569', '2570'] });
assert.deepStrictEqual(JSON.parse(JSON.stringify(repFiltSame.directory.map(d => d.personKey).sort())), ['P_BOTH', 'P_SAME']);

// STAFF scope isolation: STAFF allowed only FTB must only see FTB in sportsTrained (not TKD!)
const repStaffFtb = gasCtx.computePersonnelAnalyticsReport(sportSplitRecords, {
  scopeFilterFn: r => r.subCategory === 'สมาคมกีฬาฟุตบอลแห่งประเทศไทย ในพระบรมราชูปถัมภ์',
  supportedYears: ['2569', '2570']
});
assert.deepStrictEqual(JSON.parse(JSON.stringify(findP(repStaffFtb, 'P_CROSS').sportsTrained.map(s => s.subCategory))), ['สมาคมกีฬาฟุตบอลแห่งประเทศไทย ในพระบรมราชูปถัมภ์']);

// Public summary includes returning split with zero PII
const pubSplit = gasCtx.computePublicPersonnelSummary(sportSplitRecords, { supportedYears: ['2569', '2570'] });
assert.strictEqual(pubSplit.byFilter['all|all'].returningSameSportPersons, 1);
assert.strictEqual(pubSplit.byFilter['all|all'].returningCrossSportPersons, 1);
assert.strictEqual(pubSplit.byFilter['all|all'].returningBothPersons, 1);
assert(!JSON.stringify(pubSplit).includes('ข้าม'));

// FE helper & DOM rendering checks
assert.strictEqual(browserCtx.formatShortSportLabel('สมาคมกีฬาฟุตบอลแห่งประเทศไทย ในพระบรมราชูปถัมภ์'), 'ฟุตบอล');
const badgesHtml = browserCtx.renderPersonnelSportBadgesHtml(findP(repAll, 'P_CROSS').sportsTrained);
assert(badgesHtml.includes('เทควันโด') && badgesHtml.includes('ฟุตบอล'));
vm.runInContext('personnelAnalyticsCache = ' + JSON.stringify(repAll) + ';', browserCtx);
browserCtx.document.getElementById('globalFilterYear').value = '';
browserCtx.renderPersonnelDashboard(repAll, '');
assert(elements['pkpi-returning-split'].innerText.includes('กีฬาเดิม: 1') && elements['pkpi-returning-split'].innerText.includes('ข้ามกีฬา: 1'));
assert(elements['personnelDirectoryBody'].innerHTML.includes('🔀 ข้ามกีฬา (2 กีฬา)') && elements['personnelDirectoryBody'].innerHTML.includes('🎯 กีฬาเดิม'));
assert(elements['personnelByAssocBody'].innerHTML.includes('สมาคมกีฬาเทควันโดแห่งประเทศไทย'));

console.log('PASS: All 9 deferred JS modules + Style B (3x2) + Budgets + Trainee Trash/Restore + Guest Snapshot PDF + 5-Year Pathway L1-L3 + Overview Personnel Card + Missing Roster Alerts + Role Action Hub + Dual-Key Dedup + No-Budget Year Status + Urgent Staff Popup + Sport Badges & Returning Split verified');
