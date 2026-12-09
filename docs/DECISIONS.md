# Quyết định kỹ thuật (DECISIONS.md)

Tài liệu ghi lại các quyết định kiến trúc, công nghệ và cấu hình đã chốt của dự án.

## 1. Tech Stack & Phạm vi (Khởi tạo dự án)
- **Frontend**: Next.js + TypeScript (`strict`), `react-chessboard` (2D trước), `react-three-fiber` + `drei` (3D ở Giai đoạn 4).
- **Backend**: Python + FastAPI + Pydantic + `python-chess`; test bằng `pytest`; lint bằng `ruff`.
- **Database**: PostgreSQL + SQLAlchemy (bắt đầu từ Giai đoạn 3).
- **AI Stack**: Stockfish (binary ngoài, gọi qua `chess.engine`), Minimax tự viết, PyTorch + NumPy.
- **Đóng gói**: Docker Compose.
- **Loại bỏ khỏi phạm vi**: Chế độ 2 người online, WebSocket, LLM chọn nước đi, Java/Spring Boot.

## 2. Ranh giới & Giao tiếp
- **Luật cờ chỉ ở Backend**: Mọi kiểm tra hợp lệ và trạng thái ván đấu chạy trên `python-chess` ở `backend/`.
- **`engine/` độc lập với `backend/`**: Không import `backend/` vào `engine/`. Giao tiếp qua interface thống nhất `get_move(fen: str, time_ms: int) -> str` (UCI).
- **Lọc nước đi hợp lệ**: Nếu model/engine trả về nước đi bất hợp lệ, hệ thống phải lọc lại qua `python-chess` để đảm bảo chỉ trả nước hợp lệ.

## 3. Phân chia phần AI tự viết
Để đảm bảo mục tiêu học tập và chứng minh năng lực AI, người dùng tự cài đặt:
- `engine/classical/`: `evaluate(board)`, `minimax`, `alpha-beta`, `move ordering`, `get_move`
- `engine/ml/`: `dataset.py`, `model.py`, `train.py`, `player.py`
- `engine/eval/`: cho các engine đấu nhau và tính Elo

## 4. Phiên bản Stockfish cố định & Dữ liệu
- **Trạng thái**: Đã chốt dùng trong Docker (`backend/Dockerfile`).
- **Phiên bản Stockfish**: `Stockfish 17` (`stockfish-ubuntu-x86-64-avx2` từ GitHub release chính thức `official-stockfish/Stockfish`, tag `sf_17`).
- **Dải `UCI_Elo` hỗ trợ**: `1320` – `3190` (khi bật `UCI_LimitStrength`).
- **Ngày chốt**: `2026-12-09`
- **Giấy phép Stockfish**: GPL v3 (Stockfish là binary ngoài, gọi qua tiến trình con `chess.engine`).
- **Nguồn dữ liệu Lichess (PGN)**: `TBD` (điền tháng/năm file PGN khi làm Giai đoạn 5).
- **Ghi chú**: Chỉ thay đổi phiên bản khi có yêu cầu rõ ràng và phải đo lại toàn bộ Elo từ đầu nếu đổi.

## 5. Stockfish và Docker
- Stockfish chạy TRONG container backend: tải bản cố định (theo phiên bản ở mục 4) trong `backend/Dockerfile`. Không dùng `apt install` trong Dockerfile vì không cố định được phiên bản.
- `STOCKFISH_PATH` là đường dẫn bên trong container (ví dụ `/usr/local/bin/stockfish`).
- Khi dev chạy backend ngoài Docker thì đặt đường dẫn trên máy trong `.env` riêng.
