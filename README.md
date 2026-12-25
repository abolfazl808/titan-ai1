const COINS = {
  BTC: ["BTCUSDT", "bitcoin"],
  ETH: ["ETHUSDT", "ethereum"],
  SOL: ["SOLUSDT", "solana"]
};

function keyboard() {
  return {
    inline_keyboard: [
      [
        { text: "₿ بیت‌کوین", callback_data: "coin:BTC" },
        { text: "Ξ اتریوم", callback_data: "coin:ETH" }
      ],
      [
        { text: "◎ سولانا", callback_data: "coin:SOL" }
      ],
      [
        { text: "📊 هر سه ارز", callback_data: "all" }
      ]
    ]
  };
}

async function telegram(env, method, body) {
  return fetch(
    `https://api.telegram.org/bot${env.BOT_TOKEN}/${method}`,
    {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body)
    }
  );
}

async function getCoin(code) {
  const [symbol, id] = COINS[code];

  try {
    const res = await fetch(
      `https://api.binance.com/api/v3/ticker/24hr?symbol=${symbol}`
    );

    if (!res.ok) throw new Error();

    const d = await res.json();

    return {
      price: Number(d.lastPrice),
      change: Number(d.priceChangePercent),
      high: Number(d.highPrice),
      low: Number(d.lowPrice),
      source: "Binance"
    };
  } catch (e) {
    console.error("Binance failed");
  }

  try {
    const res = await fetch(
      `https://api.coingecko.com/api/v3/coins/${id}?localization=false&tickers=false&market_data=true&community_data=false&developer_data=false&sparkline=false`
    );

    if (!res.ok) throw new Error();

    const d = await res.json();
    const m = d.market_data;

    return {
      price: m.current_price.usd,
      change: m.price_change_percentage_24h,
      high: m.high_24h.usd,
      low: m.low_24h.usd,
      source: "CoinGecko"
    };
  } catch (e) {
    console.error("CoinGecko failed");
  }

  throw new Error("All market sources failed");
}

function fmt(n) {
  return new Intl.NumberFormat("en-US", {
    maximumFractionDigits: n < 1 ? 5 : 2
  }).format(n);
}

async function report(code) {
  const d = await getCoin(code);

  const direction = d.change > 0.15
    ? "🟢 تمایل صعودی"
    : d.change < -0.15
    ? "🔴 تمایل نزولی"
    : "🟡 خنثی";

  const strength = Math.min(
    90, Math.max(10, Math.round(50 + d.change * 2))
  );

  return `<b>🤖 TITAN | ${code}</b>

💰 قیمت: <b>$${fmt(d.price)}</b>
📊 تغییر ۲۴ ساعت: <b>${d.change.toFixed(2)}%</b>
⬆️ بالاترین: $${fmt(d.high)}
⬇️ پایین‌ترین: $${fmt(d.low)}

${direction}
شاخص جهت‌گیری ساده: ${strength}/100

📡 منبع: ${d.source}

<i>نسخه آزمایشی؛ این تحلیل پیش‌بینی قطعی، احتمال آماری یا سیگنال خرید و فروش نیست.</i>`;
}

async function sendReport(env, chat_id, code) {
  try {
    await telegram(env, "sendMessage", {
      chat_id,
      text: await report(code),
      parse_mode: "HTML",
      reply_markup: keyboard()
    });
  } catch (e) {
    await telegram(env, "sendMessage", {
      chat_id,
      text: "دریافت اطلاعات بازار موقتاً ممکن نیست. کمی بعد دوباره امتحان کن.",
      reply_markup: keyboard()
    });
  }
}

async function handleUpdate(update, env) {
  if (update.callback_query) {
    const q = update.callback_query;

    await telegram(env, "answerCallbackQuery", {
      callback_query_id: q.id
    });

    const chat_id = q.message?.chat?.id;
    if (!chat_id) return;

    if (q.data.startsWith("coin:")) {
      const code = q.data.slice(5);
      if (COINS[code]) await sendReport(env, chat_id, code);
    }

    if (q.data === "all") {
      try {
        const reports = await Promise.all(
          ["BTC", "ETH", "SOL"].map(report)
        );

        await telegram(env, "sendMessage", {
          chat_id,
          text: reports.join("\n\n──────────\n\n"),
          parse_mode: "HTML",
          reply_markup: keyboard()
        });
      } catch {
        await telegram(env, "sendMessage", {
          chat_id,
          text: "دریافت اطلاعات بازار موقتاً ممکن نیست.",
          reply_markup: keyboard()
        });
      }
    }

    return;
  }

  const msg = update.message;
  if (!msg?.chat?.id) return;

  const chat_id = msg.chat.id;
  const input = (msg.text || "").trim().toLowerCase();

  if (
    input === "/start" ||
    input === "/help" ||
    input === "شروع"
  ) {
    await telegram(env, "sendMessage", {
      chat_id,
      text: "سلام! 🤖 من TITAN هستم.\n\nنسخه آزمایشی ربات تحلیل بازار.\n\nیک ارز را انتخاب کن:",
      reply_markup: keyboard()
    });
  } else if (["/btc", "/eth", "/sol"].includes(input)) {
    await sendReport(env, chat_id, input.slice(1).toUpperCase());
  } else {
    await telegram(env, "sendMessage", {
      chat_id,
      text: "برای شروع /start را بفرست.",
      reply_markup: keyboard()
    });
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (request.method === "GET" && url.pathname === "/") {
      return new Response(
        "TITAN AI Predictor is running. Telegram webhook: /webhook"
      );
    }

    if (
      request.method === "POST" &&
      url.pathname === "/webhook"
    ) {
      if (!env.BOT_TOKEN || !env.WEBHOOK_SECRET) {
        return new Response("Secrets not configured", {
          status: 503
        });
      }

      if (
        request.headers.get(
          "X-Telegram-Bot-Api-Secret-Token"
        ) !== env.WEBHOOK_SECRET
      ) {
        return new Response("Unauthorized", {
          status: 401
        });
      }

      let update;

      try {
        update = await request.json();
      } catch {
        return new Response("Bad request", {
          status: 400
        });
      }

      await handleUpdate(update, env);
      return new Response("ok");
    }

    return new Response("Not found", {
      status: 404
    });
  }
};
