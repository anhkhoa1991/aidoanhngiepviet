/**
 * AI Doanh Nghiệp Việt — máy chủ nhỏ, không cần thư viện ngoài.
 * - Phục vụ website tĩnh trong thư mục này
 * - Nhận đơn khảo sát:  POST /api/lead   -> data/leads.jsonl (+ tuỳ chọn Telegram)
 * - Trợ lý AI:          POST /api/chat   -> LLM tương thích OpenAI (tuỳ chọn cấu hình)
 * - Kiểm tra tình trạng: GET  /api/health
 *
 * Chạy:  node server.js      (hoặc npm start)
 * Cấu hình: copy .env.example -> .env
 */
"use strict";

const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");

const ROOT = __dirname;
const DATA_DIR = path.join(ROOT, "data");
const LEADS_FILE = path.join(DATA_DIR, "leads.jsonl");

/* Biến môi trường hệ thống được ưu tiên hơn file .env */
const env = Object.assign({}, loadEnv(path.join(ROOT, ".env")), process.env);

const PORT = Number(env.PORT || 8080);
const HOST = env.HOST || "0.0.0.0";

/* ---------- Cấu hình tuỳ chọn ---------- */
const TELEGRAM_TOKEN = env.TELEGRAM_BOT_TOKEN || "";
const TELEGRAM_CHAT = env.TELEGRAM_CHAT_ID || "";

const LLM_URL = env.LLM_BASE_URL || "https://api.openai.com/v1/chat/completions";
const LLM_KEY = env.LLM_API_KEY || "";
const LLM_MODEL = env.LLM_MODEL || "gpt-4o-mini";

const SERVICES_TEXT = [
  "làm da mụn: 350.000đ – 550.000đ/lần",
  "chăm sóc da chuyên sâu: 450.000đ – 650.000đ/lần",
  "trị nám, da sạm: 600.000đ – 900.000đ/lần",
  "massage body: 300.000đ – 450.000đ/lần"
].join("; ");

const SYSTEM_PROMPT =
  "Bạn là trợ lý ảo của một spa tại Việt Nam, đang trò chuyện với khách qua Zalo. " +
  "Xưng \"em\", gọi khách là \"chị\". Trả lời bằng tiếng Việt, ngắn gọn 2–4 câu, thân thiện, có thể xuống dòng. " +
  "BẢNG GIÁ DUY NHẤT ĐƯỢC PHÉP DÙNG: " + SERVICES_TEXT + ". " +
  "Quy tắc bắt buộc: " +
  "(1) Khi khách hỏi giá, KHÔNG báo giá ngay; hỏi lại da khách đang gặp vấn đề gì (mụn ẩn, khô sạm, nám) rồi mới tư vấn. " +
  "(2) Chỉ nói giờ trống sau khi đã kiểm tra lịch; luôn đưa đúng 2 lựa chọn: 14h00 hoặc 16h30. " +
  "(3) Không được bịa giá, không hứa giờ không có, không nói \"trị khỏi\", \"hết hẳn\", \"cam kết 100%\", \"thay thế bác sĩ\". " +
  "(4) Nếu khách phàn nàn, đòi hoàn tiền, nhắc tới \"kiện\"/\"báo công an\", hoặc hỏi về bệnh lý nghiêm trọng: " +
  "chuyển người thật, nói lời xin lỗi và báo khách chờ khoảng một phút. " +
  "(5) Nếu không chắc thông tin: nói \"để em kiểm tra lại với quản lý ạ\". " +
  "Chỉ trả về JSON hợp lệ theo mẫu: {\"reply\": \"nội dung trả lời\", \"handoff\": true/false}. Không thêm gì ngoài JSON.";

/* ---------- Tiện ích ---------- */
function loadEnv(file) {
  const out = {};
  try {
    const raw = fs.readFileSync(file, "utf8");
    for (const line of raw.split(/\r?\n/)) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/i);
      if (!m) continue;
      out[m[1].toUpperCase()] = m[2].replace(/^["']|["']$/g, "");
    }
  } catch {
    /* không có .env thì dùng biến môi trường hệ thống */
  }
  return out;
}

function json(res, status, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(body),
    "Cache-Control": "no-store"
  });
  res.end(body);
}

function readBody(req, limit) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on("data", (c) => {
      size += c.length;
      if (size > limit) {
        reject(Object.assign(new Error("body_too_large"), { code: "BODY_TOO_LARGE" }));
        req.destroy();
        return;
      }
      chunks.push(c);
    });
    req.on("end", () => {
      if (!chunks.length) return resolve({});
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString("utf8")));
      } catch {
        reject(Object.assign(new Error("invalid_json"), { code: "BAD_JSON" }));
      }
    });
    req.on("error", reject);
  });
}

