// กำหนด Folder ID สำหรับเก็บไฟล์ PDF หลักฐาน
const FOLDER_ID = "1KMz829UvCp5jysccJ9AuUTKgpN_78fCd";
// กำหนดชื่อแผ่นงาน (Sheet) หลักและแผ่นงานระบบสิทธิ์
const SHEET_NAME = "Data";
const USERS_SHEET_NAME = "Users";
const SESSIONS_SHEET_NAME = "Sessions";
const AUDIT_SHEET_NAME = "Audit_Log";
const DELETED_SHEET_NAME = "Deleted_Projects";
const MASTER_CONFIG_SHEET_NAME = "Master_Config";
const MASTER_CONFIG_HEADERS = ["Key", "Value_JSON", "Last_Updated", "Updated_By"];
const ASSOC_YEAR_STATUS_SHEET_NAME = "Association_Year_Status";
const ASSOC_YEAR_STATUS_HEADERS = ["Fiscal_Year", "Association", "Status", "Reason", "Updated_At", "Updated_By"];
const SESSION_TTL_MS = 12 * 60 * 60 * 1000; // 12 ชั่วโมง (สำหรับเครื่องส่วนกลาง)
const REMEMBER_SESSION_TTL_MS = 90 * 24 * 60 * 60 * 1000; // 90 วัน (จดจำการเข้าสู่ระบบ)
const SLIDING_RENEW_THRESHOLD_MS = 60 * 24 * 60 * 60 * 1000; // ต่ออายุอัตโนมัติเมื่อเหลือ < 60 วัน
const DATA_CACHE_PREFIX = "SRTD_DATA_V1_";
const DATA_CACHE_TTL_SEC = 60;
const DATA_CACHE_CHUNK_SIZE = 85000;
const DATA_CACHE_MAX_CHUNKS = 30;
const LOGIN_MAX_FAILS = 5;
const LOGIN_LOCK_TTL_SEC = 15 * 60;
const LOGIN_RATE_PREFIX = "SRTD_LOGIN_FAIL_";
const BACKUP_FOLDER_NAME = "SRTD_Backups";
const BACKUP_RETENTION_SETS = 8;
const BACKUP_META_PROP_KEY = "SRTD_LAST_BACKUP_META_V1";
const AUDIT_ARCHIVE_THRESHOLD = 5000;
const AUDIT_KEEP_LATEST_DEFAULT = 1000;
const TRAINEES_DB_NAME = "SRTD_Trainees_DB";
const TRAINEES_PROP_KEY = "TRAINEES_SPREADSHEET_ID";
const TRAINEES_SALT_PROP_KEY = "TRAINEES_CITIZEN_SALT";
const TRAINEES_COUNTS_CACHE_KEY = "SRTD_TRAINEE_COUNTS_V1";
const DELETED_TRAINEES_SHEET_NAME = "Deleted_Trainees";
const TRAINEES_HEADERS = [
  "Trainee_ID", "Project_ID", "Prefix", "First_Name", "Last_Name",
  "Citizen_ID", "Citizen_ID_Hash", "Gender", "Role_Type",
  "Organization", "Province", "Certificate_No", "Result_Status",
  "Phone", "Created_At", "Updated_By"
];
const DELETED_TRAINEES_HEADERS = ["Deleted_At", "Deleted_By", "Delete_Reason"].concat(TRAINEES_HEADERS);
const TRAINEE_TEXT_COL_NAMES = ["Trainee_ID", "Project_ID", "Citizen_ID", "Citizen_ID_Hash", "Certificate_No", "Phone"];

// โครงสร้างคอลัมน์มาตรฐาน (Smart Headers)
const REQUIRED_HEADERS = [
  "ID", "Main_Category", "Sub_Category", "Project_Activity", "Project_Name",
  "Location", "Start_Date", "End_Date", "Target_People", "Passed_People",
  "Approved_Budget", "Used_Budget", "Operation_Status", "Payment_Status",
  "Evidence_File", "Last_Updated", "Project_Level", "Training_Level", "Updated_By"
];

const USERS_HEADERS = [
  "Username", "Password_Hash", "Salt", "Display_Name", "Role",
  "Allow_SAT", "Allowed_Associations", "Active", "Created_At", "Last_Login"
];

const SESSIONS_HEADERS = ["Token", "Username", "Expires_At", "Created_At"];

const AUDIT_HEADERS = [
  "Timestamp", "Username", "Display_Name", "Role", "Action",
  "Project_ID", "Main_Category", "Sub_Category", "Changed_Fields"
];

const TRACKED_AUDIT_FIELDS = [
  { key: "ID", label: "รหัสโครงการ" },
  { key: "Main_Category", label: "หน่วยงาน" },
  { key: "Sub_Category", label: "สมาคม/หลักสูตร" },
  { key: "Project_Level", label: "ระดับโครงการ" },
  { key: "Training_Level", label: "ระดับหลักสูตร" },
  { key: "Project_Activity", label: "กิจกรรม" },
  { key: "Project_Name", label: "ชื่อรายการ" },
  { key: "Location", label: "สถานที่" },
  { key: "Start_Date", label: "วันเริ่มต้น" },
  { key: "End_Date", label: "วันสิ้นสุด" },
  { key: "Target_People", label: "เป้าหมาย" },
  { key: "Passed_People", label: "ผ่านอบรม" },
  { key: "Approved_Budget", label: "งบอนุมัติ" },
  { key: "Used_Budget", label: "งบใช้จริง" },
  { key: "Operation_Status", label: "สถานะงาน" },
  { key: "Payment_Status", label: "สถานะเบิกจ่าย" }
];

// 🌟 ฟังก์ชันบังคับขอสิทธิ์เข้าถึง Google Drive (กดเรียกใช้ 1 ครั้งหากยังไม่ได้ขอสิทธิ์)
function testDrivePermission() {
  const folder = DriveApp.getFolderById(FOLDER_ID);
  Logger.log("✅ สิทธิ์การเข้าถึงสมบูรณ์ โฟลเดอร์ชื่อ: " + folder.getName());
}

// ฟังก์ชันสำหรับแปลงคำว่า "ทั่วไป" เป็น "ไม่ระบุ"
function sanitizeText(val) {
  if (typeof val === 'string' && val.trim() === 'ทั่วไป') {
    return 'ไม่ระบุ';
  }
  return val;
}

const LEGACY_ASSOC_NAME_MAP = {
  "ราชยานยนต์สมาคมแห่งประเทศไทย ในพระบรมราชูปถัมภ์ สมาคมกีฬา": "ราชยานยนต์สมาคมแห่งประเทศไทย ในพระบรมราชูปถัมภ์",
  "สมาคมกีฬาฟันดาบแห่งประเทศไทย ในพระราชูปถัมภ์ ของสมเด็จพระบรมโอรสาธิราชฯ สยามมกุฏราชกุมาร": "สมาคมกีฬาฟันดาบแห่งประเทศไทย ในพระราชูปถัมภ์ของสมเด็จพระบรมโอรสาธิราชฯ สยามมกุฏราชกุมาร",
  "สมาคมกีฬามวยไทยแห่งประเทศไทย ในพระบรมราชูปถัมภ์": "สมาคมกีฬามวยไทยแห่งประเทศไทย ในพระราชูปถัมภ์",
  "สมาคมกีฬามวยไทยสมัครเล่นแห่งประเทศไทย ในพระราชูปถัมภ์ สมเด็จพระบรมโอรสาธิราชฯ สยามมกุฎราชกุมาร": "สมาคมกีฬามวยไทยแห่งประเทศไทย ในพระราชูปถัมภ์",
  "สมาคมคนพิการทางปัญญาแห่งประเทศไทย": "สมาคมกีฬาคนพิการทางปัญญาแห่งประเทศไทย",
  "สมาคมกีฬาสเปเชียลโอลิมปิคไทยแห่งประเทศไทย": "สมาคมกีฬาสเปเชียลโอลิมปิคแห่งประเทศไทย",
  "สมาคมกีฬาสควอชแห่งประเทศไทย ในพระบรมราชุปถัมภ์": "สมาคมกีฬาสควอชแห่งประเทศไทย ในพระบรมราชูปถัมภ์"
};

function normalizeAssociationName(val) {
  const clean = String(val === null || val === undefined ? "" : val).replace(/\s+/g, " ").trim();
  if (!clean) return "";
  return Object.prototype.hasOwnProperty.call(LEGACY_ASSOC_NAME_MAP, clean)
    ? LEGACY_ASSOC_NAME_MAP[clean]
    : clean;
}

// ฟังก์ชันแปลงตัวเลขอย่างปลอดภัย (รองรับกรณีมีลูกน้ำคั่น)
function toSafeNumber(val) {
  if (val === null || val === undefined || val === "") return 0;
  const num = Number(String(val).replace(/,/g, '').trim());
  return isNaN(num) ? 0 : num;
}

function parseBool(val) {
  if (typeof val === 'boolean') return val;
  const s = String(val || "").trim().toLowerCase();
  return s === "true" || s === "1" || s === "yes";
}

// ฟังก์ชันช่วยส่งค่า JSON กลับหน้าเว็บ
function createJsonResponse(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

// ======================== Security, Users & Sessions ========================

function hashPassword(password, salt) {
  const raw = Utilities.computeDigest(
    Utilities.DigestAlgorithm.SHA_256,
    String(salt || "") + ":" + String(password || ""),
    Utilities.Charset.UTF_8
  );
  return raw.map(b => ("0" + (b & 0xff).toString(16)).slice(-2)).join("");
}

function parseAllowedAssociations(val) {
  let rawList = [];
  if (Array.isArray(val)) {
    rawList = val.map(v => normalizeAssociationName(v)).filter(Boolean);
  } else {
    const s = String(val || "").trim();
    if (!s || s === "ALL") return [];
    if (s.charAt(0) === "[") {
      try {
        const parsed = JSON.parse(s);
        if (Array.isArray(parsed)) {
          rawList = parsed.map(v => normalizeAssociationName(v)).filter(Boolean);
        }
      } catch (e) {}
    }
    if (rawList.length === 0) {
      rawList = s.split(/\r?\n|\|/).map(v => normalizeAssociationName(v)).filter(Boolean);
    }
  }
  return Array.from(new Set(rawList));
}

function getOrCreateSheet(ss, name, expectedHeaders) {
  let sheet = ss.getSheetByName(name);
  if (!sheet) {
    sheet = ss.insertSheet(name);
    sheet.getRange(1, 1, 1, expectedHeaders.length).setValues([expectedHeaders]);
  } else if (sheet.getLastRow() === 0 || String(sheet.getRange(1, 1).getValue() || "").trim() === "") {
    sheet.getRange(1, 1, 1, expectedHeaders.length).setValues([expectedHeaders]);
  }
  return sheet;
}

function ensureUsersSheet(ss) {
  const sheet = getOrCreateSheet(ss, USERS_SHEET_NAME, USERS_HEADERS);
  if (sheet.getLastRow() <= 1) {
    const tz = Session.getScriptTimeZone();
    const nowStr = Utilities.formatDate(new Date(), tz, "yyyy-MM-dd HH:mm:ss");
    const salt = Utilities.getUuid();
    const hash = hashPassword("admin1234", salt);
    sheet.appendRow([
      "admin", hash, salt, "ผู้ดูแลระบบหลัก", "ADMIN",
      true, "ALL", true, nowStr, ""
    ]);
  }
  return sheet;
}

function ensureSessionsSheet(ss) {
  return getOrCreateSheet(ss, SESSIONS_SHEET_NAME, SESSIONS_HEADERS);
}

function ensureAuditSheet(ss) {
  return getOrCreateSheet(ss, AUDIT_SHEET_NAME, AUDIT_HEADERS);
}

function ensureDeletedSheet(ss, dataHeaders) {
  const expectedHeaders = ["Deleted_At", "Deleted_By", "Delete_Reason"].concat(
    Array.isArray(dataHeaders) && dataHeaders.length > 0 ? dataHeaders : REQUIRED_HEADERS
  );
  const sheet = getOrCreateSheet(ss, DELETED_SHEET_NAME, expectedHeaders);
  let headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0].map(h => String(h || "").trim());
  const missing = expectedHeaders.filter(h => headers.indexOf(h) === -1);
  if (missing.length > 0) {
    sheet.getRange(1, headers.length + 1, 1, missing.length).setValues([missing]);
    headers = headers.concat(missing);
  }
  return { sheet: sheet, headers: headers };
}

function getAllUsersRaw(ss) {
  const sheet = ensureUsersSheet(ss);
  const values = sheet.getDataRange().getValues();
  if (values.length <= 1) return [];
  const tz = Session.getScriptTimeZone();
  const headers = values[0].map(h => String(h || "").trim());
  const idxMap = {};
  headers.forEach((h, i) => { idxMap[h] = i; });

  const users = [];
  for (let r = 1; r < values.length; r++) {
    const row = values[r];
    const uname = String(row[idxMap["Username"]] || "").trim().toLowerCase();
    if (!uname) continue;
    let lastLogin = row[idxMap["Last_Login"]];
    if (lastLogin instanceof Date) {
      lastLogin = Utilities.formatDate(lastLogin, tz, "yyyy-MM-dd HH:mm:ss");
    }
    let createdAt = row[idxMap["Created_At"]];
    if (createdAt instanceof Date) {
      createdAt = Utilities.formatDate(createdAt, tz, "yyyy-MM-dd HH:mm:ss");
    }
    const roleRaw = String(row[idxMap["Role"]] || "STAFF").trim().toUpperCase();
    users.push({
      rowIndex: r + 1,
      username: uname,
      passwordHash: String(row[idxMap["Password_Hash"]] || "").trim(),
      salt: String(row[idxMap["Salt"]] || "").trim(),
      displayName: String(row[idxMap["Display_Name"]] || uname).trim(),
      role: roleRaw === "ADMIN" ? "ADMIN" : (roleRaw === "EXECUTIVE" ? "EXECUTIVE" : "STAFF"),
      allowSat: parseBool(row[idxMap["Allow_SAT"]]),
      allowedAssociations: parseAllowedAssociations(row[idxMap["Allowed_Associations"]]),
      active: parseBool(row[idxMap["Active"]]),
      createdAt: String(createdAt || ""),
      lastLogin: String(lastLogin || "")
    });
  }
  return users;
}

function findUserByUsername(ss, username) {
  const target = String(username || "").trim().toLowerCase();
  if (!target) return null;
  const users = getAllUsersRaw(ss);
  for (let i = 0; i < users.length; i++) {
    if (users[i].username === target) return users[i];
  }
  return null;
}

function sanitizeUserForClient(user) {
  return {
    username: user.username,
    displayName: user.displayName,
    role: user.role,
    allowSat: Boolean(user.allowSat),
    allowedAssociations: Array.isArray(user.allowedAssociations) ? user.allowedAssociations : [],
    active: Boolean(user.active),
    createdAt: user.createdAt || "",
    lastLogin: user.lastLogin || ""
  };
}

function pruneAndReadSessions(sheet) {
  const values = sheet.getDataRange().getValues();
  if (values.length <= 1) return values;
  const nowMs = Date.now();
  let deleted = 0;
  for (let r = values.length - 1; r >= 1; r--) {
    const expStr = String(values[r][2] || "").trim();
    const expMs = Date.parse(expStr);
    if (!expStr || isNaN(expMs) || expMs <= nowMs) {
      sheet.deleteRow(r + 1);
      deleted++;
      if (deleted >= 20) break;
    }
  }
  return values;
}

function createSessionToken(ss, username, rememberMe) {
  const sheet = ensureSessionsSheet(ss);
  pruneAndReadSessions(sheet);
  const isRemember = Boolean(rememberMe);
  const ttl = isRemember ? REMEMBER_SESSION_TTL_MS : SESSION_TTL_MS;
  const token = Utilities.getUuid() + "-" + Utilities.getUuid();
  const now = new Date();
  const expires = new Date(now.getTime() + ttl);
  sheet.appendRow([token, String(username).trim().toLowerCase(), expires.toISOString(), now.toISOString()]);
  return {
    token: token,
    expiresAt: expires.toISOString(),
    rememberMe: isRemember
  };
}

function verifyToken(ss, token, allowSlidingRenew) {
  const cleanToken = String(token || "").trim();
  if (!cleanToken) return null;
  const sheet = ensureSessionsSheet(ss);
  const values = sheet.getDataRange().getValues();
  const nowMs = Date.now();
  for (let r = values.length - 1; r >= 1; r--) {
    if (String(values[r][0] || "").trim() === cleanToken) {
      const expMs = Date.parse(String(values[r][2] || "").trim());
      if (isNaN(expMs) || expMs <= nowMs) {
        return null;
      }
      const uname = String(values[r][1] || "").trim().toLowerCase();
      const user = findUserByUsername(ss, uname);
      if (!user || !user.active) return null;

      if (allowSlidingRenew === true) {
        const createdMs = Date.parse(String(values[r][3] || "").trim());
        const origSpanMs = !isNaN(createdMs) ? (expMs - createdMs) : 0;
        if (origSpanMs > (24 * 60 * 60 * 1000) && (expMs - nowMs) < SLIDING_RENEW_THRESHOLD_MS) {
          const lock = LockService.getScriptLock();
          if (lock.tryLock(2500)) {
            try {
              const latestValues = sheet.getDataRange().getValues();
              for (let k = latestValues.length - 1; k >= 1; k--) {
                if (String(latestValues[k][0] || "").trim() === cleanToken) {
                  const nextExp = new Date(Date.now() + REMEMBER_SESSION_TTL_MS).toISOString();
                  sheet.getRange(k + 1, 3).setValue(nextExp);
                  SpreadsheetApp.flush();
                  break;
                }
              }
            } catch (err) {
              // Ignore transient lock/write errors during sliding renewal
            } finally {
              try { lock.releaseLock(); } catch (e) {}
            }
          }
        }
      }
      return user;
    }
  }
  return null;
}

function deleteSessionToken(ss, token) {
  const cleanToken = String(token || "").trim();
  if (!cleanToken) return;
  const sheet = ensureSessionsSheet(ss);
  const values = sheet.getDataRange().getValues();
  for (let r = values.length - 1; r >= 1; r--) {
    if (String(values[r][0] || "").trim() === cleanToken) {
      sheet.deleteRow(r + 1);
    }
  }
}

function revokeUserSessions(ss, username, exceptToken) {
  const target = String(username || "").trim().toLowerCase();
  const keep = String(exceptToken || "").trim();
  const sheet = ensureSessionsSheet(ss);
  const values = sheet.getDataRange().getValues();
  for (let r = values.length - 1; r >= 1; r--) {
    const rowTok = String(values[r][0] || "").trim();
    const rowUser = String(values[r][1] || "").trim().toLowerCase();
    if (rowUser === target && (!keep || rowTok !== keep)) {
      sheet.deleteRow(r + 1);
    }
  }
}

function canUserAccessScope(user, mainCategory, subCategory) {
  if (!user || !user.active) return false;
  if (user.role === "ADMIN") return true;
  if (user.role === "EXECUTIVE") return false;
  const mainCat = String(mainCategory || "").trim();
  const subCat = String(subCategory || "").trim();
  if (mainCat.includes("การกีฬา")) {
    return Boolean(user.allowSat);
  }
  if (mainCat.includes("สมาคมกีฬา")) {
    const normSub = normalizeAssociationName(subCat);
    return user.allowedAssociations.indexOf(normSub) !== -1 || user.allowedAssociations.indexOf(subCat) !== -1;
  }
  return false;
}

function appendAuditLogs(ss, entries) {
  if (!entries || entries.length === 0) return;
  const sheet = ensureAuditSheet(ss);
  const tz = Session.getScriptTimeZone();
  const timestamp = Utilities.formatDate(new Date(), tz, "yyyy-MM-dd HH:mm:ss");
  const rows = entries.map(ent => [
    ent.timestamp || timestamp,
    ent.username || "",
    ent.displayName || "",
    ent.role || "",
    ent.action || "",
    ent.projectId || "",
    ent.mainCategory || "",
    ent.subCategory || "",
    ent.changedFields || ""
  ]);
  const startRow = sheet.getLastRow() + 1;
  sheet.getRange(startRow, 1, rows.length, AUDIT_HEADERS.length).setValues(rows);
}

function formatAuditCell(val, tz) {
  if (val instanceof Date) {
    return Utilities.formatDate(val, tz, "yyyy-MM-dd");
  }
  return String(val === null || val === undefined ? "" : val).trim();
}

function formatTimestampCell(val, tz) {
  if (val instanceof Date) {
    return Utilities.formatDate(val, tz, "yyyy-MM-dd HH:mm:ss");
  }
  return String(val === null || val === undefined ? "" : val).trim();
}

function isSameTimestampCell(val, expectedStr, tz, sheetTz) {
  const exp = String(expectedStr === null || expectedStr === undefined ? "" : expectedStr).trim();
  if (!exp) return true;
  const formatted = formatTimestampCell(val, tz);
  if (!formatted || formatted === exp) return true;
  if (val instanceof Date && sheetTz && sheetTz !== tz) {
    if (formatTimestampCell(val, sheetTz) === exp) return true;
  }
  return false;
}

function normalizeDateStringToAD(val, tz) {
  if (val instanceof Date) {
    const iso = Utilities.formatDate(val, tz || Session.getScriptTimeZone(), "yyyy-MM-dd");
    const y = parseInt(iso.slice(0, 4), 10);
    if (y >= 2400 && y <= 2700) {
      return `${y - 543}${iso.slice(4)}`;
    }
    return iso;
  }
  const s = String(val === null || val === undefined ? "" : val).trim();
  if (!s || s === "-") return s;
  const isoMatch = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (isoMatch) {
    let y = parseInt(isoMatch[1], 10);
    const m = isoMatch[2].padStart(2, "0");
    const d = isoMatch[3].padStart(2, "0");
    if (y >= 2400 && y <= 2700) y -= 543;
    return `${y}-${m}-${d}`;
  }
  const slashMatch = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (slashMatch) {
    let y = parseInt(slashMatch[3], 10);
    const m = slashMatch[2].padStart(2, "0");
    const d = slashMatch[1].padStart(2, "0");
    if (y >= 2400 && y <= 2700) y -= 543;
    return `${y}-${m}-${d}`;
  }
  return s;
}

function computeProjectDiff(oldObj, newObj) {
  const diffs = [];
  TRACKED_AUDIT_FIELDS.forEach(f => {
    const oldVal = String(oldObj[f.key] === null || oldObj[f.key] === undefined ? "" : oldObj[f.key]).trim();
    const newVal = String(newObj[f.key] === null || newObj[f.key] === undefined ? "" : newObj[f.key]).trim();
    if (oldVal !== newVal) {
      diffs.push(`${f.label}: "${oldVal || '-'}" → "${newVal || '-'}"`);
    }
  });
  return diffs.join(" | ");
}

// ======================== Separate Trainees DB & PDPA Helpers ========================

function getTraineesSheetNameForProjectId(projectId) {
  const m = String(projectId || "").trim().match(/NSDF-(\d{2})-/i);
  return m ? ("Trainees_25" + m[1]) : "Trainees_Other";
}

function getTraineesFySuffix(projectId) {
  const m = String(projectId || "").trim().match(/NSDF-(\d{2})-/i);
  return m ? m[1] : "XX";
}

function getTraineesCitizenSalt() {
  const props = PropertiesService.getScriptProperties();
  let salt = String(props.getProperty(TRAINEES_SALT_PROP_KEY) || "").trim();
  if (!salt) {
    salt = Utilities.getUuid() + "-" + Utilities.getUuid();
    props.setProperty(TRAINEES_SALT_PROP_KEY, salt);
  }
  return salt;
}

function normalizeCitizenId(raw) {
  const s = String(raw === null || raw === undefined ? "" : raw).trim();
  if (!s || s === "-") return "";
  if (/[A-Za-z]/.test(s)) {
    return s.replace(/[\s\-]/g, "").toUpperCase();
  }
  return s.replace(/\D/g, "");
}

function normalizePhoneText(raw) {
  const s = String(raw === null || raw === undefined ? "" : raw).trim();
  if (!s || s === "-") return "";
  const digits = s.replace(/\D/g, "");
  return digits || s;
}

function hashCitizenId(cleanId) {
  const clean = normalizeCitizenId(cleanId);
  if (!clean) return "";
  const raw = Utilities.computeDigest(
    Utilities.DigestAlgorithm.SHA_256,
    getTraineesCitizenSalt() + ":" + clean.toUpperCase(),
    Utilities.Charset.UTF_8
  );
  return raw.map(b => ("0" + (b & 0xff).toString(16)).slice(-2)).join("");
}

function maskCitizenId(raw) {
  const s = normalizeCitizenId(raw);
  if (!s) return "";
  if (/^\d{13}$/.test(s)) {
    return `${s[0]}-${s.slice(1, 3)}xx-xxxxx-${s.slice(10, 12)}-${s[12]}`;
  }
  if (s.length >= 5) {
    return `${s.slice(0, 2)}${"x".repeat(s.length - 4)}${s.slice(-2)}`;
  }
  return "x".repeat(s.length);
}

function maskPhone(raw) {
  const s = String(raw === null || raw === undefined ? "" : raw).trim();
  if (!s || s === "-") return "";
  const digits = s.replace(/\D/g, "");
  if (digits.length >= 7) {
    return `${digits.slice(0, 3)}-xxx-${digits.slice(-4)}`;
  }
  if (digits.length >= 4) {
    return `xx-xxx-${digits.slice(-2)}`;
  }
  return "xxx";
}

function isMaskedPlaceholder(val) {
  const s = String(val || "").trim();
  return Boolean(s && /[xX*]{2,}/.test(s));
}

function formatTraineeTextColumns(sheet, headers, startRow, numRows) {
  if (!sheet || !headers || numRows <= 0) return;
  TRAINEE_TEXT_COL_NAMES.forEach(colName => {
    const colIdx = headers.indexOf(colName);
    if (colIdx !== -1) {
      sheet.getRange(startRow, colIdx + 1, numRows, 1).setNumberFormat("@");
    }
  });
}

function ensureSheetHeaders(sheet, requiredHeaders) {
  let vals = sheet.getDataRange().getValues();
  let headers = vals.length > 0 ? vals[0].map(h => String(h || "").trim()) : [];
  if (headers.length === 0 || headers[0] === "") {
    sheet.getRange(1, 1, 1, requiredHeaders.length).setValues([requiredHeaders]);
    headers = requiredHeaders.slice();
  } else {
    const missing = requiredHeaders.filter(h => headers.indexOf(h) === -1);
    if (missing.length > 0) {
      sheet.getRange(1, headers.length + 1, 1, missing.length).setValues([missing]);
      headers = headers.concat(missing);
    }
  }
  return headers;
}

function getTraineesSpreadsheet(createIfMissing) {
  const props = PropertiesService.getScriptProperties();
  const savedId = String(props.getProperty(TRAINEES_PROP_KEY) || "").trim();
  if (savedId) {
    try {
      const ssById = SpreadsheetApp.openById(savedId);
      if (ssById) return ssById;
    } catch (e) {}
  }

  try {
    const folder = DriveApp.getFolderById(FOLDER_ID);
    const files = folder.getFilesByName(TRAINEES_DB_NAME);
    while (files.hasNext()) {
      const file = files.next();
      if (!file.isTrashed()) {
        const fid = file.getId();
        props.setProperty(TRAINEES_PROP_KEY, fid);
        return SpreadsheetApp.openById(fid);
      }
    }
  } catch (e) {}

  if (!createIfMissing) return null;

  const newSs = SpreadsheetApp.create(TRAINEES_DB_NAME);
  const firstSheet = newSs.getSheets()[0];
  firstSheet.setName("Trainees_2570");
  firstSheet.getRange(1, 1, 1, TRAINEES_HEADERS.length).setValues([TRAINEES_HEADERS]);
  formatTraineeTextColumns(firstSheet, TRAINEES_HEADERS, 1, 1);

  try {
    const file = DriveApp.getFileById(newSs.getId());
    const targetFolder = DriveApp.getFolderById(FOLDER_ID);
    file.moveTo(targetFolder);
  } catch (e) {}

  props.setProperty(TRAINEES_PROP_KEY, newSs.getId());
  return newSs;
}

function initTraineesSpreadsheet() {
  const tSs = getTraineesSpreadsheet(true);
  Logger.log("Trainees DB ready: " + tSs.getId() + " (" + tSs.getUrl() + ")");
  return { id: tSs.getId(), url: tSs.getUrl(), name: tSs.getName() };
}

function getOrCreateTraineesSheet(tSs, sheetName) {
  const sheet = getOrCreateSheet(tSs, sheetName, TRAINEES_HEADERS);
  ensureSheetHeaders(sheet, TRAINEES_HEADERS);
  return sheet;
}

function getOrCreateDeletedTraineesSheet(tSs) {
  const sheet = getOrCreateSheet(tSs, DELETED_TRAINEES_SHEET_NAME, DELETED_TRAINEES_HEADERS);
  ensureSheetHeaders(sheet, DELETED_TRAINEES_HEADERS);
  return sheet;
}

function bumpTraineeCacheVersion() {
  try {
    const props = PropertiesService.getScriptProperties();
    const cur = parseInt(String(props.getProperty("SRTD_TR_VER") || "1"), 10) || 1;
    props.setProperty("SRTD_TR_VER", String(cur + 1));
  } catch (e) {}
}

