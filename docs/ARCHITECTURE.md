# ARCHITECTURE

## Sơ đồ
```
Trình duyệt (Next.js)
      │  REST (JSON)
      ▼
Backend FastAPI ──► python-chess (luật cờ, FEN, PGN)
      │
      ├──► PostgreSQL (lưu ván, giai đoạn 3)
      │
      ▼
Interface Engine: get_move(fen, time_ms) -> uci
      ├── StockfishEngine  (chương trình ngoài, qua chess.engine)
      ├── MinimaxEngine    (engine/classical, tự viết)
      └── NeuralEngine     (engine/ml, tự train)
```

## Cấu trúc thư mục
```
chess-ai/
├── frontend/   Next.js + TS: src/{app, components/{board,ui}, hooks, lib/api, types}
├── backend/    app/{main.py, api, services, schemas, models, db, core}, tests/
├── engine/     classical/, ml/, eval/, notebooks/   (độc lập với web)
├── docs/
└── scripts/
```

## Ranh giới module
| Module | Được làm | Không được làm |
|---|---|---|
| frontend | Hiển thị, gửi nước đi, gọi API | Tự kiểm tra luật cờ |
| backend | Kiểm tra luật, quản lý ván, gọi engine | Chứa thuật toán chọn nước |
| engine | Chọn nước đi | Import từ backend/, truy cập DB |

## Interface Engine
```python
class Engine(Protocol):
    def get_move(self, fen: str, time_ms: int) -> str: ...
```
- Trả nước đi dạng UCI ("e2e4", "e7e8q").
- Phải là nước hợp lệ ở thế cờ `fen`. Engine ML phải lọc nước bằng python-chess.
- Backend chọn engine theo tên: "stockfish" | "minimax" | "neural".

## Luồng một nước đi (đấu với máy)
1. Frontend gửi nước người chơi → `POST /api/games/{id}/moves`
2. Backend kiểm tra hợp lệ bằng python-chess, cập nhật bàn cờ
3. Nếu ván chưa kết thúc, backend gọi `engine.get_move(fen, time_ms)`
4. Backend cập nhật bàn cờ với nước của máy, trả FEN mới + nước máy + trạng thái

## Trạng thái ván
Backend giữ ván (bộ nhớ ở giai đoạn 1-2, DB ở giai đoạn 3). Frontend chỉ giữ bản sao để hiển thị.