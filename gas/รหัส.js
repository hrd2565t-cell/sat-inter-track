// กำหนด Folder ID สำหรับเก็บไฟล์ PDF หลักฐาน
const FOLDER_ID = "1KMz829UvCp5jysccJ9AuUTKgpN_78fCd";
// กำหนดชื่อแผ่นงาน (Sheet) ที่ต้องการเก็บข้อมูล
const SHEET_NAME = "Data";

// โครงสร้างคอลัมน์มาตรฐาน (Smart Headers)
const REQUIRED_HEADERS = [
  "ID", "Main_Category", "Sub_Category", "Project_Activity", "Project_Name",
  "Location", "Start_Date", "End_Date", "Target_People", "Passed_People",
  "Approved_Budget", "Used_Budget", "Operation_Status", "Payment_Status",
  "Evidence_File", "Last_Updated", "Project_Level", "Training_Level"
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

// ฟังก์ชันแปลงตัวเลขอย่างปลอดภัย (รองรับกรณีมีลูกน้ำคั่น)
function toSafeNumber(val) {
  if (val === null || val === undefined || val === "") return 0;
  const num = Number(String(val).replace(/,/g, '').trim());
  return isNaN(num) ? 0 : num;
}

// ฟังก์ชันช่วยส่งค่า JSON กลับหน้าเว็บ
function createJsonResponse(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function doGet(e) {
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = ss.getSheetByName(SHEET_NAME) || ss.getSheets()[0];
    const data = sheet.getDataRange().getValues();

    if (data.length === 0 || String(data[0][0] || "").trim() === "") {
      return createJsonResponse({ status: 'success', data: [] });
    }

    const headers = data.shift();
    const tz = Session.getScriptTimeZone();

    const result = data
      .filter(row => String(row[0] || "").trim() !== "") // กรองแถวว่างออก
      .map(row => {
        let obj = {};
        headers.forEach((header, index) => {
          const cleanHeader = String(header || "").trim();
          if (!cleanHeader) return;
          let value = row[index];
          if (value instanceof Date) {
            const fmt = (cleanHeader === "Last_Updated") ? "yyyy-MM-dd HH:mm:ss" : "yyyy-MM-dd";
            value = Utilities.formatDate(value, tz, fmt);
          }
          obj[cleanHeader] = value;
        });
        return obj;
      });

    return createJsonResponse({ status: 'success', data: result });
  } catch (error) {
    return createJsonResponse({ status: 'error', message: error.toString() });
  }
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  // รอคิวสูงสุด 15 วินาที เพื่อรองรับเจ้าหน้าที่บันทึกข้อมูลพร้อมกันหลายคน
  if (!lock.tryLock(15000)) {
    return createJsonResponse({
      status: 'locked',
      message: 'ระบบกำลังประมวลผลข้อมูลของเจ้าหน้าที่ท่านอื่นอยู่ กรุณารอสักครู่แล้วลองใหม่'
    });
  }

  try {
    if (!e || !e.postData || !e.postData.contents) {
      return createJsonResponse({ status: 'error', message: 'ไม่พบข้อมูลที่ส่งมา (Empty Payload)' });
    }

    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = ss.getSheetByName(SHEET_NAME) || ss.getSheets()[0];
    let values = sheet.getDataRange().getValues();

    let headers = values.length > 0 ? values[0].map(h => String(h || "").trim()) : [];

    // ตรวจสอบแผ่นงานว่างอย่างรัดกุม และเติมเฉพาะคอลัมน์มาตรฐานที่ยังขาดไว้ด้านขวาสุดโดยไม่ทับตำแหน่งเดิม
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

    const payload = JSON.parse(e.postData.contents);
    const items = Array.isArray(payload) ? payload : [payload];
    const isBatch = Array.isArray(payload);

    const initialRowCount = values.length; // จำนวนแถวที่มีอยู่ในชีตจริงก่อนเริ่มรอบนี้ (รวมหัวตาราง)
    const updatedRowIndices = new Set();   // เก็บ index ของแถวเดิมที่ถูกแก้ไข (0-based)
    const rowsToAppend = [];               // รวบรวมแถวใหม่ทั้งหมดเพื่อเขียนลงชีตครั้งเดียว
    const evidenceColIdx = headers.indexOf("Evidence_File");
    const projectLevelColIdx = headers.indexOf("Project_Level");
    const trainingLevelColIdx = headers.indexOf("Training_Level");
    const tz = Session.getScriptTimeZone();
    let processedCount = 0;

    function processSingleItem(item) {
      const cleanId = String(item.projectId || "").trim();
      if (!cleanId) return; // ป้องกันข้อมูลที่ไม่มีรหัส ID ทับแถวว่าง

      let fileUrl = "";

      // สร้างไฟล์ PDF ลง Google Drive (ถ้ามีการอัปโหลดแนบมา)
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

      // ค้นหาแถวเดิมหลังจากได้รับ Lock แล้ว (0-based index ใน values)
      let matchIdx = -1;
      for (let i = 1; i < values.length; i++) {
        if (String(values[i][0] || "").trim() === cleanId) {
          matchIdx = i;
          break;
        }
      }

      const timestamp = Utilities.formatDate(new Date(), tz, "yyyy-MM-dd HH:mm:ss");

      // เตรียมข้อมูลให้ตรงตำแหน่งหัวคอลัมน์จริงในชีต
      const rowData = headers.map((header, colIdx) => {
        switch (header) {
          case "ID": return cleanId;
          case "Main_Category": return sanitizeText(item.mainCategory) || "";
          case "Sub_Category": return sanitizeText(item.subCategory) || "";
          case "Project_Activity": return sanitizeText(item.projectActivity) || "-";
          case "Project_Name": return sanitizeText(item.projectName) || "-";
          case "Location": return sanitizeText(item.location) || "-";
          case "Start_Date": return item.startDate || "-";
          case "End_Date": return item.endDate || "-";
          case "Target_People": return toSafeNumber(item.targetPeople);
          case "Passed_People": return toSafeNumber(item.passedPeople);
          case "Approved_Budget": return toSafeNumber(item.approvedBudget);
          case "Used_Budget": return toSafeNumber(item.usedBudget);
          case "Operation_Status": return item.operationStatus || "";
          case "Payment_Status": return item.paymentStatus || "";
          case "Evidence_File":
            if (fileUrl !== "") {
              return fileUrl;
            } else if (matchIdx !== -1 && evidenceColIdx !== -1) {
              // คงลิงก์ไฟล์หลักฐานเดิมไว้เมื่อไม่ได้อัปโหลดไฟล์ใหม่
              return values[matchIdx][evidenceColIdx] || "";
            }
            return "";
          case "Last_Updated": return timestamp;
          case "Project_Level":
            if (item.projectLevel !== undefined && item.projectLevel !== null && String(item.projectLevel).trim() !== "") {
              return sanitizeText(String(item.projectLevel).trim());
            } else if (matchIdx !== -1 && projectLevelColIdx !== -1) {
              return values[matchIdx][projectLevelColIdx] || "";
            }
            return "";
          case "Training_Level":
            if (item.trainingLevel !== undefined && item.trainingLevel !== null && String(item.trainingLevel).trim() !== "") {
              return sanitizeText(String(item.trainingLevel).trim());
            } else if (matchIdx !== -1 && trainingLevelColIdx !== -1) {
              return values[matchIdx][trainingLevelColIdx] || "";
            }
            return "";
          default:
            return (matchIdx !== -1 && values[matchIdx][colIdx] !== undefined) ? values[matchIdx][colIdx] : "";
        }
      });

      if (matchIdx !== -1) {
        values[matchIdx] = rowData;
        if (matchIdx < initialRowCount) {
          updatedRowIndices.add(matchIdx);
        } else {
          // กรณีมี ID ซ้ำภายในไฟล์ Batch เดียวกัน ให้ทับในคิวแถวใหม่เลย
          rowsToAppend[matchIdx - initialRowCount] = rowData;
        }
      } else {
        values.push(rowData);
        rowsToAppend.push(rowData);
      }

      processedCount++;
    }

    items.forEach(item => processSingleItem(item));

    // เขียนแถวเดิมที่มีการแก้ไขกลับลงชีต
    updatedRowIndices.forEach(idx => {
      sheet.getRange(idx + 1, 1, 1, headers.length).setValues([values[idx]]);
    });

    // เขียนแถวใหม่ทั้งหมดรวดเดียวใน 1 คำสั่ง (ลดเวลาถือ Lock ลงมาก)
    if (rowsToAppend.length > 0) {
      sheet.getRange(initialRowCount + 1, 1, rowsToAppend.length, headers.length).setValues(rowsToAppend);
    }

    // 🌟 บังคับให้ Google Sheets บันทึกลงไฟล์จริงทันทีก่อนปลดล็อกให้คนถัดไป
    SpreadsheetApp.flush();

    if (isBatch) {
      return createJsonResponse({
        status: 'success',
        message: `นำเข้าข้อมูล ${processedCount} รายการสำเร็จ`
      });
    } else {
      return createJsonResponse({
        status: 'success',
        message: 'บันทึกข้อมูลเรียบร้อยแล้ว'
      });
    }

  } catch (error) {
    return createJsonResponse({ status: 'error', message: error.toString() });
  } finally {
    lock.releaseLock();
  }
}