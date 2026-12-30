<?php
declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');
header('Cache-Control: no-store');

const LORVEN_INTERESTS = [
    'customer' => 'A rider, when the scooter is ready',
    'dealer' => 'A dealer',
    'distributor' => 'A distributor',
    'other' => 'Something else',
];

function respond(int $status, array $body): void
{
    http_response_code($status);
    echo json_encode($body, JSON_UNESCAPED_UNICODE);
    exit;
}

function client_ip(): string
{
    $ip = (string) ($_SERVER['REMOTE_ADDR'] ?? '');
    return preg_match('/^[0-9a-fA-F:.]+$/', $ip) === 1 ? $ip : '0.0.0.0';
}

function request_origin(): string
{
    $origin = trim((string) ($_SERVER['HTTP_ORIGIN'] ?? ''));
    if ($origin !== '') {
        return $origin;
    }
    $referer = (string) ($_SERVER['HTTP_REFERER'] ?? '');
    $parts = parse_url($referer);
    if (!is_array($parts) || empty($parts['scheme']) || empty($parts['host'])) {
        return '';
    }
    $origin = $parts['scheme'] . '://' . $parts['host'];
    if (!empty($parts['port'])) {
        $origin .= ':' . $parts['port'];
    }
    return $origin;
}

function allow_origin(string $origin): void
{
    if ($origin === '') {
        return;
    }
    header('Access-Control-Allow-Origin: ' . $origin);
    header('Vary: Origin');
    header('Access-Control-Allow-Methods: POST, OPTIONS');
    header('Access-Control-Allow-Headers: Content-Type, Accept');
}

function load_config(): ?array
{
    $token = (string) (getenv('HOSTINGER_MAIL_TOKEN') ?: '');
    $mailbox = (string) (getenv('HOSTINGER_MAILBOX_ID') ?: '');
    $from = (string) (getenv('HOSTINGER_MAIL_FROM') ?: '');
    $to = (string) (getenv('HOSTINGER_MAIL_TO') ?: '');
    if ($token !== '' && $mailbox !== '' && $from !== '' && $to !== '') {
        $origins = (string) (getenv('LORVEN_ALLOWED_ORIGINS') ?: '');
        $list = $origins !== ''
            ? array_values(array_filter(array_map('trim', explode(',', $origins))))
            : ['https://lorvenelectric.com', 'https://www.lorvenelectric.com'];
        return [
            'token' => $token,
            'mailbox_resource_id' => $mailbox,
            'from_address' => $from,
            'to_address' => $to,
            'from_name' => (string) (getenv('HOSTINGER_MAIL_FROM_NAME') ?: 'Lorven Electric'),
            'allowed_origins' => $list,
        ];
    }

    $candidates = [];
    $configured = (string) (getenv('LORVEN_MAIL_CONFIG') ?: '');
    if ($configured !== '') {
        $candidates[] = $configured;
    }
    $home = (string) (getenv('HOME') ?: '');
    if ($home !== '') {
        $candidates[] = $home . '/.config/lorven-mail/mail.local.php';
        $candidates[] = $home . '/lorven-mail.local.php';
    }
    // Parent of public_html, then the account home (Hostinger's
    // domains/<domain>/public_html layout sits one level deeper).
    $candidates[] = dirname(__DIR__, 2) . '/lorven-mail.local.php';
    $candidates[] = dirname(__DIR__, 3) . '/lorven-mail.local.php';

    $fallback = null;
    foreach ($candidates as $file) {
        if (!is_file($file) || !is_readable($file)) {
            continue;
        }
        $loaded = include $file;
        if (!is_array($loaded)) {
            continue;
        }
        if (config_ready($loaded)) {
            return $loaded;
        }
        $fallback ??= $loaded;
    }
    return $fallback;
}

function config_ready(array $config): bool
{
    foreach (['token', 'mailbox_resource_id', 'from_address', 'to_address'] as $key) {
        if (!isset($config[$key]) || !is_string($config[$key]) || trim($config[$key]) === '') {
            return false;
        }
    }
    return isset($config['allowed_origins']) && is_array($config['allowed_origins']);
}

