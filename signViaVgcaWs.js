import WebSocket from "ws";
import { CONFIG } from "./config.js";

/**
 * Ký file trực tiếp trên server cổng Một cửa thông qua VGCA SignToken WebSocket
 * @param {object} params
 * @param {string} params.secretKey - secretKey lấy từ /o/rest/v2/vgca/upload-token
 * @param {string|number} params.fileEntryId - fileEntryId lấy từ uploadforfileentry
 * @param {string|number} [params.groupId] - groupId (mặc định lấy từ CONFIG hoặc 272638)
 */
export function signViaVgcaWs({ secretKey, fileEntryId, groupId }) {
  return new Promise((resolve, reject) => {
    if (!secretKey) {
      return reject(new Error("Thiếu secretKey để ký số VGCA"));
    }
    if (!fileEntryId) {
      return reject(new Error("Thiếu fileEntryId để ký số VGCA"));
    }

    const wsUrl = CONFIG.wssVgcaUrl || "wss://127.0.0.1:8987/SignApproved";
    const baseUrl = CONFIG.baseUrl || "https://motcua.mod.gov.vn";
    const gid = groupId || CONFIG.groupId || "272638";
    const timeoutMs = CONFIG.wsTimeoutMs || 90000;

    const ws = new WebSocket(wsUrl, {
      rejectUnauthorized: false,
      headers: {
        Origin: baseUrl,
      },
    });

    let settled = false;
    let receivedResult = null;
    let closeTimer = null;

    const timer = setTimeout(() => {
      if (!settled) {
        settled = true;
        clearTimeout(closeTimer);
        try {
          ws.close();
        } catch {}
        reject(new Error(`Hết thời gian chờ ký số VGCA sau ${timeoutMs}ms`));
      }
    }, timeoutMs);

    const cleanup = () => {
      clearTimeout(timer);
      clearTimeout(closeTimer);
    };

    const finish = () => {
      if (settled) return;
      settled = true;
      cleanup();
      setTimeout(() => resolve(receivedResult), 500);
    };

    ws.on("open", () => {
      const payload = {
        FileUploadHandler: `${baseUrl}/o/rest/v2/vgca/fileupload?groupId=${gid}`,
        SessionId: `vgcaKey=${secretKey}`,
        FileName: `${baseUrl}/o/rest/v2/filestore/viewFile/${fileEntryId}?groupId=${gid}`,
      };
      ws.send(JSON.stringify(payload));
    });

    ws.on("message", (rawData) => {
      const text = rawData.toString("utf8");
      let parsed = text;
      try {
        parsed = JSON.parse(text);
      } catch {}

      receivedResult = parsed;

      if (!settled) {
        if (ws.readyState === WebSocket.CLOSED) {
          finish();
        } else {
          closeTimer = setTimeout(finish, 1200);
          try {
            ws.close();
          } catch {
            finish();
          }
        }
      }
    });

    ws.on("error", (err) => {
      if (!settled) {
        settled = true;
        cleanup();
        reject(err);
      }
    });

    ws.on("close", (code, reason) => {
      const reasonText = reason ? reason.toString("utf8") : "";
      if (receivedResult !== null) {
        finish();
        return;
      }
      if (!settled) {
        settled = true;
        cleanup();
        reject(new Error(`WS VGCA đóng bất ngờ (code=${code}, reason=${reasonText})`));
      }
    });
  });
}