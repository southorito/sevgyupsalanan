<?php
if (session_status() === PHP_SESSION_NONE) {
    session_start();
}

// ========================================
// CORS (allow your dev origins; same-origin XAMPP needs no Origin header)
// ========================================
$allowedOrigins = [
    'http://127.0.0.1:5500',
    'http://localhost:5500',
    'http://localhost',
    'http://127.0.0.1',
];
$requestOrigin = $_SERVER['HTTP_ORIGIN'] ?? '';
if ($requestOrigin !== '' && in_array($requestOrigin, $allowedOrigins, true)) {
    header('Access-Control-Allow-Origin: ' . $requestOrigin);
} elseif ($requestOrigin !== '' && preg_match('#^https?://localhost(:\d+)?$#i', $requestOrigin)) {
    header('Access-Control-Allow-Origin: ' . $requestOrigin);
} elseif ($requestOrigin !== '' && preg_match('#^https?://127\.0\.0\.1(:\d+)?$#i', $requestOrigin)) {
    header('Access-Control-Allow-Origin: ' . $requestOrigin);
}

header('Access-Control-Allow-Credentials: true');
header('Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit;
}

// ========================================
// DATABASE CONFIGURATION
// ========================================
define('DB_HOST', 'localhost');
define('DB_USER', 'root');
define('DB_PASS', '');
define('DB_NAME', 'sevgyupsal');

function getDBConnection() {
    $conn = new mysqli(DB_HOST, DB_USER, DB_PASS, DB_NAME);

    if ($conn->connect_error) {
        header('Content-Type: application/json');
        http_response_code(500);
        echo json_encode(['error' => 'Database Connection failed']);
        exit;
    }

    $conn->set_charset('utf8mb4');
    return $conn;
}

function sendJSON($data, $status = 200) {
    if (!headers_sent()) {
        header('Content-Type: application/json');
        http_response_code($status);
    }
    echo json_encode($data);
    exit;
}

function sanitize($conn, $input) {
    if (is_null($input)) {
        return '';
    }
    return htmlspecialchars(strip_tags($conn->real_escape_string($input)));
}
