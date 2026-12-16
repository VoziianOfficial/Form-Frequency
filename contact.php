<?php
declare(strict_types=1);
ini_set('display_errors', '0');
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');

$mailSettings = [
    'transport' => getenv('MAIL_TRANSPORT') ?: 'auto',
    'from' => getenv('MAIL_FROM_ADDRESS') ?: '',
    'smtpHost' => getenv('MAIL_HOST') ?: '',
    'smtpPort' => getenv('MAIL_PORT') ?: '587',
    'smtpEncryption' => getenv('MAIL_ENCRYPTION') ?: 'tls',
    'smtpUsername' => getenv('MAIL_USERNAME') ?: '',
    'smtpPassword' => getenv('MAIL_PASSWORD') ?: '',
    'resendApiKey' => getenv('RESEND_API_KEY') ?: '',
];

function endRequest(int $status, string $code): void {
    http_response_code($status);
    echo json_encode(['ok' => $status === 200, 'code' => $code]);
    exit;
}

function field(string $key): string {
    return is_string($_POST[$key] ?? null) ? trim($_POST[$key]) : '';
}

function validEmail(string $email): bool {
    return strlen($email) <= 254 && !preg_match('/[\x00-\x20\x7f]/', $email) && filter_var($email, FILTER_VALIDATE_EMAIL) !== false;
}

function textLength(string $text): int {
    if (!preg_match('//u', $text)) return PHP_INT_MAX;
    return preg_match_all('/./us', $text) + preg_match_all('/[\x{10000}-\x{10ffff}]/u', $text);
}

function socketTimeout($socket, float $deadline): void {
    $remaining = $deadline - microtime(true);
    if ($remaining <= 0) throw new RuntimeException('SMTP timeout');
    stream_set_timeout($socket, (int) $remaining, (int) (($remaining - (int) $remaining) * 1000000));
}

function smtpWrite($socket, string $data, float $deadline): void {
    while ($data !== '') {
        socketTimeout($socket, $deadline);
        $written = @fwrite($socket, $data);
        if ($written === false || $written === 0) throw new RuntimeException('SMTP write failed');
        $data = substr($data, $written);
    }
}

function smtpReply($socket, array $expected, float $deadline): string {
    $reply = '';
    $code = null;
    for ($i = 0; $i < 100; $i++) {
        socketTimeout($socket, $deadline);
        $line = @fgets($socket, 1024);
        if ($line === false || !preg_match('/^(\d{3})([ -])/', $line, $match)) throw new RuntimeException('SMTP response failed');
        if ($code !== null && $code !== (int) $match[1]) throw new RuntimeException('Invalid SMTP response');
        $code = (int) $match[1];
        $reply .= $line;
        if ($match[2] === ' ') {
            if (!in_array($code, $expected, true)) throw new RuntimeException('SMTP rejected command: ' . $code);
            return $reply;
        }
    }
    throw new RuntimeException('SMTP response too long');
}

function smtpCommand($socket, string $command, array $expected, float $deadline): string {
    smtpWrite($socket, $command . "\r\n", $deadline);
    return smtpReply($socket, $expected, $deadline);
}

