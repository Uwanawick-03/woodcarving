export default function SideMenu({ onMenuClick, activeSection }) {
  const menuSections = [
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
  ];

  return (
    <div className="fixed left-0 top-0 w-64 h-screen bg-gray-800 text-white flex flex-col">
      {/* Header */}
      <div className="p-4 text-2xl font-bold border-b border-gray-700 bg-gray-900">
        Woodcarving
      </div>

      {/* Menu Items */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {menuSections.map((section, sectionIndex) => (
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
      <div className="p-4 border-t border-gray-700 text-center text-xs text-gray-400">
        © 2025 Woodcarving
      </div>
    </div>
    
  );
}
