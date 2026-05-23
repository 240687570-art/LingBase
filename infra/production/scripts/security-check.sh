#!/usr/bin/env bash
set -euo pipefail

DEPLOY_ROOT="${LINGBASE_DEPLOY_ROOT:-/opt/lingbase}"
ENV_FILE="${LINGBASE_ENV_FILE:-$DEPLOY_ROOT/infra/production/.env.production}"
failures=()

fail() {
  failures+=("$1")
}

expect_file_mode() {
  local path="$1"
  local expected="$2"
  if [ ! -e "$path" ]; then
    fail "$path is missing"
    return
  fi

  local actual
  actual="$(stat -c '%a' "$path")"
  if [ "$actual" != "$expected" ]; then
    fail "$path mode is $actual, expected $expected"
  fi
}

expect_listening_port() {
  local port="$1"
  if ! ss -tulpn | awk '{print $5}' | grep -Eq "(:|])${port}$"; then
    fail "port $port is not listening"
  fi
}

reject_listening_port() {
  local port="$1"
  if ss -tulpn | awk '{print $5}' | grep -Eq "(:|])${port}$"; then
    fail "port $port is unexpectedly listening"
  fi
}

if [ ! -f "$ENV_FILE" ]; then
  fail "production env file is missing"
else
  expect_file_mode "$ENV_FILE" "600"
fi

expect_file_mode "$DEPLOY_ROOT/infra/production/nginx/.htpasswd" "600"
expect_file_mode "/root/.ssh/authorized_keys" "600"

sshd_effective="$(sshd -T)"
echo "$sshd_effective" | grep -q '^passwordauthentication no$' || fail "SSH password authentication is not disabled"
echo "$sshd_effective" | grep -Eq '^permitrootlogin (without-password|prohibit-password)$' || fail "root SSH login is not key-only"
echo "$sshd_effective" | grep -q '^pubkeyauthentication yes$' || fail "SSH pubkey authentication is not enabled"

ufw status | grep -q '^Status: active$' || fail "UFW is not active"
for allowed in "22/tcp" "80/tcp" "443/tcp"; do
  ufw status | grep -q "^${allowed}[[:space:]]*ALLOW" || fail "UFW does not allow $allowed"
done
for blocked in "8888/tcp" "20/tcp" "21/tcp" "888/tcp" "28046/tcp" "39000:40000/tcp"; do
  if ufw status | grep -q "^${blocked}[[:space:]]*ALLOW"; then
    fail "UFW still allows $blocked"
  fi
done

expect_listening_port 22
expect_listening_port 80
expect_listening_port 443
reject_listening_port 8888
reject_listening_port 20
reject_listening_port 21
reject_listening_port 888
reject_listening_port 28046

if systemctl is-active --quiet bt.service; then
  fail "bt.service is still active"
fi
if systemctl is-enabled --quiet bt.service 2>/dev/null; then
  fail "bt.service is still enabled"
fi

docker_ports="$(docker ps --format '{{.Names}} {{.Ports}}')"
echo "$docker_ports" | grep -q 'lingbase-nginx .*0.0.0.0:80->80/tcp' || fail "nginx does not publish port 80"
echo "$docker_ports" | grep -q 'lingbase-nginx .*0.0.0.0:443->443/tcp' || fail "nginx does not publish port 443"
if echo "$docker_ports" | grep -Ev '^(lingbase-nginx |[^ ]+ [0-9]+/tcp|[^ ]+ )' | grep -q '0.0.0.0'; then
  fail "a non-nginx container appears to publish a public port"
fi

if [ "${#failures[@]}" -gt 0 ]; then
  printf 'security_status=failed\n'
  printf 'failure=%s\n' "${failures[@]}"
  exit 1
fi

printf 'security_status=ok\n'