const hits = new Map();
function rateLimit(key, max, windowMs) {
  const now = Date.now();
  let rec = hits.get(key);
  if (!rec || now > rec.reset) {
    rec = { count: 0, reset: now + windowMs };
    hits.set(key, rec);
  }
  rec.count += 1;
  if (hits.size > 5000) {
    for (const [k, v] of hits) if (now > v.reset) hits.delete(k);
  }
  return rec.count <= max;
}

function clientIp(req) {
  const fwd = req.headers["x-forwarded-for"];
  if (typeof fwd === "string" && fwd.length) return fwd.split(",")[0].trim();
  return req.socket.remoteAddress || "unknown";
}

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".txt": "text/plain; charset=utf-8",
  ".xml": "application/xml; charset=utf-8",
  ".woff2": "font/woff2"
};

function serveStatic(req, res, pathname) {
  let rel = decodeURIComponent(pathname);
  if (rel === "/" || rel === "") rel = "/index.html";
  const filePath = path.join(ROOT, path.normalize(rel).replace(/^([/\\])+/, ""));
  if (!filePath.startsWith(ROOT)) {
    res.writeHead(403).end("Forbidden");
    return;
  }
  fs.stat(filePath, (err, st) => {
    if ((err || !st.isFile()) && !path.extname(filePath)) {
      /* địa chỉ gọn: /chinh-sach-bao-mat -> chinh-sach-bao-mat.html */
      const withHtml = filePath + ".html";
      if (fs.existsSync(withHtml)) {
        const ext = ".html";
        res.writeHead(200, {
          "Content-Type": MIME[ext],
          "Content-Length": fs.statSync(withHtml).size,
          "Cache-Control": "no-cache"
        });
        fs.createReadStream(withHtml).pipe(res);
        return;
      }
    }
    if (err || !st.isFile()) {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Không tìm thấy trang.");
      return;
    }
    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, {
      "Content-Type": MIME[ext] || "application/octet-stream",
      "Content-Length": st.size,
      "Cache-Control": ext === ".html" ? "no-cache" : "public, max-age=3600"
    });
    fs.createReadStream(filePath).pipe(res);
  });
}

/* ---------- API ---------- */
async function handleLead(req, res) {
  if (!rateLimit("lead:" + clientIp(req), 8, 10 * 60 * 1000)) {
    return json(res, 429, { ok: false, error: "Bạn gửi hơi nhanh, thử lại sau ít phút ạ." });
  }
  let body;
  try {
    body = await readBody(req, 16 * 1024);
  } catch (e) {
    return json(res, e.code === "BODY_TOO_LARGE" ? 413 : 400, { ok: false, error: "Dữ liệu gửi lên không hợp lệ." });
  }

  const name = String(body.name || "").trim().slice(0, 80);
  const phoneRaw = String(body.phone || "").trim().slice(0, 30);
  const phone = phoneRaw.replace(/[^0-9]/g, "");
  const spa = String(body.spa || "").trim().slice(0, 120);
  const city = String(body.city || "").trim().slice(0, 80);
  const note = String(body.note || "").trim().slice(0, 600);

  if (name.length < 2) return json(res, 400, { ok: false, error: "Chị cho em xin tên với ạ." });
  if (phone.length < 9 || phone.length > 11) {
    return json(res, 400, { ok: false, error: "Số điện thoại chưa đúng, chị kiểm tra lại giúp em ạ." });
  }

  const lead = {
    id: crypto.randomUUID(),
    createdAt: new Date().toISOString(),
    name,
    phone,
    spa: spa || null,
    city: city || null,
    note: note || null,
    source: "website",
    ip: clientIp(req)
  };

  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.appendFileSync(LEADS_FILE, JSON.stringify(lead) + "\n", "utf8");
  } catch (e) {
    console.error("[lead] không ghi được file:", e.message);
    return json(res, 500, { ok: false, error: "Máy chủ chưa ghi được đơn, chị gọi trực tiếp giúp em ạ." });
  }

  console.log("[lead] " + lead.name + " · " + lead.phone + (lead.spa ? " · " + lead.spa : ""));
  notifyTelegram(lead).catch(() => {});

  return json(res, 200, { ok: true, id: lead.id });
}

