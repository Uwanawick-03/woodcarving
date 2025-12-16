import { useState, useEffect } from "react";
import { Search, Edit2, Trash2, Plus, Download, Eye } from "lucide-react";
import { jsPDF } from "jspdf";
import { api } from "./services/apiClient";
import { messageBox } from "./MessageBoxProvider";

export default function SalesOrder() {
  const [items, setItems] = useState([]);
  const [orders, setOrders] = useState([]);
  const [guides, setGuides] = useState([]);
  const [assistants, setAssistants] = useState([]);

  const [searchTerm, setSearchTerm] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [customers, setCustomers] = useState([]);
  const [customerQuery, setCustomerQuery] = useState('');
  const [showCustomerList, setShowCustomerList] = useState(false);
  const [guideQuery, setGuideQuery] = useState('');
  const [showGuideList, setShowGuideList] = useState(false);
  const [assistantQuery, setAssistantQuery] = useState('');
  const [showAssistantList, setShowAssistantList] = useState(false);
  const [form, setForm] = useState({
    customerName: "",
    customerId: "",
    guideId: "",
    salesAssistantId: "",
    orderDate: new Date().toISOString().split("T")[0],
    orderType: "Local",
    status: "Draft",
    items: [],
    notes: "",
  });

  const [currentItem, setCurrentItem] = useState({ itemId: "", qty: 1, unitPrice: "" });

  // Load items, customers, and existing orders from backend
  useEffect(() => {
    const loadAll = async () => {
      try {
        const [itemsRes, customersRes, ordersRes, guidesRes, assistantsRes] = await Promise.all([
          api.get("/items"),
          api.get("/customers"),
          api.get("/sales-orders"),
          api.get("/guides"),
          api.get("/assistants"),
        ]);
        setItems(itemsRes || []);
        setCustomers(customersRes || []);
        setOrders(ordersRes || []);
        setGuides(guidesRes || []);
        setAssistants(assistantsRes || []);
      } catch (err) {
        console.error("Failed to load data for sales orders", err);
      }
    };
    loadAll();
  }, []);

  const resetForm = () => {
    setForm({
      customerName: "",
      customerId: "",
      guideId: "",
      salesAssistantId: "",
      orderDate: new Date().toISOString().split("T")[0],
      orderType: "Local",
      status: "Draft",
      items: [],
      notes: "",
    });
    setGuideQuery('');
    setShowGuideList(false);
    setAssistantQuery('');
    setShowAssistantList(false);
    setCurrentItem({ itemId: "", qty: 1, unitPrice: "" });
    setEditingId(null);
  };

  const addItem = () => {
    if (!currentItem.itemId || !currentItem.qty) return alert("Select item and quantity");
    const it = items.find((s) => String(s.id) === String(currentItem.itemId));
    if (!it) return;
    const unitPrice = currentItem.unitPrice ? Number(currentItem.unitPrice) : it.price || it.cost || 0;
    const newItem = {
      itemId: it.id,
      itemName: it.name,
      qty: Number(currentItem.qty),
      unitPrice,
      total: Number(currentItem.qty) * unitPrice,
    };
    setForm((prev) => ({ ...prev, items: [...prev.items, newItem] }));
    setCurrentItem({ itemId: "", qty: 1, unitPrice: "" });
  };

  const removeItem = (idx) => setForm(prev => ({ ...prev, items: prev.items.filter((_, i) => i !== idx) }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.customerName || form.items.length === 0)
      return alert("Provide customer and at least one item");
    const totalAmount = form.items.reduce((s, it) => s + it.total, 0);

    const payload = {
      soNumber: editingId ? orders.find((o) => o.id === editingId)?.soNumber : null,
      customerId: form.customerId ? Number(form.customerId) : null,
      customerName: form.customerName,
      guideId: form.guideId ? Number(form.guideId) : null,
      salesAssistantId: form.salesAssistantId ? Number(form.salesAssistantId) : null,
      items: form.items,
      orderDate: form.orderDate,
      orderType: form.orderType || "Local",
      status: form.status,
      totalAmount,
      notes: form.notes,
    };

    try {
      if (editingId) {
        const updated = await api.put(`/sales-orders/${editingId}`, { ...payload, id: editingId });
        setOrders((prev) => prev.map((o) => (o.id === editingId ? updated : o)));
      } else {
        payload.soNumber = `SO-2025-${String(orders.length + 1).padStart(3, "0")}`;
        const created = await api.post("/sales-orders", payload);
        setOrders((prev) => [...prev, created]);
      }
      resetForm();
    } catch (err) {
      console.error("Failed to save sales order", err);
      alert(err.message || "Unable to save sales order");
    }
  };

  const handleEdit = (so) => {
    setEditingId(so.id);
    setForm({
      customerName: so.customerName,
      customerId: so.customerId || "",
      guideId: so.guideId || "",
      salesAssistantId: so.salesAssistantId || "",
      orderDate: so.orderDate,
      orderType: so.orderType || "Local",
      status: so.status,
      items: so.items,
      notes: so.notes,
    });
    setGuideQuery('');
    setShowGuideList(false);
    setAssistantQuery('');
    setShowAssistantList(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleDelete = async (id) => {
    const confirmed = await messageBox.confirm({ title: "Delete Sales Order", message: "Delete this sales order?" });
    if (!confirmed) return;
    try {
      await api.delete(`/sales-orders/${id}`);
      setOrders((prev) => prev.filter((o) => o.id !== id));
    } catch (err) {
      console.error("Failed to delete sales order", err);
      alert("Unable to delete sales order");
    }
  };

  const filtered = orders.filter((o) =>
    (o.soNumber || "").toLowerCase().includes(searchTerm.toLowerCase()) ||
    (o.customerName || "").toLowerCase().includes(searchTerm.toLowerCase()) ||
    (o.status || "").toLowerCase().includes(searchTerm.toLowerCase())
  );

  const filteredCustomers = customers.filter((c) =>
    c.name.toLowerCase().includes(customerQuery.toLowerCase()) ||
    (c.email || "").toLowerCase().includes(customerQuery.toLowerCase())
  );

  const filteredGuides = guides.filter((g) =>
    (g.name || "").toLowerCase().includes(guideQuery.toLowerCase()) ||
    (g.email || "").toLowerCase().includes(guideQuery.toLowerCase())
  );

  const filteredAssistants = assistants.filter((a) =>
    (a.name || '').toLowerCase().includes(assistantQuery.toLowerCase()) ||
    (a.email || '').toLowerCase().includes(assistantQuery.toLowerCase())
  );

  const selectedGuide = guides.find((g) => String(g.id) === String(form.guideId));
  const selectedAssistant = assistants.find((a) => String(a.id) === String(form.salesAssistantId));
  const currentTotal = form.items.reduce((s, it) => s + it.total, 0);
  const commissionRate = Number(selectedGuide?.commissionRate || 0);
  const commissionAmount = (currentTotal * commissionRate) / 100;

  const formatCurrency = (v) => (v ? `Rs. ${Number(v).toLocaleString("en-LK")}` : "Rs. 0");

  const exportPDF = (so) => {
    try {
      const doc = new jsPDF({ unit: 'pt', format: 'a4' });

      const soGuide = guides.find((g) => String(g.id) === String(so?.guideId));

      const pageWidth = doc.internal.pageSize.getWidth();
      const pageHeight = doc.internal.pageSize.getHeight();
      const margin = 40;
      const contentWidth = pageWidth - margin * 2;

      const today = new Date();
      const dateStamp = today.toISOString().slice(0, 10);
      const currency = (n) => `Rs. ${(Number(n) || 0).toFixed(2)}`;

      const items = so?.items || [];
      const totalAmount = Number(so?.totalAmount) || items.reduce((s, it) => s + (Number(it?.total) || ((Number(it?.qty) || 0) * (Number(it?.unitPrice) || 0))), 0);

      const rowH = 22;
      const headerH = 26;
      const footerH = 36;
      const headerTop = 34;

      const tableCols = [
        { key: 'item', label: 'Item', w: 250, align: 'left' },
        { key: 'qty', label: 'Qty', w: 60, align: 'right' },
        { key: 'unit', label: 'Unit Price (Rs.)', w: 110, align: 'right' },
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
        doc.text('Sales Order', margin, 46);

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
        doc.rect(margin, y, contentWidth, 108, 'F');
        doc.rect(margin, y, contentWidth, 108, 'S');

        doc.setTextColor(17, 24, 39);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(10);
        doc.text('SO Number:', margin + 12, y + 22);
        doc.text('Customer:', margin + 12, y + 44);
        doc.text('Guide:', margin + 12, y + 66);
        doc.text('Status:', margin + 12, y + 88);

        doc.setFont('helvetica', 'normal');
        doc.text(`${so?.soNumber || '-'}`, margin + 90, y + 22);
        doc.text(`${so?.customerName || '-'}`, margin + 90, y + 44);
        doc.text(`${soGuide?.name || '—'}`, margin + 90, y + 66);
        doc.text(`${so?.status || '-'}`, margin + 90, y + 88);

        doc.setFont('helvetica', 'bold');
        doc.text('Order Date:', margin + contentWidth / 2 + 10, y + 22);
        doc.text('Order Type:', margin + contentWidth / 2 + 10, y + 44);
        doc.text('Report Date:', margin + contentWidth / 2 + 10, y + 66);

        doc.setFont('helvetica', 'normal');
        doc.text(`${so?.orderDate || '-'}`, margin + contentWidth / 2 + 100, y + 22);
        doc.text(`${so?.orderType || '-'}`, margin + contentWidth / 2 + 100, y + 44);
        doc.text(`${dateStamp}`, margin + contentWidth / 2 + 100, y + 66);

        return y + 120;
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
        const unit = Number(it?.unitPrice) || 0;
        const lineTotal = Number(it?.total) || qty * unit;

        const values = {
          item: it?.itemName || '-',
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

        const notesText = String(so?.notes || '').trim();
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
        doc.text('No items in this Sales Order.', margin, y + 18);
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

      doc.save(`${so?.soNumber || 'sales_order'}_${dateStamp}.pdf`);
    } catch (err) {
      console.error('Failed to export SO PDF', err);
      alert('Failed to generate PDF');
    }
  };

  return (
    <div className="p-8">
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-gray-800">Sales Orders</h1>
        <p className="text-gray-600">Create and manage sales orders (customer-facing orders).</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-1 bg-white rounded-lg shadow p-6">
          <h2 className="text-lg font-semibold mb-4">{editingId ? 'Edit Sales Order' : 'Create Sales Order'}</h2>
          <form onSubmit={handleSubmit} className="space-y-3">
            <div className="relative">
              <label className="block text-sm text-gray-700 mb-1">Customer *</label>
              {form.customerId ? (
                <div className="flex items-center gap-2">
                  <div className="px-3 py-2 border rounded bg-gray-50 flex-1">{form.customerName}</div>
                  <button type="button" onClick={() => { setForm({ ...form, customerId: '', customerName: '' }); setCustomerQuery(''); }} className="px-3 py-2 border rounded text-sm">Clear</button>
                </div>
              ) : (
                <>
                  <input
                    value={customerQuery}
                    onChange={e => { setCustomerQuery(e.target.value); setShowCustomerList(true); }}
                    onFocus={() => setShowCustomerList(true)}
                    placeholder="Search customers..."
                    className="w-full px-3 py-2 border rounded"
                  />
                  {showCustomerList && (
                    <div className="absolute left-0 right-0 bg-white border rounded mt-1 max-h-48 overflow-y-auto z-50">
                      {filteredCustomers.length === 0 ? (
                        <div className="p-2 text-sm text-gray-500">No customers</div>
                      ) : (
                        filteredCustomers.map(c => (
                          <div key={c.id} onMouseDown={() => {
                            setForm({ ...form, customerId: c.id, customerName: c.name });
                            setCustomerQuery('');
                            setShowCustomerList(false);
                          }} className="px-3 py-2 hover:bg-gray-100 cursor-pointer text-sm">
                            <div className="font-medium">{c.name}</div>
                            <div className="text-xs text-gray-500">{c.email}</div>
                          </div>
                        ))
                      )}
                    </div>
                  )}
                </>
              )}
            </div>

            <div className="relative">
              <label className="block text-sm text-gray-700 mb-1">Guide</label>
              {form.guideId ? (
                <div className="flex items-center gap-2">
                  <div className="px-3 py-2 border rounded bg-gray-50 flex-1">
                    {selectedGuide ? `${selectedGuide.name} (${selectedGuide.commissionRate || 0}%)` : `Guide #${form.guideId}`}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setForm({ ...form, guideId: "" });
                      setGuideQuery("");
                      setShowGuideList(false);
                    }}
                    className="px-3 py-2 border rounded text-sm"
                  >
                    Clear
                  </button>
                </div>
              ) : (
                <>
                  <input
                    value={guideQuery}
                    onChange={(e) => {
                      setGuideQuery(e.target.value);
                      setShowGuideList(true);
                    }}
                    onFocus={() => setShowGuideList(true)}
                    placeholder="Search guides..."
                    className="w-full px-3 py-2 border rounded"
                  />
                  {showGuideList && (
                    <div className="absolute left-0 right-0 bg-white border rounded mt-1 max-h-48 overflow-y-auto z-50">
                      {filteredGuides.length === 0 ? (
                        <div className="p-2 text-sm text-gray-500">No guides</div>
                      ) : (
                        filteredGuides.map((g) => (
                          <div
                            key={g.id}
                            onMouseDown={() => {
                              setForm({ ...form, guideId: g.id });
                              setGuideQuery("");
                              setShowGuideList(false);
                            }}
                            className="px-3 py-2 hover:bg-gray-100 cursor-pointer text-sm"
                          >
                            <div className="font-medium">{g.name}</div>
                            <div className="text-xs text-gray-500">{g.email} • {Number(g.commissionRate || 0)}%</div>
                          </div>
                        ))
                      )}
                    </div>
                  )}
                </>
              )}
              {form.guideId && (
                <div className="mt-1 text-xs text-gray-500">
                  Estimated commission: <span className="font-semibold">{formatCurrency(commissionAmount)}</span>
                </div>
              )}
            </div>

            <div className="relative">
              <label className="block text-sm text-gray-700 mb-1">Sales Assistant</label>
              {form.salesAssistantId ? (
                <div className="flex items-center gap-2">
                  <div className="px-3 py-2 border rounded bg-gray-50 flex-1">
                    {selectedAssistant ? selectedAssistant.name : `Assistant #${form.salesAssistantId}`}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setForm({ ...form, salesAssistantId: "" });
                      setAssistantQuery("");
                      setShowAssistantList(false);
                    }}
                    className="px-3 py-2 border rounded text-sm"
                  >
                    Clear
                  </button>
                </div>
              ) : (
                <>
                  <input
                    value={assistantQuery}
                    onChange={(e) => {
                      setAssistantQuery(e.target.value);
                      setShowAssistantList(true);
                    }}
                    onFocus={() => setShowAssistantList(true)}
                    placeholder="Search sales assistants..."
                    className="w-full px-3 py-2 border rounded"
                  />
                  {showAssistantList && (
                    <div className="absolute left-0 right-0 bg-white border rounded mt-1 max-h-48 overflow-y-auto z-50">
                      {filteredAssistants.length === 0 ? (
                        <div className="p-2 text-sm text-gray-500">No sales assistants</div>
                      ) : (
                        filteredAssistants.map((a) => (
                          <div
                            key={a.id}
                            onMouseDown={() => {
                              setForm({ ...form, salesAssistantId: a.id });
                              setAssistantQuery("");
                              setShowAssistantList(false);
                            }}
                            className="px-3 py-2 hover:bg-gray-100 cursor-pointer text-sm"
                          >
                            <div className="font-medium">{a.name}</div>
                            <div className="text-xs text-gray-500">{a.email}</div>
                          </div>
                        ))
                      )}
                    </div>
                  )}
                </>
              )}
            </div>
            <div>
              <label className="block text-sm text-gray-700 mb-1">Order Date</label>
              <input type="date" value={form.orderDate} onChange={e => setForm({ ...form, orderDate: e.target.value })} className="w-full px-3 py-2 border rounded" />
            </div>
            <div>
              <label className="block text-sm text-gray-700 mb-1">Order Type</label>
              <select value={form.orderType} onChange={e => setForm({ ...form, orderType: e.target.value })} className="w-full px-3 py-2 border rounded">
                <option>Company</option>
                <option>Local</option>
              </select>
            </div>
            <div>
              <label className="block text-sm text-gray-700 mb-1">Status</label>
              <select value={form.status} onChange={e => setForm({ ...form, status: e.target.value })} className="w-full px-3 py-2 border rounded">
                <option>Draft</option>
                <option>Confirmed</option>
                <option>Completed</option>
                <option>Cancelled</option>
              </select>
            </div>

            <div className="bg-blue-50 p-3 rounded border border-blue-200">
              <h3 className="text-sm font-semibold mb-2">Add Item</h3>
              <div className="space-y-2">
                <div>
                  <label className="block text-xs text-gray-700 mb-1">Item</label>
                  <select value={currentItem.itemId} onChange={e => setCurrentItem({ ...currentItem, itemId: e.target.value })} className="w-full px-3 py-2 border rounded text-sm">
                    <option value="">Select item</option>
                    {items.map((it) => (
                      <option key={it.id} value={it.id}>
                        {it.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs text-gray-700 mb-1">Qty</label>
                    <input type="number" min="1" value={currentItem.qty} onChange={e => setCurrentItem({ ...currentItem, qty: e.target.value })} className="w-full px-3 py-2 border rounded text-sm" />
                  </div>
                  <div>
                    <label className="block text-xs text-gray-700 mb-1">Unit Price (LKR)</label>
                    <input type="number" min="0" value={currentItem.unitPrice} onChange={e => setCurrentItem({ ...currentItem, unitPrice: e.target.value })} className="w-full px-3 py-2 border rounded text-sm" />
                  </div>
                </div>
                <button type="button" onClick={addItem} className="w-full px-2 py-2 bg-blue-600 text-white rounded text-sm hover:bg-blue-700">+ Add Item</button>
              </div>
            </div>

            {form.items.length > 0 && (
              <div className="bg-gray-50 p-3 rounded border">
                <h3 className="text-sm font-semibold mb-2">Items ({form.items.length})</h3>
                <div className="space-y-2 max-h-48 overflow-y-auto">
                  {form.items.map((it, idx) => (
                    <div key={idx} className="flex justify-between items-center text-xs bg-white p-2 rounded border">
                      <div>
                        <div className="font-semibold">{it.itemName}</div>
                        <div className="text-gray-600">Qty: {it.qty} × {formatCurrency(it.unitPrice)} = {formatCurrency(it.total)}</div>
                      </div>
                      <button type="button" onClick={() => removeItem(idx)} className="text-red-600 hover:text-red-800 font-bold">✕</button>
                    </div>
                  ))}
                </div>
                <div className="mt-2 pt-2 border-t text-sm font-semibold">Total: {formatCurrency(form.items.reduce((s, it) => s + it.total, 0))}</div>
              </div>
            )}

            <div>
              <label className="block text-sm text-gray-700 mb-1">Notes</label>
              <textarea value={form.notes} onChange={e => setForm({ ...form, notes: e.target.value })} rows={2} className="w-full px-3 py-2 border rounded" />
            </div>

            <div className="flex gap-2 pt-2">
              <button type="submit" className="flex-1 bg-green-600 text-white px-4 py-2 rounded hover:bg-green-700">{editingId ? 'Update' : 'Create'} SO</button>
              {editingId && <button type="button" onClick={resetForm} className="flex-1 border px-4 py-2 rounded">Cancel</button>}
            </div>
          </form>
        </div>

        <div className="lg:col-span-2">
          <div className="mb-4 relative">
            <Search className="absolute left-3 top-3 text-gray-400" size={18} />
            <input value={searchTerm} onChange={e => setSearchTerm(e.target.value)} placeholder="Search by SO number, customer or status..." className="w-full pl-10 pr-3 py-2 border rounded" />
          </div>

          <div className="bg-white rounded-lg shadow overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-gray-100 text-left">
                  <th className="p-3">SO #</th>
                  <th className="p-3">Customer</th>
                  <th className="p-3">Guide</th>
                  <th className="p-3">Order Date</th>
                  <th className="p-3">Total</th>
                  <th className="p-3">Status</th>
                  <th className="p-3">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map(so => (
                  <tr key={so.id} className="border-b hover:bg-gray-50">
                    <td className="p-3 font-semibold">{so.soNumber}</td>
                    <td className="p-3">{so.customerName}</td>
                    <td className="p-3">{guides.find((g) => String(g.id) === String(so.guideId))?.name || '—'}</td>
                    <td className="p-3">{so.orderDate}</td>
                    <td className="p-3 font-semibold">{formatCurrency(so.totalAmount)}</td>
                    <td className="p-3"><span className="px-2 py-1 rounded text-xs bg-gray-100">{so.status}</span></td>
                    <td className="p-3">
                      <div className="flex gap-2">
                        <button onClick={() => alert(`SO Details:\n${so.soNumber}\nCustomer: ${so.customerName || '-'}\nGuide: ${(guides.find((g) => String(g.id) === String(so.guideId))?.name || '—')}\n\nItems:\n${so.items.map(it => `${it.itemName} × ${it.qty} = ${formatCurrency(it.total)}`).join('\n')}`)} className="px-2 py-1 bg-blue-100 rounded hover:bg-blue-200" title="View"><Eye size={14} /></button>
                        <button onClick={() => exportPDF(so)} className="px-2 py-1 bg-green-100 rounded hover:bg-green-200" title="Export PDF"><Download size={14} /></button>
                        <button onClick={() => handleEdit(so)} className="px-2 py-1 bg-blue-100 rounded hover:bg-blue-200"><Edit2 size={14} /></button>
                        <button onClick={() => handleDelete(so.id)} className="px-2 py-1 bg-red-100 rounded hover:bg-red-200"><Trash2 size={14} /></button>
                      </div>
                    </td>
                  </tr>
                ))}
                {filtered.length === 0 && (
                  <tr><td colSpan={7} className="p-6 text-center text-gray-500">No sales orders found</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