function rate_limited(string $ip): bool
{
    $dir = sys_get_temp_dir() . '/lorven-enquiry-rate';
    if (!is_dir($dir) && !mkdir($dir, 0700, true) && !is_dir($dir)) {
        return false;
    }
    $file = $dir . '/' . hash('sha256', $ip);
    $handle = fopen($file, 'c+');
    if ($handle === false) {
        return false;
    }
    $limited = false;
    if (flock($handle, LOCK_EX)) {
        $raw = stream_get_contents($handle);
        $stamps = json_decode($raw === false ? '' : $raw, true);
        if (!is_array($stamps)) {
            $stamps = [];
        }
        $now = time();
        $stamps = array_values(array_filter($stamps, static function ($stamp) use ($now) {
            return is_int($stamp) && $stamp > $now - 3600;
        }));
        if (count($stamps) >= 5) {
            $limited = true;
        } else {
            $stamps[] = $now;
        }
        ftruncate($handle, 0);
        rewind($handle);
        fwrite($handle, json_encode($stamps));
        fflush($handle);
        flock($handle, LOCK_UN);
    }
    fclose($handle);
    return $limited;
}

function field(array $data, string $key): string
{
    $value = $data[$key] ?? '';
    return is_string($value) ? trim($value) : '';
}

function has_header_break(string $value): bool
{
    return preg_match('/[\r\n]/', $value) === 1;
}

function plain(string $value, int $max): string
{
    $value = str_replace(["\r\n", "\r"], "\n", $value);
    $value = preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/', '', $value) ?? '';
    if (function_exists('mb_substr')) {
        return mb_substr($value, 0, $max);
    }
    return substr($value, 0, $max);
}

function read_body(): array
{
    $raw = file_get_contents('php://input');
    if (!is_string($raw)) {
        return [];
    }
    if (strlen($raw) > 8000) {
        respond(413, ['ok' => false, 'error' => 'That enquiry is too long.']);
    }
    if ($raw === '') {
        return is_array($_POST) ? $_POST : [];
    }
    $decoded = json_decode($raw, true);
    return is_array($decoded) ? $decoded : [];
}

function validate(array $data): array
{
    $errors = [];
    $name = field($data, 'name');
    $phone = field($data, 'phone');
    $email = field($data, 'email');
    $city = field($data, 'city');
    $interest = field($data, 'interest');
    $message = field($data, 'message');
    $ack = $data['ack'] ?? false;

    foreach (['name' => $name, 'phone' => $phone, 'email' => $email, 'city' => $city, 'interest' => $interest] as $key => $value) {
        if (has_header_break($value)) {
            $errors[] = $key;
        }
    }
    if (strlen($name) < 2 || strlen($name) > 80) {
        $errors[] = 'name';
    }
    if (preg_match('/^[0-9+\-\s().]{8,20}$/', $phone) !== 1) {
        $errors[] = 'phone';
    }
    if (strlen($email) > 120 || filter_var($email, FILTER_VALIDATE_EMAIL) === false) {
        $errors[] = 'email';
    }
    if (strlen($city) < 2 || strlen($city) > 60) {
        $errors[] = 'city';
    }
    if (!isset(LORVEN_INTERESTS[$interest])) {
        $errors[] = 'interest';
    }
    if (strlen($message) > 1000) {
        $errors[] = 'message';
    }
    $acknowledged = $ack === true || $ack === 1 || $ack === '1' || $ack === 'on' || $ack === 'yes';
    if (!$acknowledged) {
        $errors[] = 'ack';
    }

    return [
        'errors' => array_values(array_unique($errors)),
        'name' => plain($name, 80),
        'phone' => plain($phone, 20),
        'email' => plain($email, 120),
        'city' => plain($city, 60),
        'interest' => $interest,
        'message' => plain($message, 1000),
    ];
}

