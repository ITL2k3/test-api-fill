import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// 1. Đọc biến môi trường từ file .env
function loadEnv() {
  const envPath = path.join(__dirname, '.env');
  if (!fs.existsSync(envPath)) {
    console.error('❌ Không tìm thấy file .env!');
    process.exit(1);
  }
  const envContent = fs.readFileSync(envPath, 'utf8');
  const env = {};
  envContent.split('\n').forEach(line => {
    const cleanLine = line.replace(/\r$/, '');
    const eqIndex = cleanLine.indexOf('=');
    if (eqIndex > 0) {
      const key = cleanLine.slice(0, eqIndex).trim();
      const val = cleanLine.slice(eqIndex + 1).trim();
      env[key] = val;
    }
  });
  return env;
}

const env = loadEnv();
const { GROUP_ID = '272638', MOTCUA_TOKEN, MOTCUA_COOKIE } = env;

if (!MOTCUA_TOKEN || !MOTCUA_COOKIE) {
  console.error('❌ Thiếu MOTCUA_TOKEN hoặc MOTCUA_COOKIE trong file .env');
  process.exit(1);
}

const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

async function searchByKeyword(keyword) {
  const url = `https://motcua.mod.gov.vn/o/rest/v2/filestoregov/search?keyword=${keyword}&folderId=41616&fileSource=&shared=&sort=&beShared=&popular=&isActive=&modifiedDate=&isSiblingSearch=true&page=1&numberPerPage=10&originality=3&dossierPartTypeDetail=&serviceCode=&departmentIssue=&ownerName=&ownerNo=&displayName=&fileName=&abstractss=&fromDate=&toDate=&combinedCode=&govAgencyName=&govAgencyCode=&dossierNo=&issueDateFrom=&issueDateTo=&domainCode=&start=0&end=10`;

  const headers = {
    "accept": "application/json, text/plain, */*",
    "accept-language": "vi-VN,vi;q=0.9,fr-FR;q=0.8,fr;q=0.7,en-US;q=0.6,en;q=0.5",
    "groupid": GROUP_ID,
    "token": MOTCUA_TOKEN,
    "cookie": MOTCUA_COOKIE,
    "Referer": "https://motcua.mod.gov.vn/web/mot-cua-bo-quoc-phong/qlkdl"
  };

  try {
    const response = await fetch(url, { method: "GET", headers });
    if (!response.ok) {
      throw new Error(`HTTP Error Status: ${response.status}`);
    }
    return await response.json();
  } catch (err) {
    console.error(`⚠️ Lỗi khi gọi request keyword [${keyword}]:`, err.message);
    return null;
  }
}

async function runScan() {
  const startKw = 3804;
  const endKw = 1;
  const missingKeywords = [];

  console.log(`🚀 Bắt đầu quét kiểm tra hồ sơ bị miss từ keyword ${startKw} -> ${endKw}...\n`);

  for (let kw = startKw; kw >= endKw; kw--) {
    const result = await searchByKeyword(kw);

    if (!result) {
      console.log(`⚠️ Skip [${kw}] do lỗi request.`);
      continue;
    }

    const total = result.total || 0;
    const dataList = result.data || [];

    const hasExactMatch = dataList.some(item => {
      if (!item.dossierNo) return false;
      const regex = new RegExp(`-${kw}$`);
      return regex.test(item.dossierNo);
    });

    if (total === 0 || !hasExactMatch) {
      console.log(`❌ MISSING: Keyword = ${kw} (total: ${total}, foundExact: ${hasExactMatch})`);
      missingKeywords.push({ keyword: kw, total, foundExact: hasExactMatch });
    } else {
      process.stdout.write(`✅ Found [${kw}]\r`);
    }

    await sleep(150);
  }

  console.log("\n==========================================");
  console.log(`🎯 QUÉT HOÀN TẤT! Tổng số keyword bị miss: ${missingKeywords.length}`);
  console.log("DANH SÁCH KEYWORD BỊ MISS:");
  console.log(JSON.stringify(missingKeywords.map(m => m.keyword), null, 2));
  console.log("==========================================");
}

runScan();