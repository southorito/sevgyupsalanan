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

$stmt = $conn->prepare('SELECT is_admin, role, email FROM users WHERE id = ?');
$stmt->bind_param('i', $userId);
$stmt->execute();
$result = $stmt->get_result();
$userRow = $result->fetch_assoc();
$stmt->close();

$isAdmin = !empty($userRow['is_admin'])
    || (($userRow['role'] ?? '') === 'admin')
    || (isset($_SESSION['user_type']) && $_SESSION['user_type'] === 'admin');

$userEmail = $userRow['email'] ?? '';

// ========================================
// Reservation time windows (60-minute blocks by default)
// ========================================

function normalizeTimeStr($t)
{
    $t = trim((string) $t);
    if (preg_match('/^\d{2}:\d{2}$/', $t)) {
        return $t . ':00';
    }

    return $t;
}

function reservationWindowFromRow($date, $time, $endTime, $durationMinutes)
{
    $t = normalizeTimeStr($time);
    $start = new DateTime($date . ' ' . $t);
    if ($endTime) {
        $et = normalizeTimeStr($endTime);
        $end = new DateTime($date . ' ' . $et);
        if ($end <= $start) {
            $end->modify('+1 day');
        }
    } else {
        $end = clone $start;
        $end->modify('+' . (int) $durationMinutes . ' minutes');
    }

    return [$start, $end];
}

function reservationWindowNew($date, $time, $durationMinutes)
{
    return reservationWindowFromRow($date, $time, null, $durationMinutes);
}

function windowsOverlap(DateTime $aStart, DateTime $aEnd, DateTime $bStart, DateTime $bEnd)
{
    return $aStart < $bEnd && $bStart < $aEnd;
}

function loadBookingWindowsByTable($conn, $date)
{
    $map = [];
    $sql = "SELECT tableId, time, end_time, COALESCE(duration_minutes, 60) AS dm 
            FROM reservations 
            WHERE date = ? AND status IN ('pending', 'confirmed')";
    $stmt = $conn->prepare($sql);
    $stmt->bind_param('s', $date);
    $stmt->execute();
    $res = $stmt->get_result();
    while ($row = $res->fetch_assoc()) {
        $tid = $row['tableId'];
        $endRaw = $row['end_time'] ?? null;
        [$s, $e] = reservationWindowFromRow($date, $row['time'], $endRaw, (int) $row['dm']);
        if (!isset($map[$tid])) {
            $map[$tid] = [];
        }
        $map[$tid][] = [$s, $e];
    }
    $stmt->close();

    return $map;
}

function tableHasOverlap($windowsForTable, DateTime $newStart, DateTime $newEnd)
{
    if ($windowsForTable === null) {
        return false;
    }
    foreach ($windowsForTable as $pair) {
        [$s, $e] = $pair;
        if (windowsOverlap($newStart, $newEnd, $s, $e)) {
            return true;
        }
    }

    return false;
}

function timeHm($sqlTime)
{
    if ($sqlTime === null || $sqlTime === '') {
        return null;
    }
    $s = (string) $sqlTime;

    return strlen($s) >= 5 ? substr($s, 0, 5) : $s;
}

function mapReservationRow($row)
{
    $dur = isset($row['duration_minutes']) ? (int) $row['duration_minutes'] : 60;

    return [
        'id' => (int) $row['id'],
        'reservationNumber' => $row['reservationNumber'],
        'reservationCode' => $row['reservationNumber'],
        'tableId' => $row['tableId'],
        'firstName' => $row['firstName'],
        'lastName' => $row['lastName'],
        'email' => $row['email'],
        'phone' => $row['phone'],
        'date' => $row['date'],
        'time' => timeHm($row['time']),
        'endTime' => timeHm($row['end_time'] ?? null),
        'durationMinutes' => $dur,
        'partySize' => (int) $row['partySize'],
        'guests' => (int) $row['partySize'],
        'specialRequests' => $row['specialRequests'],
        'status' => $row['status'],
        'createdAt' => $row['created_at'],
        'tableType' => $row['type'],
        'table' => [
            'id' => $row['tableId'],
            'capacity' => (int) $row['capacity'],
            'type' => $row['type'],
            'slotId' => $row['slotId'],
            'location' => $row['location'],
        ],
    ];
}

