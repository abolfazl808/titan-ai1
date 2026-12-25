// TITAN AI Predictor — Cloudflare Worker
// Telegram webhook bot. Set BOT_TOKEN and WEBHOOK_SECRET as Worker Secrets.
const COINS = {
  BTC: "BTCUSDT",
  ETH: "ETHUSDT",
  SOL: "SOLUSDT",
};
const TF_TEXT = "تحلیل لحظه‌ای بر پایه قیمت و تغییرات ۲۴ ساعته است؛ پیش‌بینی قطعی نیست.";

function keyboard() {
  return {
    inline_keyboard: [
      [{ text: "₿ بیت‌کوین", callback_data: "coin:BTC" }, { text: "Ξ اتریوم", callback_data: "coin:ETH" }],
      [{ text: "◎ سولانا", callback_data: "coin:SOL" }],
      [{ text: "📊 تحلیل هر سه ارز", callback_data: "all" }],
    ],
  };
}
async function telegram(env, method, body) {
  const res = await fetch(`https://api.telegram.org/bot${env.BOT_TOKEN}/${method}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) console.error("Telegram API error", res.status, await res.text());
  return res;
}
async function getCoin(symbol) {
  const response = await fetch(`https://api.binance.com/api/v3/ticker/24hr?symbol=${symbol}`, {
    headers: { "accept": "application/json" },
  });
  if (!response.ok) throw new Error("Market data unavailable");
  const d = await response.json();
  return {
    price: Number(d.lastPrice),
    change: Number(d.priceChangePercent),
    high: Number(d.highPrice),
    low: Number(d.lowPrice),
  };
}
function fmt(n) {
  return new Intl.NumberFormat("en-US", { maximumFractionDigits: n < 1 ? 5 : 2 }).format(n);
}
async function report(code) {
  const data = await getCoin(COINS[code]);
  const direction = data.change > 0.15 ? "🟢 تمایل صعودی" : data.change < -0.15 ? "🔴 تمایل نزولی" : "🟡 خنثی";
  const strength = Math.min(90, Math.max(10, Math.round(50 + data.change * 2)));
  return `<b>${code}</b>\nقیمت: <b>$${fmt(data.price)}</b>\nتغییر ۲۴ ساعته: <b>${data.change.toFixed(2)}%</b>\nبالاترین ۲۴ساعت: $${fmt(data.high)}\nپایین‌ترین ۲۴ساعت: $${fmt(data.low)}\n\n${direction}\nشاخص جهت‌گیری ساده: ${strength}/100\n\n<i>${TF_TEXT} این شاخص احتمال آماریِ کالیبره‌شده نیست و سیگنال خرید/فروش محسوب نمی‌شود.</i>`;
}
async function handleUpdate(update, env) {
  if (update.callback_query) {
    const q = update.callback_query;
    await telegram(env, "answerCallbackQuery", { callback_query_id: q.id });
    const chat_id = q.message?.chat?.id;
    if (!chat_id) return;
    const key = q.data;
    try {
      const text = key === "all"
        ? (await Promise.all(["BTC", "ETH", "SOL"].map(report))).join("\n\n──────────\n\n")
        : key.startsWith("coin:") ? await report(key.slice(5)) : "از منوی زیر یک ارز را انتخاب کن.";
      await telegram(env, "sendMessage", { chat_id, text, parse_mode: "HTML", reply_markup: keyboard() });
    } catch {
      await telegram(env, "sendMessage", { chat_id, text: "دریافت اطلاعات بازار موقتاً ممکن نیست. کمی بعد دوباره امتحان کن.", reply_markup: keyboard() });
    }
    return;
  }
  const msg = update.message;
  if (!msg?.chat?.id) return;
  const chat_id = msg.chat.id;
  const input = (msg.text || "").trim().toLowerCase();
  if (input === "/start" || input === "/help" || input === "شروع") {
    await telegram(env, "sendMessage", {
      chat_id,
      text: "سلام! من TITAN هستم. برای مشاهده وضعیت بازار یک ارز را انتخاب کن.\n\nنسخه آزمایشی: فقط تحلیل اطلاعات عمومی بازار؛ بدون معامله خودکار.",
      reply_markup: keyboard(),
    });
  } else if (input === "/btc" || input === "/eth" || input === "/sol") {
    const code = input.slice(1).toUpperCase();
    try { await telegram(env, "sendMessage", { chat_id, text: await report(code), parse_mode: "HTML", reply_markup: keyboard() }); }
    catch { await telegram(env, "sendMessage", { chat_id, text: "اطلاعات بازار فعلاً در دسترس نیست.", reply_markup: keyboard() }); }
  } else {
    await telegram(env, "sendMessage", { chat_id, text: "برای شروع /start را بفرست.", reply_markup: keyboard() });
  }
}
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (request.method === "GET" && url.pathname === "/") {
      return new Response("TITAN AI Predictor is running. Telegram webhook: /webhook", { headers: { "content-type": "text/plain; charset=utf-8" } });
    }
    if (request.method === "POST" && url.pathname === "/webhook") {
      if (!env.BOT_TOKEN || !env.WEBHOOK_SECRET) return new Response("Worker secrets are not configured", { status: 503 });
      if (request.headers.get("X-Telegram-Bot-Api-Secret-Token") !== env.WEBHOOK_SECRET) {
        return new Response("Unauthorized", { status: 401 });
      }
      let update;
      try { update = await request.json(); } catch { return new Response("Bad request", { status: 400 }); }
      await handleUpdate(update, env);
      return new Response("ok");
    }
    return new Response("Not found", { status: 404 });
  },
};
