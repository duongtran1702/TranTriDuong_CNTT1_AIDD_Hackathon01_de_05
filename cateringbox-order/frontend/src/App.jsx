import { useEffect, useState } from "react";
import {
  changeOrderQuantity,
  confirmOrder,
  createOrder,
  deliverOrder,
  fetchDailyReport,
  fetchHealth,
  fetchMenuItems,
  fetchOrderDetail,
  fetchOrders,
} from "./api/ordersApi";

const INITIAL_FORM = {
  menuItemId: "1",
  companyName: "",
  deliveryDate: "2026-12-18",
  quantity: "10",
};

const STATUS_LABELS = {
  PENDING: "Chờ xác nhận",
  CONFIRMED: "Đã xác nhận",
  DELIVERED: "Đã giao",
  CANCELLED: "Đã huỷ",
};

const money = (value) => `${Number(value || 0).toLocaleString("vi-VN")} VND`;

export default function App() {
  const [today, setToday] = useState("...");
  const [menuItems, setMenuItems] = useState([]);
  const [orders, setOrders] = useState([]);
  const [form, setForm] = useState(INITIAL_FORM);
  const [filters, setFilters] = useState({ status: "", date: "" });
  const [banner, setBanner] = useState(null);
  const [qtyEdit, setQtyEdit] = useState({ orderId: null, newQuantity: "" });
  const [historyPanel, setHistoryPanel] = useState(null);
  const [deliverForm, setDeliverForm] = useState({ orderId: null, lateMinutes: "0" });
  const [reportDate, setReportDate] = useState("2026-12-15");
  const [report, setReport] = useState(null);

  async function refreshList(nextFilters = filters) {
    try {
      const [healthData, ordersData] = await Promise.all([fetchHealth(), fetchOrders(nextFilters)]);
      setToday(healthData.today);
      setOrders(ordersData.orders);
    } catch (err) {
      setBanner({ type: "err", text: err.message });
    }
  }

  useEffect(() => {
    refreshList();
    fetchMenuItems()
      .then((data) => setMenuItems(data.menuItems))
      .catch((err) => setBanner({ type: "err", text: err.message }));
  }, []);

  async function handleCreate(event) {
    event.preventDefault();
    try {
      const data = await createOrder({ ...form, menuItemId: Number(form.menuItemId), quantity: Number(form.quantity) });
      setBanner({ type: "ok", text: `Đã tạo đơn #${data.order.id}` });
      setForm(INITIAL_FORM);
      await refreshList();
    } catch (err) {
      setBanner({ type: "err", text: err.message });
    }
  }

  function changeFilter(field, value) {
    const next = { ...filters, [field]: value };
    setFilters(next);
    refreshList(next);
  }

  async function handleConfirm(orderId) {
    try {
      await confirmOrder(orderId);
      setBanner({ type: "ok", text: `Đã xác nhận đơn #${orderId}` });
      await refreshList();
    } catch (err) {
      setBanner({ type: "err", text: err.message });
    }
  }

  async function handleViewHistory(orderId) {
    try {
      const detail = await fetchOrderDetail(orderId);
      setHistoryPanel(detail);
    } catch (err) {
      setBanner({ type: "err", text: err.message });
    }
  }

  async function handleChangeQuantity(event) {
    event.preventDefault();
    if (!qtyEdit.orderId) return;
    try {
      const result = await changeOrderQuantity(qtyEdit.orderId, Number(qtyEdit.newQuantity));
      setBanner({
        type: "ok",
        text: `Đã tăng suất đơn #${qtyEdit.orderId} (phí lần này: ${money(result.fee)})`,
      });
      setHistoryPanel({ order: result.order, history: result.history });
      setQtyEdit({ orderId: null, newQuantity: "" });
      await refreshList();
    } catch (err) {
      setBanner({ type: "err", text: err.message });
    }
  }

  async function handleDeliverOrder(event) {
    event.preventDefault();
    if (!deliverForm.orderId) return;
    try {
      const result = await deliverOrder(deliverForm.orderId, deliverForm.lateMinutes);
      setBanner({
        type: "ok",
        text: `Đã giao đơn #${deliverForm.orderId} · Tổng thanh toán: ${money(result.order.totalAmount)}`,
      });
      setDeliverForm({ orderId: null, lateMinutes: "0" });
      await refreshList();
    } catch (err) {
      setBanner({ type: "err", text: err.message });
    }
  }

  async function handleFetchReport(event) {
    event.preventDefault();
    try {
      const data = await fetchDailyReport(reportDate);
      setReport(data);
    } catch (err) {
      setBanner({ type: "err", text: err.message });
    }
  }

  return (
    <div>
      <h1>CateringBox</h1>
      <div className="meta">Đặt suất ăn cho công ty · Ngày hệ thống: {today}</div>

      {banner && <div className={`banner ${banner.type}`}>{banner.text}</div>}

      <div className="card">
        <h3>Tạo đơn suất ăn</h3>
        <form className="form-grid" onSubmit={handleCreate}>
          <select value={form.menuItemId} onChange={(e) => setForm({ ...form, menuItemId: e.target.value })}>
            {menuItems.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name} ({money(item.unitPrice)}/suất, {item.dailyLimit} suất/ngày)
              </option>
            ))}
          </select>
          <input
            placeholder="Tên công ty"
            value={form.companyName}
            onChange={(e) => setForm({ ...form, companyName: e.target.value })}
          />
          <span />
          <label>
            Ngày giao <input type="date" value={form.deliveryDate} onChange={(e) => setForm({ ...form, deliveryDate: e.target.value })} />
          </label>
          <label>
            Số suất <input type="number" min="5" value={form.quantity} onChange={(e) => setForm({ ...form, quantity: e.target.value })} />
          </label>
          <button type="submit">Tạo đơn</button>
        </form>
      </div>

      <div className="card">
        <div className="filter-row">
          <select value={filters.status} onChange={(e) => changeFilter("status", e.target.value)}>
            <option value="">Tất cả trạng thái</option>
            {Object.entries(STATUS_LABELS).map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </select>
          <input
            type="date"
            aria-label="Lọc theo ngày giao"
            value={filters.date}
            onChange={(e) => changeFilter("date", e.target.value)}
          />
          {(filters.status || filters.date) && (
            <button
              type="button"
              className="secondary"
              onClick={() => {
                const cleared = { status: "", date: "" };
                setFilters(cleared);
                refreshList(cleared);
              }}
            >
              Xoá lọc
            </button>
          )}
        </div>
        <table>
          <thead>
            <tr>
              <th>ID</th><th>Món</th><th>Công ty</th><th>Ngày giao</th><th>Số suất</th><th>Tiền suất + tăng suất</th><th>Tổng thanh toán</th><th>Trạng thái</th><th>Hành động</th>
            </tr>
          </thead>
          <tbody>
            {orders.map((order) => (
              <tr key={order.id}>
                <td>{order.id}</td>
                <td>{order.menuItem?.name}</td>
                <td>{order.companyName}</td>
                <td>{order.deliveryDate}</td>
                <td>{order.quantity}</td>
                <td>{money(order.baseAmount + order.addedAmount)}</td>
                <td>{order.status === "DELIVERED" ? money(order.totalAmount) : "-"}</td>
                <td>{STATUS_LABELS[order.status] || order.status}</td>
                <td>
                  {order.status === "PENDING" && (
                    <button type="button" onClick={() => handleConfirm(order.id)}>Xác nhận</button>
                  )}
                  {(order.status === "PENDING" || order.status === "CONFIRMED") && (
                    <button
                      type="button"
                      className="secondary"
                      onClick={() => setQtyEdit({ orderId: order.id, newQuantity: String(order.quantity + 1) })}
                    >
                      Tăng suất
                    </button>
                  )}
                  {order.status === "CONFIRMED" && (
                    <button
                      type="button"
                      onClick={() => setDeliverForm({ orderId: order.id, lateMinutes: "0" })}
                    >
                      Giao đơn
                    </button>
                  )}
                  <button
                    type="button"
                    className="secondary"
                    onClick={() => handleViewHistory(order.id)}
                  >
                    Lịch sử
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {deliverForm.orderId && (
        <div className="card">
          <h3>Giao đơn #{deliverForm.orderId}</h3>
          <form className="filter-row" onSubmit={handleDeliverOrder}>
            <label>
              Số phút trễ{" "}
              <input
                type="number"
                min="0"
                aria-label="Số phút trễ"
                value={deliverForm.lateMinutes}
                onChange={(e) => setDeliverForm({ ...deliverForm, lateMinutes: e.target.value })}
              />
            </label>
            <button type="submit">Xác nhận giao</button>
            <button
              type="button"
              className="secondary"
              onClick={() => setDeliverForm({ orderId: null, lateMinutes: "0" })}
            >
              Đóng
            </button>
          </form>
        </div>
      )}

      {qtyEdit.orderId && (
        <div className="card">
          <h3>Tăng suất đơn #{qtyEdit.orderId}</h3>
          <form className="filter-row" onSubmit={handleChangeQuantity}>
            <input
              type="number"
              aria-label="Số suất mới"
              value={qtyEdit.newQuantity}
              onChange={(e) => setQtyEdit({ ...qtyEdit, newQuantity: e.target.value })}
            />
            <button type="submit">Lưu tăng suất</button>
            <button
              type="button"
              className="secondary"
              onClick={() => setQtyEdit({ orderId: null, newQuantity: "" })}
            >
              Đóng
            </button>
          </form>
        </div>
      )}

      {historyPanel && (
        <div className="card">
          <div className="filter-row">
            <strong>Lịch sử tăng suất đơn #{historyPanel.order.id} ({historyPanel.order.companyName})</strong>
            <button type="button" className="secondary" onClick={() => setHistoryPanel(null)}>Đóng</button>
          </div>
          {historyPanel.history.length === 0 ? (
            <div className="meta">Chưa có lần tăng suất nào.</div>
          ) : (
            <table>
              <thead>
                <tr>
                  <th>Ngày thực hiện</th><th>Số cũ</th><th>Số mới</th><th>Thêm</th><th>Phí tăng suất</th>
                </tr>
              </thead>
              <tbody>
                {historyPanel.history.map((item) => (
                  <tr key={item.id}>
                    <td>{item.createdAt}</td>
                    <td>{item.oldQuantity}</td>
                    <td>{item.newQuantity}</td>
                    <td>+{item.addedBoxes}</td>
                    <td>{money(item.fee)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      <div className="card">
        <h3>Báo cáo theo ngày giao</h3>
        <form className="filter-row" onSubmit={handleFetchReport}>
          <input
            type="date"
            aria-label="Ngày báo cáo"
            value={reportDate}
            onChange={(e) => setReportDate(e.target.value)}
          />
          <button type="submit">Xem báo cáo</button>
        </form>
        {report && (
          <table>
            <thead>
              <tr>
                <th>Ngày</th><th>Số đơn đã giao</th><th>Tổng suất đã giao</th><th>Tổng giới hạn/ngày</th><th>Tỷ lệ lấp đầy</th><th>Doanh thu</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>{report.date}</td>
                <td>{report.deliveredOrders}</td>
                <td>{report.deliveredBoxes}</td>
                <td>{report.totalDailyLimit}</td>
                <td>{report.fillRatePercent}%</td>
                <td>{money(report.revenue)}</td>
              </tr>
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
