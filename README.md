# Chess AI

Web cờ vua đấu với máy: giao diện 2D rồi 3D (Next.js), backend FastAPI + python-chess,
engine AI tự viết (minimax, mạng neural PyTorch) đo Elo so với Stockfish.

## Yêu cầu
- Docker + Docker Compose (cách chạy chính)
- Dev ngoài Docker (tùy chọn): Python 3.12, Node 22 LTS, một bản Stockfish tải về máy

## Chạy nhanh (Docker)
```bash
cp .env.example .env        # Windows: copy .env.example .env
docker compose up --build
```
- Web: http://localhost:3000
- API: http://localhost:8000/docs (Swagger tự sinh), kiểm tra sức khỏe: /health

Stockfish đã được cài sẵn trong container backend (phiên bản cố định, xem docs/DECISIONS.md mục 4).
Không cần tải Stockfish về máy nếu chỉ chạy bằng Docker.

## Chạy dev ngoài Docker
```bash
# Backend
cd backend
python -m venv .venv && source .venv/bin/activate      # Windows: .venv\Scripts\activate
pip install -e ".[dev]"
# đặt STOCKFISH_PATH trỏ tới file stockfish trên máy trong .env
uvicorn app.main:app --reload

# Frontend (cửa sổ terminal khác)
cd frontend
npm install
npm run dev
```

## Test
```bash
cd backend && pytest
cd engine && pytest
cd frontend && npm test
```

## Cấu trúc
- `frontend/` Next.js + TypeScript
- `backend/` FastAPI + python-chess (luật cờ, quản lý ván, gọi engine)
- `engine/` code AI độc lập với web (base, stockfish_engine, classical/, ml/, eval/)
- `docs/` tài liệu dự án · `scripts/` script tiện ích

## Tài liệu
[Tổng quan](docs/PROJECT.md) · [Kiến trúc](docs/ARCHITECTURE.md) · [API](docs/API.md) ·
[Roadmap](docs/ROADMAP.md) · [Quyết định](docs/DECISIONS.md) · [Quy ước](docs/CONVENTIONS.md)

## Làm việc với AI agent
Mở agent trong thư mục gốc và nói: "Đọc AGENTS.md và docs/ROADMAP.md rồi làm task tiếp theo.
Nêu kế hoạch trước, chờ mình đồng ý."

## Kết quả Elo (cập nhật ở task 5.4)
Điều kiện đo: ≥100 ván mỗi cặp, đổi màu luân phiên, mở đầu ngẫu nhiên có seed, giới hạn thời gian mỗi nước.
| Engine | Mô tả | Elo ước lượng (±) | Số ván | Ghi chú |
| --- | --- | --- | --- | --- |
| Stockfish | Giới hạn UCI_Elo (các bậc) | TBD | TBD | Phiên bản: xem DECISIONS.md |
| MinimaxEngine | Alpha-beta tự viết (độ sâu: TBD) | TBD | TBD | Task 2.2 |
| NeuralEngine | PyTorch tự train | TBD | TBD | Task 5.3 |
