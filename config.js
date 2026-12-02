// ============================================================================
// CẤU HÌNH (Cập nhật theo phiên làm việc & hồ sơ thực tế)
// ============================================================================
import "dotenv/config"


const outputData = {
  namePDF: "104.LÝ VĂN CHÍNH.pdf",
  formFields: {
    fileName: "Quyết định hưởng chế độ trợ cấp một lần",
    serviceCode: "1.001715",
    issueDate: "31/03/2010",
    ownerType: "1",
    ownerNo: "",
    ownerName: "LÝ VĂN CHÍNH",
    ownerDate: "00/00/1951",
    codeNumber: "366",
    codeNotation: "/QĐ-BTL",
    abstractSS:
      "QĐ- V/v trợ cấp một lần đối với quân nhân tham gia kháng chiến chống Mỹ cứu nước theo Quyết định số 142/2008/QĐ-TTg ngày 27/10/2008 của Thủ tướng Chính phủ",
    partNo: "TP03",
    dossierNo: "G11.08-261120-104",
    otherDepartmentIssue: "Quân khu 1",
    isActive: "1",
  },
};
const CONFIG = {
  baseUrl: "https://motcua.mod.gov.vn",
  groupId: "272638",
  wssVgcaUrl: "wss://127.0.0.1:8987/SignApproved",
  wsTimeoutMs: 90000,

  // Nên đặt qua biến môi trường: MOTCUA_TOKEN và MOTCUA_COOKIE
  token: process.env.MOTCUA_TOKEN || "Q29CAFM3DpJa2ymU",
  cookie:
    process.env.MOTCUA_COOKIE ||
    "COOKIE_SUPPORT=true; GUEST_LANGUAGE_ID=en_US; NSC_WJQ_10.69.58.10_NDEU_443=ffffffff094d241945525d5f4f58455e445a4a4229a0; JSESSIONID=FF8C890A3D1F1C965873758F431EB0D7; COMPANY_ID=20099; ID=70317275484364416446526d6b4a49632b775a5873673d3d",

  // Đường dẫn file PDF cần upload và ký
  localFilePath: `./current_pdf/${outputData.namePDF}`,

  // Dữ liệu các trường trên form cập nhật (chỉnh theo từng hồ sơ)
  formFields:outputData.formFields,
  folderConfig: {
    folderIds: "41616",
    originality: "3",
    govAgencyCode: "G11_03_001_02_01",
  },
};




export function getAuthHeaders() {
  return {
    accept: "application/json, text/plain, */*",
    "accept-language": "vi-VN,vi;q=0.9,fr-FR;q=0.8,fr;q=0.7,en-US;q=0.6,en;q=0.5",
    groupid: CONFIG.groupId,
    token: CONFIG.token,
    cookie: CONFIG.cookie,
    Referer: `${CONFIG.baseUrl}/web/mot-cua-bo-quoc-phong/qlkdl`,
  };
}



export {
    CONFIG,
    outputData
}