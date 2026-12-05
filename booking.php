<?php
declare(strict_types=1);
require __DIR__ . '/booking-core.php';
responseHeaders();
header('Content-Type: application/json; charset=utf-8');

function reply(int $status, array $payload): void {
    http_response_code($status);
    echo json_encode($payload);
    exit;
}
if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    header('Allow: POST');
    reply(405, ['error'=>'Use the booking form to send a request.']);
}
if (!https()) reply(403, ['error'=>'Open the secure HTTPS address to send a booking request.']);
if (($_SERVER['HTTP_SEC_FETCH_SITE'] ?? 'same-origin') !== 'same-origin') {
    reply(403, ['error'=>'Please submit from the website.']);
}
$type = strtolower(trim(explode(';', $_SERVER['CONTENT_TYPE'] ?? '')[0]));
if ($type !== 'application/json') reply(415, ['error'=>'Invalid request format.']);
$body = file_get_contents('php://input', false, null, 0, 8193);
if ($body === false || strlen($body) > 8192) reply(413, ['error'=>'Your request is too long.']);
$data = json_decode($body, true);
if (!is_array($data)) reply(400, ['error'=>'Invalid request format.']);
$values = array_map(static function (string $field) use ($data): string {
    return is_string($data[$field] ?? null) ? trim($data[$field]) : '';
}, FIELDS);
[$id,$name,$phone,$service,$collection,$delivery,$date,$details] = $values;
$digits = preg_replace('/\D/', '', $phone);
$validDate = $date === '' || (preg_match('/^(\d{4})-(\d{2})-(\d{2})$/D', $date, $parts)
    && checkdate((int)$parts[2], (int)$parts[3], (int)$parts[1]));
if (!preg_match('/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/D', $id)
    || $name === '' || strlen($name) > 400
    || !preg_match('/^[+\d ().-]{7,30}$/D', $phone) || strlen($digits) < 7 || strlen($digits) > 15
    || !in_array($service, SERVICES, true) || $collection === '' || strlen($collection) > 480
    || $delivery === '' || strlen($delivery) > 480 || !$validDate || strlen($details) > 2800) {
    reply(400, ['error'=>'Check the required fields and enter a valid contact number.']);
}
try {
    $db = database();
    $insert = $db->prepare('INSERT INTO bookings (id,name,phone,service,collection,delivery,move_date,details)
        VALUES (?,?,?,?,?,?,?,?) ON CONFLICT(id) DO NOTHING');
    $insert->execute($values);
    if ($insert->rowCount() === 0) {
        $row = $db->prepare('SELECT id,name,phone,service,collection,delivery,move_date,details FROM bookings WHERE id = ?');
        $row->execute([$id]);
        if ($row->fetch(PDO::FETCH_NUM) !== $values) reply(409, ['error'=>'The request has changed. Please try again.']);
    }
    reply(201, ['reference'=>$id]);
} catch (Throwable $failure) {
    error_log('Heritage House booking storage unavailable.');
    reply(503, ['error'=>'Your request could not be saved right now. Please try again or call 07450 171 603.']);
}
