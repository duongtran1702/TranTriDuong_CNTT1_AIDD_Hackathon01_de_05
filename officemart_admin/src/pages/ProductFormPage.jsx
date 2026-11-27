import { useEffect, useRef, useState } from 'react';
import { Button, Spin } from 'antd';
import { useNavigate, useParams } from 'react-router-dom';
import api from '../api/axiosClient';
import { useToast } from '../context/ToastContext';
import { categoryNames } from '../data/sample';

const fallbackCategories = Object.entries(categoryNames).map(([id, name]) => ({
    id,
    name,
}));

const SKU_REGEX = /^[A-Z]{3}-\d{4}$/;

const INITIAL_VALUES = {
    name: '',
    sku: '',
    category: '',
    price: '',
    stock: '',
    status: 'active',
};

function validateForm(values) {
    const errors = {};
    const trimmedName = values.name.trim();
    if (!trimmedName || trimmedName.length < 3 || trimmedName.length > 100) {
        errors.name = 'Tên sản phẩm phải từ 3 đến 100 ký tự';
    }

    if (!values.sku || !SKU_REGEX.test(values.sku)) {
        errors.sku = 'SKU phải đúng định dạng ABC-1234 (3 chữ in hoa, dấu -, 4 chữ số)';
    }

    if (!values.category) {
        errors.category = 'Vui lòng chọn danh mục';
    }

    const priceStr = String(values.price).trim();
    const priceNum = Number(priceStr);
    if (!priceStr || Number.isNaN(priceNum) || priceNum <= 0) {
        errors.price = 'Giá phải là số lớn hơn 0';
    }

    const stockStr = String(values.stock).trim();
    const stockNum = Number(stockStr);
    if (!stockStr || !Number.isInteger(stockNum) || stockNum < 0) {
        errors.stock = 'Tồn kho phải là số nguyên không âm';
    }

    return errors;
}

const inputClass = (hasError) =>
    `h-9 w-full rounded-md border bg-white px-3 text-sm text-gray-800 outline-none transition ${
        hasError
            ? 'border-red-500 focus:border-red-500 focus:ring-2 focus:ring-red-100'
            : 'border-gray-300 focus:border-[#b91c1c] focus:ring-2 focus:ring-red-100'
    }`;