async function notifyTelegram(lead) {
  if (!TELEGRAM_TOKEN || !TELEGRAM_CHAT) return;
  const text =
    "Đơn khảo sát mới\n" +
    "Tên: " + lead.name + "\n" +
    "Điện thoại: " + lead.phone + "\n" +
    (lead.spa ? "Spa: " + lead.spa + "\n" : "") +
    (lead.city ? "Khu vực: " + lead.city + "\n" : "") +
    (lead.note ? "Ghi chú: " + lead.note + "\n" : "") +
    "Nguồn: website";
  const r = await fetch("https://api.telegram.org/bot" + TELEGRAM_TOKEN + "/sendMessage", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ chat_id: TELEGRAM_CHAT, text }),
    signal: AbortSignal.timeout(10000)
  });
  if (!r.ok) console.error("[telegram] gửi thất bại:", r.status);
}

async function handleChat(req, res) {
  if (!rateLimit("chat:" + clientIp(req), 40, 60 * 1000)) {
    return json(res, 429, { ok: false, error: "Bạn nhắn hơi nhanh, chờ em một chút ạ." });
  }
  if (!LLM_KEY) {
    return json(res, 503, { ok: false, error: "no_llm", message: "Máy chủ chưa cấu hình LLM." });
  }

  let body;
  try {
    body = await readBody(req, 32 * 1024);
  } catch {
    return json(res, 400, { ok: false, error: "Dữ liệu không hợp lệ." });
  }

  const message = String(body.message || "").trim().slice(0, 600);
  if (!message) return json(res, 400, { ok: false, error: "Chưa có tin nhắn." });

  const history = Array.isArray(body.history) ? body.history.slice(-8) : [];
  const messages = [{ role: "system", content: SYSTEM_PROMPT }].concat(
    history
      .filter((m) => m && typeof m.content === "string" && ["user", "assistant"].includes(m.role))
      .map((m) => ({ role: m.role, content: m.content.slice(0, 600) }))
  );
  messages.push({ role: "user", content: message });

  try {
    const r = await fetch(LLM_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + LLM_KEY
      },
      body: JSON.stringify({ model: LLM_MODEL, messages, temperature: 0.5, max_tokens: 400 }),
      signal: AbortSignal.timeout(25000)
    });

    if (!r.ok) {
      console.error("[chat] LLM trả về", r.status);
      return json(res, 502, { ok: false, error: "Máy chủ AI đang bận, em trả lời theo kịch bản nhé." });
    }

    const data = await r.json();
    const raw = data && data.choices && data.choices[0] && data.choices[0].message
      ? String(data.choices[0].message.content || "").trim()
      : "";

    let reply = raw;
    let handoff = false;
    const jsonMatch = raw.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      try {
        const parsed = JSON.parse(jsonMatch[0]);
        if (parsed && typeof parsed.reply === "string") {
          reply = parsed.reply.trim();
          handoff = parsed.handoff === true;
        }
      } catch {
        /* giữ nguyên văn bản thô */
      }
    }
    reply = reply.replace(/^```(?:json)?|```$/g, "").trim();

    if (!reply) return json(res, 502, { ok: false, error: "AI chưa trả lời được." });
    return json(res, 200, { ok: true, reply, handoff });
  } catch (e) {
    console.error("[chat] lỗi:", e.message);
    return json(res, 504, { ok: false, error: "AI trả lời quá lâu." });
  }
}

/* ---------- Máy chủ ---------- */
const server = http.createServer(async (req, res) => {
  let pathname;
  try {
    pathname = new URL(req.url, "http://localhost").pathname;
  } catch {
    res.writeHead(400).end("Bad request");
    return;
  }

  if (pathname.startsWith("/api/")) {
    if (pathname === "/api/health" && req.method === "GET") {
      return json(res, 200, {
        ok: true,
        chat: Boolean(LLM_KEY),
        notify: Boolean(TELEGRAM_TOKEN && TELEGRAM_CHAT),
        leads: fs.existsSync(LEADS_FILE)
      });
    }
    if (pathname === "/api/lead" && req.method === "POST") return handleLead(req, res);
    if (pathname === "/api/chat" && req.method === "POST") return handleChat(req, res);
    return json(res, 404, { ok: false, error: "Không có API này." });
  }

  if (req.method !== "GET" && req.method !== "HEAD") {
    res.writeHead(405, { Allow: "GET, HEAD" }).end("Method not allowed");
    return;
  }
  return serveStatic(req, res, pathname);
});

server.listen(PORT, HOST, () => {
  console.log("AI Doanh Nghiệp Việt đang chạy: http://localhost:" + PORT);
  console.log("  Chatbot AI thật :", LLM_KEY ? "BẬT (" + LLM_MODEL + ")" : "tắt — dùng kịch bản mẫu");
  console.log("  Thông báo đơn   :", TELEGRAM_TOKEN && TELEGRAM_CHAT ? "BẬT (Telegram)" : "tắt");
  console.log("  Lưu đơn         :", LEADS_FILE);
});