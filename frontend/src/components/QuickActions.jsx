export default function QuickActions({ onNavigate }) {
  return (
    <div className="grid grid-cols-2 gap-2">
      <button
        className="px-3 py-2 bg-sky-600 text-white rounded-md text-sm hover:bg-sky-700"
        onClick={() => onNavigate && onNavigate("Sales Order")}
        type="button"
      >
        New Order
      </button>
      <button
        className="px-3 py-2 bg-emerald-600 text-white rounded-md text-sm hover:bg-emerald-700"
        onClick={() => onNavigate && onNavigate("Customer Management")}
        type="button"
      >
        Add Customer
      </button>
      <button
        className="px-3 py-2 bg-amber-500 text-white rounded-md text-sm hover:bg-amber-600"
        onClick={() => onNavigate && onNavigate("Purchase Order")}
        type="button"
      >
        New Purchase
      </button>
      <button
        className="px-3 py-2 bg-violet-600 text-white rounded-md text-sm hover:bg-violet-700"
        onClick={() => onNavigate && onNavigate("Stock Adjustment")}
        type="button"
      >
        Adjust Stock
      </button>
    </div>
  );
}
