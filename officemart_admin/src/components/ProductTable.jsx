import ProductRow from './ProductRow';
import { categoryNames } from '../data/sample';

const ProductTable = ({
    products = [],
    categoryMap = categoryNames,
    onEdit,
    onDelete,
}) => {
    return (
        <div className="md:overflow-x-auto md:rounded-lg md:border md:border-gray-200 md:bg-white md:shadow-sm">
            <table className="product-table w-full border-collapse text-left">
                <thead className="bg-gray-50">
                    <tr className="border-b border-gray-200">
                        <th className="whitespace-nowrap px-4 py-3 text-[13px] font-semibold text-gray-700">
                            Tên
                        </th>
                        <th className="whitespace-nowrap px-4 py-3 text-[13px] font-semibold text-gray-700">
                            SKU
                        </th>
                        <th className="whitespace-nowrap px-4 py-3 text-[13px] font-semibold text-gray-700">
                            Danh mục
                        </th>
                        <th className="whitespace-nowrap px-4 py-3 text-[13px] font-semibold text-gray-700">
                            Giá
                        </th>
                        <th className="whitespace-nowrap px-4 py-3 text-[13px] font-semibold text-gray-700">
                            Tồn kho
                        </th>
                        <th className="whitespace-nowrap px-4 py-3 text-[13px] font-semibold text-gray-700">
                            Trạng thái
                        </th>
                        <th className="whitespace-nowrap px-4 py-3 text-[13px] font-semibold text-gray-700">
                            Thao tác
                        </th>
                    </tr>
                </thead>
                <tbody>
                    {products.map((product) => (
                        <ProductRow
                            key={product.id}
                            product={product}
                            categoryMap={categoryMap}
                            onEdit={onEdit}
                            onDelete={onDelete}
                        />
                    ))}
                </tbody>
            </table>
        </div>
    );
};

export default ProductTable;
