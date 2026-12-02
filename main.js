import "dotenv/config";
import fs from "node:fs/promises";
import path from "node:path";
import { prepareProfileData } from "./util.js";
import { uploadFileForEntry } from "./uploadFIleForEntry.js";
import { requestVgcaUploadToken } from "./requestVgcaUploadToken.js";
import { signViaVgcaWs } from "./signViaVgcaWs.js";
import { updateFileStoreGov } from "./updateFileStoreGov.js";
import { createFileFolder } from "./createFileFolder.js";
import { spawn } from "node:child_process";
const DATA_FILE = path.resolve("current_data.json");

const C = {
  reset: "\x1b[0m",
  bold: "\x1b[1m",
  cyan: "\x1b[36m",
  green: "\x1b[32m",
  yellow: "\x1b[33m",
  red: "\x1b[31m",
  magenta: "\x1b[35m",
  gray: "\x1b[90m",
  bgBlue: "\x1b[44m\x1b[37m",
  bgGreen: "\x1b[42m\x1b[30m",
};

const DEFAULT_STORE = {
  cursor: {
    currentIndex: 0,
    lastStatus: "idle",
    lastError: null,
    updatedAt: null,
  },
  items: [],
};

async function loadOrInitStore() {
  try {
    const raw = await fs.readFile(DATA_FILE, "utf8");
    const parsed = JSON.parse(raw);
    return {
      cursor: {
        ...DEFAULT_STORE.cursor,
        ...(parsed.cursor || {}),
        currentIndex: Number.isInteger(parsed.cursor?.currentIndex)
          ? parsed.cursor.currentIndex
          : 0,
      },
      items: Array.isArray(parsed.items) ? parsed.items : [],
    };
  } catch (err) {
    if (err.code === "ENOENT") {
      await saveStore(DEFAULT_STORE);
      return structuredClone(DEFAULT_STORE);
    }
    throw err;
  }
}


const AUTO_CLICK_SCRIPT = path.resolve("auto_click_vgca.ps1");

function triggerAutoClickVgca(timeoutSeconds = 25) {
  const child = spawn(
    "powershell",
    [
      "-NoProfile",
      "-ExecutionPolicy",
      "Bypass",
      "-File",
      AUTO_CLICK_SCRIPT,
      "-TimeoutSeconds",
      String(timeoutSeconds),
    ],
    { stdio: "ignore", detached: false }
  );
  child.on("error", () => {});
  return child;
}

async function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function saveStore(store) {
  store.cursor.updatedAt = new Date().toISOString();
  const content = JSON.stringify(store, null, 2);
  const tempFile = `${DATA_FILE}.tmp.${process.pid}`;

  await fs.writeFile(tempFile, content, "utf8");

  const maxRetries = 8;
  for (let attempt = 1; attempt <= maxRetries; attempt += 1) {
    try {
      await fs.rename(tempFile, DATA_FILE);
      return;
    } catch (err) {
      const retryable = err?.code === "EPERM" || err?.code === "EBUSY" || err?.code === "EACCES";
      if (!retryable || attempt === maxRetries) {
        try {
          await fs.writeFile(DATA_FILE, content, "utf8");
          await fs.unlink(tempFile).catch(() => {});
          return;
        } catch (fallbackErr) {
          await fs.unlink(tempFile).catch(() => {});
          throw fallbackErr;
        }
      }
      await sleep(60 * attempt);
    }
  }
}
function printBanner(index, total, item) {
  console.log(`\n${C.cyan}╔══════════════════════════════════════════════════════════════════════════╗${C.reset}`);
  console.log(`${C.cyan}║${C.reset} ${C.bgBlue}${C.bold} MỤC ${index + 1}/${total} ${C.reset} ${C.bold}${item.name}${C.reset} ${C.gray}(birth: ${item.birth || ""})${C.reset}`);
  console.log(`${C.cyan}╚══════════════════════════════════════════════════════════════════════════╝${C.reset}`);
}

