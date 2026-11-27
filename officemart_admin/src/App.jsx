import { ConfigProvider } from 'antd';
import { Link, Navigate, Route, Routes } from 'react-router-dom';
import { ToastProvider } from './context/ToastContext';
import ProductFormPage from './pages/ProductFormPage';
import ProductListPage from './pages/ProductListPage';

const antTheme = {
    token: {
        colorPrimary: '#b91c1c',
        borderRadius: 6,
        fontFamily:
            "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif",
    },
};

export default function App() {
    return (
        <ConfigProvider theme={antTheme}>
            <ToastProvider>
                <div className="min-h-screen overflow-x-hidden bg-[#f5f6f8]">
                    <header className="flex h-12 items-center bg-[#b91c1c] px-4 md:px-6">
                        <Link
                            to="/products"
                            className="text-lg font-bold text-white no-underline"
                        >
                            OfficeMart Admin
                        </Link>
                    </header>

                    <main className="mx-auto max-w-[1100px] px-4 pb-8 pt-5 md:py-6">
                        <Routes>
                            <Route
                                path="/"
                                element={<Navigate to="/products" replace />}
                            />
                            <Route
                                path="/products"
                                element={<ProductListPage />}
                            />
                            <Route
                                path="/products/new"
                                element={<ProductFormPage />}
                            />
                            <Route
                                path="/products/:id/edit"
                                element={<ProductFormPage />}
                            />
                            <Route
                                path="*"
                                element={<Navigate to="/products" replace />}
                            />
                        </Routes>
                    </main>
                </div>
            </ToastProvider>
        </ConfigProvider>
    );
}
