/* PostgreSQL temporaire pour les tests (mêmes réglages que tests/db-rls.js) : bouchon Supabase + migrations.
   start() → { psql, as, stop } ; null si PostgreSQL 16 n'est pas installé. */
const { execFileSync, spawnSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const ROOT = path.resolve(__dirname, '../..');
function start(migrations) {
  const BIN = ['/usr/lib/postgresql/16/bin', '/usr/lib/postgresql/17/bin', '/usr/lib/postgresql/15/bin'].find((d) => fs.existsSync(path.join(d, 'initdb')));
  if (!BIN) return null;
  const asRoot = process.getuid && process.getuid() === 0;
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'arbor-pg-'));
  const run = (cmd, args) => {
    if (asRoot) {
      fs.chownSync(dir, Number(execFileSync('id', ['-u', 'postgres']).toString()), Number(execFileSync('id', ['-g', 'postgres']).toString()));
      return execFileSync('su', ['postgres', '-c', [cmd, ...args].map((a) => `'${a}'`).join(' ')], { stdio: 'pipe' });
    }
    return execFileSync(cmd, args, { stdio: 'pipe' });
  };
  const PORT = String(55000 + Math.floor(Math.random() * 900));
  run(path.join(BIN, 'initdb'), ['-D', path.join(dir, 'data'), '-U', 'postgres', '--auth=trust']);
  run(path.join(BIN, 'pg_ctl'), ['-D', path.join(dir, 'data'), '-o', `-p ${PORT} -k ${dir} -c listen_addresses=`, '-l', path.join(dir, 'log'), '-w', 'start']);
  const stop = () => { try { run(path.join(BIN, 'pg_ctl'), ['-D', path.join(dir, 'data'), '-m', 'fast', 'stop']); } catch (e) { /* déjà arrêté */ } fs.rmSync(dir, { recursive: true, force: true }); };
  process.on('exit', stop);
  const psql = (sql) => {
    const r = spawnSync('psql', ['-h', dir, '-p', PORT, '-U', 'postgres', '-d', 'postgres', '-v', 'ON_ERROR_STOP=1', '-At', '-q'], { input: sql, encoding: 'utf8' });
    return { ok: r.status === 0, out: (r.stdout || '').trim(), err: (r.stderr || '').trim() };
  };
  const as = (userId, sql) => {
    const claims = JSON.stringify({ sub: userId, role: 'authenticated' }).replace(/'/g, "''");
    return psql(`begin; set local role authenticated; select set_config('request.jwt.claims', '${claims}', true) \\g /dev/null\n${sql}\ncommit;`);
  };
  for (const f of ['tests/db/supabase-stub.sql', ...migrations]) {
    const r = psql(fs.readFileSync(path.join(ROOT, f), 'utf8'));
    if (!r.ok) throw new Error(`${f} : ${r.err.slice(0, 300)}`);
  }
  return { psql, as, stop };
}
module.exports = { start };
