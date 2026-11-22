import { BrandMark, Icon } from './ui.jsx';

const features = [
  {
    icon: 'chatDots',
    title: 'Câu hỏi sát thực tế',
    description: 'AI đặt câu hỏi theo đúng vị trí, cấp độ và hình thức bạn chọn.',
  },
  {
    icon: 'target',
    title: 'Chấm điểm 5 tiêu chí',
    description: 'Kiến thức, tư duy, giao tiếp, tự tin và tính thực tế cho từng câu trả lời.',
  },
  {
    icon: 'trendUp',
    title: 'Theo dõi tiến bộ',
    description: 'Biểu đồ điểm số qua từng buổi giúp bạn biết mình đang tốt lên ở đâu.',
  },
];

export default function AuthLayout({ children }) {
  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[5fr_7fr]">
      <aside className="hidden flex-col justify-between bg-brand-700 p-12 text-white lg:flex">
        <div className="flex items-center gap-3">
          <BrandMark className="h-10 w-10 bg-white/10" iconClassName="h-7 w-7" />
          <span className="font-display text-lg font-bold">Phỏng vấn thử bằng AI</span>
        </div>

        <div className="max-w-md">
          <h2 className="font-display text-3xl font-bold leading-snug">
            Luyện phỏng vấn như thật, tự tin khi vào phòng thật.
          </h2>
          <ul className="mt-10 space-y-6">
            {features.map((f) => (
              <li key={f.title} className="flex items-start gap-4">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-white/10">
                  <Icon name={f.icon} className="h-5 w-5" />
                </span>
                <div>
                  <p className="font-semibold">{f.title}</p>
                  <p className="mt-0.5 text-sm text-brand-100">{f.description}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>

        <p className="text-sm text-brand-200">Mỗi buổi luyện tập là một bước gần hơn tới lời mời nhận việc.</p>
      </aside>

      <main className="flex min-h-screen items-center justify-center px-4 py-10">
        <div className="w-full max-w-md">{children}</div>
      </main>
    </div>
  );
}
