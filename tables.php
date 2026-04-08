<?php
require_once __DIR__ . '/config.php';

header('Content-Type: application/json');

if (!isset($_SESSION['user_id'])) {
    sendJSON(['error' => 'Unauthorized'], 401);
}

$conn = getDBConnection();
$method = $_SERVER['REQUEST_METHOD'];
$action = $_GET['action'] ?? '';

$userId = (int) $_SESSION['user_id'];

$stmt = $conn->prepare('SELECT is_admin, role FROM users WHERE id = ?');
$stmt->bind_param('i', $userId);
$stmt->execute();
$result = $stmt->get_result();
$user = $result->fetch_assoc();
$stmt->close();

$isAdmin = !empty($user['is_admin'])
    || (($user['role'] ?? '') === 'admin')
    || (isset($_SESSION['user_type']) && $_SESSION['user_type'] === 'admin');

switch ($action) {
    case 'getAll':
        if ($method === 'GET') {
            getAllTables($conn);
        } else {
            sendJSON(['error' => 'Method not allowed'], 405);
        }
        break;

    case 'getById':
        if ($isAdmin && $method === 'GET') {
            getTableById($conn);
        } else {
            sendJSON(['error' => 'Admin access required'], 403);
        }
        break;

    case 'create':
        if ($isAdmin && $method === 'POST') {
            createTable($conn);
        } else {
            sendJSON(['error' => 'Admin access required'], 403);
        }
        break;

    case 'update':
        if ($isAdmin && $method === 'PUT') {
            updateTable($conn);
        } else {
            sendJSON(['error' => 'Admin access required'], 403);
        }
        break;

    case 'delete':
        if ($isAdmin && $method === 'DELETE') {
            deleteTable($conn);
        } else {
            sendJSON(['error' => 'Admin access required'], 403);
        }
        break;

    default:
        sendJSON(['error' => 'Invalid action'], 400);
}

function getAllTables($conn) {
    $sql = 'SELECT id, capacity, type, slotId, status, location, notes, created_at, updated_at FROM tables ORDER BY slotId';

    $result = $conn->query($sql);
    $tables = [];

    while ($row = $result->fetch_assoc()) {
        $tables[] = [
            'id' => $row['id'],
            'capacity' => (int) $row['capacity'],
            'type' => $row['type'],
            'slotId' => $row['slotId'],
            'status' => $row['status'],
            'location' => $row['location'],
            'notes' => $row['notes'],
            'createdAt' => $row['created_at'],
            'updatedAt' => $row['updated_at'],
        ];
    }

    sendJSON(['tables' => $tables]);
}

function getTableById($conn) {
    $tableId = sanitize($conn, $_GET['id'] ?? '');

    if ($tableId === '') {
        sendJSON(['error' => 'Table ID required'], 400);
    }

    $stmt = $conn->prepare('SELECT id, capacity, type, slotId, status, location, notes, created_at, updated_at FROM tables WHERE id = ?');
    $stmt->bind_param('s', $tableId);
    $stmt->execute();
    $result = $stmt->get_result();

    if ($result->num_rows === 0) {
        sendJSON(['error' => 'Table not found'], 404);
    }

    $row = $result->fetch_assoc();
    $table = [
        'id' => $row['id'],
        'capacity' => (int) $row['capacity'],
        'type' => $row['type'],
        'slotId' => $row['slotId'],
        'status' => $row['status'],
        'location' => $row['location'],
        'notes' => $row['notes'],
    ];

    $stmt->close();
    sendJSON(['table' => $table]);
}

function createTable($conn) {
    $data = json_decode(file_get_contents('php://input'), true);

    $id = sanitize($conn, $data['id'] ?? '');
    $capacity = (int) ($data['capacity'] ?? 0);
    $type = sanitize($conn, $data['type'] ?? '');
    $slotId = sanitize($conn, $data['slotId'] ?? '');
    $status = sanitize($conn, $data['status'] ?? 'available');
    $location = sanitize($conn, $data['location'] ?? '');
    $notes = sanitize($conn, $data['notes'] ?? '');

    if ($id === '' || $capacity <= 0 || $type === '' || $slotId === '') {
        sendJSON(['error' => 'Missing required fields'], 400);
    }

    $stmt = $conn->prepare('INSERT INTO tables (id, capacity, type, slotId, status, location, notes) VALUES (?, ?, ?, ?, ?, ?, ?)');
    $stmt->bind_param('sisssss', $id, $capacity, $type, $slotId, $status, $location, $notes);

    if ($stmt->execute()) {
        sendJSON(['success' => true, 'message' => 'Table created', 'tableId' => $id], 201);
    } else {
        sendJSON(['error' => 'Failed to create table'], 500);
    }

    $stmt->close();
}

function updateTable($conn) {
    $data = json_decode(file_get_contents('php://input'), true);

    $id = sanitize($conn, $data['id'] ?? '');
    $capacity = (int) ($data['capacity'] ?? 0);
    $type = sanitize($conn, $data['type'] ?? '');
    $slotId = sanitize($conn, $data['slotId'] ?? '');
    $status = sanitize($conn, $data['status'] ?? '');
    $location = sanitize($conn, $data['location'] ?? '');
    $notes = sanitize($conn, $data['notes'] ?? '');

    if ($id === '') {
        sendJSON(['error' => 'Table ID required'], 400);
    }

    $updates = [];
    $params = [];
    $types = '';

    if (!empty($capacity)) {
        $updates[] = 'capacity = ?';
        $params[] = $capacity;
        $types .= 'i';
    }
    if ($type !== '') {
        $updates[] = 'type = ?';
        $params[] = $type;
        $types .= 's';
    }
    if ($slotId !== '') {
        $updates[] = 'slotId = ?';
        $params[] = $slotId;
        $types .= 's';
    }
    if ($status !== '') {
        $updates[] = 'status = ?';
        $params[] = $status;
        $types .= 's';
    }
    if (array_key_exists('location', $data)) {
        $updates[] = 'location = ?';
        $params[] = $location;
        $types .= 's';
    }
    if (array_key_exists('notes', $data)) {
        $updates[] = 'notes = ?';
        $params[] = $notes;
        $types .= 's';
    }

    if ($updates === []) {
        sendJSON(['error' => 'No fields to update'], 400);
    }

    $params[] = $id;
    $types .= 's';

    $sql = 'UPDATE tables SET ' . implode(', ', $updates) . ' WHERE id = ?';
    $stmt = $conn->prepare($sql);
    $stmt->bind_param($types, ...$params);

    if ($stmt->execute()) {
        sendJSON(['success' => true, 'message' => 'Table updated']);
    } else {
        sendJSON(['error' => 'Failed to update table'], 500);
    }

    $stmt->close();
}

function deleteTable($conn) {
    $data = json_decode(file_get_contents('php://input'), true) ?: [];
    $id = sanitize($conn, $data['id'] ?? '');

    if ($id === '') {
        sendJSON(['error' => 'Table ID required'], 400);
    }

    $stmt = $conn->prepare('DELETE FROM tables WHERE id = ?');
    $stmt->bind_param('s', $id);

    if ($stmt->execute()) {
        sendJSON(['success' => true, 'message' => 'Table deleted']);
    } else {
        sendJSON(['error' => 'Failed to delete table'], 500);
    }

    $stmt->close();
}

$conn->close();
