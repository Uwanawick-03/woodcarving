import { useEffect, useState, useCallback } from 'react';
import { Search } from 'lucide-react';
import { jsPDF } from 'jspdf';
import { api } from './services/apiClient';
import { messageBox } from './MessageBoxProvider';

export default function MaterialCost() {
  const [materials, setMaterials] = useState([]);
  const [name, setName] = useState('');
  const [unitCost, setUnitCost] = useState('');
  const [availableQty, setAvailableQty] = useState('');

  const [searchTerm, setSearchTerm] = useState('');

  // product / calculation builder
  const [productName, setProductName] = useState('');
  const [components, setComponents] = useState([]); // { materialId, materialName, qty }
  const [selectedMaterialId, setSelectedMaterialId] = useState('');
  const [componentQty, setComponentQty] = useState('1');
  const [laborPerUnit, setLaborPerUnit] = useState('0');
  const [overheadPct, setOverheadPct] = useState('0');
  const [units, setUnits] = useState('1');

  const [calculations, setCalculations] = useState([]);

  const loadMaterials = useCallback(async () => {
    try {
      const data = await api.get('/materials');
      setMaterials(data || []);
    } catch (err) {
      console.error('Failed to load materials', err);
    }
  }, []);

  const loadCalculations = useCallback(async () => {
    try {
      const data = await api.get('/material-costs');
      setCalculations(data || []);
    } catch (err) {
      console.error('Failed to load material cost history', err);
    }
  }, []);

  useEffect(() => {
    loadMaterials();
    loadCalculations();
  }, [loadMaterials, loadCalculations]);

  const addMaterial = async () => {
    if (!name || !unitCost) return alert('Provide material name and unit cost');
    try {
      const saved = await api.post('/materials', {
        name,
        unitCost: Number(unitCost),
        availableQty: Number(availableQty) || 0,
      });
      setMaterials(prev => [saved, ...prev]);
      setName(''); setUnitCost(''); setAvailableQty('');
    } catch (err) {
      console.error('Failed to add material', err);
      alert(err.message || 'Unable to add material');
    }
  };

  const deleteMaterial = async (id) => {
    const confirmed = await messageBox.confirm({ title: 'Confirm Delete', message: 'Delete this material?' });
    if (!confirmed) return;
    try {
      await api.delete(`/materials/${id}`);
      setMaterials(prev => prev.filter(m => m.id !== id));
    } catch (err) {
      console.error('Failed to delete material', err);
      alert(err.message || 'Unable to delete material');
    }
  };

  const addComponent = () => {
    if (!selectedMaterialId) return alert('Select a material to add');
    const mat = materials.find(m => m.id === selectedMaterialId);
    if (!mat) return alert('Material not found');
    const qty = Number(componentQty) || 0;
    if (qty <= 0) return alert('Component qty must be > 0');
    setComponents(prev => [...prev, { materialId: mat.id, materialName: mat.name, qty }]);
    setSelectedMaterialId(''); setComponentQty('1');
  };

  const removeComponent = (idx) => setComponents(prev => prev.filter((_, i) => i !== idx));
  const updateComponentQty = (idx, v) => setComponents(prev => prev.map((c,i) => i===idx?{...c, qty: Number(v)||0}:c));

  const calculate = () => {
    if (components.length === 0) return alert('Add materials to product first');
    const matCostPerUnit = components.reduce((s, c) => {
      const mat = materials.find(m => m.id === c.materialId);
      return s + ((mat?.unitCost || 0) * Number(c.qty || 0));
    }, 0);
    const labor = Number(laborPerUnit) || 0;
    const overhead = (Number(overheadPct) || 0) / 100;
    const totalPerUnit = matCostPerUnit + labor + Math.round(matCostPerUnit * overhead * 100)/100;
    const totalBatch = totalPerUnit * (Number(units) || 1);
    return { matCostPerUnit, labor, overheadPct: Number(overheadPct)||0, totalPerUnit, totalBatch };
  };

  const saveCalculation = async () => {
    const res = calculate();
    if (!res) return;
    const record = {
      productName: productName || 'Unnamed Product',
      date: new Date().toISOString().split('T')[0],
      components: components.map(c => ({
        materialId: c.materialId ? Number(c.materialId) : null,
        materialName: c.materialName,
        qty: Number(c.qty) || 0,
        unitCostSnapshot: (() => {
          const mat = materials.find(m => m.id === c.materialId);
          return mat ? mat.unitCost : 0;
        })(),
      })),
      units: Number(units)||1,
      laborPerUnit: Number(laborPerUnit)||0,
      overheadPct: Number(overheadPct)||0,
      matCostPerUnit: res.matCostPerUnit,
      totalPerUnit: res.totalPerUnit,
      totalBatch: res.totalBatch,
    };
    try {
      const saved = await api.post('/material-costs', record);
      setCalculations(prev => [saved, ...prev]);
      alert('Calculation saved');
    } catch (err) {
      console.error('Failed to save calculation', err);
      alert(err.message || 'Unable to save calculation');
    }
  };

  const exportPDF = (rec) => {
    try {
      const doc = new jsPDF({ unit: 'pt', format: 'a4' });

      const pageWidth = doc.internal.pageSize.getWidth();
      const pageHeight = doc.internal.pageSize.getHeight();
      const margin = 40;
      const contentWidth = pageWidth - margin * 2;

      const today = new Date();
      const dateStamp = today.toISOString().slice(0, 10);
      const currency = (n) => `Rs. ${(Number(n) || 0).toFixed(2)}`;

      const components = rec?.components || [];
      const unitsCount = Number(rec?.units) || 1;
      const matCostPerUnit = Number(rec?.matCostPerUnit) || 0;
      const laborPerUnit = Number(rec?.laborPerUnit) || 0;
      const overheadPct = Number(rec?.overheadPct) || 0;
      const totalPerUnit = Number(rec?.totalPerUnit) || 0;
      const totalBatch = Number(rec?.totalBatch) || (totalPerUnit * unitsCount);

      const rowH = 22;
      const headerH = 26;
      const footerH = 36;
      const headerTop = 34;

      const tableCols = [
        { key: 'material', label: 'Material', w: 240, align: 'left' },
        { key: 'qty', label: 'Qty/Unit', w: 70, align: 'right' },
        { key: 'unit', label: 'Unit Cost (Rs.)', w: 110, align: 'right' },
        { key: 'subtotal', label: 'Subtotal/Unit (Rs.)', w: 120, align: 'right' },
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
        doc.text('Material Cost Calculation', margin, 46);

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
        doc.text('Product:', margin + 12, y + 22);
        doc.text('Units:', margin + 12, y + 44);
        doc.text('Record ID:', margin + 12, y + 66);

        doc.setFont('helvetica', 'normal');
        doc.text(`${rec?.productName || 'Unnamed Product'}`, margin + 90, y + 22);
        doc.text(`${unitsCount}`, margin + 90, y + 44);
        doc.text(`${rec?.id || '—'}`, margin + 90, y + 66);

        doc.setFont('helvetica', 'bold');
        doc.text('Date:', margin + contentWidth / 2 + 10, y + 22);
        doc.text('Report Date:', margin + contentWidth / 2 + 10, y + 44);

        doc.setFont('helvetica', 'normal');
        doc.text(`${rec?.date || '-'}`, margin + contentWidth / 2 + 95, y + 22);
        doc.text(`${dateStamp}`, margin + contentWidth / 2 + 95, y + 44);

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

      const drawRow = (c, y, shaded) => {
        if (shaded) {
          doc.setFillColor(249, 250, 251);
          doc.rect(margin, y, contentWidth, rowH, 'F');
        }
        doc.setDrawColor(229, 231, 235);
        doc.line(margin, y + rowH, margin + contentWidth, y + rowH);

        const qty = Number(c?.qty) || 0;
        const unitCostSnapshot = Number(c?.unitCostSnapshot);
        const mat = materials.find(m => String(m.id) === String(c?.materialId));
        const unit = Number.isFinite(unitCostSnapshot) ? unitCostSnapshot : Number(mat?.unitCost) || 0;
        const subtotal = qty * unit;

        const values = {
          material: c?.materialName || '-',
          qty: String(qty),
          unit: currency(unit),
          subtotal: currency(subtotal),
        };

        doc.setFontSize(9);
        doc.setTextColor(17, 24, 39);

        let x = margin;
        tableCols.forEach((col) => {
          const padL = 8;
          const padR = 8;
          const maxW = col.w - padL - padR;
          const text = values[col.key];

          if (col.key === 'material') {
            const clipped = doc.splitTextToSize(String(text), maxW)[0] || '';
            doc.text(clipped, x + padL, y + 15);
          } else if (col.align === 'right') {
            doc.text(String(text), x + col.w - padR, y + 15, { align: 'right' });
          } else {
            const clipped = doc.splitTextToSize(String(text), maxW)[0] || '';
            doc.text(clipped, x + padL, y + 15);
          }

          x += col.w;
        });
      };

      const drawTotals = (y) => {
        const maxY = pageHeight - margin - footerH;
        let cursorY = y;

        if (cursorY + 90 > maxY) {
          drawFooter();
          doc.addPage();
          cursorY = headerTop + 48;
        }

        doc.setDrawColor(229, 231, 235);
        doc.setFillColor(248, 250, 252);
        doc.rect(margin, cursorY, contentWidth, 82, 'F');
        doc.rect(margin, cursorY, contentWidth, 82, 'S');

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(10);
        doc.setTextColor(17, 24, 39);
        doc.text('Material cost / unit:', margin + 12, cursorY + 18);
        doc.text('Labor / unit:', margin + 12, cursorY + 34);
        doc.text('Overhead (%):', margin + 12, cursorY + 50);
        doc.text('Total / unit:', margin + 12, cursorY + 66);

        doc.setFont('helvetica', 'normal');
        doc.text(currency(matCostPerUnit), margin + contentWidth - 12, cursorY + 18, { align: 'right' });
        doc.text(currency(laborPerUnit), margin + contentWidth - 12, cursorY + 34, { align: 'right' });
        doc.text(`${Number(overheadPct || 0).toFixed(2)}%`, margin + contentWidth - 12, cursorY + 50, { align: 'right' });
        doc.setFont('helvetica', 'bold');
        doc.text(currency(totalPerUnit), margin + contentWidth - 12, cursorY + 66, { align: 'right' });
        doc.setFont('helvetica', 'normal');

        cursorY += 94;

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
        doc.text(`Total for ${unitsCount} unit(s)`, margin + 8, cursorY + 26);
        doc.text(currency(totalBatch), margin + contentWidth - 8, cursorY + 26, { align: 'right' });

        return cursorY + 44;
      };

      let pageNum = 1;
      drawHeader(pageNum);
      let y = headerTop + 48;
      y = drawMeta(y);

      y = drawTableHeader(y);
      const startY = y;
      const maxY = pageHeight - margin - footerH;

      if (components.length === 0) {
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(10);
        doc.setTextColor(107, 114, 128);
        doc.text('No components found.', margin, y + 18);
        y += 30;
        doc.setTextColor(17, 24, 39);
      } else {
        components.forEach((c, idx) => {
          if (y + rowH > maxY) {
            drawFooter();
            doc.addPage();
            pageNum += 1;
            drawHeader(pageNum);
            y = headerTop + 48;
            y = drawMeta(y);
            y = drawTableHeader(y);
          }
          drawRow(c, y, idx % 2 === 0);
          y += rowH;
        });
      }

      doc.setDrawColor(229, 231, 235);
      doc.rect(margin, startY - headerH, contentWidth, (y - (startY - headerH)), 'S');

      y = drawTotals(y);
      drawFooter();

      doc.save(`material_cost_${String(rec?.productName || 'product').replace(/\s+/g, '_')}_${dateStamp}.pdf`);
    } catch (err) { console.error('Failed to export material cost PDF', err); alert('Failed to generate PDF'); }
  };

  const filtered = materials.filter(m => (m.name || '').toLowerCase().includes(searchTerm.toLowerCase()));

  return (
    <div className="p-8">
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-gray-800">Material Cost Calculation</h1>
        <p className="text-gray-600">Create materials, build product components and calculate material cost per unit and for a batch.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-1 bg-white rounded-lg shadow p-6">
          <h3 className="font-semibold mb-2">Materials</h3>
          <div className="mb-3">
            <input placeholder="Search materials..." value={searchTerm} onChange={e => setSearchTerm(e.target.value)} className="w-full px-3 py-2 border rounded" />
          </div>
          <div className="space-y-2 max-h-[50vh] overflow-y-auto">
            {filtered.map(m => (
              <div key={m.id} className="p-2 border rounded flex justify-between items-center">
                <div>
                  <div className="font-semibold">{m.name}</div>
                  <div className="text-xs text-gray-500">Cost: Rs. {m.unitCost} • Avl: {m.availableQty}</div>
                </div>
                <div className="flex flex-col items-end">
                  <button onClick={() => { setSelectedMaterialId(m.id); setComponentQty('1'); }} className="text-sm px-2 py-1 bg-gray-100 rounded">Add</button>
                  <button onClick={() => deleteMaterial(m.id)} className="text-sm px-2 py-1 mt-2 bg-red-100 rounded">Del</button>
                </div>
              </div>
            ))}
            {filtered.length === 0 && <div className="text-sm text-gray-500">No materials</div>}
          </div>

          <div className="mt-4 border-t pt-4">
            <h4 className="font-semibold mb-2">Add Material</h4>
            <input value={name} onChange={e => setName(e.target.value)} placeholder="Name" className="w-full px-2 py-1 border rounded mb-2" />
            <input value={unitCost} onChange={e => setUnitCost(e.target.value)} placeholder="Unit cost (Rs)" className="w-full px-2 py-1 border rounded mb-2" />
            <input value={availableQty} onChange={e => setAvailableQty(e.target.value)} placeholder="Available qty (optional)" className="w-full px-2 py-1 border rounded mb-2" />
            <button onClick={addMaterial} className="w-full bg-blue-600 text-white py-2 rounded">Add Material</button>
          </div>
        </div>

        <div className="lg:col-span-2 bg-white rounded-lg shadow p-6">
          <h3 className="font-semibold mb-2">Product Builder</h3>
          <div className="grid grid-cols-2 gap-4 mb-3">
            <input value={productName} onChange={e => setProductName(e.target.value)} placeholder="Product name" className="px-3 py-2 border rounded" />
            <div className="flex gap-2">
              <select value={selectedMaterialId} onChange={e => setSelectedMaterialId(e.target.value)} className="flex-1 px-3 py-2 border rounded">
                <option value="">-- select material --</option>
                {materials.map(m => (<option key={m.id} value={m.id}>{m.name} (Rs. {m.unitCost})</option>))}
              </select>
              <input value={componentQty} onChange={e => setComponentQty(e.target.value)} className="w-24 px-3 py-2 border rounded" />
              <button onClick={addComponent} className="px-3 py-2 bg-gray-100 rounded">Add</button>
            </div>
          </div>

          <div className="mb-4 space-y-2">
            {components.map((c, idx) => (
              <div key={idx} className="flex items-center justify-between p-2 border rounded">
                <div>
                  <div className="font-semibold">{c.materialName}</div>
                  <div className="text-xs text-gray-500">Qty/unit: {c.qty}</div>
                </div>
                <div className="flex items-center gap-2">
                  <input type="number" value={c.qty} onChange={e => updateComponentQty(idx, e.target.value)} className="w-24 px-2 py-1 border rounded" />
                  <button onClick={() => removeComponent(idx)} className="px-2 py-1 bg-red-100 rounded">Remove</button>
                </div>
              </div>
            ))}
            {components.length === 0 && <div className="text-sm text-gray-500">No components added</div>}
          </div>

          <div className="grid grid-cols-4 gap-4 mb-4">
            <div>
              <label className="block text-sm text-gray-600">Labor/unit (Rs)</label>
              <input value={laborPerUnit} onChange={e => setLaborPerUnit(e.target.value)} className="w-full px-3 py-2 border rounded" />
            </div>
            <div>
              <label className="block text-sm text-gray-600">Overhead (%)</label>
              <input value={overheadPct} onChange={e => setOverheadPct(e.target.value)} className="w-full px-3 py-2 border rounded" />
            </div>
            <div>
              <label className="block text-sm text-gray-600">Units</label>
              <input value={units} onChange={e => setUnits(e.target.value)} className="w-full px-3 py-2 border rounded" />
            </div>
            <div className="flex items-end">
              <button onClick={() => { const res = calculate(); if (res) { alert(`Material cost/unit: Rs. ${res.matCostPerUnit}\nTotal/unit: Rs. ${res.totalPerUnit}\nTotal for ${units} units: Rs. ${res.totalBatch}`); } }} className="w-full bg-green-600 text-white px-3 py-2 rounded">Calculate</button>
            </div>
          </div>

          <div className="flex gap-2 mb-6">
            <button onClick={saveCalculation} className="bg-blue-600 text-white px-4 py-2 rounded">Save Calculation</button>
            <button onClick={() => { const res = calculate(); if (!res) return; const preview = { id: 'PREVIEW', productName: productName || 'Preview', date: new Date().toISOString().split('T')[0], components, units: Number(units)||1, laborPerUnit: Number(laborPerUnit)||0, overheadPct: Number(overheadPct)||0, matCostPerUnit: res.matCostPerUnit, totalPerUnit: res.totalPerUnit, totalBatch: res.totalBatch }; exportPDF(preview); }} className="bg-gray-100 px-4 py-2 rounded">Preview PDF</button>
          </div>

          <div>
            <h4 className="font-semibold mb-2">Past Calculations</h4>
            <div className="space-y-2 max-h-48 overflow-y-auto">
              {calculations.map(c => (
                <div key={c.id} className="p-3 border rounded flex justify-between items-center">
                  <div>
                    <div className="font-semibold">{c.productName}</div>
                    <div className="text-xs text-gray-500">Date: {c.date} • Unit: Rs. {c.totalPerUnit}</div>
                  </div>
                  <div className="flex gap-2">
                    <button onClick={() => exportPDF(c)} className="px-2 py-1 bg-green-100 rounded">Download</button>
                    <button onClick={() => alert(`Product: ${c.productName}\nUnit cost: Rs. ${c.totalPerUnit}`)} className="px-2 py-1 bg-blue-100 rounded">View</button>
                  </div>
                </div>
              ))}
              {calculations.length === 0 && <div className="text-sm text-gray-500">No saved calculations</div>}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
