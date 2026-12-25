const VERSION = "TITAN V3.1";

async function sendMessage(token, chatId, text) {
  const res = await fetch(
    `https://api.telegram.org/bot${token}/sendMessage`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        chat_id: chatId,
        text
      })
    }
  );

  return res.ok;
}

async function getMarket(coin) {
  const coins = {
    btc: "bitcoin",
    eth: "ethereum",
    sol: "solana"
  };

  const id = coins[coin];

  const url =
    `https://api.coingecko.com/api/v3/simple/price` +
    `?ids=${id}` +
    `&vs_currencies=usd` +
    `&include_24hr_change=true` +
    `&include_last_updated_at=true`;

  try {
    const res = await fetch(url, {
      headers: {
        Accept: "application/json"
      },
      cache: "no-store"
    });

    if (!res.ok) {
      return {
        error: `HTTP ${res.status}`
      };
    }

    const json = await res.json();
    const data = json[id];

    if (!data || !Number.isFinite(data.usd)) {
      return {
        error: "INVALID DATA"
      };
    }

    const age =
      Date.now() / 1000 -
      data.last_updated_at;

    if (!Number.isFinite(age) || age > 300 || age < -60) {
      return {
        error: "STALE DATA"
      };
    }

    return {
      price: data.usd,
      change: data.usd_24h_change
    };

  } catch (e) {
    return {
      error: "NETWORK ERROR"
    };
  }
}

export default {
  async fetch(request, env) {

    if (request.method !== "POST") {
      return new Response("TITAN V3.1 ONLINE");
    }

    if (
      !env.WEBHOOK_SECRET ||
      request.headers.get(
        "X-Telegram-Bot-Api-Secret-Token"
      ) !== env.WEBHOOK_SECRET
    ) {
      return new Response("Forbidden", {
        status: 403
      });
    }

    try {
      const update = await request.json();
      const message = update.message;

      if (!message?.text) {
        return new Response("OK");
      }

      const chatId = message.chat.id;
      const command = message.text
        .trim()
        .toLowerCase()
        .split(/\s+/)[0]
        .split("@")[0];

      if (command === "/start") {
        await sendMessage(
          env.BOT_TOKEN,
          chatId,
          `🚀 TITAN V3.1 فعال شد!

📊 ربات بازار ارز دیجیتال

دستورات:
/btc — بیت کوین
/eth — اتریوم
/sol — سولانا
/test — تست اتصال

وضعیت: ONLINE 🟢`
        );
      }

      if (command === "/test") {
        const market = await getMarket("btc");

        await sendMessage(
          env.BOT_TOKEN,
          chatId,
          `🔧 TITAN V3.1

اتصال تلگرام: موفق 🟢
اتصال CoinGecko: ${
            market.error
              ? "ناموفق 🔴"
              : "موفق 🟢"
          }

${
  market.error
    ? "خطا: " + market.error
    : "قیمت BTC: $" + market.price
}`
        );
      }

      const commands = {
        "/btc": "btc",
        "/eth": "eth",
        "/sol": "sol"
      };

      if (commands[command]) {
        const coin = commands[command];
        const market = await getMarket(coin);

        if (market.error) {
          await sendMessage(
            env.BOT_TOKEN,
            chatId,
            `⚠️ اطلاعات بازار در دسترس نیست.

خطا: ${market.error}
منبع: CoinGecko
نسخه: V3.1`
          );

          return new Response("OK");
        }

        const change = market.change;

        const trend =
          Number.isFinite(change)
            ? change > 0
              ? "صعودی 🟢"
              : change < 0
              ? "نزولی 🔴"
              : "خنثی ⚪"
            : "نامشخص";

        await sendMessage(
          env.BOT_TOKEN,
          chatId,
          `📊 TITAN MARKET

ارز: ${coin.toUpperCase()}

💰 قیمت:
$${market.price.toLocaleString("en-US")}

📈 تغییرات ۲۴ ساعت:
${
  Number.isFinite(change)
    ? change.toFixed(2) + "%"
    : "نامشخص"
}

🔥 روند ۲۴ ساعت:
${trend}

🌐 منبع: CoinGecko

⚠️ تحلیل صرفاً اطلاعاتی است و پیش‌بینی قطعی یا سیگنال خرید و فروش نیست.

🤖 TITAN V3.1`
        );
      }

      return new Response("OK");

    } catch (e) {
      return new Response("OK");
    }
  }
};
