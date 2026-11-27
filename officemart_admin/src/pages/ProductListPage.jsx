import { useEffect, useMemo, useState } from 'react';
import { Button, Empty, Spin } from 'antd';
import { useNavigate, useSearchParams } from 'react-router-dom';
import api from '../api/axiosClient';
import ConfirmDialog from '../components/ConfirmDialog';
import ProductTable from '../components/ProductTable';
import { useToast } from '../context/ToastContext';
import { categoryNames } from '../data/sample';
import useProductSearch from '../hooks/useProductSearch';

const fallbackCategories = Object.entries(categoryNames).map(([id, name]) => ({
    id,
    name,
}));

const LIMIT = 10;

function parsePage(rawPage) {
    const n = Number(rawPage);
    if (!Number.isInteger(n) || n < 1) return 1;
    return n;
}

export default function ProductListPage() {
    const navigate = useNavigate();
    const [searchParams, setSearchParams] = useSearchParams();
    const { showToast } = useToast();

    const urlQ = (searchParams.get('q') || '').trim();
    const urlCategory = searchParams.get('category') || '';
    const urlStatus = searchParams.get('status') || '';
    const urlPage = parsePage(searchParams.get('page'));

    const [searchTerm, setSearchTerm] = useState(urlQ);
    const [categories, setCategories] = useState([]);
    const [deleteTarget, setDeleteTarget] = useState(null);
    const [deleting, setDeleting] = useState(false);

    useEffect(() => {
        let active = true;
        api.get('/categories')
            .then((res) => {
                if (active && Array.isArray(res.data) && res.data.length > 0) {
                    setCategories(res.data);
                } else if (active) {
                    setCategories(fallbackCategories);
                }
            })
            .catch(() => {
                if (active) setCategories(fallbackCategories);
            });
        return () => {
            active = false;
        };
    }, []);

    useEffect(() => {
        setSearchTerm(urlQ);
    }, [urlQ]);

    const updateUrlParams = (updates, { replace = false } = {}) => {
        const next = new URLSearchParams(searchParams);
        Object.entries(updates).forEach(([key, val]) => {
            const str = val === undefined || val === null ? '' : String(val).trim();
            if (!str || (key === 'page' && str === '1')) {
                next.delete(key);
            } else {
                next.set(key, str);
            }
        });
        setSearchParams(next, { replace });
    };

    useEffect(() => {
        const trimmed = searchTerm.trim();
        if (trimmed === urlQ) return;
        const timer = setTimeout(() => {
            updateUrlParams({ q: trimmed, page: 1 });
        }, 400);
        return () => clearTimeout(timer);
    }, [searchTerm, urlQ]);

    const { data: products, total, loading, error, refetch } = useProductSearch({
        q: urlQ,
        category: urlCategory,
        status: urlStatus,
        page: urlPage,
        limit: LIMIT,
    });

    const totalPages = Math.max(1, Math.ceil(total / LIMIT));

    useEffect(() => {
        if (!loading && !error && total > 0 && urlPage > totalPages) {
            updateUrlParams({ page: totalPages }, { replace: true });
        }
    }, [loading, error, total, urlPage, totalPages]);

    const categoryMap = useMemo(() => {
        if (categories.length === 0) return categoryNames;
        return categories.reduce((acc, item) => {
            acc[item.id] = item.name;
            return acc;
        }, {});
    }, [categories]);

    const handleConfirmDelete = async () => {
        if (!deleteTarget || deleting) return;
        setDeleting(true);
        try {
            await api.delete(`/products/${deleteTarget.id}`);
            setDeleteTarget(null);
            showToast('Đã xoá sản phẩm');
            refetch();
        } catch (err) {
            showToast(err?.response?.data?.message || 'Xoá sản phẩm thất bại');
        } finally {
            setDeleting(false);
        }
    };

    return (
        <div>
            <div className="mb-4 flex items-center justify-between gap-3">
                <h1 className="m-0 text-[22px] font-bold text-gray-800 md:text-2xl">
                    Sản phẩm
                </h1>
                <Button
                    type="primary"
                    data-testid="add-button"
                    className="h-9 rounded-md px-4 font-medium shadow-none"
                    onClick={() => navigate('/products/new')}
                >
                    Thêm sản phẩm
                </Button>
            </div>

            <div className="mb-4 flex flex-col gap-3 rounded-lg border border-gray-200 bg-white p-3 shadow-sm md:flex-row md:items-center">
                <input
                    type="text"
                    data-testid="search-input"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder="Tìm theo tên hoặc SKU..."
                    aria-label="Tìm kiếm"
                    className="h-9 w-full rounded-md border border-gray-300 bg-white px-3 text-sm text-gray-800 outline-none transition focus:border-[#b91c1c] focus:ring-2 focus:ring-red-100 md:flex-1"
                />
                <div className="flex flex-col gap-3 sm:flex-row md:shrink-0">
                    <select
                        data-testid="category-filter"
                        aria-label="Danh mục"
                        value={urlCategory}
                        onChange={(e) =>
                            updateUrlParams({ category: e.target.value, page: 1 })
                        }
                        className="h-9 w-full rounded-md border border-gray-300 bg-white px-3 text-sm text-gray-800 outline-none transition focus:border-[#b91c1c] focus:ring-2 focus:ring-red-100 sm:w-44"
                    >
                        <option value="">Tất cả</option>
                        {categories.map((cat) => (
                            <option key={cat.id} value={cat.id}>
                                {cat.name}
                            </option>
                        ))}
                    </select>

                    <select
                        data-testid="status-filter"
                        aria-label="Trạng thái"
                        value={urlStatus}
                        onChange={(e) =>
                            updateUrlParams({ status: e.target.value, page: 1 })
                        }
                        className="h-9 w-full rounded-md border border-gray-300 bg-white px-3 text-sm text-gray-800 outline-none transition focus:border-[#b91c1c] focus:ring-2 focus:ring-red-100 sm:w-40"
                    >
                        <option value="">Tất cả</option>
                        <option value="active">Đang bán</option>
                        <option value="inactive">Ngừng bán</option>
                    </select>
                </div>
            </div>

            {loading && (
                <div
                    data-testid="loading"
                    className="flex flex-col items-center justify-center gap-2 rounded-lg border border-gray-200 bg-white py-12 text-sm text-gray-500 shadow-sm"
                >
                    <Spin />
                    <span>Đang tải danh sách sản phẩm...</span>
                </div>
            )}

            {!loading && error && (
                <div className="flex flex-col items-center justify-center gap-3 rounded-lg border border-red-200 bg-white p-8 text-center shadow-sm">
                    <p
                        data-testid="error-message"
                        className="m-0 text-sm font-medium text-red-600"
                    >
                        {error}
                    </p>
                    <Button
                        data-testid="retry-button"
                        type="primary"
                        className="shadow-none"
                        onClick={refetch}
                    >
                        Thử lại
                    </Button>
                </div>
            )}

            {!loading && !error && products.length === 0 && (
                <div
                    data-testid="empty-state"
                    className="rounded-lg border border-gray-200 bg-white py-10 shadow-sm"
                >
                    <Empty description="Không có sản phẩm nào" />
                </div>
            )}

            {!loading && !error && products.length > 0 && (
                <>
                    <ProductTable
                        products={products}
                        categoryMap={categoryMap}
                        onEdit={(product) =>
                            navigate(`/products/${product.id}/edit`)
                        }
                        onDelete={(product) => setDeleteTarget(product)}
                    />

                    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-gray-200 bg-white px-4 py-3 shadow-sm">
                        <span className="text-sm text-gray-600">
                            Tổng {total} sản phẩm
                        </span>
                        <div className="flex items-center gap-2">
                            <Button
                                size="small"
                                data-testid="page-prev"
                                className="h-7 px-3 shadow-none"
                                disabled={urlPage <= 1}
                                onClick={() =>
                                    updateUrlParams({ page: urlPage - 1 })
                                }
                            >
                                Trước
                            </Button>
                            <span
                                data-testid="page-current"
                                className="min-w-[52px] text-center text-sm font-medium text-gray-700"
                            >
                                {urlPage} / {totalPages}
                            </span>
                            <Button
                                size="small"
                                data-testid="page-next"
                                className="h-7 px-3 shadow-none"
                                disabled={urlPage >= totalPages}
                                onClick={() =>
                                    updateUrlParams({ page: urlPage + 1 })
                                }
                            >
                                Sau
                            </Button>
                        </div>
                    </div>
                </>
            )}

            <ConfirmDialog
                open={Boolean(deleteTarget)}
                message={
                    deleteTarget
                        ? `Bạn có chắc muốn xoá "${deleteTarget.name}"?`
                        : ''
                }
                loading={deleting}
                onCancel={() => setDeleteTarget(null)}
                onConfirm={handleConfirmDelete}
            />
        </div>
    );
}
