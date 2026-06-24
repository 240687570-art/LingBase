import smtplib, sys, os
from email.mime.text import MIMEText

env = {}
env_path = os.environ.get("LINGBASE_ENV_FILE", "/opt/lingbase/infra/production/.env.production")
with open(env_path) as f:
    for line in f:
        line = line.strip()
        if line and not line.startswith("#") and "=" in line:
            k, v = line.split("=", 1)
            env[k.strip()] = v.strip().strip('"')

subject = sys.argv[1] if len(sys.argv) > 1 else "LingBase Health Alert"
body = sys.stdin.read().strip()

msg = MIMEText(body, "plain", "utf-8")
msg["Subject"] = f"[LingBase] {subject}"
msg["From"] = env.get("AUTH_EMAIL_FROM", "noreply@mail.tokenaicloud.com")
msg["To"] = env.get("ALERT_EMAIL", env.get("AUTH_EMAIL_REPLY_TO", "support@basevora.tokenaicloud.com"))

with smtplib.SMTP_SSL(env.get("AUTH_SMTP_HOST", "smtpdm.aliyun.com"), int(env.get("AUTH_SMTP_PORT", 465))) as s:
    s.login(env["AUTH_SMTP_USER"], env["AUTH_SMTP_PASSWORD"])
    s.send_message(msg)

print("Alert sent to", msg["To"])
