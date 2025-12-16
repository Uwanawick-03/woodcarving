import { useState, useEffect } from "react";
import { Search, Edit2, Trash2, Plus, Download, Eye, CheckCircle } from "lucide-react";
import { jsPDF } from "jspdf";
import { api } from "./services/apiClient";
import { messageBox } from "./MessageBoxProvider";

export default function PurchaseOrder() {
  const [availableItems, setAvailableItems] = useState([]);
  const [availableSuppliers, setAvailableSuppliers] = useState([]);

  useEffect(() => {
    const loadLookups = async () => {
      try {
        const [items, suppliers] = await Promise.all([
          api.get("/items"),
          api.get("/suppliers"),
        ]);
        setAvailableItems(items || []);
        setAvailableSuppliers(suppliers || []);
      } catch (err) {
        console.error("Failed to load items/suppliers for purchase orders", err);
      }
    };
    loadLookups();
  }, []);

  const statuses = ["Draft", "Placed", "Confirmed", "Received", "Cancelled"];

  const [orders, setOrders] = useState([]);

  useEffect(() => {
    const loadOrders = async () => {
      try {
        const data = await api.get("/purchase-orders");
        setOrders(data || []);
      } catch (err) {
        console.error("Failed to load purchase orders", err);
      }
    };
    loadOrders();
  }, []);

  const [searchTerm, setSearchTerm] = useState("");
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState({
    supplierId: '',
    orderDate: new Date().toISOString().split('T')[0],
    expectedDeliveryDate: '',
    status: 'Draft',
    items: [],
    notes: '',
  });

  const [currentItemForm, setCurrentItemForm] = useState({
    itemId: '',
    qty: 1,
    unitCost: '',
  });

  const resetForm = () => {
    setForm({
      supplierId: '',
      orderDate: new Date().toISOString().split('T')[0],
      expectedDeliveryDate: '',
      status: 'Draft',
      items: [],
      notes: '',
    });
    setCurrentItemForm({ itemId: '', qty: 1, unitCost: '' });
    setEditingId(null);
  };

  const addItemToForm = () => {
    if (!currentItemForm.itemId || !currentItemForm.qty || !currentItemForm.unitCost) {
      return alert('Please provide item, quantity and unit cost.');
    }
    const item = availableItems.find(i => String(i.id) === String(currentItemForm.itemId));
    if (!item) return;
    const newItem = {
      itemId: currentItemForm.itemId,
      itemName: item.name,
      qty: Number(currentItemForm.qty),
      unitCost: Number(currentItemForm.unitCost),
      total: Number(currentItemForm.qty) * Number(currentItemForm.unitCost),
    };
    setForm(prev => ({
      ...prev,
      items: [...prev.items, newItem],
    }));
    setCurrentItemForm({ itemId: '', qty: 1, unitCost: '' });
  };

  const removeItemFromForm = (idx) => {
    setForm(prev => ({
      ...prev,
      items: prev.items.filter((_, i) => i !== idx),
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.supplierId || form.items.length === 0) {
      return alert('Please select supplier and add at least one item.');
    }

    const totalAmount = form.items.reduce((s, it) => s + it.total, 0);
    const supplier = availableSuppliers.find((s) => String(s.id) === String(form.supplierId));

    const payload = {
      poNumber: editingId ? orders.find((o) => o.id === editingId)?.poNumber : null,
      supplierId: form.supplierId ? Number(form.supplierId) : null,
      supplierName: supplier?.name || "",
      items: form.items,
      orderDate: form.orderDate,
      expectedDeliveryDate: form.expectedDeliveryDate,
      status: form.status,
      totalAmount,
      notes: form.notes,
    };

    try {
      if (editingId) {
        const updated = await api.put(`/purchase-orders/${editingId}`, { ...payload, id: editingId });
        setOrders((prev) => prev.map((o) => (o.id === editingId ? updated : o)));
      } else {
        // generate a simple PO number on frontend if not provided
        payload.poNumber = `PO-2025-${String(orders.length + 1).padStart(3, "0")}`;
        const created = await api.post("/purchase-orders", payload);
        setOrders((prev) => [...prev, created]);
      }
      resetForm();
    } catch (err) {
      console.error("Failed to save purchase order", err);
      alert(err.message || "Unable to save purchase order");
    }
  };

  const handleEdit = (order) => {
    setEditingId(order.id);
    setForm({
      supplierId: order.supplierId,
      orderDate: order.orderDate,
      expectedDeliveryDate: order.expectedDeliveryDate,
      status: order.status,
      items: order.items,
      notes: order.notes,
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDelete = async (id) => {
    const confirmed = await messageBox.confirm({ title: "Delete Purchase Order", message: "Delete this PO? This cannot be undone." });
    if (!confirmed) return;
    try {
      await api.delete(`/purchase-orders/${id}`);
      setOrders((prev) => prev.filter((o) => o.id !== id));
    } catch (err) {
      console.error("Failed to delete purchase order", err);
      alert("Unable to delete purchase order");
    }
  };

  const handleStatusChange = async (id, newStatus) => {
    if (!id) return;
    const existing = orders.find((o) => o.id === id);
    if (!existing) return;
    const updatedOrder = { ...existing, status: newStatus };
    try {
      const saved = await api.put(`/purchase-orders/${id}`, updatedOrder);
      setOrders((prev) => prev.map((o) => (o.id === id ? saved : o)));
    } catch (err) {
      console.error("Failed to update PO status", err);
      alert("Unable to update purchase order status");
    }
  };

  const filtered = orders.filter(o =>
    o.poNumber.toLowerCase().includes(searchTerm.toLowerCase()) ||
    o.supplierName.toLowerCase().includes(searchTerm.toLowerCase()) ||
    o.status.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const formatCurrency = (val) => {
    if (!val) return 'Rs. 0';
    return `Rs. ${Number(val).toLocaleString('en-LK')}`;
  };

  const getStatusColor = (status) => {
    const colors = {
      'Draft': 'bg-gray-100 text-gray-800',
      'Placed': 'bg-blue-100 text-blue-800',
      'Confirmed': 'bg-yellow-100 text-yellow-800',
      'Received': 'bg-green-100 text-green-800',
      'Cancelled': 'bg-red-100 text-red-800',
    };
    return colors[status] || 'bg-gray-100 text-gray-800';
  };

  const exportPDF = (order) => {
    try {
      const doc = new jsPDF({ unit: 'pt', format: 'a4' });

      const pageWidth = doc.internal.pageSize.getWidth();
      const pageHeight = doc.internal.pageSize.getHeight();
      const margin = 40;
      const contentWidth = pageWidth - margin * 2;

      const today = new Date();
      const dateStamp = today.toISOString().slice(0, 10);
      const currency = (n) => `Rs. ${(Number(n) || 0).toFixed(2)}`;

      const items = order?.items || [];
      const totalAmount = Number(order?.totalAmount) || items.reduce((s, it) => s + (Number(it.total) || (Number(it.qty) || 0) * (Number(it.unitCost) || 0)), 0);

      const rowH = 22;
      const headerH = 26;
      const footerH = 36;
      const headerTop = 34;

      const tableCols = [
        { key: 'item', label: 'Item', w: 250, align: 'left' },
        { key: 'qty', label: 'Qty', w: 60, align: 'right' },
        { key: 'unit', label: 'Unit Cost (Rs.)', w: 110, align: 'right' },
        { key: 'total', label: 'Line Total (Rs.)', w: 120, align: 'right' },
      ];

      const totalDefinedWidth = tableCols.reduce((s, c) => s + c.w, 0);
      if (totalDefinedWidth !== contentWidth) {
        const delta = contentWidth - totalDefinedWidth;
        tableCols[0].w = Math.max(180, tableCols[0].w + delta);
      }

      const drawHeader = (pageNum) => {
        doc.setFillColor(17, 24, 39);
        doc.rect(0, 0, pageWidth, 64, 'F');

        doc.setTextColor(255, 255, 255);
        doc.setFontSize(16);
        doc.setFont('helvetica', 'bold');
        doc.text('WoodCarving Co.', margin, 28);

        doc.setFontSize(11);
        doc.setFont('helvetica', 'normal');
        doc.text('Purchase Order', margin, 46);

        doc.setTextColor(229, 231, 235);
        doc.setFontSize(9);
        doc.text(`Generated: ${today.toLocaleString()}`, pageWidth - margin, 28, { align: 'right' });
        doc.text(`Page ${pageNum}`, pageWidth - margin, 46, { align: 'right' });

        doc.setTextColor(17, 24, 39);
      };

      const drawFooter = () => {
        const y = pageHeight - 24;
        doc.setFontSize(8);
        doc.setTextColor(107, 114, 128);
        doc.text('Generated by WoodCarving Co. System', margin, y);
        doc.text('Confidential', pageWidth - margin, y, { align: 'right' });
        doc.setTextColor(17, 24, 39);
      };

      const drawMeta = (y) => {
        doc.setDrawColor(229, 231, 235);
        doc.setFillColor(248, 250, 252);
        doc.rect(margin, y, contentWidth, 86, 'F');
        doc.rect(margin, y, contentWidth, 86, 'S');

        doc.setTextColor(17, 24, 39);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(10);
        doc.text(`PO Number:`, margin + 12, y + 22);
        doc.text(`Supplier:`, margin + 12, y + 44);
        doc.text(`Status:`, margin + 12, y + 66);

        doc.setFont('helvetica', 'normal');
        doc.text(`${order?.poNumber || '-'}`, margin + 90, y + 22);
        doc.text(`${order?.supplierName || '-'}`, margin + 90, y + 44);
        doc.text(`${order?.status || '-'}`, margin + 90, y + 66);

        doc.setFont('helvetica', 'bold');
        doc.text(`Order Date:`, margin + contentWidth / 2 + 10, y + 22);
        doc.text(`Expected Delivery:`, margin + contentWidth / 2 + 10, y + 44);
        doc.text(`Report Date:`, margin + contentWidth / 2 + 10, y + 66);

        doc.setFont('helvetica', 'normal');
        doc.text(`${order?.orderDate || '-'}`, margin + contentWidth / 2 + 120, y + 22);
        doc.text(`${order?.expectedDeliveryDate || '-'}`, margin + contentWidth / 2 + 120, y + 44);
        doc.text(`${dateStamp}`, margin + contentWidth / 2 + 120, y + 66);

        return y + 98;
      };

      const drawTableHeader = (y) => {
        doc.setFillColor(243, 244, 246);
        doc.rect(margin, y, contentWidth, headerH, 'F');
        doc.setDrawColor(229, 231, 235);
        doc.rect(margin, y, contentWidth, headerH);

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(9);
        doc.setTextColor(17, 24, 39);

        let x = margin;
        tableCols.forEach((c) => {
          const tx = c.align === 'right' ? x + c.w - 8 : x + 8;
          doc.text(c.label, tx, y + 17, { align: c.align });
          x += c.w;
        });
        doc.setFont('helvetica', 'normal');
        return y + headerH;
      };

      const drawRow = (it, y, shaded) => {
        if (shaded) {
          doc.setFillColor(249, 250, 251);
          doc.rect(margin, y, contentWidth, rowH, 'F');
        }
        doc.setDrawColor(229, 231, 235);
        doc.line(margin, y + rowH, margin + contentWidth, y + rowH);

        const qty = Number(it?.qty) || 0;
        const unit = Number(it?.unitCost) || 0;
        const lineTotal = Number(it?.total) || qty * unit;

        const values = {
          item: it?.itemName || it?.name || '-',
          qty: String(qty),
          unit: currency(unit),
          total: currency(lineTotal),
        };

        doc.setFontSize(9);
        doc.setTextColor(17, 24, 39);

        let x = margin;
        tableCols.forEach((c) => {
          const padL = 8;
          const padR = 8;
          const maxW = c.w - padL - padR;
          const text = values[c.key];

          if (c.key === 'item') {
            const clipped = doc.splitTextToSize(String(text), maxW)[0] || '';
            doc.text(clipped, x + padL, y + 15);
          } else if (c.align === 'right') {
            doc.text(String(text), x + c.w - padR, y + 15, { align: 'right' });
          } else {
            const clipped = doc.splitTextToSize(String(text), maxW)[0] || '';
            doc.text(clipped, x + padL, y + 15);
          }
          x += c.w;
        });
      };

      const drawNotesAndTotal = (y) => {
        const maxY = pageHeight - margin - footerH;
        let cursorY = y;

        const notesText = String(order?.notes || '').trim();
        if (notesText) {
          const needed = 48;
          if (cursorY + needed > maxY) {
            drawFooter();
            doc.addPage();
            cursorY = headerTop + 48;
          }
          doc.setFont('helvetica', 'bold');
          doc.setFontSize(10);
          doc.setTextColor(17, 24, 39);
          doc.text('Notes', margin, cursorY + 12);
          doc.setFont('helvetica', 'normal');
          doc.setFontSize(9);
          doc.setTextColor(55, 65, 81);
          const split = doc.splitTextToSize(notesText, contentWidth);
          doc.text(split, margin, cursorY + 28);
          cursorY += 28 + split.length * 12;
          doc.setTextColor(17, 24, 39);
        }

        if (cursorY + 42 > maxY) {
          drawFooter();
          doc.addPage();
          cursorY = headerTop + 48;
        }

        doc.setFillColor(243, 244, 246);
        doc.rect(margin, cursorY + 8, contentWidth, 26, 'F');
        doc.setDrawColor(229, 231, 235);
        doc.rect(margin, cursorY + 8, contentWidth, 26, 'S');

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(10);
        doc.setTextColor(17, 24, 39);
        doc.text('Total Amount', margin + 8, cursorY + 26);
        doc.text(currency(totalAmount), margin + contentWidth - 8, cursorY + 26, { align: 'right' });

        return cursorY + 44;
      };

      let pageNum = 1;
      drawHeader(pageNum);
      let y = headerTop + 48;
      y = drawMeta(y);

      y = drawTableHeader(y);
      const startY = y;
      const maxY = pageHeight - margin - footerH;

      if (items.length === 0) {
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(10);
        doc.setTextColor(107, 114, 128);
        doc.text('No items in this purchase order.', margin, y + 18);
        y += 30;
        doc.setTextColor(17, 24, 39);
      } else {
        items.forEach((it, idx) => {
          if (y + rowH > maxY) {
            drawFooter();
            doc.addPage();
            pageNum += 1;
            drawHeader(pageNum);
            y = headerTop + 48;
            y = drawMeta(y);
            y = drawTableHeader(y);
          }
          drawRow(it, y, idx % 2 === 0);
          y += rowH;
        });
      }

      doc.setDrawColor(229, 231, 235);
      doc.rect(margin, startY - headerH, contentWidth, (y - (startY - headerH)), 'S');

      y = drawNotesAndTotal(y);
      drawFooter();

      doc.save(`${order?.poNumber || 'purchase_order'}_${dateStamp}.pdf`);
    } catch (err) {
      console.error('PDF export failed', err);
      alert('Failed to generate PDF.');
    }
  };

  return (
    <div className="p-8">
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-gray-800">Purchase Orders</h1>
        <p className="text-gray-600">Create and manage purchase orders from suppliers (all amounts in LKR)</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Form */}
        <div className="lg:col-span-1 bg-white rounded-lg shadow p-6">
          <h2 className="text-lg font-semibold mb-4">{editingId ? 'Edit PO' : 'Create PO'}</h2>
          <form onSubmit={handleSubmit} className="space-y-3">
            <div>
              <label className="block text-sm text-gray-700 mb-1">Supplier *</label>
              <select
                value={form.supplierId}
                onChange={e => setForm({ ...form, supplierId: e.target.value })}
                className="w-full px-3 py-2 border rounded"
              >
                <option value="">Select supplier</option>
                {availableSuppliers.map(s => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm text-gray-700 mb-1">Order Date</label>
              <input
                type="date"
                value={form.orderDate}
                onChange={e => setForm({ ...form, orderDate: e.target.value })}
                className="w-full px-3 py-2 border rounded"
              />
            </div>

            <div>
              <label className="block text-sm text-gray-700 mb-1">Expected Delivery</label>
              <input
                type="date"
                value={form.expectedDeliveryDate}
                onChange={e => setForm({ ...form, expectedDeliveryDate: e.target.value })}
                className="w-full px-3 py-2 border rounded"
              />
            </div>

            <div>
              <label className="block text-sm text-gray-700 mb-1">Status</label>
              <select
                value={form.status}
                onChange={e => setForm({ ...form, status: e.target.value })}
                className="w-full px-3 py-2 border rounded"
              >
                {statuses.map(s => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm text-gray-700 mb-1">Notes</label>
              <textarea
                value={form.notes}
                onChange={e => setForm({ ...form, notes: e.target.value })}
                rows={2}
                className="w-full px-3 py-2 border rounded"
              />
            </div>

            {/* Inline Item Addition */}
            <div className="bg-blue-50 p-3 rounded border border-blue-200">
              <h3 className="text-sm font-semibold mb-2">Add Item to PO</h3>
              <div className="space-y-2">
                <div>
                  <label className="block text-xs text-gray-700 mb-1">Item *</label>
                  <select
                    value={currentItemForm.itemId}
                    onChange={e => setCurrentItemForm({ ...currentItemForm, itemId: e.target.value })}
                    className="w-full px-3 py-2 border rounded text-sm"
                  >
                    <option value="">Select item</option>
                    {availableItems.map(it => (
                      <option key={it.id} value={it.id}>{it.name}</option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs text-gray-700 mb-1">Qty</label>
                    <input
                      type="number"
                      min="1"
                      value={currentItemForm.qty}
                      onChange={e => setCurrentItemForm({ ...currentItemForm, qty: e.target.value })}
                      className="w-full px-3 py-2 border rounded text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-gray-700 mb-1">Unit Cost (LKR)</label>
                    <input
                      type="number"
                      min="0"
                      value={currentItemForm.unitCost}
                      onChange={e => setCurrentItemForm({ ...currentItemForm, unitCost: e.target.value })}
                      className="w-full px-3 py-2 border rounded text-sm"
                    />
                  </div>
                </div>
                <button
                  type="button"
                  onClick={addItemToForm}
                  className="w-full px-2 py-2 bg-blue-600 text-white rounded text-sm hover:bg-blue-700"
                >
                  + Add Item
                </button>
              </div>
            </div>

            {/* Items List */}
            {form.items.length > 0 && (
              <div className="bg-gray-50 p-3 rounded border">
                <h3 className="text-sm font-semibold mb-2">Items in PO ({form.items.length})</h3>
                <div className="space-y-2 max-h-48 overflow-y-auto">
                  {form.items.map((it, idx) => (
                    <div key={idx} className="flex justify-between items-center text-xs bg-white p-2 rounded border">
                      <div>
                        <div className="font-semibold">{it.itemName}</div>
                        <div className="text-gray-600">Qty: {it.qty} × {formatCurrency(it.unitCost)} = {formatCurrency(it.total)}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeItemFromForm(idx)}
                        className="text-red-600 hover:text-red-800 font-bold"
                      >
                        ✕
                      </button>
                    </div>
                  ))}
                </div>
                <div className="mt-2 pt-2 border-t text-sm font-semibold">
                  Total: {formatCurrency(form.items.reduce((s, it) => s + it.total, 0))}
                </div>
              </div>
            )}

            <div className="flex gap-2 pt-2">
              <button
                type="submit"
                className="flex-1 bg-green-600 text-white px-4 py-2 rounded hover:bg-green-700"
              >
                {editingId ? 'Update' : 'Create'} PO
              </button>
              {editingId && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="flex-1 border px-4 py-2 rounded"
                >
                  Cancel
                </button>
              )}
            </div>
          </form>
        </div>

        {/* List */}
        <div className="lg:col-span-2">
          <div className="mb-4 relative">
            <Search className="absolute left-3 top-3 text-gray-400" size={18} />
            <input
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              placeholder="Search by PO number, supplier or status..."
              className="w-full pl-10 pr-3 py-2 border rounded"
            />
          </div>

          <div className="bg-white rounded-lg shadow overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-gray-100 text-left">
                  <th className="p-3">PO Number</th>
                  <th className="p-3">Supplier</th>
                  <th className="p-3">Order Date</th>
                  <th className="p-3">Expected Delivery</th>
                  <th className="p-3">Total Amount</th>
                  <th className="p-3">Status</th>
                  <th className="p-3">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map(order => (
                  <tr key={order.id} className="border-b hover:bg-gray-50">
                    <td className="p-3 font-semibold">{order.poNumber}</td>
                    <td className="p-3">{order.supplierName}</td>
                    <td className="p-3">{order.orderDate}</td>
                    <td className="p-3">{order.expectedDeliveryDate}</td>
                    <td className="p-3 font-semibold">{formatCurrency(order.totalAmount)}</td>
                    <td className="p-3">
                      <select
                        value={order.status}
                        onChange={e => handleStatusChange(order.id, e.target.value)}
                        className={`px-2 py-1 rounded text-xs font-semibold border-0 cursor-pointer ${getStatusColor(order.status)}`}
                      >
                        {statuses.map(s => (
                          <option key={s} value={s}>{s}</option>
                        ))}
                      </select>
                    </td>
                    <td className="p-3">
                      <div className="flex gap-2 flex-wrap">
                        <button
                          onClick={() => alert(`PO Details:\n${order.poNumber}\n\nItems:\n${order.items.map(it => `${it.itemName} × ${it.qty} = ${formatCurrency(it.total)}`).join('\n')}\n\nTotal: ${formatCurrency(order.totalAmount)}`)}
                          title="View Details"
                          className="px-2 py-1 bg-blue-100 rounded hover:bg-blue-200"
                        >
                          <Eye size={14} />
                        </button>
                        <button
                          onClick={() => exportPDF(order)}
                          title="Export as PDF"
                          className="px-2 py-1 bg-green-100 rounded hover:bg-green-200"
                        >
                          <Download size={14} />
                        </button>
                        {order.status !== 'Received' && order.status !== 'Cancelled' && (
                          <button
                            onClick={() => handleStatusChange(order.id, 'Received')}
                            title="Mark as Received"
                            className="px-2 py-1 bg-green-100 rounded hover:bg-green-200"
                          >
                            <CheckCircle size={14} />
                          </button>
                        )}
                        <button
                          onClick={() => handleEdit(order)}
                          className="px-2 py-1 bg-blue-100 rounded hover:bg-blue-200"
                        >
                          <Edit2 size={14} />
                        </button>
                        <button
                          onClick={() => handleDelete(order.id)}
                          className="px-2 py-1 bg-red-100 rounded hover:bg-red-200"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {filtered.length === 0 && (
                  <tr>
                    <td colSpan={7} className="p-6 text-center text-gray-500">
                      No purchase orders found
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <div className="mt-4 text-sm text-gray-600">
            Showing <span className="font-semibold">{filtered.length}</span> of <span className="font-semibold">{orders.length}</span> POs
          </div>
        </div>
      </div>
    </div>
  );
}
