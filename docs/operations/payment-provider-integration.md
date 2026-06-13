# Payment Provider Integration

Status: implemented for controlled pilot checkout.

## Scope

Basevora now has a server-side billing checkout path:

- `GET /v0/billing/packages`
- `GET /v0/billing/orders`
- `POST /v0/billing/checkout`
- `POST /v0/billing/webhooks/alipay`
- `POST /v0/billing/webhooks/wechat`

Checkout requires a platform account session. Payment credentials stay server-side.

## Packages

Current pilot packages:

- `team_trial_30d`: RMB 299 / 30 days.
- `delivery_support_30d`: RMB 999 / 30 days, for assisted launch support.

## Alipay

The API generates a signed `alipay.trade.page.pay` URL. The customer can be redirected to that URL for payment.

Alipay async notifications are parsed as `application/x-www-form-urlencoded`, verified with RSA2, and successful notifications update the billing order to `paid`.

Required env:

- `ALIPAY_APP_ID`
- `ALIPAY_PRIVATE_KEY`
- `ALIPAY_PUBLIC_KEY`
- `ALIPAY_NOTIFY_URL`
- `ALIPAY_RETURN_URL`
- `ALIPAY_GATEWAY_URL`
- `ALIPAY_RECONCILE_SECRET`

## WeChat Pay

The API can create a WeChat Pay API v3 Native order and return `code_url` for QR payment.

WeChat Pay API v3 notifications are verified with the configured WeChat platform public key, decrypted with the merchant API v3 key, and successful `trade_state=SUCCESS` notifications update the billing order to `paid`.

Required env:

- `WECHAT_MCH_ID`
- `WECHAT_APP_ID`
- `WECHAT_API_V3_KEY`
- `WECHAT_MERCHANT_SERIAL_NO`
- `WECHAT_NOTIFY_URL`
- `WECHAT_PAY_PRIVATE_KEY` or `WECHAT_PAY_PRIVATE_KEY_PATH`
- `WECHAT_PLATFORM_PUBLIC_KEY` or `WECHAT_PLATFORM_PUBLIC_KEY_PATH`
- `WECHAT_PLATFORM_PUBLIC_KEY_ID`

Optional local rehearsal env:

- `WECHAT_PAY_API_BASE_URL`: local/mock API base URL override. Leave unset in production so the official WeChat Pay API is used.

## Secret Handling

Local raw provider credentials are stored only under `.private/`.

Do not copy private keys, API v3 keys, merchant serials, or reconcile secrets into Git-tracked docs, screenshots, customer emails, or chat messages.

## Production Rollout Rule

For the first controlled paid pilot:

1. Prefer manual collection or Alipay checkout first if the production WeChat merchant account has not completed a real callback drill.
2. Confirm `ALIPAY_NOTIFY_URL` points to `https://basevora.tokenaicloud.com/api/v0/billing/webhooks/alipay` before accepting live Alipay payments.
3. Confirm `WECHAT_NOTIFY_URL` points to `https://basevora.tokenaicloud.com/api/v0/billing/webhooks/wechat` before accepting live WeChat payments.
4. Confirm paid status in the Dashboard/order log and payment provider console before starting paid work.
