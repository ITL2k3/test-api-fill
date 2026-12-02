export async function readResponseSafe(res) {
  const rawText = await res.text();
  let data = rawText;
  try {
    data = JSON.parse(rawText);
  } catch {
    // Giữ nguyên chuỗi nếu không phải JSON
  }
  return { rawText, data };
}

export function parseFileServerInfo(fileServerField) {
  if (!fileServerField) return null;
  if (typeof fileServerField === "object") return fileServerField;
  if (typeof fileServerField === "string" && fileServerField.trim()) {
    try {
      return JSON.parse(fileServerField);
    } catch (err) {
      console.warn("⚠️ Không thể JSON.parse FileServer:", fileServerField, err);
      return null;
    }
  }
  return null;
}



import fs from "node:fs";
import path from "node:path";
import { suggestDossierNo } from "./suggestDossierNo.js";

/**
 * Chuẩn hóa input ngày/năm sinh về dạng xx/yy/zzzz
 */
function formatBirthDate(inputDate) {
  if (!inputDate) return "00/00/1900";
  const str = String(inputDate).trim();
  // Nếu người dùng chỉ nhập 4 chữ số năm (ví dụ "1953" hoặc "1985")
  if (/^\d{4}$/.test(str)) {
    return `00/00/${str}`;
  }
  // Nếu đã đúng định dạng dd/mm/yyyy
  return str;
}

/**
 * Tự động đổi tên file trong current_pdf và tạo bộ payload động
 * @param {string} rawInputName - Ví dụ: "105.Nguyễn Văn A" hoặc "105 Nguyễn Văn A"
 * @param {string} birthInput - Ví dụ: "1953" hoặc "15/05/1953"
 */
export async function prepareProfileData(rawInputName, birthInput) {
  const pdfDir = path.resolve("./current_pdf");

  // 1. Tách STT và Tên người hưởng
  // Hỗ trợ cả dấu chấm hoặc khoảng trắng phân cách: "105.Nguyễn Văn A" hoặc "105 Nguyễn Văn A"
  const match = rawInputName.trim().match(/^(\d+)[.\s]+(.+)$/);
  if (!match) {
    throw new Error(`Định dạng input không hợp lệ: "${rawInputName}". Cần có dạng "105.Nguyễn Văn A"`);
  }

  const stt = match[1]; // "105"
  const ownerName = match[2].trim(); // "Nguyễn Văn A"
  const targetFileName = `${stt}.${ownerName}.pdf`; // "105.Nguyễn Văn A.pdf"
  const targetFilePath = path.join(pdfDir, targetFileName);

  // 2. Tìm và rename file PDF trong thư mục current_pdf
  const files = await fs.promises.readdir(pdfDir);
  const pdfFiles = files.filter((f) => f.toLowerCase().endsWith(".pdf"));

  // Nếu file đã đúng tên targetFileName thì giữ nguyên, ngược lại đổi tên file PDF đầu tiên tìm thấy
  if (!files.includes(targetFileName)) {
    if (pdfFiles.length === 0) {
      throw new Error(`Không tìm thấy file .pdf nào trong thư mục ${pdfDir}`);
    }
    const oldFilePath = path.join(pdfDir, pdfFiles[0]);
    await fs.promises.rename(oldFilePath, targetFilePath);
    console.log(`🔄 Đã đổi tên file: ${pdfFiles[0]} -> ${targetFileName}`);
  }

  // 3. Lấy dossierNo mặc định từ API và thay thế đuôi bằng STT
  const suggested = await suggestDossierNo();
  const rawDossierNo = suggested.dossierNo || "G11.08-261120-000000";
  
  // Tách lấy phần tiền tố (ví dụ "G11.08-261120-") và ghép STT mới vào
  const lastDashIndex = rawDossierNo.lastIndexOf("-");
  const dossierPrefix = lastDashIndex !== -1 ? rawDossierNo.substring(0, lastDashIndex + 1) : rawDossierNo;
  const dossierNo = `${dossierPrefix}${stt}`;

  // 4. Trả về đối tượng dữ liệu hoàn chỉnh
  return {
    stt,
    namePDF: targetFileName,
    localFilePath: `./current_pdf/${targetFileName}`,
    dossierNo: dossierNo,
    formFields: {
      fileName: "Quyết định hưởng chế độ trợ cấp một lần",
      serviceCode: "1.001715",
      issueDate: "31/03/2010",
      ownerType: "1",
      ownerNo: "",
      ownerName: ownerName,
      ownerDate: formatBirthDate(birthInput),
      codeNumber: "366",
      codeNotation: "/QĐ-BTL",
      abstractSS:
        "QĐ- V/v trợ cấp một lần đối với quân nhân tham gia kháng chiến chống Mỹ cứu nước theo Quyết định số 142/2008/QĐ-TTg ngày 27/10/2008 của Thủ tướng Chính phủ",
      partNo: "TP03",
      dossierNo: dossierNo,
      otherDepartmentIssue: "Quân khu 1",
      isActive: "1",
    },
  };
}