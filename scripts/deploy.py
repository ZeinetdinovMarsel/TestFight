#!/usr/bin/env python3
"""Split deployment tool: Front (Beget FTP) + Backend-Only (VPS SSH) + sync check."""
import argparse, ftplib, json, os, subprocess, sys, tarfile, tempfile, time, urllib.request

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))


def read_sync_meta():
    out = subprocess.check_output(
        ['node', '-e', "const s=require('./shared/constants');console.log(JSON.stringify({tag:s.APP_SYNC_TAG,sig:s.SYNC_SIG}))"],
        cwd=ROOT, text=True
    )
    meta = json.loads(out.strip())
    assert meta.get('tag') and meta.get('sig'), f'Invalid sync meta: {meta}'
    return meta['tag'], meta['sig']


def run_preflight():
    print('[1/4] Checking P2P bundle and test suite...')
    subprocess.run(['npm', 'run', 'build:p2p', '--', '--check'], cwd=ROOT, shell=(os.name == 'nt'), check=True)
    subprocess.run(['npm', 'test'], cwd=ROOT, shell=(os.name == 'nt'), check=True)


def deploy_front():
    host = os.environ.get('BEGET_FTP_HOST', 'vanyakn4.beget.tech')
    user = os.environ.get('BEGET_FTP_USER', '').strip()
    pw = os.environ.get('BEGET_FTP_PASS', '').strip()
    ftp_root = '/' + os.environ.get('BEGET_FTP_ROOT', '').strip('/')
    if not user or not pw:
        raise SystemExit('Missing BEGET_FTP_USER or BEGET_FTP_PASS in environment')
    print(f'[2/4] Uploading frontend (public/ + shared/) to Beget FTP {host}:{ftp_root}...')
    ftp = ftplib.FTP()
    ftp.connect(host, 21, timeout=30)
    ftp.login(user, pw)
    ftp.set_pasv(True)
    ensured = {'', '/'}

    def ensure_dir(rdir):
        rdir = rdir.strip('/')
        if not rdir or rdir in ensured:
            return
        cur = ''
        for part in rdir.split('/'):
            cur = f'{cur}/{part}'
            if cur not in ensured:
                try:
                    ftp.mkd(cur)
                except Exception:
                    pass
                ensured.add(cur)

    def upload_tree(local_root, rem_prefix, skip_dirs=(), skip_same=()):
        cnt = 0
        base_prefix = ftp_root.strip('/')
        full_prefix = '/'.join(p for p in (base_prefix, rem_prefix.strip('/')) if p)
        for r, ds, fs in os.walk(local_root):
            ds[:] = [d for d in ds if d not in skip_dirs and not d.startswith('.')]
            rel = os.path.relpath(r, local_root).replace('\\', '/')
            rel = '' if rel == '.' else rel
            rdir = '/'.join(p for p in (full_prefix, rel) if p)
            ensure_dir(rdir)
            print(f'      -> /{rdir or "."} ({len(fs)} files)...', flush=True)
            for fn in fs:
                if fn.startswith('room_') or fn.startswith('.'):
                    continue
                lp = os.path.join(r, fn)
                rp = ('/' + f'{rdir}/{fn}'.strip('/')).replace('//', '/')
                if fn in skip_same or fn.lower().endswith(('.wav', '.mp3', '.ogg')):
                    try:
                        if ftp.size(rp) == os.path.getsize(lp):
                            continue
                    except Exception:
                        pass
                for attempt in range(2):
                    try:
                        with open(lp, 'rb') as fh:
                            ftp.storbinary(f'STOR {rp}', fh)
                        break
                    except ftplib.all_errors:
                        if attempt == 1:
                            raise
                        ftp.connect(host, 21, timeout=30)
                        ftp.login(user, pw)
                        ftp.set_pasv(True)
                cnt += 1
        return cnt

    for obsolete in (
        '/shared/slotsConfig.js', '/js/drawSlots.js', '/js/slotsUi.js',
        '/audio/modes/race/nitro1.ogg', '/audio/modes/race/nitro2.ogg',
        '/audio/modes/derby/banana_slip1.ogg', '/audio/modes/roulette/thunder1.ogg', '/audio/modes/dice_drop/thunder1.ogg'
    ):
        try:
            ftp.delete(obsolete)
        except Exception:
            pass

    for sub in ('cs', 'modes'):
        adir = os.path.join(ROOT, 'public', 'audio', sub)
        if os.path.isdir(adir):
            audio_files = []
            for r, _ds, fs in os.walk(adir):
                for fn in fs:
                    if fn.lower().endswith(('.mp3', '.wav', '.ogg')):
                        audio_files.append(os.path.relpath(os.path.join(r, fn), adir).replace('\\', '/'))
            audio_files.sort()
            with open(os.path.join(adir, 'manifest.json'), 'w', encoding='utf-8') as mf:
                json.dump({'files': audio_files}, mf, indent=2)

    c1 = upload_tree(os.path.join(ROOT, 'public'), '', skip_dirs=('signal_data',), skip_same=('three.min.js',))
    c2 = upload_tree(os.path.join(ROOT, 'shared'), 'shared')
    ftp.quit()
    print(f'      Frontend deployed: public={c1}, shared={c2}')


