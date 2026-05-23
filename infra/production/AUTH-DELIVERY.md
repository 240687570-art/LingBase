# Auth delivery

LingBase supports production Auth delivery through SMTP.

Use SMTP first for:

- Email verification codes.
- Password reset codes.

Phone/SMS login is a separate product flow because the current Auth model is email/password.

## SMTP environment

Set these values in `infra/production/.env.production`:

```bash
AUTH_DELIVERY_PROVIDER=smtp
AUTH_SMTP_HOST=smtpdm.aliyun.com
AUTH_SMTP_PORT=465
AUTH_SMTP_SECURE=true
AUTH_SMTP_USER=<smtp-username>
AUTH_SMTP_PASSWORD=<smtp-password>
AUTH_EMAIL_FROM=Basevora <noreply@example.com>
AUTH_EMAIL_REPLY_TO=support@example.com
```

After updating the env file:

```bash
cd /opt/lingbase
docker compose --env-file infra/production/.env.production -f infra/production/docker-compose.yml up -d --build api
curl -fsS https://basevora.tokenaicloud.com/api/v0/runtime/status
```

The runtime status should report:

```json
{
  "deliveryProvider": "smtp",
  "smtpConfigured": true
}
```

## Alibaba Cloud DirectMail notes

Before switching production to SMTP, finish these console-side steps:

1. Add and verify a sender domain.
2. Configure DNS records required by DirectMail.
3. Create a sender address, such as `noreply@basevora.com`.
4. Enable SMTP password for the sender.
5. Put the SMTP username/password into `.env.production`.

Keep `AUTH_DELIVERY_PROVIDER=none` until the sender domain and SMTP password are ready.
