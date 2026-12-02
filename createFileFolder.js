import { CONFIG, getAuthHeaders } from "./config.js";
import { readResponseSafe } from "./util.js";

/**
 * Thêm hồ sơ/file vào thư mục (folder) sau khi cập nhật thành công
 * @param {string|number} fileStoreGovId - ID hồ sơ (ví dụ: 3561400)
 * @param {object} extraParams - { folderIds, originality, dossierNo, serviceCode, govAgencyCode }
 */
export async function createFileFolder(fileStoreGovId, extraParams = {}) {
  const url = `${CONFIG.baseUrl}/o/rest/v2/filestoregovfolder/createFileFolder`;

  const params = new URLSearchParams({
    fileStoreIds: String(fileStoreGovId),
    folderIds: String(extraParams.folderIds ?? CONFIG.folderConfig?.folderIds ?? ""),
    originality: String(extraParams.originality ?? CONFIG.folderConfig?.originality ?? ""),
    dossierNo: String(extraParams.dossierNo ?? CONFIG.formFields?.dossierNo ?? ""),
    serviceCode: String(extraParams.serviceCode ?? CONFIG.formFields?.serviceCode ?? ""),
    govAgencyCode: String(extraParams.govAgencyCode ?? CONFIG.folderConfig?.govAgencyCode ?? ""),
  });

  const res = await fetch(url, {
    method: "POST",
    headers: {
      ...getAuthHeaders(),
      "content-type": "application/x-www-form-urlencoded;charset=UTF-8",
    },
    body: params.toString(),
  });

  const { rawText, data } = await readResponseSafe(res);
  if (!res.ok) {
    throw new Error(`Add vào folder lỗi (${res.status}): ${rawText}`);
  }

  return data ?? rawText;
}