def run_ssh(cmd_args, env):
    return subprocess.run(cmd_args, env=env, stdin=subprocess.DEVNULL, capture_output=True, text=True)


def make_askpass_files(pw):
    if os.name == 'nt':
        fd_py, py_ask = tempfile.mkstemp(suffix='.py')
        fd_cmd, cmd_ask = tempfile.mkstemp(suffix='.cmd')
        os.close(fd_py); os.close(fd_cmd)
        with open(py_ask, 'w', encoding='utf-8') as f:
            f.write("import os, sys\nsys.stdout.write(os.environ['_DEPLOY_VPS_PW'] + '\\n')\n")
        with open(cmd_ask, 'w', encoding='utf-8') as f:
            f.write(f'@"{sys.executable}" "{py_ask}"\r\n')
        return cmd_ask, [py_ask, cmd_ask]
    fd_sh, sh_ask = tempfile.mkstemp(suffix='.sh')
    os.close(fd_sh)
    with open(sh_ask, 'w', encoding='utf-8') as f:
        f.write('#!/bin/sh\nprintf "%s\\n" "$_DEPLOY_VPS_PW"\n')
    os.chmod(sh_ask, 0o700)
    return sh_ask, [sh_ask]


def deploy_back():
    host = os.environ.get('VPS_HOST', '109.69.20.104')
    user = os.environ.get('VPS_USER', 'root')
    pw = os.environ.get('VPS_PASS', '').strip()
    key = os.environ.get('VPS_KEY', '').strip()
    vdir = os.environ.get('VPS_DIR', '/opt/testfight')
    furl = os.environ.get('VPS_FRONTEND_URL', '').strip()
    if not pw and not key:
        raise SystemExit('Missing VPS_PASS or VPS_KEY in environment')

    print(f'[3/4] Uploading backend-only build (server.js + server/ + shared/) to {user}@{host}:{vdir}...')
    fd_tgz, tgz = tempfile.mkstemp(suffix='.tar.gz')
    os.close(fd_tgz)
    temps = [tgz]
    try:
        with tarfile.open(tgz, 'w:gz') as tar:
            for top in ('server.js', 'package.json'):
                tar.add(os.path.join(ROOT, top), arcname=top)
            for folder in ('server', 'shared'):
                for r, ds, fs in os.walk(os.path.join(ROOT, folder)):
                    ds[:] = [d for d in ds if not d.startswith('.')]
                    for fn in fs:
                        if not fn.startswith('.'):
                            fp = os.path.join(r, fn)
                            tar.add(fp, arcname=os.path.relpath(fp, ROOT).replace('\\', '/'))

        env = dict(os.environ)
        ssh_opts = ['-o', 'StrictHostKeyChecking=accept-new', '-o', 'ConnectTimeout=15']
        if key:
            ssh_opts += ['-o', 'BatchMode=yes', '-o', 'IdentitiesOnly=yes', '-i', key]
        else:
            ask_path, ask_temps = make_askpass_files(pw)
            temps.extend(ask_temps)
            env.update({'_DEPLOY_VPS_PW': pw, 'SSH_ASKPASS': ask_path, 'SSH_ASKPASS_REQUIRE': 'force', 'DISPLAY': 'none:0'})
            ssh_opts += ['-o', 'NumberOfPasswordPrompts=1', '-o', 'PreferredAuthentications=password,keyboard-interactive']

        p1 = run_ssh(['scp', *ssh_opts, tgz, f'{user}@{host}:/tmp/tt_back.tar.gz'], env)
        if p1.returncode != 0:
            raise RuntimeError(p1.stderr or p1.stdout)

        furl_line = f'Environment=FRONTEND_URL={furl}\n' if furl else ''
        remote = f'''set -e
mkdir -p {vdir}
OLD_PKG=$(sha256sum {vdir}/package.json 2>/dev/null | awk '{{print $1}}' || true)
rm -rf /tmp/tt_back && mkdir -p /tmp/tt_back
tar -xzf /tmp/tt_back.tar.gz -C /tmp/tt_back
rm -f /tmp/tt_back.tar.gz
rm -rf {vdir}/server {vdir}/shared {vdir}/public
cp -a /tmp/tt_back/server /tmp/tt_back/shared /tmp/tt_back/server.js /tmp/tt_back/package.json {vdir}/
rm -rf /tmp/tt_back
cd {vdir}
NEW_PKG=$(sha256sum package.json | awk '{{print $1}}')
if [ "$OLD_PKG" != "$NEW_PKG" ] || [ ! -d node_modules ]; then
  npm install --omit=dev
fi
node --check server.js
node -e "require('express'); require('ws'); require('./shared/constants');"
cat > /etc/systemd/system/testfight.service <<'EOF'
[Unit]
Description=TestFight game server (Backend Only)
After=network.target

[Service]
Type=simple
WorkingDirectory={vdir}
ExecStart=/usr/bin/node server.js
Environment=PORT=3000
Environment=BACKEND_ONLY=1
{furl_line}Restart=always
RestartSec=3
User=root

[Install]
WantedBy=multi-user.target
EOF
systemctl daemon-reload
systemctl restart testfight.service
systemctl is-active testfight.service
'''
        p2 = run_ssh(['ssh', *ssh_opts, f'{user}@{host}', remote], env)
        if p2.returncode != 0:
            raise RuntimeError(p2.stderr or p2.stdout)
        print('      Backend deployed & testfight.service restarted cleanly.')
    finally:
        for p in temps:
            try:
                os.remove(p)
            except Exception:
                pass


