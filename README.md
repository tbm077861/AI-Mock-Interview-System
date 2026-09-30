# Hệ thống phỏng vấn thử bằng AI (phongvan-ai)

Ứng dụng web giúp luyện phỏng vấn với AI: chọn vị trí/cấp độ/hình thức, AI đặt
câu hỏi, người dùng trả lời bằng **văn bản hoặc giọng nói**, AI chấm điểm theo
5 tiêu chí và nhận xét, sinh câu hỏi tiếp theo, cuối buổi tổng kết báo cáo.

## Công nghệ
- Backend: Node.js + Express + Prisma (MySQL) — cổng 4300
- Frontend: React + Vite + TailwindCSS — cổng 5173 (tự nhảy nếu bận)
- Giọng nói: Web Speech API của trình duyệt (không cần API key)
- Lớp AI pluggable: mặc định `mock`, cắm được OpenAI/Gemini/Claude qua `.env`
- Bộ chấm chính thức cho demo và thực nghiệm: OpenAI GPT (`gpt-4o-mini`)

## Yêu cầu
- Node.js 18+ và MySQL 8 đang chạy (mặc định user `root` / mật khẩu `root`).

## Cài đặt & chạy

### 1. Backend
```bash
cd backend
npm install
npx prisma migrate dev   # tạo database phongvan_ai + bảng
npm run dev              # chạy tại http://localhost:4300
```
Cấu hình trong `backend/.env` (xem `.env.example`):
```
DATABASE_URL="mysql://root:root@localhost:3306/phongvan_ai"
PORT=4300
AI_PROVIDER="mock"   # mock | openai | gemini | claude
AI_API_KEY=""        # dán key vào để bật LLM thật
AI_MODEL=""
```

### 2. Frontend
```bash
cd frontend
npm install
npm run dev             # mở URL Vite in ra (vd http://localhost:5173)
```
File `frontend/.env`: `VITE_API_BASE=http://localhost:4300/api`

## Bật AI thật (tùy chọn)
Trong `backend/.env`, đổi `AI_PROVIDER` thành `openai` / `gemini` / `claude` và
điền `AI_API_KEY`. Hệ thống tự gọi LLM thật; nếu gọi lỗi sẽ tự rớt về `mock`.

Cấu hình chính thức dùng trong khóa luận (demo và thực nghiệm độ đồng thuận):
```
AI_PROVIDER="openai"
AI_MODEL="gpt-4o-mini"
```

## Kiểm thử
Chạy với `AI_PROVIDER=mock` để kết quả tất định và không tốn phí API.
- API (cần backend đang chạy và đã seed admin): `cd backend` rồi
  `npm run test:api` (16), `npm run test:admin` (28), `npm run test:fixes` (12).
- Cơ chế dự phòng khi LLM lỗi (không cần backend): `npm run test:fallback` (6).
- E2E có assertion + chụp 15 màn hình: `cd frontend && npx playwright install chromium && npm run test:e2e`
  (Playwright tự khởi động backend mock và Vite; ảnh lưu ở `screenshots/`, báo cáo ở `e2e-report/`).
  Rate limit đăng ký là 20 lần/15 phút, chạy lặp nhiều lần thì khởi động lại backend.

## Thực nghiệm độ đồng thuận
Dữ liệu và script trong `backend/experiments`:
- `node phan_tich.mjs` tính lại Pearson, Spearman, MAE, QWK cho các lượt `gpt-4o-mini/` và `gemini/`.
- `node cham_diem.mjs --luot gpt-4o-mini --chi-mock` chấm lại phần mock ngoại tuyến.
- `python kiem_tra_doc_lap.py` tính lại độc lập bằng Python.

## Thang điểm
Kiến thức 30 · Tư duy & logic 20 · Giao tiếp 20 · Tự tin 15 · Tính thực tế 15
= 100 điểm.
