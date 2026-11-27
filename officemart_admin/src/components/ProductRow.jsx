import { Button, Space, Tag } from 'antd';
import { useNavigate } from 'react-router-dom';
import { categoryNames } from '../data/sample';

const formatPrice = (price) => `${Number(price).toLocaleString('vi-VN')} ₫`;

export default function ProductRow({
    product,
    categoryMap = categoryNames,
    onEdit,
    onDelete,
}) {
    const navigate = useNavigate();
    const isActive = product.status === 'active';
    const isOutOfStock = product.stock === 0;
    const categoryLabel = categoryMap[product.category] || product.category;

    return (
        <tr
            data-testid="product-row"
            className="border-b border-gray-200 transition-colors last:border-b-0 hover:bg-gray-50"
        >
            <td
                data-label="Tên"
                className="product-name-cell px-4 py-3 text-sm text-gray-800"
            >
                {product.name}
            </td>
            <td
                data-label="SKU"
                className="whitespace-nowrap px-4 py-3 text-sm text-gray-700"
            >
                {product.sku}
            </td>
            <td
                data-label="Danh mục"
                className="px-4 py-3 text-sm text-gray-800"
            >
                {categoryLabel}
            </td>
            <td
                data-label="Giá"
                className="whitespace-nowrap px-4 py-3 text-sm text-gray-800"
            >
                {formatPrice(product.price)}
            </td>
            <td
                data-label="Tồn kho"
                className="px-4 py-3 text-sm text-gray-800"
            >
                {isOutOfStock ? (
                    <span className="font-semibold text-red-600">Hết hàng</span>
                ) : (
                    product.stock
                )}
            </td>
            <td data-label="Trạng thái" className="px-4 py-3 text-sm">
                <Tag
                    data-testid="product-status"
                    variant="filled"
                    className={`m-0 rounded-full border-0 px-2.5 py-0.5 text-xs font-semibold ${
                        isActive
                            ? 'bg-green-100 text-green-800'
                            : 'bg-gray-200 text-gray-600'
                    }`}
                >
                    {isActive ? 'Đang bán' : 'Ngừng bán'}
                </Tag>
            </td>
            <td data-label="Thao tác" className="px-4 py-3 text-sm">
                <Space size={8}>
                    <Button
                        size="small"
                        data-testid="edit-button"
                        className="h-7 rounded-md border-gray-300 px-3 text-[13px] font-medium text-gray-700 shadow-none"
                        onClick={() =>
                            onEdit
                                ? onEdit(product)
                                : navigate(`/products/${product.id}/edit`)
                        }
                    >
                        Sửa
                    </Button>
                    <Button
                        size="small"
                        danger
                        data-testid="delete-button"
                        className="h-7 rounded-md px-3 text-[13px] font-medium shadow-none"
                        onClick={() => onDelete && onDelete(product)}
                    >
                        Xoá
                    </Button>
                </Space>
            </td>
        </tr>
    );
}
