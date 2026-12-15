# Chess AI

Web cờ vua với giao diện **2D** (`react-chessboard`) và **3D** (`react-three-fiber`), backend **FastAPI + python-chess + PostgreSQL**, và engine AI. Dự án giúp người dùng vừa chơi cờ với máy vừa tự học/hiện thực phần AI như minimax, mạng neural và đo Elo.

## Trạng thái tính năng

| Tính năng | Trạng thái |
| --- | --- |
| Chơi cờ 2D/3D và chuyển chế độ hiển thị | Đã có |
| Chơi 2 người cùng máy (pass-and-play) | Đã có |
| Đấu với Stockfish 17 | Đã có; hỗ trợ `UCI_Elo` từ `1320` đến `3190` |
| Đấu với Minimax | Đã có; Alpha-Beta, move ordering và độ sâu cấu hình |
| Tài khoản, lưu/vẽ lại ván, tải PGN | Đã có |
| Đồng hồ, undo, đánh lại và Game Review | Đã có |
| Skeleton ML và Elo | Đang chờ người học tự triển khai; chưa đăng ký như engine chơi |

Các tính năng ML/eval nằm trong `engine/ml/` và `engine/eval/` hiện chỉ có skeleton, docstring và test TDD. Chúng chưa được đăng ký trong backend và không hiện trong API `GET /api/engines`.

## Yêu cầu
- **Docker + Docker Compose**: cách chạy chính, có PostgreSQL 16 và Stockfish 17 trong container.
- **Dev ngoài Docker (tùy chọn)**: Python 3.12+ (`uv`), Node 22 LTS (`npm`) và PostgreSQL.
- Với backend ngoài Docker, cần cung cấp đường dẫn binary Stockfish trong `STOCKFISH_PATH`.

## Chạy nhanh (Docker)
```bash
git clone https://github.com/nhatle26/chess3d-engine.git
cd chess3d-engine

cp .env.example .env        # Windows PowerShell: copy .env.example .env
docker compose up --build
```

- Đảm bảo **Docker Desktop** đang mở trước khi chạy `docker compose up --build`.
- Web: http://localhost:3000
- API Swagger: http://localhost:8000/docs
- Health check: http://localhost:8000/health

> **Lưu ý cổng trên Windows**: Nếu cổng `8000` đang bận, đặt `BACKEND_PORT=8002` và `NEXT_PUBLIC_API_URL=http://localhost:8002` trong `.env` rồi mở API tại `http://localhost:8002/docs`.

## Chạy dev ngoài Docker
```bash
# Bật PostgreSQL qua Docker
docker compose up db -d

# Backend
cd backend
uv sync --extra dev
uv pip install --python .venv -e ../engine
uv run uvicorn app.main:app --reload --port 8002

# Frontend (terminal khác)
cd frontend
npm install
npm run dev
```

Khi chạy backend ngoài Docker, đổi `DATABASE_URL` trong `.env` để trỏ tới PostgreSQL trên localhost và đặt `NEXT_PUBLIC_API_URL=http://localhost:8002` trong `frontend/.env.local`.

## Test & Lint
```bash
# Backend
cd backend && uv run pytest -v && uv run ruff check .

# Engine
cd engine && uv sync --extra dev
uv run pytest tests/test_stockfish_engine.py tests/test_minimax_engine.py -v
uv run ruff check .

# Frontend
cd frontend && npm test && npm run lint && npm run typecheck
```

## Cấu trúc dự án
- `frontend/`: Next.js + TypeScript strict, bàn cờ 2D/3D.
- `backend/`: FastAPI, `python-chess`, SQLAlchemy; kiểm tra luật, auth, lưu ván và gọi engine.
- `engine/`: engine độc lập (`base.py`, `stockfish_engine.py`, `classical/`, `ml/`, `eval/`).
- `docs/`: tài liệu dự án và quy ước.
- `scripts/`: script tiện ích.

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
