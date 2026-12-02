import { CONFIG, getAuthHeaders } from "./config.js";
import { readResponseSafe } from "./util.js";

function extractDossierNo(data, rawText) {
  if (data && typeof data === "object") {
    // Ưu tiên bóc tách key generateDossierNo từ response
    const candidate =
      data.generateDossierNo ??
      data.dossierNo ??
      data.dossier_no ??
      data.suggestDossierNo ??
      "";

    if (typeof candidate === "string" && candidate.trim()) {
      return candidate.trim();
    }
  }

  // Phân tích nếu data là chuỗi JSON
  if (typeof data === "string") {
    try {
      const parsed = JSON.parse(data);
      if (parsed && parsed.generateDossierNo) {
        return parsed.generateDossierNo.trim();
      }
    } catch {
      // Bỏ qua nếu không phải JSON string
    }
  }

  return (rawText ?? "").replace(/^"+|"+$/g, "").trim();
}

/**
 * Lấy mã hồ sơ (dossierNo) gợi ý/mặc định từ hệ thống
 */
export async function suggestDossierNo() {
  const url = `${CONFIG.baseUrl}/o/rest/v2/filestoregov/suggest-dossierno`;

  const res = await fetch(url, {
    method: "GET",
    headers: {
      ...getAuthHeaders(),
    },
  });

  const { rawText, data } = await readResponseSafe(res);
  if (!res.ok) {
    throw new Error(`Lấy dossierNo gợi ý lỗi (${res.status}): ${rawText}`);
  }

  const dossierNo = extractDossierNo(data, rawText);
  return { dossierNo, data, rawText };
}