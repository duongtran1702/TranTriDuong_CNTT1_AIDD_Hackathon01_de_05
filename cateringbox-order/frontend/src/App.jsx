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
      const data = await createOrder({
        ...form,
        menuItemId: Number(form.menuItemId),
        quantity: Number(form.quantity),
      });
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
      <header className="topbar">
        <div className="brand">
          <span className="brand-icon" aria-hidden="true">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2" />
              <path d="M7 2v20" />
              <path d="M21 15V2v0a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7" />
            </svg>
          </span>
          <div>
            <h1>CateringBox</h1>
            <p className="meta">Quản lý đặt &amp; giao suất ăn trưa cho doanh nghiệp</p>
          </div>
        </div>
        <div className="system-pill">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <rect x="3" y="4" width="18" height="18" rx="2" />
            <line x1="16" y1="2" x2="16" y2="6" />
            <line x1="8" y1="2" x2="8" y2="6" />
            <line x1="3" y1="10" x2="21" y2="10" />
          </svg>
          <span>Ngày hệ thống: {today}</span>
        </div>
      </header>

      {banner && (
        <div className={`banner ${banner.type}`} role="status">
          <span>{banner.text}</span>
          <button type="button" className="secondary sm" onClick={() => setBanner(null)}>
            Đóng
          </button>
        </div>
      )}

      <div className="top-grid">
        <section className="card">
          <h3>Tạo đơn suất ăn</h3>
          <form className="form-grid" onSubmit={handleCreate}>
            <div className="field field-full">
              <label htmlFor="create-menu-item">Món ăn</label>
              <select
                id="create-menu-item"
                name="menuItemId"
                value={form.menuItemId}
                onChange={(e) => setForm({ ...form, menuItemId: e.target.value })}
              >
                {menuItems.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name} ({money(item.unitPrice)}/suất · {item.dailyLimit} suất/ngày)
                  </option>
                ))}
              </select>
            </div>
            <div className="field field-full">
              <label htmlFor="create-company">Tên công ty</label>
              <input
                id="create-company"
                name="companyName"
                placeholder="VD: Cong ty An Phat"
                value={form.companyName}
                onChange={(e) => setForm({ ...form, companyName: e.target.value })}
              />
            </div>
            <div className="field">
              <label htmlFor="create-date">Ngày giao</label>
              <input
                id="create-date"
                name="deliveryDate"
                type="date"
                value={form.deliveryDate}
                onChange={(e) => setForm({ ...form, deliveryDate: e.target.value })}
              />
            </div>
            <div className="field">
              <label htmlFor="create-qty">Số suất</label>
              <input
                id="create-qty"
                name="quantity"
                type="number"
                min="5"
                value={form.quantity}
                onChange={(e) => setForm({ ...form, quantity: e.target.value })}
              />
            </div>
            <div className="field-full">
              <button type="submit">Tạo đơn</button>
            </div>
          </form>
        </section>

        <section className="card">
          <h3>Báo cáo theo ngày giao</h3>
          <form className="filter-row" onSubmit={handleFetchReport}>
            <label htmlFor="report-date" className="meta">
              Ngày
            </label>
            <input
              id="report-date"
              name="reportDate"
              type="date"
              aria-label="Ngày báo cáo"
              value={reportDate}
              onChange={(e) => setReportDate(e.target.value)}
            />
            <button type="submit" className="accent">
              Xem báo cáo
            </button>
          </form>
          {report ? (
            <div className="kpi-grid">
              <div className="kpi-box">
                <div className="kpi-label">Số đơn đã giao ({report.date})</div>
                <div className="kpi-value">{report.deliveredOrders}</div>
              </div>
              <div className="kpi-box">
                <div className="kpi-label">Tổng suất / Giới hạn ngày</div>
                <div className="kpi-value">
                  {report.deliveredBoxes} / {report.totalDailyLimit}
                </div>
              </div>
              <div className="kpi-box">
                <div className="kpi-label">Tỷ lệ lấp đầy</div>
                <div className="kpi-value">{report.fillRatePercent}%</div>
              </div>
              <div className="kpi-box">
                <div className="kpi-label">Doanh thu</div>
                <div className="kpi-value">{money(report.revenue)}</div>
              </div>
            </div>
          ) : (
            <p className="meta">Chọn ngày giao và nhấn &ldquo;Xem báo cáo&rdquo; để thống kê sản lượng &amp; doanh thu.</p>
          )}
        </section>
      </div>

      {qtyEdit.orderId && (
        <section className="card">
          <h3>Tăng suất đơn #{qtyEdit.orderId}</h3>
          <form className="filter-row" onSubmit={handleChangeQuantity}>
            <label htmlFor="new-quantity-input">Số suất mới</label>
            <input
              id="new-quantity-input"
              name="newQuantity"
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
        </section>
      )}

      {deliverForm.orderId && (
        <section className="card">
          <h3>Giao đơn #{deliverForm.orderId}</h3>
          <form className="filter-row" onSubmit={handleDeliverOrder}>
            <label htmlFor="late-minutes-input">Số phút trễ</label>
            <input
              id="late-minutes-input"
              name="lateMinutes"
              type="number"
              min="0"
              aria-label="Số phút trễ"
              value={deliverForm.lateMinutes}
              onChange={(e) => setDeliverForm({ ...deliverForm, lateMinutes: e.target.value })}
            />
            <button type="submit" className="accent">
              Xác nhận giao
            </button>
            <button
              type="button"
              className="secondary"
              onClick={() => setDeliverForm({ orderId: null, lateMinutes: "0" })}
            >
              Đóng
            </button>
          </form>
        </section>
      )}

      {historyPanel && (
        <section className="card">
          <div className="section-header">
            <h3>
              Lịch sử tăng suất đơn #{historyPanel.order.id} ({historyPanel.order.companyName})
            </h3>
            <button type="button" className="secondary sm" onClick={() => setHistoryPanel(null)}>
              Đóng
            </button>
          </div>
          {historyPanel.history.length === 0 ? (
            <div className="meta">Chưa có lần tăng suất nào.</div>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Ngày thực hiện</th>
                    <th>Số cũ</th>
                    <th>Số mới</th>
                    <th>Thêm</th>
                    <th>Phí tăng suất</th>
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
            </div>
          )}
        </section>
      )}

      <section className="card">
        <div className="section-header">
          <h3>Danh sách đơn đặt suất ăn ({orders.length})</h3>
          <div className="filter-row" style={{ marginBottom: 0 }}>
            <select
              id="filter-status"
              name="statusFilter"
              aria-label="Lọc theo trạng thái"
              value={filters.status}
              onChange={(e) => changeFilter("status", e.target.value)}
            >
              <option value="">Tất cả trạng thái</option>
              {Object.entries(STATUS_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
            <input
              id="filter-date"
              name="dateFilter"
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
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>ID</th>
                <th>Món</th>
                <th>Công ty</th>
                <th>Ngày giao</th>
                <th>Số suất</th>
                <th>Tiền suất + tăng suất</th>
                <th>Tổng thanh toán</th>
                <th>Trạng thái</th>
                <th>Hành động</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((order) => (
                <tr key={order.id}>
                  <td>#{order.id}</td>
                  <td>{order.menuItem?.name}</td>
                  <td>{order.companyName}</td>
                  <td>{order.deliveryDate}</td>
                  <td>{order.quantity}</td>
                  <td>{money(order.baseAmount + order.addedAmount)}</td>
                  <td>{order.status === "DELIVERED" ? money(order.totalAmount) : "-"}</td>
                  <td>
                    <span className={`status-badge status-${order.status}`}>
                      {STATUS_LABELS[order.status] || order.status}
                    </span>
                  </td>
                  <td>
                    <div className="actions-cell">
                      {order.status === "PENDING" && (
                        <button type="button" className="sm" onClick={() => handleConfirm(order.id)}>
                          Xác nhận
                        </button>
                      )}
                      {(order.status === "PENDING" || order.status === "CONFIRMED") && (
                        <button
                          type="button"
                          className="secondary sm"
                          onClick={() =>
                            setQtyEdit({ orderId: order.id, newQuantity: String(order.quantity + 1) })
                          }
                        >
                          Tăng suất
                        </button>
                      )}
                      {order.status === "CONFIRMED" && (
                        <button
                          type="button"
                          className="accent sm"
                          onClick={() => setDeliverForm({ orderId: order.id, lateMinutes: "0" })}
                        >
                          Giao đơn
                        </button>
                      )}
                      <button
                        type="button"
                        className="secondary sm"
                        onClick={() => handleViewHistory(order.id)}
                      >
                        Lịch sử
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
