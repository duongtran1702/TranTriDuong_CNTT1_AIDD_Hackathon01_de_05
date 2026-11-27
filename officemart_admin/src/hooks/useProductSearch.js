import { useCallback, useEffect, useState } from 'react';
import axios from 'axios';
import api from '../api/axiosClient.js';

export default function useProductSearch({
    q = '',
    category = '',
    status = '',
    page = 1,
    limit = 10,
} = {}) {
    const [data, setData] = useState([]);
    const [total, setTotal] = useState(0);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [reloadTick, setReloadTick] = useState(0);

    const refetch = useCallback(() => {
        setReloadTick((prev) => prev + 1);
    }, []);

    useEffect(() => {
        const controller = new AbortController();
        let active = true;

        async function load() {
            setLoading(true);
            setError(null);

            const queryParams = { page, limit };
            const cleanQ = typeof q === 'string' ? q.trim() : '';
            if (cleanQ) queryParams.q = cleanQ;
            if (category) queryParams.category = category;
            if (status) queryParams.status = status;

            try {
                const res = await api.get('/products', {
                    params: queryParams,
                    signal: controller.signal,
                });
                if (!active || controller.signal.aborted) return;
                setData(res.data?.data || []);
                setTotal(Number(res.data?.total) || 0);
                setLoading(false);
            } catch (err) {
                if (
                    !active ||
                    controller.signal.aborted ||
                    axios.isCancel(err) ||
                    err?.name === 'CanceledError' ||
                    err?.code === 'ERR_CANCELED'
                ) {
                    return;
                }
                setError(
                    err?.response?.data?.message ||
                        err?.message ||
                        'Không thể tải danh sách sản phẩm',
                );
                setLoading(false);
            }
        }

        load();

        return () => {
            active = false;
            controller.abort();
        };
    }, [q, category, status, page, limit, reloadTick]);

    return { data, total, loading, error, refetch };
}