function getTraineeCacheVersion() {
  try {
    return String(PropertiesService.getScriptProperties().getProperty("SRTD_TR_VER") || "1");
  } catch (e) {
    return "1";
  }
}

function invalidateTraineeCountsCache() {
  try {
    CacheService.getScriptCache().remove(TRAINEES_COUNTS_CACHE_KEY);
  } catch (e) {}
  bumpTraineeCacheVersion();
}

function findProjectRecordInDataSheet(ss, projectId) {
  const cleanId = String(projectId || "").trim();
  if (!cleanId) return null;
  const sheet = ss.getSheetByName(SHEET_NAME) || ss.getSheets()[0];
  const values = sheet.getDataRange().getValues();
  if (values.length <= 1) return null;
  const headers = values[0].map(h => String(h || "").trim());
  const mainIdx = headers.indexOf("Main_Category");
  const subIdx = headers.indexOf("Sub_Category");
  const passedIdx = headers.indexOf("Passed_People");
  for (let r = 1; r < values.length; r++) {
    if (String(values[r][0] || "").trim() === cleanId) {
      return {
        sheet: sheet,
        headers: headers,
        rowIdx: r,
        mainCategory: mainIdx !== -1 ? String(values[r][mainIdx] || "").trim() : "",
        subCategory: subIdx !== -1 ? String(values[r][subIdx] || "").trim() : "",
        passedPeople: passedIdx !== -1 ? toSafeNumber(values[r][passedIdx]) : 0
      };
    }
  }
  return null;
}

function updateProjectPassedPeopleInDataSheet(ss, projectId, newPassedCount, actorLabel) {
  const rec = findProjectRecordInDataSheet(ss, projectId);
  if (!rec) return { found: false };
  const tz = Session.getScriptTimeZone();
  const nowStr = Utilities.formatDate(new Date(), tz, "yyyy-MM-dd HH:mm:ss");
  const passedIdx = rec.headers.indexOf("Passed_People");
  const lastUpdIdx = rec.headers.indexOf("Last_Updated");
  const updByIdx = rec.headers.indexOf("Updated_By");
  const nextPassed = toSafeNumber(newPassedCount);
  if (passedIdx !== -1) rec.sheet.getRange(rec.rowIdx + 1, passedIdx + 1).setValue(nextPassed);
  if (lastUpdIdx !== -1) rec.sheet.getRange(rec.rowIdx + 1, lastUpdIdx + 1).setValue(nowStr);
  if (updByIdx !== -1 && actorLabel) rec.sheet.getRange(rec.rowIdx + 1, updByIdx + 1).setValue(actorLabel);
  invalidateDataCache();
  return {
    found: true,
    oldPassed: rec.passedPeople,
    newPassed: nextPassed,
    lastUpdated: nowStr,
    mainCategory: rec.mainCategory,
    subCategory: rec.subCategory
  };
}

function countProjectTraineesInSheet(sheet, projectId) {
  if (!sheet || sheet.getLastRow() <= 1) return { total: 0, passed: 0 };
  const cleanId = String(projectId || "").trim();
  const values = sheet.getDataRange().getValues();
  const headers = values[0].map(h => String(h || "").trim());
  const pidIdx = headers.indexOf("Project_ID");
  const resIdx = headers.indexOf("Result_Status");
  if (pidIdx === -1) return { total: 0, passed: 0 };
  let total = 0;
  let passed = 0;
  for (let r = 1; r < values.length; r++) {
    if (String(values[r][pidIdx] || "").trim() === cleanId) {
      total++;
      const status = resIdx !== -1 ? String(values[r][resIdx] || "").trim() : "";
      if (!status || status === "ผ่านการอบรม") passed++;
    }
  }
  return { total: total, passed: passed };
}

function computeTraineeDedupKey(citizenHash, firstName, lastName) {
  const h = String(citizenHash || "").trim();
  if (h) return "H:" + h;
  const f = String(firstName || "").trim().toLowerCase();
  const l = String(lastName || "").trim().toLowerCase();
  if (!f && !l) return "";
  return "N:" + f + "|" + l;
}

function buildTraineeNameKey(firstName, lastName) {
  const f = String(firstName || "").trim().toLowerCase();
  const l = String(lastName || "").trim().toLowerCase();
  if (!f && !l) return "";
  return "N:" + f + "|" + l;
}