function printFullFormUI(profile) {
  console.log(`\n${C.yellow}┌──────────────────────────────────────────────────────────────────────────┐${C.reset}`);
  console.log(`${C.yellow}│${C.reset} ${C.bold}📌 THÔNG TIN HỒ SƠ ĐÃ CHUẨN HÓA${C.reset}`);
  console.log(`${C.yellow}├──────────────────────────────────────────────────────────────────────────┤${C.reset}`);
  console.log(`${C.yellow}│${C.reset} ${C.bold}STT${C.reset}             : ${C.green}${profile.stt ?? ""}${C.reset}`);
  console.log(`${C.yellow}│${C.reset} ${C.bold}File PDF${C.reset}        : ${C.cyan}${profile.namePDF ?? ""}${C.reset}`);
  console.log(`${C.yellow}│${C.reset} ${C.bold}Mã hồ sơ (No)${C.reset}   : ${C.magenta}${profile.dossierNo ?? ""}${C.reset}`);
  console.log(`${C.yellow}├──────────────────────────────────────────────────────────────────────────┤${C.reset}`);
  console.log(`${C.yellow}│${C.reset} ${C.bold}📝 DANH SÁCH FORM FIELDS GỬI LÊN SERVER${C.reset}`);
  console.log(`${C.yellow}├──────────────────────────────────────────────────────────────────────────┤${C.reset}`);

  const fields = profile.formFields || {};
  const maxKeyLen = Math.max(...Object.keys(fields).map((k) => k.length), 10);

  for (const [key, val] of Object.entries(fields)) {
    const kPadded = key.padEnd(maxKeyLen, " ");
    const strVal = val === null || val === undefined ? "" : String(val);
    console.log(`${C.yellow}│${C.reset}   ${C.gray}${kPadded}${C.reset} : ${C.bold}${strVal}${C.reset}`);
  }
  console.log(`${C.yellow}└──────────────────────────────────────────────────────────────────────────┘${C.reset}\n`);
}

function extractSignedFileEntryId(signResult, fallbackFileEntryId) {
  if (!signResult || typeof signResult !== "object") {
    return String(fallbackFileEntryId);
  }
  if (signResult.FileServer) {
    try {
      const parsedServer =
        typeof signResult.FileServer === "string"
          ? JSON.parse(signResult.FileServer)
          : signResult.FileServer;
      if (parsedServer?.fileEntryId) {
        return String(parsedServer.fileEntryId);
      }
    } catch {}
  }
  return String(fallbackFileEntryId);
}

async function processItem(item) {
  const profile = await prepareProfileData(item.name, item.birth);
  printFullFormUI(profile);

  // 1. Upload File
  process.stdout.write(`${C.yellow}⏳ [1/4] Đang upload PDF lên filestore...${C.reset}`);
  const uploadRes = await uploadFileForEntry(profile.localFilePath);
  const uploadData = uploadRes?.data ?? uploadRes;
  const fileEntryId = uploadData?.fileEntryId;
  const fileStoreGovId = uploadData?.fileStoreGovId;

  if (!fileEntryId || !fileStoreGovId) {
    console.log(` ${C.red}FAILED!${C.reset}`);
    throw new Error(`Thiếu fileEntryId/fileStoreGovId: ${JSON.stringify(uploadRes)}`);
  }
  console.log(` ${C.green}✔ OK${C.reset} ${C.gray}(fileEntryId=${fileEntryId}, fileStoreGovId=${fileStoreGovId})${C.reset}`);

  // 2. Token & Sign WS
  process.stdout.write(`${C.yellow}⏳ [2/4] Lấy Token & Ký số VGCA WebSocket...${C.reset}`);
  const tokenRes = await requestVgcaUploadToken(fileEntryId, "0");
  const secretKey = tokenRes?.secretKey;

  if (!secretKey) {
    console.log(` ${C.red}FAILED!${C.reset}`);
    throw new Error(`Không lấy được secretKey từ vgca/upload-token`);
  }
  
  const signResult = await signViaVgcaWs({ secretKey, fileEntryId });

  if (typeof signResult === "object" && signResult !== null && "Status" in signResult) {
    if (Number(signResult.Status) !== 0) {
      console.log(` ${C.red}FAILED!${C.reset}`);
      throw new Error(`Status VGCA=${signResult.Status}: ${signResult.Message || "Ký lỗi"}`);
    }
  }
  const signedFileEntryId = extractSignedFileEntryId(signResult, fileEntryId);
  console.log(` ${C.green}✔ KÝ THÀNH CÔNG${C.reset} ${C.gray}(signedFileEntryId=${signedFileEntryId})${C.reset}`);

  // 3. Update Form
  process.stdout.write(`${C.yellow}⏳ [3/4] Cập nhật form fields (/filestoregov/update)...${C.reset}`);
  const updatePayload = {
    ...profile.formFields,
    newFileEntryId: signedFileEntryId,
    fileStoreGovId: String(fileStoreGovId),
    displayName: profile.namePDF,
  };
  await updateFileStoreGov(fileStoreGovId, updatePayload);
  console.log(` ${C.green}✔ OK${C.reset}`);

  // 4. Create Folder Entry
  process.stdout.write(`${C.yellow}⏳ [4/4] Thêm vào hệ thống (/createFileFolder)...${C.reset}`);
  const folderPayload = {
    dossierNo: profile.dossierNo,
    serviceCode: profile.formFields.serviceCode,
  };
  await createFileFolder(fileStoreGovId, folderPayload);
  console.log(` ${C.green}✔ OK${C.reset}`);

  console.log(`\n${C.bgGreen} SUCCESS ${C.reset} ${C.bold}${C.green}Hoàn tất hồ sơ: [${profile.stt}] ${profile.formFields.ownerName}${C.reset}`);
}

