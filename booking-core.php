<?php
declare(strict_types=1);

const ADMIN_HASH = '952e393453adb0fef349806862e22df3e41b8087dd890f31cfb2eafbea33c69d';
const SERVICES = ['Residential move', 'Commercial relocation', 'Overseas move', 'Packing or specialist transport', 'Other enquiry'];
const FIELDS = ['id','name','phone','service','collection','delivery','move_date','details'];

function database(): PDO {
    $root = realpath($_SERVER['DOCUMENT_ROOT'] ?? '');
    if (!$root || !is_dir($root)) throw new RuntimeException('Document root unavailable');
    $private = dirname($root) . DIRECTORY_SEPARATOR . '.heritage-house-private';
    if (!is_dir($private) && !@mkdir($private, 0700) && !is_dir($private)) {
        throw new RuntimeException('Cannot create private data directory');
    }
    if (is_link($private) || realpath($private) !== $private) throw new RuntimeException('Unsafe data directory');
    $file = $private . DIRECTORY_SEPARATOR . 'bookings.sqlite';
    if (is_link($file)) throw new RuntimeException('Unsafe database path');
    umask(0077);
    $db = new PDO('sqlite:' . $file, null, null, [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]);
    $db->exec('PRAGMA busy_timeout = 5000');
    $db->exec("CREATE TABLE IF NOT EXISTS bookings (
        id TEXT PRIMARY KEY NOT NULL, name TEXT NOT NULL, phone TEXT NOT NULL,
        service TEXT NOT NULL, collection TEXT NOT NULL, delivery TEXT NOT NULL,
        move_date TEXT NOT NULL, details TEXT NOT NULL,
        created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
    )");
    $db->exec('CREATE INDEX IF NOT EXISTS bookings_recent ON bookings(created_at DESC, id DESC)');
    return $db;
}

function https(): bool {
    return in_array(strtolower((string) ($_SERVER['HTTPS'] ?? '')), ['on','1'], true)
        || (string) ($_SERVER['SERVER_PORT'] ?? '') === '443';
}

function responseHeaders(): void {
    header('Cache-Control: no-store');
    header('X-Content-Type-Options: nosniff');
    header("Content-Security-Policy: default-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'");
    header('Referrer-Policy: same-origin');
}

function e(string $value): string {
    return htmlspecialchars($value, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
}
