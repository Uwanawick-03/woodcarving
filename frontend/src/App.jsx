import { useState } from "react";
import SideMenu from "./SideMenu";
import Dashboard from "./Dashboard";
import Login from "./Login";
import User from "./User";
import Permission from "./Permission";
import Supplier from "./Supplier";
import Customer from "./Customer";
import SalesAssistant from "./SalesAssistant";
import Guide from "./Guide";
import Item from "./item";
import PurchaseOrder from "./PurchaseOrder";
import Grn from "./Grn";
import SalesOrder from "./SalesOrder";
import Invoice from "./Invoice";
import CustomerReturn from "./CustomerReturn";
import SupplierReturn from "./SupplierReturn";
import StockAdjustment from "./StockAdjustment";
import MaterialCost from "./MaterialCost";
import StockReports from "./StockReports";
import SalesReports from "./SalesReports";
import GuideCommissionReports from "./GuideCommissionReports";
import { MessageBoxProvider } from "./MessageBoxProvider";

export default function App() {
  // Show Login first when the app opens
  const [activeSection, setActiveSection] = useState("Login");
  const [currentUser, setCurrentUser] = useState(null);

  const showSide = activeSection !== "Login";

  return (
    <MessageBoxProvider>
      <div className="min-h-screen bg-gray-100">
        {showSide && (
          <SideMenu
            onMenuClick={setActiveSection}
            activeSection={activeSection}
            currentUser={currentUser}
          />
        )}
        <div className={`${showSide ? "ml-64" : ""} p-4`}>
          {activeSection === "Dashboard" && <Dashboard onNavigate={setActiveSection} />}
          {activeSection === "Login" && (
            <Login
              onSuccess={(user) => {
                setCurrentUser(user);
                setActiveSection("Dashboard");
              }}
            />
          )}
          {activeSection === "User Management" && <User currentUser={currentUser} />}
          {activeSection === "Permission Management" && <Permission />}
          {activeSection === "Supplier Management" && <Supplier />}
          {activeSection === "Customer Management" && <Customer />}
          {activeSection === "Sales Assistant Management" && <SalesAssistant />}
          {activeSection === "Guide Management" && <Guide />}
          {activeSection === "Item Management" && <Item />}
          {activeSection === "Purchase Order" && <PurchaseOrder />}
          {activeSection === "GRN" && <Grn />}
          {activeSection === "Sales Order" && <SalesOrder />}
          {activeSection === "Invoice" && <Invoice />}
          {activeSection === "Customer Return" && <CustomerReturn />}
          {activeSection === "Supplier Return" && <SupplierReturn />}
          {activeSection === "Stock Adjustment" && <StockAdjustment />}
          {activeSection === "Material Cost Calculation" && <MaterialCost />}
          {activeSection === "Stock Reports" && <StockReports />}
          {activeSection === "Sales Reports" && <SalesReports />}
          {activeSection === "Guide Commission Report" && <GuideCommissionReports />}
        </div>
      </div>
    </MessageBoxProvider>
  );
}