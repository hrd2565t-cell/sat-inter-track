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

console.log('PASS: All 8 deferred JS modules + Project_Level "อื่นๆ" + Training breakdown verified');
