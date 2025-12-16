import { useEffect, useMemo, useState } from "react";
import { api } from "./services/apiClient";

export default function SideMenu({ onMenuClick, activeSection, currentUser }) {
  const [showConfirmLogout, setShowConfirmLogout] = useState(false);
  const [permissions, setPermissions] = useState(null);

  // Static menu definition
  const baseMenuSections = useMemo(() => [
    {
      title: null,
      items: [
        { label: "Dashboard", icon: "📊" }
      ]
    },
    {
      title: "Management",
      items: [
        { label: "User Management", icon: "👥" },
        { label: "Permission Management", icon: "🔐" },
        { label: "Supplier Management", icon: "🏢" },
        { label: "Customer Management", icon: "👤" },
        { label: "Sales Assistant Management", icon: "💼" },
        { label: "Guide Management", icon: "📖" },
        { label: "Item Management", icon: "📦" }
      ]
    },
    {
      title: "Operations",
      items: [
        { label: "Purchase Order", icon: "📥" },
        { label: "GRN", icon: "✅" },
        { label: "Sales Order", icon: "📤" },
        { label: "Invoice", icon: "📄" }
      ]
    },
    {
      title: "Returns & Adjustments",
      items: [
        { label: "Customer Return", icon: "↩️" },
        { label: "Supplier Return", icon: "↪️" },
        { label: "Stock Adjustment", icon: "⚙️" },
        { label: "Material Cost Calculation", icon: "💰" }
      ]
    },
    {
      title: "Reports",
      items: [
        { label: "Stock Reports", icon: "📋" },
        { label: "Sales Reports", icon: "📈" },
        { label: "Guide Commission Report", icon: "💵" }
      ]
    }
  ], []);

  // Map menu labels to permission categories and index (0 = View ...)
  const labelToPermission = useMemo(
    () => ({
      "User Management": { category: "User Management", index: 0 },
      "Permission Management": { category: "Permission Management", index: 0 },
      "Supplier Management": { category: "Supplier Management", index: 0 },
      "Customer Management": { category: "Customer Management", index: 0 },
      "Sales Assistant Management": { category: "Sales Assistant Management", index: 0 },
      "Guide Management": { category: "Guide Management", index: 0 },
      "Item Management": { category: "Item Management", index: 0 },
      "Purchase Order": { category: "Purchase Order", index: 0 }, // View Orders
      "GRN": { category: "GRN", index: 0 },
      "Sales Order": { category: "Sales Order", index: 0 },
      "Invoice": { category: "Invoice", index: 0 },
      "Customer Return": { category: "Returns & Adjustments", index: 0 }, // View Returns
      "Supplier Return": { category: "Returns & Adjustments", index: 0 },
      "Stock Adjustment": { category: "Returns & Adjustments", index: 4 }, // Stock Adjustment
      "Material Cost Calculation": null, // no explicit permission, always show
      "Stock Reports": { category: "Reports", index: 0 },
      "Sales Reports": { category: "Reports", index: 1 },
      "Guide Commission Report": { category: "Reports", index: 2 }
    }),
    []
  );

  // Load role permissions for current user
  useEffect(() => {
    const role = currentUser?.role;
    if (!role) return;
    const load = async () => {
      try {
        const res = await api.get(`/permissions/${role}`);
        if (res?.permissionsJson) {
          setPermissions(JSON.parse(res.permissionsJson));
        } else {
          setPermissions(null);
        }
      } catch (e) {
        console.error("Failed to load permissions for menu", e);
        setPermissions(null);
      }
    };
    load();
  }, [currentUser]);

  // Filter menu items based on "view" permission
  const visibleMenuSections = useMemo(() => {
    const role = currentUser?.role;
    const activePermissions = role ? permissions : null;

    if (!activePermissions) return baseMenuSections;

    return baseMenuSections
      .map((section) => ({
        ...section,
        items: section.items.filter((item) => {
          // Dashboard is always visible
          if (item.label === "Dashboard") return true;

          const mapping = labelToPermission[item.label];
          if (!mapping) return true; // no mapping => always visible

          const arr = activePermissions[mapping.category];
          if (!Array.isArray(arr)) return false;

          const flag = arr[mapping.index] ?? false;
          return !!flag;
        })
      }))
      .filter((section) => section.items.length > 0);
  }, [baseMenuSections, currentUser, permissions, labelToPermission]);

  return (
    <div className="fixed left-0 top-0 w-64 h-screen bg-gray-800 text-white flex flex-col">
      {/* Header */}
      <div className="p-4 text-2xl font-bold border-b border-gray-700 bg-gray-900">
        Woodcarving
      </div>

      {/* Menu Items */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {visibleMenuSections.map((section, sectionIndex) => (
          <div key={sectionIndex}>
            {section.title && (
              <h3 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-3 pl-2">
                {section.title}
              </h3>
            )}
            <ul className="space-y-1">
              {section.items.map((item, itemIndex) => (
                <li
                  key={itemIndex}
                  className={`py-2 px-3 rounded cursor-pointer transition-colors duration-200 flex items-center gap-2 text-sm ${activeSection === item.label ? 'bg-gray-700 font-semibold' : 'hover:bg-gray-700'}`}
                  onClick={() => onMenuClick && onMenuClick(item.label)}
                >
                  <span>{item.icon}</span>
                  <span>{item.label}</span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      {/* Footer */}
      <div className="p-4 border-t border-gray-700">
        <button
          onClick={() => setShowConfirmLogout(true)}
          className="w-full text-left py-2 px-3 rounded hover:bg-gray-700 flex items-center gap-2 text-sm text-gray-200"
        >
          <span>🔓</span>
          <span>Logout</span>
        </button>

        <div className="mt-3 text-center text-xs text-gray-400">© 2025 Woodcarving</div>
      </div>

      {/* Logout confirmation modal */}
      {showConfirmLogout && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="absolute inset-0 bg-black/40" onClick={() => setShowConfirmLogout(false)} />
          <div className="bg-white rounded-lg shadow-lg z-10 w-11/12 max-w-md p-6">
            <h3 className="text-lg font-semibold text-gray-800">Confirm logout</h3>
            <p className="text-sm text-gray-600 mt-2">Are you sure you want to logout? You will be returned to the login screen.</p>
            <div className="mt-4 flex justify-end gap-2">
              <button
                onClick={() => setShowConfirmLogout(false)}
                className="px-4 py-2 rounded-md bg-gray-100 hover:bg-gray-200 text-sm"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  setShowConfirmLogout(false);
                  onMenuClick && onMenuClick("Login");
                }}
                className="px-4 py-2 rounded-md bg-rose-600 hover:bg-rose-700 text-white text-sm"
              >
                Logout
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
    
  );
}
