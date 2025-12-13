import { useEffect, useState } from 'react';
import { Search } from 'lucide-react';
import { jsPDF } from 'jspdf';

let __nextMaterialCostId = 5000;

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

  useEffect(() => {
    try {
      const raw = localStorage.getItem('materials');
      if (raw) setMaterials(JSON.parse(raw));
    } catch (err) { console.error('Failed to load materials', err); }

    try {
      const rawCalcs = localStorage.getItem('material_costs');
      if (rawCalcs) setCalculations(JSON.parse(rawCalcs));
    } catch (err) { console.error('Failed to load material cost history', err); }
  }, []);

  useEffect(() => {
    try { localStorage.setItem('materials', JSON.stringify(materials)); } catch (err) { console.error('Failed to persist materials', err); }
  }, [materials]);

  useEffect(() => {
    try { localStorage.setItem('material_costs', JSON.stringify(calculations)); } catch (err) { console.error('Failed to persist material cost history', err); }
  }, [calculations]);

  const addMaterial = () => {
    if (!name || !unitCost) return alert('Provide material name and unit cost');
    const m = { id: `mat_${Date.now()}`, name, unitCost: Number(unitCost), availableQty: Number(availableQty) || 0 };
    setMaterials(prev => [m, ...prev]);
    setName(''); setUnitCost(''); setAvailableQty('');
  };

  const deleteMaterial = (id) => {
    if (!confirm('Delete this material?')) return;
    setMaterials(prev => prev.filter(m => m.id !== id));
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

  const saveCalculation = () => {
    const res = calculate();
    if (!res) return;
    const record = {
      id: `mc_${__nextMaterialCostId++}`,
      productName: productName || 'Unnamed Product',
      date: new Date().toISOString().split('T')[0],
      components,
      units: Number(units)||1,
      laborPerUnit: Number(laborPerUnit)||0,
      overheadPct: Number(overheadPct)||0,
      matCostPerUnit: res.matCostPerUnit,
      totalPerUnit: res.totalPerUnit,
      totalBatch: res.totalBatch,
    };
    setCalculations(prev => [record, ...prev]);
    alert('Calculation saved');
  };

  const exportPDF = (rec) => {
    try {
      const doc = new jsPDF({ unit: 'pt', format: 'a4' });
      const margin = 40; let y = 40;
      doc.setFontSize(16); doc.text('MATERIAL COST CALCULATION', margin, y); y += 22;
      doc.setFontSize(12);
      doc.text(`Product: ${rec.productName}`, margin, y); doc.text(`Date: ${rec.date}`, margin + 320, y); y += 16;
      doc.text(`Units: ${rec.units}`, margin, y); y += 14;
      doc.text('Components:', margin, y); y += 12;
      rec.components.forEach(c => {
        const mat = materials.find(m => m.id === c.materialId) || {};
        const line = `${c.materialName} • Qty/unit: ${c.qty} • Unit cost: Rs. ${mat.unitCost || 0} • Subtotal/unit: Rs. ${ (mat.unitCost || 0) * c.qty }`;
        const split = doc.splitTextToSize(line, 520);
        doc.text(split, margin, y); y += split.length * 12 + 6;
        if (y > 750) { doc.addPage(); y = 40; }
      });
      y += 6; doc.text(`Material cost/unit: Rs. ${rec.matCostPerUnit}`, margin, y); y += 12;
      doc.text(`Labor/unit: Rs. ${rec.laborPerUnit}`, margin, y); y += 12;
      doc.text(`Overhead: ${rec.overheadPct}%`, margin, y); y += 12;
      doc.text(`Total/unit: Rs. ${rec.totalPerUnit}`, margin, y); y += 12;
      doc.text(`Total for ${rec.units} unit(s): Rs. ${rec.totalBatch}`, margin, y);
      doc.save(`${rec.productName.replace(/\s+/g,'_') || rec.id}.pdf`);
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