switch ($action) {
    case 'getAll':
        if ($method === 'GET') {
            getAllReservations($conn, $isAdmin, $userEmail);
        } else {
            sendJSON(['error' => 'Method not allowed'], 405);
        }
        break;

    case 'getById':
        if ($isAdmin && $method === 'GET') {
            getReservationById($conn);
        } else {
            sendJSON(['error' => 'Admin access required'], 403);
        }
        break;

    case 'create':
        if ($method === 'POST') {
            createReservation($conn);
        } else {
            sendJSON(['error' => 'Method not allowed'], 405);
        }
        break;

    case 'update':
        if ($isAdmin && $method === 'PUT') {
            updateReservation($conn);
        } else {
            sendJSON(['error' => 'Admin access required'], 403);
        }
        break;

    case 'delete':
        if ($method === 'DELETE') {
            deleteReservation($conn, $isAdmin);
        } else {
            sendJSON(['error' => 'Method not allowed'], 405);
        }
        break;

    case 'getAvailableTables':
        if ($method === 'GET') {
            getAvailableTables($conn);
        } else {
            sendJSON(['error' => 'Method not allowed'], 405);
        }
        break;

    default:
        sendJSON(['error' => 'Invalid action'], 400);
}

function getAllReservations($conn, $isAdmin, $userEmail)
{
    $select = "SELECT 
                    r.id, r.reservationNumber, r.tableId, r.firstName, r.lastName, r.email, r.phone,
                    r.date, r.time, r.duration_minutes, r.end_time, r.partySize, r.specialRequests, r.status, r.created_at,
                    t.capacity, t.type, t.slotId, t.location
                FROM reservations r
                JOIN tables t ON r.tableId = t.id";

    if ($isAdmin) {
        $sql = $select . ' ORDER BY r.date DESC, r.time DESC';
        $result = $conn->query($sql);
    } else {
        $sql = $select . ' WHERE r.email = ? ORDER BY r.date DESC, r.time DESC';
        $stmt = $conn->prepare($sql);
        $stmt->bind_param('s', $userEmail);
        $stmt->execute();
        $result = $stmt->get_result();
    }

    $reservations = [];
    while ($row = $result->fetch_assoc()) {
        $reservations[] = mapReservationRow($row);
    }

    sendJSON(['reservations' => $reservations]);
}