function send_mail(array $config, array $enquiry): bool
{
    $label = LORVEN_INTERESTS[$enquiry['interest']];
    $text = "New enquiry from the Lorven website.\n\n"
        . "Name: {$enquiry['name']}\n"
        . "Mobile: {$enquiry['phone']}\n"
        . "Reply to: {$enquiry['email']}\n"
        . "City: {$enquiry['city']}\n"
        . "Interest: {$label}\n\n"
        . $enquiry['message'] . "\n";

    $payload = json_encode([
        'to' => [$config['to_address']],
        'displayName' => (string) ($config['from_name'] ?? 'Lorven Electric'),
        'subject' => 'Lorven enquiry: ' . $label,
        'text' => $text,
    ], JSON_UNESCAPED_UNICODE);

    if (!is_string($payload)) {
        return false;
    }

    $mailbox = rawurlencode((string) $config['mailbox_resource_id']);
    $url = 'https://api.mail.hostinger.com/api/v1/mailboxes/' . $mailbox . '/send';
    $status = 0;

    if (function_exists('curl_init')) {
        $ch = curl_init($url);
        if ($ch === false) {
            return false;
        }
        curl_setopt_array($ch, [
            CURLOPT_POST => true,
            CURLOPT_POSTFIELDS => $payload,
            CURLOPT_HTTPHEADER => [
                'Authorization: Bearer ' . $config['token'],
                'Content-Type: application/json',
                'Accept: application/json',
            ],
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_TIMEOUT => 20,
        ]);
        curl_exec($ch);
        $status = (int) curl_getinfo($ch, CURLINFO_RESPONSE_CODE);
        curl_close($ch);
    } else {
        $context = stream_context_create([
            'http' => [
                'method' => 'POST',
                'header' => "Authorization: Bearer {$config['token']}\r\nContent-Type: application/json\r\nAccept: application/json\r\n",
                'content' => $payload,
                'timeout' => 20,
                'ignore_errors' => true,
            ],
        ]);
        $result = file_get_contents($url, false, $context);
        if (isset($http_response_header[0]) && preg_match('/\s(\d{3})\s/', $http_response_header[0], $match) === 1) {
            $status = (int) $match[1];
        }
        unset($result);
    }

    return $status === 204;
}

$method = strtoupper((string) ($_SERVER['REQUEST_METHOD'] ?? 'GET'));
if ($method === 'OPTIONS') {
    $origin = request_origin();
    $config = load_config();
    if ($config !== null && config_ready($config) && in_array($origin, $config['allowed_origins'], true)) {
        allow_origin($origin);
        http_response_code(204);
        exit;
    }
    respond(403, ['ok' => false, 'error' => 'This form cannot be sent from this page.']);
}
if ($method !== 'POST') {
    header('Allow: POST');
    respond(405, ['ok' => false, 'error' => 'Use the form to send an enquiry.']);
}

$config = load_config();
if ($config === null || !config_ready($config)) {
    respond(503, ['ok' => false, 'error' => 'Enquiry mail is not set up on this server.']);
}

$origin = request_origin();
if (!in_array($origin, $config['allowed_origins'], true)) {
    respond(403, ['ok' => false, 'error' => 'This form cannot be sent from this page.']);
}
allow_origin($origin);

if (rate_limited(client_ip())) {
    respond(429, ['ok' => false, 'error' => 'Please wait a while and try again.']);
}

$data = read_body();
if (field($data, 'hp_field') !== '') {
    respond(200, ['ok' => true, 'accepted' => false]);
}

$enquiry = validate($data);
if ($enquiry['errors'] !== []) {
    respond(422, ['ok' => false, 'error' => 'Check the form and try again.']);
}

if (!send_mail($config, $enquiry)) {
    respond(502, ['ok' => false, 'error' => 'Nothing was sent. Please try again in a moment.']);
}

respond(200, ['ok' => true, 'accepted' => true]);
