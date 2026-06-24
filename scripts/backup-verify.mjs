#!/usr/bin/env node
/**
 * LingBase Backup Verification Script
 * Usage: node scripts/backup-verify.mjs [--latest] [--restore-test] [file]
 */
import { readdirSync, statSync, existsSync, createReadStream } from 'node:fs';
import { resolve, join, basename } from 'node:path';
import { execSync } from 'node:child_process';
import { createHash } from 'node:crypto';

const BACKUP_DIR = process.env.BACKUP_DIR || resolve('backups');
const VERIFY_DB = process.env.VERIFY_DB_NAME || 'lingbase_verify';
const PG_HOST = process.env.POSTGRES_HOST || 'localhost';
const PG_PORT = process.env.POSTGRES_PORT || '5432';
const PG_USER = process.env.POSTGRES_USER || 'lingbase';
const PG_PASS = process.env.POSTGRES_PASSWORD || '';

const results = { timestamp: new Date().toISOString(), checks: [], passed: 0, failed: 0, warnings: 0 };

function addCheck(name, status, detail) {
  results.checks.push({ name, status, detail, checkedAt: new Date().toISOString() });
  if (status === 'pass') results.passed++;
  else if (status === 'fail') results.failed++;
  else results.warnings++;
  const icon = status === 'pass' ? 'PASS' : status === 'fail' ? 'FAIL' : 'WARN';
  console.log('  [' + icon + '] ' + name + ': ' + detail);
}

function findLatest() {
  if (!existsSync(BACKUP_DIR)) return null;
  const files = readdirSync(BACKUP_DIR)
    .filter(f => f.endsWith('.sql') || f.endsWith('.sql.gz') || f.endsWith('.dump'))
    .map(f => ({ name: f, path: join(BACKUP_DIR, f), size: statSync(join(BACKUP_DIR, f)).size, mtime: statSync(join(BACKUP_DIR, f)).mtimeMs }))
    .sort((a, b) => b.mtime - a.mtime);
  return files[0] || null;
}

function checksum(fp) {
  return new Promise((res, rej) => {
    const h = createHash('sha256');
    const s = createReadStream(fp);
    s.on('data', d => h.update(d));
    s.on('end', () => res(h.digest('hex')));
    s.on('error', rej);
  });
}

async function verifyFile(filePath) {
  console.log('\nVerifying: ' + filePath);
  if (!existsSync(filePath)) { addCheck('File exists', 'fail', 'Not found'); return false; }
  const st = statSync(filePath);
  addCheck('File exists', 'pass', 'Size: ' + (st.size / 1024 / 1024).toFixed(2) + ' MB');
  if (st.size < 1024) { addCheck('File size', 'fail', 'Too small (< 1KB)'); return false; }
  addCheck('File size', 'pass', 'Size is reasonable');
  const cs = await checksum(filePath);
  addCheck('Checksum', 'pass', 'SHA-256: ' + cs.slice(0, 16) + '...');
  const age = (Date.now() - st.mtimeMs) / 3600000;
  if (age > 48) addCheck('Backup age', 'warn', age.toFixed(1) + 'h old');
  else addCheck('Backup age', 'pass', age.toFixed(1) + 'h old');
  return true;
}

