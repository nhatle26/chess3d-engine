# Tài liệu REST API (Đề xuất — API.md)

> [!NOTE]
> Đây là đề xuất hợp đồng API ban đầu để thống nhất giữa Frontend và Backend. Không tự ý thay đổi cấu trúc API khi chưa thống nhất.

Mọi giao tiếp giữa `frontend/` và `backend/` dùng HTTP REST + JSON (không WebSocket).

## Quy ước chung
- Base URL: `/api` (trừ `/health` ở root)
- Định dạng nước đi: UCI (`"e2e4"`, `"g1f3"`, phong cấp `"e7e8q"`).
- Trạng thái bàn cờ: FEN chuẩn.

---

## Hệ thống

### Healthcheck
- **Endpoint**: `GET /health`
- **Response `200 OK`**:
  ```json
  {
    "status": "ok"
  }
  ```

---

## Giai đoạn 1: Quản lý ván đấu & Nước đi (2 người cùng máy)

### 1. Tạo ván mới
- **Endpoint**: `POST /api/games`
- **Request Body** (tùy chọn):
  ```json
  {
    "fen": null,
    "think_time_ms": null
  }
  ```
  - `think_time_ms` (tùy chọn, số nguyên ms): thời gian suy nghĩ của máy; nếu bỏ trống/`null`, backend dùng giá trị mặc định (vd `DEFAULT_THINK_TIME_MS` từ `.env`).
- **Response `201 Created`**:
  ```json
  {
    "game_id": "uuid-string",
    "fen": "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1",
    "turn": "white",
    "status": "ongoing",
    "result": null,
    "is_check": false,
    "legal_moves": ["e2e4", "d2d4", "..."],
    "moves": []
  }
  ```
  - `status`: `"ongoing"` | `"checkmate"` | `"stalemate"` | `"draw_insufficient_material"` | `"draw_fifty_moves"` | `"draw_repetition"`
  - `result`: `"1-0"` | `"0-1"` | `"1/2-1/2"` | `null`

### 2. Lấy thông tin ván đấu
- **Endpoint**: `GET /api/games/{game_id}`
- **Response `200 OK`**: Cùng schema với `POST /api/games`.
- **Lỗi `404 Not Found`**: Không tìm thấy `game_id`.

### 3. Gửi nước đi của người chơi
- **Endpoint**: `POST /api/games/{game_id}/moves`
- **Request Body**:
  ```json
  {
    "move": "e2e4"
  }
  ```
- **Response `200 OK`**: Trả về trạng thái bàn cờ mới (cùng schema game state), kèm `last_move: "e2e4"` và `san: "e4"`.
- **Lỗi `400 Bad Request` / `422 Unprocessable Entity`**: Nước đi sai định dạng UCI, bất hợp lệ, hoặc ván đấu đã kết thúc.

---

## Giai đoạn 2: Đấu với máy (Mở rộng dự kiến)

### 4. Danh sách engine khả dụng
- **Endpoint**: `GET /api/engines`
- **Response `200 OK`**: Danh sách các engine đã sẵn sàng (engine chưa viết xong không xuất hiện ở đây).
  ```json
  {
    "engines": [
      {
        "id": "stockfish",
        "name": "Stockfish",
        "supports_elo": true,
        "elo_min": 1320,
        "elo_max": 3190
      }
    ]
  }
  ```
  - *Lưu ý*: Dải `elo_min`/`elo_max` của Stockfish phụ thuộc vào phiên bản Stockfish thực tế; khi cố định phiên bản ở `docs/DECISIONS.md` mục 4 cần kiểm tra lại cho đúng.

### 5. Tạo ván đấu với máy / Yêu cầu máy đi
- Mở rộng `POST /api/games` thêm cấu hình:
  ```json
  {
    "mode": "pve",
    "player_color": "white",
    "engine": "stockfish",
    "elo": 1350,
    "think_time_ms": 1000
  }
  ```
  - `engine`: `"stockfish"` | `"minimax"` | `"neural"`
- **Endpoint riêng cho nước đi của máy**: `POST /api/games/{game_id}/ai-move`
  - **Request Body** (tùy chọn override):
    ```json
    {
      "engine": "stockfish",
      "elo": 1350,
      "think_time_ms": 1000
    }
    ```
  - **Response `200 OK`**: Trạng thái ván cờ sau khi máy đi + `ai_move` (UCI).

---

## Giai đoạn 3: Lưu & Xem lại ván đấu + Đăng nhập

### 6. Đăng ký / Đăng nhập / Thông tin người dùng
- `POST /api/auth/register`: Body `{ "username": "...", "password": "..." }` → `201 Created` trả `{ "access_token": "...", "token_type": "bearer", "user": { "id": "...", "username": "..." } }`.
- `POST /api/auth/login`: Body `{ "username": "...", "password": "..." }` → `200 OK` trả cùng schema token + user.
- `GET /api/auth/me`: Header `Authorization: Bearer <token>` → `200 OK` trả `{ "id": "...", "username": "..." }`.

### 7. Danh sách ván đã lưu & Xuất PGN
- `GET /api/games`: Query tùy chọn `limit` (mặc định 20), `offset` (mặc định 0). Nếu có token hợp lệ sẽ trả các ván của user đó (kèm ván chưa gắn user nếu cần); trả `{ "games": [...] }` (mỗi phần tử gồm `game_id`, `mode`, `player_color`, `engine`, `elo`, `status`, `result`, `move_count`, `created_at`).
- `GET /api/games/{game_id}/pgn`: Trả về chuỗi PGN chuẩn của ván đấu (`{ "game_id": "...", "pgn": "..." }`).

---

## Giai đoạn 6 (Tùy chọn): Huấn luyện viên AI
- `POST /api/games/{game_id}/analyze`: Stockfish chấm điểm thế cờ / nước đi, LLM giải thích bằng ngôn ngữ tự nhiên.

### 8. Các endpoint Đợt B (Undo, Đồng hồ, Đánh lại từ nước, Game Review, Thống kê)

- `POST /api/games/{game_id}/undo`
  - Lùi 1 ply (PvP) hoặc lùi về lượt người chơi (PvE, tối đa 2 ply), trả về `GameStateResponse`.
- `POST /api/games/{game_id}/timeout`
  - Body: `{"loser": "white" | "black"}` → đánh dấu `status: "timeout"` và `result` (`1-0` hoặc `0-1`).
- `POST /api/games/{game_id}/fork`
  - Body: `{"ply": 10, "mode": "pve", "player_color": "white", "engine": "stockfish", "elo": 1500, "depth": 3, "time_control_seconds": 300}` → tạo ván mới sao chép lịch sử đến `ply`.
- `POST /api/games/{game_id}/review`
  - Dùng Stockfish chấm điểm từng nước đi trong ván, trả về `GameReviewResponse` (`summary`, `moves[]` với `eval_cp`, `mate_in`, `cp_loss`, `classification`, `best_move`, `best_san`).
- `GET /api/games/stats`
  - Trả về `UserStatsResponse` (`total_games`, `wins`, `draws`, `losses`, `estimated_elo`, `by_engine[]`).