function getReservationById($conn)
{
    $resId = (int) ($_GET['id'] ?? 0);

    if ($resId === 0) {
        sendJSON(['error' => 'Reservation ID required'], 400);
    }

    $stmt = $conn->prepare("SELECT 
                                r.id, r.reservationNumber, r.tableId, r.firstName, r.lastName, 
                                r.email, r.phone, r.date, r.time, r.duration_minutes, r.end_time, r.partySize, r.specialRequests, 
                                r.status, r.created_at,
                                t.capacity, t.type, t.slotId, t.location
                            FROM reservations r
                            JOIN tables t ON r.tableId = t.id
                            WHERE r.id = ?");
    $stmt->bind_param('i', $resId);
    $stmt->execute();
    $result = $stmt->get_result();

    if ($result->num_rows === 0) {
        sendJSON(['error' => 'Reservation not found'], 404);
    }

    $row = $result->fetch_assoc();
    $reservation = mapReservationRow($row);
    unset($reservation['tableType']);
    unset($reservation['table']);

    $stmt->close();
    sendJSON(['reservation' => $reservation]);
}

function createReservation($conn)
{
    $data = json_decode(file_get_contents('php://input'), true);

    $tableId = sanitize($conn, $data['tableId'] ?? '');
    $firstName = sanitize($conn, $data['firstName'] ?? '');
    $lastName = sanitize($conn, $data['lastName'] ?? '');
    $email = sanitize($conn, $data['email'] ?? '');
    $phone = sanitize($conn, $data['phone'] ?? '');
    $date = sanitize($conn, $data['date'] ?? '');
    $time = sanitize($conn, $data['time'] ?? '');
    $partySize = (int) ($data['partySize'] ?? 0);
    $specialRequests = sanitize($conn, $data['specialRequests'] ?? '');
    $durationMinutes = (int) ($data['durationMinutes'] ?? 60);
    $durationMinutes = max(15, min(480, $durationMinutes));
    $status = 'pending';

    if ($tableId === '' || $firstName === '' || $lastName === '' || $email === ''
        || $phone === '' || $date === '' || $time === '' || $partySize <= 0) {
        sendJSON(['error' => 'Missing required fields'], 400);
    }

    $now = new DateTime();
    $reservationDateTime = new DateTime($date . ' ' . normalizeTimeStr($time));
    $timeSql = normalizeTimeStr($time);

    if ($reservationDateTime < $now) {
        sendJSON(['error' => 'Cannot book past dates/times'], 400);
    }

    $tableStmt = $conn->prepare('SELECT id, capacity FROM tables WHERE id = ?');
    $tableStmt->bind_param('s', $tableId);
    $tableStmt->execute();
    $tableResult = $tableStmt->get_result();

    if ($tableResult->num_rows === 0) {
        sendJSON(['error' => 'Table not found'], 404);
    }

    $table = $tableResult->fetch_assoc();
    $tableStmt->close();

    if ($partySize > $table['capacity']) {
        sendJSON(['error' => 'Party size exceeds table capacity'], 400);
    }

    [$newStart, $newEnd] = reservationWindowNew($date, $timeSql, $durationMinutes);
    $bookings = loadBookingWindowsByTable($conn, $date);
    $tableWindows = $bookings[$tableId] ?? [];
    if (tableHasOverlap($tableWindows, $newStart, $newEnd)) {
        sendJSON(['error' => 'Table is not available for this time window'], 409);
    }

    $endTimeStr = $newEnd->format('H:i:s');

    $resNumber = 'RES-' . date('Y') . '-' . str_pad((string) random_int(1, 9999), 4, '0', STR_PAD_LEFT);

    $stmt = $conn->prepare("INSERT INTO reservations 
                            (reservationNumber, tableId, firstName, lastName, email, phone, date, time, duration_minutes, end_time, partySize, specialRequests, status) 
                            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)");
    $stmt->bind_param(
        'ssssssssisiss',
        $resNumber,
        $tableId,
        $firstName,
        $lastName,
        $email,
        $phone,
        $date,
        $timeSql,
        $durationMinutes,
        $endTimeStr,
        $partySize,
        $specialRequests,
        $status
    );

    if ($stmt->execute()) {
        $resId = $conn->insert_id;
        sendJSON([
            'success' => true,
            'message' => 'Reservation created',
            'reservationId' => $resId,
            'reservationNumber' => $resNumber,
            'reservationCode' => $resNumber,
            'endTime' => timeHm($endTimeStr),
            'durationMinutes' => $durationMinutes,
        ], 201);
    } else {
        sendJSON(['error' => 'Failed to create reservation'], 500);
    }

    $stmt->close();
}

function updateReservation($conn)
{
    $data = json_decode(file_get_contents('php://input'), true);

    $resCode = sanitize($conn, $data['reservation_code'] ?? $data['reservationNumber'] ?? '');

    if ($resCode !== '' && isset($data['status'])) {
        $status = sanitize($conn, $data['status']);
        $stmt = $conn->prepare('UPDATE reservations SET status = ? WHERE reservationNumber = ?');
        $stmt->bind_param('ss', $status, $resCode);
        if ($stmt->execute()) {
            sendJSON(['success' => true, 'message' => 'Reservation updated']);
        } else {
            sendJSON(['error' => 'Failed to update reservation'], 500);
        }
        $stmt->close();

        return;
    }

    $id = (int) ($data['id'] ?? 0);

    if ($id === 0) {
        sendJSON(['error' => 'Reservation ID or reservation_code required'], 400);
    }

    $updates = [];
    $params = [];
    $types = '';

    if (isset($data['status'])) {
        $updates[] = 'status = ?';
        $params[] = sanitize($conn, $data['status']);
        $types .= 's';
    }
    if (isset($data['date'])) {
        $updates[] = 'date = ?';
        $params[] = sanitize($conn, $data['date']);
        $types .= 's';
    }
    if (isset($data['time'])) {
        $updates[] = 'time = ?';
        $params[] = sanitize($conn, $data['time']);
        $types .= 's';
    }
    if (isset($data['tableId'])) {
        $updates[] = 'tableId = ?';
        $params[] = sanitize($conn, $data['tableId']);
        $types .= 's';
    }
    if (isset($data['specialRequests'])) {
        $updates[] = 'specialRequests = ?';
        $params[] = sanitize($conn, $data['specialRequests']);
        $types .= 's';
    }

    if ($updates === []) {
        sendJSON(['error' => 'No fields to update'], 400);
    }

    $params[] = $id;
    $types .= 'i';

    $sql = 'UPDATE reservations SET ' . implode(', ', $updates) . ' WHERE id = ?';
    $stmt = $conn->prepare($sql);
    $stmt->bind_param($types, ...$params);

    if ($stmt->execute()) {
        sendJSON(['success' => true, 'message' => 'Reservation updated']);
    } else {
        sendJSON(['error' => 'Failed to update reservation'], 500);
    }

    $stmt->close();
}

function deleteReservation($conn, $isAdmin)
{
    $code = sanitize($conn, $_GET['code'] ?? '');
    $data = json_decode(file_get_contents('php://input'), true) ?: [];

    if ($code === '') {
        $code = sanitize($conn, $data['reservation_code'] ?? $data['reservationNumber'] ?? '');
    }

    if ($code !== '') {
        if (!$isAdmin) {
            $userId = (int) $_SESSION['user_id'];
            $check = $conn->prepare('SELECT r.id FROM reservations r JOIN users u ON r.email = u.email WHERE r.reservationNumber = ? AND u.id = ?');
            $check->bind_param('si', $code, $userId);
            $check->execute();
            if ($check->get_result()->num_rows === 0) {
                sendJSON(['error' => 'Forbidden'], 403);
            }
            $check->close();
        }
        $stmt = $conn->prepare('DELETE FROM reservations WHERE reservationNumber = ?');
        $stmt->bind_param('s', $code);
        if ($stmt->execute()) {
            sendJSON(['success' => true, 'message' => 'Reservation deleted']);
        } else {
            sendJSON(['error' => 'Failed to delete reservation'], 500);
        }
        $stmt->close();

        return;
    }

    if (!$isAdmin) {
        sendJSON(['error' => 'Admin access required'], 403);
    }

    $id = (int) ($data['id'] ?? 0);

    if ($id === 0) {
        sendJSON(['error' => 'Reservation ID or code required'], 400);
    }

    $stmt = $conn->prepare('DELETE FROM reservations WHERE id = ?');
    $stmt->bind_param('i', $id);

    if ($stmt->execute()) {
        sendJSON(['success' => true, 'message' => 'Reservation deleted']);
    } else {
        sendJSON(['error' => 'Failed to delete reservation'], 500);
    }

    $stmt->close();
}

function getAvailableTables($conn)
{
    $date = sanitize($conn, $_GET['date'] ?? '');
    $time = sanitize($conn, $_GET['time'] ?? '');
    $partySize = max(1, (int) ($_GET['partySize'] ?? 1));
    $durationMinutes = (int) ($_GET['durationMinutes'] ?? 60);
    $durationMinutes = max(15, min(480, $durationMinutes));

    if ($date === '' || $time === '') {
        sendJSON(['error' => 'Date and time required'], 400);
    }

    $bookings = loadBookingWindowsByTable($conn, $date);
    [$newStart, $newEnd] = reservationWindowNew($date, $time, $durationMinutes);

    $sql = "SELECT id, capacity, type, slotId, status, location FROM tables 
            WHERE status NOT IN ('maintenance', 'occupied') AND capacity >= ?
            ORDER BY slotId";
    $stmt = $conn->prepare($sql);
    $stmt->bind_param('i', $partySize);
    $stmt->execute();
    $result = $stmt->get_result();

    $tables = [];
    while ($row = $result->fetch_assoc()) {
        $tid = $row['id'];
        $tw = $bookings[$tid] ?? [];
        if (tableHasOverlap($tw, $newStart, $newEnd)) {
            continue;
        }
        $tables[] = [
            'id' => $row['id'],
            'capacity' => (int) $row['capacity'],
            'type' => $row['type'],
            'slotId' => $row['slotId'],
            'status' => $row['status'],
            'location' => $row['location'],
        ];
    }

    $stmt->close();
    sendJSON([
        'availableTables' => $tables,
        'durationMinutes' => $durationMinutes,
    ]);
}

$conn->close();
