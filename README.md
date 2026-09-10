# AI-Mock-Interview-System
LLM-based Intelligent Mock Interview System with Multi-criteria Rubric Scoring

Ứng dụng web giúp luyện phỏng vấn với AI: chọn vị trí/cấp độ/hình thức, AI đặt
câu hỏi, người dùng trả lời bằng **văn bản hoặc giọng nói**, AI chấm điểm theo
5 tiêu chí và nhận xét, sinh câu hỏi tiếp theo, cuối buổi tổng kết báo cáo.

## Công nghệ
- Backend: Node.js + Express + Prisma (MySQL) — cổng 4300
- Frontend: React + Vite + TailwindCSS — cổng 5173 (tự nhảy nếu bận)
- Giọng nói: Web Speech API của trình duyệt (không cần API key)
- Lớp AI pluggable: mặc định `mock`, cắm được OpenAI/Gemini/Claude qua `.env`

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

## Kiểm thử
- API: `cd backend && node src/tests/apiFlow.test.js` (cần backend đang chạy).
- Giao diện (E2E + screenshot): `cd frontend && node e2e/capture.mjs`
  (cần cả backend + frontend đang chạy; ảnh lưu ở `screenshots/`).

## Thang điểm
Kiến thức 30 · Tư duy & logic 20 · Giao tiếp 20 · Tự tin 15 · Tính thực tế 15
= 100 điểm.
