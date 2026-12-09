# AGENTS.md – Chess AI

## 1. Dự án
Web cờ vua đấu với MÁY (không chơi online 2 máy, không WebSocket).
Mục tiêu kép: (1) sản phẩm web demo chạy được; (2) người dùng TỰ HỌC và TỰ VIẾT phần AI
(minimax, mạng neural, đo Elo). Người dùng là sinh viên năm 2, fullstack intern, hướng tới AI engineer:
giải thích ngắn gọn, đúng trọng tâm, không làm hộ phần cần học.

## 2. Đọc gì khi bắt đầu phiên
1. File này. 2. docs/ROADMAP.md (tìm task). 3. docs/DECISIONS.md (quyết định đã chốt, không lật lại).
4. Chỉ đọc docs/ARCHITECTURE.md, API.md, CONVENTIONS.md khi task đụng tới. PROJECT.md để hiểu phạm vi.

## 3. Tech stack (cố định, đổi phải hỏi)
- Frontend: Next.js + TypeScript (strict), react-chessboard (2D), react-three-fiber + drei (3D, giai đoạn 4). npm.
- Backend: Python 3.12 + FastAPI + Pydantic + python-chess; pytest; ruff.
- Database: PostgreSQL + SQLAlchemy (từ giai đoạn 3).
- AI: Stockfish (binary ngoài, qua chess.engine), minimax tự viết, PyTorch + NumPy.
- Đóng gói: Docker Compose.
- CẤM: LLM chọn nước đi, WebSocket, Java/Spring Boot.

## 4. Ranh giới kiến trúc (không được vi phạm)
- Luật cờ CHỈ kiểm tra ở backend (python-chess). Frontend chỉ hiển thị và gửi nước đi.
- Backend KHÔNG chứa thuật toán chọn nước. Việc đó thuộc engine/.
- engine/ KHÔNG import từ backend/, KHÔNG truy cập DB, KHÔNG đọc .env (nhận cấu hình qua tham số).
- Mọi engine implement: get_move(fen: str, time_ms: int) -> str  (UCI, vd "e2e4", "e7e8q").
- Engine chỉ trả nước hợp lệ; nếu model đoán sai luật thì lọc lại bằng python-chess.
- Engine không được sửa board/thế cờ được truyền vào (làm việc trên bản sao).

## 5. Phân chia trách nhiệm (BẮT BUỘC)
- Agent viết: frontend, FastAPI, Docker, DB, test, wrapper Stockfish (engine/stockfish_engine.py),
  interface Engine (engine/base.py), hạ tầng, script phụ trợ.
- NGƯỜI DÙNG TỰ VIẾT (agent chỉ tạo skeleton có docstring, viết test, giải thích khái niệm, review; KHÔNG điền lời giải):
  - engine/classical/: evaluate(board), minimax, alpha-beta, move ordering, get_move
  - engine/ml/: dataset.py, model.py, train.py, player.py
  - engine/eval/: cho engine đấu nhau, tính Elo
- Khi người dùng bí: gợi ý từng bước nhỏ, đặt câu hỏi dẫn dắt, không đưa cả đáp án.
- Review code người dùng: chỉ ra lỗi + giải thích vì sao, để người dùng tự sửa.

## 6. Quy trình mỗi phiên
1. Chọn task đầu tiên chưa tick [ ] trong docs/ROADMAP.md.
2. Nêu kế hoạch ngắn (file tạo/sửa, tiêu chí xong theo ROADMAP), CHỜ người dùng đồng ý rồi mới code.
3. Mỗi lần chỉ MỘT task. Không làm trước task sau.
4. Xong: chạy test + lint (mục 9), đối chiếu "Tiêu chí xong" của task, tick [x], ghi quyết định mới
   vào docs/DECISIONS.md, đề xuất commit message (feat:/fix:/docs:/test:/chore:).
5. Không rõ thì HỎI, không tự đoán.
6. Báo cáo cuối task: đã làm gì, test nào chạy, điều gì chưa làm được, có lệch kế hoạch không.

## 7. Task do người dùng tự viết (NGƯỜI DÙNG TỰ VIẾT)
- Nếu task đầu tiên chưa tick là loại này: chỉ tạo skeleton + docstring + test theo ROADMAP,
  báo người dùng rồi DỪNG. Không tự điền lời giải. Không tự tick.
- Người dùng tự tick khi viết xong. Chỉ chuyển sang task khác khi người dùng bảo.
- Task kế tiếp không được phụ thuộc vào phần chưa viết (vd 2.3 phải chạy được chỉ với Stockfish).
- Engine chưa viết xong thì KHÔNG đăng ký vào registry và không hiện trong GET /api/engines.

## 8. Định nghĩa "xong"
Task chỉ xong khi: (a) mọi mục trong "Tiêu chí xong" đạt; (b) test mới + test cũ đều xanh;
(c) ruff/eslint/tsc không lỗi; (d) docs liên quan đã cập nhật; (e) không sửa file ngoài phạm vi task.

## 9. Lệnh
- Chạy tất cả:     docker compose up --build
- Backend (dev):   cd backend && uvicorn app.main:app --reload
- Frontend (dev):  cd frontend && npm run dev
- Test backend:    cd backend && pytest
- Test engine:     cd engine && pytest   (từ thư mục gốc repo: pytest engine/tests)
- Test frontend:   cd frontend && npm test
- Lint + format:   cd backend && ruff check . && ruff format .
                   cd frontend && npm run lint && npm run typecheck
- Biến môi trường: sao .env.example thành .env rồi điền.

## 10. Stockfish
- Vai trò: đối thủ (UCI_LimitStrength + UCI_Elo), thước đo Elo, nguồn gắn nhãn dữ liệu train.
- KHÔNG dùng làm engine thay cho phần người dùng tự viết.
- Chạy TRONG container backend; phiên bản cố định ở docs/DECISIONS.md mục 4. Không dùng apt install.
- Đường dẫn qua STOCKFISH_PATH (backend đọc .env rồi truyền vào engine).

## 11. Phải HỎI trước khi làm
Thêm/đổi thư viện; đổi docs/API.md; đổi cấu trúc thư mục; đổi phiên bản Stockfish; thêm đăng nhập;
thêm Alembic; dùng API key bên ngoài; xóa hoặc đổi tên file đã có.

## 12. Bảo mật
Không hardcode secret. Không commit .env, model đã train, file PGN lớn. Mọi cấu hình đọc từ .env ở backend.

## 13. Tài liệu
docs/PROJECT.md (phạm vi) · docs/ARCHITECTURE.md (kiến trúc) · docs/API.md (hợp đồng API) ·
docs/ROADMAP.md (task + tiêu chí xong) · docs/DECISIONS.md (quyết định) · docs/CONVENTIONS.md (quy ước)
