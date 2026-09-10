import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useAuth } from './context/AuthContext.jsx';
import Layout from './components/Layout.jsx';
import { Spinner } from './components/ui.jsx';
import Login from './pages/Login.jsx';
import Register from './pages/Register.jsx';
import Dashboard from './pages/Dashboard.jsx';
import NewInterview from './pages/NewInterview.jsx';
import InterviewRoom from './pages/InterviewRoom.jsx';
import History from './pages/History.jsx';
import SessionDetail from './pages/SessionDetail.jsx';
import Profile from './pages/Profile.jsx';
import Review from './pages/Review.jsx';
import CompareSessions from './pages/CompareSessions.jsx';
import AdminLayout from './pages/admin/AdminLayout.jsx';
import AdminStats from './pages/admin/AdminStats.jsx';
import AdminQuestions from './pages/admin/AdminQuestions.jsx';
import AdminUsers from './pages/admin/AdminUsers.jsx';

function Protected({ children }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <Spinner label="Đang kiểm tra phiên đăng nhập…" />;
  if (!user) return <Navigate to="/dang-nhap" state={{ from: location }} replace />;
  return <Layout>{children}</Layout>;
}

function AdminOnly({ children }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <Spinner label="Đang kiểm tra phiên đăng nhập…" />;
  if (!user) return <Navigate to="/dang-nhap" state={{ from: location }} replace />;
  if (user.role !== 'admin') return <Navigate to="/" replace />;
  return (
    <Layout>
      <AdminLayout>{children}</AdminLayout>
    </Layout>
  );
}

function GuestOnly({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <Spinner />;
  if (user) return <Navigate to="/" replace />;
  return children;
}

export default function App() {
  return (
    <Routes>
      <Route path="/dang-nhap" element={<GuestOnly><Login /></GuestOnly>} />
      <Route path="/dang-ky" element={<GuestOnly><Register /></GuestOnly>} />
      <Route path="/" element={<Protected><Dashboard /></Protected>} />
      <Route path="/phong-van/moi" element={<Protected><NewInterview /></Protected>} />
      <Route path="/phong-van/:id" element={<Protected><InterviewRoom /></Protected>} />
      <Route path="/lich-su" element={<Protected><History /></Protected>} />
      <Route path="/lich-su/so-sanh" element={<Protected><CompareSessions /></Protected>} />
      <Route path="/buoi/:id" element={<Protected><SessionDetail /></Protected>} />
      <Route path="/profile" element={<Protected><Profile /></Protected>} />
      <Route path="/review" element={<Protected><Review /></Protected>} />
      <Route path="/admin" element={<AdminOnly><AdminStats /></AdminOnly>} />
      <Route path="/admin/questions" element={<AdminOnly><AdminQuestions /></AdminOnly>} />
      <Route path="/admin/users" element={<AdminOnly><AdminUsers /></AdminOnly>} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
