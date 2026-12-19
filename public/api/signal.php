<?php
declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store, no-cache, must-revalidate');
header('X-Content-Type-Options: nosniff');

const ROOM_TTL = 1200;
const MAX_ROOM_AGE = 14400;
const GUEST_SIG_TTL = 180;
const MAX_ROOMS = 100;
const MAX_BODY_BYTES = 131072;
const MAX_OFFERS = 24;
const MAX_ICE_QUEUE = 48;
const MAX_RELAY_IN = 120;
const MAX_RELAY_OUT = 60;
const MAX_GUEST_ICE_PUSHES = 20;
const GUARD_LINE = "<?php http_response_code(403); exit; ?>\n";

function respond(array $data, int $code = 200): void {
  http_response_code($code);
  echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
  exit;
}

function str_val($src, string $key, string $def = ''): string {
  return (is_array($src) && isset($src[$key]) && is_string($src[$key])) ? $src[$key] : $def;
}

function ensure_htaccess(string $dir): void {
  $ht = $dir . '/.htaccess';
  if (!file_exists($ht)) {
    @file_put_contents($ht, "Options -Indexes\n<IfModule mod_authz_core.c>\n  Require all denied\n</IfModule>\n<IfModule !mod_authz_core.c>\n  Order allow,deny\n  Deny from all\n</IfModule>\n");
  }
}

function get_data_dir(): string {
  $candidates = [];
  $parent = @dirname(__DIR__, 2);
  if ($parent && @is_writable($parent)) $candidates[] = $parent . '/pencil_signal_data';
  $tmp = @sys_get_temp_dir();
  if ($tmp && @is_writable($tmp)) $candidates[] = rtrim($tmp, '/\\') . '/pencil_signal_' . substr(hash('sha256', __FILE__), 0, 12);

  foreach ($candidates as $dir) {
    if (!is_dir($dir)) @mkdir($dir, 0700, true);
    if (is_dir($dir) && is_writable($dir) && !is_link($dir)) {
      ensure_htaccess($dir);
      return $dir;
    }
  }
  respond(['ok' => false, 'error' => 'Storage unavailable'], 500);
  exit;
}

function read_body(): array {
  $raw = file_get_contents('php://input', false, null, 0, MAX_BODY_BYTES + 1);
  if ($raw === false) return [];
  if (strlen($raw) > MAX_BODY_BYTES) respond(['ok' => false, 'error' => 'Payload too large'], 413);
  if ($raw === '') return [];
  $decoded = json_decode($raw, true, 16);
  return is_array($decoded) ? $decoded : [];
}

function valid_code(string $code): bool {
  return (bool)preg_match('/^[2-9A-HJ-NP-Z]{4}$/', $code);
}

function room_path(string $dir, string $code): string {
  return $dir . '/room_' . $code . '.php';
}

function load_room_locked($fp): ?array {
  rewind($fp);
  $raw = stream_get_contents($fp);
  if ($raw === false || $raw === '') return null;
  $nl = strpos($raw, "\n");
  $json = $nl !== false ? substr($raw, $nl + 1) : $raw;
  $data = json_decode($json, true, 16);
  return is_array($data) ? $data : null;
}

