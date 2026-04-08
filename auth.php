<?php
require_once __DIR__ . '/config.php';

ini_set('display_errors', 1);
error_reporting(E_ALL);

header('Content-Type: application/json');

$conn = getDBConnection();
$action = $_GET['action'] ?? '';

switch ($action) {
    case 'login':
        handleLogin($conn);
        break;
    case 'register':
        handleRegister($conn);
        break;
    case 'logout':
        handleLogout();
        break;
    case 'check':
        checkSession($conn);
        break;
    case 'admin_login':
        handleAdminLogin($conn);
        break;
    default:
        sendJSON(['error' => 'Invalid action'], 400);
}

function handleLogin($conn) {
    $data = json_decode(file_get_contents('php://input'), true);
    $email = sanitize($conn, $data['email'] ?? '');
    $password = $data['password'] ?? '';

    if ($email === '' || $password === '') {
        sendJSON(['error' => 'Email and password required'], 400);
    }

    $stmt = $conn->prepare("SELECT id, firstName, lastName, email, phone, password, role, is_admin FROM users WHERE email = ? AND role = 'user'");
    $stmt->bind_param('s', $email);
    $stmt->execute();
    $result = $stmt->get_result();

    if ($result->num_rows === 0) {
        sendJSON(['error' => 'Invalid credentials'], 401);
    }

    $user = $result->fetch_assoc();

    if (!password_verify($password, $user['password'])) {
        sendJSON(['error' => 'Invalid credentials'], 401);
    }

    $_SESSION['user_id'] = $user['id'];
    $_SESSION['user_type'] = 'customer';

    sendJSON([
        'success' => true,
        'user' => [
            'id' => $user['id'],
            'firstName' => $user['firstName'],
            'lastName' => $user['lastName'],
            'email' => $user['email'],
            'phone' => $user['phone'],
        ],
    ]);
}

function handleRegister($conn) {
    $data = json_decode(file_get_contents('php://input'), true);

    $firstName = sanitize($conn, $data['firstName'] ?? '');
    $lastName = sanitize($conn, $data['lastName'] ?? '');
    $email = sanitize($conn, $data['email'] ?? '');
    $phone = sanitize($conn, $data['phone'] ?? '');
    $password = $data['password'] ?? '';

    if ($firstName === '' || $lastName === '' || $email === '' || $password === '') {
        sendJSON(['error' => 'All fields are required'], 400);
    }

    if (strlen($password) < 8) {
        sendJSON(['error' => 'Password must be at least 8 characters'], 400);
    }

    $check = $conn->prepare('SELECT id FROM users WHERE email = ?');
    $check->bind_param('s', $email);
    $check->execute();
    if ($check->get_result()->num_rows > 0) {
        sendJSON(['error' => 'Email already registered'], 409);
    }

    $hashedPassword = password_hash($password, PASSWORD_DEFAULT);

    $stmt = $conn->prepare("INSERT INTO users (firstName, lastName, email, phone, password, role, is_admin) VALUES (?, ?, ?, ?, ?, 'user', FALSE)");
    $stmt->bind_param('sssss', $firstName, $lastName, $email, $phone, $hashedPassword);

    if ($stmt->execute()) {
        $userId = $stmt->insert_id;
        $_SESSION['user_id'] = $userId;
        $_SESSION['user_type'] = 'customer';

        sendJSON([
            'success' => true,
            'user' => [
                'id' => $userId,
                'firstName' => $firstName,
                'lastName' => $lastName,
                'email' => $email,
                'phone' => $phone,
            ],
        ], 201);
    } else {
        sendJSON(['error' => 'Registration failed'], 500);
    }
}

function handleAdminLogin($conn) {
    $data = json_decode(file_get_contents('php://input'), true);
    $username = sanitize($conn, $data['username'] ?? '');
    $password = $data['password'] ?? '';

    if ($username === 'admin' && $password === 'sevgyupsal2024') {
        $_SESSION['user_id'] = 1;
        $_SESSION['user_type'] = 'admin';

        sendJSON(['success' => true, 'message' => 'Admin logged in']);
        return;
    }

    $stmt = $conn->prepare("SELECT id, password FROM users WHERE email = ? AND (role = 'admin' OR is_admin = 1)");
    $stmt->bind_param('s', $username);
    $stmt->execute();
    $result = $stmt->get_result();

    if ($result->num_rows > 0) {
        $admin = $result->fetch_assoc();
        if (password_verify($password, $admin['password'])) {
            $_SESSION['user_id'] = (int) $admin['id'];
            $_SESSION['user_type'] = 'admin';
            sendJSON(['success' => true, 'message' => 'Admin logged in']);
            return;
        }
    }

    sendJSON(['error' => 'Invalid admin credentials'], 401);
}

function handleLogout() {
    session_destroy();
    sendJSON(['success' => true]);
}

function checkSession($conn) {
    if (!isset($_SESSION['user_id'])) {
        sendJSON(['success' => false]);
    }

    $stmt = $conn->prepare('SELECT id, firstName, lastName, email, phone FROM users WHERE id = ?');
    $stmt->bind_param('i', $_SESSION['user_id']);
    $stmt->execute();
    $result = $stmt->get_result();

    if ($result->num_rows > 0) {
        $user = $result->fetch_assoc();
        sendJSON([
            'success' => true,
            'user' => [
                'id' => $user['id'],
                'firstName' => $user['firstName'],
                'lastName' => $user['lastName'],
                'email' => $user['email'],
                'phone' => $user['phone'],
            ],
            'user_type' => $_SESSION['user_type'] ?? 'customer',
        ]);
    } else {
        sendJSON(['success' => false]);
    }
}
