import { useEffect, useMemo, useState, useCallback } from 'react';
import { Search } from 'lucide-react';
import { jsPDF } from 'jspdf';
import { api } from './services/apiClient';

export default function SalesReports() {
  const [sales, setSales] = useState([]);

  const [search, setSearch] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [sortBy, setSortBy] = useState('date');
  const [sortDir, setSortDir] = useState('desc');

  const loadSales = useCallback(async () => {
    try {
      const [invoicesData, ordersData] = await Promise.all([
        api.get('/invoices'),
        api.get('/sales-orders'),
      ]);

      const orderIdToCustomerName = new Map(
        (ordersData || []).map((o) => [String(o.id), o.customerName || ''])
      );

      // normalize fields
      const normalized = (invoicesData || []).map(inv => {
        const orderIdKey = inv?.orderId !== undefined && inv?.orderId !== null ? String(inv.orderId) : '';
        const customerNameFromOrder = orderIdKey ? (orderIdToCustomerName.get(orderIdKey) || '') : '';
        return {
          id: inv.id,
          invoice: inv.invoiceNumber,
          date: inv.issuedDate,
          customer: inv.customerName || inv.customer || customerNameFromOrder || '',
          items: inv.items || [],
          totalAmount: inv.total,
          notes: '',
        };
      });
      setSales(normalized);
    } catch (err) {
      console.error('Failed to load invoices for sales report', err);
    }
  }, []);

  useEffect(() => {
    loadSales();
  }, [loadSales]);

  const filtered = useMemo(() => {
    return (sales || []).filter(s => {
      const q = search.trim().toLowerCase();
      if (q) {
        const inCustomer = (s.customer || '').toLowerCase().includes(q);
        const inInvoice = (s.invoice || '').toLowerCase().includes(q);
        if (!inCustomer && !inInvoice) return false;
      }
      if (dateFrom) {
        const d = new Date(s.date);
        if (d < new Date(dateFrom)) return false;
      }
      if (dateTo) {
        const d = new Date(s.date);
        const to = new Date(dateTo); to.setHours(23,59,59,999);
        if (d > to) return false;
      }
      return true;
    });
  }, [sales, search, dateFrom, dateTo]);

  const totals = useMemo(() => {
    const totalAmount = filtered.reduce((s, o) => s + (Number(o.totalAmount) || sumOrder(o)), 0);
    const totalInvoices = filtered.length;
    const totalUnits = filtered.reduce((s, o) => s + (o.items ? o.items.reduce((a,b) => a + (Number(b.qty)||0),0) : 0), 0);
    return { totalAmount, totalInvoices, totalUnits };
  }, [filtered]);

  const sorted = useMemo(() => {
    const arr = [...filtered];
    arr.sort((a,b) => {
      const getVal = (it) => {
        if (sortBy === 'date') return new Date(it.date).getTime() || 0;
        if (sortBy === 'amount') return Number(it.totalAmount) || sumOrder(it);
        if (sortBy === 'customer') return (it.customer || '').toLowerCase();
        return new Date(it.date).getTime() || 0;
      };
      const va = getVal(a), vb = getVal(b);
      if (typeof va === 'string') return sortDir === 'asc' ? va.localeCompare(vb) : vb.localeCompare(va);
      return sortDir === 'asc' ? va - vb : vb - va;
    });
    return arr;
  }, [filtered, sortBy, sortDir]);

  // use module-level `sumOrder` helper

  function exportCSV() {
    const headers = ['Invoice','Date','Customer','ItemsCount','TotalAmount'];
    const rows = sorted.map(s => [s.invoice||'', s.date||'', s.customer||'', String((s.items||[]).length), String(Number(s.totalAmount) || sumOrder(s))]);
    const csv = [headers.join(','), ...rows.map(r => r.map(c => `"${String(c).replace(/"/g,'""')}"`).join(',')).join('\n')].join('\n');
    try { const blob = new Blob([csv], { type: 'text/csv' }); const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = `sales_report_${new Date().toISOString().slice(0,10)}.csv`; a.click(); URL.revokeObjectURL(url); } catch (err) { console.error(err); alert('Export failed'); }
  }

  function exportPDF() {
    try {
      const doc = new jsPDF({ unit: 'pt', format: 'a4' });

      const pageWidth = doc.internal.pageSize.getWidth();
      const pageHeight = doc.internal.pageSize.getHeight();
      const margin = 40;
      const contentWidth = pageWidth - margin * 2;

      const today = new Date();
      const dateStamp = today.toISOString().slice(0, 10);
      const currency = (n) => `Rs. ${(Number(n) || 0).toFixed(2)}`;

      const rowH = 22;
      const headerH = 26;
      const footerH = 36;
      const headerTop = 34;

      const tableCols = [
        { key: 'invoice', label: 'Invoice', w: 110, align: 'left' },
        { key: 'date', label: 'Date', w: 80, align: 'left' },
        { key: 'customer', label: 'Customer', w: 190, align: 'left' },
        { key: 'items', label: 'Items', w: 60, align: 'right' },
        { key: 'total', label: 'Total (Rs.)', w: 80, align: 'right' },
      ];

      const totalDefinedWidth = tableCols.reduce((s, c) => s + c.w, 0);
      if (totalDefinedWidth !== contentWidth) {
        const delta = contentWidth - totalDefinedWidth;
        tableCols[2].w = Math.max(140, tableCols[2].w + delta);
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
        doc.text('Sales Report', margin, 46);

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

      const drawSummary = (y) => {
        const summaryLine = `Records: ${sorted.length}    Units: ${Number(totals.totalUnits) || 0}    Total: ${currency(totals.totalAmount)}`;
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(9);
        doc.setTextColor(55, 65, 81);
        doc.text(summaryLine, margin, y);
        doc.setDrawColor(229, 231, 235);
        doc.line(margin, y + 10, margin + contentWidth, y + 10);
        doc.setTextColor(17, 24, 39);
        return y + 18;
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

      const drawRow = (row, y, shaded) => {
        if (shaded) {
          doc.setFillColor(249, 250, 251);
          doc.rect(margin, y, contentWidth, rowH, 'F');
        }
        doc.setDrawColor(229, 231, 235);
        doc.line(margin, y + rowH, margin + contentWidth, y + rowH);

        const total = Number(row?.totalAmount) || sumOrder(row);
        const values = {
          invoice: row?.invoice || '-',
          date: row?.date ? new Date(row.date).toLocaleDateString() : '-',
          customer: row?.customer || '-',
          items: String((row?.items || []).length),
          total: currency(total),
        };

        doc.setFontSize(9);
        doc.setTextColor(17, 24, 39);

        let x = margin;
        tableCols.forEach((c) => {
          const padL = 8;
          const padR = 8;
          const maxW = c.w - padL - padR;
          const text = values[c.key];

          if (c.key === 'customer') {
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

      let pageNum = 1;
      drawHeader(pageNum);
      let y = headerTop + 48;
      y = drawSummary(y);
      y = drawTableHeader(y);

      const startY = y;
      const maxY = pageHeight - margin - footerH;

      sorted.forEach((row, idx) => {
        if (y + rowH > maxY) {
          drawFooter();
          doc.addPage();
          pageNum += 1;
          drawHeader(pageNum);
          y = headerTop + 48;
          y = drawSummary(y);
          y = drawTableHeader(y);
        }
        drawRow(row, y, idx % 2 === 0);
        y += rowH;
      });

      if (y + 34 > maxY) {
        drawFooter();
        doc.addPage();
        pageNum += 1;
        drawHeader(pageNum);
        y = headerTop + 48;
      }

      doc.setDrawColor(229, 231, 235);
      doc.rect(margin, startY - headerH, contentWidth, (y - (startY - headerH)), 'S');

      doc.setFillColor(243, 244, 246);
      doc.rect(margin, y + 8, contentWidth, 26, 'F');
      doc.setDrawColor(229, 231, 235);
      doc.rect(margin, y + 8, contentWidth, 26, 'S');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      doc.setTextColor(17, 24, 39);
      doc.text('Totals', margin + 8, y + 26);
      doc.text(String(Number(totals.totalUnits) || 0), margin + contentWidth - 140, y + 26, { align: 'right' });
      doc.text(currency(totals.totalAmount), margin + contentWidth - 8, y + 26, { align: 'right' });

      drawFooter();

      doc.save(`sales_report_${dateStamp}.pdf`);
    } catch (err) { console.error(err); alert('Export failed'); }
  }

  function printReport(rows) {
    try {
      const w = window.open('', '_blank'); if (!w) { alert('Unable to open print window'); return; }
      const style = `<style>body{font-family:Arial,sans-serif;padding:20px}table{width:100%;border-collapse:collapse}th,td{border:1px solid #ddd;padding:8px;text-align:left}th{background:#f3f4f6}</style>`;
      const rowsHtml = rows.map(r => `<tr><td>${escapeHtml(r.invoice||'')}</td><td>${escapeHtml(r.date||'')}</td><td>${escapeHtml(r.customer||'')}</td><td>${(r.items||[]).length}</td><td>Rs. ${Number(r.totalAmount)||sumOrder(r)}</td></tr>`).join('');
      const html = `<!doctype html><html><head><meta charset="utf-8"><title>Sales Report</title>${style}</head><body><h2>Sales Report</h2><div>Date: ${new Date().toISOString().split('T')[0]}</div><div>Invoices: ${rows.length} • Total: Rs. ${totals.totalAmount}</div><table><thead><tr><th>Invoice</th><th>Date</th><th>Customer</th><th>Items</th><th>Total</th></tr></thead><tbody>${rowsHtml}</tbody></table></body></html>`;
      w.document.open(); w.document.write(html); w.document.close(); w.focus(); setTimeout(()=>w.print(), 300);
    } catch (err) { console.error('print', err); alert('Print failed'); }
  }

  return (
    <div className="p-8">
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-gray-800">Sales Reports</h1>
        <p className="text-gray-600">Review sales by date, customer or invoice and export summaries.</p>
      </div>

      <div className="bg-white rounded-lg shadow p-6 mb-6">
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-4">
          <div>
            <label className="block text-xs text-gray-600 mb-1">Search</label>
            <div className="flex items-center border rounded px-3 h-10">
              <Search className="text-gray-400" size={18} />
              <input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search invoice or customer..." className="flex-1 ml-3 h-full bg-transparent outline-none text-sm" />
            </div>
          </div>
          <div>
            <label className="block text-xs text-gray-600 mb-1">From</label>
            <input type="date" value={dateFrom} onChange={e=>setDateFrom(e.target.value)} className="w-full px-3 py-2 border rounded h-10 text-sm" />
          </div>
          <div>
            <label className="block text-xs text-gray-600 mb-1">To</label>
            <input type="date" value={dateTo} onChange={e=>setDateTo(e.target.value)} className="w-full px-3 py-2 border rounded h-10 text-sm" />
          </div>
          <div className="flex items-end gap-2">
            <label className="text-sm">Sort:</label>
            <select value={sortBy} onChange={e=>setSortBy(e.target.value)} className="px-2 py-1 border rounded text-sm">
              <option value="date">Date</option>
              <option value="amount">Amount</option>
              <option value="customer">Customer</option>
            </select>
            <button onClick={()=>setSortDir(d=>d==='asc'?'desc':'asc')} className="px-2 py-1 border rounded text-sm">{sortDir==='asc'?'↑':'↓'}</button>
            <button onClick={()=>printReport(sorted)} className="px-3 py-2 bg-white border rounded text-sm">Print</button>
            <button onClick={exportCSV} className="px-3 py-2 bg-gray-100 rounded text-sm">Export CSV</button>
            <button onClick={exportPDF} className="px-3 py-2 bg-gray-100 rounded text-sm">Export PDF</button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
        <div className="bg-white rounded-lg shadow p-4">
          <div className="text-sm text-gray-600">Invoices</div>
          <div className="text-2xl font-semibold">{totals.totalInvoices}</div>
        </div>
        <div className="bg-white rounded-lg shadow p-4">
          <div className="text-sm text-gray-600">Units Sold</div>
          <div className="text-2xl font-semibold">{totals.totalUnits}</div>
        </div>
        <div className="bg-white rounded-lg shadow p-4">
          <div className="text-sm text-gray-600">Total Sales</div>
          <div className="text-2xl font-semibold">Rs. {totals.totalAmount}</div>
        </div>
      </div>

      <div className="bg-white rounded-lg shadow p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold">Sales</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left table-auto">
            <thead>
              <tr className="text-sm text-gray-600">
                <th className="px-3 py-2">Invoice</th>
                <th className="px-3 py-2">Date</th>
                <th className="px-3 py-2">Customer</th>
                <th className="px-3 py-2">Items</th>
                <th className="px-3 py-2">Total</th>
                <th className="px-3 py-2">Actions</th>
              </tr>
            </thead>
            <tbody>
              {sorted.map(s => (
                <tr key={s.id || s.invoice} className="border-t">
                  <td className="px-3 py-2 align-top">{s.invoice || '-'}</td>
                  <td className="px-3 py-2 align-top">{s.date ? new Date(s.date).toLocaleDateString() : '-'}</td>
                  <td className="px-3 py-2 align-top">{s.customer || '-'}</td>
                  <td className="px-3 py-2 align-top">{(s.items || []).reduce((a,b)=>a+(Number(b.qty)||0),0)}</td>
                  <td className="px-3 py-2 align-top">Rs. {Number(s.totalAmount) || sumOrder(s)}</td>
                  <td className="px-3 py-2 align-top">
                    <div className="flex gap-2">
                      <button onClick={() => viewSale(s)} className="px-2 py-1 bg-gray-100 rounded text-sm">View</button>
                    </div>
                  </td>
                </tr>
              ))}
              {sorted.length === 0 && (<tr><td colSpan={6} className="p-4 text-sm text-gray-500">No sales to show</td></tr>)}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function escapeHtml(s) { return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); }

function sumOrder(o) { return (o.items || []).reduce((s,it) => s + ((Number(it.qty)||0) * (Number(it.price||it.unitPrice||0))), 0); }

function viewSale(s) {
  try {
    const w = window.open('', '_blank');
    if (!w) return alert('popup blocked');

    const currency = (n) => `Rs. ${(Number(n) || 0).toFixed(2)}`;
    const items = s.items || [];
    const total = Number(s.totalAmount) || sumOrder(s);
    const units = items.reduce((acc, it) => acc + (Number(it.qty) || 0), 0);

    const style = `
      <style>
        @media print { .noprint { display: none } }
        body{font-family:Segoe UI, Roboto, Arial, sans-serif;color:#111;margin:0;background:#f3f4f6}
        .page{max-width:980px;margin:0 auto;padding:24px}
        .card{background:#fff;border:1px solid #e5e7eb;border-radius:12px;box-shadow:0 1px 2px rgba(0,0,0,.04)}
        .header{background:#111827;color:#fff;border-radius:12px 12px 0 0;padding:18px 20px;display:flex;justify-content:space-between;gap:16px}
        .brand{font-weight:700;font-size:18px;line-height:1.2}
        .title{font-size:13px;color:#e5e7eb;margin-top:4px}
        .metaRight{font-size:12px;color:#e5e7eb;text-align:right;white-space:nowrap}
        .section{padding:18px 20px}
        .metaGrid{display:grid;grid-template-columns:1fr 1fr;gap:10px 18px}
        .metaRow{display:flex;justify-content:space-between;gap:10px;font-size:13px;border-bottom:1px dashed #eef2f7;padding:6px 0}
        .metaRow b{color:#111827}
        table{width:100%;border-collapse:collapse;margin-top:10px}
        th,td{border:1px solid #e5e7eb;padding:10px;font-size:13px}
        th{background:#f8fafc;text-align:left}
        td.right{text-align:right}
        .totals{display:flex;justify-content:flex-end;margin-top:14px}
        .totalsBox{min-width:320px;border:1px solid #e5e7eb;border-radius:10px;overflow:hidden}
        .totalsRow{display:flex;justify-content:space-between;padding:10px 12px;font-size:13px}
        .totalsRow:nth-child(odd){background:#f8fafc}
        .totalsRow strong{font-size:14px}
        .actions{margin-top:14px;display:flex;gap:10px}
        .btn{padding:10px 12px;border-radius:8px;border:1px solid #d1d5db;background:#fff;cursor:pointer;font-size:13px}
        .btnPrimary{background:#111827;color:#fff;border-color:#111827}
      </style>
    `;

    const rowsHtml = items.map(it => {
      const qty = Number(it.qty) || 0;
      const unit = Number(it.price || it.unitPrice || 0);
      const line = qty * unit;
      return `
        <tr>
          <td>${escapeHtml(it.itemName || it.name || '')}</td>
          <td class="right">${qty}</td>
          <td class="right">${currency(unit)}</td>
          <td class="right">${currency(line)}</td>
        </tr>
      `;
    }).join('');

    const html = `<!doctype html><html><head><meta charset="utf-8"><title>Sale ${escapeHtml(s.invoice||'')}</title>${style}</head>
      <body>
        <div class="page">
          <div class="card">
            <div class="header">
              <div>
                <div class="brand">WoodCarving Co.</div>
                <div class="title">Sales Report • Invoice View</div>
              </div>
              <div class="metaRight">
                <div>Invoice: <b>${escapeHtml(s.invoice||'-')}</b></div>
                <div>Date: <b>${escapeHtml(s.date||'-')}</b></div>
              </div>
            </div>

            <div class="section">
              <div class="metaGrid">
                <div class="metaRow"><span>Customer</span><b>${escapeHtml(s.customer||'-')}</b></div>
                <div class="metaRow"><span>Items</span><b>${items.length}</b></div>
                <div class="metaRow"><span>Total Units</span><b>${units}</b></div>
                <div class="metaRow"><span>Total Amount</span><b>${currency(total)}</b></div>
              </div>

              <h3 style="margin:14px 0 8px 0;font-size:14px;color:#111827">Items</h3>
              <table>
                <thead>
                  <tr>
                    <th>Item</th>
                    <th class="right">Qty</th>
                    <th class="right">Unit Price</th>
                    <th class="right">Line Total</th>
                  </tr>
                </thead>
                <tbody>
                  ${rowsHtml || '<tr><td colspan="4" style="color:#6b7280">No items</td></tr>'}
                </tbody>
              </table>

              <div class="totals">
                <div class="totalsBox">
                  <div class="totalsRow"><span>Subtotal</span><span>${currency(total)}</span></div>
                  <div class="totalsRow"><strong>Total</strong><strong>${currency(total)}</strong></div>
                </div>
              </div>

              <div class="actions noprint">
                <button class="btn btnPrimary" onclick="window.print()">Print</button>
                <button class="btn" onclick="window.close()">Close</button>
              </div>
            </div>
          </div>
        </div>
      </body></html>`;

    w.document.open();
    w.document.write(html);
    w.document.close();
    w.focus();
  } catch (e) { console.error(e); alert('Unable to open sale view'); }
}
