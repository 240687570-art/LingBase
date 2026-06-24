#!/bin/bash
# Fix AUTH_EMAIL_FROM quoting in .env.production
sed -i 's/^AUTH_EMAIL_FROM=Basevora <noreply@mail.tokenaicloud.com>$/AUTH_EMAIL_FROM="Basevora <noreply@mail.tokenaicloud.com>"/' /opt/lingbase/infra/production/.env.production
echo "Fixed. grep:"
grep AUTH_EMAIL_FROM /opt/lingbase/infra/production/.env.production
