# Tencent Cloud SMS

Basevora supports Tencent Cloud SMS as a production SMS provider. The integration is server-side only; never expose Tencent Cloud keys to browser or mini-program clients.

## Required Tencent Cloud Inputs

- `TENCENT_CLOUD_SECRET_ID`
- `TENCENT_CLOUD_SECRET_KEY`
- `TENCENT_SMS_SDK_APP_ID`
- `TENCENT_SMS_SIGN_NAME`
- `TENCENT_SMS_TEMPLATE_ID`

Optional:

- `TENCENT_SMS_REGION`, defaults to `ap-guangzhou`
- `TENCENT_SMS_ENDPOINT`, defaults to `sms.tencentcloudapi.com`
- `TENCENT_SMS_TIMEOUT_SECONDS`, defaults to `30`

The SMS sign name and template ID must already be approved in Tencent Cloud SMS. Domestic phone numbers can be entered as 11-digit China mobile numbers, `86...`, `0086...`, or E.164 such as `+8613812345678`; Basevora normalizes them to E.164 before calling Tencent Cloud.

## Production Env

```bash
SMS_PROVIDER=tencent-cloud
TENCENT_CLOUD_SECRET_ID=replace_with_secret_id
TENCENT_CLOUD_SECRET_KEY=replace_with_secret_key
TENCENT_SMS_REGION=ap-guangzhou
TENCENT_SMS_ENDPOINT=sms.tencentcloudapi.com
TENCENT_SMS_SDK_APP_ID=1400000000
TENCENT_SMS_SIGN_NAME=Basevora
TENCENT_SMS_TEMPLATE_ID=123456
TENCENT_SMS_TIMEOUT_SECONDS=30
```

`/api/v0/runtime/status` reports:

- `sms.provider`
- `sms.configured`
- `sms.sdkAppIdConfigured`
- `sms.signNameConfigured`
- `sms.templateIdConfigured`

## Test Send

After credentials, sign, and template are ready, use the control-plane-only test endpoint:

```bash
curl -X POST https://basevora.tokenaicloud.com/api/v0/notifications/sms/test \
  -H "content-type: application/json" \
  -H "x-lingbase-control-plane-token: $LINGBASE_CONTROL_PLANE_TOKEN" \
  -d '{
    "phoneNumber": "+8613812345678",
    "templateParams": ["123456", "5"],
    "sessionContext": "production-smoke"
  }'
```

`templateParams` must match the variables in the approved Tencent Cloud template. For a one-variable verification-code template, pass one value.

## Auth Phone OTP

The public Auth API uses the same Tencent Cloud SMS provider for passwordless phone sign-in:

```bash
curl -X POST https://basevora.tokenaicloud.com/api/v0/projects/{projectId}/auth/phone-code/request \
  -H "content-type: application/json" \
  -d '{"phoneNumber":"13812345678"}'

curl -X POST https://basevora.tokenaicloud.com/api/v0/projects/{projectId}/auth/phone-code/confirm \
  -H "content-type: application/json" \
  -d '{"phoneNumber":"13812345678","code":"123456"}'
```

In production the request endpoint returns only `{ "ok": true }`; the six-digit code is sent by SMS. In local development, set `AUTH_RETURN_TEST_TOKENS=true` to return the code directly for testing.
