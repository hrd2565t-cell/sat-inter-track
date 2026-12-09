// Module: js/06-trainees.js — Phase 3A Project Trainees Roster, PDPA Masking & Excel Import/Export
// ======================== 🌟 Phase 3A: Project Trainees Roster & Import ========================
let traineeCountsMap = {};
let traineeCountsLoaded = false;
let activeTraineesProjectId = '';
let activeTraineesList = [];
let activeTraineesPreviewSalt = '';
let activeTraineesSummary = { total: 0, passed: 0 };
let activeTraineesCanEdit = false;
let activeTraineesRevealed = false;
let parsedExcelTrainees = [];
let parsedPasteTrainees = [];
let excelWorkbookCache = null;
let excelRawMatrixCache = [];
let excelColumnMappings = [];
let excelSkippedTopRows = 0;
let excelSkippedSubHeaderCount = 0;
let excelExcludedRawIndices = new Set();
let pasteRawMatrixCache = [];
let pasteColumnMappings = [];
let pasteSkippedSubHeaderCount = 0;
let pasteExcludedRawIndices = new Set();
let selectedTraineeIds = new Set();
let deletedTraineesList = [];
let selectedDeletedTraineeIds = new Set();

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

const THAI_KNOWN_PREFIXES = [
    'ว่าที่ ร.ต.อ.หญิง', 'ว่าที่ ร.ต.ท.หญิง', 'ว่าที่ ร.ต.ต.หญิง', 'ว่าที่ ร.ต.หญิง',
    'ว่าที่ร้อยตำรวจเอกหญิง', 'ว่าที่ร้อยตำรวจโทหญิง', 'ว่าที่ร้อยตำรวจตรีหญิง',
    'ว่าที่ร้อยเอกหญิง', 'ว่าที่ร้อยโทหญิง', 'ว่าที่ร้อยตรีหญิง',
    'ว่าที่ ร.ต.อ.', 'ว่าที่ ร.ต.ท.', 'ว่าที่ ร.ต.ต.', 'ว่าที่ ร.ต.',
    'ว่าที่ร้อยตำรวจเอก', 'ว่าที่ร้อยตำรวจโท', 'ว่าที่ร้อยตำรวจตรี',
    'ว่าที่ร้อยเอก', 'ว่าที่ร้อยโท', 'ว่าที่ร้อยตรี',
    'พล.ต.อ.หญิง', 'พล.ต.ท.หญิง', 'พล.ต.ต.หญิง', 'พล.ต.หญิง', 'พล.ท.หญิง', 'พล.อ.หญิง',
    'พ.ต.อ.หญิง', 'พ.ต.ท.หญิง', 'พ.ต.ต.หญิง', 'พ.อ.หญิง', 'พ.ท.หญิง', 'พ.ต.หญิง',
    'ร.ต.อ.หญิง', 'ร.ต.ท.หญิง', 'ร.ต.ต.หญิง', 'ร.ต.หญิง',
    'น.อ.หญิง', 'น.ท.หญิง', 'น.ต.หญิง', 'จ.ส.อ.หญิง', 'ส.ต.อ.หญิง',
    'พล.ต.อ.', 'พล.ต.ท.', 'พล.ต.ต.', 'พล.อ.', 'พล.ท.', 'พล.ต.',
    'พ.ต.อ.', 'พ.ต.ท.', 'พ.ต.ต.', 'พ.อ.อ.', 'พ.อ.ท.', 'พ.อ.ต.', 'พ.อ.', 'พ.ท.', 'พ.ต.',
    'พ.จ.อ.', 'พ.จ.ท.', 'พ.จ.ต.', 'น.อ.', 'น.ท.', 'น.ต.',
    'ร.ต.อ.', 'ร.ต.ท.', 'ร.ต.ต.', 'ร.ต.', 'จ.ส.อ.', 'จ.ส.ท.', 'จ.ส.ต.', 'จ.ต.',
    'ส.ต.อ.', 'ส.ต.ท.', 'ส.ต.ต.', 'ส.ต.', 'ด.ต.',
    'ศ.ดร.', 'รศ.ดร.', 'ผศ.ดร.', 'อ.ดร.', 'ดร.', 'ศ.', 'รศ.', 'ผศ.', 'อ.',
    'หม่อมราชวงศ์', 'หม่อมหลวง', 'ม.ร.ว.', 'ม.ล.',
    'นางสาว', 'น.ส.', 'นาง', 'นาย', 'เด็กชาย', 'เด็กหญิง', 'ด.ช.', 'ด.ญ.',
    'Miss', 'Mrs.', 'Mrs', 'Ms.', 'Ms', 'Mr.', 'Mr', 'Dr.', 'Dr'
].sort((a, b) => b.length - a.length);

function cleanTraineeText(raw) {
    return String(raw ?? '').replace(/[\u00A0\u200B\uFEFF]/g, ' ').replace(/\s+/g, ' ').trim();
}

