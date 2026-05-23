# Payment Provider Integration

Status: implemented for controlled pilot checkout.

## Scope

Basevora now has a server-side billing checkout path:

- `GET /v0/billing/packages`
- `GET /v0/billing/orders`
- `POST /v0/billing/checkout`
- `POST /v0/billing/webhooks/alipay`

Checkout requires a platform account session. Payment credentials stay server-side.

## Packages

Current pilot packages:

- `pilot_30d_standard`: RMB 9,800 / 30 days.
- `pilot_30d_founder_floor`: RMB 4,980 / 30 days, founder approval required.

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

Required env:

- `WECHAT_MCH_ID`
- `WECHAT_APP_ID`
- `WECHAT_MERCHANT_SERIAL_NO`
- `WECHAT_NOTIFY_URL`
- `WECHAT_PAY_PRIVATE_KEY` or `WECHAT_PAY_PRIVATE_KEY_PATH`

The WeChat API v3 key is captured for callback decryption, but automatic WeChat callback confirmation is not enabled yet. Do not rely on WeChat auto-paid status until the encrypted callback decrypt/verify flow is added and tested.

## Secret Handling

Local raw provider credentials are stored only under `.private/`.

Do not copy private keys, API v3 keys, merchant serials, or reconcile secrets into Git-tracked docs, screenshots, customer emails, or chat messages.

## Production Rollout Rule

For the first controlled paid pilot:

1. Prefer manual collection or Alipay checkout first.
2. Confirm `ALIPAY_NOTIFY_URL` points to `https://basevora.tokenaicloud.com/api/v0/billing/webhooks/alipay` before accepting live Alipay payments.
3. Keep WeChat checkout internal until API v3 encrypted callback handling is complete.
4. Confirm paid status in the Dashboard/order log and payment provider console before starting paid work.