function sendSmtp(array $settings, string $to, string $from, string $subject, array $headers, string $body): void {
    $host = trim($settings['smtpHost']);
    $port = filter_var($settings['smtpPort'], FILTER_VALIDATE_INT, ['options' => ['min_range' => 1, 'max_range' => 65535]]);
    $encryption = strtolower(trim($settings['smtpEncryption']));
    if ($encryption === 'starttls') $encryption = 'tls';
    if ($encryption === 'smtps') $encryption = 'ssl';
    if (!preg_match('/\A[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?\z/i', $host) || !$port || !in_array($encryption, ['tls', 'ssl'], true)) throw new RuntimeException('Invalid SMTP settings');
    if (!extension_loaded('openssl')) throw new RuntimeException('SMTP requires OpenSSL');
    $deadline = microtime(true) + 20;
    $context = stream_context_create(['ssl' => ['verify_peer' => true, 'verify_peer_name' => true, 'allow_self_signed' => false, 'peer_name' => $host, 'SNI_enabled' => true, 'crypto_method' => STREAM_CRYPTO_METHOD_TLSv1_2_CLIENT | STREAM_CRYPTO_METHOD_TLSv1_3_CLIENT]]);
    $socket = @stream_socket_client(($encryption === 'ssl' ? 'tls://' : 'tcp://') . $host . ':' . $port, $errorNumber, $errorMessage, 5, STREAM_CLIENT_CONNECT, $context);
    if ($socket === false) throw new RuntimeException('SMTP connection failed');
    try {
        smtpReply($socket, [220], $deadline);
        $hello = substr(strrchr($from, '@'), 1);
        $capabilities = smtpCommand($socket, 'EHLO ' . $hello, [250], $deadline);
        if ($encryption === 'tls') {
            if (!preg_match('/^250[ -]STARTTLS\b/im', $capabilities)) throw new RuntimeException('SMTP STARTTLS unavailable');
            smtpCommand($socket, 'STARTTLS', [220], $deadline);
            socketTimeout($socket, $deadline);
            if (@stream_socket_enable_crypto($socket, true, STREAM_CRYPTO_METHOD_TLSv1_2_CLIENT | STREAM_CRYPTO_METHOD_TLSv1_3_CLIENT) !== true) throw new RuntimeException('SMTP TLS failed');
            $capabilities = smtpCommand($socket, 'EHLO ' . $hello, [250], $deadline);
        }
        $username = $settings['smtpUsername'];
        $password = $settings['smtpPassword'];
        if (($username === '') !== ($password === '')) throw new RuntimeException('Incomplete SMTP credentials');
        if ($username !== '') {
            if (preg_match('/^250[ -]AUTH[ =][^\r\n]*\bPLAIN\b/im', $capabilities)) {
                $credentials = base64_encode("\0" . $username . "\0" . $password);
                $reply = smtpCommand($socket, 'AUTH PLAIN ' . $credentials, [235, 334], $deadline);
                if (substr($reply, 0, 3) === '334') smtpCommand($socket, $credentials, [235], $deadline);
            } elseif (preg_match('/^250[ -]AUTH[ =][^\r\n]*\bLOGIN\b/im', $capabilities)) {
                smtpCommand($socket, 'AUTH LOGIN', [334], $deadline);
                smtpCommand($socket, base64_encode($username), [334], $deadline);
                smtpCommand($socket, base64_encode($password), [235], $deadline);
            } else throw new RuntimeException('SMTP authentication unavailable');
        }
        smtpCommand($socket, 'MAIL FROM:<' . $from . '>', [250], $deadline);
        smtpCommand($socket, 'RCPT TO:<' . $to . '>', [250, 251], $deadline);
        smtpCommand($socket, 'DATA', [354], $deadline);
        $lines = ['To: <' . $to . '>', 'Subject: ' . $subject];
        foreach ($headers as $key => $value) $lines[] = $key . ': ' . $value;
        $wire = implode("\r\n", $lines) . "\r\n\r\n" . $body;
        smtpWrite($socket, preg_replace('/(?m)^\./', '..', rtrim($wire, "\r\n")) . "\r\n.\r\n", $deadline);
        smtpReply($socket, [250], $deadline);
        @fwrite($socket, "QUIT\r\n");
    } finally {
        fclose($socket);
    }
}

function sendResend(array $settings, string $to, string $from, string $replyTo, string $subject, string $text): void {
    $key = $settings['resendApiKey'];
    if ($key === '' || preg_match('/[\r\n]/', $key) || !function_exists('curl_init')) throw new RuntimeException('Invalid Resend settings');
    $request = curl_init('https://api.resend.com/emails');
    curl_setopt_array($request, [
        CURLOPT_POST => true,
        CURLOPT_POSTFIELDS => json_encode(['from' => $from, 'to' => [$to], 'reply_to' => $replyTo, 'subject' => $subject, 'text' => $text], JSON_THROW_ON_ERROR),
        CURLOPT_HTTPHEADER => ['Authorization: Bearer ' . $key, 'Content-Type: application/json'],
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_CONNECTTIMEOUT => 5,
        CURLOPT_TIMEOUT => 20,
        CURLOPT_SSL_VERIFYPEER => true,
        CURLOPT_SSL_VERIFYHOST => 2,
        CURLOPT_FOLLOWLOCATION => false,
    ]);
    try {
        $response = curl_exec($request);
        $status = (int) curl_getinfo($request, CURLINFO_HTTP_CODE);
        $result = is_string($response) ? json_decode($response, true) : null;
        if ($status < 200 || $status >= 300 || !is_array($result) || !is_string($result['id'] ?? null) || $result['id'] === '') throw new RuntimeException('Email API rejected request: ' . $status);
    } finally {
        if (PHP_VERSION_ID < 80500) curl_close($request);
    }
}

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    header('Allow: POST');
    endRequest(405, 'method_not_allowed');
}