async function run() {
  const store = await loadOrInitStore();

  if (store.items.length === 0) {
    console.log(`${C.yellow}⚠️  current_data.json chưa có phần tử nào trong "items". Hãy thêm { "name": "...", "birth": "..." } rồi chạy lại.${C.reset}`);
    return;
  }

  let startIndex = Math.max(0, Math.min(store.cursor.currentIndex, store.items.length));

  for (let i = startIndex; i < store.items.length; i += 1) {
    const item = store.items[i];

    if (item.status === "done") {
      console.log(`${C.gray}⏭️  Bỏ qua mục #${i + 1} (${item.name}) vì đã hoàn tất (done).${C.reset}`);
      store.cursor.currentIndex = i + 1;
      await saveStore(store);
      continue;
    }

    printBanner(i, store.items.length, item);

    store.cursor.currentIndex = i;
    store.cursor.lastStatus = "running";
    store.cursor.lastError = null;
    item.status = "running";
    item.attempts = (item.attempts || 0) + 1;
    await saveStore(store);

    try {
      await processItem(item);

      item.status = "done";
      item.lastError = null;
      store.cursor.currentIndex = i + 1;
      store.cursor.lastStatus = i + 1 >= store.items.length ? "completed" : "step_done";
      store.cursor.lastError = null;
      await saveStore(store);
    } catch (err) {
      const msg = err?.message || String(err);
      item.status = "failed";
      item.lastError = msg;
      store.cursor.currentIndex = i; // Giữ nguyên vị trí lỗi để lần sau quay lại làm tiếp
      store.cursor.lastStatus = "error";
      store.cursor.lastError = msg;
      await saveStore(store);

      console.error(`\n${C.red}❌ LỖI TẠI MỤC #${i + 1} (${item.name}): ${msg}${C.reset}`);
      console.error(`${C.yellow}📍 Đã lưu vị trí currentIndex=${i} vào current_data.json. Sửa xong lỗi (hoặc cập nhật .env / sửa item) rồi chạy lại main.js để làm tiếp từ mục này.${C.reset}`);
      process.exitCode = 1;
      return;
    }
  }

  store.cursor.currentIndex = store.items.length;
  store.cursor.lastStatus = "completed";
  store.cursor.lastError = null;
  await saveStore(store);
  console.log(`\n${C.green}${C.bold}🏁 ĐÃ DUYỆT XONG TOÀN BỘ DANH SÁCH TRONG current_data.json!${C.reset}`);
}

run().catch((err) => {
  console.error(`${C.red}❌ Lỗi hệ thống:${C.reset}`, err);
  process.exitCode = 1;
});