async function verifyRestore(filePath) {
  console.log('\nTesting restore...');
  if (!PG_PASS) { addCheck('Restore test', 'warn', 'POSTGRES_PASSWORD not set, skipping'); return; }
  const env = { ...process.env, PGPASSWORD: PG_PASS };
  const psql = (sql) => execSync('psql -h ' + PG_HOST + ' -p ' + PG_PORT + ' -U ' + PG_USER + ' -c "' + sql + '"', { env, stdio: 'pipe', timeout: 10000 });
  try {
    psql('DROP DATABASE IF EXISTS ' + VERIFY_DB + ';');
    psql('CREATE DATABASE ' + VERIFY_DB + ';');
    addCheck('Create test DB', 'pass', VERIFY_DB + ' created');
  } catch (e) { addCheck('Create test DB', 'fail', e.message); return; }
  try {
    const isGz = filePath.endsWith('.gz');
    const cmd = isGz
      ? 'gunzip -c "' + filePath + '" | psql -h ' + PG_HOST + ' -p ' + PG_PORT + ' -U ' + PG_USER + ' -d ' + VERIFY_DB
      : 'psql -h ' + PG_HOST + ' -p ' + PG_PORT + ' -U ' + PG_USER + ' -d ' + VERIFY_DB + ' -f "' + filePath + '"';
    execSync(cmd, { env, stdio: 'pipe', timeout: 120000, shell: true });
    addCheck('Restore data', 'pass', 'Restored successfully');
  } catch (e) { addCheck('Restore data', 'fail', e.message); }
  try {
    const out = execSync('psql -h ' + PG_HOST + ' -p ' + PG_PORT + ' -U ' + PG_USER + ' -d ' + VERIFY_DB + " -t -c \\"SELECT count(*) FROM information_schema.tables WHERE table_schema='public';\\"", { env, stdio: 'pipe', timeout: 10000 });
    const cnt = parseInt(out.toString().trim(), 10);
    addCheck('Table check', cnt > 0 ? 'pass' : 'fail', cnt + ' tables after restore');
  } catch (e) { addCheck('Table check', 'warn', e.message); }
  try { psql('DROP DATABASE IF EXISTS ' + VERIFY_DB + ';'); addCheck('Cleanup', 'pass', 'Cleaned up'); }
  catch (e) { addCheck('Cleanup', 'warn', e.message); }
}

function verifySchedule() {
  console.log('\nChecking schedule...');
  const files = existsSync(BACKUP_DIR)
    ? readdirSync(BACKUP_DIR).filter(f => f.endsWith('.sql') || f.endsWith('.sql.gz') || f.endsWith('.dump'))
        .map(f => ({ name: f, mtime: statSync(join(BACKUP_DIR, f)).mtimeMs })).sort((a, b) => b.mtime - a.mtime)
    : [];
  if (files.length === 0) { addCheck('Backups', 'fail', 'No backups found'); return; }
  addCheck('Backup count', 'pass', files.length + ' files');
  if (files.length >= 2) {
    const gap = (files[0].mtime - files[1].mtime) / 3600000;
    addCheck('Frequency', gap <= 25 ? 'pass' : 'warn', 'Gap: ' + gap.toFixed(1) + 'h');
  }
  const age = (Date.now() - files[0].mtime) / 3600000;
  if (age <= 24) addCheck('Latest', 'pass', age.toFixed(1) + 'h ago');
  else if (age <= 48) addCheck('Latest', 'warn', age.toFixed(1) + 'h ago');
  else addCheck('Latest', 'fail', age.toFixed(1) + 'h ago (> 48h)');
}

async function main() {
  const args = process.argv.slice(2);
  const doRestore = args.includes('--restore-test');
  console.log('\n=== LingBase Backup Verification ===\n');
  verifySchedule();
  let backup = null;
  if (doRestore || args.includes('--latest') || args.length === 0) {
    backup = findLatest();
    if (!backup) addCheck('Find backup', 'fail', 'None in ' + BACKUP_DIR);
    else { console.log('Latest: ' + backup.name); await verifyFile(backup.path); }
  } else {
    const t = args.find(a => !a.startsWith('--'));
    if (t) { backup = { path: resolve(t), name: basename(t) }; await verifyFile(backup.path); }
  }
  if (doRestore && backup) await verifyRestore(backup.path);
  console.log('\n--- Summary ---');
  console.log('Passed: ' + results.passed + '  Failed: ' + results.failed + '  Warnings: ' + results.warnings);
  if (results.failed > 0) { console.log('RESULT: FAIL'); process.exit(1); }
  else if (results.warnings > 0) { console.log('RESULT: PASS (warnings)'); }
  else { console.log('RESULT: PASS'); }
}

main().catch(e => { console.error('Error:', e); process.exit(2); });
