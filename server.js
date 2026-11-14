// server.ts
import express from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import dotenv from "dotenv";

// src/data/initialData.ts
var INITIAL_SETTINGS = {
  businessName: "Dogar Sabzi",
  tagline: "Tazgi bhi, Aasani bhi!",
  phone: "03214650552",
  whatsapp: "03214650552",
  jazzCashNumber: "03214650552 (Dogar Sabzi)",
  easyPaisaNumber: "03214650552 (Dogar Sabzi)",
  address: "Badami Bagh Subzi Mandi Hub & Gulberg Distribution Hub",
  city: "Lahore, Pakistan",
  currency: "PKR",
  defaultDeliveryFee: 150,
  standardDeliverySlot: "Regular (5:00 AM - 11:00 AM)",
  invoiceFooterMessage: "Thank you for choosing Dogar Sabzi! Check quality and quantity at your doorstep before payment."
};
var INITIAL_PRODUCTS = [
  {
    id: "prod-1",
    name: "Red Tomatoes (Tamatar)",
    urduName: "\u0679\u0645\u0627\u0679\u0631",
    category: "Vegetables",
    sku: "VEG-TOM-01",
    purchasePrice: 65,
    sellingPrice: 90,
    previousPurchasePrice: 60,
    previousSellingPrice: 85,
    priceHistory: [
      { date: "2026-10-29T05:00:00Z", purchasePrice: 60, sellingPrice: 85, markupPercent: 42, updatedBy: "Alam Sher" },
      { date: "2026-10-30T05:15:00Z", purchasePrice: 65, sellingPrice: 90, markupPercent: 38, updatedBy: "Alam Sher" }
    ],
    baseUnit: "KG",
    currentStock: 120,
    minStockAlert: 25,
    image: "/src/assets/images/fresh_lahore_tomatoes_1793434098553.jpg",
    description: "Fresh farm-picked ripe red juicy tomatoes. Great for daily curries and salads.",
    isActive: true,
    updatedAt: (/* @__PURE__ */ new Date()).toISOString()
  },
  {
    id: "prod-2",
    name: "Fresh Harvest Potatoes (Aloo)",
    urduName: "\u0622\u0644\u0648",
    category: "Vegetables",
    sku: "VEG-POT-02",
    purchasePrice: 45,
    sellingPrice: 70,
    previousPurchasePrice: 40,
    previousSellingPrice: 65,
    priceHistory: [
      { date: "2026-10-29T05:00:00Z", purchasePrice: 40, sellingPrice: 65, markupPercent: 62, updatedBy: "Alam Sher" },
      { date: "2026-10-30T05:15:00Z", purchasePrice: 45, sellingPrice: 70, markupPercent: 55, updatedBy: "Alam Sher" }
    ],
    baseUnit: "KG",
    currentStock: 250,
    minStockAlert: 50,
    image: "/src/assets/images/fresh_potatoes_onions_1793434099256.jpg",
    description: "Clean medium-sized fresh harvest farm potatoes without mud.",
    isActive: true,
    updatedAt: (/* @__PURE__ */ new Date()).toISOString()
  },
  {
    id: "prod-3",
    name: "Red Onions (Pyaz)",
    urduName: "\u067E\u06CC\u0627\u0632",
    category: "Dry Vegetables",
    sku: "VEG-ONI-03",
    purchasePrice: 130,
    sellingPrice: 175,
    previousPurchasePrice: 125,
    previousSellingPrice: 170,
    priceHistory: [
      { date: "2026-10-29T05:00:00Z", purchasePrice: 125, sellingPrice: 170, markupPercent: 36, updatedBy: "Alam Sher" },
      { date: "2026-10-30T05:15:00Z", purchasePrice: 130, sellingPrice: 175, markupPercent: 35, updatedBy: "Alam Sher" }
    ],
    baseUnit: "KG",
    currentStock: 180,
    minStockAlert: 40,
    image: "/src/assets/images/fresh_potatoes_onions_1793434099256.jpg",
    description: "Crisp dry red pungent onions, sorted and graded for domestic use.",
    isActive: true,
    updatedAt: (/* @__PURE__ */ new Date()).toISOString()
  },
  {
    id: "prod-4",
    name: "Desi Organic Spinach (Palak)",
    urduName: "\u062F\u06CC\u0633\u06CC \u067E\u0627\u0644\u06A9",
    category: "Leafy Vegetables",
    sku: "VEG-SPI-04",
    purchasePrice: 35,
    sellingPrice: 60,
    previousPurchasePrice: 30,
    previousSellingPrice: 55,
    priceHistory: [
      { date: "2026-10-30T05:15:00Z", purchasePrice: 35, sellingPrice: 60, markupPercent: 71, updatedBy: "Alam Sher" }
    ],
    baseUnit: "KG",
    currentStock: 45,
    minStockAlert: 15,
    image: "/src/assets/images/farm_leafy_spinach_1793434098872.jpg",
    description: "Tender fresh green leaves with roots trimmed, washed and dewed.",
    isActive: true,
    updatedAt: (/* @__PURE__ */ new Date()).toISOString()
  },
  {
    id: "prod-5",
    name: "Green Bell Peppers (Shimla Mirch)",
    urduName: "\u0634\u0645\u0644\u06C1 \u0645\u0631\u0686",
    category: "Vegetables",
    sku: "VEG-CAP-05",
    purchasePrice: 110,
    sellingPrice: 160,
    previousPurchasePrice: 100,
    previousSellingPrice: 150,
    priceHistory: [
      { date: "2026-10-30T05:15:00Z", purchasePrice: 110, sellingPrice: 160, markupPercent: 45, updatedBy: "Alam Sher" }
    ],
    baseUnit: "KG",
    currentStock: 38,
    minStockAlert: 10,
    image: "/src/assets/images/fresh_vegetables_basket_1793434096925.jpg",
    description: "Crunchy firm green capsicums suitable for Chinese recipes and qeema.",
    isActive: true,
    updatedAt: (/* @__PURE__ */ new Date()).toISOString()
  },
  {
    id: "prod-6",
    name: "Fresh Ginger (China Adrak)",
    urduName: "\u0627\u062F\u0631\u06A9",
    category: "Spices",
    sku: "SPI-GIN-06",
    purchasePrice: 380,
    sellingPrice: 520,
    previousPurchasePrice: 360,
    previousSellingPrice: 500,
    priceHistory: [
      { date: "2026-10-30T05:15:00Z", purchasePrice: 380, sellingPrice: 520, markupPercent: 37, updatedBy: "Alam Sher" }
    ],
    baseUnit: "KG",
    currentStock: 18,
    minStockAlert: 8,
    image: "/src/assets/images/fresh_vegetables_basket_1793434096925.jpg",
    description: "Clean, plump unblemished fresh ginger rhizomes.",
    isActive: true,
    updatedAt: (/* @__PURE__ */ new Date()).toISOString()
  },
  {
    id: "prod-7",
    name: "Desi Garlic (Lehsan)",
    urduName: "\u062F\u06CC\u0633\u06CC \u0644\u06C1\u0633\u0646",
    category: "Spices",
    sku: "SPI-GAR-07",
    purchasePrice: 320,
    sellingPrice: 440,
    previousPurchasePrice: 300,
    previousSellingPrice: 420,
    priceHistory: [
      { date: "2026-10-30T05:15:00Z", purchasePrice: 320, sellingPrice: 440, markupPercent: 38, updatedBy: "Alam Sher" }
    ],
    baseUnit: "KG",
    currentStock: 22,
    minStockAlert: 8,
    image: "/src/assets/images/fresh_vegetables_basket_1793434096925.jpg",
    description: "Aromatic Desi garlic cloves, highly flavorful for authentic Pakistani karahis.",
    isActive: true,
    updatedAt: (/* @__PURE__ */ new Date()).toISOString()
  },
  {
    id: "prod-8",
    name: "Spicy Green Chilies (Hari Mirch)",
    urduName: "\u06C1\u0631\u06CC \u0645\u0631\u0686",
    category: "Spices",
    sku: "SPI-CHI-08",
    purchasePrice: 90,
    sellingPrice: 140,
    previousPurchasePrice: 80,
    previousSellingPrice: 130,
    priceHistory: [
      { date: "2026-10-30T05:15:00Z", purchasePrice: 90, sellingPrice: 140, markupPercent: 55, updatedBy: "Alam Sher" }
    ],
    baseUnit: "KG",
    currentStock: 14,
    minStockAlert: 5,
    image: "/src/assets/images/fresh_vegetables_basket_1793434096925.jpg",
    description: "Fresh crisp dark green chilies, medium spice.",
    isActive: true,
    updatedAt: (/* @__PURE__ */ new Date()).toISOString()
  },
  {
    id: "prod-9",
    name: "Tender Ladyfinger (Bhindi)",
    urduName: "\u0628\u06BE\u0646\u0688\u06CC",
    category: "Vegetables",
    sku: "VEG-OKRA-09",
    purchasePrice: 120,
    sellingPrice: 180,
    previousPurchasePrice: 110,
    previousSellingPrice: 170,
    priceHistory: [
      { date: "2026-10-30T05:15:00Z", purchasePrice: 120, sellingPrice: 180, markupPercent: 50, updatedBy: "Alam Sher" }
    ],
    baseUnit: "KG",
    currentStock: 28,
    minStockAlert: 10,
    image: "/src/assets/images/fresh_vegetables_basket_1793434096925.jpg",
    description: "Small tender green pods without fiber, snaps crisply.",
    isActive: true,
    updatedAt: (/* @__PURE__ */ new Date()).toISOString()
  },
  {
    id: "prod-10",
    name: "Farm Fresh Cucumbers (Khera)",
    urduName: "\u06A9\u06BE\u06CC\u0631\u0627",
    category: "Vegetables",
    sku: "VEG-CUC-10",
    purchasePrice: 60,
    sellingPrice: 95,
    previousPurchasePrice: 55,
    previousSellingPrice: 90,
    priceHistory: [
      { date: "2026-10-30T05:15:00Z", purchasePrice: 60, sellingPrice: 95, markupPercent: 58, updatedBy: "Alam Sher" }
    ],
    baseUnit: "KG",
    currentStock: 42,
    minStockAlert: 12,
    image: "/src/assets/images/fresh_vegetables_basket_1793434096925.jpg",
    description: "Crisp field-grown salad cucumbers with refreshing taste.",
    isActive: true,
    updatedAt: (/* @__PURE__ */ new Date()).toISOString()
  },
  {
    id: "prod-11",
    name: "Fresh Cauliflower (Phool Gobi)",
    urduName: "\u067E\u06BE\u0648\u0644 \u06AF\u0648\u0628\u06BE\u06CC",
    category: "Vegetables",
    sku: "VEG-CAU-11",
    purchasePrice: 70,
    sellingPrice: 110,
    previousPurchasePrice: 65,
    previousSellingPrice: 100,
    priceHistory: [
      { date: "2026-10-30T05:15:00Z", purchasePrice: 70, sellingPrice: 110, markupPercent: 57, updatedBy: "Alam Sher" }
    ],
    baseUnit: "KG",
    currentStock: 35,
    minStockAlert: 10,
    image: "/src/assets/images/fresh_vegetables_basket_1793434096925.jpg",
    description: "Dense, white tight florets protected with fresh green outer leaves.",
    isActive: true,
    updatedAt: (/* @__PURE__ */ new Date()).toISOString()
  },
  {
    id: "prod-12",
    name: "Homemade Mango Pickle (Aam Ka Achar)",
    urduName: "\u0622\u0645 \u06A9\u0627 \u0627\u0686\u0627\u0631",
    category: "Pickles",
    sku: "PCK-MAN-12",
    purchasePrice: 220,
    sellingPrice: 340,
    previousPurchasePrice: 200,
    previousSellingPrice: 320,
    priceHistory: [
      { date: "2026-10-25T08:00:00Z", purchasePrice: 220, sellingPrice: 340, markupPercent: 54, updatedBy: "Alam Sher" }
    ],
    baseUnit: "Pack",
    currentStock: 19,
    minStockAlert: 5,
    image: "/src/assets/images/fresh_vegetables_basket_1793434096925.jpg",
    description: "Traditional mustard oil Punjabi mango pickle with kalonji and methi seeds (500g jar).",
    isActive: true,
    updatedAt: (/* @__PURE__ */ new Date()).toISOString()
  }
];
var INITIAL_CUSTOMERS = [
  {
    id: "cust-1",
    name: "Mrs. Tahira Farhan",
    phone: "03008451290",
    whatsapp: "03008451290",
    address: "House 142-J, Phase 5, DHA",
    area: "DHA Phase 4-6",
    notes: "Regular customer. Preferred morning delivery around 7:30 AM before cooking.",
    totalOrders: 8,
    totalSpent: 12450,
    outstandingBalance: 0,
    ledger: [
      { id: "ledg-1", date: "2026-10-30T07:15:00Z", type: "Order", referenceId: "FQ-2026-1001", description: "Vegetable Order FQ-2026-1001", debit: 600, credit: 0, balanceAfter: 600 },
      { id: "ledg-2", date: "2026-10-30T07:30:00Z", type: "Payment", referenceId: "JC-8829104", description: "JazzCash Doorstep Payment", debit: 0, credit: 600, balanceAfter: 0 }
    ],
    createdAt: "2026-10-10T08:00:00Z"
  },
  {
    id: "cust-2",
    name: "Muhammad Usman Butt",
    phone: "03224891102",
    whatsapp: "03224891102",
    address: "B-Block, Near Jalal Sons, Gulberg II",
    area: "Gulberg (I, II, III)",
    notes: "Always checks tomato firmness. Pays via JazzCash/EasyPaisa after receipt.",
    totalOrders: 14,
    totalSpent: 21800,
    outstandingBalance: 735,
    ledger: [
      { id: "ledg-3", date: "2026-10-31T06:10:00Z", type: "Order", referenceId: "FQ-2026-1002", description: "Vegetable Order FQ-2026-1002", debit: 735, credit: 0, balanceAfter: 735 }
    ],
    createdAt: "2026-09-18T09:30:00Z"
  },
  {
    id: "cust-3",
    name: "Dr. Ayesha Tariq",
    phone: "03334125890",
    whatsapp: "03334125890",
    address: "House 78, Street 4, Model Town Block C",
    area: "Model Town",
    notes: "Requests extra fresh spinach and coriander bunches.",
    totalOrders: 5,
    totalSpent: 6720,
    outstandingBalance: 440,
    ledger: [
      { id: "ledg-4", date: "2026-10-31T07:00:00Z", type: "Order", referenceId: "FQ-2026-1003", description: "Vegetable Order FQ-2026-1003", debit: 440, credit: 0, balanceAfter: 440 }
    ],
    createdAt: "2026-10-15T11:15:00Z"
  },
  {
    id: "cust-4",
    name: "Rana Kamran",
    phone: "03159981244",
    whatsapp: "03159981244",
    address: "Plot 412, Sector F, Bahria Town",
    area: "Bahria Town Lahore",
    notes: "Weekend vegetable restocking order.",
    totalOrders: 3,
    totalSpent: 4890,
    outstandingBalance: 0,
    createdAt: "2026-10-22T06:45:00Z"
  }
];
var INITIAL_SUPPLIERS = [
  {
    id: "sup-1",
    name: "Haji Aslam Arat & Sabzi Commission Agent",
    phone: "03004289123",
    mandiLocation: "Shed 14, Badami Bagh Sabzi Mandi, Lahore",
    notes: "Daily supplier for Aloo, Pyaz, and bulk seasonal produce.",
    totalPurchasedAmount: 184500,
    totalPaidAmount: 17e4,
    outstandingPayable: 14500,
    ledger: [
      { id: "sledg-1", date: "2026-10-30T04:30:00Z", type: "Purchase", referenceId: "PO-2026-081", description: "Wholesale Purchase Batch", debit: 35e3, credit: 0, balanceAfter: 35e3 },
      { id: "sledg-2", date: "2026-10-30T05:00:00Z", type: "Payment", referenceId: "CASH-PAY-1", description: "Cash Paid to Mandi Shed", debit: 0, credit: 35e3, balanceAfter: 0 }
    ]
  },
  {
    id: "sup-2",
    name: "Chaudhry Riaz Organic Farms Okara",
    phone: "03137890123",
    mandiLocation: "Direct Farm Van Delivery (Ring Road Lahore Interchange)",
    notes: "Freshly harvested daily Palak, Dhaniya, Podina, and Desi vegetables.",
    totalPurchasedAmount: 92300,
    totalPaidAmount: 92300,
    outstandingPayable: 0
  },
  {
    id: "sup-3",
    name: "Malik Zafar Spices & Garlic Wholesale",
    phone: "03218844119",
    mandiLocation: "Akbari Mandi & Badami Bagh Spices Wing, Lahore",
    notes: "Adrak, Lehsan, Hari Mirch importer and distributor.",
    totalPurchasedAmount: 65400,
    totalPaidAmount: 6e4,
    outstandingPayable: 5400
  }
];
var INITIAL_ORDERS = [
  {
    id: "FQ-2026-1001",
    customerId: "cust-1",
    customerName: "Mrs. Tahira Farhan",
    customerPhone: "03008451290",
    customerWhatsapp: "03008451290",
    deliveryAddress: "House 142-J, Phase 5, DHA, Lahore",
    deliveryArea: "DHA Phase 4-6",
    items: [
      {
        productId: "prod-1",
        productName: "Red Tomatoes (Tamatar)",
        urduName: "\u0679\u0645\u0627\u0679\u0631",
        selectedUnit: "2 KG",
        quantity: 1,
        unitPrice: 180,
        purchasePrice: 130,
        total: 180
      },
      {
        productId: "prod-2",
        productName: "Fresh Harvest Potatoes (Aloo)",
        urduName: "\u0622\u0644\u0648",
        selectedUnit: "5 KG",
        quantity: 1,
        unitPrice: 350,
        purchasePrice: 225,
        total: 350
      },
      {
        productId: "prod-4",
        productName: "Desi Organic Spinach (Palak)",
        urduName: "\u062F\u06CC\u0633\u06CC \u067E\u0627\u0644\u06A9",
        selectedUnit: "1 KG",
        quantity: 2,
        unitPrice: 60,
        purchasePrice: 35,
        total: 120
      }
    ],
    subtotal: 650,
    discount: 50,
    vegetableTotal: 600,
    deliveryCharges: 150,
    grandTotal: 750,
    orderStatus: "Delivered",
    statusHistory: [
      { status: "New Order", timestamp: "2026-10-30T06:30:00Z", changedBy: "POS Terminal" },
      { status: "Preparing", timestamp: "2026-10-30T06:45:00Z", changedBy: "Packing Staff" },
      { status: "Out for Delivery", timestamp: "2026-10-30T07:00:00Z", changedBy: "Dispatch Lead" },
      { status: "Delivered", timestamp: "2026-10-30T07:15:00Z", changedBy: "Bilal Ahmed (Rider)" }
    ],
    paymentStatus: "Paid",
    paymentMethod: "JazzCash",
    paymentReference: "JC-8829104",
    paidAmount: 600,
    payments: [
      { id: "pay-1", date: "2026-10-30T07:20:00Z", amount: 600, paymentMethod: "JazzCash", reference: "JC-8829104", recordedBy: "Alam Sher" }
    ],
    deliveryPartner: "Dogar Sabzi Own Rider",
    riderName: "Bilal Ahmed",
    riderPhone: "03219482110",
    deliverySlot: "Regular (5:00 AM - 11:00 AM)",
    orderDate: "2026-10-30T07:15:00Z",
    notes: "Customer verified freshness at door and paid via JazzCash.",
    createdAt: "2026-10-30T06:30:00Z"
  },
  {
    id: "FQ-2026-1002",
    customerId: "cust-2",
    customerName: "Muhammad Usman Butt",
    customerPhone: "03224891102",
    customerWhatsapp: "03224891102",
    deliveryAddress: "B-Block, Near Jalal Sons, Gulberg II, Lahore",
    deliveryArea: "Gulberg (I, II, III)",
    items: [
      {
        productId: "prod-3",
        productName: "Red Onions (Pyaz)",
        urduName: "\u067E\u06CC\u0627\u0632",
        selectedUnit: "2 KG",
        quantity: 1,
        unitPrice: 350,
        purchasePrice: 260,
        total: 350
      },
      {
        productId: "prod-6",
        productName: "Fresh Ginger (China Adrak)",
        urduName: "\u0627\u062F\u0631\u06A9",
        selectedUnit: "250 Gram",
        quantity: 1,
        unitPrice: 130,
        purchasePrice: 95,
        total: 130
      },
      {
        productId: "prod-7",
        productName: "Desi Garlic (Lehsan)",
        urduName: "\u062F\u06CC\u0633\u06CC \u0644\u06C1\u0633\u0646",
        selectedUnit: "500 Gram",
        quantity: 1,
        unitPrice: 220,
        purchasePrice: 160,
        total: 220
      },
      {
        productId: "prod-8",
        productName: "Spicy Green Chilies (Hari Mirch)",
        urduName: "\u06C1\u0631\u06CC \u0645\u0631\u0686",
        selectedUnit: "250 Gram",
        quantity: 1,
        unitPrice: 35,
        purchasePrice: 22.5,
        total: 35
      }
    ],
    subtotal: 735,
    discount: 0,
    vegetableTotal: 735,
    deliveryCharges: 150,
    grandTotal: 885,
    orderStatus: "Out for Delivery",
    statusHistory: [
      { status: "New Order", timestamp: "2026-10-31T05:20:00Z", changedBy: "POS Terminal" },
      { status: "Preparing", timestamp: "2026-10-31T05:40:00Z", changedBy: "Packing Staff" },
      { status: "Out for Delivery", timestamp: "2026-10-31T06:10:00Z", changedBy: "Dispatch Lead" }
    ],
    paymentStatus: "Pending Collection",
    paymentMethod: "EasyPaisa",
    paidAmount: 0,
    deliveryPartner: "Yango",
    riderName: "Tariq Mehmood (Yango)",
    riderPhone: "03124589921",
    deliverySlot: "Regular (5:00 AM - 11:00 AM)",
    orderDate: "2026-10-31T06:10:00Z",
    notes: "Out for delivery. Customer will check quality and pay via EasyPaisa.",
    createdAt: "2026-10-31T05:20:00Z"
  },
  {
    id: "FQ-2026-1003",
    customerId: "cust-3",
    customerName: "Dr. Ayesha Tariq",
    customerPhone: "03334125890",
    customerWhatsapp: "03334125890",
    deliveryAddress: "House 78, Street 4, Model Town Block C, Lahore",
    deliveryArea: "Model Town",
    items: [
      {
        productId: "prod-1",
        productName: "Red Tomatoes (Tamatar)",
        urduName: "\u0679\u0645\u0627\u0679\u0631",
        selectedUnit: "1 KG",
        quantity: 2,
        unitPrice: 90,
        purchasePrice: 65,
        total: 180
      },
      {
        productId: "prod-5",
        productName: "Green Bell Peppers (Shimla Mirch)",
        urduName: "\u0634\u0645\u0644\u06C1 \u0645\u0631\u0686",
        selectedUnit: "500 Gram",
        quantity: 1,
        unitPrice: 80,
        purchasePrice: 55,
        total: 80
      },
      {
        productId: "prod-9",
        productName: "Tender Ladyfinger (Bhindi)",
        urduName: "\u0628\u06BE\u0646\u0688\u06CC",
        selectedUnit: "1 KG",
        quantity: 1,
        unitPrice: 180,
        purchasePrice: 120,
        total: 180
      }
    ],
    subtotal: 440,
    discount: 0,
    vegetableTotal: 440,
    deliveryCharges: 120,
    grandTotal: 560,
    orderStatus: "Ready for Delivery",
    statusHistory: [
      { status: "New Order", timestamp: "2026-10-31T06:40:00Z", changedBy: "POS Terminal" },
      { status: "Ready for Delivery", timestamp: "2026-10-31T07:00:00Z", changedBy: "Packing Staff" }
    ],
    paymentStatus: "Unpaid",
    paymentMethod: "JazzCash",
    paidAmount: 0,
    deliveryPartner: "inDrive",
    deliverySlot: "Regular (5:00 AM - 11:00 AM)",
    orderDate: "2026-10-31T07:00:00Z",
    notes: "Packed in eco-friendly ventilated paper bags.",
    createdAt: "2026-10-31T06:40:00Z"
  }
];
var INITIAL_PURCHASES = [
  {
    id: "PO-2026-081",
    supplierId: "sup-1",
    supplierName: "Haji Aslam Arat & Sabzi Commission Agent",
    purchaseDate: "2026-10-30T04:30:00Z",
    items: [
      {
        productId: "prod-1",
        productName: "Red Tomatoes (Tamatar)",
        quantity: 100,
        unitRate: 65,
        total: 6500
      },
      {
        productId: "prod-2",
        productName: "Fresh Harvest Potatoes (Aloo)",
        quantity: 200,
        unitRate: 45,
        total: 9e3
      },
      {
        productId: "prod-3",
        productName: "Red Onions (Pyaz)",
        quantity: 150,
        unitRate: 130,
        total: 19500
      }
    ],
    totalAmount: 35e3,
    paidAmount: 35e3,
    paymentStatus: "Paid",
    paymentMethod: "Cash",
    notes: "Morning wholesale mandi auction batch at Badami Bagh."
  },
  {
    id: "PO-2026-082",
    supplierId: "sup-2",
    supplierName: "Chaudhry Riaz Organic Farms Okara",
    purchaseDate: "2026-10-31T04:15:00Z",
    items: [
      {
        productId: "prod-4",
        productName: "Desi Organic Spinach (Palak)",
        quantity: 50,
        unitRate: 35,
        total: 1750
      },
      {
        productId: "prod-9",
        productName: "Tender Ladyfinger (Bhindi)",
        quantity: 30,
        unitRate: 120,
        total: 3600
      }
    ],
    totalAmount: 5350,
    paidAmount: 5350,
    paymentStatus: "Paid",
    paymentMethod: "Bank Transfer",
    notes: "Farm-fresh leafy greens directly from Okara bypass truck."
  }
];
var INITIAL_EXPENSES = [
  {
    id: "exp-1",
    date: "2026-10-30T10:00:00Z",
    category: "Packaging",
    description: "Dogar Sabzi branded ventilated kraft paper produce bags (500 pcs)",
    amount: 3200,
    paymentMethod: "Cash",
    reference: "PKG-INV-441"
  },
  {
    id: "exp-2",
    date: "2026-10-30T11:30:00Z",
    category: "Fuel",
    description: "Fuel allowance for morning delivery van & inspection motorbike",
    amount: 2500,
    paymentMethod: "Cash",
    reference: "PSO-Gulberg-Receipt"
  },
  {
    id: "exp-3",
    date: "2026-10-31T06:00:00Z",
    category: "Labour",
    description: "Morning vegetable sorting, trimming, and weight packing labor",
    amount: 2e3,
    paymentMethod: "Cash",
    reference: "Daily-Shift-1"
  },
  {
    id: "exp-4",
    date: "2026-10-28T14:00:00Z",
    category: "Marketing",
    description: "Meta WhatsApp ad campaign targeting DHA & Gulberg residents",
    amount: 5e3,
    paymentMethod: "Bank Transfer",
    reference: "FB-ADS-OCT"
  }
];
var CURRENT_USER = {
  id: "usr-1",
  name: "Alam Sher (Owner)",
  role: "Admin",
  phone: "03214650552",
  email: "muqadass001@gmail.com"
};