function makeProjectDedupTracker() {
  const cidSet = new Set();
  const nameWithCidMap = new Map();
  const nameWithoutCidSet = new Set();
  return {
    hasDuplicate: function(cidKey, firstName, lastName) {
      const ck = String(cidKey || "").trim();
      const nk = buildTraineeNameKey(firstName, lastName);
      if (ck && cidSet.has(ck)) return "cid";
      if (nk) {
        if (!ck && (nameWithoutCidSet.has(nk) || nameWithCidMap.has(nk))) return "name";
        if (ck && nameWithoutCidSet.has(nk)) return "name";
      }
      return "";
    },
    add: function(cidKey, firstName, lastName) {
      const ck = String(cidKey || "").trim();
      const nk = buildTraineeNameKey(firstName, lastName);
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

function computePreviewCidToken(previewSalt, rawCid) {
  const salt = String(previewSalt || "").trim();
  const clean = normalizeCitizenId(rawCid);
  if (!salt || !clean) return "";
  const digest = Utilities.computeDigest(
    Utilities.DigestAlgorithm.SHA_256,
    salt + ":" + clean.toUpperCase(),
    Utilities.Charset.UTF_8
  );
  return digest.map(b => ("0" + (b & 0xff).toString(16)).slice(-2)).join("").slice(0, 16);
}

function generateNextTraineeIdFactory(sheet, fySuffix) {
  let maxSeq = 0;
  if (sheet && sheet.getLastRow() > 1) {
    const colA = sheet.getRange(2, 1, sheet.getLastRow() - 1, 1).getValues();
    for (let i = 0; i < colA.length; i++) {
      const m = String(colA[i][0] || "").trim().match(/^TR-[^-]+-(\d+)$/i);
      if (m) {
        const n = parseInt(m[1], 10);
        if (n > maxSeq) maxSeq = n;
      }
    }
  }
  return function nextId() {
    maxSeq++;
    const padded = ("000000" + maxSeq).slice(-6);
    return `TR-${fySuffix}-${padded}`;
  };
}

function serializeTraineeRow(row, headers, wantReveal, tz, previewSalt) {
  const obj = {};
  headers.forEach((h, idx) => {
    if (!h) return;
    let val = row[idx];
    if (val instanceof Date) {
      val = Utilities.formatDate(val, tz, h === "Created_At" ? "yyyy-MM-dd HH:mm:ss" : "yyyy-MM-dd");
    }
    obj[h] = val === null || val === undefined ? "" : String(val).trim();
  });
  const rawCid = obj["Citizen_ID"] || "";
  const rawPhone = obj["Phone"] || "";
  const previewCidToken = previewSalt ? computePreviewCidToken(previewSalt, rawCid) : "";
  return {
    traineeId: obj["Trainee_ID"] || "",
    projectId: obj["Project_ID"] || "",
    prefix: obj["Prefix"] || "",
    firstName: obj["First_Name"] || "",
    lastName: obj["Last_Name"] || "",
    citizenId: wantReveal ? rawCid : maskCitizenId(rawCid),
    hasCitizenId: Boolean(rawCid),
    previewCidToken: previewCidToken,
    gender: obj["Gender"] || "",
    roleType: obj["Role_Type"] || "",
    organization: obj["Organization"] || "",
    province: obj["Province"] || "",
    certificateNo: obj["Certificate_No"] || "",
    resultStatus: obj["Result_Status"] || "ผ่านการอบรม",
    phone: wantReveal ? rawPhone : maskPhone(rawPhone),
    createdAt: obj["Created_At"] || "",
    updatedBy: obj["Updated_By"] || ""
  };
}

function deleteSheetRowIndicesFast(sheet, rowNums) {
  if (!sheet || !Array.isArray(rowNums) || rowNums.length === 0) return;
  const sortedDesc = Array.from(new Set(rowNums.map(n => Number(n)).filter(n => n > 1))).sort((a, b) => b - a);
  let i = 0;
  while (i < sortedDesc.length) {
    let endRow = sortedDesc[i];
    let startRow = endRow;
    while (i + 1 < sortedDesc.length && sortedDesc[i + 1] === startRow - 1) {
      startRow--;
      i++;
    }
    const count = endRow - startRow + 1;
    if (count > 1) {
      sheet.deleteRows(startRow, count);
    } else {
      sheet.deleteRow(startRow);
    }
    i++;
  }
}

function backupTraineeRowsToDeleted(tSs, headers, rowsList, actorLabel, reason) {
  if (!rowsList || rowsList.length === 0) return;
  const delSheet = getOrCreateDeletedTraineesSheet(tSs);
  const delHeaders = delSheet.getRange(1, 1, 1, delSheet.getLastColumn()).getValues()[0].map(h => String(h || "").trim());
  const tz = Session.getScriptTimeZone();
  const nowStr = Utilities.formatDate(new Date(), tz, "yyyy-MM-dd HH:mm:ss");
  const outRows = rowsList.map(row => {
    const srcMap = {};
    headers.forEach((h, idx) => { srcMap[h] = row[idx]; });
    return delHeaders.map(dh => {
      if (dh === "Deleted_At") return nowStr;
      if (dh === "Deleted_By") return actorLabel || "";
      if (dh === "Delete_Reason") return reason || "";
      return Object.prototype.hasOwnProperty.call(srcMap, dh) ? srcMap[dh] : "";
    });
  });
  const startRow = delSheet.getLastRow() + 1;
  formatTraineeTextColumns(delSheet, delHeaders, startRow, outRows.length);
  delSheet.getRange(startRow, 1, outRows.length, delHeaders.length).setValues(outRows);
}

function cascadeRenameProjectTrainees(oldProjectId, newProjectId, actorLabel) {
  const oldId = String(oldProjectId || "").trim();
  const newId = String(newProjectId || "").trim();
  if (!oldId || !newId || oldId === newId) return 0;
  const tSs = getTraineesSpreadsheet(false);
  if (!tSs) return 0;
  const srcName = getTraineesSheetNameForProjectId(oldId);
  const dstName = getTraineesSheetNameForProjectId(newId);
  const srcSheet = tSs.getSheetByName(srcName);
  if (!srcSheet || srcSheet.getLastRow() <= 1) return 0;
  const srcValues = srcSheet.getDataRange().getValues();
  const srcHeaders = srcValues[0].map(h => String(h || "").trim());
  const pidIdx = srcHeaders.indexOf("Project_ID");
  const updIdx = srcHeaders.indexOf("Updated_By");
  if (pidIdx === -1) return 0;

  let movedCount = 0;
  if (srcName === dstName) {
    for (let r = 1; r < srcValues.length; r++) {
      if (String(srcValues[r][pidIdx] || "").trim() === oldId) {
        srcSheet.getRange(r + 1, pidIdx + 1).setNumberFormat("@").setValue(newId);
        if (updIdx !== -1 && actorLabel) srcSheet.getRange(r + 1, updIdx + 1).setValue(actorLabel);
        movedCount++;
      }
    }
  } else {
    const dstSheet = getOrCreateTraineesSheet(tSs, dstName);
    const dstHeaders = ensureSheetHeaders(dstSheet, TRAINEES_HEADERS);
    const matchedRows = [];
    const deleteRowIndices = [];
    for (let r = 1; r < srcValues.length; r++) {
      if (String(srcValues[r][pidIdx] || "").trim() === oldId) {
        const srcMap = {};
        srcHeaders.forEach((h, idx) => { srcMap[h] = srcValues[r][idx]; });
        srcMap["Project_ID"] = newId;
        if (actorLabel) srcMap["Updated_By"] = actorLabel;
        matchedRows.push(dstHeaders.map(dh => Object.prototype.hasOwnProperty.call(srcMap, dh) ? srcMap[dh] : ""));
        deleteRowIndices.push(r + 1);
      }
    }
    if (matchedRows.length > 0) {
      const startRow = dstSheet.getLastRow() + 1;
      formatTraineeTextColumns(dstSheet, dstHeaders, startRow, matchedRows.length);
      dstSheet.getRange(startRow, 1, matchedRows.length, dstHeaders.length).setValues(matchedRows);
      for (let i = deleteRowIndices.length - 1; i >= 0; i--) {
        srcSheet.deleteRow(deleteRowIndices[i]);
      }
      movedCount = matchedRows.length;
    }
  }
  if (movedCount > 0) {
    SpreadsheetApp.flush();
    invalidateTraineeCountsCache();
  }
  return movedCount;
}

function cascadeDeleteProjectTrainees(projectId, actorLabel, reason) {
  const cleanId = String(projectId || "").trim();
  if (!cleanId) return 0;
  const tSs = getTraineesSpreadsheet(false);
  if (!tSs) return 0;
  const srcSheet = tSs.getSheetByName(getTraineesSheetNameForProjectId(cleanId));
  if (!srcSheet || srcSheet.getLastRow() <= 1) return 0;
  const values = srcSheet.getDataRange().getValues();
  const headers = values[0].map(h => String(h || "").trim());
  const pidIdx = headers.indexOf("Project_ID");
  if (pidIdx === -1) return 0;
  const rowsToBackup = [];
  const rowNumsToDelete = [];
  for (let r = 1; r < values.length; r++) {
    if (String(values[r][pidIdx] || "").trim() === cleanId) {
      rowsToBackup.push(values[r]);
      rowNumsToDelete.push(r + 1);
    }
  }
  if (rowsToBackup.length === 0) return 0;
  backupTraineeRowsToDeleted(tSs, headers, rowsToBackup, actorLabel, "ลบพร้อมโครงการ: " + (reason || "ไม่ระบุเหตุผล"));
  for (let i = rowNumsToDelete.length - 1; i >= 0; i--) {
    srcSheet.deleteRow(rowNumsToDelete[i]);
  }
  SpreadsheetApp.flush();
  invalidateTraineeCountsCache();
  return rowsToBackup.length;
}

function cascadeRestoreProjectTrainees(projectId) {
  const cleanId = String(projectId || "").trim();
  if (!cleanId) return 0;
  const tSs = getTraineesSpreadsheet(false);
  if (!tSs) return 0;
  const delSheet = tSs.getSheetByName(DELETED_TRAINEES_SHEET_NAME);
  if (!delSheet || delSheet.getLastRow() <= 1) return 0;
  const values = delSheet.getDataRange().getValues();
  const headers = values[0].map(h => String(h || "").trim());
  const pidIdx = headers.indexOf("Project_ID");
  const reasonIdx = headers.indexOf("Delete_Reason");
  if (pidIdx === -1 || reasonIdx === -1) return 0;

  const dstSheet = getOrCreateTraineesSheet(tSs, getTraineesSheetNameForProjectId(cleanId));
  const dstHeaders = ensureSheetHeaders(dstSheet, TRAINEES_HEADERS);
  const restoredRows = [];
  const delRowNums = [];
  for (let r = 1; r < values.length; r++) {
    const rPid = String(values[r][pidIdx] || "").trim();
    const rReason = String(values[r][reasonIdx] || "").trim();
    if (rPid === cleanId && rReason.indexOf("ลบพร้อมโครงการ:") === 0) {
      const srcMap = {};
      headers.forEach((h, idx) => { srcMap[h] = values[r][idx]; });
      restoredRows.push(dstHeaders.map(dh => Object.prototype.hasOwnProperty.call(srcMap, dh) ? srcMap[dh] : ""));
      delRowNums.push(r + 1);
    }
  }
  if (restoredRows.length === 0) return 0;
  const startRow = dstSheet.getLastRow() + 1;
  formatTraineeTextColumns(dstSheet, dstHeaders, startRow, restoredRows.length);
  dstSheet.getRange(startRow, 1, restoredRows.length, dstHeaders.length).setValues(restoredRows);
  for (let i = delRowNums.length - 1; i >= 0; i--) {
    delSheet.deleteRow(delRowNums[i]);
  }
  SpreadsheetApp.flush();
  invalidateTraineeCountsCache();
  return restoredRows.length;
}

// ======================== Personnel Analytics & History Engine (Phase 3B) ========================

function normalizeTrainingLevelGas(val) {
  const s = String(val || "").replace(/\s+/g, " ").trim();
  if (!s || s === "-") return "";
  if (/^l3$|^lv\.?\s*3$|^level\s*(?:3|iii)$|^ระดับ\s*l?3$|^ระดับสูง$/i.test(s)) return "L3";
  if (/^l2$|^lv\.?\s*2$|^level\s*(?:2|ii)$|^ระดับ\s*l?2$|^ระดับกลาง$/i.test(s)) return "L2";
  if (/^l1$|^lv\.?\s*1$|^level\s*(?:1|i)$|^ระดับ\s*l?1$|^ระดับพื้นฐาน$|^พื้นฐาน$|^ขั้นต้น$|^ระดับต้น$/i.test(s)) return "L1";
  if (/^อื่น\s*ๆ(?:\s*\/\s*ผู้บริหาร)?$|^ระดับอื่น\s*ๆ$|^ผู้บริหาร$/i.test(s)) return "อื่นๆ";
  return "";
}

function inferTrainingLevelGas(savedLevel, subCategory, projectName, projectActivity) {
  const saved = normalizeTrainingLevelGas(savedLevel);
  if (saved) return saved;
  const s = `${projectName || ""} ${subCategory || ""} ${projectActivity || ""}`.trim();
  const act = String(projectActivity || "").trim();
  if (!s && !act) return "unassigned";
  if (/\bl3\b|\blv\.?\s*3\b|level\s*(?:3\b|iii\b)|\bliii\b|(?:ระดับ|ขั้น|ชั้น)(?:ที่)?\s*3(?!\d)|ระดับสูง|ขั้นสูง|ชั้นสูง|license\s*a\b|\ba[\s-]*license\b|\bpro[\s-]*license\b|3\s*ดาว|\b3[\s-]*star\b|\bgrade\s*a\b/i.test(s)) return "L3";
  if (/\bl2\b|\blv\.?\s*2\b|level\s*(?:2\b|ii\b)|\blii\b|(?:ระดับ|ขั้น|ชั้น)(?:ที่)?\s*2(?!\d)|ระดับกลาง|ขั้นกลาง|ชั้นกลาง|license\s*b\b|\bb[\s-]*license\b|2\s*ดาว|\b2[\s-]*star\b|\bgrade\s*b\b/i.test(s)) return "L2";
  if (/\bl1\b|\blv\.?\s*1\b|level\s*(?:1\b|i\b)(?!\s*[iv])|(?:ระดับ|ขั้น|ชั้น)(?:ที่)?\s*1(?!\d)|ระดับพื้นฐาน|พื้นฐาน|ขั้นต้น|ระดับต้น|ชั้นต้น|เบื้องต้น|license\s*c\b|\bc[\s-]*license\b|\bt[\s-]*license\b|\bg[\s-]*license\b|1\s*ดาว|\b1[\s-]*star\b|\bintroductory\b|\bbeginner\b|\bfoundation\b/i.test(s)) return "L1";
  if (act === "ส่งไปต่างประเทศ" || /ผู้บริหาร|บริหารจัดการ|ธรรมาภิบาล|ผู้นำกีฬา|toecs|olympic\s*academy|\bioa\b|สัมมนา|seminar|refresh(?:er)?|รีเฟรช|ทบทวน|ฟื้นฟู|นักจัดระดับ|classifier|วิทยาศาสตร์การกีฬา|\bworld\b/i.test(s)) return "อื่นๆ";
  return "unassigned";
}

function getTrainingLevelRank(lv) {
  if (lv === "L3") return 3;
  if (lv === "L2") return 2;
  if (lv === "L1") return 1;
  if (lv === "อื่นๆ") return 0;
  return -1;
}

function getProjectFiscalYearGas(projectId, startDate) {
  const m = String(projectId || "").trim().match(/NSDF-(\d{2})-/i);
  if (m) return "25" + m[1];
  const dm = String(startDate || "").trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (dm) {
    const yr = parseInt(dm[1], 10);
    const mo = parseInt(dm[2], 10);
    if (yr && mo >= 1 && mo <= 12) return String(mo >= 10 ? yr + 544 : yr + 543);
  }
  return "";
}

function loadProjectMetaMap(ss) {
  const sheet = ss.getSheetByName(SHEET_NAME) || ss.getSheets()[0];
  const values = sheet.getDataRange().getValues();
  const map = {};
  if (values.length <= 1) return map;
  const headers = values[0].map(h => String(h || "").trim());
  const idIdx = headers.indexOf("ID");
  const mainIdx = headers.indexOf("Main_Category");
  const subIdx = headers.indexOf("Sub_Category");
  const actIdx = headers.indexOf("Project_Activity");
  const nameIdx = headers.indexOf("Project_Name");
  const startIdx = headers.indexOf("Start_Date");
  const endIdx = headers.indexOf("End_Date");
  const tLevelIdx = headers.indexOf("Training_Level");
  const tz = Session.getScriptTimeZone();

  for (let r = 1; r < values.length; r++) {
    const pid = idIdx !== -1 ? String(values[r][idIdx] || "").trim() : "";
    if (!pid) continue;
    const mainCat = mainIdx !== -1 ? String(values[r][mainIdx] || "").trim() : "";
    const rawSub = subIdx !== -1 ? String(values[r][subIdx] || "").trim() : "";
    const subCat = mainCat.includes("สมาคมกีฬา") ? normalizeAssociationName(rawSub) : rawSub;
    const projName = nameIdx !== -1 ? String(values[r][nameIdx] || "").trim() : "";
    let startVal = startIdx !== -1 ? values[r][startIdx] : "";
    if (startVal instanceof Date) startVal = Utilities.formatDate(startVal, tz, "yyyy-MM-dd");
    else startVal = String(startVal || "").trim();
    let endVal = endIdx !== -1 ? values[r][endIdx] : "";
    if (endVal instanceof Date) endVal = Utilities.formatDate(endVal, tz, "yyyy-MM-dd");
    else endVal = String(endVal || "").trim();
    const savedTLevel = tLevelIdx !== -1 ? String(values[r][tLevelIdx] || "").trim() : "";
    const projActivity = actIdx !== -1 ? String(values[r][actIdx] || "").trim() : "";

    map[pid] = {
      projectId: pid,
      mainCategory: mainCat,
      subCategory: subCat,
      projectActivity: projActivity,
      projectName: projName,
      startDate: startVal,
      endDate: endVal,
      trainingLevel: inferTrainingLevelGas(savedTLevel, subCat, projName, projActivity),
      fiscalYear: getProjectFiscalYearGas(pid, startVal)
    };
  }
  return map;
}

function loadAllTraineeRecords(ss, projectMetaMap) {
  const tSs = getTraineesSpreadsheet(false);
  if (!tSs) return [];
  const metaMap = projectMetaMap || loadProjectMetaMap(ss);
  const tz = Session.getScriptTimeZone();
  const records = [];

  tSs.getSheets().forEach(sh => {
    const sName = sh.getName();
    if (sName.indexOf("Trainees_") !== 0 || sh.getLastRow() <= 1) return;
    const values = sh.getDataRange().getValues();
    const headers = values[0].map(h => String(h || "").trim());
    const colIdx = {};
    headers.forEach((h, i) => { if (h) colIdx[h] = i; });
    if (colIdx["Project_ID"] === undefined) return;

    for (let r = 1; r < values.length; r++) {
      const row = values[r];
      const pid = String(row[colIdx["Project_ID"]] || "").trim();
      if (!pid) continue;
      const getStr = (name) => {
        const idx = colIdx[name];
        if (idx === undefined) return "";
        const v = row[idx];
        if (v instanceof Date) return Utilities.formatDate(v, tz, name === "Created_At" ? "yyyy-MM-dd HH:mm:ss" : "yyyy-MM-dd");
        return v === null || v === undefined ? "" : String(v).trim();
      };
      const tid = getStr("Trainee_ID");
      const firstName = getStr("First_Name");
      const lastName = getStr("Last_Name");
      const rawCid = normalizeCitizenId(getStr("Citizen_ID"));
      const cidHash = getStr("Citizen_ID_Hash") || hashCitizenId(rawCid);
      const personKey = computeTraineeDedupKey(cidHash, firstName, lastName);
      if (!personKey) continue;

      const meta = metaMap[pid] || {};
      const fiscalYear = meta.fiscalYear || getProjectFiscalYearGas(pid, "");
      const fyNum = parseInt(fiscalYear, 10) || 0;
      const resultStatus = getStr("Result_Status") || "ผ่านการอบรม";

      records.push({
        traineeId: tid,
        projectId: pid,
        prefix: getStr("Prefix"),
        firstName: firstName,
        lastName: lastName,
        citizenIdRaw: rawCid,
        citizenHash: cidHash,
        personKey: personKey,
        identityType: cidHash ? "citizen_id" : "name",
        gender: getStr("Gender"),
        roleType: getStr("Role_Type"),
        organization: getStr("Organization"),
        province: getStr("Province"),
        certificateNo: getStr("Certificate_No"),
        resultStatus: resultStatus,
        isPassed: (!resultStatus || resultStatus === "ผ่านการอบรม"),
        phoneRaw: getStr("Phone"),
        createdAt: getStr("Created_At"),
        fiscalYear: fiscalYear,
        fiscalYearNum: fyNum,
        mainCategory: meta.mainCategory || "",
        subCategory: meta.subCategory || meta.mainCategory || "ไม่ระบุสมาคม",
        projectName: meta.projectName || "",
        startDate: meta.startDate || "",
        trainingLevel: meta.trainingLevel || "unassigned"
      });
    }
  });
  return records;
}

function sortTraineeRecordsChrono(a, b) {
  const fyA = a.fiscalYearNum || 9999;
  const fyB = b.fiscalYearNum || 9999;
  if (fyA !== fyB) return fyA - fyB;
  const dA = (a.startDate && a.startDate !== "-") ? a.startDate : "9999-99-99";
  const dB = (b.startDate && b.startDate !== "-") ? b.startDate : "9999-99-99";
  if (dA !== dB) return dA.localeCompare(dB);
  const cA = a.createdAt || "9999";
  const cB = b.createdAt || "9999";
  if (cA !== cB) return cA.localeCompare(cB);
  return String(a.traineeId || "").localeCompare(String(b.traineeId || ""));
}

function buildGlobalPersonIndex(allRecords) {
  const passedList = (allRecords || []).filter(r => r.isPassed && r.personKey).slice().sort(sortTraineeRecordsChrono);
  const byPerson = {};
  const enrollmentMetaByTraineeId = {};

  passedList.forEach(r => {
    let entry = byPerson[r.personKey];
    if (!entry) {
      entry = {
        personKey: r.personKey,
        firstFiscalYear: r.fiscalYear || "",
        firstFiscalYearNum: r.fiscalYearNum || 0,
        firstLevel: r.trainingLevel || "unassigned",
        firstTraineeId: r.traineeId,
        firstProjectId: r.projectId,
        totalPassedCount: 0,
        passedFiscalYears: {},
        bySport: {},
        sportsList: [],
        records: []
      };
      byPerson[r.personKey] = entry;
    }
    const sportName = r.subCategory || "ไม่ระบุสมาคม";
    let sportEntry = entry.bySport[sportName];
    if (!sportEntry) {
      sportEntry = {
        count: 0,
        firstFiscalYear: r.fiscalYear || "",
        firstFiscalYearNum: r.fiscalYearNum || 0
      };
      entry.bySport[sportName] = sportEntry;
      entry.sportsList.push(sportName);
    }
    entry.totalPassedCount++;
    sportEntry.count++;
    if (r.fiscalYear) entry.passedFiscalYears[r.fiscalYear] = true;
    entry.records.push(r);
    if (r.traineeId) {
      enrollmentMetaByTraineeId[r.traineeId] = {
        occurrenceNo: entry.totalPassedCount,
        isFirstEver: entry.totalPassedCount === 1,
        sportOccurrenceNo: sportEntry.count,
        isSameSportRepeat: sportEntry.count > 1,
        isCrossSport: entry.totalPassedCount > 1 && sportEntry.count === 1
      };
    }
  });

  return { byPerson: byPerson, enrollmentMetaByTraineeId: enrollmentMetaByTraineeId };
}

function classifyReturningType(gp, pRecs, fYear, fSub) {
  if (!gp) return "same_sport";
  let hasSameSport = false;
  let hasCrossSport = false;
  if (fYear) {
    const targetYrNum = parseInt(fYear, 10) || 0;
    const priorSports = {};
    (gp.records || []).forEach(rec => {
      if (rec.fiscalYearNum > 0 && rec.fiscalYearNum < targetYrNum) {
        priorSports[rec.subCategory || "ไม่ระบุสมาคม"] = true;
      }
    });
    (pRecs || []).forEach(rec => {
      const sp = rec.subCategory || "ไม่ระบุสมาคม";
      if (priorSports[sp]) hasSameSport = true;
      else hasCrossSport = true;
    });
  } else if (fSub) {
    const inThisSport = (gp.bySport && gp.bySport[fSub]) ? gp.bySport[fSub].count : 0;
    hasSameSport = inThisSport >= 2;
    hasCrossSport = (gp.sportsList || []).length >= 2;
  } else {
    hasSameSport = Object.keys(gp.bySport || {}).some(s => gp.bySport[s].count >= 2);
    hasCrossSport = (gp.sportsList || []).length >= 2;
  }
  if (hasSameSport && hasCrossSport) return "both";
  if (hasCrossSport) return "cross_sport";
  return "same_sport";
}

function computePersonnelAnalyticsReport(allRecords, options) {
  const opts = options || {};
  const supportedYears = opts.supportedYears || ["2569", "2570", "2571"];
  const scopeFilterFn = typeof opts.scopeFilterFn === "function" ? opts.scopeFilterFn : (() => true);
  const maskCidFn = typeof opts.maskCitizenFn === "function" ? opts.maskCitizenFn : maskCitizenId;
  const maskPhFn = typeof opts.maskPhoneFn === "function" ? opts.maskPhoneFn : maskPhone;

  const globalIdx = buildGlobalPersonIndex(allRecords);
  const scopedRecords = (allRecords || []).filter(scopeFilterFn);

  const fSub = String(opts.subCategory || "").trim();
  const fRole = String(opts.roleType || "").trim();
  const fLevel = String(opts.trainingLevel || "").trim();
  const fYear = String(opts.fiscalYear || "").trim();
  const fStatus = String(opts.statusFilter || "").trim();
  const searchKw = String(opts.searchQuery || "").trim().toLowerCase();
  const searchCidHash = String(opts.searchCitizenHash || "").trim();

  const dimRecords = scopedRecords.filter(r => {
    if (fSub && r.subCategory !== fSub) return false;
    if (fRole && r.roleType !== fRole) return false;
    if (fLevel && r.trainingLevel !== fLevel) return false;
    return true;
  });

  // 1. Yearly series (YoY New vs Returning per fiscal year, independent of fYear filter)
  const yearlySeries = supportedYears.map(yr => {
    const yrNum = parseInt(yr, 10);
    const yrPassed = dimRecords.filter(r => r.isPassed && r.fiscalYear === yr);
    const uniqKeys = {};
    yrPassed.forEach(r => { uniqKeys[r.personKey] = true; });
    const keys = Object.keys(uniqKeys);
    let newCount = 0;
    let returningCount = 0;
    keys.forEach(pk => {
      const gp = globalIdx.byPerson[pk];
      if (gp && gp.firstFiscalYearNum > 0 && gp.firstFiscalYearNum < yrNum) returningCount++;
      else newCount++;
    });
    return {
      fiscalYear: yr,
      enrollments: yrPassed.length,
      uniquePersons: keys.length,
      newPersons: newCount,
      returningPersons: returningCount
    };
  });

  // 2. Group full scoped history per person (for career timeline & upgrade calculation)
  const scopedByPersonAll = {};
  scopedRecords.slice().sort(sortTraineeRecordsChrono).forEach(r => {
    if (!scopedByPersonAll[r.personKey]) scopedByPersonAll[r.personKey] = [];
    scopedByPersonAll[r.personKey].push(r);
  });

  // 3. Active period records
  const periodRecords = fYear ? dimRecords.filter(r => r.fiscalYear === fYear) : dimRecords;
  const periodPassed = periodRecords.filter(r => r.isPassed);

  const periodPersonGroups = {};
  periodPassed.forEach(r => {
    if (!periodPersonGroups[r.personKey]) periodPersonGroups[r.personKey] = [];
    periodPersonGroups[r.personKey].push(r);
  });

  const personEntries = Object.keys(periodPersonGroups).map(pk => {
    const pRecs = periodPersonGroups[pk].slice().sort(sortTraineeRecordsChrono);
    const allScopedRecs = (scopedByPersonAll[pk] || pRecs).slice().sort(sortTraineeRecordsChrono);
    const gp = globalIdx.byPerson[pk] || { firstFiscalYear: "", firstFiscalYearNum: 0, firstLevel: "unassigned", totalPassedCount: pRecs.length };

    let isReturning = false;
    if (fYear) {
      const targetYrNum = parseInt(fYear, 10);
      isReturning = Boolean(gp.firstFiscalYearNum > 0 && gp.firstFiscalYearNum < targetYrNum);
    } else {
      isReturning = gp.totalPassedCount >= 2;
    }
    const returningType = isReturning ? classifyReturningType(gp, pRecs, fYear, fSub) : "new";

    const rankedLevels = {};
    let maxRank = -1;
    let highestLevel = "unassigned";
    const levelTrail = [];
    let maxRankSeenSoFar = -1;
    let hasUpgrade = false;
    const sportsMap = {};
    const sportsOrder = [];

    const history = allScopedRecs.map(r => {
      const eMeta = globalIdx.enrollmentMetaByTraineeId[r.traineeId] || null;
      let entryType = "not_passed";
      let occNo = 0;
      let isLevelUpgrade = false;
      if (r.isPassed) {
        occNo = eMeta ? eMeta.occurrenceNo : 1;
        entryType = (occNo === 1) ? "new" : "returning";
        const rRank = getTrainingLevelRank(r.trainingLevel);
        if (rRank >= 1) rankedLevels[r.trainingLevel] = true;
        if (rRank > maxRank) {
          maxRank = rRank;
          highestLevel = r.trainingLevel;
        }
        if (rRank >= 1 && maxRankSeenSoFar >= 1 && rRank > maxRankSeenSoFar) {
          isLevelUpgrade = true;
          hasUpgrade = true;
        }
        if (rRank > maxRankSeenSoFar) maxRankSeenSoFar = rRank;
        if (r.trainingLevel && r.trainingLevel !== "unassigned") {
          if (levelTrail.length === 0 || levelTrail[levelTrail.length - 1] !== r.trainingLevel) {
            levelTrail.push(r.trainingLevel);
          }
        }
        const spName = r.subCategory || "ไม่ระบุสมาคม";
        if (!sportsMap[spName]) {
          sportsMap[spName] = { subCategory: spName, count: 0, highestLevel: "unassigned", _maxRank: -1 };
          sportsOrder.push(spName);
        }
        sportsMap[spName].count++;
        if (rRank > sportsMap[spName]._maxRank) {
          sportsMap[spName]._maxRank = rRank;
          sportsMap[spName].highestLevel = r.trainingLevel || "unassigned";
        }
      }
      return {
        traineeId: r.traineeId,
        projectId: r.projectId,
        fiscalYear: r.fiscalYear,
        subCategory: r.subCategory,
        projectName: r.projectName,
        startDate: r.startDate,
        trainingLevel: r.trainingLevel,
        roleType: r.roleType,
        certificateNo: r.certificateNo,
        resultStatus: r.resultStatus,
        isPassed: r.isPassed,
        entryType: entryType,
        occurrenceNo: occNo,
        sportOccurrenceNo: eMeta ? eMeta.sportOccurrenceNo : (r.isPassed ? 1 : 0),
        isSameSportRepeat: Boolean(eMeta && eMeta.isSameSportRepeat),
        isCrossSport: Boolean(eMeta && eMeta.isCrossSport),
        isLevelUpgrade: isLevelUpgrade
      };
    });

    if (!hasUpgrade && Object.keys(rankedLevels).length >= 2) {
      hasUpgrade = true;
    }

    const sportsTrained = sportsOrder.map(spName => ({
      subCategory: sportsMap[spName].subCategory,
      count: sportsMap[spName].count,
      highestLevel: sportsMap[spName].highestLevel
    }));

    const latestRec = pRecs[pRecs.length - 1];
    const firstGlobalRank = getTrainingLevelRank(gp.firstLevel);
    const l2l3FirstSeen = (!isReturning && firstGlobalRank >= 2);

    return {
      personKey: pk,
      identityType: latestRec.identityType,
      prefix: latestRec.prefix,
      firstName: latestRec.firstName,
      lastName: latestRec.lastName,
      citizenId: maskCidFn(latestRec.citizenIdRaw),
      citizenHash: latestRec.citizenHash,
      hasCitizenId: Boolean(latestRec.citizenIdRaw),
      gender: latestRec.gender || "ไม่ระบุ",
      roleType: latestRec.roleType || "อื่นๆ",
      organization: latestRec.organization,
      province: latestRec.province,
      phone: maskPhFn(latestRec.phoneRaw),
      passedInPeriodCount: pRecs.length,
      totalPassedCount: gp.totalPassedCount,
      isReturning: isReturning,
      returningType: returningType,
      sportsTrained: sportsTrained,
      distinctSportsCount: sportsTrained.length,
      isMultiSport: sportsTrained.length >= 2,
      isUpgraded: hasUpgrade,
      l2l3FirstSeen: l2l3FirstSeen,
      firstFiscalYear: gp.firstFiscalYear || pRecs[0].fiscalYear || "-",
      latestFiscalYear: latestRec.fiscalYear || "-",
      highestLevel: highestLevel,
      levelTrail: levelTrail,
      history: history
    };
  });

  // 4. KPIs & Demographics
  const kpi = {
    mode: fYear ? "year_over_year" : "all_years",
    totalEnrollments: periodPassed.length,
    uniquePersons: personEntries.length,
    newPersons: personEntries.filter(p => !p.isReturning).length,
    returningPersons: personEntries.filter(p => p.isReturning).length,
    returningSameSportPersons: personEntries.filter(p => p.isReturning && p.returningType === "same_sport").length,
    returningCrossSportPersons: personEntries.filter(p => p.isReturning && p.returningType === "cross_sport").length,
    returningBothPersons: personEntries.filter(p => p.isReturning && p.returningType === "both").length,
    multiSportPersons: personEntries.filter(p => p.isMultiSport).length,
    upgradedPersons: personEntries.filter(p => p.isUpgraded).length,
    l2l3FirstSeenNoteCount: personEntries.filter(p => p.l2l3FirstSeen).length
  };

  const demographics = {
    gender: { "ชาย": 0, "หญิง": 0, "ไม่ระบุ": 0 },
    roleType: {},
    highestLevel: { "L1": 0, "L2": 0, "L3": 0, "อื่นๆ": 0, "unassigned": 0 }
  };
  personEntries.forEach(p => {
    const g = (p.gender === "ชาย" || p.gender === "หญิง") ? p.gender : "ไม่ระบุ";
    demographics.gender[g]++;
    const rt = p.roleType || "อื่นๆ";
    demographics.roleType[rt] = (demographics.roleType[rt] || 0) + 1;
    const hl = Object.prototype.hasOwnProperty.call(demographics.highestLevel, p.highestLevel) ? p.highestLevel : "unassigned";
    demographics.highestLevel[hl]++;
  });

  // 5. Per-Association New vs Returning Breakdown
  const assocMap = {};
  const personByKey = {};
  personEntries.forEach(p => { personByKey[p.personKey] = p; });
  periodPassed.forEach(r => {
    const assocName = r.subCategory || "ไม่ระบุสมาคม";
    if (!assocMap[assocName]) {
      assocMap[assocName] = { subCategory: assocName, enrollments: 0, uniqMap: {} };
    }
    assocMap[assocName].enrollments++;
    assocMap[assocName].uniqMap[r.personKey] = true;
  });
  const byAssociation = Object.keys(assocMap).map(name => {
    const bucket = assocMap[name];
    const pks = Object.keys(bucket.uniqMap);
    let nCnt = 0;
    let rCnt = 0;
    let rSameCnt = 0;
    let rCrossCnt = 0;
    let uCnt = 0;
    const targetYrNum = fYear ? (parseInt(fYear, 10) || 0) : 0;
    pks.forEach(pk => {
      const p = personByKey[pk];
      if (!p) return;
      if (p.isReturning) {
        rCnt++;
        const gp = globalIdx.byPerson[pk];
        let isSameAssoc = false;
        if (targetYrNum > 0) {
          isSameAssoc = Boolean(gp && Array.isArray(gp.records) && gp.records.some(rec => (rec.subCategory || "ไม่ระบุสมาคม") === name && rec.fiscalYearNum > 0 && rec.fiscalYearNum < targetYrNum));
        } else {
          isSameAssoc = Boolean(gp && gp.bySport && gp.bySport[name] && gp.bySport[name].count >= 2);
        }
        if (isSameAssoc) rSameCnt++;
        else rCrossCnt++;
      } else {
        nCnt++;
      }
      if (p.isUpgraded) uCnt++;
    });
    return {
      subCategory: bucket.subCategory,
      enrollments: bucket.enrollments,
      uniquePersons: pks.length,
      newPersons: nCnt,
      returningPersons: rCnt,
      returningSameSport: rSameCnt,
      returningCrossSport: rCrossCnt,
      upgradedPersons: uCnt
    };
  }).sort((a, b) => b.uniquePersons - a.uniquePersons || a.subCategory.localeCompare(b.subCategory));

  // 6. Searchable Directory
  const filteredDir = personEntries.filter(p => {
    if (fStatus === "new" && p.isReturning) return false;
    if (fStatus === "returning" && !p.isReturning) return false;
    if (fStatus === "returning_same" && !(p.isReturning && (p.returningType === "same_sport" || p.returningType === "both"))) return false;
    if (fStatus === "returning_cross" && !(p.isReturning && (p.returningType === "cross_sport" || p.returningType === "both"))) return false;
    if (fStatus === "multi_sport" && !p.isMultiSport) return false;
    if (fStatus === "upgraded" && !p.isUpgraded) return false;
    if (searchKw) {
      const matchHash = Boolean(searchCidHash && p.citizenHash && p.citizenHash === searchCidHash);
      const matchText = [
        p.prefix + p.firstName + " " + p.lastName,
        p.firstName,
        p.lastName,
        p.organization,
        p.province,
        p.history.map(h => `${h.certificateNo} ${h.projectId} ${h.subCategory}`).join(" ")
      ].some(v => String(v || "").toLowerCase().includes(searchKw));
      if (!matchHash && !matchText) return false;
    }
    return true;
  }).sort((a, b) => b.totalPassedCount - a.totalPassedCount || String(b.latestFiscalYear).localeCompare(String(a.latestFiscalYear)) || String(a.firstName).localeCompare(String(b.firstName)));

  const directoryOut = filteredDir.slice(0, 300).map(p => ({
    personKey: p.personKey,
    identityType: p.identityType,
    prefix: p.prefix,
    firstName: p.firstName,
    lastName: p.lastName,
    citizenId: p.citizenId,
    hasCitizenId: p.hasCitizenId,
    gender: p.gender,
    roleType: p.roleType,
    organization: p.organization,
    province: p.province,
    phone: p.phone,
    passedInPeriodCount: p.passedInPeriodCount,
    totalPassedCount: p.totalPassedCount,
    isReturning: p.isReturning,
    returningType: p.returningType,
    sportsTrained: p.sportsTrained,
    distinctSportsCount: p.distinctSportsCount,
    isMultiSport: p.isMultiSport,
    isUpgraded: p.isUpgraded,
    l2l3FirstSeen: p.l2l3FirstSeen,
    firstFiscalYear: p.firstFiscalYear,
    latestFiscalYear: p.latestFiscalYear,
    highestLevel: p.highestLevel,
    levelTrail: p.levelTrail,
    history: p.history
  }));

  return {
    hasAnyData: scopedRecords.length > 0,
    kpi: kpi,
    yearlySeries: yearlySeries,
    demographics: demographics,
    byAssociation: byAssociation,
    directory: directoryOut,
    totalMatchedPersons: filteredDir.length
  };
}

function computePublicPersonnelSummary(allRecords, options) {
  const opts = options || {};
  const supportedYears = Array.isArray(opts.supportedYears) && opts.supportedYears.length > 0
    ? opts.supportedYears
    : ["2569", "2570", "2571"];
  const scopeFilterFn = typeof opts.scopeFilterFn === "function" ? opts.scopeFilterFn : (() => true);

  const globalIdx = buildGlobalPersonIndex(allRecords);
  const scopedRecords = (allRecords || []).filter(scopeFilterFn);
  const scopedPassed = scopedRecords.filter(r => r.isPassed);

  const scopedByPersonAll = {};
  scopedRecords.slice().sort(sortTraineeRecordsChrono).forEach(r => {
    if (!scopedByPersonAll[r.personKey]) scopedByPersonAll[r.personKey] = [];
    scopedByPersonAll[r.personKey].push(r);
  });

  const upgradeSetByPerson = {};
  Object.keys(scopedByPersonAll).forEach(pk => {
    const recs = scopedByPersonAll[pk];
    const rankedLevels = {};
    let maxRankSeen = -1;
    let hasUpgrade = false;
    recs.forEach(r => {
      if (!r.isPassed) return;
      const rank = getTrainingLevelRank(r.trainingLevel);
      if (rank >= 1) rankedLevels[r.trainingLevel] = true;
      if (rank >= 1 && maxRankSeen >= 1 && rank > maxRankSeen) {
        hasUpgrade = true;
      }
      if (rank > maxRankSeen) maxRankSeen = rank;
    });
    if (!hasUpgrade && Object.keys(rankedLevels).length >= 2) hasUpgrade = true;
    upgradeSetByPerson[pk] = hasUpgrade;
  });

  const yearSet = {};
  supportedYears.forEach(y => {
    const clean = String(y || "").trim();
    if (clean) yearSet[clean] = true;
  });
  scopedPassed.forEach(r => {
    if (r.fiscalYear) yearSet[r.fiscalYear] = true;
  });
  const allYears = Object.keys(yearSet).sort();

  const summarizeSlice = (slicePassed, fiscalYear) => {
    const targetYrNum = fiscalYear ? (parseInt(fiscalYear, 10) || 0) : 0;
    const recsByPerson = {};
    slicePassed.forEach(r => {
      if (!recsByPerson[r.personKey]) recsByPerson[r.personKey] = [];
      recsByPerson[r.personKey].push(r);
    });
    const keys = Object.keys(recsByPerson);
    let newPersons = 0;
    let returningPersons = 0;
    let returningSameSportPersons = 0;
    let returningCrossSportPersons = 0;
    let returningBothPersons = 0;
    let upgradedPersons = 0;
    keys.forEach(pk => {
      const gp = globalIdx.byPerson[pk];
      const isReturning = targetYrNum > 0
        ? Boolean(gp && gp.firstFiscalYearNum > 0 && gp.firstFiscalYearNum < targetYrNum)
        : Boolean(gp && gp.totalPassedCount >= 2);
      if (isReturning) {
        returningPersons++;
        const rType = classifyReturningType(gp, recsByPerson[pk], fiscalYear || "", "");
        if (rType === "same_sport") returningSameSportPersons++;
        else if (rType === "cross_sport") returningCrossSportPersons++;
        else if (rType === "both") returningBothPersons++;
      } else {
        newPersons++;
      }
      if (upgradeSetByPerson[pk]) upgradedPersons++;
    });
    return {
      enrollments: slicePassed.length,
      uniquePersons: keys.length,
      newPersons: newPersons,
      returningPersons: returningPersons,
      returningSameSportPersons: returningSameSportPersons,
      returningCrossSportPersons: returningCrossSportPersons,
      returningBothPersons: returningBothPersons,
      upgradedPersons: upgradedPersons
    };
  };

  const catBuckets = {
    all: scopedPassed,
    sat: scopedPassed.filter(r => String(r.mainCategory || "").includes("การกีฬา")),
    assoc: scopedPassed.filter(r => String(r.mainCategory || "").includes("สมาคมกีฬา"))
  };

  const byFilter = {};
  const yearKeys = [""].concat(allYears);
  yearKeys.forEach(fy => {
    const yrKey = fy || "all";
    Object.keys(catBuckets).forEach(catKey => {
      const list = fy ? catBuckets[catKey].filter(r => r.fiscalYear === fy) : catBuckets[catKey];
      byFilter[`${yrKey}|${catKey}`] = summarizeSlice(list, fy);
    });
  });

  const projSet = {};
  scopedPassed.forEach(r => { if (r.projectId) projSet[r.projectId] = true; });

  return {
    status: "success",
    hasAnyData: scopedPassed.length > 0,
    projectsWithTrainees: Object.keys(projSet).length,
    years: allYears,
    byFilter: byFilter
  };
}

// ======================== HTTP Endpoints ========================

function readCachedDataJson() {
  try {
    const cache = CacheService.getScriptCache();
    const metaRaw = cache.get(DATA_CACHE_PREFIX + "META");
    if (!metaRaw) return null;
    const meta = JSON.parse(metaRaw);
    const count = meta && meta.chunks ? parseInt(meta.chunks, 10) : 0;
    if (!count || count < 1 || count > DATA_CACHE_MAX_CHUNKS) return null;
    const keys = [];
    for (let i = 0; i < count; i++) keys.push(DATA_CACHE_PREFIX + i);
    const map = cache.getAll(keys);
    let combined = "";
    for (let i = 0; i < count; i++) {
      const part = map[DATA_CACHE_PREFIX + i];
      if (!part) return null;
      combined += part;
    }
    return combined;
  } catch (e) {
    return null;
  }
}

function writeCachedDataJson(jsonStr) {
  try {
    if (!jsonStr || jsonStr.length > DATA_CACHE_CHUNK_SIZE * DATA_CACHE_MAX_CHUNKS) return;
    const cache = CacheService.getScriptCache();
    const chunks = [];
    for (let offset = 0; offset < jsonStr.length; offset += DATA_CACHE_CHUNK_SIZE) {
      chunks.push(jsonStr.slice(offset, offset + DATA_CACHE_CHUNK_SIZE));
    }
    const entries = {};
    entries[DATA_CACHE_PREFIX + "META"] = JSON.stringify({ chunks: chunks.length, ts: Date.now() });
    chunks.forEach((c, idx) => { entries[DATA_CACHE_PREFIX + idx] = c; });
    cache.putAll(entries, DATA_CACHE_TTL_SEC);
  } catch (e) {}
}

function invalidateDataCache() {
  try {
    const cache = CacheService.getScriptCache();
    let maxIdx = DATA_CACHE_MAX_CHUNKS;
    const metaRaw = cache.get(DATA_CACHE_PREFIX + "META");
    if (metaRaw) {
      try {
        const meta = JSON.parse(metaRaw);
        const count = meta && meta.chunks ? parseInt(meta.chunks, 10) : 0;
        if (count > maxIdx) maxIdx = count;
      } catch (e) {}
    }
    const keys = [DATA_CACHE_PREFIX + "META"];
    for (let i = 0; i < maxIdx; i++) keys.push(DATA_CACHE_PREFIX + i);
    cache.removeAll(keys);
  } catch (e) {}
}

function doGet(e) {
  try {
    const skipCache = Boolean(e && e.parameter && e.parameter.nocache === "1");
    if (!skipCache) {
      const cachedJson = readCachedDataJson();
      if (cachedJson) {
        return ContentService
          .createTextOutput(cachedJson)
          .setMimeType(ContentService.MimeType.JSON);
      }
    }

    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const masterConfig = loadMasterConfigCore(ss);
    const assocYearStatuses = loadAssocYearStatusesCore(ss, false);
    const sheet = ss.getSheetByName(SHEET_NAME) || ss.getSheets()[0];
    const data = sheet.getDataRange().getValues();

    if (data.length === 0 || String(data[0][0] || "").trim() === "") {
      return createJsonResponse({ status: 'success', data: [], masterConfig: masterConfig, assocYearStatuses: assocYearStatuses });
    }

    const headers = data.shift();
    const tz = Session.getScriptTimeZone();

    const result = data
      .filter(row => String(row[0] || "").trim() !== "")
      .map(row => {
        let obj = {};
        headers.forEach((header, index) => {
          const cleanHeader = String(header || "").trim();
          if (!cleanHeader || cleanHeader === "Updated_By") return;
          let value = row[index];
          if (value instanceof Date) {
            const fmt = (cleanHeader === "Last_Updated") ? "yyyy-MM-dd HH:mm:ss" : "yyyy-MM-dd";
            value = Utilities.formatDate(value, tz, fmt);
          }
          obj[cleanHeader] = value;
        });
        return obj;
      });

    const jsonOut = JSON.stringify({ status: 'success', data: result, masterConfig: masterConfig, assocYearStatuses: assocYearStatuses });
    writeCachedDataJson(jsonOut);
    return ContentService
      .createTextOutput(jsonOut)
      .setMimeType(ContentService.MimeType.JSON);
  } catch (error) {
    return createJsonResponse({ status: 'error', message: error.toString() });
  }
}

// ======================== Legacy Association Names Migration ========================

function normalizeAssocSubColumnInSheet(sheet, tz, nowStr, actorLabel) {
  if (!sheet || sheet.getLastRow() <= 1) return 0;
  const values = sheet.getDataRange().getValues();
  const headers = values[0].map(h => String(h || "").trim());
  const mainIdx = headers.indexOf("Main_Category");
  const subIdx = headers.indexOf("Sub_Category");
  const lastUpdIdx = headers.indexOf("Last_Updated");
  const updByIdx = headers.indexOf("Updated_By");
  if (mainIdx === -1 || subIdx === -1) return 0;

  let changedCount = 0;
  for (let r = 1; r < values.length; r++) {
    const mainVal = String(values[r][mainIdx] || "").trim();
    if (!mainVal.includes("สมาคมกีฬา")) continue;
    const rawSub = String(values[r][subIdx] || "");
    const nextSub = normalizeAssociationName(rawSub);
    if (nextSub && rawSub !== nextSub) {
      sheet.getRange(r + 1, subIdx + 1).setValue(nextSub);
      if (lastUpdIdx !== -1 && nowStr) sheet.getRange(r + 1, lastUpdIdx + 1).setValue(nowStr);
      if (updByIdx !== -1 && actorLabel) sheet.getRange(r + 1, updByIdx + 1).setValue(actorLabel);
      changedCount++;
    }
  }
  return changedCount;
}

function migrateLegacyAssociationNamesCore(ss, actorUser) {
  const tz = Session.getScriptTimeZone();
  const nowStr = Utilities.formatDate(new Date(), tz, "yyyy-MM-dd HH:mm:ss");
  const username = actorUser ? actorUser.username : "system";
  const displayName = actorUser ? actorUser.displayName : "System Migration";
  const role = actorUser ? actorUser.role : "ADMIN";
  const actorLabel = `${displayName} (${username})`;

  const dataSheet = ss.getSheetByName(SHEET_NAME) || ss.getSheets()[0];
  const updatedDataRows = normalizeAssocSubColumnInSheet(dataSheet, tz, nowStr, actorLabel);

  const deletedSheet = ss.getSheetByName(DELETED_SHEET_NAME);
  const updatedDeletedRows = normalizeAssocSubColumnInSheet(deletedSheet, tz, "", "");

  let updatedUserRows = 0;
  const usersSheet = ss.getSheetByName(USERS_SHEET_NAME);
  if (usersSheet && usersSheet.getLastRow() > 1) {
    const uValues = usersSheet.getDataRange().getValues();
    const uHeaders = uValues[0].map(h => String(h || "").trim());
    const allowedIdx = uHeaders.indexOf("Allowed_Associations");
    if (allowedIdx !== -1) {
      for (let r = 1; r < uValues.length; r++) {
        const rawCell = String(uValues[r][allowedIdx] || "").trim();
        if (!rawCell || rawCell === "ALL") continue;
        let origList = [];
        if (rawCell.charAt(0) === "[") {
          try {
            const parsed = JSON.parse(rawCell);
            if (Array.isArray(parsed)) origList = parsed.map(v => String(v || "").trim()).filter(Boolean);
          } catch (e) {}
        }
        if (origList.length === 0) {
          origList = rawCell.split(/\r?\n|\|/).map(v => v.trim()).filter(Boolean);
        }
        const nextList = Array.from(new Set(origList.map(v => normalizeAssociationName(v)).filter(Boolean)));
        if (origList.length !== nextList.length || origList.some((v, idx) => v !== nextList[idx])) {
          usersSheet.getRange(r + 1, allowedIdx + 1).setValue(JSON.stringify(nextList));
          updatedUserRows++;
        }
      }
    }
  }

  appendAuditLogs(ss, [{
    timestamp: nowStr,
    username: username,
    displayName: displayName,
    role: role,
    action: "MIGRATE_ASSOCIATIONS",
    projectId: "SYSTEM",
    mainCategory: "สมาคมกีฬาแห่งประเทศไทย",
    subCategory: "อัปเดตชื่อสมาคมกีฬา",
    changedFields: `อัปเดตชื่อสมาคมกีฬาเดิม → ชื่อทางการใหม่ (ชีต Data: ${updatedDataRows} แถว, Deleted_Projects: ${updatedDeletedRows} แถว, Users: ${updatedUserRows} บัญชี)`
  }]);

  SpreadsheetApp.flush();
  invalidateDataCache();

  return {
    status: 'success',
    message: `อัปเดตชื่อสมาคมกีฬาเรียบร้อยแล้ว (Data: ${updatedDataRows} โครงการ, ถังขยะ: ${updatedDeletedRows} รายการ, ผู้ใช้: ${updatedUserRows} บัญชี)`,
    updatedDataRows: updatedDataRows,
    updatedDeletedRows: updatedDeletedRows,
    updatedUserRows: updatedUserRows
  };
}

function fixBuddhistEraDatesCore(ss, actorUser) {
  const sheet = ss.getSheetByName(SHEET_NAME) || ss.getSheets()[0];
  if (!sheet || sheet.getLastRow() <= 1) {
    return { status: 'success', fixedRows: 0, fixedCells: 0, fixedIds: [], message: 'ไม่พบข้อมูลโครงการที่ต้องแปลงปี พ.ศ.' };
  }
  const values = sheet.getDataRange().getValues();
  const headers = values[0].map(h => String(h || "").trim());
  const idIdx = headers.indexOf("ID");
  const startIdx = headers.indexOf("Start_Date");
  const endIdx = headers.indexOf("End_Date");
  const lastUpdIdx = headers.indexOf("Last_Updated");
  const updByIdx = headers.indexOf("Updated_By");
  const tz = Session.getScriptTimeZone();
  const nowStr = Utilities.formatDate(new Date(), tz, "yyyy-MM-dd HH:mm:ss");
  const username = actorUser ? actorUser.username : "system";
  const displayName = actorUser ? actorUser.displayName : "System Fix";
  const role = actorUser ? actorUser.role : "ADMIN";
  const actorLabel = `${displayName} (${username})`;

  let fixedRows = 0;
  let fixedCells = 0;
  const fixedIds = [];

  for (let r = 1; r < values.length; r++) {
    const pid = idIdx !== -1 ? String(values[r][idIdx] || "").trim() : "";
    if (!pid) continue;
    let rowChanged = false;
    [startIdx, endIdx].forEach(cIdx => {
      if (cIdx === -1) return;
      const rawVal = values[r][cIdx];
      let beforeIso = "";
      if (rawVal instanceof Date) {
        beforeIso = Utilities.formatDate(rawVal, tz, "yyyy-MM-dd");
      } else {
        beforeIso = String(rawVal === null || rawVal === undefined ? "" : rawVal).trim();
      }
      const yrMatch = beforeIso.match(/^(\d{4})-/);
      const yr = yrMatch ? parseInt(yrMatch[1], 10) : 0;
      if (yr >= 2400 && yr <= 2700) {
        const nextIso = normalizeDateStringToAD(rawVal, tz);
        if (nextIso && nextIso !== beforeIso) {
          sheet.getRange(r + 1, cIdx + 1).setValue(nextIso);
          fixedCells++;
          rowChanged = true;
        }
      }
    });
    if (rowChanged) {
      if (lastUpdIdx !== -1) sheet.getRange(r + 1, lastUpdIdx + 1).setValue(nowStr);
      if (updByIdx !== -1) sheet.getRange(r + 1, updByIdx + 1).setValue(actorLabel);
      fixedRows++;
      fixedIds.push(pid);
    }
  }

  if (fixedRows > 0) {
    appendAuditLogs(ss, [{
      timestamp: nowStr,
      username: username,
      displayName: displayName,
      role: role,
      action: "FIX_BUDDHIST_DATES",
      projectId: "SYSTEM",
      mainCategory: "คุณภาพข้อมูลวันที่",
      subCategory: "แปลง พ.ศ. → ค.ศ.",
      changedFields: `แปลงวันที่ พ.ศ. → ค.ศ. ในชีต Data จำนวน ${fixedRows} โครงการ (${fixedCells} ช่อง): ${fixedIds.slice(0, 10).join(', ')}${fixedIds.length > 10 ? ` และอีก ${fixedIds.length - 10} รายการ` : ''}`
    }]);
    SpreadsheetApp.flush();
    invalidateDataCache();
  }

  return {
    status: 'success',
    fixedRows: fixedRows,
    fixedCells: fixedCells,
    fixedIds: fixedIds,
    message: fixedRows > 0
      ? `แปลงปี พ.ศ. → ค.ศ. ใน Google Sheet เรียบร้อยแล้ว ${fixedRows} โครงการ (${fixedCells} ช่อง)`
      : 'ไม่พบวันที่ปี พ.ศ. ที่ต้องแปลงแล้ว'
  };
}

// ======================== Master Data Config (Master_Config Sheet) ========================

function ensureMasterConfigSheet(ss) {
  let sheet = ss.getSheetByName(MASTER_CONFIG_SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(MASTER_CONFIG_SHEET_NAME);
  }
  if (sheet.getLastRow() === 0) {
    sheet.getRange(1, 1, 1, MASTER_CONFIG_HEADERS.length).setValues([MASTER_CONFIG_HEADERS]);
    sheet.getRange(1, 1, 1, MASTER_CONFIG_HEADERS.length).setFontWeight("bold").setBackground("#e0e7ff");
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function loadMasterConfigCore(ss) {
  const result = {
    associations: null,
    coordinatorsMap: null,
    fiscalYears: null,
    lastUpdated: "",
    updatedBy: ""
  };
  if (!ss) return result;
  const sheet = ss.getSheetByName(MASTER_CONFIG_SHEET_NAME);
  if (!sheet || sheet.getLastRow() <= 1) return result;

  const tz = Session.getScriptTimeZone();
  const values = sheet.getDataRange().getValues();
  const headers = values[0].map(h => String(h || "").trim());
  const keyIdx = headers.indexOf("Key");
  const valIdx = headers.indexOf("Value_JSON");
  const updIdx = headers.indexOf("Last_Updated");
  const byIdx = headers.indexOf("Updated_By");
  if (keyIdx === -1 || valIdx === -1) return result;

  for (let r = 1; r < values.length; r++) {
    const key = String(values[r][keyIdx] || "").trim();
    const rawJson = String(values[r][valIdx] || "").trim();
    if (!key || !rawJson) continue;
    try {
      const parsed = JSON.parse(rawJson);
      if (key === "associations" && Array.isArray(parsed)) {
        const cleanAssocs = Array.from(new Set(parsed.map(v => String(v || "").replace(/\s+/g, " ").trim()).filter(Boolean)));
        if (cleanAssocs.length > 0) result.associations = cleanAssocs;
      } else if (key === "coordinatorsMap" && parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        result.coordinatorsMap = parsed;
      } else if (key === "fiscalYears" && Array.isArray(parsed)) {
        const cleanYears = Array.from(new Set(parsed.map(v => String(v || "").trim()).filter(y => /^25\d{2}$/.test(y)))).sort();
        if (cleanYears.length > 0) result.fiscalYears = cleanYears;
      }
      if (updIdx !== -1 && values[r][updIdx] !== "") {
        const rowUpd = formatTimestampCell(values[r][updIdx], tz);
        if (rowUpd && (!result.lastUpdated || rowUpd > result.lastUpdated)) {
          result.lastUpdated = rowUpd;
          if (byIdx !== -1) result.updatedBy = String(values[r][byIdx] || "").trim();
        }
      }
    } catch (e) {}
  }
  return result;
}

function renameAssocSubColumnByMap(sheet, renameMap, nowStr, actorLabel) {
  if (!sheet || sheet.getLastRow() <= 1) return 0;
  const values = sheet.getDataRange().getValues();
  const headers = values[0].map(h => String(h || "").trim());
  const mainIdx = headers.indexOf("Main_Category");
  const subIdx = headers.indexOf("Sub_Category");
  const lastUpdIdx = headers.indexOf("Last_Updated");
  const updByIdx = headers.indexOf("Updated_By");
  if (mainIdx === -1 || subIdx === -1) return 0;

  let changedCount = 0;
  for (let r = 1; r < values.length; r++) {
    const mainVal = String(values[r][mainIdx] || "").trim();
    if (!mainVal.includes("สมาคมกีฬา")) continue;
    const rawSub = String(values[r][subIdx] || "").trim();
    if (rawSub && Object.prototype.hasOwnProperty.call(renameMap, rawSub)) {
      const nextSub = renameMap[rawSub];
      if (nextSub && nextSub !== rawSub) {
        sheet.getRange(r + 1, subIdx + 1).setValue(nextSub);
        if (lastUpdIdx !== -1 && nowStr) sheet.getRange(r + 1, lastUpdIdx + 1).setValue(nowStr);
        if (updByIdx !== -1 && actorLabel) sheet.getRange(r + 1, updByIdx + 1).setValue(actorLabel);
        changedCount++;
      }
    }
  }
  return changedCount;
}

function cascadeAssociationRenamesInSpreadsheet(ss, renamePairs, nowStr, actorLabel) {
  const renameMap = {};
  (Array.isArray(renamePairs) ? renamePairs : []).forEach(pair => {
    if (!pair || typeof pair !== "object") return;
    const fromName = String(pair.from || "").replace(/\s+/g, " ").trim();
    const toName = String(pair.to || "").replace(/\s+/g, " ").trim();
    if (fromName && toName && fromName !== toName) {
      renameMap[fromName] = toName;
    }
  });
  const renameKeys = Object.keys(renameMap);
  if (renameKeys.length === 0) {
    return { updatedDataRows: 0, updatedDeletedRows: 0, updatedUserRows: 0 };
  }

  const dataSheet = ss.getSheetByName(SHEET_NAME) || ss.getSheets()[0];
  const updatedDataRows = renameAssocSubColumnByMap(dataSheet, renameMap, nowStr, actorLabel);

  const deletedSheet = ss.getSheetByName(DELETED_SHEET_NAME);
  const updatedDeletedRows = renameAssocSubColumnByMap(deletedSheet, renameMap, "", "");

  let updatedUserRows = 0;
  const usersSheet = ss.getSheetByName(USERS_SHEET_NAME);
  if (usersSheet && usersSheet.getLastRow() > 1) {
    const uValues = usersSheet.getDataRange().getValues();
    const uHeaders = uValues[0].map(h => String(h || "").trim());
    const allowedIdx = uHeaders.indexOf("Allowed_Associations");
    if (allowedIdx !== -1) {
      for (let r = 1; r < uValues.length; r++) {
        const rawCell = String(uValues[r][allowedIdx] || "").trim();
        if (!rawCell || rawCell === "ALL") continue;
        let origList = [];
        if (rawCell.charAt(0) === "[") {
          try {
            const parsed = JSON.parse(rawCell);
            if (Array.isArray(parsed)) origList = parsed.map(v => String(v || "").trim()).filter(Boolean);
          } catch (e) {}
        }
        if (origList.length === 0) {
          origList = rawCell.split(/\r?\n|\|/).map(v => v.trim()).filter(Boolean);
        }
        const nextList = Array.from(new Set(origList.map(v => renameMap[v] || v).filter(Boolean)));
        if (origList.length !== nextList.length || origList.some((v, idx) => v !== nextList[idx])) {
          usersSheet.getRange(r + 1, allowedIdx + 1).setValue(JSON.stringify(nextList));
          updatedUserRows++;
        }
      }
    }
  }

  return {
    updatedDataRows: updatedDataRows,
    updatedDeletedRows: updatedDeletedRows,
    updatedUserRows: updatedUserRows
  };
}

function saveMasterConfigCore(ss, cfg, actorUser) {
  if (!cfg || typeof cfg !== "object") {
    return { status: 'error', message: 'ไม่พบข้อมูล Master Data สำหรับบันทึก' };
  }

  // 1. Validate & normalize associations
  const rawAssocs = Array.isArray(cfg.associations) ? cfg.associations : [];
  const cleanAssocs = Array.from(new Set(
    rawAssocs.map(v => String(v || "").replace(/\s+/g, " ").trim()).filter(Boolean)
  )).sort((a, b) => a.localeCompare(b, 'th'));

  if (cleanAssocs.length === 0) {
    return { status: 'error', message: 'ต้องมีรายชื่อสมาคมกีฬาฯ อย่างน้อย 1 สมาคม' };
  }
  const assocSet = new Set(cleanAssocs);

  // 2. Validate & normalize coordinatorsMap (1 association -> at most 1 coordinator)
  const rawCoordMap = (cfg.coordinatorsMap && typeof cfg.coordinatorsMap === "object" && !Array.isArray(cfg.coordinatorsMap))
    ? cfg.coordinatorsMap
    : null;
  if (!rawCoordMap) {
    return { status: 'error', message: 'รูปแบบข้อมูลผู้ประสานงานไม่ถูกต้อง' };
  }

  const assignedOwners = {};
  const duplicateOwners = [];
  const cleanCoordMap = {};
  Object.keys(rawCoordMap).forEach(rawCoordName => {
    const coordName = String(rawCoordName || "").replace(/\s+/g, " ").trim();
    if (!coordName) return;
    const rawList = Array.isArray(rawCoordMap[rawCoordName]) ? rawCoordMap[rawCoordName] : [];
    const list = [];
    const seenLocal = new Set();
    rawList.forEach(rawAssoc => {
      const assocName = String(rawAssoc || "").replace(/\s+/g, " ").trim();
      if (!assocName || !assocSet.has(assocName) || seenLocal.has(assocName)) return;
      seenLocal.add(assocName);
      if (Object.prototype.hasOwnProperty.call(assignedOwners, assocName)) {
        duplicateOwners.push(`${assocName} (${assignedOwners[assocName]} / ${coordName})`);
      } else {
        assignedOwners[assocName] = coordName;
        list.push(assocName);
      }
    });
    cleanCoordMap[coordName] = list;
  });

  if (duplicateOwners.length > 0) {
    return { status: 'error', message: `พบสมาคมถูกกำหนดให้ผู้ประสานงานมากกว่า 1 ท่าน: ${duplicateOwners.slice(0, 3).join(', ')}` };
  }

  // 3. Validate & normalize fiscalYears
  const rawYears = Array.isArray(cfg.fiscalYears) ? cfg.fiscalYears : [];
  const cleanYears = Array.from(new Set(
    rawYears.map(y => String(y || "").trim()).filter(Boolean)
  ));
  const invalidYears = cleanYears.filter(y => !/^25\d{2}$/.test(y) || Number(y) < 2565 || Number(y) > 2599);
  if (invalidYears.length > 0) {
    return { status: 'error', message: `ปีงบประมาณไม่ถูกต้อง (ต้องเป็น พ.ศ. 2565–2599): ${invalidYears.join(', ')}` };
  }
  if (cleanYears.length === 0) {
    return { status: 'error', message: 'ต้องมีปีงบประมาณที่รองรับอย่างน้อย 1 ปี' };
  }
  cleanYears.sort();

  const tz = Session.getScriptTimeZone();
  const nowStr = Utilities.formatDate(new Date(), tz, "yyyy-MM-dd HH:mm:ss");
  const username = actorUser ? actorUser.username : "system";
  const displayName = actorUser ? actorUser.displayName : "System";
  const role = actorUser ? actorUser.role : "ADMIN";
  const actorLabel = `${displayName} (${username})`;

  const sheet = ensureMasterConfigSheet(ss);
  const rowsToSave = [
    ["associations", JSON.stringify(cleanAssocs), nowStr, actorLabel],
    ["coordinatorsMap", JSON.stringify(cleanCoordMap), nowStr, actorLabel],
    ["fiscalYears", JSON.stringify(cleanYears), nowStr, actorLabel]
  ];

  const existing = sheet.getDataRange().getValues();
  const headers = existing[0].map(h => String(h || "").trim());
  const keyColIdx = headers.indexOf("Key");
  const keyToRow = {};
  for (let r = 1; r < existing.length; r++) {
    const k = keyColIdx !== -1 ? String(existing[r][keyColIdx] || "").trim() : "";
    if (k) keyToRow[k] = r + 1;
  }

  rowsToSave.forEach(rowArr => {
    const k = rowArr[0];
    if (keyToRow[k]) {
      sheet.getRange(keyToRow[k], 1, 1, MASTER_CONFIG_HEADERS.length).setValues([rowArr]);
    } else {
      sheet.appendRow(rowArr);
    }
  });
  sheet.getRange(2, 1, Math.max(sheet.getLastRow() - 1, 1), 2).setNumberFormat("@");

  let cascadeSummary = { updatedDataRows: 0, updatedDeletedRows: 0, updatedUserRows: 0 };
  if (Array.isArray(cfg.renamePairs) && cfg.renamePairs.length > 0) {
    cascadeSummary = cascadeAssociationRenamesInSpreadsheet(ss, cfg.renamePairs, nowStr, actorLabel);
  }

  const coordCount = Object.keys(cleanCoordMap).length;
  const unassignedCount = cleanAssocs.filter(a => !assignedOwners[a]).length;
  const cascadeParts = [];
  if (cascadeSummary.updatedDataRows > 0) cascadeParts.push(`Data ${cascadeSummary.updatedDataRows} แถว`);
  if (cascadeSummary.updatedDeletedRows > 0) cascadeParts.push(`Deleted_Projects ${cascadeSummary.updatedDeletedRows} แถว`);
  if (cascadeSummary.updatedUserRows > 0) cascadeParts.push(`Users ${cascadeSummary.updatedUserRows} บัญชี`);
  const cascadeNote = cascadeParts.length > 0 ? ` | อัปเดตชื่อโครงการเดิม: ${cascadeParts.join(', ')}` : '';

  appendAuditLogs(ss, [{
    timestamp: nowStr,
    username: username,
    displayName: displayName,
    role: role,
    action: "UPDATE_MASTER_CONFIG",
    projectId: "SYSTEM",
    mainCategory: "ระบบกลาง",
    subCategory: "ตั้งค่า Master Data",
    changedFields: `บันทึก Master Data: ${cleanAssocs.length} สมาคม (รอจัดสรร ${unassignedCount}), ผู้ประสานงาน ${coordCount} ท่าน, ปีงบ [${cleanYears.join(', ')}]${cascadeNote}`
  }]);

  SpreadsheetApp.flush();
  invalidateDataCache();

  return {
    status: 'success',
    message: `บันทึกข้อมูล Master Data เรียบร้อยแล้ว (${cleanAssocs.length} สมาคม, ผู้ประสานงาน ${coordCount} ท่าน, ${cleanYears.length} ปีงบประมาณ)${cascadeNote}`,
    masterConfig: {
      associations: cleanAssocs,
      coordinatorsMap: cleanCoordMap,
      fiscalYears: cleanYears,
      lastUpdated: nowStr,
      updatedBy: actorLabel
    },
    cascadeSummary: cascadeSummary
  };
}

function getOrCreateAssocYearStatusSheet(ss) {
  let sheet = ss.getSheetByName(ASSOC_YEAR_STATUS_SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(ASSOC_YEAR_STATUS_SHEET_NAME);
    sheet.appendRow(ASSOC_YEAR_STATUS_HEADERS);
    sheet.setFrozenRows(1);
    sheet.getRange(1, 1, 1, ASSOC_YEAR_STATUS_HEADERS.length).setFontWeight("bold").setBackground("#e2e8f0");
    sheet.getRange(2, 1, 200, 1).setNumberFormat("@");
  }
  return sheet;
}

function loadAssocYearStatusesCore(ss, includeUpdatedBy) {
  const out = {};
  if (!ss) return out;
  const sheet = ss.getSheetByName(ASSOC_YEAR_STATUS_SHEET_NAME);
  if (!sheet || sheet.getLastRow() <= 1) return out;

  const tz = Session.getScriptTimeZone();
  const values = sheet.getDataRange().getValues();
  const headers = values[0].map(h => String(h || "").trim());
  const fyIdx = headers.indexOf("Fiscal_Year");
  const assocIdx = headers.indexOf("Association");
  const stIdx = headers.indexOf("Status");
  const rsnIdx = headers.indexOf("Reason");
  const updAtIdx = headers.indexOf("Updated_At");
  const updByIdx = headers.indexOf("Updated_By");
  if (fyIdx === -1 || assocIdx === -1 || stIdx === -1) return out;

  for (let r = 1; r < values.length; r++) {
    const fy = String(values[r][fyIdx] || "").trim();
    const rawAssoc = String(values[r][assocIdx] || "").trim();
    const status = String(values[r][stIdx] || "").trim();
    if (!fy || !rawAssoc || status !== "no_budget") continue;
    const normAssoc = normalizeAssociationName(rawAssoc) || rawAssoc;
    const reason = rsnIdx !== -1 ? String(values[r][rsnIdx] || "").trim() : "";
    let updatedAt = "";
    if (updAtIdx !== -1 && values[r][updAtIdx]) {
      const rawDt = values[r][updAtIdx];
      updatedAt = (rawDt instanceof Date)
        ? Utilities.formatDate(rawDt, tz, "yyyy-MM-dd HH:mm:ss")
        : String(rawDt).trim();
    }
    if (!out[fy]) out[fy] = {};
    const entry = {
      status: "no_budget",
      reason: reason || "ไม่ได้รับการสนับสนุนงบประมาณ",
      updatedAt: updatedAt
    };
    if (includeUpdatedBy && updByIdx !== -1) {
      entry.updatedBy = String(values[r][updByIdx] || "").trim();
    }
    out[fy][normAssoc] = entry;
  }
  return out;
}

function setAssocYearStatusCore(ss, fiscalYear, assocName, status, reason, actorUser) {
  const fy = String(fiscalYear || "").trim();
  if (!/^25\d{2}$/.test(fy)) {
    return { status: "error", message: `ปีงบประมาณไม่ถูกต้อง (${fy})` };
  }
  const normAssoc = normalizeAssociationName(String(assocName || "").trim());
  if (!normAssoc) {
    return { status: "error", message: "ไม่พบชื่อสมาคมกีฬาที่ต้องการบันทึกสถานะ" };
  }
  const cleanStatus = String(status || "").trim().toLowerCase();
  const isClear = (!cleanStatus || cleanStatus === "clear" || cleanStatus === "none");
  const cleanReason = sanitizeText(String(reason || "").trim()) || "ไม่ได้รับการสนับสนุนงบประมาณ";

  const sheet = getOrCreateAssocYearStatusSheet(ss);
  const headers = ensureSheetHeaders(sheet, ASSOC_YEAR_STATUS_HEADERS);
  const values = sheet.getDataRange().getValues();
  const fyIdx = headers.indexOf("Fiscal_Year");
  const assocIdx = headers.indexOf("Association");

  const matchRowNums = [];
  for (let r = 1; r < values.length; r++) {
    const rFy = String(values[r][fyIdx] || "").trim();
    const rAssoc = normalizeAssociationName(String(values[r][assocIdx] || "").trim());
    if (rFy === fy && rAssoc === normAssoc) {
      matchRowNums.push(r + 1);
    }
  }

  const tz = Session.getScriptTimeZone();
  const nowStr = Utilities.formatDate(new Date(), tz, "yyyy-MM-dd HH:mm:ss");
  const username = actorUser ? actorUser.username : "system";
  const displayName = actorUser ? actorUser.displayName : "System";
  const role = actorUser ? actorUser.role : "STAFF";
  const actorLabel = `${displayName} (${username})`;

  if (isClear) {
    if (matchRowNums.length > 0) {
      deleteSheetRowIndicesFast(sheet, matchRowNums);
    }
  } else {
    if (matchRowNums.length > 1) {
      deleteSheetRowIndicesFast(sheet, matchRowNums.slice(1));
    }
    const rowMap = {
      Fiscal_Year: fy,
      Association: normAssoc,
      Status: "no_budget",
      Reason: cleanReason,
      Updated_At: nowStr,
      Updated_By: actorLabel
    };
    const rowArr = headers.map(h => Object.prototype.hasOwnProperty.call(rowMap, h) ? rowMap[h] : "");
    if (matchRowNums.length >= 1) {
      const targetRow = matchRowNums[0];
      sheet.getRange(targetRow, 1).setNumberFormat("@");
      sheet.getRange(targetRow, 1, 1, headers.length).setValues([rowArr]);
    } else {
      const targetRow = sheet.getLastRow() + 1;
      sheet.getRange(targetRow, 1).setNumberFormat("@");
      sheet.getRange(targetRow, 1, 1, headers.length).setValues([rowArr]);
    }
  }

  appendAuditLogs(ss, [{
    timestamp: nowStr,
    username: username,
    displayName: displayName,
    role: role,
    action: "ASSOC_YEAR_STATUS",
    projectId: `FY-${fy}`,
    mainCategory: "สมาคมกีฬา",
    subCategory: normAssoc,
    changedFields: isClear
      ? `ยกเลิกสถานะ "ไม่ได้รับงบปี ${fy}" (กลับมาติดตามปกติ)`
      : `ยืนยัน "ไม่ได้รับงบปี ${fy}" (${cleanReason})`
  }]);

  SpreadsheetApp.flush();
  invalidateDataCache();

  return {
    status: "success",
    message: isClear
      ? `ยกเลิกสถานะไม่ได้รับงบปี ${fy} ของ "${normAssoc}" เรียบร้อยแล้ว`
      : `บันทึกสถานะ "ไม่ได้รับงบปี ${fy}" ของ "${normAssoc}" เรียบร้อยแล้ว`,
    assocYearStatuses: loadAssocYearStatusesCore(ss, false)
  };
}

function runMigrateLegacyAssociationNames() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  return withWriteLock(() => migrateLegacyAssociationNamesCore(ss, {
    username: "script_owner",
    displayName: "Apps Script Owner",
    role: "ADMIN"
  }));
}

// ======================== Security Rate Limit, Maintenance & Backup (Phase A+B) ========================

function getLoginFailKey(username) {
  const clean = String(username || "").trim().toLowerCase();
  if (!clean) return "";
  let safe = clean;
  try { safe = encodeURIComponent(clean); } catch (e) {}
  return LOGIN_RATE_PREFIX + safe.slice(0, 120);
}

function getLoginRateState(username) {
  const empty = { count: 0, lockedUntil: 0 };
  const key = getLoginFailKey(username);
  if (!key) return empty;
  try {
    const raw = CacheService.getScriptCache().get(key);
    if (!raw) return empty;
    const parsed = JSON.parse(raw);
    return {
      count: Number(parsed && parsed.count) || 0,
      lockedUntil: Number(parsed && parsed.lockedUntil) || 0
    };
  } catch (e) {
    return empty;
  }
}

function recordLoginFailure(username) {
  const key = getLoginFailKey(username);
  if (!key) return { count: 0, lockedUntil: 0, justLocked: false };
  const prev = getLoginRateState(username);
  const nowMs = Date.now();
  const nextCount = (prev.lockedUntil && prev.lockedUntil <= nowMs) ? 1 : (prev.count + 1);
  const locked = nextCount >= LOGIN_MAX_FAILS;
  const lockedUntil = locked ? (nowMs + LOGIN_LOCK_TTL_SEC * 1000) : 0;
  try {
    CacheService.getScriptCache().put(
      key,
      JSON.stringify({ count: nextCount, lockedUntil: lockedUntil }),
      LOGIN_LOCK_TTL_SEC
    );
  } catch (e) {}
  return { count: nextCount, lockedUntil: lockedUntil, justLocked: locked && prev.count < LOGIN_MAX_FAILS };
}

function clearLoginFailure(username) {
  const key = getLoginFailKey(username);
  if (!key) return;
  try {
    CacheService.getScriptCache().remove(key);
  } catch (e) {}
}

function getSessionsHealthSummary(ss) {
  const sheet = ss.getSheetByName(SESSIONS_SHEET_NAME);
  if (!sheet || sheet.getLastRow() <= 1) {
    return { total: 0, active: 0, expired: 0 };
  }
  const values = sheet.getDataRange().getValues();
  const nowMs = Date.now();
  let active = 0;
  let expired = 0;
  for (let r = 1; r < values.length; r++) {
    const expStr = String(values[r][2] || "").trim();
    const expMs = Date.parse(expStr);
    if (!expStr || isNaN(expMs) || expMs <= nowMs) {
      expired++;
    } else {
      active++;
    }
  }
  return { total: values.length - 1, active: active, expired: expired };
}

function pruneAllExpiredSessionsCore(ss) {
  const sheet = ensureSessionsSheet(ss);
  if (sheet.getLastRow() <= 1) {
    return { totalBefore: 0, removedCount: 0, activeCount: 0 };
  }
  const values = sheet.getDataRange().getValues();
  const header = values[0];
  const nowMs = Date.now();
  const keptRows = [];
  for (let r = 1; r < values.length; r++) {
    const expStr = String(values[r][2] || "").trim();
    const expMs = Date.parse(expStr);
    if (expStr && !isNaN(expMs) && expMs > nowMs) {
      keptRows.push(values[r]);
    }
  }
  const totalBefore = values.length - 1;
  const removedCount = totalBefore - keptRows.length;
  if (removedCount > 0) {
    const finalValues = [header].concat(keptRows);
    sheet.clearContents();
    sheet.getRange(1, 1, finalValues.length, header.length).setValues(finalValues);
    SpreadsheetApp.flush();
  }
  return {
    totalBefore: totalBefore,
    removedCount: removedCount,
    activeCount: keptRows.length
  };
}

function getOrCreateBackupFolder() {
  const parentFolder = DriveApp.getFolderById(FOLDER_ID);
  const existing = parentFolder.getFoldersByName(BACKUP_FOLDER_NAME);
  if (existing.hasNext()) {
    return existing.next();
  }
  return parentFolder.createFolder(BACKUP_FOLDER_NAME);
}

function listBackupFilesInFolder(folder, limit = 12) {
  if (!folder) return [];
  const tz = Session.getScriptTimeZone();
  const items = [];
  const files = folder.getFiles();
  while (files.hasNext()) {
    const f = files.next();
    if (typeof f.isTrashed === "function" && f.isTrashed()) continue;
    const created = f.getDateCreated ? f.getDateCreated() : new Date();
    items.push({
      id: f.getId(),
      name: f.getName(),
      url: f.getUrl(),
      createdAt: Utilities.formatDate(created, tz, "yyyy-MM-dd HH:mm:ss"),
      createdMs: created.getTime(),
      sizeBytes: f.getSize ? f.getSize() : 0
    });
  }
  items.sort((a, b) => b.createdMs - a.createdMs);
  return items.slice(0, limit).map(({ createdMs, ...rest }) => rest);
}

function pruneOldBackupFiles(folder, maxSets = BACKUP_RETENTION_SETS) {
  if (!folder) return 0;
  const all = listBackupFilesInFolder(folder, 200);
  const backupFiles = all.filter(f => /^SRTD_(?:Main|Trainees)_Backup_(\d{8}_\d{6})/.test(f.name));
  const stamps = [];
  const byStamp = {};
  backupFiles.forEach(f => {
    const m = f.name.match(/^SRTD_(?:Main|Trainees)_Backup_(\d{8}_\d{6})/);
    if (!m) return;
    const stamp = m[1];
    if (!byStamp[stamp]) {
      byStamp[stamp] = [];
      stamps.push(stamp);
    }
    byStamp[stamp].push(f.id);
  });
  stamps.sort().reverse();
  let trashed = 0;
  stamps.slice(maxSets).forEach(oldStamp => {
    (byStamp[oldStamp] || []).forEach(fid => {
      try {
        DriveApp.getFileById(fid).setTrashed(true);
        trashed++;
      } catch (e) {}
    });
  });
  return trashed;
}

function runSpreadsheetBackupCore(ss, actorUser, mode = "MANUAL") {
  const tz = Session.getScriptTimeZone();
  const now = new Date();
  const nowStr = Utilities.formatDate(now, tz, "yyyy-MM-dd HH:mm:ss");
  const stamp = Utilities.formatDate(now, tz, "yyyyMMdd_HHmmss");
  const username = actorUser ? actorUser.username : "system";
  const displayName = actorUser ? actorUser.displayName : "System Backup";
  const role = actorUser ? actorUser.role : "ADMIN";
  const actorLabel = `${displayName} (${username})`;

  const backupFolder = getOrCreateBackupFolder();
  const createdFiles = [];

  const mainFile = DriveApp.getFileById(ss.getId());
  const mainCopy = mainFile.makeCopy(`SRTD_Main_Backup_${stamp}`, backupFolder);
  createdFiles.push({
    type: "main",
    name: mainCopy.getName(),
    id: mainCopy.getId(),
    url: mainCopy.getUrl()
  });

  const tSs = getTraineesSpreadsheet(false);
  if (tSs) {
    try {
      const tFile = DriveApp.getFileById(tSs.getId());
      const tCopy = tFile.makeCopy(`SRTD_Trainees_Backup_${stamp}`, backupFolder);
      createdFiles.push({
        type: "trainees",
        name: tCopy.getName(),
        id: tCopy.getId(),
        url: tCopy.getUrl()
      });
    } catch (err) {}
  }

  const prunedFiles = pruneOldBackupFiles(backupFolder, BACKUP_RETENTION_SETS);
  const meta = {
    lastBackupAt: nowStr,
    lastBackupBy: actorLabel,
    mode: mode,
    folderUrl: backupFolder.getUrl(),
    files: createdFiles
  };

  try {
    PropertiesService.getScriptProperties().setProperty(BACKUP_META_PROP_KEY, JSON.stringify(meta));
  } catch (e) {}

  appendAuditLogs(ss, [{
    timestamp: nowStr,
    username: username,
    displayName: displayName,
    role: role,
    action: "SYSTEM_BACKUP",
    projectId: "SYSTEM",
    mainCategory: "ระบบกลาง",
    subCategory: "สำรองข้อมูล Google Sheet",
    changedFields: `สำรองข้อมูล (${mode === "AUTO_WEEKLY" ? "อัตโนมัติรายสัปดาห์" : "กดด้วยตนเอง"}): ${createdFiles.map(f => f.name).join(', ')}${prunedFiles > 0 ? ` | ลบชุดเก่าเกิน ${BACKUP_RETENTION_SETS} ชุดออก ${prunedFiles} ไฟล์` : ''}`
  }]);
  SpreadsheetApp.flush();

  return {
    status: 'success',
    message: `สำรองฐานข้อมูลเรียบร้อยแล้ว (${createdFiles.length} ไฟล์ ลงโฟลเดอร์ ${BACKUP_FOLDER_NAME})`,
    backup: meta,
    prunedFiles: prunedFiles
  };
}

function escapeCsvCell(val) {
  const s = String(val === null || val === undefined ? "" : val);
  return `"${s.replace(/"/g, '""')}"`;
}

function archiveAuditLogsCore(ss, actorUser, keepLatest = AUDIT_KEEP_LATEST_DEFAULT) {
  const auditSheet = ensureAuditSheet(ss);
  const values = auditSheet.getDataRange().getValues();
  const totalDataRows = Math.max(values.length - 1, 0);
  const safeKeep = Math.max(parseInt(keepLatest, 10) || AUDIT_KEEP_LATEST_DEFAULT, 100);

  if (totalDataRows <= safeKeep) {
    return {
      status: 'success',
      archivedRows: 0,
      remainingRows: totalDataRows,
      message: `จำนวนประวัติปัจจุบัน (${totalDataRows.toLocaleString()} แถว) ยังไม่เกินเกณฑ์ ${safeKeep.toLocaleString()} แถว`
    };
  }

  const tz = Session.getScriptTimeZone();
  const now = new Date();
  const nowStr = Utilities.formatDate(now, tz, "yyyy-MM-dd HH:mm:ss");
  const stamp = Utilities.formatDate(now, tz, "yyyyMMdd_HHmmss");
  const username = actorUser ? actorUser.username : "system";
  const displayName = actorUser ? actorUser.displayName : "System Archive";
  const role = actorUser ? actorUser.role : "ADMIN";

  const headers = values[0];
  const dataRows = values.slice(1);
  const splitIdx = dataRows.length - safeKeep;
  const rowsToArchive = dataRows.slice(0, splitIdx);
  const rowsToKeep = dataRows.slice(splitIdx);

  const csvLines = [headers.map(escapeCsvCell).join(",")];
  rowsToArchive.forEach(row => {
    const formatted = row.map((cell, idx) => {
      if (idx === 0 && cell instanceof Date) {
        return escapeCsvCell(Utilities.formatDate(cell, tz, "yyyy-MM-dd HH:mm:ss"));
      }
      return escapeCsvCell(cell);
    });
    csvLines.push(formatted.join(","));
  });

  const backupFolder = getOrCreateBackupFolder();
  const fileName = `SRTD_Audit_Archive_${stamp}.csv`;
  const csvFile = backupFolder.createFile(Utilities.newBlob("\uFEFF" + csvLines.join("\r\n"), "text/csv;charset=utf-8", fileName));

  const newRows = [headers].concat(rowsToKeep);
  auditSheet.clearContents();
  auditSheet.getRange(1, 1, newRows.length, headers.length).setValues(newRows);

  appendAuditLogs(ss, [{
    timestamp: nowStr,
    username: username,
    displayName: displayName,
    role: role,
    action: "AUDIT_ARCHIVE",
    projectId: "SYSTEM",
    mainCategory: "ระบบกลาง",
    subCategory: "เก็บถาวร Audit Log",
    changedFields: `ย้ายประวัติเก่า ${rowsToArchive.length.toLocaleString()} แถว ไปเก็บถาวรที่ ${fileName} (${csvFile.getUrl()}) คงเหลือล่าสุด ${rowsToKeep.length.toLocaleString()} แถว`
  }]);
  SpreadsheetApp.flush();

  return {
    status: 'success',
    archivedRows: rowsToArchive.length,
    remainingRows: rowsToKeep.length + 1,
    archiveFile: { name: fileName, id: csvFile.getId(), url: csvFile.getUrl() },
    message: `เก็บถาวร Audit Log เก่า ${rowsToArchive.length.toLocaleString()} แถว ลงไฟล์ ${fileName} เรียบร้อยแล้ว`
  };
}

function getWeeklyBackupTriggerStatus() {
  try {
    const triggers = ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction && t.getHandlerFunction() === "runScheduledWeeklyBackup");
    return {
      supported: true,
      enabled: triggers.length > 0,
      triggerCount: triggers.length
    };
  } catch (e) {
    return {
      supported: false,
      enabled: false,
      triggerCount: 0,
      error: e.toString()
    };
  }
}

function installWeeklyBackupTrigger() {
  const existing = ScriptApp.getProjectTriggers();
  existing.forEach(t => {
    if (t.getHandlerFunction && t.getHandlerFunction() === "runScheduledWeeklyBackup") {
      ScriptApp.deleteTrigger(t);
    }
  });
  ScriptApp.newTrigger("runScheduledWeeklyBackup")
    .timeBased()
    .everyWeeks(1)
    .onWeekDay(ScriptApp.WeekDay.SUNDAY)
    .atHour(2)
    .create();
  return getWeeklyBackupTriggerStatus();
}

function removeWeeklyBackupTrigger() {
  const existing = ScriptApp.getProjectTriggers();
  existing.forEach(t => {
    if (t.getHandlerFunction && t.getHandlerFunction() === "runScheduledWeeklyBackup") {
      ScriptApp.deleteTrigger(t);
    }
  });
  return getWeeklyBackupTriggerStatus();
}

function runScheduledWeeklyBackup() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  return withWriteLock(() => {
    const cronActor = { username: "system_cron", displayName: "Auto Backup", role: "ADMIN" };
    const backupRes = runSpreadsheetBackupCore(ss, cronActor, "AUTO_WEEKLY");
    const sessRes = pruneAllExpiredSessionsCore(ss);
    const auditSheet = ss.getSheetByName(AUDIT_SHEET_NAME);
    const auditRows = auditSheet ? Math.max(auditSheet.getLastRow() - 1, 0) : 0;
    let archiveRes = null;
    if (auditRows > AUDIT_ARCHIVE_THRESHOLD) {
      archiveRes = archiveAuditLogsCore(ss, cronActor, AUDIT_KEEP_LATEST_DEFAULT);
    }
    return { status: 'success', backup: backupRes, sessions: sessRes, auditArchive: archiveRes };
  });
}

function getSystemOpsStatusCore(ss) {
  const dataSheet = ss.getSheetByName(SHEET_NAME) || ss.getSheets()[0];
  const deletedSheet = ss.getSheetByName(DELETED_SHEET_NAME);
  const usersSheet = ss.getSheetByName(USERS_SHEET_NAME);
  const auditSheet = ss.getSheetByName(AUDIT_SHEET_NAME);
  const sessionsSummary = getSessionsHealthSummary(ss);
  const tSs = getTraineesSpreadsheet(false);

  let lastBackup = null;
  try {
    const rawMeta = PropertiesService.getScriptProperties().getProperty(BACKUP_META_PROP_KEY);
    if (rawMeta) lastBackup = JSON.parse(rawMeta);
  } catch (e) {}

  let folderUrl = lastBackup && lastBackup.folderUrl ? lastBackup.folderUrl : "";
  let recentBackups = [];
  try {
    const parentFolder = DriveApp.getFolderById(FOLDER_ID);
    const iter = parentFolder.getFoldersByName(BACKUP_FOLDER_NAME);
    if (iter.hasNext()) {
      const bFolder = iter.next();
      folderUrl = bFolder.getUrl();
      recentBackups = listBackupFilesInFolder(bFolder, 10);
    }
  } catch (e) {}

  return {
    status: 'success',
    counts: {
      dataRows: dataSheet ? Math.max(dataSheet.getLastRow() - 1, 0) : 0,
      deletedRows: deletedSheet ? Math.max(deletedSheet.getLastRow() - 1, 0) : 0,
      usersRows: usersSheet ? Math.max(usersSheet.getLastRow() - 1, 0) : 0,
      auditRows: auditSheet ? Math.max(auditSheet.getLastRow() - 1, 0) : 0,
      auditArchiveThreshold: AUDIT_ARCHIVE_THRESHOLD,
      sessionsActive: sessionsSummary.active,
      sessionsExpired: sessionsSummary.expired,
      traineesLinked: Boolean(tSs)
    },
    lastBackup: lastBackup,
    backupFolderUrl: folderUrl,
    recentBackups: recentBackups,
    weeklyTrigger: getWeeklyBackupTriggerStatus()
  };
}

function withWriteLock(fn) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(28000)) {
    return createJsonResponse({
      status: 'locked',
      message: 'ระบบกำลังประมวลผลข้อมูลของเจ้าหน้าที่ท่านอื่นอยู่ กรุณารอสักครู่แล้วลองใหม่'
    });
  }
  try {
    return fn();
  } finally {
    lock.releaseLock();
  }
}

