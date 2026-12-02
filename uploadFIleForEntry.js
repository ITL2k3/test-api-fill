// ============================================================================
// 1. UPLOAD FILE LÊN HỆ THỐNG -> LẤY fileEntryId & fileStoreGovId
// ============================================================================

import { getAuthHeaders } from "./config.js";
import { readResponseSafe } from "./util.js";
import fs from "node:fs";
import path from "node:path";
import { CONFIG } from "./config.js";
export async function uploadFileForEntry(localFilePath) {
  const resolvedPath = path.resolve(localFilePath);
  const fileBuffer = await fs.promises.readFile(resolvedPath);
  const fileName = path.basename(resolvedPath);

  const formData = new FormData();
  formData.append(
    "attachment",
    new Blob([fileBuffer], { type: "application/pdf" }),
    fileName
  );
  formData.append("fileName", fileName);

  const url = `${CONFIG.baseUrl}/o/rest/v2/filestore/uploadforfileentry`;
  
  console.log(getAuthHeaders())
  const res = await fetch(url, {
    method: "POST",
    headers: {
      ...getAuthHeaders(),
      // Không tự set content-type để FormData tự sinh boundary
    },
    body: formData,
  });

  const { rawText, data } = await readResponseSafe(res);
  if (!res.ok) {
    throw new Error(`Upload file lỗi (${res.status}): ${rawText}`);
  }
  return { data, fileName };
}