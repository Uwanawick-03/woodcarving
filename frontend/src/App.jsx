import { useState } from "react";
import SideMenu from "./SideMenu";
import Dashboard from "./Dashboard";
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

export default function App() {
  const [activeSection, setActiveSection] = useState("Dashboard");

  return (
    <div className="min-h-screen bg-gray-100">
      <SideMenu onMenuClick={setActiveSection} activeSection={activeSection} />
      <div className="ml-64">
        {activeSection === "Dashboard" && <Dashboard />}
        {activeSection === "User Management" && <User />}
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
  );
}