function doPost(e) {
  try {
    if (!e || !e.postData || !e.postData.contents) {
      return createJsonResponse({ status: 'error', message: 'ไม่พบข้อมูลที่ส่งมา (Empty Payload)' });
    }

    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const payload = JSON.parse(e.postData.contents);
    const action = (!Array.isArray(payload) && payload && payload.action) ? String(payload.action).trim() : "saveProjects";

    // 1. เข้าสู่ระบบ (Rate-Limiting + ล็อกเฉพาะช่วงอัปเดต Last_Login + สร้าง Session + Audit Log)
    if (action === "login") {
      const username = String(payload.username || "").trim().toLowerCase();
      const password = String(payload.password || "");
      if (!username || !password) {
        return createJsonResponse({ status: 'error', message: 'กรุณากรอกชื่อผู้ใช้และรหัสผ่าน' });
      }
      const rateState = getLoginRateState(username);
      if (rateState.lockedUntil && rateState.lockedUntil > Date.now()) {
        const waitMin = Math.max(1, Math.ceil((rateState.lockedUntil - Date.now()) / 60000));
        return createJsonResponse({
          status: 'rate_limited',
          retryAfterMinutes: waitMin,
          message: `พยายามเข้าสู่ระบบผิดหลายครั้ง บัญชี "${username}" ถูกล็อกชั่วคราว กรุณารอ ${waitMin} นาทีแล้วลองใหม่`
        });
      }
      return withWriteLock(() => {
        const user = findUserByUsername(ss, username);
        if (!user || hashPassword(password, user.salt) !== user.passwordHash) {
          const failRes = recordLoginFailure(username);
          if (failRes.justLocked) {
            appendAuditLogs(ss, [{
              username: username,
              displayName: user ? user.displayName : username,
              role: user ? user.role : "UNKNOWN",
              action: "LOGIN_LOCKED",
              projectId: "SYSTEM",
              mainCategory: "ระบบความปลอดภัย",
              subCategory: "Login Rate-Limit",
              changedFields: `กรอกรหัสผ่านผิดครบ ${LOGIN_MAX_FAILS} ครั้ง ล็อกชั่วคราว ${Math.round(LOGIN_LOCK_TTL_SEC / 60)} นาที`
            }]);
            SpreadsheetApp.flush();
            return createJsonResponse({
              status: 'rate_limited',
              retryAfterMinutes: Math.round(LOGIN_LOCK_TTL_SEC / 60),
              message: `กรอกรหัสผ่านผิดครบ ${LOGIN_MAX_FAILS} ครั้ง ระบบล็อกชั่วคราว ${Math.round(LOGIN_LOCK_TTL_SEC / 60)} นาที`
            });
          }
          const remain = Math.max(LOGIN_MAX_FAILS - failRes.count, 0);
          return createJsonResponse({
            status: 'unauthorized',
            message: remain > 0 && remain <= 2
              ? `ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง (เหลือโอกาสอีก ${remain} ครั้ง)`
              : 'ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง'
          });
        }
        if (!user.active) {
          return createJsonResponse({ status: 'forbidden', message: 'บัญชีนี้ถูกระงับการใช้งาน กรุณาติดต่อผู้ดูแลระบบ' });
        }
        clearLoginFailure(username);
        const tz = Session.getScriptTimeZone();
        const nowStr = Utilities.formatDate(new Date(), tz, "yyyy-MM-dd HH:mm:ss");
        const usersSheet = ensureUsersSheet(ss);
        const userHeaders = usersSheet.getRange(1, 1, 1, usersSheet.getLastColumn()).getValues()[0].map(h => String(h || "").trim());
        const lastLoginCol = userHeaders.indexOf("Last_Login") + 1;
        if (lastLoginCol > 0) {
          usersSheet.getRange(user.rowIndex, lastLoginCol).setValue(nowStr);
        }
        user.lastLogin = nowStr;
        const rememberMe = payload.rememberMe !== false;
        const sess = createSessionToken(ss, user.username, rememberMe);
        appendAuditLogs(ss, [{
          username: user.username,
          displayName: user.displayName,
          role: user.role,
          action: "LOGIN",
          projectId: "-",
          mainCategory: "-",
          subCategory: "-",
          changedFields: rememberMe ? "เข้าสู่ระบบสำเร็จ (จดจำ 90 วัน)" : "เข้าสู่ระบบสำเร็จ (12 ชม.)"
        }]);
        SpreadsheetApp.flush();
        return createJsonResponse({
          status: 'success',
          token: sess.token,
          expiresAt: sess.expiresAt,
          rememberMe: sess.rememberMe,
          user: sanitizeUserForClient(user)
        });
      });
    }

    // 2. ตรวจสอบ Session ปัจจุบัน (Read-Only ยกเว้นต่ออายุอัตโนมัติเมื่อเหลือ < 60 วัน)
    if (action === "verifySession") {
      const user = verifyToken(ss, payload.token, true);
      if (!user) {
        return createJsonResponse({ status: 'unauthorized', message: 'เซสชันหมดอายุหรือถูกยกเลิก กรุณาเข้าสู่ระบบใหม่' });
      }
      return createJsonResponse({ status: 'success', user: sanitizeUserForClient(user) });
    }

    // 3. ออกจากระบบ
    if (action === "logout") {
      return withWriteLock(() => {
        const user = verifyToken(ss, payload.token);
        deleteSessionToken(ss, payload.token);
        if (user) {
          appendAuditLogs(ss, [{
            username: user.username,
            displayName: user.displayName,
            role: user.role,
            action: "LOGOUT",
            projectId: "-",
            mainCategory: "-",
            subCategory: "-",
            changedFields: "ออกจากระบบ"
          }]);
        }
        SpreadsheetApp.flush();
        return createJsonResponse({ status: 'success', message: 'ออกจากระบบเรียบร้อยแล้ว' });
      });
    }

    // 4. เปลี่ยนรหัสผ่านตัวเอง
    if (action === "changePassword") {
      const oldPassword = String(payload.oldPassword || "");
      const newPassword = String(payload.newPassword || "");
      if (newPassword.length < 6) {
        return createJsonResponse({ status: 'error', message: 'รหัสผ่านใหม่ต้องมีความยาวอย่างน้อย 6 ตัวอักษร' });
      }
      return withWriteLock(() => {
        const user = verifyToken(ss, payload.token);
        if (!user) {
          return createJsonResponse({ status: 'unauthorized', message: 'กรุณาเข้าสู่ระบบใหม่อีกครั้ง' });
        }
        if (hashPassword(oldPassword, user.salt) !== user.passwordHash) {
          return createJsonResponse({ status: 'error', message: 'รหัสผ่านเดิมไม่ถูกต้อง' });
        }
        const newSalt = Utilities.getUuid();
        const newHash = hashPassword(newPassword, newSalt);
        const usersSheet = ensureUsersSheet(ss);
        const userHeaders = usersSheet.getRange(1, 1, 1, usersSheet.getLastColumn()).getValues()[0].map(h => String(h || "").trim());
        const hashCol = userHeaders.indexOf("Password_Hash") + 1;
        const saltCol = userHeaders.indexOf("Salt") + 1;
        if (hashCol > 0) usersSheet.getRange(user.rowIndex, hashCol).setValue(newHash);
        if (saltCol > 0) usersSheet.getRange(user.rowIndex, saltCol).setValue(newSalt);
        revokeUserSessions(ss, user.username, payload.token);
        appendAuditLogs(ss, [{
          username: user.username,
          displayName: user.displayName,
          role: user.role,
          action: "PASSWORD_CHANGE",
          projectId: "-",
          mainCategory: "-",
          subCategory: "-",
          changedFields: "ผู้ใช้เปลี่ยนรหัสผ่านด้วยตนเอง"
        }]);
        SpreadsheetApp.flush();
        return createJsonResponse({ status: 'success', message: 'เปลี่ยนรหัสผ่านเรียบร้อยแล้ว' });
      });
    }

    // 5. ดึงรายชื่อผู้ใช้ทั้งหมด (เฉพาะ ADMIN — Read-Only ไม่ต้องรอคิว Lock)
    if (action === "listUsers") {
      const user = verifyToken(ss, payload.token);
      if (!user) {
        return createJsonResponse({ status: 'unauthorized', message: 'กรุณาเข้าสู่ระบบใหม่อีกครั้ง' });
      }
      if (user.role !== "ADMIN") {
        return createJsonResponse({ status: 'forbidden', message: 'เฉพาะผู้ดูแลระบบ (ADMIN) เท่านั้นที่เข้าถึงข้อมูลนี้ได้' });
      }
      const users = getAllUsersRaw(ss).map(sanitizeUserForClient);
      return createJsonResponse({ status: 'success', users: users });
    }

    // 6. สร้างหรือแก้ไขผู้ใช้ (เฉพาะ ADMIN)
    if (action === "saveUser") {
      const uData = payload.userData || {};
      const isNew = Boolean(payload.isNew);
      const username = String(uData.username || "").trim().toLowerCase();
      const displayName = String(uData.displayName || "").trim();
      const roleUpper = String(uData.role || "STAFF").trim().toUpperCase();
      const role = roleUpper === "ADMIN" ? "ADMIN" : (roleUpper === "EXECUTIVE" ? "EXECUTIVE" : "STAFF");
      const allowSat = (role === "ADMIN" || role === "EXECUTIVE") ? true : Boolean(uData.allowSat);
      const allowedAssocs = (role === "ADMIN" || role === "EXECUTIVE") ? "ALL" : JSON.stringify(parseAllowedAssociations(uData.allowedAssociations));
      const active = uData.active !== undefined ? Boolean(uData.active) : true;
      const rawPassword = String(uData.password || "");

      if (!/^[a-z0-9_.-]{3,32}$/.test(username)) {
        return createJsonResponse({ status: 'error', message: 'Username ต้องเป็นภาษาอังกฤษตัวเล็ก ตัวเลข หรือ _ . - ความยาว 3–32 ตัวอักษร' });
      }
      if (!displayName) {
        return createJsonResponse({ status: 'error', message: 'กรุณาระบุชื่อ-สกุลที่แสดงในระบบ' });
      }

      return withWriteLock(() => {
        const actor = verifyToken(ss, payload.token);
        if (!actor) {
          return createJsonResponse({ status: 'unauthorized', message: 'กรุณาเข้าสู่ระบบใหม่อีกครั้ง' });
        }
        if (actor.role !== "ADMIN") {
          return createJsonResponse({ status: 'forbidden', message: 'เฉพาะผู้ดูแลระบบ (ADMIN) เท่านั้นที่จัดการผู้ใช้ได้' });
        }

        const usersSheet = ensureUsersSheet(ss);
        const existing = findUserByUsername(ss, username);
        const tz = Session.getScriptTimeZone();
        const nowStr = Utilities.formatDate(new Date(), tz, "yyyy-MM-dd HH:mm:ss");

        if (isNew) {
          if (existing) {
            return createJsonResponse({ status: 'error', message: `มีชื่อผู้ใช้ "${username}" อยู่ในระบบแล้ว` });
          }
          if (rawPassword.length < 6) {
            return createJsonResponse({ status: 'error', message: 'รหัสผ่านเริ่มต้นต้องมีความยาวอย่างน้อย 6 ตัวอักษร' });
          }
          const salt = Utilities.getUuid();
          const hash = hashPassword(rawPassword, salt);
          usersSheet.appendRow([
            username, hash, salt, displayName, role,
            allowSat, allowedAssocs, active, nowStr, ""
          ]);
          appendAuditLogs(ss, [{
            username: actor.username,
            displayName: actor.displayName,
            role: actor.role,
            action: "USER_CREATE",
            projectId: username,
            mainCategory: "-",
            subCategory: "-",
            changedFields: `สร้างผู้ใช้ ${displayName} (${username}) บทบาท ${role}`
          }]);
          SpreadsheetApp.flush();
          return createJsonResponse({ status: 'success', message: `สร้างผู้ใช้ "${username}" เรียบร้อยแล้ว` });
        } else {
          if (!existing) {
            return createJsonResponse({ status: 'error', message: `ไม่พบบัญชี "${username}" ในระบบ` });
          }
          // ป้องกันการปิดสิทธิ์ Admin คนสุดท้าย
          if (existing.role === "ADMIN" && existing.active && (!active || role !== "ADMIN")) {
            const activeAdmins = getAllUsersRaw(ss).filter(u => u.role === "ADMIN" && u.active);
            if (activeAdmins.length <= 1) {
              return createJsonResponse({ status: 'error', message: 'ไม่สามารถปิดใช้งานหรือลดสิทธิ์ ADMIN ที่ใช้งานอยู่คนสุดท้ายได้' });
            }
          }
          let nextHash = existing.passwordHash;
          let nextSalt = existing.salt;
          let pwdResetNote = "";
          if (rawPassword !== "") {
            if (rawPassword.length < 6) {
              return createJsonResponse({ status: 'error', message: 'รหัสผ่านใหม่ต้องมีความยาวอย่างน้อย 6 ตัวอักษร' });
            }
            nextSalt = Utilities.getUuid();
            nextHash = hashPassword(rawPassword, nextSalt);
            pwdResetNote = " (รีเซ็ตรหัสผ่านใหม่)";
          }

          const updatedRow = [
            username, nextHash, nextSalt, displayName, role,
            allowSat, allowedAssocs, active, existing.createdAt || nowStr, existing.lastLogin || ""
          ];
          usersSheet.getRange(existing.rowIndex, 1, 1, USERS_HEADERS.length).setValues([updatedRow]);

          if (!active || rawPassword !== "" || role !== existing.role) {
            revokeUserSessions(ss, username, username === actor.username ? payload.token : "");
          }

          appendAuditLogs(ss, [{
            username: actor.username,
            displayName: actor.displayName,
            role: actor.role,
            action: "USER_UPDATE",
            projectId: username,
            mainCategory: "-",
            subCategory: "-",
            changedFields: `อัปเดตผู้ใช้ ${displayName} (${username}) บทบาท ${role} สถานะ ${active ? 'เปิดใช้งาน' : 'ระงับ'}${pwdResetNote}`
          }]);
          SpreadsheetApp.flush();
          return createJsonResponse({ status: 'success', message: `อัปเดตข้อมูลผู้ใช้ "${username}" เรียบร้อยแล้ว` });
        }
      });
    }

    // 7. ดึงประวัติการแก้ไข (Read-Only — ไม่ต้องรอคิว Lock)
    if (action === "getAuditLogs") {
      const user = verifyToken(ss, payload.token);
      if (!user) {
        return createJsonResponse({ status: 'unauthorized', message: 'กรุณาเข้าสู่ระบบใหม่อีกครั้ง' });
      }
      const auditSheet = ensureAuditSheet(ss);
      const values = auditSheet.getDataRange().getValues();
      if (values.length <= 1) {
        return createJsonResponse({ status: 'success', logs: [] });
      }
      const tz = Session.getScriptTimeZone();
      const limit = Math.min(Math.max(parseInt(payload.limit, 10) || 300, 1), 1000);
      const logs = [];
      for (let r = values.length - 1; r >= 1; r--) {
        const row = values[r];
        let ts = row[0];
        if (ts instanceof Date) {
          ts = Utilities.formatDate(ts, tz, "yyyy-MM-dd HH:mm:ss");
        }
        const entry = {
          timestamp: String(ts || ""),
          username: String(row[1] || ""),
          displayName: String(row[2] || ""),
          role: String(row[3] || ""),
          action: String(row[4] || ""),
          projectId: String(row[5] || ""),
          mainCategory: String(row[6] || ""),
          subCategory: String(row[7] || ""),
          changedFields: String(row[8] || "")
        };

        if (user.role === "ADMIN" || user.role === "EXECUTIVE") {
          logs.push(entry);
        } else {
          const isProjectScope = canUserAccessScope(user, entry.mainCategory, entry.subCategory);
          const isOwnAuth = entry.username === user.username && (entry.action === "LOGIN" || entry.action === "LOGOUT" || entry.action === "PASSWORD_CHANGE");
          if (isProjectScope || isOwnAuth) {
            logs.push(entry);
          }
        }
        if (logs.length >= limit) break;
      }
      return createJsonResponse({ status: 'success', logs: logs });
    }

    // 7.5 ลบรายการโครงการ (deleteProject — สำรองทั้งแถวไว้ใน Deleted_Projects ก่อนลบจริง)
    if (action === "deleteProject") {
      const user = verifyToken(ss, payload && payload.token);
      if (!user) {
        return createJsonResponse({ status: 'unauthorized', message: 'กรุณาเข้าสู่ระบบก่อนลบข้อมูล' });
      }
      if (user.role === "EXECUTIVE") {
        return createJsonResponse({ status: 'forbidden', message: 'บัญชีผู้บริหาร (EXECUTIVE) ดูรายงานอย่างเดียว ไม่สามารถลบข้อมูลได้' });
      }
      const projectId = String((payload && payload.projectId) || "").trim();
      if (!projectId) {
        return createJsonResponse({ status: 'error', message: 'ไม่พบรหัสโครงการที่ต้องการลบ' });
      }
      const reason = sanitizeText((payload && payload.reason) || "").trim() || "ไม่ระบุเหตุผล";

      return withWriteLock(() => {
        const sheet = ss.getSheetByName(SHEET_NAME) || ss.getSheets()[0];
        const values = sheet.getDataRange().getValues();
        if (values.length <= 1) {
          return createJsonResponse({ status: 'error', message: `ไม่พบโครงการ "${projectId}" ในระบบ` });
        }
        const headers = values[0].map(h => String(h || "").trim());
        let matchIdx = -1;
        for (let i = 1; i < values.length; i++) {
          if (String(values[i][0] || "").trim() === projectId) {
            matchIdx = i;
            break;
          }
        }
        if (matchIdx === -1) {
          return createJsonResponse({ status: 'error', message: `ไม่พบโครงการ "${projectId}" ในระบบ (อาจถูกลบหรือเปลี่ยนรหัสไปแล้ว)` });
        }

        const rowObj = {};
        headers.forEach((h, idx) => {
          rowObj[h] = values[matchIdx][idx];
        });
        const oldMain = String(rowObj["Main_Category"] || "").trim();
        const oldSub = String(rowObj["Sub_Category"] || "").trim();

        if (!canUserAccessScope(user, oldMain, oldSub)) {
          return createJsonResponse({
            status: 'forbidden',
            message: `คุณไม่มีสิทธิ์ลบข้อมูลของ ${oldSub || oldMain || 'หน่วยงานนี้'}`
          });
        }

        const tz = Session.getScriptTimeZone();
        const nowStr = Utilities.formatDate(new Date(), tz, "yyyy-MM-dd HH:mm:ss");
        const actorLabel = `${user.displayName} (${user.username})`;
        const deletedInfo = ensureDeletedSheet(ss, headers);
        const backupRow = deletedInfo.headers.map(h => {
          if (h === "Deleted_At") return nowStr;
          if (h === "Deleted_By") return actorLabel;
          if (h === "Delete_Reason") return reason;
          return Object.prototype.hasOwnProperty.call(rowObj, h) ? rowObj[h] : "";
        });
        deletedInfo.sheet.appendRow(backupRow);
        sheet.deleteRow(matchIdx + 1);

        let deletedTraineesCount = 0;
        try { deletedTraineesCount = cascadeDeleteProjectTrainees(projectId, actorLabel, reason); } catch (err) {}

        appendAuditLogs(ss, [{
          timestamp: nowStr,
          username: user.username,
          displayName: user.displayName,
          role: user.role,
          action: "DELETE",
          projectId: projectId,
          mainCategory: oldMain,
          subCategory: oldSub,
          changedFields: `ลบรายการโครงการ (${oldSub || oldMain || '-'}, งบอนุมัติ ${toSafeNumber(rowObj["Approved_Budget"]).toLocaleString()} บาท) | เหตุผล: ${reason} [สำรองไว้ในชีต ${DELETED_SHEET_NAME}]${deletedTraineesCount > 0 ? ` + สำรองรายชื่อผู้ผ่านอบรม ${deletedTraineesCount} คน` : ''}`
        }]);
        SpreadsheetApp.flush();
        invalidateDataCache();

        return createJsonResponse({
          status: 'success',
          message: `ลบรายการ "${projectId}" เรียบร้อยแล้ว (สำรองข้อมูลไว้ในชีต ${DELETED_SHEET_NAME})`,
          deletedId: projectId
        });
      });
    }

    // 7.6 ดึงรายการในถังขยะ (listDeletedProjects — Read-Only ไม่ต้องรอคิว Lock)
    if (action === "listDeletedProjects") {
      const user = verifyToken(ss, payload && payload.token);
      if (!user) {
        return createJsonResponse({ status: 'unauthorized', message: 'กรุณาเข้าสู่ระบบก่อนดูข้อมูลถังขยะ' });
      }
      if (user.role === "EXECUTIVE") {
        return createJsonResponse({ status: 'forbidden', message: 'บัญชีผู้บริหาร (EXECUTIVE) ไม่มีสิทธิ์ใช้งานถังขยะกู้คืนรายการ' });
      }
      const deletedSheet = ss.getSheetByName(DELETED_SHEET_NAME);
      if (!deletedSheet || deletedSheet.getLastRow() <= 1) {
        return createJsonResponse({ status: 'success', items: [] });
      }
      const values = deletedSheet.getDataRange().getValues();
      const headers = values[0].map(h => String(h || "").trim());
      const tz = Session.getScriptTimeZone();
      const list = [];
      for (let r = values.length - 1; r >= 1; r--) {
        const obj = {};
        headers.forEach((h, idx) => {
          if (!h) return;
          let val = values[r][idx];
          if (val instanceof Date) {
            const fmt = (h === "Deleted_At" || h === "Last_Updated") ? "yyyy-MM-dd HH:mm:ss" : "yyyy-MM-dd";
            val = Utilities.formatDate(val, tz, fmt);
          }
          obj[h] = (val === null || val === undefined) ? "" : val;
        });
        if (!String(obj.ID || "").trim()) continue;
        if (user.role === "ADMIN" || canUserAccessScope(user, obj.Main_Category, obj.Sub_Category)) {
          list.push(obj);
        }
        if (list.length >= 200) break;
      }
      return createJsonResponse({ status: 'success', items: list });
    }

    // 7.7 กู้คืนรายการจากถังขยะ (restoreDeletedProject)
    if (action === "restoreDeletedProject") {
      const user = verifyToken(ss, payload && payload.token);
      if (!user) {
        return createJsonResponse({ status: 'unauthorized', message: 'กรุณาเข้าสู่ระบบก่อนกู้คืนรายการ' });
      }
      if (user.role === "EXECUTIVE") {
        return createJsonResponse({ status: 'forbidden', message: 'บัญชีผู้บริหาร (EXECUTIVE) ไม่มีสิทธิ์กู้คืนรายการ' });
      }
      const projectId = String((payload && payload.projectId) || "").trim();
      const deletedAt = String((payload && payload.deletedAt) || "").trim();
      if (!projectId) {
        return createJsonResponse({ status: 'error', message: 'ไม่พบรหัสโครงการที่ต้องการกู้คืน' });
      }

      return withWriteLock(() => {
        const deletedSheet = ss.getSheetByName(DELETED_SHEET_NAME);
        if (!deletedSheet || deletedSheet.getLastRow() <= 1) {
          return createJsonResponse({ status: 'error', message: `ไม่พบรายการ "${projectId}" ในถังขยะ` });
        }
        const delValues = deletedSheet.getDataRange().getValues();
        const delHeaders = delValues[0].map(h => String(h || "").trim());
        const idColIdx = delHeaders.indexOf("ID");
        const delAtColIdx = delHeaders.indexOf("Deleted_At");
        if (idColIdx === -1) {
          return createJsonResponse({ status: 'error', message: 'โครงสร้างชีตถังขยะไม่สมบูรณ์' });
        }

        const tz = Session.getScriptTimeZone();
        let matchRowIdx = -1;
        let fallbackRowIdx = -1;
        for (let r = delValues.length - 1; r >= 1; r--) {
          const rowId = String(delValues[r][idColIdx] || "").trim();
          if (rowId === projectId) {
            if (fallbackRowIdx === -1) fallbackRowIdx = r;
            if (!deletedAt) {
              matchRowIdx = r;
              break;
            }
            let rowDelAt = delValues[r][delAtColIdx];
            if (rowDelAt instanceof Date) {
              rowDelAt = Utilities.formatDate(rowDelAt, tz, "yyyy-MM-dd HH:mm:ss");
            }
            if (String(rowDelAt || "").trim() === deletedAt) {
              matchRowIdx = r;
              break;
            }
          }
        }
        if (matchRowIdx === -1) matchRowIdx = fallbackRowIdx;
        if (matchRowIdx === -1) {
          return createJsonResponse({ status: 'error', message: `ไม่พบรายการ "${projectId}" ในถังขยะ (อาจถูกกู้คืนไปแล้ว)` });
        }

        const rowObj = {};
        delHeaders.forEach((h, idx) => {
          if (!h) return;
          let val = delValues[matchRowIdx][idx];
          if (val instanceof Date) {
            const fmt = (h === "Deleted_At" || h === "Last_Updated") ? "yyyy-MM-dd HH:mm:ss" : "yyyy-MM-dd";
            val = Utilities.formatDate(val, tz, fmt);
          }
          rowObj[h] = (val === null || val === undefined) ? "" : val;
        });

        const oldMain = String(rowObj["Main_Category"] || "").trim();
        const oldSub = String(rowObj["Sub_Category"] || "").trim();
        if (!canUserAccessScope(user, oldMain, oldSub)) {
          return createJsonResponse({
            status: 'forbidden',
            message: `คุณไม่มีสิทธิ์กู้คืนรายการของ ${oldSub || oldMain || 'หน่วยงานนี้'}`
          });
        }

        const dataSheet = ss.getSheetByName(SHEET_NAME) || ss.getSheets()[0];
        let dataValues = dataSheet.getDataRange().getValues();
        let dataHeaders = dataValues.length > 0 ? dataValues[0].map(h => String(h || "").trim()) : [];
        if (dataHeaders.length === 0 || dataHeaders[0] === "") {
          dataSheet.clear();
          dataSheet.getRange(1, 1, 1, REQUIRED_HEADERS.length).setValues([REQUIRED_HEADERS]);
          dataHeaders = REQUIRED_HEADERS.slice();
          dataValues = [dataHeaders];
        } else {
          const missingHeaders = REQUIRED_HEADERS.filter(h => dataHeaders.indexOf(h) === -1);
          if (missingHeaders.length > 0) {
            dataSheet.getRange(1, dataHeaders.length + 1, 1, missingHeaders.length).setValues([missingHeaders]);
            dataHeaders = dataHeaders.concat(missingHeaders);
          }
        }

        for (let i = 1; i < dataValues.length; i++) {
          if (String(dataValues[i][0] || "").trim() === projectId) {
            return createJsonResponse({
              status: 'error',
              message: `ไม่สามารถกู้คืนได้ เนื่องจากรหัส "${projectId}" มีอยู่ในตารางโครงการหลักแล้ว`
            });
          }
        }

        const nowStr = Utilities.formatDate(new Date(), tz, "yyyy-MM-dd HH:mm:ss");
        const actorLabel = `${user.displayName} (${user.username})`;
        const restoredObj = {};
        const restoredRow = dataHeaders.map(h => {
          let cellVal = "";
          if (h === "Last_Updated") cellVal = nowStr;
          else if (h === "Updated_By") cellVal = actorLabel;
          else cellVal = Object.prototype.hasOwnProperty.call(rowObj, h) ? rowObj[h] : "";
          restoredObj[h] = cellVal;
          return cellVal;
        });

        dataSheet.appendRow(restoredRow);
        deletedSheet.deleteRow(matchRowIdx + 1);

        let restoredTraineesCount = 0;
        try { restoredTraineesCount = cascadeRestoreProjectTrainees(projectId); } catch (err) {}

        appendAuditLogs(ss, [{
          timestamp: nowStr,
          username: user.username,
          displayName: user.displayName,
          role: user.role,
          action: "RESTORE",
          projectId: projectId,
          mainCategory: oldMain,
          subCategory: oldSub,
          changedFields: `กู้คืนโครงการจากถังขยะ (เคยลบเมื่อ ${rowObj["Deleted_At"] || '-'})${restoredTraineesCount > 0 ? ` + กู้คืนรายชื่อผู้ผ่านอบรม ${restoredTraineesCount} คน` : ''}`
        }]);

        SpreadsheetApp.flush();
        invalidateDataCache();

        return createJsonResponse({
          status: 'success',
          message: `กู้คืนโครงการ "${projectId}"${restoredTraineesCount > 0 ? ` พร้อมรายชื่อผู้ผ่านอบรม ${restoredTraineesCount} คน` : ''} กลับเข้าสู่ตารางหลักเรียบร้อยแล้ว`,
          restoredItem: restoredObj
        });
      });
    }

    // 7.8 ดึงยอดจำนวนรายชื่อผู้ผ่านการอบรมต่อโครงการ (getTraineeCounts — Read-Only + แคช 60 วินาที)
    if (action === "getTraineeCounts") {
      const user = verifyToken(ss, payload && payload.token);
      if (!user) {
        return createJsonResponse({ status: 'unauthorized', message: 'กรุณาเข้าสู่ระบบก่อนดูข้อมูลรายชื่อผู้ผ่านการอบรม' });
      }
      const cache = CacheService.getScriptCache();
      try {
        const cached = cache.get(TRAINEES_COUNTS_CACHE_KEY);
        if (cached) {
          return ContentService.createTextOutput(cached).setMimeType(ContentService.MimeType.JSON);
        }
      } catch (e) {}

      const counts = {};
      const tSs = getTraineesSpreadsheet(false);
      if (tSs) {
        const sheets = tSs.getSheets();
        sheets.forEach(sh => {
          const sName = sh.getName();
          if (sName.indexOf("Trainees_") !== 0 || sh.getLastRow() <= 1) return;
          const values = sh.getDataRange().getValues();
          const headers = values[0].map(h => String(h || "").trim());
          const pidIdx = headers.indexOf("Project_ID");
          const resIdx = headers.indexOf("Result_Status");
          if (pidIdx === -1) return;
          for (let r = 1; r < values.length; r++) {
            const pid = String(values[r][pidIdx] || "").trim();
            if (!pid) continue;
            if (!counts[pid]) counts[pid] = { total: 0, passed: 0 };
            counts[pid].total++;
            const st = resIdx !== -1 ? String(values[r][resIdx] || "").trim() : "";
            if (!st || st === "ผ่านการอบรม") counts[pid].passed++;
          }
        });
      }
      const outJson = JSON.stringify({ status: 'success', counts: counts });
      try { if (outJson.length < 95000) cache.put(TRAINEES_COUNTS_CACHE_KEY, outJson, DATA_CACHE_TTL_SEC); } catch (e) {}
      return ContentService.createTextOutput(outJson).setMimeType(ContentService.MimeType.JSON);
    }

    // 7.9 ดึงรายชื่อผู้ผ่านการอบรมของโครงการ (listProjectTrainees — Lazy Load + PDPA Masking)
    if (action === "listProjectTrainees") {
      const user = verifyToken(ss, payload && payload.token);
      if (!user) {
        return createJsonResponse({ status: 'unauthorized', message: 'กรุณาเข้าสู่ระบบก่อนดูรายชื่อผู้ผ่านการอบรม' });
      }
      const projectId = String((payload && payload.projectId) || "").trim();
      if (!projectId) {
        return createJsonResponse({ status: 'error', message: 'ไม่พบรหัสโครงการ' });
      }
      const proj = findProjectRecordInDataSheet(ss, projectId);
      if (!proj) {
        return createJsonResponse({ status: 'error', message: `ไม่พบโครงการ "${projectId}" ในระบบ` });
      }
      const canView = (user.role === "ADMIN" || user.role === "EXECUTIVE" || canUserAccessScope(user, proj.mainCategory, proj.subCategory));
      if (!canView) {
        return createJsonResponse({ status: 'forbidden', message: `คุณไม่มีสิทธิ์ดูรายชื่อของ ${proj.subCategory || proj.mainCategory || 'โครงการนี้'}` });
      }
      const canEdit = (user.role === "ADMIN" || (user.role === "STAFF" && canUserAccessScope(user, proj.mainCategory, proj.subCategory)));
      const wantReveal = Boolean(payload && payload.revealSensitive) && canEdit;
      const previewSalt = canEdit ? Utilities.getUuid() : "";

      const items = [];
      let totalCount = 0;
      let passedCount = 0;
      let newCount = 0;
      let returningCount = 0;
      const tSs = getTraineesSpreadsheet(false);
      if (tSs) {
        const sheet = tSs.getSheetByName(getTraineesSheetNameForProjectId(projectId));
        if (sheet && sheet.getLastRow() > 1) {
          const tz = Session.getScriptTimeZone();
          const values = sheet.getDataRange().getValues();
          const headers = values[0].map(h => String(h || "").trim());
          const pidIdx = headers.indexOf("Project_ID");
          if (pidIdx !== -1) {
            for (let r = 1; r < values.length; r++) {
              if (String(values[r][pidIdx] || "").trim() === projectId) {
                const ser = serializeTraineeRow(values[r], headers, wantReveal, tz, previewSalt);
                items.push(ser);
                totalCount++;
                if (!ser.resultStatus || ser.resultStatus === "ผ่านการอบรม") passedCount++;
              }
            }
          }
        }
      }

      if (items.length > 0) {
        try {
          const globalIdx = buildGlobalPersonIndex(loadAllTraineeRecords(ss, loadProjectMetaMap(ss)));
          items.forEach(ser => {
            const isPassedRow = (!ser.resultStatus || ser.resultStatus === "ผ่านการอบรม");
            if (!isPassedRow) {
              ser.personStatus = "not_passed";
              ser.occurrenceNo = 0;
              return;
            }
            const meta = globalIdx.enrollmentMetaByTraineeId[ser.traineeId];
            if (meta && meta.occurrenceNo > 1) {
              ser.personStatus = "returning";
              ser.occurrenceNo = meta.occurrenceNo;
              returningCount++;
            } else {
              ser.personStatus = "new";
              ser.occurrenceNo = 1;
              newCount++;
            }
          });
        } catch (err) {}
      }

      if (wantReveal && payload && (payload.auditReason === "EXPORT" || payload.auditReason === "REVEAL")) {
        const isExport = payload.auditReason === "EXPORT";
        appendAuditLogs(ss, [{
          username: user.username,
          displayName: user.displayName,
          role: user.role,
          action: isExport ? "EXPORT_TRAINEES" : "VIEW_SENSITIVE_TRAINEES",
          projectId: projectId,
          mainCategory: proj.mainCategory,
          subCategory: proj.subCategory,
          changedFields: isExport
            ? `Export รายชื่อผู้ผ่านการอบรม ${items.length} คน (รวมข้อมูลเลขบัตร/เบอร์โทร)`
            : `เปิดดูเลขบัตรประชาชน 13 หลัก/เบอร์โทรแบบไม่ปิดบัง (${items.length} รายชื่อ)`
        }]);
        SpreadsheetApp.flush();
      }

      return createJsonResponse({
        status: 'success',
        projectId: projectId,
        projectPassedPeople: proj.passedPeople,
        items: items,
        summary: { total: totalCount, passed: passedCount, newCount: newCount, returningCount: returningCount },
        canEdit: canEdit,
        revealed: wantReveal,
        previewSalt: previewSalt
      });
    }

    // 7.10 นำเข้ารายชื่อผู้ผ่านการอบรมแบบกลุ่ม (saveTraineesBatch — Write Lock)
    if (action === "saveTraineesBatch") {
      const user = verifyToken(ss, payload && payload.token);
      if (!user) {
        return createJsonResponse({ status: 'unauthorized', message: 'กรุณาเข้าสู่ระบบก่อนนำเข้ารายชื่อ' });
      }
      if (user.role === "EXECUTIVE") {
        return createJsonResponse({ status: 'forbidden', message: 'บัญชีผู้บริหาร (EXECUTIVE) ไม่สามารถนำเข้าหรือแก้ไขรายชื่อได้' });
      }
      const projectId = String((payload && payload.projectId) || "").trim();
      const rawItems = (payload && Array.isArray(payload.items)) ? payload.items : [];
      if (!projectId) {
        return createJsonResponse({ status: 'error', message: 'ไม่พบรหัสโครงการ' });
      }
      if (rawItems.length === 0) {
        return createJsonResponse({ status: 'error', message: 'ไม่พบรายชื่อที่จะนำเข้า' });
      }

      return withWriteLock(() => {
        const proj = findProjectRecordInDataSheet(ss, projectId);
        if (!proj) {
          return createJsonResponse({ status: 'error', message: `ไม่พบโครงการ "${projectId}" ในระบบ` });
        }
        if (!canUserAccessScope(user, proj.mainCategory, proj.subCategory)) {
          return createJsonResponse({ status: 'forbidden', message: `คุณไม่มีสิทธิ์แก้ไขรายชื่อของ ${proj.subCategory || proj.mainCategory}` });
        }

        const tSs = getTraineesSpreadsheet(true);
        const sheetName = getTraineesSheetNameForProjectId(projectId);
        const sheet = getOrCreateTraineesSheet(tSs, sheetName);
        const headers = ensureSheetHeaders(sheet, TRAINEES_HEADERS);
        const mode = String(payload.mode || "append").trim().toLowerCase();
        const skipDuplicates = payload.skipDuplicates !== false;
        const syncPassedPeople = Boolean(payload.syncPassedPeople);
        const actorLabel = `${user.displayName} (${user.username})`;
        const tz = Session.getScriptTimeZone();
        const nowStr = Utilities.formatDate(new Date(), tz, "yyyy-MM-dd HH:mm:ss");

        let replacedCount = 0;
        if (mode === "replace" && sheet.getLastRow() > 1) {
          const allVals = sheet.getDataRange().getValues();
          const pidIdx = headers.indexOf("Project_ID");
          const rowsToDel = [];
          const rowNums = [];
          for (let r = 1; r < allVals.length; r++) {
            if (String(allVals[r][pidIdx] || "").trim() === projectId) {
              rowsToDel.push(allVals[r]);
              rowNums.push(r + 1);
            }
          }
          if (rowsToDel.length > 0) {
            backupTraineeRowsToDeleted(tSs, headers, rowsToDel, actorLabel, "แทนที่รายชื่อทั้งหมดจากการนำเข้าใหม่");
            deleteSheetRowIndicesFast(sheet, rowNums);
            replacedCount = rowsToDel.length;
          }
        }

        const dedupTracker = makeProjectDedupTracker();
        if (skipDuplicates && sheet.getLastRow() > 1) {
          const curVals = sheet.getDataRange().getValues();
          const pidIdx = headers.indexOf("Project_ID");
          const cidIdx = headers.indexOf("Citizen_ID");
          const hashIdx = headers.indexOf("Citizen_ID_Hash");
          const fnIdx = headers.indexOf("First_Name");
          const lnIdx = headers.indexOf("Last_Name");
          for (let r = 1; r < curVals.length; r++) {
            if (String(curVals[r][pidIdx] || "").trim() === projectId) {
              const rowHash = (hashIdx !== -1 ? String(curVals[r][hashIdx] || "").trim() : "")
                || (cidIdx !== -1 ? hashCitizenId(curVals[r][cidIdx]) : "");
              dedupTracker.add(
                rowHash,
                fnIdx !== -1 ? curVals[r][fnIdx] : "",
                lnIdx !== -1 ? curVals[r][lnIdx] : ""
              );
            }
          }
        }

        const nextTraineeId = generateNextTraineeIdFactory(sheet, getTraineesFySuffix(projectId));
        const rowsToAppend = [];
        let skippedDuplicateCount = 0;

        rawItems.forEach(item => {
          const firstName = sanitizeText(String(item.firstName || "").trim());
          const lastName = sanitizeText(String(item.lastName || "").trim());
          if (!firstName && !lastName) return;
          const cleanCid = isMaskedPlaceholder(item.citizenId) ? "" : normalizeCitizenId(item.citizenId);
          const cidHash = hashCitizenId(cleanCid);
          if (skipDuplicates && dedupTracker.hasDuplicate(cidHash, firstName, lastName)) {
            skippedDuplicateCount++;
            return;
          }
          dedupTracker.add(cidHash, firstName, lastName);

          const cleanPhone = isMaskedPlaceholder(item.phone) ? "" : normalizePhoneText(item.phone);
          const rowMap = {
            Trainee_ID: nextTraineeId(),
            Project_ID: projectId,
            Prefix: String(item.prefix || "").trim(),
            First_Name: firstName,
            Last_Name: lastName,
            Citizen_ID: cleanCid,
            Citizen_ID_Hash: cidHash,
            Gender: String(item.gender || "").trim(),
            Role_Type: String(item.roleType || "").trim(),
            Organization: sanitizeText(String(item.organization || "").trim()),
            Province: sanitizeText(String(item.province || "").trim()),
            Certificate_No: String(item.certificateNo || "").trim(),
            Result_Status: String(item.resultStatus || "").trim() || "ผ่านการอบรม",
            Phone: cleanPhone,
            Created_At: nowStr,
            Updated_By: actorLabel
          };
          rowsToAppend.push(headers.map(h => Object.prototype.hasOwnProperty.call(rowMap, h) ? rowMap[h] : ""));
        });

        if (rowsToAppend.length > 0) {
          const startRow = sheet.getLastRow() + 1;
          formatTraineeTextColumns(sheet, headers, startRow, rowsToAppend.length);
          sheet.getRange(startRow, 1, rowsToAppend.length, headers.length).setValues(rowsToAppend);
        }

        const summary = countProjectTraineesInSheet(sheet, projectId);
        let syncedLastUpdated = "";
        if (syncPassedPeople) {
          const syncRes = updateProjectPassedPeopleInDataSheet(ss, projectId, summary.passed, actorLabel);
          syncedLastUpdated = syncRes.lastUpdated || "";
        }

        appendAuditLogs(ss, [{
          timestamp: nowStr,
          username: user.username,
          displayName: user.displayName,
          role: user.role,
          action: "IMPORT_TRAINEES",
          projectId: projectId,
          mainCategory: proj.mainCategory,
          subCategory: proj.subCategory,
          changedFields: `นำเข้ารายชื่อสำเร็จ ${rowsToAppend.length} คน (โหมด: ${mode === 'replace' ? `แทนที่ของเดิม ${replacedCount} คน` : 'เพิ่มต่อ'}, ข้ามซ้ำ ${skippedDuplicateCount} คน | รวมในโครงการ ${summary.total} คน, ผ่าน ${summary.passed} คน)${syncPassedPeople ? ` [ซิงก์ Passed_People=${summary.passed}]` : ''}`
        }]);

        SpreadsheetApp.flush();
        invalidateTraineeCountsCache();

        return createJsonResponse({
          status: 'success',
          message: `นำเข้ารายชื่อสำเร็จ ${rowsToAppend.length} คน${skippedDuplicateCount > 0 ? ` (ข้ามรายการซ้ำ ${skippedDuplicateCount} คน)` : ''}`,
          insertedCount: rowsToAppend.length,
          skippedDuplicateCount: skippedDuplicateCount,
          replacedCount: replacedCount,
          summary: summary,
          syncedPassedPeople: syncPassedPeople,
          passedPeople: syncPassedPeople ? summary.passed : proj.passedPeople,
          lastUpdated: syncedLastUpdated,
          updatedBy: actorLabel
        });
      });
    }

    // 7.11 เพิ่ม/แก้ไขรายชื่อรายบุคคล (saveSingleTrainee — Write Lock)
    if (action === "saveSingleTrainee") {
      const user = verifyToken(ss, payload && payload.token);
      if (!user) {
        return createJsonResponse({ status: 'unauthorized', message: 'กรุณาเข้าสู่ระบบก่อนบันทึกรายชื่อ' });
      }
      if (user.role === "EXECUTIVE") {
        return createJsonResponse({ status: 'forbidden', message: 'บัญชีผู้บริหาร (EXECUTIVE) ไม่สามารถแก้ไขรายชื่อได้' });
      }
      const projectId = String((payload && payload.projectId) || "").trim();
      const tItem = (payload && payload.item && typeof payload.item === "object") ? payload.item : null;
      if (!projectId || !tItem) {
        return createJsonResponse({ status: 'error', message: 'ข้อมูลไม่ครบถ้วน' });
      }
      const firstName = sanitizeText(String(tItem.firstName || "").trim());
      const lastName = sanitizeText(String(tItem.lastName || "").trim());
      if (!firstName && !lastName) {
        return createJsonResponse({ status: 'error', message: 'กรุณากรอกชื่อหรือนามสกุล' });
      }

      return withWriteLock(() => {
        const proj = findProjectRecordInDataSheet(ss, projectId);
        if (!proj) {
          return createJsonResponse({ status: 'error', message: `ไม่พบโครงการ "${projectId}" ในระบบ` });
        }
        if (!canUserAccessScope(user, proj.mainCategory, proj.subCategory)) {
          return createJsonResponse({ status: 'forbidden', message: `คุณไม่มีสิทธิ์แก้ไขรายชื่อของ ${proj.subCategory || proj.mainCategory}` });
        }

        const tSs = getTraineesSpreadsheet(true);
        const sheet = getOrCreateTraineesSheet(tSs, getTraineesSheetNameForProjectId(projectId));
        const headers = ensureSheetHeaders(sheet, TRAINEES_HEADERS);
        const values = sheet.getDataRange().getValues();
        const tidIdx = headers.indexOf("Trainee_ID");
        const pidIdx = headers.indexOf("Project_ID");
        const cidIdx = headers.indexOf("Citizen_ID");
        const hashIdx = headers.indexOf("Citizen_ID_Hash");
        const phoneIdx = headers.indexOf("Phone");
        const createdIdx = headers.indexOf("Created_At");
        const fnIdx = headers.indexOf("First_Name");
        const lnIdx = headers.indexOf("Last_Name");

        const traineeId = String(tItem.traineeId || "").trim();
        let matchRowIdx = -1;
        if (traineeId) {
          for (let r = 1; r < values.length; r++) {
            if (String(values[r][tidIdx] || "").trim() === traineeId && String(values[r][pidIdx] || "").trim() === projectId) {
              matchRowIdx = r;
              break;
            }
          }
          if (matchRowIdx === -1) {
            return createJsonResponse({ status: 'error', message: `ไม่พบข้อมูลรายชื่อ "${traineeId}" ในโครงการนี้` });
          }
        }

        const actorLabel = `${user.displayName} (${user.username})`;
        const tz = Session.getScriptTimeZone();
        const nowStr = Utilities.formatDate(new Date(), tz, "yyyy-MM-dd HH:mm:ss");

        let cleanCid = "";
        let cidHash = "";
        if (matchRowIdx !== -1 && isMaskedPlaceholder(tItem.citizenId)) {
          cleanCid = String(values[matchRowIdx][cidIdx] || "").trim();
          cidHash = String(values[matchRowIdx][hashIdx] || "").trim() || hashCitizenId(cleanCid);
        } else {
          cleanCid = isMaskedPlaceholder(tItem.citizenId) ? "" : normalizeCitizenId(tItem.citizenId);
          cidHash = hashCitizenId(cleanCid);
        }

        let cleanPhone = "";
        if (matchRowIdx !== -1 && isMaskedPlaceholder(tItem.phone)) {
          cleanPhone = String(values[matchRowIdx][phoneIdx] || "").trim();
        } else {
          cleanPhone = isMaskedPlaceholder(tItem.phone) ? "" : normalizePhoneText(tItem.phone);
        }

        if (!payload.allowDuplicate) {
          const singleTracker = makeProjectDedupTracker();
          for (let r = 1; r < values.length; r++) {
            if (r === matchRowIdx) continue;
            if (String(values[r][pidIdx] || "").trim() !== projectId) continue;
            const rowHash = (hashIdx !== -1 ? String(values[r][hashIdx] || "").trim() : "")
              || (cidIdx !== -1 ? hashCitizenId(values[r][cidIdx]) : "");
            singleTracker.add(
              rowHash,
              fnIdx !== -1 ? values[r][fnIdx] : "",
              lnIdx !== -1 ? values[r][lnIdx] : ""
            );
          }
          const dupReason = singleTracker.hasDuplicate(cidHash, firstName, lastName);
          if (dupReason) {
            const msg = dupReason === "cid"
              ? `พบเลขบัตรประจำตัวประชาชนนี้ซ้ำในโครงการ "${projectId}" แล้ว`
              : `พบชื่อ-นามสกุลนี้ซ้ำในโครงการ "${projectId}" แล้ว`;
            return createJsonResponse({ status: 'error', message: msg });
          }
        }

        const finalTraineeId = matchRowIdx !== -1
          ? traineeId
          : generateNextTraineeIdFactory(sheet, getTraineesFySuffix(projectId))();
        const createdAtVal = matchRowIdx !== -1 && createdIdx !== -1
          ? (values[matchRowIdx][createdIdx] || nowStr)
          : nowStr;

        const rowMap = {
          Trainee_ID: finalTraineeId,
          Project_ID: projectId,
          Prefix: String(tItem.prefix || "").trim(),
          First_Name: firstName,
          Last_Name: lastName,
          Citizen_ID: cleanCid,
          Citizen_ID_Hash: cidHash,
          Gender: String(tItem.gender || "").trim(),
          Role_Type: String(tItem.roleType || "").trim(),
          Organization: sanitizeText(String(tItem.organization || "").trim()),
          Province: sanitizeText(String(tItem.province || "").trim()),
          Certificate_No: String(tItem.certificateNo || "").trim(),
          Result_Status: String(tItem.resultStatus || "").trim() || "ผ่านการอบรม",
          Phone: cleanPhone,
          Created_At: createdAtVal,
          Updated_By: actorLabel
        };
        const rowArr = headers.map(h => Object.prototype.hasOwnProperty.call(rowMap, h) ? rowMap[h] : "");
        const targetRowNum = matchRowIdx !== -1 ? (matchRowIdx + 1) : (sheet.getLastRow() + 1);
        formatTraineeTextColumns(sheet, headers, targetRowNum, 1);
        sheet.getRange(targetRowNum, 1, 1, headers.length).setValues([rowArr]);

        const summary = countProjectTraineesInSheet(sheet, projectId);
        let syncedLastUpdated = "";
        if (payload.syncPassedPeople) {
          const syncRes = updateProjectPassedPeopleInDataSheet(ss, projectId, summary.passed, actorLabel);
          syncedLastUpdated = syncRes.lastUpdated || "";
        }

        appendAuditLogs(ss, [{
          timestamp: nowStr,
          username: user.username,
          displayName: user.displayName,
          role: user.role,
          action: matchRowIdx !== -1 ? "UPDATE_TRAINEE" : "CREATE_TRAINEE",
          projectId: projectId,
          mainCategory: proj.mainCategory,
          subCategory: proj.subCategory,
          changedFields: `${matchRowIdx !== -1 ? 'แก้ไข' : 'เพิ่ม'}รายชื่อ ${rowMap.Prefix}${firstName} ${lastName} (${finalTraineeId}, ผล: ${rowMap.Result_Status})`
        }]);

        SpreadsheetApp.flush();
        invalidateTraineeCountsCache();

        return createJsonResponse({
          status: 'success',
          message: matchRowIdx !== -1 ? 'แก้ไขข้อมูลรายชื่อเรียบร้อยแล้ว' : 'เพิ่มรายชื่อผู้ผ่านการอบรมเรียบร้อยแล้ว',
          traineeId: finalTraineeId,
          summary: summary,
          passedPeople: payload.syncPassedPeople ? summary.passed : proj.passedPeople,
          lastUpdated: syncedLastUpdated,
          updatedBy: actorLabel
        });
      });
    }

    // 7.12 ลบรายชื่อรายบุคคล (deleteTrainee — สำรองไว้ใน Deleted_Trainees)
    if (action === "deleteTrainee") {
      const user = verifyToken(ss, payload && payload.token);
      if (!user) {
        return createJsonResponse({ status: 'unauthorized', message: 'กรุณาเข้าสู่ระบบก่อนลบรายชื่อ' });
      }
      if (user.role === "EXECUTIVE") {
        return createJsonResponse({ status: 'forbidden', message: 'บัญชีผู้บริหาร (EXECUTIVE) ไม่สามารถลบรายชื่อได้' });
      }
      const projectId = String((payload && payload.projectId) || "").trim();
      const traineeId = String((payload && payload.traineeId) || "").trim();
      const reason = sanitizeText((payload && payload.reason) || "").trim() || "ลบรายชื่อออกจากโครงการ";
      if (!projectId || !traineeId) {
        return createJsonResponse({ status: 'error', message: 'ไม่พบรหัสโครงการหรือรหัสรายชื่อ' });
      }

      return withWriteLock(() => {
        const proj = findProjectRecordInDataSheet(ss, projectId);
        if (!proj) {
          return createJsonResponse({ status: 'error', message: `ไม่พบโครงการ "${projectId}" ในระบบ` });
        }
        if (!canUserAccessScope(user, proj.mainCategory, proj.subCategory)) {
          return createJsonResponse({ status: 'forbidden', message: `คุณไม่มีสิทธิ์ลบรายชื่อของ ${proj.subCategory || proj.mainCategory}` });
        }
        const tSs = getTraineesSpreadsheet(false);
        if (!tSs) {
          return createJsonResponse({ status: 'error', message: 'ยังไม่มีฐานข้อมูลรายชื่อในระบบ' });
        }
        const sheet = tSs.getSheetByName(getTraineesSheetNameForProjectId(projectId));
        if (!sheet || sheet.getLastRow() <= 1) {
          return createJsonResponse({ status: 'error', message: 'ไม่พบรายชื่อในโครงการนี้' });
        }
        const values = sheet.getDataRange().getValues();
        const headers = values[0].map(h => String(h || "").trim());
        const tidIdx = headers.indexOf("Trainee_ID");
        const pidIdx = headers.indexOf("Project_ID");
        const fnIdx = headers.indexOf("First_Name");
        const lnIdx = headers.indexOf("Last_Name");
        let matchRowIdx = -1;
        for (let r = 1; r < values.length; r++) {
          if (String(values[r][tidIdx] || "").trim() === traineeId && String(values[r][pidIdx] || "").trim() === projectId) {
            matchRowIdx = r;
            break;
          }
        }
        if (matchRowIdx === -1) {
          return createJsonResponse({ status: 'error', message: `ไม่พบรายชื่อ "${traineeId}" ในโครงการนี้` });
        }

        const actorLabel = `${user.displayName} (${user.username})`;
        const fullName = `${fnIdx !== -1 ? values[matchRowIdx][fnIdx] : ''} ${lnIdx !== -1 ? values[matchRowIdx][lnIdx] : ''}`.trim();
        backupTraineeRowsToDeleted(tSs, headers, [values[matchRowIdx]], actorLabel, reason);
        sheet.deleteRow(matchRowIdx + 1);

        const summary = countProjectTraineesInSheet(sheet, projectId);
        let syncedLastUpdated = "";
        if (payload.syncPassedPeople) {
          const syncRes = updateProjectPassedPeopleInDataSheet(ss, projectId, summary.passed, actorLabel);
          syncedLastUpdated = syncRes.lastUpdated || "";
        }

        appendAuditLogs(ss, [{
          username: user.username,
          displayName: user.displayName,
          role: user.role,
          action: "DELETE_TRAINEE",
          projectId: projectId,
          mainCategory: proj.mainCategory,
          subCategory: proj.subCategory,
          changedFields: `ลบรายชื่อ ${fullName || traineeId} (${traineeId}) | เหตุผล: ${reason} [สำรองไว้ใน Deleted_Trainees]`
        }]);

        SpreadsheetApp.flush();
        invalidateTraineeCountsCache();

        return createJsonResponse({
          status: 'success',
          message: `ลบรายชื่อ "${fullName || traineeId}" เรียบร้อยแล้ว`,
          summary: summary,
          passedPeople: payload.syncPassedPeople ? summary.passed : proj.passedPeople,
          lastUpdated: syncedLastUpdated,
          updatedBy: actorLabel
        });
      });
    }

    // 7.12B ลบรายชื่อหลายรายการพร้อมกัน (deleteTraineesBatch — สำรองไว้ใน Deleted_Trainees)
    if (action === "deleteTraineesBatch") {
      const user = verifyToken(ss, payload && payload.token);
      if (!user) {
        return createJsonResponse({ status: 'unauthorized', message: 'กรุณาเข้าสู่ระบบก่อนลบรายชื่อ' });
      }
      if (user.role === "EXECUTIVE") {
        return createJsonResponse({ status: 'forbidden', message: 'บัญชีผู้บริหาร (EXECUTIVE) ไม่สามารถลบรายชื่อได้' });
      }
      const projectId = String((payload && (payload.targetProjectId || payload.projectId)) || "").trim();
      const rawIds = (payload && Array.isArray(payload.traineeIds)) ? payload.traineeIds : [];
      const idSet = new Set(rawIds.map(id => String(id || "").trim()).filter(Boolean));
      const reason = sanitizeText((payload && payload.reason) || "").trim() || "ลบรายชื่อแบบเลือกหลายรายการ";
      if (!projectId || idSet.size === 0) {
        return createJsonResponse({ status: 'error', message: 'ไม่พบรหัสโครงการหรือรายการรายชื่อที่ต้องการลบ' });
      }

      return withWriteLock(() => {
        const proj = findProjectRecordInDataSheet(ss, projectId);
        if (!proj) {
          return createJsonResponse({ status: 'error', message: `ไม่พบโครงการ "${projectId}" ในระบบ` });
        }
        if (!canUserAccessScope(user, proj.mainCategory, proj.subCategory)) {
          return createJsonResponse({ status: 'forbidden', message: `คุณไม่มีสิทธิ์ลบรายชื่อของ ${proj.subCategory || proj.mainCategory}` });
        }
        const tSs = getTraineesSpreadsheet(false);
        if (!tSs) {
          return createJsonResponse({ status: 'error', message: 'ยังไม่มีฐานข้อมูลรายชื่อในระบบ' });
        }
        const sheet = tSs.getSheetByName(getTraineesSheetNameForProjectId(projectId));
        if (!sheet || sheet.getLastRow() <= 1) {
          return createJsonResponse({ status: 'error', message: 'ไม่พบรายชื่อในโครงการนี้' });
        }
        const values = sheet.getDataRange().getValues();
        const headers = values[0].map(h => String(h || "").trim());
        const tidIdx = headers.indexOf("Trainee_ID");
        const pidIdx = headers.indexOf("Project_ID");
        const rowsToDel = [];
        const rowNums = [];
        for (let r = 1; r < values.length; r++) {
          const tid = String(values[r][tidIdx] || "").trim();
          const pid = String(values[r][pidIdx] || "").trim();
          if (pid === projectId && idSet.has(tid)) {
            rowsToDel.push(values[r]);
            rowNums.push(r + 1);
          }
        }
        if (rowsToDel.length === 0) {
          return createJsonResponse({ status: 'error', message: 'ไม่พบรายชื่อที่เลือกในโครงการนี้' });
        }

        const actorLabel = `${user.displayName} (${user.username})`;
        backupTraineeRowsToDeleted(tSs, headers, rowsToDel, actorLabel, reason);
        deleteSheetRowIndicesFast(sheet, rowNums);

        const summary = countProjectTraineesInSheet(sheet, projectId);
        let syncedLastUpdated = "";
        if (payload.syncPassedPeople) {
          const syncRes = updateProjectPassedPeopleInDataSheet(ss, projectId, summary.passed, actorLabel);
          syncedLastUpdated = syncRes.lastUpdated || "";
        }

        appendAuditLogs(ss, [{
          username: user.username,
          displayName: user.displayName,
          role: user.role,
          action: "DELETE_TRAINEES_BATCH",
          projectId: projectId,
          mainCategory: proj.mainCategory,
          subCategory: proj.subCategory,
          changedFields: `ลบรายชื่อแบบกลุ่ม ${rowsToDel.length} คน (รวม ${Array.from(idSet).slice(0, 5).join(', ')}${idSet.size > 5 ? '...' : ''}) | เหตุผล: ${reason} [สำรองไว้ใน Deleted_Trainees]`
        }]);

        SpreadsheetApp.flush();
        invalidateTraineeCountsCache();

        return createJsonResponse({
          status: 'success',
          message: `ลบรายชื่อที่เลือกจำนวน ${rowsToDel.length} คนเรียบร้อยแล้ว`,
          deletedCount: rowsToDel.length,
          summary: summary,
          passedPeople: payload.syncPassedPeople ? summary.passed : proj.passedPeople,
          lastUpdated: syncedLastUpdated,
          updatedBy: actorLabel
        });
      });
    }

    // 7.12C ดึงรายชื่อที่ถูกลบในถังขยะของโครงการ (listDeletedTrainees)
    if (action === "listDeletedTrainees") {
      const user = verifyToken(ss, payload && payload.token);
      if (!user) {
        return createJsonResponse({ status: 'unauthorized', message: 'กรุณาเข้าสู่ระบบก่อนดูถังขยะรายชื่อ' });
      }
      if (user.role === "EXECUTIVE") {
        return createJsonResponse({ status: 'forbidden', message: 'บัญชีผู้บริหาร (EXECUTIVE) ไม่มีสิทธิ์ใช้งานถังขยะรายชื่อ' });
      }
      const projectId = String((payload && (payload.targetProjectId || payload.projectId)) || "").trim();
      if (!projectId) {
        return createJsonResponse({ status: 'error', message: 'ไม่พบรหัสโครงการ' });
      }
      const proj = findProjectRecordInDataSheet(ss, projectId);
      if (!proj) {
        return createJsonResponse({ status: 'error', message: `ไม่พบโครงการ "${projectId}" ในระบบ` });
      }
      if (!canUserAccessScope(user, proj.mainCategory, proj.subCategory)) {
        return createJsonResponse({ status: 'forbidden', message: `คุณไม่มีสิทธิ์ดูถังขยะรายชื่อของ ${proj.subCategory || proj.mainCategory}` });
      }

      const items = [];
      const tSs = getTraineesSpreadsheet(false);
      if (tSs) {
        const delSheet = tSs.getSheetByName(DELETED_TRAINEES_SHEET_NAME);
        if (delSheet && delSheet.getLastRow() > 1) {
          const tz = Session.getScriptTimeZone();
          const values = delSheet.getDataRange().getValues();
          const headers = values[0].map(h => String(h || "").trim());
          const pidIdx = headers.indexOf("Project_ID");
          const delAtIdx = headers.indexOf("Deleted_At");
          const delByIdx = headers.indexOf("Deleted_By");
          const delReasonIdx = headers.indexOf("Delete_Reason");
          if (pidIdx !== -1) {
            for (let r = 1; r < values.length; r++) {
              if (String(values[r][pidIdx] || "").trim() === projectId) {
                const ser = serializeTraineeRow(values[r], headers, false, tz);
                let delAtVal = delAtIdx !== -1 ? values[r][delAtIdx] : "";
                if (delAtVal instanceof Date) {
                  delAtVal = Utilities.formatDate(delAtVal, tz, "yyyy-MM-dd HH:mm:ss");
                }
                ser.deletedAt = String(delAtVal || "").trim();
                ser.deletedBy = delByIdx !== -1 ? String(values[r][delByIdx] || "").trim() : "";
                ser.deleteReason = delReasonIdx !== -1 ? String(values[r][delReasonIdx] || "").trim() : "";
                items.push(ser);
              }
            }
          }
        }
      }
      items.sort((a, b) => String(b.deletedAt || "").localeCompare(String(a.deletedAt || "")));
      return createJsonResponse({ status: 'success', projectId: projectId, items: items });
    }

    // 7.12D กู้คืนรายชื่อจากถังขยะ (restoreDeletedTrainees — Write Lock)
    if (action === "restoreDeletedTrainees") {
      const user = verifyToken(ss, payload && payload.token);
      if (!user) {
        return createJsonResponse({ status: 'unauthorized', message: 'กรุณาเข้าสู่ระบบก่อนกู้คืนรายชื่อ' });
      }
      if (user.role === "EXECUTIVE") {
        return createJsonResponse({ status: 'forbidden', message: 'บัญชีผู้บริหาร (EXECUTIVE) ไม่สามารถกู้คืนรายชื่อได้' });
      }
      const projectId = String((payload && (payload.targetProjectId || payload.projectId)) || "").trim();
      const rawIds = (payload && Array.isArray(payload.traineeIds)) ? payload.traineeIds : [];
      const idSet = new Set(rawIds.map(id => String(id || "").trim()).filter(Boolean));
      if (!projectId || idSet.size === 0) {
        return createJsonResponse({ status: 'error', message: 'ไม่พบรหัสโครงการหรือรายชื่อที่ต้องการกู้คืน' });
      }

      return withWriteLock(() => {
        const proj = findProjectRecordInDataSheet(ss, projectId);
        if (!proj) {
          return createJsonResponse({ status: 'error', message: `ไม่พบโครงการ "${projectId}" ในระบบ` });
        }
        if (!canUserAccessScope(user, proj.mainCategory, proj.subCategory)) {
          return createJsonResponse({ status: 'forbidden', message: `คุณไม่มีสิทธิ์กู้คืนรายชื่อของ ${proj.subCategory || proj.mainCategory}` });
        }
        const tSs = getTraineesSpreadsheet(false);
        if (!tSs) {
          return createJsonResponse({ status: 'error', message: 'ยังไม่มีฐานข้อมูลรายชื่อในระบบ' });
        }
        const delSheet = tSs.getSheetByName(DELETED_TRAINEES_SHEET_NAME);
        if (!delSheet || delSheet.getLastRow() <= 1) {
          return createJsonResponse({ status: 'error', message: 'ไม่พบรายชื่อในถังขยะ' });
        }
        const delValues = delSheet.getDataRange().getValues();
        const delHeaders = delValues[0].map(h => String(h || "").trim());
        const tidIdx = delHeaders.indexOf("Trainee_ID");
        const pidIdx = delHeaders.indexOf("Project_ID");
        if (tidIdx === -1 || pidIdx === -1) {
          return createJsonResponse({ status: 'error', message: 'โครงสร้างชีตถังขยะไม่สมบูรณ์' });
        }

        const dstSheet = getOrCreateTraineesSheet(tSs, getTraineesSheetNameForProjectId(projectId));
        const dstHeaders = ensureSheetHeaders(dstSheet, TRAINEES_HEADERS);
        const existingIds = new Set();
        if (dstSheet.getLastRow() > 1) {
          const dstVals = dstSheet.getDataRange().getValues();
          const dstTidIdx = dstHeaders.indexOf("Trainee_ID");
          const dstPidIdx = dstHeaders.indexOf("Project_ID");
          for (let r = 1; r < dstVals.length; r++) {
            if (String(dstVals[r][dstPidIdx] || "").trim() === projectId) {
              const exTid = String(dstVals[r][dstTidIdx] || "").trim();
              if (exTid) existingIds.add(exTid);
            }
          }
        }

        const rowsToRestore = [];
        const delRowNumsToDelete = [];
        let skippedCount = 0;
        for (let r = 1; r < delValues.length; r++) {
          const tid = String(delValues[r][tidIdx] || "").trim();
          const pid = String(delValues[r][pidIdx] || "").trim();
          if (pid === projectId && idSet.has(tid)) {
            if (existingIds.has(tid)) {
              skippedCount++;
              continue;
            }
            existingIds.add(tid);
            const srcObj = {};
            delHeaders.forEach((h, idx) => { srcObj[h] = delValues[r][idx]; });
            rowsToRestore.push(dstHeaders.map(dh => Object.prototype.hasOwnProperty.call(srcObj, dh) ? srcObj[dh] : ""));
            delRowNumsToDelete.push(r + 1);
          }
        }

        if (rowsToRestore.length === 0) {
          return createJsonResponse({
            status: 'error',
            message: skippedCount > 0 ? 'รายชื่อที่เลือกถูกกู้คืนกลับเข้าโครงการไปแล้ว' : 'ไม่พบรายชื่อที่เลือกในถังขยะ'
          });
        }

        const startRow = dstSheet.getLastRow() + 1;
        formatTraineeTextColumns(dstSheet, dstHeaders, startRow, rowsToRestore.length);
        dstSheet.getRange(startRow, 1, rowsToRestore.length, dstHeaders.length).setValues(rowsToRestore);
        deleteSheetRowIndicesFast(delSheet, delRowNumsToDelete);

        const summary = countProjectTraineesInSheet(dstSheet, projectId);
        let syncedLastUpdated = "";
        if (payload.syncPassedPeople) {
          const actorTmp = `${user.displayName} (${user.username})`;
          const syncRes = updateProjectPassedPeopleInDataSheet(ss, projectId, summary.passed, actorTmp);
          syncedLastUpdated = syncRes.lastUpdated || "";
        }

        const actorLabel = `${user.displayName} (${user.username})`;
        appendAuditLogs(ss, [{
          username: user.username,
          displayName: user.displayName,
          role: user.role,
          action: "RESTORE_TRAINEES",
          projectId: projectId,
          mainCategory: proj.mainCategory,
          subCategory: proj.subCategory,
          changedFields: `กู้คืนรายชื่อจากถังขยะ (Deleted_Trainees) จำนวน ${rowsToRestore.length} คน`
        }]);

        SpreadsheetApp.flush();
        invalidateTraineeCountsCache();

        return createJsonResponse({
          status: 'success',
          message: `กู้คืนรายชื่อจำนวน ${rowsToRestore.length} คนเรียบร้อยแล้ว`,
          restoredCount: rowsToRestore.length,
          skippedCount: skippedCount,
          summary: summary,
          passedPeople: payload.syncPassedPeople ? summary.passed : proj.passedPeople,
          lastUpdated: syncedLastUpdated,
          updatedBy: actorLabel
        });
      });
    }

    // 7.13 ซิงก์จำนวนผู้ผ่านการอบรมจากรายชื่อเข้าชีตหลัก Data (syncProjectPassedPeople — Write Lock)
    if (action === "syncProjectPassedPeople") {
      const user = verifyToken(ss, payload && payload.token);
      if (!user) {
        return createJsonResponse({ status: 'unauthorized', message: 'กรุณาเข้าสู่ระบบก่อนซิงก์ยอดผู้ผ่านการอบรม' });
      }
      if (user.role === "EXECUTIVE") {
        return createJsonResponse({ status: 'forbidden', message: 'บัญชีผู้บริหาร (EXECUTIVE) ไม่สามารถอัปเดตยอดโครงการได้' });
      }
      const projectId = String((payload && payload.projectId) || "").trim();
      if (!projectId) {
        return createJsonResponse({ status: 'error', message: 'ไม่พบรหัสโครงการ' });
      }

      return withWriteLock(() => {
        const proj = findProjectRecordInDataSheet(ss, projectId);
        if (!proj) {
          return createJsonResponse({ status: 'error', message: `ไม่พบโครงการ "${projectId}" ในระบบ` });
        }
        if (!canUserAccessScope(user, proj.mainCategory, proj.subCategory)) {
          return createJsonResponse({ status: 'forbidden', message: `คุณไม่มีสิทธิ์แก้ไขโครงการของ ${proj.subCategory || proj.mainCategory}` });
        }
        const tSs = getTraineesSpreadsheet(false);
        const sheet = tSs ? tSs.getSheetByName(getTraineesSheetNameForProjectId(projectId)) : null;
        const summary = countProjectTraineesInSheet(sheet, projectId);
        const actorLabel = `${user.displayName} (${user.username})`;
        const syncRes = updateProjectPassedPeopleInDataSheet(ss, projectId, summary.passed, actorLabel);

        appendAuditLogs(ss, [{
          username: user.username,
          displayName: user.displayName,
          role: user.role,
          action: "UPDATE",
          projectId: projectId,
          mainCategory: proj.mainCategory,
          subCategory: proj.subCategory,
          changedFields: `ซิงก์ยอดผู้ผ่านอบรมจากทะเบียนรายชื่อ: "${syncRes.oldPassed}" → "${summary.passed}" คน`
        }]);

        SpreadsheetApp.flush();
        invalidateTraineeCountsCache();

        return createJsonResponse({
          status: 'success',
          message: `อัปเดตจำนวนผู้ผ่านการอบรมของ ${projectId} เป็น ${summary.passed} คนเรียบร้อยแล้ว`,
          passedPeople: summary.passed,
          summary: summary,
          lastUpdated: syncRes.lastUpdated,
          updatedBy: actorLabel
        });
      });
    }

    // 7.14 อัปเดตชื่อสมาคมกีฬาแบบเก่า 6 สมาคม -> ชื่อทางการใหม่ใน Data, Deleted_Projects, Users
    if (action === "migrateLegacyAssociationNames") {
      const user = verifyToken(ss, payload && payload.token);
      if (!user) {
        return createJsonResponse({ status: 'unauthorized', message: 'กรุณาเข้าสู่ระบบก่อนอัปเดตรายชื่อสมาคม' });
      }
      if (user.role !== "ADMIN") {
        return createJsonResponse({ status: 'forbidden', message: 'เฉพาะผู้ดูแลระบบ (ADMIN) เท่านั้นที่สามารถอัปเดตฐานข้อมูลสมาคมได้' });
      }
      return withWriteLock(() => {
        const summary = migrateLegacyAssociationNamesCore(ss, user);
        return createJsonResponse(summary);
      });
    }

    // 7.14b แปลงวันที่ปี พ.ศ. -> ค.ศ. ทั้งชีต Data (ADMIN เท่านั้น)
    if (action === "fixBuddhistEraDates") {
      const user = verifyToken(ss, payload && payload.token);
      if (!user) {
        return createJsonResponse({ status: 'unauthorized', message: 'กรุณาเข้าสู่ระบบก่อนแก้ไขข้อมูลวันที่' });
      }
      if (user.role !== "ADMIN") {
        return createJsonResponse({ status: 'forbidden', message: 'เฉพาะผู้ดูแลระบบ (ADMIN) เท่านั้นที่สามารถแปลงวันที่ทั้งชีตได้' });
      }
      return withWriteLock(() => {
        const summary = fixBuddhistEraDatesCore(ss, user);
        return createJsonResponse(summary);
      });
    }

    // 7.14c บันทึกการตั้งค่า Master Data (saveMasterConfig — ADMIN เท่านั้น)
    if (action === "saveMasterConfig") {
      const user = verifyToken(ss, payload && payload.token);
      if (!user) {
        return createJsonResponse({ status: 'unauthorized', message: 'กรุณาเข้าสู่ระบบก่อนแก้ไขข้อมูล Master Data' });
      }
      if (user.role !== "ADMIN") {
        return createJsonResponse({ status: 'forbidden', message: 'เฉพาะผู้ดูแลระบบ (ADMIN) เท่านั้นที่สามารถแก้ไข Master Data ได้' });
      }
      return withWriteLock(() => {
        const cfgPayload = (payload && payload.config && typeof payload.config === "object") ? payload.config : payload;
        const result = saveMasterConfigCore(ss, cfgPayload, user);
        return createJsonResponse(result);
      });
    }

    // 7.14d ดึงข้อมูลผู้แก้ไขล่าสุดรายโครงการเฉพาะ ADMIN (แยกออกจาก public doGet)
    if (action === "getAdminProjectMeta") {
      const user = verifyToken(ss, payload && payload.token);
      if (!user) {
        return createJsonResponse({ status: 'unauthorized', message: 'กรุณาเข้าสู่ระบบก่อน' });
      }
      if (user.role !== "ADMIN") {
        return createJsonResponse({ status: 'forbidden', message: 'เฉพาะผู้ดูแลระบบ (ADMIN) เท่านั้น' });
      }
      const dataSheet = ss.getSheetByName(SHEET_NAME) || ss.getSheets()[0];
      const updatedByMap = {};
      if (dataSheet && dataSheet.getLastRow() > 1) {
        const values = dataSheet.getDataRange().getValues();
        const headers = values[0].map(h => String(h || "").trim());
        const idIdx = headers.indexOf("ID");
        const updByIdx = headers.indexOf("Updated_By");
        if (idIdx !== -1 && updByIdx !== -1) {
          for (let r = 1; r < values.length; r++) {
            const pid = String(values[r][idIdx] || "").trim();
            const ub = String(values[r][updByIdx] || "").trim();
            if (pid && ub) updatedByMap[pid] = ub;
          }
        }
      }
      return createJsonResponse({ status: 'success', updatedByMap: updatedByMap });
    }

    // 7.14e สถานะระบบ & การสำรองข้อมูล (getSystemOpsStatus — ADMIN เท่านั้น)
    if (action === "getSystemOpsStatus") {
      const user = verifyToken(ss, payload && payload.token);
      if (!user) {
        return createJsonResponse({ status: 'unauthorized', message: 'กรุณาเข้าสู่ระบบก่อน' });
      }
      if (user.role !== "ADMIN") {
        return createJsonResponse({ status: 'forbidden', message: 'เฉพาะผู้ดูแลระบบ (ADMIN) เท่านั้น' });
      }
      return createJsonResponse(getSystemOpsStatusCore(ss));
    }

    // 7.14f สำรองฐานข้อมูลทันที (runManualBackup — ADMIN เท่านั้น)
    if (action === "runManualBackup") {
      const user = verifyToken(ss, payload && payload.token);
      if (!user) {
        return createJsonResponse({ status: 'unauthorized', message: 'กรุณาเข้าสู่ระบบก่อนสำรองข้อมูล' });
      }
      if (user.role !== "ADMIN") {
        return createJsonResponse({ status: 'forbidden', message: 'เฉพาะผู้ดูแลระบบ (ADMIN) เท่านั้น' });
      }
      return withWriteLock(() => {
        const result = runSpreadsheetBackupCore(ss, user, "MANUAL");
        return createJsonResponse(result);
      });
    }

    // 7.14g เปิด/ปิด Auto-Backup รายสัปดาห์ (toggleWeeklyBackupTrigger — ADMIN เท่านั้น)
    if (action === "toggleWeeklyBackupTrigger") {
      const user = verifyToken(ss, payload && payload.token);
      if (!user) {
        return createJsonResponse({ status: 'unauthorized', message: 'กรุณาเข้าสู่ระบบก่อน' });
      }
      if (user.role !== "ADMIN") {
        return createJsonResponse({ status: 'forbidden', message: 'เฉพาะผู้ดูแลระบบ (ADMIN) เท่านั้น' });
      }
      const enable = Boolean(payload && payload.enable);
      try {
        const statusObj = enable ? installWeeklyBackupTrigger() : removeWeeklyBackupTrigger();
        appendAuditLogs(ss, [{
          username: user.username,
          displayName: user.displayName,
          role: user.role,
          action: "SYSTEM_MAINTENANCE",
          projectId: "SYSTEM",
          mainCategory: "ระบบกลาง",
          subCategory: "Auto-Backup รายสัปดาห์",
          changedFields: enable ? "เปิดใช้งาน Trigger สำรองข้อมูลอัตโนมัติทุกวันอาทิตย์ 02:00 น." : "ปิดใช้งาน Trigger สำรองข้อมูลอัตโนมัติรายสัปดาห์"
        }]);
        SpreadsheetApp.flush();
        return createJsonResponse({
          status: 'success',
          weeklyTrigger: statusObj,
          message: enable ? 'เปิดใช้งาน Auto-Backup รายสัปดาห์เรียบร้อยแล้ว' : 'ปิดใช้งาน Auto-Backup รายสัปดาห์แล้ว'
        });
      } catch (err) {
        return createJsonResponse({
          status: 'error',
          message: 'ไม่สามารถจัดการ Trigger ผ่าน Web App ได้โดยตรง (อาจต้องเปิดรันฟังก์ชัน installWeeklyBackupTrigger ในหน้า Apps Script Editor 1 ครั้งเพื่ออนุญาตสิทธิ์ Trigger): ' + err.toString()
        });
      }
    }

    // 7.14h ล้าง Session ที่หมดอายุทั้งหมด (pruneExpiredSessions — ADMIN เท่านั้น)
    if (action === "pruneExpiredSessions") {
      const user = verifyToken(ss, payload && payload.token);
      if (!user) {
        return createJsonResponse({ status: 'unauthorized', message: 'กรุณาเข้าสู่ระบบก่อน' });
      }
      if (user.role !== "ADMIN") {
        return createJsonResponse({ status: 'forbidden', message: 'เฉพาะผู้ดูแลระบบ (ADMIN) เท่านั้น' });
      }
      return withWriteLock(() => {
        const res = pruneAllExpiredSessionsCore(ss);
        if (res.removedCount > 0) {
          appendAuditLogs(ss, [{
            username: user.username,
            displayName: user.displayName,
            role: user.role,
            action: "SYSTEM_MAINTENANCE",
            projectId: "SYSTEM",
            mainCategory: "ระบบกลาง",
            subCategory: "ล้าง Sessions หมดอายุ",
            changedFields: `ล้าง Session ที่หมดอายุออก ${res.removedCount} รายการ (คงเหลือใช้งานอยู่ ${res.activeCount} รายการ)`
          }]);
          SpreadsheetApp.flush();
        }
        return createJsonResponse({
          status: 'success',
          ...res,
          message: res.removedCount > 0
            ? `ล้าง Session ที่หมดอายุออก ${res.removedCount} รายการเรียบร้อยแล้ว (เหลือที่ใช้งานอยู่ ${res.activeCount})`
            : `ไม่พบ Session หมดอายุที่ต้องล้าง (มีที่ใช้งานอยู่ ${res.activeCount} รายการ)`
        });
      });
    }

    // 7.14i เก็บถาวร Audit Log เก่าลง Drive (archiveAuditLogs — ADMIN เท่านั้น)
    if (action === "archiveAuditLogs") {
      const user = verifyToken(ss, payload && payload.token);
      if (!user) {
        return createJsonResponse({ status: 'unauthorized', message: 'กรุณาเข้าสู่ระบบก่อน' });
      }
      if (user.role !== "ADMIN") {
        return createJsonResponse({ status: 'forbidden', message: 'เฉพาะผู้ดูแลระบบ (ADMIN) เท่านั้น' });
      }
      return withWriteLock(() => {
        const keepLatest = payload && payload.keepLatest ? parseInt(payload.keepLatest, 10) : AUDIT_KEEP_LATEST_DEFAULT;
        const res = archiveAuditLogsCore(ss, user, keepLatest);
        return createJsonResponse(res);
      });
    }

    // 7.15 สถิติและทะเบียนประวัติบุคลากรกีฬา + หน้าใหม่ vs เดิม (getPersonnelAnalytics — Read-Only + PDPA)
    if (action === "getPersonnelAnalytics") {
      const user = verifyToken(ss, payload && payload.token);
      if (!user) {
        return createJsonResponse({ status: 'unauthorized', message: 'กรุณาเข้าสู่ระบบก่อนดูทะเบียนประวัติบุคลากรกีฬา' });
      }

      const rawSub = String((payload && payload.subCategory) || "").trim();
      const filters = {
        fiscalYear: String((payload && payload.fiscalYear) || "").trim(),
        subCategory: rawSub ? normalizeAssociationName(rawSub) : "",
        roleType: String((payload && payload.roleType) || "").trim(),
        trainingLevel: String((payload && payload.trainingLevel) || "").trim(),
        statusFilter: String((payload && payload.statusFilter) || "").trim(),
        searchQuery: String((payload && payload.searchQuery) || "").trim()
      };

      const cleanSearchCid = normalizeCitizenId(filters.searchQuery);
      const searchCidHash = cleanSearchCid.length >= 6 ? hashCitizenId(cleanSearchCid) : "";

      // Use script cache for default overview queries (no searchQuery, scoped by role/user + version)
      const cacheKey = (!filters.searchQuery && (user.role === "ADMIN" || user.role === "EXECUTIVE"))
        ? `SRTD_PERS_${getTraineeCacheVersion()}_${filters.fiscalYear}_${filters.roleType}_${filters.trainingLevel}_${filters.statusFilter}_${filters.subCategory.slice(0, 20)}`
        : "";
      if (cacheKey) {
        try {
          const cached = CacheService.getScriptCache().get(cacheKey);
          if (cached) {
            return ContentService.createTextOutput(cached).setMimeType(ContentService.MimeType.JSON);
          }
        } catch (e) {}
      }

      const projectMetaMap = loadProjectMetaMap(ss);
      const allRecords = loadAllTraineeRecords(ss, projectMetaMap);
      const masterCfg = loadMasterConfigCore(ss);
      const supportedYears = (masterCfg && Array.isArray(masterCfg.fiscalYears) && masterCfg.fiscalYears.length > 0)
        ? masterCfg.fiscalYears
        : ["2569", "2570", "2571"];
      const scopeFilterFn = (user.role === "ADMIN" || user.role === "EXECUTIVE")
        ? (() => true)
        : ((r) => canUserAccessScope(user, r.mainCategory, r.subCategory));

      const report = computePersonnelAnalyticsReport(allRecords, {
        scopeFilterFn: scopeFilterFn,
        fiscalYear: filters.fiscalYear,
        subCategory: filters.subCategory,
        roleType: filters.roleType,
        trainingLevel: filters.trainingLevel,
        statusFilter: filters.statusFilter,
        searchQuery: filters.searchQuery,
        searchCitizenHash: searchCidHash,
        supportedYears: supportedYears
      });

      const outObj = {
        status: 'success',
        hasAnyData: report.hasAnyData,
        kpi: report.kpi,
        yearlySeries: report.yearlySeries,
        demographics: report.demographics,
        byAssociation: report.byAssociation,
        directory: report.directory,
        totalMatchedPersons: report.totalMatchedPersons
      };
      const outJson = JSON.stringify(outObj);
      if (cacheKey && outJson.length < 95000) {
        try { CacheService.getScriptCache().put(cacheKey, outJson, DATA_CACHE_TTL_SEC); } catch (e) {}
      }
      return ContentService.createTextOutput(outJson).setMimeType(ContentService.MimeType.JSON);
    }

    // 7.15B สรุปยอดรวมบุคลากรหน้าใหม่ vs เดิม/Re-skill แบบไม่ระบุตัวตน (getPublicPersonnelSummary — PDPA-safe Aggregate Only)
    if (action === "getPublicPersonnelSummary") {
      const user = (payload && payload.token) ? verifyToken(ss, payload.token) : null;
      const isStaffScoped = Boolean(user && user.role === "STAFF");
      const cacheKey = !isStaffScoped ? `SRTD_PUB_PERS_SUM_${getTraineeCacheVersion()}` : "";
      if (cacheKey) {
        try {
          const cached = CacheService.getScriptCache().get(cacheKey);
          if (cached) {
            return ContentService.createTextOutput(cached).setMimeType(ContentService.MimeType.JSON);
          }
        } catch (e) {}
      }

      const projectMetaMap = loadProjectMetaMap(ss);
      const allRecords = loadAllTraineeRecords(ss, projectMetaMap);
      const masterCfg = loadMasterConfigCore(ss);
      const supportedYears = (masterCfg && Array.isArray(masterCfg.fiscalYears) && masterCfg.fiscalYears.length > 0)
        ? masterCfg.fiscalYears
        : ["2569", "2570", "2571"];
      const scopeFilterFn = isStaffScoped
        ? ((r) => canUserAccessScope(user, r.mainCategory, r.subCategory))
        : (() => true);

      const summaryObj = computePublicPersonnelSummary(allRecords, {
        scopeFilterFn: scopeFilterFn,
        supportedYears: supportedYears
      });
      summaryObj.scopedForStaff = isStaffScoped;
      const outJson = JSON.stringify(summaryObj);
      if (cacheKey && outJson.length < 95000) {
        try { CacheService.getScriptCache().put(cacheKey, outJson, DATA_CACHE_TTL_SEC); } catch (e) {}
      }
      return ContentService.createTextOutput(outJson).setMimeType(ContentService.MimeType.JSON);
    }

    // 7.16 บันทึก/ยกเลิกสถานะสมาคมไม่ได้รับงบประจำปี (setAssociationYearStatus — Write Lock + Scope Check)
    if (action === "setAssociationYearStatus") {
      const user = verifyToken(ss, payload && payload.token);
      if (!user) {
        return createJsonResponse({ status: 'unauthorized', message: 'กรุณาเข้าสู่ระบบก่อนบันทึกสถานะสมาคม' });
      }
      if (user.role === "EXECUTIVE") {
        return createJsonResponse({ status: 'forbidden', message: 'บัญชีผู้บริหาร (EXECUTIVE) ดูรายงานอย่างเดียว ไม่สามารถบันทึกสถานะได้' });
      }
      const fiscalYear = String((payload && payload.fiscalYear) || "").trim();
      const assocName = normalizeAssociationName(String((payload && payload.association) || "").trim());
      if (!assocName) {
        return createJsonResponse({ status: 'error', message: 'ไม่พบชื่อสมาคมกีฬา' });
      }
      if (!canUserAccessScope(user, "สมาคมกีฬา", assocName)) {
        return createJsonResponse({ status: 'forbidden', message: `คุณไม่มีสิทธิ์แก้ไขสถานะของ "${assocName}"` });
      }
      return withWriteLock(() => {
        const res = setAssocYearStatusCore(
          ss,
          fiscalYear,
          assocName,
          payload && payload.status,
          payload && payload.reason,
          user
        );
        return createJsonResponse(res);
      });
    }

    if (action && action !== "saveProjects") {
      return createJsonResponse({ status: 'error', message: `ไม่พบคำสั่ง "${action}" ในระบบ` });
    }

    // 8. บันทึก / แก้ไขข้อมูลโครงการ (saveProjects — ตรวจ Token & สิทธิ์ก่อน แล้วค่อยเข้าคิว Write Lock)
    const user = verifyToken(ss, payload && payload.token);
    if (!user) {
      return createJsonResponse({ status: 'unauthorized', message: 'กรุณาเข้าสู่ระบบก่อนบันทึกหรือแก้ไขข้อมูล' });
    }
    if (user.role === "EXECUTIVE") {
      return createJsonResponse({ status: 'forbidden', message: 'บัญชีผู้บริหาร (EXECUTIVE) มีสิทธิ์ดูรายงานและติดตามงานอย่างเดียว ไม่สามารถบันทึกหรือแก้ไขข้อมูลได้' });
    }

    let items = [];
    let isBatch = false;
    if (Array.isArray(payload)) {
      items = payload;
      isBatch = true;
    } else if (payload && Array.isArray(payload.items)) {
      items = payload.items;
      isBatch = Boolean(payload.isBatch || payload.items.length > 1);
    } else if (payload && payload.item && typeof payload.item === "object") {
      items = [payload.item];
      isBatch = false;
    } else if (payload && payload.projectId) {
      items = [payload];
      isBatch = false;
    }

    if (items.length === 0) {
      return createJsonResponse({ status: 'error', message: 'ไม่พบรายการข้อมูลโครงการที่จะบันทึก' });
    }

    return withWriteLock(() => {

    const sheet = ss.getSheetByName(SHEET_NAME) || ss.getSheets()[0];
    let values = sheet.getDataRange().getValues();
    let headers = values.length > 0 ? values[0].map(h => String(h || "").trim()) : [];

    // ตรวจสอบแผ่นงานว่างและเติมคอลัมน์มาตรฐานที่ขาดไว้ด้านขวาสุด
    if (headers.length === 0 || headers[0] === "") {
      sheet.clear();
      sheet.getRange(1, 1, 1, REQUIRED_HEADERS.length).setValues([REQUIRED_HEADERS]);
      headers = REQUIRED_HEADERS.slice();
      values = [headers];
    } else {
      const missingHeaders = REQUIRED_HEADERS.filter(h => headers.indexOf(h) === -1);
      if (missingHeaders.length > 0) {
        const startCol = headers.length + 1;
        sheet.getRange(1, startCol, 1, missingHeaders.length).setValues([missingHeaders]);
        headers = headers.concat(missingHeaders);
        values[0] = headers;
        for (let r = 1; r < values.length; r++) {
          while (values[r].length < headers.length) {
            values[r].push("");
          }
        }
      }
    }

    const mainCatColIdx = headers.indexOf("Main_Category");
    const subCatColIdx = headers.indexOf("Sub_Category");
    const evidenceColIdx = headers.indexOf("Evidence_File");
    const projectLevelColIdx = headers.indexOf("Project_Level");
    const trainingLevelColIdx = headers.indexOf("Training_Level");
    const lastUpdatedColIdx = headers.indexOf("Last_Updated");
    const updatedByColIdx = headers.indexOf("Updated_By");
    const tz = Session.getScriptTimeZone();
    const sheetTz = ss.getSpreadsheetTimeZone();

    // ตรวจสิทธิ์ รหัสซ้ำ และ Optimistic Conflict ทุกแถวแบบ Atomic ก่อนเขียนลงชีตแม้แต่แถวเดียว
    const forbiddenList = [];
    const renameErrors = [];
    let conflictInfo = null;
    items.forEach(item => {
      const cleanId = String(item.projectId || "").trim();
      const origId = String(item.originalProjectId || "").trim();
      const isRename = Boolean(origId && origId !== cleanId);
      if (!cleanId) return;
      const targetMain = sanitizeText(item.mainCategory) || "";
      const rawTargetSub = sanitizeText(item.subCategory) || "";
      const targetSub = targetMain.includes("สมาคมกีฬา") ? normalizeAssociationName(rawTargetSub) : rawTargetSub;
      if (!canUserAccessScope(user, targetMain, targetSub)) {
        forbiddenList.push(`${cleanId} (${targetSub || targetMain || 'ไม่ระบุสมาคม'})`);
        return;
      }
      if (isRename) {
        let origIdx = -1;
        let dupIdx = -1;
        for (let i = 1; i < values.length; i++) {
          const rowId = String(values[i][0] || "").trim();
          if (rowId === origId && origIdx === -1) origIdx = i;
          if (rowId === cleanId && dupIdx === -1) dupIdx = i;
        }
        if (origIdx === -1) {
          renameErrors.push(`ไม่พบโครงการเดิม "${origId}" ที่ต้องการเปลี่ยนรหัส`);
          return;
        }
        const oldMain = mainCatColIdx !== -1 ? String(values[origIdx][mainCatColIdx] || "").trim() : "";
        const oldSub = subCatColIdx !== -1 ? String(values[origIdx][subCatColIdx] || "").trim() : "";
        if (!canUserAccessScope(user, oldMain, oldSub)) {
          forbiddenList.push(`${origId} (ข้อมูลเดิมเป็นของ ${oldSub || oldMain})`);
        }
        if (dupIdx !== -1) {
          renameErrors.push(`รหัสโครงการใหม่ "${cleanId}" มีอยู่ในระบบแล้ว ไม่สามารถบันทึกทับได้`);
        }
        if (!isBatch && !conflictInfo && item.expectedLastUpdated && lastUpdatedColIdx !== -1) {
          if (!isSameTimestampCell(values[origIdx][lastUpdatedColIdx], item.expectedLastUpdated, tz, sheetTz)) {
            const curLastUpd = formatTimestampCell(values[origIdx][lastUpdatedColIdx], tz);
            const curBy = updatedByColIdx !== -1 ? String(values[origIdx][updatedByColIdx] || "").trim() : "";
            conflictInfo = { id: origId, updatedBy: curBy, lastUpdated: curLastUpd };
          }
        }
      } else {
        for (let i = 1; i < values.length; i++) {
          if (String(values[i][0] || "").trim() === cleanId) {
            const oldMain = mainCatColIdx !== -1 ? String(values[i][mainCatColIdx] || "").trim() : "";
            const oldSub = subCatColIdx !== -1 ? String(values[i][subCatColIdx] || "").trim() : "";
            if (!canUserAccessScope(user, oldMain, oldSub)) {
              forbiddenList.push(`${cleanId} (ข้อมูลเดิมเป็นของ ${oldSub || oldMain})`);
            }
            if (!isBatch && !conflictInfo && item.expectedLastUpdated && lastUpdatedColIdx !== -1) {
              if (!isSameTimestampCell(values[i][lastUpdatedColIdx], item.expectedLastUpdated, tz, sheetTz)) {
                const curLastUpd = formatTimestampCell(values[i][lastUpdatedColIdx], tz);
                const curBy = updatedByColIdx !== -1 ? String(values[i][updatedByColIdx] || "").trim() : "";
                conflictInfo = { id: cleanId, updatedBy: curBy, lastUpdated: curLastUpd };
              }
            }
            break;
          }
        }
      }
    });

    if (forbiddenList.length > 0) {
      return createJsonResponse({
        status: 'forbidden',
        message: `คุณไม่มีสิทธิ์บันทึกหรือแก้ไขข้อมูลรายการ: ${forbiddenList.slice(0, 3).join(', ')}${forbiddenList.length > 3 ? ` และอีก ${forbiddenList.length - 3} รายการ` : ''}`
      });
    }
    if (renameErrors.length > 0) {
      return createJsonResponse({
        status: 'error',
        message: renameErrors[0]
      });
    }
    if (conflictInfo) {
      return createJsonResponse({
        status: 'conflict',
        message: `ข้อมูลโครงการ ${conflictInfo.id} ถูกแก้ไขโดย ${conflictInfo.updatedBy || 'เจ้าหน้าที่ท่านอื่น'} เมื่อ ${conflictInfo.lastUpdated}`,
        latestUpdatedBy: conflictInfo.updatedBy,
        latestLastUpdated: conflictInfo.lastUpdated
      });
    }

    const initialRowCount = values.length;
    const updatedRowIndices = new Set();
    const rowsToAppend = [];
    const auditEntries = [];
    const renamedPairs = [];
    const actorLabel = `${user.displayName} (${user.username})`;
    let processedCount = 0;
    let lastSavedTimestamp = "";

    function processSingleItem(item) {
      const cleanId = String(item.projectId || "").trim();
      if (!cleanId) return;

      let fileUrl = "";
      if (item.pdfBase64 && item.pdfFileName) {
        try {
          const folder = DriveApp.getFolderById(FOLDER_ID);
          const blob = Utilities.newBlob(
            Utilities.base64Decode(item.pdfBase64),
            MimeType.PDF,
            item.pdfFileName
          );
          const file = folder.createFile(blob);
          file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
          fileUrl = file.getUrl();
        } catch (err) {
          console.error("สร้างไฟล์ PDF ไม่สำเร็จ: " + err);
        }
      }

      const origId = String(item.originalProjectId || "").trim();
      const isRename = Boolean(origId && origId !== cleanId);
      const lookupId = isRename ? origId : cleanId;
      if (isRename) {
        renamedPairs.push({ from: origId, to: cleanId });
      }
      let matchIdx = -1;
      for (let i = 1; i < values.length; i++) {
        if (String(values[i][0] || "").trim() === lookupId) {
          matchIdx = i;
          break;
        }
      }

      const oldObj = {};
      if (matchIdx !== -1) {
        headers.forEach((h, idx) => {
          oldObj[h] = formatAuditCell(values[matchIdx][idx], tz);
        });
      }

      const timestamp = Utilities.formatDate(new Date(), tz, "yyyy-MM-dd HH:mm:ss");
      lastSavedTimestamp = timestamp;
      const newObj = {};

      const rowData = headers.map((header, colIdx) => {
        let cellVal;
        switch (header) {
          case "ID": cellVal = cleanId; break;
          case "Main_Category": cellVal = sanitizeText(item.mainCategory) || ""; break;
          case "Sub_Category": {
            const mCat = sanitizeText(item.mainCategory) || "";
            const rawSub = sanitizeText(item.subCategory) || "";
            cellVal = mCat.includes("สมาคมกีฬา") ? normalizeAssociationName(rawSub) : rawSub;
            break;
          }
          case "Project_Activity": cellVal = sanitizeText(item.projectActivity) || "-"; break;
          case "Project_Name": cellVal = sanitizeText(item.projectName) || "-"; break;
          case "Location": cellVal = sanitizeText(item.location) || "-"; break;
          case "Start_Date": cellVal = normalizeDateStringToAD(item.startDate, tz) || "-"; break;
          case "End_Date": cellVal = normalizeDateStringToAD(item.endDate, tz) || "-"; break;
          case "Target_People": cellVal = toSafeNumber(item.targetPeople); break;
          case "Passed_People": cellVal = toSafeNumber(item.passedPeople); break;
          case "Approved_Budget": cellVal = toSafeNumber(item.approvedBudget); break;
          case "Used_Budget": cellVal = toSafeNumber(item.usedBudget); break;
          case "Operation_Status": cellVal = item.operationStatus || ""; break;
          case "Payment_Status": cellVal = item.paymentStatus || ""; break;
          case "Evidence_File":
            if (fileUrl !== "") {
              cellVal = fileUrl;
            } else if (matchIdx !== -1 && evidenceColIdx !== -1) {
              cellVal = values[matchIdx][evidenceColIdx] || "";
            } else {
              cellVal = "";
            }
            break;
          case "Last_Updated": cellVal = timestamp; break;
          case "Project_Level":
            if (item.projectLevel !== undefined && item.projectLevel !== null && String(item.projectLevel).trim() !== "") {
              cellVal = sanitizeText(String(item.projectLevel).trim());
            } else if (matchIdx !== -1 && projectLevelColIdx !== -1) {
              cellVal = values[matchIdx][projectLevelColIdx] || "";
            } else {
              cellVal = "";
            }
            break;
          case "Training_Level":
            if (item.trainingLevel !== undefined && item.trainingLevel !== null && String(item.trainingLevel).trim() !== "") {
              cellVal = sanitizeText(String(item.trainingLevel).trim());
            } else if (matchIdx !== -1 && trainingLevelColIdx !== -1) {
              cellVal = values[matchIdx][trainingLevelColIdx] || "";
            } else {
              cellVal = "";
            }
            break;
          case "Updated_By": cellVal = actorLabel; break;
          default:
            cellVal = (matchIdx !== -1 && values[matchIdx][colIdx] !== undefined) ? values[matchIdx][colIdx] : "";
            break;
        }
        newObj[header] = String(cellVal === null || cellVal === undefined ? "" : cellVal).trim();
        return cellVal;
      });

      if (matchIdx !== -1) {
        values[matchIdx] = rowData;
        if (matchIdx < initialRowCount) {
          updatedRowIndices.add(matchIdx);
        } else {
          rowsToAppend[matchIdx - initialRowCount] = rowData;
        }
        const diffStr = computeProjectDiff(oldObj, newObj);
        auditEntries.push({
          timestamp: timestamp,
          username: user.username,
          displayName: user.displayName,
          role: user.role,
          action: isBatch ? "BATCH_IMPORT" : "UPDATE",
          projectId: cleanId,
          mainCategory: newObj.Main_Category || "",
          subCategory: newObj.Sub_Category || "",
          changedFields: diffStr || "บันทึกซ้ำ (ไม่มีค่าเปลี่ยนแปลง)"
        });
      } else {
        values.push(rowData);
        rowsToAppend.push(rowData);
        auditEntries.push({
          timestamp: timestamp,
          username: user.username,
          displayName: user.displayName,
          role: user.role,
          action: isBatch ? "BATCH_IMPORT" : "CREATE",
          projectId: cleanId,
          mainCategory: newObj.Main_Category || "",
          subCategory: newObj.Sub_Category || "",
          changedFields: `สร้างโครงการใหม่ (${newObj.Sub_Category || '-'}, งบอนุมัติ ${toSafeNumber(item.approvedBudget).toLocaleString()} บาท)`
        });
      }

      processedCount++;
    }

    items.forEach(item => processSingleItem(item));

    updatedRowIndices.forEach(idx => {
      sheet.getRange(idx + 1, 1, 1, headers.length).setValues([values[idx]]);
    });

    if (rowsToAppend.length > 0) {
      sheet.getRange(initialRowCount + 1, 1, rowsToAppend.length, headers.length).setValues(rowsToAppend);
    }

    renamedPairs.forEach(pair => {
      try { cascadeRenameProjectTrainees(pair.from, pair.to, actorLabel); } catch (err) {}
    });

    appendAuditLogs(ss, auditEntries);
    SpreadsheetApp.flush();
    invalidateDataCache();

    if (isBatch) {
      return createJsonResponse({
        status: 'success',
        message: `นำเข้าข้อมูล ${processedCount} รายการสำเร็จ`,
        updatedBy: actorLabel
      });
    } else {
      return createJsonResponse({
        status: 'success',
        message: 'บันทึกข้อมูลเรียบร้อยแล้ว',
        updatedBy: actorLabel,
        lastUpdated: lastSavedTimestamp
      });
    }
    });

  } catch (error) {
    return createJsonResponse({ status: 'error', message: error.toString() });
  }
}
