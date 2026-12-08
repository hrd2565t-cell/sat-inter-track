const fs = require('fs');
const vm = require('vm');
const assert = require('assert');
const path = require('path');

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
  'js/08-pwa-master-init.js'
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
console.log(`PASS: sw.js precaches CSS + all 8 modules, gas/รหัส.js OK (${gasFns.length} fns, 0 duplicates)`);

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
    reportValidity: () => true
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
  Chart: { register: () => {} },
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

// Verify Project-Level Tab summary, L1-L3 breakdown, Role 5-group breakdown & filterTableDataset parity
const richRows = [
  { ID: 'NSDF-70-01/00001', Main_Category: 'การพัฒนาบุคลากรโดยสมาคมกีฬาแห่งประเทศไทย', Project_Activity: 'อบรมผู้ฝึกสอน', Project_Name: 'โค้ช L1', Project_Level: 'ระดับชาติ', Training_Level: 'L1', Operation_Status: 'ดำเนินงานเสร็จสิ้น', Passed_People: 30, Target_People: 40 },
  { ID: 'NSDF-70-01/00002', Main_Category: 'การพัฒนาบุคลากรโดยสมาคมกีฬาแห่งประเทศไทย', Project_Activity: 'อบรมผู้ตัดสิน', Project_Name: 'ผู้ตัดสิน L1', Project_Level: 'ระดับชาติ', Training_Level: 'L1', Operation_Status: 'ตรวจคำขอ (โดยกองทุน)', Passed_People: 10, Target_People: 20 },
  { ID: 'NSDF-70-01/00003', Main_Category: 'การพัฒนาบุคลากรโดยสมาคมกีฬาแห่งประเทศไทย', Project_Activity: 'ส่งบุคลากรไปต่างประเทศ', Project_Name: 'ส่งออก L1', Project_Level: 'ระดับนานาชาติ', Training_Level: 'L1', Operation_Status: 'ดำเนินงาน (โดยสมาคม)', Passed_People: 5, Target_People: 10 },
  { ID: 'NSDF-70-01/00004', Main_Category: 'การพัฒนาบุคลากรโดยสมาคมกีฬาแห่งประเทศไทย', Project_Activity: 'บุคลากรกีฬาเฉพาะทาง', Project_Name: 'เฉพาะทาง L1', Project_Level: 'อื่นๆ', Training_Level: 'L1', Operation_Status: 'ดำเนินงาน (โดยสมาคม)', Passed_People: 8, Target_People: 12 },
  { ID: 'NSDF-70-01/00005', Main_Category: 'การพัฒนาบุคลากรโดยการกีฬาแห่งประเทศไทย', Project_Activity: '-', Project_Name: '-', Sub_Category: 'หลักสูตร กกท.', Project_Level: '', Training_Level: 'L1', Operation_Status: 'ดำเนินงานเสร็จสิ้น', Passed_People: 15, Target_People: 15 },
  { ID: 'NSDF-70-01/00006', Main_Category: 'การพัฒนาบุคลากรโดยสมาคมกีฬาแห่งประเทศไทย', Project_Activity: 'อบรมผู้ฝึกสอน', Project_Name: 'ยกเลิก L1', Project_Level: 'ระดับชาติ', Training_Level: 'L1', Operation_Status: 'ยกเลิก', Passed_People: 99, Target_People: 99 },
  { ID: 'NSDF-70-01/00007', Main_Category: 'การพัฒนาบุคลากรโดยสมาคมกีฬาแห่งประเทศไทย', Project_Activity: 'อบรมผู้ฝึกสอน', Project_Name: 'โค้ช L2', Project_Level: 'ระดับชาติ', Training_Level: 'L2', Operation_Status: 'ดำเนินงานเสร็จสิ้น', Passed_People: 20, Target_People: 25 }
];

const plSum = browserCtx.computeProjectLevelSummary(richRows);
assert.strictEqual(plSum.totalCount, 6);
assert.strictEqual(plSum.buckets['ระดับชาติ'].count, 3);
assert.strictEqual(plSum.buckets['ระดับนานาชาติ'].count, 1);
assert.strictEqual(plSum.buckets['อื่นๆ'].count, 1);
assert.strictEqual(plSum.buckets.unspecified.count, 1);

const plTierBd = browserCtx.computeProjectLevelTrainingBreakdown(richRows, 'ระดับชาติ');
assert.strictEqual(plTierBd.totalCount, 3);
assert.strictEqual(plTierBd.buckets.L1.count, 2);
assert.strictEqual(plTierBd.buckets.L2.count, 1);
assert.strictEqual(plTierBd.buckets.L1.passed, 40);
assert.strictEqual(plTierBd.buckets.L1.target, 60);

const roleBd = browserCtx.computeTrainingLevelRoleBreakdown(richRows, 'L1');
assert.strictEqual(roleBd.totalCount, 5);
assert.strictEqual(roleBd.buckets.coach.count, 1);
assert.strictEqual(roleBd.buckets.referee.count, 1);
assert.strictEqual(roleBd.buckets.abroad.count, 1);
assert.strictEqual(roleBd.buckets.specialist.count, 1);
assert.strictEqual(roleBd.buckets.other.count, 1); // SAT row belongs in other so sum === 5!
const roleSumCount = ['coach', 'referee', 'abroad', 'specialist', 'other'].reduce((s, k) => s + roleBd.buckets[k].count, 0);
assert.strictEqual(roleSumCount, roleBd.totalCount, 'Role 5-group sum MUST match L1 card count 100%');

// Verify end-to-end filterTableDataset parity for card clicks
vm.runInContext('currentFilteredData = ' + JSON.stringify(richRows) + ';', browserCtx);
browserCtx.handleTrainingLevelCardClick('L1', 'ระดับ L1 (พื้นฐาน)');
assert.strictEqual(vm.runInContext('finalDataForTable.length', browserCtx), 5);
browserCtx.handleTrainingLevelRoleBreakdownClick('coach', '📣 อบรมผู้ฝึกสอน');
assert.strictEqual(vm.runInContext('finalDataForTable.length', browserCtx), roleBd.buckets.coach.count);
browserCtx.handleProjectLevelCardClick('ระดับชาติ', '🇹🇭 ระดับชาติ');
assert.strictEqual(vm.runInContext('finalDataForTable.length', browserCtx), plSum.buckets['ระดับชาติ'].count);
browserCtx.handleProjectLevelBreakdownClick('L1');
assert.strictEqual(vm.runInContext('finalDataForTable.length', browserCtx), plTierBd.buckets.L1.count);

console.log('PASS: All 8 deferred JS modules + Project_Level Tab + L1-L3 Role Breakdown parity verified');
