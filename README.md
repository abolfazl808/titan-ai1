# TITAN AI Predictor

A lightweight Persian-language Telegram market snapshot bot for Cloudflare Workers.

## Features
- Telegram commands: /start, /btc, /eth, /sol
- Inline buttons for BTC, ETH, SOL, and combined snapshots
- Public 24-hour ticker data from Binance
- No exchange account, trading permissions, order placement, or leverage

## Deploy on Cloudflare Workers
1. Deploy worker.js as the Worker entry point.
2. In Worker Settings → Variables and Secrets, add these as Secrets:
   - BOT_TOKEN: token from BotFather
   - WEBHOOK_SECRET: a random secret of 32+ alphanumeric characters
3. Save and deploy.
4. Copy the Worker URL, e.g. https://your-worker.your-subdomain.workers.dev
5. Configure Telegram's setWebhook method with:
   - url: https://YOUR-WORKER-URL/webhook
   - secret_token: exactly the WEBHOOK_SECRET value
   - allowed_updates: ["message","callback_query"]

## Security and limitations
- Never commit BOT_TOKEN or WEBHOOK_SECRET.
- This is an educational market snapshot, not a calibrated forecasting model or investment advice.
- The bot does not trade or place orders. Use observation/paper testing only.
- Public market data availability depends on the provider and network.