export default function ProductFormPage() {
    const { id } = useParams();
    const isEdit = Boolean(id);
    const navigate = useNavigate();
    const { showToast } = useToast();

    const [values, setValues] = useState(INITIAL_VALUES);
    const [errors, setErrors] = useState({});
    const [categories, setCategories] = useState([]);
    const [loadingData, setLoadingData] = useState(isEdit);
    const [notFoundError, setNotFoundError] = useState('');
    const [submitError, setSubmitError] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const submittingRef = useRef(false);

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

        if (isEdit) {
            setLoadingData(true);
            setNotFoundError('');
            api.get(`/products/${id}`)
                .then((res) => {
                    if (!active) return;
                    const p = res.data;
                    setValues({
                        name: p.name ?? '',
                        sku: p.sku ?? '',
                        category: p.category ?? '',
                        price: p.price ?? '',
                        stock: p.stock ?? '',
                        status: p.status ?? 'active',
                    });
                })
                .catch((err) => {
                    if (!active) return;
                    if (err?.response?.status === 404) {
                        setNotFoundError('Không tìm thấy sản phẩm');
                    } else {
                        setNotFoundError(
                            err?.response?.data?.message ||
                                'Không thể tải thông tin sản phẩm',
                        );
                    }
                })
                .finally(() => {
                    if (active) setLoadingData(false);
                });
        }

        return () => {
            active = false;
        };
    }, [id, isEdit]);

    const handleChange = (field) => (e) => {
        const val = e.target.value;
        setValues((prev) => ({ ...prev, [field]: val }));
        if (errors[field]) {
            setErrors((prev) => {
                const next = { ...prev };
                delete next[field];
                return next;
            });
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (submittingRef.current) return;

        setSubmitError('');
        const validationErrors = validateForm(values);
        if (Object.keys(validationErrors).length > 0) {
            setErrors(validationErrors);
            return;
        }

        submittingRef.current = true;
        setSubmitting(true);

        const payload = {
            name: values.name.trim(),
            sku: values.sku,
            category: values.category,
            price: Number(values.price),
            stock: Number(values.stock),
            status: values.status || 'active',
        };

        try {
            if (isEdit) {
                await api.put(`/products/${id}`, payload);
                showToast('Đã cập nhật sản phẩm');
            } else {
                await api.post('/products', payload);
                showToast('Đã thêm sản phẩm');
            }
            navigate('/products');
        } catch (err) {
            const status = err?.response?.status;
            const resData = err?.response?.data;
            if (status === 409) {
                setErrors((prev) => ({
                    ...prev,
                    sku: resData?.message || 'SKU đã tồn tại',
                }));
            } else if (status === 404) {
                setNotFoundError('Không tìm thấy sản phẩm');
            } else if (status === 400 && resData?.field) {
                setErrors((prev) => ({
                    ...prev,
                    [resData.field]: resData.message,
                }));
            } else {
                setSubmitError(
                    resData?.message || err?.message || 'Lưu sản phẩm thất bại',
                );
            }
        } finally {
            submittingRef.current = false;
            setSubmitting(false);
        }
    };

    if (loadingData) {
        return (
            <div
                data-testid="loading"
                className="flex flex-col items-center justify-center gap-2 rounded-lg border border-gray-200 bg-white py-12 text-sm text-gray-500 shadow-sm"
            >
                <Spin />
                <span>Đang tải dữ liệu sản phẩm...</span>
            </div>
        );
    }

    if (notFoundError) {
        return (
            <div className="flex flex-col items-center justify-center gap-3 rounded-lg border border-red-200 bg-white p-8 text-center shadow-sm">
                <p
                    data-testid="error-message"
                    className="m-0 text-base font-medium text-red-600"
                >
                    {notFoundError}
                </p>
                <Button onClick={() => navigate('/products')}>
                    Quay lại danh sách
                </Button>
            </div>
        );
    }

    return (
        <div className="mx-auto max-w-xl">
            <div className="mb-4 flex items-center justify-between gap-3">
                <h1 className="m-0 text-[22px] font-bold text-gray-800 md:text-2xl">
                    {isEdit ? 'Sửa sản phẩm' : 'Thêm sản phẩm'}
                </h1>
                <Button className="shadow-none" onClick={() => navigate('/products')}>
                    Quay lại
                </Button>
            </div>

            <form
                data-testid="product-form"
                onSubmit={handleSubmit}
                noValidate
                className="space-y-4 rounded-lg border border-gray-200 bg-white p-5 shadow-sm sm:p-6"
            >
                {submitError && (
                    <div
                        data-testid="error-message"
                        className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-600"
                    >
                        {submitError}
                    </div>
                )}

                <div>
                    <label
                        htmlFor="name"
                        className="mb-1.5 block text-sm font-medium text-gray-700"
                    >
                        Tên sản phẩm <span className="text-red-500">*</span>
                    </label>
                    <input
                        id="name"
                        name="name"
                        type="text"
                        value={values.name}
                        onChange={handleChange('name')}
                        className={inputClass(Boolean(errors.name))}
                    />
                    {errors.name && (
                        <p
                            data-testid="field-error-name"
                            className="m-0 mt-1 text-xs text-red-600"
                        >
                            {errors.name}
                        </p>
                    )}
                </div>

                <div>
                    <label
                        htmlFor="sku"
                        className="mb-1.5 block text-sm font-medium text-gray-700"
                    >
                        SKU <span className="text-red-500">*</span>
                    </label>
                    <input
                        id="sku"
                        name="sku"
                        type="text"
                        placeholder="Ví dụ: KEY-0009"
                        value={values.sku}
                        onChange={handleChange('sku')}
                        className={inputClass(Boolean(errors.sku))}
                    />
                    {errors.sku && (
                        <p
                            data-testid="field-error-sku"
                            className="m-0 mt-1 text-xs text-red-600"
                        >
                            {errors.sku}
                        </p>
                    )}
                </div>

                <div>
                    <label
                        htmlFor="category"
                        className="mb-1.5 block text-sm font-medium text-gray-700"
                    >
                        Danh mục <span className="text-red-500">*</span>
                    </label>
                    <select
                        id="category"
                        name="category"
                        value={values.category}
                        onChange={handleChange('category')}
                        className={inputClass(Boolean(errors.category))}
                    >
                        <option value="">-- Chọn danh mục --</option>
                        {categories.map((cat) => (
                            <option key={cat.id} value={cat.id}>
                                {cat.name}
                            </option>
                        ))}
                    </select>
                    {errors.category && (
                        <p
                            data-testid="field-error-category"
                            className="m-0 mt-1 text-xs text-red-600"
                        >
                            {errors.category}
                        </p>
                    )}
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                        <label
                            htmlFor="price"
                            className="mb-1.5 block text-sm font-medium text-gray-700"
                        >
                            Giá <span className="text-red-500">*</span>
                        </label>
                        <input
                            id="price"
                            name="price"
                            type="number"
                            value={values.price}
                            onChange={handleChange('price')}
                            className={inputClass(Boolean(errors.price))}
                        />
                        {errors.price && (
                            <p
                                data-testid="field-error-price"
                                className="m-0 mt-1 text-xs text-red-600"
                            >
                                {errors.price}
                            </p>
                        )}
                    </div>

                    <div>
                        <label
                            htmlFor="stock"
                            className="mb-1.5 block text-sm font-medium text-gray-700"
                        >
                            Tồn kho <span className="text-red-500">*</span>
                        </label>
                        <input
                            id="stock"
                            name="stock"
                            type="number"
                            value={values.stock}
                            onChange={handleChange('stock')}
                            className={inputClass(Boolean(errors.stock))}
                        />
                        {errors.stock && (
                            <p
                                data-testid="field-error-stock"
                                className="m-0 mt-1 text-xs text-red-600"
                            >
                                {errors.stock}
                            </p>
                        )}
                    </div>
                </div>

                <div>
                    <label
                        htmlFor="status"
                        className="mb-1.5 block text-sm font-medium text-gray-700"
                    >
                        Trạng thái
                    </label>
                    <select
                        id="status"
                        name="status"
                        value={values.status}
                        onChange={handleChange('status')}
                        className={inputClass(false)}
                    >
                        <option value="active">Đang bán</option>
                        <option value="inactive">Ngừng bán</option>
                    </select>
                </div>

                <div className="flex justify-end gap-2 border-t border-gray-100 pt-4">
                    <Button
                        className="shadow-none"
                        disabled={submitting}
                        onClick={() => navigate('/products')}
                    >
                        Huỷ
                    </Button>
                    <Button
                        type="primary"
                        htmlType="submit"
                        data-testid="submit-button"
                        className="px-5 font-medium shadow-none"
                        disabled={submitting}
                        loading={submitting}
                    >
                        Lưu
                    </Button>
                </div>
            </form>
        </div>
    );
}
