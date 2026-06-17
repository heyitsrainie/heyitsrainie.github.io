// 使用 HashRouter 以兼容 GitHub Pages 的静态托管（避免子路径刷新 404）
import { HashRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from '@/components/ui/sonner';

import { routes } from './routes';

const App = () => {
  return (
    <Router>
      <div className="flex flex-col min-h-screen w-full">
        <main className="grow">
          <Routes>
            {routes.map((route, index) => (
              <Route
                key={index}
                path={route.path}
                element={route.element}
              />
            ))}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>
      </div>
      <Toaster />
    </Router>
  );
};

export default App;