function splitThaiFullName(raw) {
    let s = cleanTraineeText(raw);
    if (!s) return { prefix: '', firstName: '', lastName: '' };
    let foundPrefix = '';
    for (const p of THAI_KNOWN_PREFIXES) {
        if (s.toLowerCase().startsWith(p.toLowerCase())) {
            const after = s.slice(p.length);
            const isAsciiDotless = /^[A-Za-z]+$/.test(p);
            const validBoundary = isAsciiDotless
                ? (after === '' || after[0] === ' ')
                : (after === '' || after[0] === ' ' || /^[ก-ฮเ-ไA-Za-z]/.test(after[0]));
            if (validBoundary) {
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

function isStandaloneThaiPrefix(raw) {
    const clean = cleanTraineeText(raw).toLowerCase();
    return Boolean(clean && THAI_KNOWN_PREFIXES.some(p => p.toLowerCase() === clean));
}

function formatTraineeFullName(prefix, firstName, lastName) {
    const p = cleanTraineeText(prefix);
    const f = cleanTraineeText(firstName);
    const l = cleanTraineeText(lastName);
    const needsSpaceAfterPrefix = Boolean(p && f && /[A-Za-z.]$/.test(p) && /^[A-Za-z]/.test(f));
    const head = p ? (needsSpaceAfterPrefix ? `${p} ${f}` : `${p}${f}`) : f;
    return [head, l].filter(Boolean).join(' ').trim();
}

function inferGenderFromPrefix(prefix) {
    const p = cleanTraineeText(prefix).toLowerCase();
    if (!p) return '';
    if (p.includes('หญิง') || ['นาง', 'นางสาว', 'น.ส.', 'เด็กหญิง', 'ด.ญ.', 'mrs', 'mrs.', 'ms', 'ms.', 'miss'].includes(p)) return 'หญิง';
    if (['นาย', 'เด็กชาย', 'ด.ช.', 'ว่าที่ ร.ต.', 'ว่าที่ ร.ต.อ.', 'ว่าที่ ร.ต.ท.', 'ว่าที่ ร.ต.ต.', 'ว่าที่ร้อยตรี', 'ว่าที่ร้อยโท', 'ว่าที่ร้อยเอก', 'mr', 'mr.'].includes(p)) return 'ชาย';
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

function sha256HexSync(input) {
    const str = String(input ?? '');
    const bytes = [];
    for (let i = 0; i < str.length; i++) {
        let code = str.charCodeAt(i);
        if (code < 0x80) {
            bytes.push(code);
        } else if (code < 0x800) {
            bytes.push(0xc0 | (code >> 6), 0x80 | (code & 0x3f));
        } else if (code < 0xd800 || code >= 0xe000) {
            bytes.push(0xe0 | (code >> 12), 0x80 | ((code >> 6) & 0x3f), 0x80 | (code & 0x3f));
        } else {
            i++;
            code = 0x10000 + (((code & 0x3ff) << 10) | (str.charCodeAt(i) & 0x3ff));
            bytes.push(
                0xf0 | (code >> 18),
                0x80 | ((code >> 12) & 0x3f),
                0x80 | ((code >> 6) & 0x3f),
                0x80 | (code & 0x3f)
            );
        }
    }

    const K = [
        0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
        0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
        0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
        0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
        0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
        0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
        0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
        0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
    ];
    let H = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];

    const bitLen = bytes.length * 8;
    bytes.push(0x80);
    while ((bytes.length % 64) !== 56) bytes.push(0);
    const hi = Math.floor(bitLen / 0x100000000);
    const lo = bitLen >>> 0;
    bytes.push((hi >>> 24) & 0xff, (hi >>> 16) & 0xff, (hi >>> 8) & 0xff, hi & 0xff);
    bytes.push((lo >>> 24) & 0xff, (lo >>> 16) & 0xff, (lo >>> 8) & 0xff, lo & 0xff);

    const w = new Array(64);
    const rotr = (x, n) => (x >>> n) | (x << (32 - n));
    for (let offset = 0; offset < bytes.length; offset += 64) {
        for (let i = 0; i < 16; i++) {
            const j = offset + i * 4;
            w[i] = ((bytes[j] << 24) | (bytes[j + 1] << 16) | (bytes[j + 2] << 8) | bytes[j + 3]) | 0;
        }
        for (let i = 16; i < 64; i++) {
            const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
            const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
            w[i] = (w[i - 16] + s0 + w[i - 7] + s1) | 0;
        }
        let [a, b, c, d, e, f, g, h] = H;
        for (let i = 0; i < 64; i++) {
            const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
            const ch = (e & f) ^ ((~e) & g);
            const temp1 = (h + S1 + ch + K[i] + w[i]) | 0;
            const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
            const maj = (a & b) ^ (a & c) ^ (b & c);
            const temp2 = (S0 + maj) | 0;
            h = g; g = f; f = e; e = (d + temp1) | 0;
            d = c; c = b; b = a; a = (temp1 + temp2) | 0;
        }
        H = [
            (H[0] + a) | 0, (H[1] + b) | 0, (H[2] + c) | 0, (H[3] + d) | 0,
            (H[4] + e) | 0, (H[5] + f) | 0, (H[6] + g) | 0, (H[7] + h) | 0
        ];
    }
    return H.map(v => ('00000000' + (v >>> 0).toString(16)).slice(-8)).join('');
}

function computePreviewCidTokenClient(previewSalt, cleanCid) {
    const salt = String(previewSalt || '').trim();
    const clean = String(cleanCid || '').trim();
    if (!salt || !clean) return '';
    return sha256HexSync(`${salt}:${clean.toUpperCase()}`).slice(0, 16);
}

function makeClientDedupTracker() {
    const cidSet = new Set();
    const nameWithCidMap = new Map();
    const nameWithoutCidSet = new Set();
    const mkNameKey = (fn, ln) => {
        const f = String(fn || '').trim().toLowerCase();
        const l = String(ln || '').trim().toLowerCase();
        return (f || l) ? `N:${f}|${l}` : '';
    };
    return {
        hasDuplicate(cidKey, firstName, lastName) {
            const ck = String(cidKey || '').trim();
            const nk = mkNameKey(firstName, lastName);
            if (ck && cidSet.has(ck)) return 'cid';
            if (nk) {
                if (!ck && (nameWithoutCidSet.has(nk) || nameWithCidMap.has(nk))) return 'name';
                if (ck && nameWithoutCidSet.has(nk)) return 'name';
            }
            return '';
        },
        add(cidKey, firstName, lastName) {
            const ck = String(cidKey || '').trim();
            const nk = mkNameKey(firstName, lastName);
            if (ck) {
                cidSet.add(ck);
                if (nk) {
                    if (!nameWithCidMap.has(nk)) nameWithCidMap.set(nk, new Set());
                    nameWithCidMap.get(nk).add(ck);
                }
            } else if (nk) {
                nameWithoutCidSet.add(nk);
            }
        }
    };
}

function buildTraineeImportPreview(rawRows, existingList, skipDuplicates, defaultRole, previewSalt = '') {
    const salt = String(previewSalt || '').trim();
    const existingTracker = makeClientDedupTracker();
    (existingList || []).forEach(ex => {
        let exCidTok = String(ex.previewCidToken || '').trim();
        if (!exCidTok && salt && ex.citizenId && !/[xX*]{2,}/.test(ex.citizenId)) {
            const exCidClean = validateThaiCitizenIdChecksum(ex.citizenId).clean;
            if (exCidClean) exCidTok = computePreviewCidTokenClient(salt, exCidClean);
        }
        existingTracker.add(exCidTok ? `T:${exCidTok}` : '', ex.firstName, ex.lastName);
    });
    const batchTracker = makeClientDedupTracker();
    return (rawRows || []).map((row, idx) => {
        let prefix = cleanTraineeText(row.prefix || '');
        let firstName = cleanTraineeText(row.firstName || '');
        let lastName = cleanTraineeText(row.lastName || '');
        const fullNameRaw = cleanTraineeText(row.fullName || '');

        if (!firstName && !lastName && fullNameRaw) {
            const split = splitThaiFullName(fullNameRaw);
            prefix = prefix || split.prefix;
            firstName = split.firstName;
            lastName = split.lastName;
        } else if (firstName && !lastName && fullNameRaw) {
            let remainder = fullNameRaw;
            if (remainder.toLowerCase().startsWith(firstName.toLowerCase())) {
                remainder = remainder.slice(firstName.length).trim();
            }
            if (remainder) {
                lastName = remainder;
            } else {
                const split = splitThaiFullName(fullNameRaw);
                if (split.lastName) {
                    prefix = prefix || split.prefix;
                    firstName = split.firstName;
                    lastName = split.lastName;
                }
            }
        } else if (!firstName && lastName && lastName.includes(' ')) {
            const split = splitThaiFullName(lastName);
            prefix = prefix || split.prefix;
            firstName = split.firstName;
            lastName = split.lastName;
        } else if (firstName && !lastName && firstName.includes(' ')) {
            const split = splitThaiFullName((prefix ? prefix + ' ' : '') + firstName);
            prefix = split.prefix || prefix;
            firstName = split.firstName;
            lastName = split.lastName;
        }

        if (!prefix && firstName) {
            const splitPrefixOnly = splitThaiFullName(firstName);
            if (splitPrefixOnly.prefix && splitPrefixOnly.firstName) {
                prefix = splitPrefixOnly.prefix;
                firstName = splitPrefixOnly.firstName;
                if (!lastName && splitPrefixOnly.lastName) {
                    lastName = splitPrefixOnly.lastName;
                }
            }
        }
        const cidRes = validateThaiCitizenIdChecksum(row.citizenId);
        const gender = cleanTraineeText(row.gender || '') || inferGenderFromPrefix(prefix);
        const roleType = cleanTraineeText(row.roleType || '') || defaultRole || 'ผู้ฝึกสอน';
        const resultStatus = normalizeTraineeResultStatus(row.resultStatus);
        const organization = cleanTraineeText(row.organization || '');
        const province = cleanTraineeText(row.province || '');
        const certificateNo = cleanTraineeText(row.certificateNo || '');
        const phone = cleanTraineeText(row.phone || '').replace(/[^\d]/g, '') || cleanTraineeText(row.phone || '');

        const rawCidKey = cidRes.clean ? `H:${cidRes.clean.toUpperCase()}` : '';
        const previewTok = (salt && cidRes.clean) ? computePreviewCidTokenClient(salt, cidRes.clean) : '';
        const existingCidKey = previewTok ? `T:${previewTok}` : '';
        let dupSource = '';
        let dupReason = '';
        if (!firstName && !lastName) {
            dupSource = 'invalid_name';
        } else {
            const batchDup = batchTracker.hasDuplicate(rawCidKey, firstName, lastName);
            if (batchDup) {
                dupSource = 'batch';
                dupReason = batchDup;
            } else {
                const exDup = existingTracker.hasDuplicate(existingCidKey, firstName, lastName);
                if (exDup) {
                    dupSource = 'existing';
                    dupReason = exDup;
                }
            }
        }
        batchTracker.add(rawCidKey, firstName, lastName);

        return {
            _rawIdx: row._rawIdx !== undefined ? row._rawIdx : idx,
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
            _dupReason: dupReason,
            _missingLastName: Boolean(firstName && !lastName),
            _missingPrefix: Boolean((firstName || lastName) && !prefix),
            _willSkip: Boolean(dupSource === 'invalid_name' || (skipDuplicates && (dupSource === 'batch' || dupSource === 'existing')))
        };
    });
}

function isSubHeaderHintRow(obj) {
    if (!obj || typeof obj !== 'object') return true;
    const prefix = cleanTraineeText(obj.prefix || '');
    const firstName = cleanTraineeText(obj.firstName || '');
    const lastName = cleanTraineeText(obj.lastName || '');
    const fullName = cleanTraineeText(obj.fullName || '');
    const hasAnyValue = Object.keys(obj).some(k => !k.startsWith('_') && cleanTraineeText(obj[k]) !== '');
    if (!hasAnyValue) return true;
    if (!firstName && !lastName && !fullName) return true;
    const hintRx = /(นาย\s*\/\s*นาง|นาง\s*\/\s*น\.?ส\.?|คำนำหน้า|ระบุชื่อ|กรอกชื่อ|ตัวอย่าง|เช่น\s|13\s*หลัก|ชื่อ\s*-\s*นามสกุล)/i;
    return [prefix, firstName, lastName, fullName].some(v => v && hintRx.test(v));
}

function stripLeadingSubHeaderRows(rawObjs) {
    const list = Array.isArray(rawObjs) ? rawObjs : [];
    let start = 0;
    let skippedCount = 0;
    while (skippedCount < 3 && start < list.length && isSubHeaderHintRow(list[start])) {
        start++;
        skippedCount++;
    }
    return { rows: list.slice(start), skippedCount };
}

function normalizeTraineeHeaderToken(headerText) {
    return String(headerText || '')
        .replace(/[\u00A0\u200B\uFEFF]/g, '')
        .trim()
        .toLowerCase()
        .replace(/[–—−]/g, '-')
        .replace(/\s+/g, '');
}

function mapTraineeHeaderNameToField(headerText) {
    const h = normalizeTraineeHeaderToken(headerText);
    if (!h) return 'ignore';
    if (['ลำดับ', 'ลำดับที่', 'ที่', 'no', 'no.', '#', 'id'].includes(h)) return 'ignore';
    if (h.includes('คำนำหน้า') || h.includes('คำนำหน้านาม') || h === 'ยศ' || h === 'prefix' || h === 'title') return 'prefix';
    if (
        h.includes('ชื่อ-นามสกุล') || h.includes('ชื่อ/นามสกุล') || h.includes('ชื่อนามสกุล') || h.includes('ชื่อและนามสกุล') ||
        h.includes('ชื่อ-สกุล') || h.includes('ชื่อ/สกุล') || h.includes('ชื่อสกุล') || h.includes('ชื่อและสกุล') ||
        h === 'fullname' || h === 'name'
    ) return 'fullName';
    if (
        !h.includes('สกุล') && !h.includes('โครงการ') && !h.includes('หลักสูตร') && !h.includes('หน่วยงาน') && !h.includes('สมาคม') &&
        (h === 'ชื่อ' || h.startsWith('ชื่อ(') || h.includes('ชื่อจริง') || h.includes('ชื่อตัว') || h.includes('ชื่อผู้เข้าอบรม') || h === 'firstname' || h === 'first_name')
    ) return 'firstName';
    if (h.includes('นามสกุล') || h === 'สกุล' || h.startsWith('สกุล(') || h === 'lastname' || h === 'last_name' || h === 'surname' || h === 'familyname') return 'lastName';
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

function detectHeaderRowIndex(matrix) {
    const limit = Math.min(Array.isArray(matrix) ? matrix.length : 0, 10);
    let bestIdx = -1;
    let bestScore = 0;
    let bestHasNameOrPrefix = false;
    for (let r = 0; r < limit; r++) {
        const row = matrix[r] || [];
        const fields = row.map(c => mapTraineeHeaderNameToField(c)).filter(f => f !== 'ignore');
        const hasNameOrPrefix = fields.some(f => f === 'prefix' || f === 'firstName' || f === 'lastName' || f === 'fullName');
        const score = fields.length;
        if ((hasNameOrPrefix || score >= 2) && (score > bestScore || (score === bestScore && hasNameOrPrefix && !bestHasNameOrPrefix))) {
            bestScore = score;
            bestIdx = r;
            bestHasNameOrPrefix = hasNameOrPrefix;
        }
    }
    return bestIdx;
}

function detectTraineeColumnMappings(rows, hasHeader) {
    if (!rows || rows.length === 0) return [];
    const colCount = Math.max(...rows.map(r => r.length));
    if (hasHeader && rows[0]) {
        const mapped = Array.from({ length: colCount }, (_, idx) => mapTraineeHeaderNameToField(rows[0][idx]));
        if (mapped.includes('firstName')) {
            mapped.forEach((field, idx) => {
                if (field === 'fullName' && normalizeTraineeHeaderToken(rows[0][idx]).includes('สกุล')) {
                    mapped[idx] = 'lastName';
                }
            });
        }
        return mapped;
    }

    const result = new Array(colCount).fill('ignore');
    const textCols = [];
    for (let idx = 0; idx < colCount; idx++) {
        const sample = rows.slice(0, 10).map(r => cleanTraineeText(r[idx])).filter(Boolean);
        if (sample.length === 0) continue;
        if (sample.every(v => /^\d{1,4}$/.test(v))) { result[idx] = 'ignore'; continue; }
        if (sample.some(v => /^\d{13}$/.test(v.replace(/\D/g, '')) && v.replace(/\D/g, '').length === 13)) { result[idx] = 'citizenId'; continue; }
        if (sample.filter(v => /^0\d{8,9}$/.test(v.replace(/\D/g, ''))).length >= Math.ceil(sample.length / 2)) { result[idx] = 'phone'; continue; }
        if (sample.every(v => ['ชาย', 'หญิง', 'ช', 'ญ', 'male', 'female'].includes(v.toLowerCase()))) { result[idx] = 'gender'; continue; }
        if (sample.every(v => v.includes('ผ่าน') || v.includes('สละสิทธิ์') || v.includes('ถอน'))) { result[idx] = 'resultStatus'; continue; }
        if (sample.filter(v => isStandaloneThaiPrefix(v)).length >= Math.ceil(sample.length * 0.6)) { result[idx] = 'prefix'; continue; }
        textCols.push({ idx, sample });
    }

    if (textCols.length > 0) {
        const firstCol = textCols[0];
        const multiWordCount = firstCol.sample.filter(v => /\s/.test(v)).length;
        const isFirstFullName = (multiWordCount >= Math.ceil(firstCol.sample.length * 0.6));
        let nextIdx = 0;
        if (isFirstFullName) {
            result[firstCol.idx] = 'fullName';
            nextIdx = 1;
        } else {
            result[firstCol.idx] = 'firstName';
            nextIdx = 1;
            if (textCols.length > 1) {
                result[textCols[1].idx] = 'lastName';
                nextIdx = 2;
            }
        }
        const extraFields = ['organization', 'province', 'certificateNo'];
        for (let k = nextIdx; k < textCols.length && (k - nextIdx) < extraFields.length; k++) {
            result[textCols[k].idx] = extraFields[k - nextIdx];
        }
    }
    return result;
}

function detectPasteColumnMapping(rows, hasHeader) {
    return detectTraineeColumnMappings(rows, hasHeader);
}

async function fetchTraineeCounts() {
    if (!isLoggedIn()) {
        traineeCountsMap = {};
        traineeCountsLoaded = false;
        return;
    }
    try {
        const res = await postApiAction({ action: 'getTraineeCounts', token: authToken }, 2);
        if (handleUnauthorizedResponse(res)) return;
        if (res && res.status === 'success' && res.counts && typeof res.counts === 'object') {
            traineeCountsMap = res.counts;
            traineeCountsLoaded = true;
            if (currentDataView === 'table' && typeof renderPaginatedView === 'function') {
                const startIdx = (currentPage - 1) * itemsPerPage;
                renderTable(finalDataForTable.slice(startIdx, startIdx + itemsPerPage));
            }
            if (typeof renderDashboardPersonnelSummaryCard === 'function') renderDashboardPersonnelSummaryCard();
            if (typeof updateExecutiveKpiAndAlerts === 'function') updateExecutiveKpiAndAlerts(currentFilteredData);
            if (typeof canViewTracker === 'function' && canViewTracker() && typeof renderCoordinatorTracker === 'function') renderCoordinatorTracker();
        }
    } catch (e) {}
}

function updateTraineeCountInMap(projectId, summary) {
    if (!projectId) return;
    traineeCountsMap[projectId] = {
        total: parseSafeNumber(summary?.total),
        passed: parseSafeNumber(summary?.passed)
    };
    traineeCountsLoaded = true;
    if (currentDataView === 'table' && typeof renderPaginatedView === 'function') {
        const startIdx = (currentPage - 1) * itemsPerPage;
        renderTable(finalDataForTable.slice(startIdx, startIdx + itemsPerPage));
    }
    if (typeof fetchPublicPersonnelSummary === 'function') fetchPublicPersonnelSummary(true);
    if (typeof renderDashboardPersonnelSummaryCard === 'function') renderDashboardPersonnelSummaryCard();
    if (typeof updateExecutiveKpiAndAlerts === 'function') updateExecutiveKpiAndAlerts(currentFilteredData);
    if (typeof canViewTracker === 'function' && canViewTracker() && typeof renderCoordinatorTracker === 'function') renderCoordinatorTracker();
    const mrM = document.getElementById('missingRosterModal');
    if (mrM && !mrM.classList.contains('hidden') && typeof renderMissingRosterModal === 'function') renderMissingRosterModal();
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

function onSingleTraineeFirstNameBlur() {
    const fnEl = document.getElementById('stFirstName');
    const lnEl = document.getElementById('stLastName');
    const prefEl = document.getElementById('stPrefix');
    if (!fnEl) return;
    const rawFn = cleanTraineeText(fnEl.value);
    if (!rawFn) return;
    const curPrefix = cleanTraineeText(prefEl ? prefEl.value : '');
    const curLast = cleanTraineeText(lnEl ? lnEl.value : '');
    const split = splitThaiFullName(rawFn);
    if (rawFn.includes(' ') && !curLast && split.lastName) {
        if (prefEl && !curPrefix && split.prefix) prefEl.value = split.prefix;
        fnEl.value = split.firstName;
        if (lnEl) lnEl.value = split.lastName;
        onSingleTraineePrefixInput();
    } else if (!curPrefix && split.prefix && split.firstName) {
        if (prefEl) prefEl.value = split.prefix;
        fnEl.value = split.firstName;
        if (lnEl && !curLast && split.lastName) lnEl.value = split.lastName;
        onSingleTraineePrefixInput();
    }
}

function openTraineesModal(projectId) {
    if (!isLoggedIn()) { openLoginModal(); return; }
    const cleanId = String(projectId || '').trim();
    const item = getAccessibleData(globalData).find(d => String(d.ID || '').trim() === cleanId);
    if (!item) {
        showToast('ไม่พบข้อมูลโครงการหรืออยู่นอกเหนือสิทธิ์ของคุณ', true);
        return;
    }
    activeTraineesProjectId = cleanId;
    activeTraineesPreviewSalt = '';
    activeTraineesRevealed = false;
    activeTraineesCanEdit = canUserEditItem(item);
    selectedTraineeIds.clear();
    deletedTraineesList = [];
    selectedDeletedTraineeIds.clear();
    updateTraineesBulkActionBar();

    document.getElementById('traineesModalProjectIdBadge').innerText = cleanId;
    const actText = item.Project_Name && item.Project_Name !== '-' ? item.Project_Name : (item.Project_Activity && item.Project_Activity !== '-' ? item.Project_Activity : '');
    document.getElementById('traineesModalSubtitle').innerText = `${item.Sub_Category || item.Main_Category || '-'}${actText ? ' • ' + actText : ''}`;

    document.getElementById('traineesSearchInput').value = '';
    document.getElementById('traineesResultFilter').value = '';
    closeSingleTraineeForm();
    resetTraineesImportPreview('excel');
    document.getElementById('traineesPasteInput').value = '';
    pasteRawMatrixCache = [];
    pasteColumnMappings = [];
    pasteSkippedSubHeaderCount = 0;
    pasteExcludedRawIndices.clear();
    parsedPasteTrainees = [];
    document.getElementById('traineesPasteMappingBox').classList.add('hidden');
    document.getElementById('traineesPastePreviewArea').classList.add('hidden');

    document.getElementById('btn-trainees-tab-excel').classList.toggle('hidden', !activeTraineesCanEdit);
    document.getElementById('btn-trainees-tab-paste').classList.toggle('hidden', !activeTraineesCanEdit);
    document.getElementById('btn-trainees-tab-trash')?.classList.toggle('hidden', !activeTraineesCanEdit);
    document.getElementById('btnToggleSingleTraineeForm').classList.toggle('hidden', !activeTraineesCanEdit);
    document.getElementById('btnRevealTraineeIds').classList.toggle('hidden', !activeTraineesCanEdit);
    document.getElementById('th-trainee-select')?.classList.toggle('hidden', !activeTraineesCanEdit);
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
    ['list', 'excel', 'paste', 'trash'].forEach(t => {
        document.getElementById(`trainees-pane-${t}`)?.classList.toggle('hidden', t !== tab);
        const btn = document.getElementById(`btn-trainees-tab-${t}`);
        if (btn) {
            const shouldHide = (t !== 'list' && !activeTraineesCanEdit);
            const activeCls = t === 'trash'
                ? 'px-3.5 py-2 border-b-2 border-rose-600 text-rose-800 font-bold text-xs sm:text-sm whitespace-nowrap transition'
                : 'px-3.5 py-2 border-b-2 border-teal-700 text-teal-900 font-bold text-xs sm:text-sm whitespace-nowrap transition';
            const idleCls = t === 'trash'
                ? 'px-3.5 py-2 border-b-2 border-transparent text-gray-500 hover:text-rose-700 font-semibold text-xs sm:text-sm whitespace-nowrap transition'
                : 'px-3.5 py-2 border-b-2 border-transparent text-gray-500 hover:text-teal-800 font-semibold text-xs sm:text-sm whitespace-nowrap transition';
            btn.className = (t === tab ? activeCls : idleCls) + (shouldHide ? ' hidden' : '');
        }
    });
    if (tab === 'trash' && activeTraineesCanEdit) {
        loadDeletedProjectTrainees();
    }
}

async function loadDeletedProjectTrainees() {
    if (!activeTraineesCanEdit || !activeTraineesProjectId) return;
    const stateMsg = document.getElementById('traineesTrashStateMsg');
    const tableWrap = document.getElementById('traineesTrashTableWrap');
    if (stateMsg) {
        stateMsg.innerText = '⏳ กำลังโหลดรายชื่อจากถังขยะ (Deleted_Trainees)...';
        stateMsg.classList.remove('hidden');
    }
    tableWrap?.classList.add('hidden');
    try {
        const res = await postApiAction({
            action: 'listDeletedTrainees',
            token: authToken,
            targetProjectId: activeTraineesProjectId
        }, 2);
        if (handleUnauthorizedResponse(res)) { closeTraineesModal(); return; }
        if (res && res.status === 'success') {
            deletedTraineesList = Array.isArray(res.items) ? res.items : [];
            const validIds = new Set(deletedTraineesList.map(t => t.traineeId));
            selectedDeletedTraineeIds.forEach(id => { if (!validIds.has(id)) selectedDeletedTraineeIds.delete(id); });
            renderDeletedTraineesTable();
        } else if (stateMsg) {
            stateMsg.innerText = (res && res.message) || 'ไม่สามารถโหลดถังขยะรายชื่อได้';
            stateMsg.classList.remove('hidden');
        }
    } catch (err) {
        if (stateMsg) {
            stateMsg.innerText = 'เกิดข้อผิดพลาดในการเชื่อมต่อถังขยะรายชื่อ';
            stateMsg.classList.remove('hidden');
        }
    }
}

function renderDeletedTraineesTable() {
    const tbody = document.getElementById('traineesTrashTableBody');
    const stateMsg = document.getElementById('traineesTrashStateMsg');
    const tableWrap = document.getElementById('traineesTrashTableWrap');
    const countEl = document.getElementById('traineesTrashCountLabel');
    const btnRestore = document.getElementById('btnRestoreSelectedTrainees');
    const selectAllCb = document.getElementById('traineesTrashSelectAllCb');

    if (countEl) countEl.innerText = `${deletedTraineesList.length.toLocaleString()} รายการ`;
    if (btnRestore) {
        const selCount = selectedDeletedTraineeIds.size;
        btnRestore.disabled = (selCount === 0);
        btnRestore.innerText = selCount > 0 ? `♻️ กู้คืนที่เลือก (${selCount})` : '♻️ กู้คืนที่เลือก';
    }
    if (selectAllCb) {
        const selCount = deletedTraineesList.filter(t => selectedDeletedTraineeIds.has(t.traineeId)).length;
        selectAllCb.checked = (deletedTraineesList.length > 0 && selCount === deletedTraineesList.length);
        selectAllCb.indeterminate = (selCount > 0 && selCount < deletedTraineesList.length);
    }

    if (!tbody) return;
    if (deletedTraineesList.length === 0) {
        tableWrap?.classList.add('hidden');
        if (stateMsg) {
            stateMsg.innerText = '🎉 ไม่มีรายชื่อในถังขยะของโครงการนี้';
            stateMsg.classList.remove('hidden');
        }
        return;
    }

    stateMsg?.classList.add('hidden');
    tableWrap?.classList.remove('hidden');

    tbody.innerHTML = deletedTraineesList.map((t, idx) => {
        const fullName = formatTraineeFullName(t.prefix, t.firstName, t.lastName);
        const safeTid = escapeJsString(t.traineeId);
        const isChecked = selectedDeletedTraineeIds.has(t.traineeId);
        return `<tr class="${isChecked ? 'bg-teal-50/50' : 'hover:bg-gray-50'}">
            <td class="p-2.5 text-center"><input type="checkbox" ${isChecked ? 'checked' : ''} onchange="toggleDeletedTraineeSelection('${safeTid}', this.checked)" class="rounded border-gray-300 text-teal-700 cursor-pointer"></td>
            <td class="p-2.5 text-center text-gray-400 font-mono">${idx + 1}</td>
            <td class="p-2.5">
                <div class="font-semibold text-gray-800">${escapeHtml(fullName || '-')}</div>
                <div class="text-[10px] font-mono text-gray-400">${escapeHtml(t.traineeId || '')}</div>
            </td>
            <td class="p-2.5 text-xs">
                <div class="font-medium text-gray-800">${escapeHtml(t.roleType || '-')}</div>
                <div class="text-gray-500">${escapeHtml(t.organization || '-')}${t.province ? ` (${escapeHtml(t.province)})` : ''}</div>
            </td>
            <td class="p-2.5 text-xs">
                <div class="font-mono text-gray-700">${escapeHtml(t.deletedAt || '-')}</div>
                <div class="text-gray-500">${escapeHtml(t.deletedBy || '-')}</div>
            </td>
            <td class="p-2.5 text-xs text-rose-700">${escapeHtml(t.deleteReason || '-')}</td>
            <td class="p-2.5 text-center"><button type="button" onclick="restoreDeletedTraineesByIds(['${safeTid}'])" class="px-2.5 py-1 bg-teal-50 hover:bg-teal-100 text-teal-800 border border-teal-200 rounded text-[11px] font-bold whitespace-nowrap">♻️ กู้คืน</button></td>
        </tr>`;
    }).join('');
}

function toggleDeletedTraineeSelection(tid, checked) {
    if (!tid) return;
    if (checked) selectedDeletedTraineeIds.add(tid);
    else selectedDeletedTraineeIds.delete(tid);
    renderDeletedTraineesTable();
}

function toggleSelectAllDeletedTrainees(checked) {
    deletedTraineesList.forEach(t => {
        if (!t.traineeId) return;
        if (checked) selectedDeletedTraineeIds.add(t.traineeId);
        else selectedDeletedTraineeIds.delete(t.traineeId);
    });
    renderDeletedTraineesTable();
}

function restoreSelectedDeletedTrainees() {
    const ids = Array.from(selectedDeletedTraineeIds);
    if (ids.length === 0) return;
    restoreDeletedTraineesByIds(ids);
}

async function restoreDeletedTraineesByIds(ids) {
    if (!activeTraineesCanEdit || !activeTraineesProjectId || !Array.isArray(ids) || ids.length === 0) return;
    if (!confirm(`ยืนยันกู้คืนรายชื่อจำนวน ${ids.length.toLocaleString()} คน กลับเข้าโครงการ ${activeTraineesProjectId} หรือไม่?`)) return;

    const btn = document.getElementById('btnRestoreSelectedTrainees');
    const origText = btn ? btn.innerText : '';
    if (btn) { btn.innerText = 'กำลังกู้คืน...'; btn.disabled = true; }
    try {
        const res = await fetchWithRetry(SCRIPT_URL, {
            method: 'POST',
            body: JSON.stringify({
                action: 'restoreDeletedTrainees',
                token: authToken,
                targetProjectId: activeTraineesProjectId,
                traineeIds: ids
            }),
            headers: { 'Content-Type': 'text/plain;charset=utf-8' }
        }, 4, 1800, btn);
        if (handleUnauthorizedResponse(res)) { closeTraineesModal(); return; }
        if (res && res.status === 'success') {
            ids.forEach(id => selectedDeletedTraineeIds.delete(id));
            showToast(res.message || `กู้คืนรายชื่อ ${ids.length} คนเรียบร้อยแล้ว`);
            await loadActiveProjectTrainees(activeTraineesRevealed, '');
            await loadDeletedProjectTrainees();
        } else {
            alert((res && res.message) || 'กู้คืนรายชื่อไม่สำเร็จ');
        }
    } catch (err) {
        alert('เชื่อมต่อเซิร์ฟเวอร์ไม่สำเร็จ กรุณาลองใหม่');
    } finally {
        if (btn) { btn.innerText = origText; renderDeletedTraineesTable(); }
    }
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
            activeTraineesPreviewSalt = String(res.previewSalt || '').trim();
            const validIds = new Set(activeTraineesList.map(t => t.traineeId));
            selectedTraineeIds.forEach(id => { if (!validIds.has(id)) selectedTraineeIds.delete(id); });
            activeTraineesCanEdit = Boolean(res.canEdit);
            activeTraineesRevealed = Boolean(res.revealed);
            updateTraineesModalSummaryUI(res.summary, res.projectPassedPeople);
            updateTraineeCountInMap(activeTraineesProjectId, res.summary);
            renderTraineesListTable();
            updateTraineesBulkActionBar();
            if (excelRawMatrixCache.length > 0) rebuildExcelPreviewFromMatrix(true);
            if (pasteRawMatrixCache.length > 0) parseTraineesPasteInput(pasteColumnMappings.length > 0);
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

    const filtered = getFilteredActiveTrainees();

    const selectAllCb = document.getElementById('traineesSelectAllCheckbox');
    if (selectAllCb) {
        const selectedVisible = filtered.filter(t => selectedTraineeIds.has(t.traineeId)).length;
        selectAllCb.checked = (filtered.length > 0 && selectedVisible === filtered.length);
        selectAllCb.indeterminate = (selectedVisible > 0 && selectedVisible < filtered.length);
    }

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
        const fullName = formatTraineeFullName(t.prefix, t.firstName, t.lastName);
        const safeTid = escapeJsString(t.traineeId);
        const isChecked = selectedTraineeIds.has(t.traineeId);
        const resBadge = t.resultStatus === 'ไม่ผ่าน'
            ? 'bg-red-100 text-red-700'
            : t.resultStatus === 'สละสิทธิ์'
                ? 'bg-gray-200 text-gray-700'
                : 'bg-emerald-100 text-emerald-700';
        const selectCell = activeTraineesCanEdit
            ? `<td class="p-2.5 text-center"><input type="checkbox" ${isChecked ? 'checked' : ''} onchange="toggleTraineeSelection('${safeTid}', this.checked)" class="rounded border-gray-300 text-teal-700 cursor-pointer"></td>`
            : '';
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
        return `<tr class="${isChecked ? 'bg-rose-50/40' : 'hover:bg-teal-50/40'}">
            ${selectCell}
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
    const nameLabel = target ? formatTraineeFullName(target.prefix, target.firstName, target.lastName) : traineeId;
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
            selectedTraineeIds.delete(traineeId);
            showToast(res.message || 'ลบรายชื่อเรียบร้อยแล้ว');
            await loadActiveProjectTrainees(activeTraineesRevealed, '');
        } else {
            alert((res && res.message) || 'ลบรายชื่อไม่สำเร็จ');
        }
    } catch (err) {
        alert('เชื่อมต่อเซิร์ฟเวอร์ไม่สำเร็จ กรุณาลองใหม่');
    }
}

function updateTraineesBulkActionBar() {
    const bar = document.getElementById('traineesBulkActionBar');
    const countEl = document.getElementById('traineesSelectedCount');
    if (countEl) countEl.innerText = selectedTraineeIds.size.toLocaleString();
    if (bar) {
        bar.classList.toggle('hidden', !activeTraineesCanEdit || selectedTraineeIds.size === 0);
    }
}

function toggleTraineeSelection(traineeId, checked) {
    if (!traineeId) return;
    if (checked) selectedTraineeIds.add(traineeId);
    else selectedTraineeIds.delete(traineeId);
    updateTraineesBulkActionBar();
    renderTraineesListTable();
}

function getFilteredActiveTrainees() {
    const q = String((document.getElementById('traineesSearchInput') || {}).value || '').trim().toLowerCase();
    const resFilter = (document.getElementById('traineesResultFilter') || {}).value || '';
    return activeTraineesList.filter(t => {
        if (resFilter && (t.resultStatus || 'ผ่านการอบรม') !== resFilter) return false;
        if (!q) return true;
        const full1 = formatTraineeFullName(t.prefix, t.firstName, t.lastName);
        const full2 = `${t.firstName || ''} ${t.lastName || ''}`.trim();
        return [full1, full2, t.prefix, t.firstName, t.lastName, t.organization, t.province, t.certificateNo, t.roleType, t.citizenId]
            .some(v => String(v || '').toLowerCase().includes(q));
    });
}

function toggleSelectAllTrainees(checked) {
    const visible = getFilteredActiveTrainees();
    visible.forEach(t => {
        if (!t.traineeId) return;
        if (checked) selectedTraineeIds.add(t.traineeId);
        else selectedTraineeIds.delete(t.traineeId);
    });
    updateTraineesBulkActionBar();
    renderTraineesListTable();
}

function clearTraineeSelection() {
    selectedTraineeIds.clear();
    updateTraineesBulkActionBar();
    renderTraineesListTable();
}

async function confirmBulkDeleteTrainees() {
    const ids = Array.from(selectedTraineeIds);
    if (!activeTraineesCanEdit || !activeTraineesProjectId || ids.length === 0) return;
    if (!confirm(`ยืนยันลบรายชื่อที่เลือกจำนวน ${ids.length.toLocaleString()} คน ออกจากโครงการ ${activeTraineesProjectId}?\n(ระบบจะสำรองข้อมูลทั้งหมดไว้ใน Deleted_Trainees)`)) return;

    const btn = document.getElementById('btnBulkDeleteTrainees');
    if (btn && btn.disabled) return;
    const origText = btn ? btn.innerText : '';
    if (btn) { btn.innerText = `กำลังลบ ${ids.length} รายชื่อ...`; btn.disabled = true; }

    try {
        const res = await fetchWithRetry(SCRIPT_URL, {
            method: 'POST',
            body: JSON.stringify({
                action: 'deleteTraineesBatch',
                token: authToken,
                targetProjectId: activeTraineesProjectId,
                traineeIds: ids,
                reason: 'ลบรายชื่อแบบเลือกหลายรายการ'
            }),
            headers: { 'Content-Type': 'text/plain;charset=utf-8' }
        }, 4, 1800, btn);

        if (handleUnauthorizedResponse(res)) { closeTraineesModal(); return; }
        if (res && res.status === 'success') {
            selectedTraineeIds.clear();
            updateTraineesBulkActionBar();
            showToast(res.message || `ลบรายชื่อ ${ids.length} คนเรียบร้อยแล้ว`);
            await loadActiveProjectTrainees(activeTraineesRevealed, '');
            return;
        }
        if (res && /ไม่พบคำสั่ง|ไม่พบรายการข้อมูลโครงการที่จะบันทึก|คุณไม่มีสิทธิ์บันทึกหรือแก้ไขข้อมูลรายการ|unknown action|invalid action/i.test(String(res.message || ''))) {
            let deleted = 0;
            for (let i = 0; i < ids.length; i++) {
                if (btn) btn.innerText = `กำลังลบ ${i + 1}/${ids.length}...`;
                const r = await postApiAction({
                    action: 'deleteTrainee',
                    token: authToken,
                    projectId: activeTraineesProjectId,
                    traineeId: ids[i],
                    reason: 'ลบรายชื่อแบบเลือกหลายรายการ'
                }, 2);
                if (handleUnauthorizedResponse(r)) { closeTraineesModal(); return; }
                if (r && r.status === 'success') {
                    deleted++;
                    selectedTraineeIds.delete(ids[i]);
                }
            }
            updateTraineesBulkActionBar();
            await loadActiveProjectTrainees(activeTraineesRevealed, '');
            showToast(`ลบรายชื่อสำเร็จ ${deleted}/${ids.length} คน`);
            return;
        }
        alert((res && res.message) || 'ลบรายชื่อไม่สำเร็จ');
    } catch (err) {
        alert('เชื่อมต่อเซิร์ฟเวอร์ไม่สำเร็จ กรุณาลองใหม่');
    } finally {
        if (btn) { btn.innerText = origText; btn.disabled = false; }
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

function renderTraineeImportPreviewTable(rows, tbodyId, summaryId, source = 'excel', skippedSubHeaderCount = 0, excludedCount = 0) {
    const tbody = document.getElementById(tbodyId);
    const sumEl = document.getElementById(summaryId);
    if (!tbody) return;
    const total = rows.length;
    const ready = rows.filter(r => !r._willSkip).length;
    const dupCount = rows.filter(r => r._dupSource === 'existing' || r._dupSource === 'batch').length;
    const missingLastCount = rows.filter(r => !r._willSkip && r._missingLastName).length;
    const cidWarnCount = rows.filter(r => !r._willSkip && (r._cidStatus === 'invalid_checksum' || r._cidStatus === 'invalid_length')).length;
    const safeSource = escapeJsString(source);

    if (sumEl) {
        const subHintText = skippedSubHeaderCount > 0 ? ` • <span class="text-blue-700">ข้ามแถวคำอธิบายหัวตาราง ${skippedSubHeaderCount} แถวอัตโนมัติ</span>` : '';
        const restoreBtn = excludedCount > 0 ? ` • <button type="button" onclick="restoreExcludedImportRows('${safeSource}')" class="text-indigo-700 hover:underline font-bold">↩️ คืนแถวที่คัดออก (${excludedCount})</button>` : '';
        sumEl.innerHTML = `พบทั้งหมด <b>${total.toLocaleString()}</b> แถว • <span class="text-emerald-700">พร้อมนำเข้า ${ready.toLocaleString()} คน</span>${dupCount > 0 ? ` • <span class="text-amber-700">ซ้ำ ${dupCount.toLocaleString()} คน</span>` : ''}${missingLastCount > 0 ? ` • <span class="text-rose-700 font-bold">⚠️ ไม่มีนามสกุล ${missingLastCount.toLocaleString()} คน</span>` : ''}${cidWarnCount > 0 ? ` • <span class="text-rose-700">เลขบัตรไม่ตรง Checksum ${cidWarnCount.toLocaleString()} คน</span>` : ''}${subHintText}${restoreBtn}`;
    }

    const previewHtml = rows.slice(0, 200).map(r => {
        let statusBadge = '<span class="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 font-semibold">✓ พร้อมนำเข้า</span>';
        let rowCls = '';
        if (r._dupSource === 'invalid_name') {
            statusBadge = '<span class="px-2 py-0.5 rounded-full bg-red-100 text-red-700 font-semibold">✕ ไม่มีชื่อ-นามสกุล</span>';
            rowCls = 'bg-red-50/70';
        } else if (r._dupSource === 'existing') {
            const lbl = r._dupReason === 'cid' ? '⚠️ เลขบัตรซ้ำกับข้อมูลเดิม' : '⚠️ ชื่อซ้ำกับข้อมูลเดิม';
            statusBadge = `<span class="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 font-semibold">${lbl}</span>`;
            rowCls = 'bg-amber-50/60';
        } else if (r._dupSource === 'batch') {
            const lbl = r._dupReason === 'cid' ? '⚠️ เลขบัตรซ้ำในชุดเดียวกัน' : '⚠️ ชื่อซ้ำในชุดเดียวกัน';
            statusBadge = `<span class="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 font-semibold">${lbl}</span>`;
            rowCls = 'bg-amber-50/60';
        } else if (r._cidStatus === 'invalid_checksum' || r._cidStatus === 'invalid_length') {
            statusBadge = '<span class="px-2 py-0.5 rounded-full bg-orange-100 text-orange-800 font-semibold">⚠️ เลขบัตรไม่ตรง Checksum</span>';
        } else if (r._missingLastName) {
            statusBadge = '<span class="px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 font-semibold">⚠️ ไม่มีนามสกุล</span>';
            rowCls = 'bg-rose-50/40';
        }
        const prefixCell = r.prefix
            ? escapeHtml(r.prefix)
            : '<span class="text-gray-400">-</span>';
        const firstCell = r.firstName
            ? escapeHtml(r.firstName)
            : '<span class="text-red-500 font-semibold">(ว่าง)</span>';
        const lastCell = r.lastName
            ? escapeHtml(r.lastName)
            : '<span class="text-rose-600 font-semibold">(ไม่มีนามสกุล)</span>';
        const rawIdx = Number(r._rawIdx !== undefined ? r._rawIdx : (r.rowNo - 1));
        return `<tr class="${rowCls}">
            <td class="p-2 text-gray-400 font-mono">${r.rowNo}</td>
            <td class="p-2 text-gray-700">${prefixCell}</td>
            <td class="p-2 font-medium text-gray-800">${firstCell}</td>
            <td class="p-2 font-medium text-gray-800">${lastCell}</td>
            <td class="p-2 font-mono">${escapeHtml(r.citizenId || '-')}</td>
            <td class="p-2 text-gray-600">${escapeHtml(r.organization || '-')}${r.province ? ` (${escapeHtml(r.province)})` : ''}</td>
            <td class="p-2">${escapeHtml(r.certificateNo || '-')} • ${escapeHtml(r.resultStatus)}</td>
            <td class="p-2">${statusBadge}</td>
            <td class="p-2 text-center"><button type="button" onclick="removeTraineeImportPreviewRow('${safeSource}', ${rawIdx})" title="คัดแถวนี้ออกจากการนำเข้า" class="px-1.5 py-0.5 rounded bg-gray-100 hover:bg-rose-100 text-gray-500 hover:text-rose-700 font-bold transition">✕</button></td>
        </tr>`;
    }).join('');
    const overflowNotice = rows.length > 200
        ? `<tr class="bg-blue-50/70"><td colspan="9" class="p-2.5 text-center text-xs font-semibold text-blue-900">... แสดงตัวอย่าง 200 แถวแรก จากทั้งหมด ${total.toLocaleString()} แถว (ระบบจะนำเข้าครบทั้งหมด ${ready.toLocaleString()} คนที่พร้อมนำเข้า)</td></tr>`
        : '';
    tbody.innerHTML = previewHtml + overflowNotice;
}

function removeTraineeImportPreviewRow(source, rawIdx) {
    const idxNum = Number(rawIdx);
    if (!Number.isFinite(idxNum)) return;
    if (source === 'excel') {
        excelExcludedRawIndices.add(idxNum);
        rebuildExcelPreviewFromMatrix(true);
    } else {
        pasteExcludedRawIndices.add(idxNum);
        parseTraineesPasteInput(true);
    }
}

function restoreExcludedImportRows(source) {
    if (source === 'excel') {
        excelExcludedRawIndices.clear();
        rebuildExcelPreviewFromMatrix(true);
    } else {
        pasteExcludedRawIndices.clear();
        parseTraineesPasteInput(true);
    }
}

function renderTraineeColMappingGrid(containerId, matrix, mappings, onchangeFnName) {
    const mapRowEl = document.getElementById(containerId);
    if (!mapRowEl || !matrix || matrix.length === 0) return;
    const colCount = mappings.length;
    mapRowEl.innerHTML = Array.from({ length: colCount }, (_, idx) => {
        const sampleHeader = matrix[0] && matrix[0][idx] ? matrix[0][idx] : `คอลัมน์ ${idx + 1}`;
        const opts = PASTE_FIELD_OPTIONS.map(o => `<option value="${o.val}" ${mappings[idx] === o.val ? 'selected' : ''}>${escapeHtml(o.label)}</option>`).join('');
        return `<div class="bg-white border border-gray-200 rounded-lg p-1.5">
            <div class="text-[10px] text-gray-500 truncate mb-1" title="${escapeHtml(sampleHeader)}">ช่อง ${idx + 1}: ${escapeHtml(sampleHeader)}</div>
            <select onchange="${onchangeFnName}(${idx}, this.value)" class="w-full text-[11px] font-semibold border border-gray-300 rounded px-1.5 py-1 bg-white">${opts}</select>
        </div>`;
    }).join('');
}

function mapMatrixRowsToRawObjects(matrix, mappings, hasHeader) {
    const dataRows = hasHeader ? matrix.slice(1) : matrix;
    return dataRows.map(cols => {
        const obj = {};
        mappings.forEach((field, idx) => {
            if (field && field !== 'ignore' && cols[idx] !== undefined && cols[idx] !== '') {
                obj[field] = cols[idx];
            }
        });
        return obj;
    });
}

function resetTraineesImportPreview(source) {
    if (source === 'excel') {
        parsedExcelTrainees = [];
        excelWorkbookCache = null;
        excelRawMatrixCache = [];
        excelColumnMappings = [];
        excelSkippedTopRows = 0;
        excelSkippedSubHeaderCount = 0;
        excelExcludedRawIndices.clear();
        const inp = document.getElementById('traineesExcelInput');
        if (inp) inp.value = '';
        const hint = document.getElementById('traineesExcelHeaderHint');
        if (hint) hint.innerText = '';
        document.getElementById('traineesExcelSheetBar')?.classList.add('hidden');
        document.getElementById('traineesExcelMappingBox')?.classList.add('hidden');
        document.getElementById('traineesExcelDropArea')?.classList.remove('hidden');
        document.getElementById('traineesExcelPreviewArea')?.classList.add('hidden');
    }
}

function rebuildExcelPreviewFromMatrix(keepExistingMapping = true) {
    if (!excelRawMatrixCache || excelRawMatrixCache.length === 0) return;
    if (!keepExistingMapping) excelExcludedRawIndices.clear();
    const hasHeader = document.getElementById('traineesExcelHasHeader')?.checked !== false;
    const colCount = Math.max(...excelRawMatrixCache.map(r => r.length));
    if (!keepExistingMapping || excelColumnMappings.length !== colCount) {
        excelColumnMappings = detectTraineeColumnMappings(excelRawMatrixCache, hasHeader);
    }
    renderTraineeColMappingGrid('traineesExcelColMapRow', excelRawMatrixCache, excelColumnMappings, 'onExcelColMappingChange');
    document.getElementById('traineesExcelMappingBox')?.classList.remove('hidden');

    const rawObjs = mapMatrixRowsToRawObjects(excelRawMatrixCache, excelColumnMappings, hasHeader);
    const stripped = stripLeadingSubHeaderRows(rawObjs);
    excelSkippedSubHeaderCount = stripped.skippedCount;
    const taggedRows = stripped.rows
        .map((r, i) => ({ ...r, _rawIdx: i }))
        .filter(r => !excelExcludedRawIndices.has(r._rawIdx));
    const skipDup = document.getElementById('traineesExcelSkipDup')?.checked !== false;
    const proj = globalData.find(d => String(d.ID || '').trim() === activeTraineesProjectId);
    parsedExcelTrainees = buildTraineeImportPreview(taggedRows, activeTraineesList, skipDup, inferDefaultRoleFromProject(proj), activeTraineesPreviewSalt);
    renderTraineeImportPreviewTable(parsedExcelTrainees, 'traineesExcelPreviewBody', 'traineesExcelPreviewSummary', 'excel', excelSkippedSubHeaderCount, excelExcludedRawIndices.size);
}

function onExcelColMappingChange(colIdx, newField) {
    excelColumnMappings[colIdx] = newField;
    rebuildExcelPreviewFromMatrix(true);
}

function rebuildExcelPreviewFromCache() {
    rebuildExcelPreviewFromMatrix(true);
}
document.getElementById('traineesExcelSkipDup')?.addEventListener('change', rebuildExcelPreviewFromCache);

function loadExcelSheetIntoMatrix(sheetName) {
    if (!excelWorkbookCache || !excelWorkbookCache.Sheets[sheetName]) return false;
    const rawMatrix = XLSX.utils.sheet_to_json(excelWorkbookCache.Sheets[sheetName], { header: 1, raw: false, defval: '' });
    const nonEmpty = (rawMatrix || [])
        .map(row => (Array.isArray(row) ? row.map(c => cleanTraineeText(c)) : []))
        .filter(row => row.some(c => c !== ''));
    if (nonEmpty.length === 0) return false;

    const detectedIdx = detectHeaderRowIndex(nonEmpty);
    const hasHeaderCb = document.getElementById('traineesExcelHasHeader');
    const hintEl = document.getElementById('traineesExcelHeaderHint');
    if (detectedIdx >= 0) {
        excelSkippedTopRows = detectedIdx;
        excelRawMatrixCache = nonEmpty.slice(detectedIdx);
        if (hasHeaderCb) hasHeaderCb.checked = true;
        if (hintEl) hintEl.innerText = detectedIdx > 0 ? `(ข้ามหัวกระดาษด้านบน ${detectedIdx} แถวอัตโนมัติ)` : '';
    } else {
        excelSkippedTopRows = 0;
        excelRawMatrixCache = nonEmpty;
        if (hasHeaderCb) hasHeaderCb.checked = false;
        if (hintEl) hintEl.innerText = '(ไม่พบแถวหัวตาราง — ตรวจจากข้อมูลจริงอัตโนมัติ)';
    }

    document.getElementById('traineesExcelDropArea')?.classList.add('hidden');
    document.getElementById('traineesExcelPreviewArea')?.classList.remove('hidden');
    rebuildExcelPreviewFromMatrix(false);
    return true;
}

function onExcelSheetChange(sheetName) {
    if (!loadExcelSheetIntoMatrix(sheetName)) {
        alert('ชีตที่เลือกไม่มีข้อมูล');
    }
}

function handleTraineesExcelFile(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = function(e) {
        try {
            const data = new Uint8Array(e.target.result);
            const wb = XLSX.read(data, { type: 'array', raw: false });
            excelWorkbookCache = wb;
            const sheets = Array.isArray(wb.SheetNames) ? wb.SheetNames : [];
            if (sheets.length === 0) {
                alert('ไม่พบข้อมูลในไฟล์ Excel');
                return;
            }
            const sheetBar = document.getElementById('traineesExcelSheetBar');
            const sheetSel = document.getElementById('traineesExcelSheetSelect');
            if (sheetSel) {
                sheetSel.innerHTML = sheets.map(s => `<option value="${escapeHtml(s)}">${escapeHtml(s)}</option>`).join('');
                sheetSel.value = sheets[0];
            }
            if (sheetBar) sheetBar.classList.toggle('hidden', sheets.length <= 1);
            if (!loadExcelSheetIntoMatrix(sheets[0])) {
                alert('ไม่พบข้อมูลในไฟล์ Excel');
                return;
            }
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
        pasteSkippedSubHeaderCount = 0;
        pasteExcludedRawIndices.clear();
        parsedPasteTrainees = [];
        mapBox?.classList.add('hidden');
        prevArea?.classList.add('hidden');
        return;
    }
    if (!keepExistingMapping) pasteExcludedRawIndices.clear();
    const matrix = lines.map(line => line.split('\t').map(c => cleanTraineeText(c)));
    pasteRawMatrixCache = matrix;
    const hasHeader = document.getElementById('traineesPasteHasHeader')?.checked !== false;
    const colCount = Math.max(...matrix.map(r => r.length));
    if (!keepExistingMapping || pasteColumnMappings.length !== colCount) {
        pasteColumnMappings = detectTraineeColumnMappings(matrix, hasHeader);
    }

    renderTraineeColMappingGrid('traineesPasteColMapRow', matrix, pasteColumnMappings, 'onPasteColMappingChange');
    mapBox?.classList.remove('hidden');

    const rawObjs = mapMatrixRowsToRawObjects(matrix, pasteColumnMappings, hasHeader);
    const stripped = stripLeadingSubHeaderRows(rawObjs);
    pasteSkippedSubHeaderCount = stripped.skippedCount;
    const taggedRows = stripped.rows
        .map((r, i) => ({ ...r, _rawIdx: i }))
        .filter(r => !pasteExcludedRawIndices.has(r._rawIdx));
    const skipDup = document.getElementById('traineesPasteSkipDup')?.checked !== false;
    const proj = globalData.find(d => String(d.ID || '').trim() === activeTraineesProjectId);
    parsedPasteTrainees = buildTraineeImportPreview(taggedRows, activeTraineesList, skipDup, inferDefaultRoleFromProject(proj), activeTraineesPreviewSalt);
    prevArea?.classList.toggle('hidden', parsedPasteTrainees.length === 0 && pasteExcludedRawIndices.size === 0);
    renderTraineeImportPreviewTable(parsedPasteTrainees, 'traineesPastePreviewBody', 'traineesPastePreviewSummary', 'paste', pasteSkippedSubHeaderCount, pasteExcludedRawIndices.size);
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
    const missingLast = toSend.filter(r => !r.lastName).length;
    if (missingLast > 0) {
        if (!confirm(`⚠️ พบรายชื่อที่ไม่มีนามสกุลจำนวน ${missingLast} จาก ${toSend.length} คน\nแนะนำให้ตรวจสอบการจับคู่คอลัมน์ด้านบนก่อน (กด "ยกเลิก" เพื่อกลับไปแก้ หรือกด "ตกลง" เพื่อนำเข้าต่อ)`)) {
            return;
        }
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
