import { CONFIG, getAuthHeaders } from "./config.js";
import { readResponseSafe } from "./util.js";

// ============================================================================
// 4. CẬP NHẬT / LƯU FORM GIẤY TỜ (/filestoregov/{id}/update)
// ============================================================================
export async function updateFileStoreGov(fileStoreGovId, fields) {
  if (!fileStoreGovId) {
    throw new Error("Thiếu fileStoreGovId khi gọi updateFileStoreGov");
  }

  const formData = new FormData();
  for (const [key, value] of Object.entries(fields || {})) {
    formData.append(key, value === undefined || value === null ? "" : String(value));
  }

  // Loại bỏ content-type cũ (nếu có) để fetch tự đặt multipart/form-data kèm boundary đúng
  const headers = { ...getAuthHeaders() };
  delete headers["content-type"];
  delete headers["Content-Type"];

  const url = `${CONFIG.baseUrl}/o/rest/v2/filestoregov/${encodeURIComponent(fileStoreGovId)}/update`;

  const res = await fetch(url, {
    method: "POST",
    headers,
    body: formData,
  });

  const { rawText, data } = await readResponseSafe(res);
  if (!res.ok) {
    throw new Error(`filestoregov/update lỗi (${res.status}): ${rawText}`);
  }
  return data;
}