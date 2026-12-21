<?php
declare(strict_types=1);
require __DIR__ . '/booking-core.php';
responseHeaders();
header('Content-Type: text/html; charset=utf-8');

if (!https()) {
    http_response_code(403);
    exit('Open the secure HTTPS address to sign in.');
}
$user = (string) ($_SERVER['PHP_AUTH_USER'] ?? '');
$password = (string) ($_SERVER['PHP_AUTH_PW'] ?? '');
if (!isset($_SERVER['PHP_AUTH_USER'])) {
    $authorization = (string) ($_SERVER['HTTP_AUTHORIZATION'] ?? $_SERVER['REDIRECT_HTTP_AUTHORIZATION'] ?? '');
    if (preg_match('/^Basic ([A-Za-z0-9+\/=]+)$/iD', $authorization, $match)) {
        $decoded = base64_decode($match[1], true);
        if ($decoded !== false) [$user, $password] = array_pad(explode(':', $decoded, 2), 2, '');
    }
}
if ($user !== 'admin' || strlen($password) > 256 || !hash_equals(ADMIN_HASH, hash('sha256', $password))) {
    header('WWW-Authenticate: Basic realm="Heritage House bookings", charset="UTF-8"');
    http_response_code(401);
    exit('Sign in as admin with the password supplied separately.');
}
$page = filter_input(INPUT_GET, 'page', FILTER_VALIDATE_INT, ['options'=>['min_range'=>1,'max_range'=>1000000]]) ?: 1;
$size = 25;
$bookings = [];
$unavailable = false;
try {
    $query = database()->prepare('SELECT * FROM bookings ORDER BY created_at DESC, id DESC LIMIT :limit OFFSET :offset');
    $query->bindValue(':limit', $size + 1, PDO::PARAM_INT);
    $query->bindValue(':offset', ($page - 1) * $size, PDO::PARAM_INT);
    $query->execute();
    $bookings = $query->fetchAll(PDO::FETCH_ASSOC);
} catch (Throwable $failure) {
    http_response_code(503);
    $unavailable = true;
    error_log('Heritage House admin storage unavailable.');
}
?>
<!doctype html>
<html lang="en-GB">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>Booking admin | Heritage House Removals</title><link rel="stylesheet" href="style.css"><link rel="stylesheet" href="logo.css?v=1"></head>
<body>
<header><div class="wrap bar"><a class="brand" href="./"><img src="heritage-logo.png" alt="Heritage House Removals" width="175" height="70"></a><a href="./">Back to website</a></div></header>
<main class="wrap section admin">
<p class="eyebrow">HERITAGE HOUSE REMOVALS</p><h1>Booking requests</h1>
<p>Requests submitted through the website, newest first.</p>
<?php if ($unavailable): ?>
<p class="booking">Booking storage is unavailable. Check that the host has PDO SQLite enabled and PHP can create a private directory above the public web root.</p>
<?php elseif (!$bookings): ?>
<p class="booking">No booking requests on this page.</p>
<?php endif; ?>
<?php foreach (array_slice($bookings, 0, $size) as $booking): ?>
<article class="booking">
<h2><?= e($booking['name']) ?></h2>
<p class="booking-meta"><?= e($booking['service']) ?> · Received <?= e(substr($booking['created_at'], 0, 10)) ?> · Ref <?= e($booking['id']) ?></p>
<dl>
<div><dt>Phone</dt><dd><?= e($booking['phone']) ?></dd></div>
<div><dt>Collection</dt><dd><?= e($booking['collection']) ?></dd></div>
<div><dt>Delivery</dt><dd><?= e($booking['delivery']) ?></dd></div>
<div><dt>Preferred date</dt><dd><?= e($booking['move_date'] ?: 'Flexible') ?></dd></div>
</dl>
<?php if ($booking['details'] !== ''): ?><p class="booking-notes"><?= e($booking['details']) ?></p><?php endif; ?>
</article>
<?php endforeach; ?>
<nav class="pagination" aria-label="Booking pages">
<?php if ($page > 1): ?><a href="?page=<?= $page - 1 ?>">Newer requests</a><?php endif; ?>
<?php if (count($bookings) > $size): ?><a href="?page=<?= $page + 1 ?>">Older requests</a><?php endif; ?>
</nav>
</main></body></html>
