<?php
declare(strict_types=1);
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
function endRequest(int $status, bool $ok): void {
    http_response_code($status);
    echo json_encode(['ok' => $ok]);
    exit;
}
if ($_SERVER['REQUEST_METHOD'] !== 'POST') endRequest(405, false);
$raw = file_get_contents(__DIR__ . '/config/config.js');
$config = json_decode(rtrim(trim(substr($raw, strpos($raw, '=') + 1)), ';'), true);
function field(string $key): string {
    return is_string($_POST[$key] ?? null) ? trim($_POST[$key]) : '';
}
$name = field('name');
$email = field('email');
$message = field('message');
$service = field('service');
if ($name === '' || strlen($name) > 400 || !filter_var($email, FILTER_VALIDATE_EMAIL) || preg_match('/[\r\n]/', $email) || $message === '' || strlen($message) > 4 * ($config['form']['maxLength'] ?? 4000) || !in_array($service, $config['form']['services'] ?? [], true) || field('consent') !== 'yes') endRequest(422, false);
$to = $config['email'] ?? '';
if (!filter_var($to, FILTER_VALIDATE_EMAIL) || substr($to, -8) === '.example' || !function_exists('mail')) endRequest(503, false);
$accepted = @mail($to, 'New studio enquiry', "Name: $name\nEmail: $email\nService: $service\n\n$message", ['Reply-To' => $email, 'Content-Type' => 'text/plain; charset=UTF-8']);
endRequest($accepted ? 200 : 503, $accepted);