// server.ts
dotenv.config();
var __filename = fileURLToPath(import.meta.url);
var __dirname = path.dirname(__filename);
var app = express();
var PORT = process.env.PORT || 3e3;
var DATA_DIR = path.join(__dirname, "data");
var DB_FILE = path.join(DATA_DIR, "freshqoot_database.json");
app.use(express.json({ limit: "20mb" }));
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}
function getInitialDatabase() {
  return {
    products: INITIAL_PRODUCTS,
    customers: INITIAL_CUSTOMERS,
    suppliers: INITIAL_SUPPLIERS,
    orders: INITIAL_ORDERS,
    purchases: INITIAL_PURCHASES,
    expenses: INITIAL_EXPENSES,
    inventoryMovements: [
      {
        id: "mov-1",
        productId: "prod-1",
        productName: "Red Tomatoes (Tamatar)",
        type: "Initial Stock",
        quantity: 120,
        unit: "KG",
        date: (/* @__PURE__ */ new Date()).toISOString(),
        notes: "Warehouse starting inventory"
      }
    ],
    settings: INITIAL_SETTINGS,
    currentUser: CURRENT_USER,
    lastUpdated: (/* @__PURE__ */ new Date()).toISOString()
  };
}
function loadDatabase() {
  try {
    if (fs.existsSync(DB_FILE)) {
      const data = fs.readFileSync(DB_FILE, "utf-8");
      return JSON.parse(data);
    }
  } catch (err) {
    console.error("Error reading db.json, reinitializing:", err);
  }
  const initDb = getInitialDatabase();
  fs.writeFileSync(DB_FILE, JSON.stringify(initDb, null, 2), "utf-8");
  return initDb;
}
function saveDatabase(dbData) {
  try {
    dbData.lastUpdated = (/* @__PURE__ */ new Date()).toISOString();
    fs.writeFileSync(DB_FILE, JSON.stringify(dbData, null, 2), "utf-8");
    return true;
  } catch (err) {
    console.error("Failed to save to db.json:", err);
    return false;
  }
}
app.get("/api/health", (req, res) => {
  res.json({ status: "ok", time: (/* @__PURE__ */ new Date()).toISOString() });
});
app.get("/api/db", (req, res) => {
  const db = loadDatabase();
  res.json(db);
});
app.post("/api/db/save", (req, res) => {
  const dbData = req.body;
  if (!dbData || !dbData.products || !dbData.orders) {
    return res.status(400).json({ error: "Invalid database payload" });
  }
  const ok = saveDatabase(dbData);
  if (ok) {
    res.json({ success: true, timestamp: (/* @__PURE__ */ new Date()).toISOString() });
  } else {
    res.status(500).json({ error: "Failed to write to persistent database" });
  }
});
app.post("/api/db/reset", (req, res) => {
  const initDb = getInitialDatabase();
  const ok = saveDatabase(initDb);
  if (ok) {
    res.json({ success: true, db: initDb });
  } else {
    res.status(500).json({ error: "Failed to reset database" });
  }
});
app.post("/api/db/import", (req, res) => {
  try {
    const importPayload = req.body;
    if (!importPayload.products || !Array.isArray(importPayload.products)) {
      return res.status(400).json({ error: "Invalid backup schema: missing products collection" });
    }
    const current = loadDatabase();
    const merged = {
      ...current,
      ...importPayload,
      lastUpdated: (/* @__PURE__ */ new Date()).toISOString()
    };
    saveDatabase(merged);
    res.json({ success: true, db: merged });
  } catch (err) {
    res.status(400).json({ error: "Failed to parse import data" });
  }
});
async function startServer() {
  const isDev = process.env.NODE_ENV !== "production";
  if (isDev) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa"
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(__dirname, "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }
  app.listen(PORT, () => {
    console.log(`Dogar Sabzi Server running on http://0.0.0.0:${PORT}`);
  });
}
startServer();
