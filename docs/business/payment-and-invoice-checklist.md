# Payment And Invoice Checklist

Use this before sending a quote or order form.

## Founder Must Fill

- Contracting entity:
- Contact name:
- Contact phone:
- Contact email:
- Bank account name:
- Bank account number:
- Bank name:
- WeChat Pay collection path:
- Alipay collection path:
- Invoice entity:
- Tax number:
- Invoice type:
- Invoice content:
- Invoice timing:

## Local Payment Provider Status

Payment provider credentials have been captured locally for internal setup:

- Local env file: `.private/payment-providers.env`
- Local redacted summary: `.private/payment-providers.summary.md`

Do not copy provider private keys, API v3 keys, public/private key material, merchant serials, or reconcile secrets into docs, Git commits, chat, screenshots, or customer-facing materials.

For the first controlled commercial customer, prefer manual collection unless the founder explicitly approves direct WeChat Pay / Alipay integration in Basevora.

Payment checkout implementation notes: `docs/operations/payment-provider-integration.md`

## Default Payment Rules

- First 30-day commercial package: prefer 100% upfront.
- If customer procurement requires staged payment: 50% before setup, 50% after acceptance.
- Work starts after payment proof or signed order form, unless founder approves otherwise.
- Out-of-scope work is quoted separately before implementation.

## Payment Proof To Archive

- Signed order form or customer written confirmation.
- Payment screenshot or bank receipt.
- Invoice request information.
- Agreed commercial scope.
- Acceptance checklist.

## Internal No-Go

Do not start a paid customer engagement if:

- No contracting/payment path is confirmed.
- The customer expects 24/7 SLA without a separate support agreement.
- Customer data access is unclear.
- Customer asks for payment/mini-program/ICP/legal compliance work that is not scoped.