def verify_live(vps_host, strict=True):
    tag, sig = read_sync_meta()
    print(f'[4/4] Verifying http://{vps_host}:3000/health matches {tag}:{sig}...')
    last_err = None
    data = None
    for _ in range(6):
        try:
            with urllib.request.urlopen(f'http://{vps_host}:3000/health', timeout=5) as r:
                data = json.loads(r.read().decode('utf-8'))
                break
        except Exception as exc:
            last_err = exc
            time.sleep(1)
    if data is None:
        if strict:
            raise RuntimeError(f'Health check failed: {last_err}')
        print(f'      WARNING: Could not reach VPS /health to verify sync ({last_err})')
        return
    print('      /health:', data)
    if data.get('syncTag') != tag or data.get('syncSig') != sig:
        msg = f'Sync mismatch! Local/Front={tag}:{sig}, Live VPS={data.get("syncTag")}:{data.get("syncSig")}'
        if strict:
            raise RuntimeError(msg)
        print('      WARNING:', msg)
    if strict:
        assert data.get('ok') and data.get('role') == 'backend_only', f'Unexpected /health role: {data}'


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--target', choices=('all', 'front', 'back'), default='all')
    ap.add_argument('--skip-tests', action='store_true')
    args = ap.parse_args()
    if not args.skip_tests:
        run_preflight()
    if args.target in ('all', 'front'):
        deploy_front()
    if args.target in ('all', 'back'):
        deploy_back()
    verify_live(os.environ.get('VPS_HOST', '109.69.20.104'), strict=(args.target in ('all', 'back')))
    print('DEPLOY COMPLETE AND SYNCHRONIZED!')


if __name__ == '__main__':
    main()
