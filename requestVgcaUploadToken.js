import { CONFIG, getAuthHeaders } from "./config.js";
import { readResponseSafe } from "./util.js";

export async function requestVgcaUploadToken(fileEntryId, dossierFileId = "0") {
  const params = new URLSearchParams({
    fileEntryId: String(fileEntryId),
    dossierFileId: String(dossierFileId ?? "0"),
  });

  const url = `${CONFIG.baseUrl}/o/rest/v2/vgca/upload-token?${params.toString()}`;

  const res = await fetch(url, {
    method: "POST",
    headers: {
      ...getAuthHeaders(),
      "content-type": "application/x-www-form-urlencoded",
    },
  });

  const { rawText, data } = await readResponseSafe(res);
  if (!res.ok) {
    throw new Error(`vgca/upload-token lỗi (${res.status}): ${rawText}`);
  }

  return data;
}