function save_room_locked($fp, array $room): bool {
  $json = json_encode($room, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
  if ($json === false) return false;
  rewind($fp);
  ftruncate($fp, 0);
  fwrite($fp, GUARD_LINE . $json);
  fflush($fp);
  return true;
}

function gc_rooms(string $dir, int $now): int {
  $files = @glob($dir . '/room_*.php') ?: [];
  $alive = 0;
  foreach ($files as $f) {
    $fp = @fopen($f, 'r+');
    if (!$fp) continue;
    if (!flock($fp, LOCK_EX | LOCK_NB)) { fclose($fp); $alive++; continue; }
    $st = fstat($fp);
    $mt = $st ? (int)$st['mtime'] : 0;
    $sz = $st ? (int)$st['size'] : 0;
    $staleEmpty = ($sz === 0 && ($now - $mt) > 30);
    if (($st && ($now - $mt) > ROOM_TTL) || $staleEmpty) {
      @unlink($f);
    } else {
      $alive++;
    }
    flock($fp, LOCK_UN);
    fclose($fp);
  }
  return $alive;
}

function clean_sdp($obj, string $expectType): ?array {
  if (!is_array($obj) || !is_string($obj['type'] ?? null) || !is_string($obj['sdp'] ?? null)) return null;
  $type = $obj['type'];
  $sdp = $obj['sdp'];
  if ($type !== $expectType || $sdp === '' || strlen($sdp) > 16384) return null;
  return ['type' => $type, 'sdp' => $sdp];
}

function clean_cands($list): array {
  if (!is_array($list)) return [];
  $out = [];
  foreach (array_slice($list, 0, 24) as $c) {
    if (!is_array($c) || !is_string($c['candidate'] ?? null) || strlen($c['candidate']) > 1024) continue;
    $mid = isset($c['sdpMid']) && is_string($c['sdpMid']) ? substr($c['sdpMid'], 0, 64) : null;
    $idx = isset($c['sdpMLineIndex']) && is_int($c['sdpMLineIndex']) && $c['sdpMLineIndex'] >= 0 && $c['sdpMLineIndex'] <= 16
      ? $c['sdpMLineIndex'] : null;
    $out[] = ['candidate' => $c['candidate'], 'sdpMid' => $mid, 'sdpMLineIndex' => $idx];
  }
  return $out;
}

$now = time();
$body = read_body();
$action = str_val($_GET, 'action', str_val($body, 'action'));

if ($action === 'ping') respond(['ok' => true, 'p2p' => true, 'ts' => $now]);

$dir = get_data_dir();
$roomCount = ($action === 'create' || random_int(1, 20) === 1) ? gc_rooms($dir, $now) : null;

if ($action === 'create') {
  if ($roomCount !== null && $roomCount >= MAX_ROOMS) respond(['ok' => false, 'error' => 'Server room limit reached'], 429);
  $alphabet = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
  $alen = strlen($alphabet);
  $code = ''; $fp = false;
  for ($a = 0; $a < 32; $a++) {
    $c = '';
    for ($i = 0; $i < 4; $i++) $c .= $alphabet[random_int(0, $alen - 1)];
    $fp = @fopen(room_path($dir, $c), 'x+');
    if ($fp !== false) { $code = $c; break; }
  }
  if (!$fp || !flock($fp, LOCK_EX)) {
    if ($fp) fclose($fp);
    respond(['ok' => false, 'error' => 'No free room codes'], 503);
  }
  $hostToken = bin2hex(random_bytes(16));
  $room = [
    'code' => $code, 'hostToken' => $hostToken, 'createdAt' => $now, 'updatedAt' => $now,
    'nextGuestSeq' => 1, 'offerInbox' => [], 'iceInbox' => [], 'relayIn' => [], 'guests' => []
  ];
  save_room_locked($fp, $room);
  flock($fp, LOCK_UN);
  fclose($fp);
  respond(['ok' => true, 'code' => $code, 'hostToken' => $hostToken, 'expiresIn' => ROOM_TTL]);
}

$code = strtoupper(trim(str_val($_GET, 'code', str_val($body, 'code'))));
if (!valid_code($code)) respond(['ok' => false, 'error' => 'Invalid room code'], 400);
$path = room_path($dir, $code);
$fp = @fopen($path, 'r+');
if (!$fp) respond(['ok' => false, 'error' => 'Room not found'], 404);
if (!flock($fp, LOCK_EX)) { fclose($fp); respond(['ok' => false, 'error' => 'Lock error'], 500); }

$st = fstat($fp);
$room = ($st && $st['nlink'] > 0) ? load_room_locked($fp) : null;
if (!$room || ($now - ($room['createdAt'] ?? $now)) > MAX_ROOM_AGE || ($now - ($room['updatedAt'] ?? $now)) > ROOM_TTL) {
  if ($st && $st['nlink'] > 0) @unlink($path);
  flock($fp, LOCK_UN);
  fclose($fp);
  respond(['ok' => false, 'error' => 'Room not found'], 404);
}

$role = str_val($body, 'role', str_val($_GET, 'role'));
$token = str_val($body, 'token', str_val($_GET, 'token'));

if ($action === 'join') {
  $offer = clean_sdp($body['offer'] ?? null, 'offer');
  if (!$offer) { flock($fp, LOCK_UN); fclose($fp); respond(['ok' => false, 'error' => 'Invalid offer'], 400); }
  foreach ($room['guests'] as $gid => $g) {
    if (($now - ($g['lastPoll'] ?? 0)) > GUEST_SIG_TTL) {
      if (!empty($g['relay']) && count($room['relayIn'] ?? []) < MAX_RELAY_IN) {
        $room['relayIn'][] = ['type' => 'relay_close', 'guestId' => $gid];
      }
      unset($room['guests'][$gid]);
    }
  }
  if (count($room['guests']) >= 24 || count($room['offerInbox']) >= MAX_OFFERS) {
    flock($fp, LOCK_UN); fclose($fp); respond(['ok' => false, 'error' => 'Too many pending guests'], 429);
  }
  $guestId = 'g' . ($room['nextGuestSeq']++);
  $guestToken = bin2hex(random_bytes(16));
  $room['guests'][$guestId] = ['token' => $guestToken, 'lastPoll' => $now, 'iceSent' => 0, 'relay' => false, 'inbox' => [], 'relayOut' => []];
  $room['offerInbox'][] = ['type' => 'offer', 'guestId' => $guestId, 'offer' => $offer];
  save_room_locked($fp, $room);
  flock($fp, LOCK_UN); fclose($fp);
  respond(['ok' => true, 'guestId' => $guestId, 'guestToken' => $guestToken]);
}

if ($role === 'host') {
  if (!hash_equals((string)$room['hostToken'], $token)) {
    flock($fp, LOCK_UN); fclose($fp); respond(['ok' => false, 'error' => 'Unauthorized host'], 403);
  }
  if ($action === 'leave') {
    @unlink($path);
    flock($fp, LOCK_UN); fclose($fp);
    respond(['ok' => true]);
  }
  if ($action === 'signal') {
    $to = str_val($body, 'to');
    if ($to === '' || !isset($room['guests'][$to])) { flock($fp, LOCK_UN); fclose($fp); respond(['ok' => false, 'error' => 'Guest not found'], 404); }
    $sigType = str_val($body, 'type');
    $inbox = &$room['guests'][$to]['inbox'];
    if (count($inbox) >= MAX_ICE_QUEUE) { flock($fp, LOCK_UN); fclose($fp); respond(['ok' => false, 'error' => 'Queue full'], 429); }
    if ($sigType === 'answer') {
      $ans = clean_sdp($body['answer'] ?? null, 'answer');
      if (!$ans) { flock($fp, LOCK_UN); fclose($fp); respond(['ok' => false, 'error' => 'Invalid answer'], 400); }
      $inbox[] = ['type' => 'answer', 'answer' => $ans];
    } elseif ($sigType === 'ice') {
      $cands = clean_cands($body['candidates'] ?? []);
      if ($cands) $inbox[] = ['type' => 'ice', 'candidates' => $cands];
    }
    $room['updatedAt'] = $now;
    save_room_locked($fp, $room);
    flock($fp, LOCK_UN); fclose($fp);
    respond(['ok' => true]);
  }
  if ($action === 'relay_push') {
    $batch = is_array($body['batch'] ?? null) ? $body['batch'] : [];
    $to = str_val($body, 'to');
    if ($to !== '' && is_array($body['msgs'] ?? null)) $batch[$to] = $body['msgs'];
    foreach ($batch as $gid => $msgs) {
      if (!is_string($gid) || !isset($room['guests'][$gid]) || !is_array($msgs)) continue;
      $out = &$room['guests'][$gid]['relayOut'];
      foreach (array_slice($msgs, 0, 40) as $m) {
        if (!is_string($m) || strlen($m) > 24576) continue;
        if (count($out) >= MAX_RELAY_OUT) {
          foreach ($out as $idx => $old) {
            if (strpos($old, '{"type":"tick"') === 0 && strpos($old, '"kf":1') === false
              && (strpos($old, '"kfEv":[') === false || strpos($old, '"kfEv":[]') !== false)
              && (strpos($old, '"g":[') === false || strpos($old, '"g":[]') !== false)
              && (strpos($old, '"ev":[') === false || strpos($old, '"ev":[]') !== false)
              && (strpos($old, '"events":[') === false || strpos($old, '"events":[]') !== false)) {
              array_splice($out, $idx, 1); break;
            }
          }
          if (count($out) >= MAX_RELAY_OUT) break;
        }
        $out[] = $m;
      }
      unset($out);
    }
    $room['updatedAt'] = $now;
    save_room_locked($fp, $room);
    flock($fp, LOCK_UN); fclose($fp);
    respond(['ok' => true]);
  }
  if ($action === 'poll') {
    $events = array_merge($room['offerInbox'] ?? [], $room['iceInbox'] ?? [], $room['relayIn'] ?? []);
    $room['offerInbox'] = [];
    $room['iceInbox'] = [];
    $room['relayIn'] = [];
    $hasRelay = false;
    foreach ($room['guests'] as $gid => $g) {
      if (($now - ($g['lastPoll'] ?? 0)) > GUEST_SIG_TTL) {
        if (!empty($g['relay'])) $events[] = ['type' => 'relay_close', 'guestId' => $gid];
        unset($room['guests'][$gid]);
      } elseif (!empty($g['relay'])) {
        $hasRelay = true;
      }
    }
    $room['updatedAt'] = $now;
    save_room_locked($fp, $room);
    flock($fp, LOCK_UN); fclose($fp);
    respond(['ok' => true, 'events' => $events, 'hasRelay' => $hasRelay]);
  }
} elseif ($role === 'guest') {
  $guestId = str_val($body, 'guestId', str_val($_GET, 'guestId'));
  if ($guestId === '' || !isset($room['guests'][$guestId]) || !hash_equals((string)$room['guests'][$guestId]['token'], $token)) {
    flock($fp, LOCK_UN); fclose($fp); respond(['ok' => false, 'error' => 'Unauthorized guest'], 403);
  }
  if ($action === 'leave') {
    if (!empty($room['guests'][$guestId]['relay']) && count($room['relayIn'] ?? []) < MAX_RELAY_IN) {
      $room['relayIn'][] = ['type' => 'relay_close', 'guestId' => $guestId];
    }
    unset($room['guests'][$guestId]);
    save_room_locked($fp, $room);
    flock($fp, LOCK_UN); fclose($fp);
    respond(['ok' => true]);
  }
  if ($action === 'relay_open') {
    $wasRelay = !empty($room['guests'][$guestId]['relay']);
    $room['guests'][$guestId]['relay'] = true;
    $room['guests'][$guestId]['lastPoll'] = $now;
    if (!$wasRelay && count($room['offerInbox'] ?? []) < MAX_OFFERS) {
      $room['offerInbox'][] = ['type' => 'relay_open', 'guestId' => $guestId];
    }
    $room['updatedAt'] = $now;
    save_room_locked($fp, $room);
    flock($fp, LOCK_UN); fclose($fp);
    respond(['ok' => true]);
  }
  if ($action === 'relay_push') {
    if (empty($room['guests'][$guestId]['relay'])) {
      flock($fp, LOCK_UN); fclose($fp); respond(['ok' => false, 'error' => 'Relay not enabled'], 400);
    }
    $msgs = is_array($body['msgs'] ?? null) ? $body['msgs'] : [];
    $clean = [];
    foreach (array_slice($msgs, 0, 32) as $m) {
      if (is_string($m) && strlen($m) <= 24576) $clean[] = $m;
    }
    if ($clean && count($room['relayIn'] ?? []) < MAX_RELAY_IN) {
      $room['relayIn'][] = ['type' => 'relay', 'guestId' => $guestId, 'msgs' => $clean];
    }
    $room['guests'][$guestId]['lastPoll'] = $now;
    $room['updatedAt'] = $now;
    save_room_locked($fp, $room);
    flock($fp, LOCK_UN); fclose($fp);
    respond(['ok' => true]);
  }
  if ($action === 'signal') {
    $g = &$room['guests'][$guestId];
    $cands = clean_cands($body['candidates'] ?? []);
    if (($g['iceSent'] ?? 0) >= MAX_GUEST_ICE_PUSHES || count($room['iceInbox']) >= MAX_ICE_QUEUE) {
      flock($fp, LOCK_UN); fclose($fp); respond(['ok' => false, 'error' => 'Queue full'], 429);
    }
    if ($cands) {
      $room['iceInbox'][] = ['type' => 'ice', 'guestId' => $guestId, 'candidates' => $cands];
      $g['iceSent'] = ($g['iceSent'] ?? 0) + 1;
    }
    $g['lastPoll'] = $now;
    save_room_locked($fp, $room);
    flock($fp, LOCK_UN); fclose($fp);
    respond(['ok' => true]);
  }
  if ($action === 'poll') {
    $events = $room['guests'][$guestId]['inbox'] ?? [];
    $relayMsgs = $room['guests'][$guestId]['relayOut'] ?? [];
    $room['guests'][$guestId]['inbox'] = [];
    $room['guests'][$guestId]['relayOut'] = [];
    $room['guests'][$guestId]['lastPoll'] = $now;
    save_room_locked($fp, $room);
    flock($fp, LOCK_UN); fclose($fp);
    respond(['ok' => true, 'events' => $events, 'relayMsgs' => $relayMsgs]);
  }
}

flock($fp, LOCK_UN);
fclose($fp);
respond(['ok' => false, 'error' => 'Unknown action'], 400);
