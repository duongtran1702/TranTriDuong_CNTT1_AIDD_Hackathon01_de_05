import { Button } from 'antd';

export default function ConfirmDialog({
    open,
    title = 'Xác nhận xoá',
    message,
    loading = false,
    onCancel,
    onConfirm,
}) {
    if (!open) return null;

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
            <div
                data-testid="confirm-dialog"
                role="dialog"
                aria-modal="true"
                className="w-full max-w-sm rounded-xl border border-gray-200 bg-white p-5 shadow-xl"
            >
                <h2 className="m-0 mb-2 text-base font-semibold text-gray-900">
                    {title}
                </h2>
                <p className="m-0 mb-5 text-sm leading-relaxed text-gray-600">
                    {message}
                </p>
                <div className="flex justify-end gap-2">
                    <Button
                        data-testid="confirm-no"
                        className="shadow-none"
                        disabled={loading}
                        onClick={onCancel}
                    >
                        Huỷ
                    </Button>
                    <Button
                        data-testid="confirm-yes"
                        type="primary"
                        danger
                        className="shadow-none"
                        loading={loading}
                        onClick={onConfirm}
                    >
                        Xoá
                    </Button>
                </div>
            </div>
        </div>
    );
}
