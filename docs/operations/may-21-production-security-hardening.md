# May 21 Production Security Hardening

Date: 2026-05-21

Target: reduce the first production ECS host attack surface after SMS, OSS, backup, and restore checks were completed.

## Result

Status: passed.

## Changes Applied

- SSH password login disabled.
- Root SSH login changed to key-only.
- Current deployment SSH key was verified after reloading `sshd`.
- UFW now only allows public inbound `22/tcp`, `80/tcp`, and `443/tcp`.
- BaoTa/BT Panel was stopped and disabled.
- UFW rules for `8888/tcp`, `20/tcp`, `21/tcp`, `888/tcp`, `28046/tcp`, and `39000:40000/tcp` were removed.
- Dashboard Basic Auth file was tightened to mode `600`.

## Current Public Listening Ports

- `22/tcp`: SSH key login only.
- `80/tcp`: Nginx HTTP redirect and ACME challenge.
- `443/tcp`: Nginx HTTPS.

Docker publishes only Nginx to the public network. API, Dashboard, Postgres, Redis, and MinIO stay on the Docker network.

## Verification

- Key-based SSH login succeeded after `sshd` reload.
- `sshd -T` reports:
  - `passwordauthentication no`
  - `permitrootlogin without-password`
  - `pubkeyauthentication yes`
- UFW is active with only `22/tcp`, `80/tcp`, and `443/tcp` allowed.
- `bt.service` is inactive and disabled.
- Runtime status remains `warnings=[]`.
- Health check remains `status=ok`.

## Manual Check

Run this on the ECS host:

```bash
/usr/local/bin/lingbase-security-check
```

Expected output:

```text
security_status=ok
```

## Remaining Manual Boundary

Alibaba Cloud Security Group should mirror the host firewall and allow only `22`, `80`, and `443` unless a temporary maintenance window requires otherwise.
