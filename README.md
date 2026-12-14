# Chess AI

Web cờ vua đấu với máy: giao diện **2D** (`react-chessboard`) & **3D** (`react-three-fiber` với bộ quân Staunton `.glb`), backend **FastAPI + python-chess + PostgreSQL**, và các engine AI (`Stockfish 17`, `MinimaxEngine` tự viết, khung `NeuralEngine` PyTorch + đo Elo).

## Tính năng hiện có
- **Chơi cờ 2D & 3D**: Chuyển đổi qua lại 2D/3D, highlight nước đi cuối, cảnh báo chiếu tướng, chiếu hết và các dạng hòa.
- **Đấu với máy (PvE) & 2 người cùng máy (PvP)**:
  - **Stockfish 17**: Chỉnh độ khó theo `UCI_Elo` (`1320–3190`).
  - **MinimaxEngine (tự viết)**: Alpha-Beta pruning + Move Ordering (MVV-LVA), chọn độ sâu (`1–4`).
- **Lưu ván, Game Review & Thống kê**: Đăng ký/đăng nhập (Argon2 + JWT), lưu ván vào PostgreSQL, xem lại từng nước đi, tải **PGN**, đi lại (**Undo**), **đồng hồ tính giờ** (3/5/10 phút), **đánh lại từ nước bất kỳ**, phân tích **Stockfish Game Review** (biểu đồ ưu thế, Blunder/Mistake) và **thống kê cá nhân + Elo ước lượng**.
- **Giai đoạn 5 (ML & Elo)**: Đã có skeleton + test TDD trong `engine/ml/` và `engine/eval/` để tự hoàn thiện.

## Yêu cầu
- **Docker + Docker Compose** (cách chạy chính — đã đóng gói sẵn `PostgreSQL 16` và `Stockfish 17`).
- **Dev ngoài Docker (tùy chọn)**: Python 3.12+ (`uv`), Node 22 LTS (`npm`), PostgreSQL (hoặc chạy `docker compose up db -d`), và file Stockfish 17 nếu muốn dùng Stockfish ngoài Docker.

## Chạy nhanh (Docker)
```bash
# 1. Lấy code về máy
git clone https://github.com/nhatle26/chess3d-engine.git
cd chess3d-engine

# 2. Tạo file cấu hình môi trường & khởi chạy toàn bộ (db + backend + frontend)
cp .env.example .env        # Windows PowerShell: copy .env.example .env
docker compose up --build
```
- Đảm bảo **Docker Desktop** đang mở trước khi chạy `docker compose up --build`.
- Web: http://localhost:3000 (chuyển đổi 2D/3D, đấu với Stockfish 17 hoặc Minimax)
- API Swagger: http://localhost:8000/docs · Healthcheck: `/health`

> **Lưu ý cổng trên Windows**: Nếu cổng `8000` đang bận, đặt `BACKEND_PORT=8002` và `NEXT_PUBLIC_API_URL=http://localhost:8002` trong `.env` rồi mở API tại `http://localhost:8002/docs`.

## Chạy dev ngoài Docker
```bash
# 1. Bật PostgreSQL qua Docker (hoặc dùng Postgres local)
docker compose up db -d

# 2. Backend (chỉnh DATABASE_URL trỏ tới localhost:5432 trong .env)
cd backend
uv sync --extra dev
uv pip install --python .venv -e ../engine
uv run uvicorn app.main:app --reload --port 8002

# 3. Frontend (cửa sổ terminal khác; đặt NEXT_PUBLIC_API_URL=http://localhost:8002 trong frontend/.env.local)
cd frontend
npm install
npm run dev
```

## Test & Lint
```bash
# Backend (24 tests)
cd backend && uv run pytest -v && uv run ruff check .

# Engine (Stockfish + Minimax + ML/Eval TDD)
cd engine && uv sync --extra dev
uv run pytest tests/test_stockfish_engine.py tests/test_minimax_engine.py -v
uv run ruff check .

# Frontend (29 tests)
cd frontend && npm test && npm run lint && npm run typecheck
```

## Cấu trúc
- `frontend/` Next.js + TypeScript (`strict`), bàn cờ 2D/3D (`public/models/*.glb`)
- `backend/` FastAPI + `python-chess` + SQLAlchemy (luật cờ, auth, lưu ván, gọi engine)
- `engine/` code AI độc lập với web (`base.py`, `stockfish_engine.py`, `classical/`, `ml/`, `eval/`, `tests/`)
- `docs/` tài liệu dự án · `scripts/` script tiện ích

## Tài liệu
[Tổng quan](docs/PROJECT.md) · [Kiến trúc](docs/ARCHITECTURE.md) · [API](docs/API.md) ·
[Roadmap](docs/ROADMAP.md) · [Quyết định](docs/DECISIONS.md) · [Quy ước](docs/CONVENTIONS.md)

## Làm việc với AI agent
Mở agent trong thư mục gốc và nói: `"Đọc AGENTS.md và docs/ROADMAP.md rồi làm task tiếp theo. Nêu kế hoạch trước, chờ mình đồng ý."`

## Kết quả Elo (cập nhật ở task 5.4)
Điều kiện đo: ≥100 ván mỗi cặp, đổi màu luân phiên, mở đầu ngẫu nhiên có seed, giới hạn thời gian mỗi nước.
| Engine | Mô tả | Elo ước lượng (±) | Số ván | Ghi chú |
| --- | --- | --- | --- | --- |
| Stockfish 17 | Giới hạn `UCI_Elo` (`1320–3190`) | Tham chiếu | TBD | Phiên bản: xem [DECISIONS.md](docs/DECISIONS.md) |
| MinimaxEngine | Alpha-Beta + MVV-LVA tự viết | TBD | TBD | Đã hoàn thành Task 2.2; đo Elo ở Task 5.4 |
| NeuralEngine | PyTorch tự train | TBD | TBD | Skeleton ở Task 5.3 |