try {
    $raw = @file_get_contents(__DIR__ . '/config/config.js');
    if (!is_string($raw) || !preg_match('/\A(?:\xEF\xBB\xBF)?\s*window\.agency\s*=\s*(\{.*\})\s*;?\s*\z/s', $raw, $match)) throw new RuntimeException('Cannot read site configuration');
    $config = json_decode($match[1], true, 512, JSON_THROW_ON_ERROR);
    $limit = $config['form']['maxLength'] ?? null;
    $services = $config['form']['services'] ?? null;
    if (!is_int($limit) || $limit < 1 || $limit > 50000 || !is_array($services) || !$services) throw new RuntimeException('Invalid form configuration');
    foreach ($services as $item) if (!is_string($item) || trim($item) === '' || textLength($item) > 200) throw new RuntimeException('Invalid service configuration');
    $services = array_map('trim', $services);
    $to = is_string($config['email'] ?? null) ? trim($config['email']) : '';
    if (!validEmail($to) || preg_match('/\.(example|invalid|test)\z/i', $to)) throw new RuntimeException('Configure a real recipient email in config/config.js');
} catch (Throwable $error) {
    error_log('Contact form configuration error: ' . $error->getMessage());
    endRequest(503, 'configuration_error');
}

$contentType = strtolower(trim(explode(';', $_SERVER['CONTENT_TYPE'] ?? '')[0]));
if (!in_array($contentType, ['multipart/form-data', 'application/x-www-form-urlencoded'], true) || !empty($_FILES)) endRequest(415, 'unsupported_content_type');
if ((int) ($_SERVER['CONTENT_LENGTH'] ?? 0) > 4 * $limit + 16384) endRequest(413, 'request_too_large');
$name = field('name');
$email = field('email');
$message = field('message');
$service = field('service');
if ($name === '' || textLength($name) > 100 || preg_match('/[\x00-\x1f\x7f]/', $name) || !validEmail($email) || $message === '' || textLength($message) > $limit || preg_match('/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/', $message) || !in_array($service, $services, true) || field('consent') !== 'yes') endRequest(422, 'validation_error');

try {
    $from = trim($mailSettings['from']);
    if ($from === '') {
        $domain = preg_replace('/\Awww\./i', '', $_SERVER['SERVER_NAME'] ?? '');
        $from = preg_match('/\A[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?\.[a-z]{2,}\z/i', $domain) ? 'no-reply@' . $domain : $to;
    }
    if (!validEmail($from)) throw new RuntimeException('Invalid sender address');
    $subject = 'New website enquiry';
    $siteName = is_string($config['name'] ?? null) ? $config['name'] : 'Website';
    $text = "$siteName\n\nName: $name\nEmail: $email\nService: $service\n\n$message";
    $text = preg_replace('/\r\n|\r|\n/', "\r\n", $text);
    $headers = [
        'From' => $from,
        'Reply-To' => $email,
        'Date' => gmdate('D, d M Y H:i:s') . ' +0000',
        'Message-ID' => '<' . bin2hex(random_bytes(16)) . '@' . substr(strrchr($from, '@'), 1) . '>',
        'MIME-Version' => '1.0',
        'Content-Type' => 'text/plain; charset=UTF-8',
        'Content-Transfer-Encoding' => 'quoted-printable',
    ];
    $body = quoted_printable_encode($text);
    $transport = strtolower(trim($mailSettings['transport']));
    if ($transport === 'auto') $transport = $mailSettings['resendApiKey'] !== '' ? 'resend' : ($mailSettings['smtpHost'] !== '' ? 'smtp' : 'mail');
    if ($transport === 'smtp') sendSmtp($mailSettings, $to, $from, $subject, $headers, $body);
    elseif ($transport === 'resend') sendResend($mailSettings, $to, $from, $email, $subject, $text);
    elseif ($transport === 'mail') {
        if (!function_exists('mail') || !@mail($to, $subject, $body, $headers)) throw new RuntimeException('Server mail transport failed');
    } else throw new RuntimeException('Unknown mail transport');
} catch (Throwable $error) {
    error_log('Contact form delivery error: ' . $error->getMessage());
    endRequest(503, 'delivery_error');
}
endRequest(200, 'accepted');
