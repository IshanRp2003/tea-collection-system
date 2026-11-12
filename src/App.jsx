
import { useState, useEffect } from "react";
import {
  collection,
  doc,
  setDoc,
  updateDoc,
  addDoc,
  onSnapshot,
  serverTimestamp,
} from "firebase/firestore";
import { signOut } from "firebase/auth";
import { auth, db } from "./firebase";
import "./App.css";

// Local date: YYYY-MM-DD
function getToday() {
  const date = new Date();

  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function App({ theme, toggleTheme }) {
  const [page, setPage] = useState("Dashboard");

  // Firebase data
  const [suppliers, setSuppliers] = useState([]);

  const [supplierSearch, setSupplierSearch] = useState("");

  const [teaCollections, setTeaCollections] = useState([]);
  const [corrections, setCorrections] = useState([]);
  const [correctionsLoaded, setCorrectionsLoaded] = useState(false);
  const [editingCollection, setEditingCollection] = useState(null);
  const [correctedWeight, setCorrectedWeight] = useState("");
  const [correctionReason, setCorrectionReason] = useState("");

  const [suppliersLoaded, setSuppliersLoaded] = useState(false);
  const [collectionsLoaded, setCollectionsLoaded] = useState(false);
  const [dataError, setDataError] = useState("");

  // Supplier form
  const [supplierId, setSupplierId] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");

  // Edit supplier form
  const [editingSupplier, setEditingSupplier] = useState(null);
  const [editName, setEditName] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [editAddress, setEditAddress] = useState("");

  // Collection form
  const [selectedSupplier, setSelectedSupplier] = useState("");
  const [collectionSupplierSearch, setCollectionSupplierSearch] = useState("");
  const [collectionDate, setCollectionDate] = useState(getToday());
  const [weight, setWeight] = useState("");

  // Reports
  const [selectedMonth, setSelectedMonth] = useState(
    getToday().slice(0, 7)
  );

  const [selectedReportSupplier, setSelectedReportSupplier] = useState("");

  const [saving, setSaving] = useState(false);
  const [exporting, setExporting] = useState(null);

  // Load suppliers from Firebase
  useEffect(() => {
    const unsubscribe = onSnapshot(
      collection(db, "suppliers"),
      (snapshot) => {
        const list = snapshot.docs.map((document) => ({
          ...document.data(),
          id: document.id,
        }));

        setSuppliers(list);
        setSuppliersLoaded(true);
      },
      (error) => {
        console.error("Supplier loading error:", error.code);
        setDataError("Unable to load suppliers: " + error.code);
      }
    );

    return () => unsubscribe();
  }, []);

  // Load tea collection records
  useEffect(() => {
    const unsubscribe = onSnapshot(
      collection(db, "teaCollections"),
      (snapshot) => {
        const list = snapshot.docs.map((document) => ({
          ...document.data(),
          id: document.id,
        }));

        setTeaCollections(list);
        setCollectionsLoaded(true);
      },
      (error) => {
        console.error("Collection loading error:", error.code);
        setDataError("Unable to load tea collections: " + error.code);
      }
    );

    return () => unsubscribe();
  }, []);

  // Subscribe to immutable collection corrections. Each correction document ID
  // equals its original tea collection document ID.
  useEffect(() => {
    const unsubscribe = onSnapshot(
      collection(db, "collectionCorrections"),
      (snapshot) => {
        setCorrections(snapshot.docs.map((item) => ({
          ...item.data(),
          id: item.id,
        })));
        setCorrectionsLoaded(true);
      },
      (error) => {
        console.error("Correction loading error:", error.code);
        setDataError("Unable to load corrections: " + error.code);
      }
    );
    return () => unsubscribe();
  }, []);

  // Add Supplier
  const addSupplier = async (e) => {
    e.preventDefault();

    const id = supplierId.trim();

    if (!id || !name.trim()) {
      alert("Enter Supplier ID and Name");
      return;
    }

    if (!/^[A-Za-z0-9_-]+$/.test(id)) {
      alert("Supplier ID can contain letters, numbers, _ and -");
      return;
    }

    if (!suppliersLoaded) {
      alert("Suppliers are not loaded yet.");
      return;
    }

    if (
      suppliers.some(
        (s) => s.id.toLowerCase() === id.toLowerCase()
      )
    ) {
      alert("Supplier ID already exists!");
      return;
    }

    setSaving(true);

    try {
      await setDoc(doc(db, "suppliers", id), {
        id,
        name: name.trim(),
        phone: phone.trim(),
        address: address.trim(),
      });

      alert("Supplier saved successfully!");

      setSupplierId("");
      setName("");
      setPhone("");
      setAddress("");
    } catch (error) {
      console.error("Supplier save error:", error.code);
      alert("Failed to save supplier: " + error.code);
    } finally {
      setSaving(false);
    }
  };

  // Edit supplier details without changing their ID
  const startEdit = (supplier) => {
    setEditingSupplier(supplier.id);
    setEditName(supplier.name || "");
    setEditPhone(supplier.phone || "");
    setEditAddress(supplier.address || "");
  };

  const cancelEdit = () => {
    setEditingSupplier(null);
    setEditName("");
    setEditPhone("");
    setEditAddress("");
  };

  const saveEdit = async (e) => {
    e.preventDefault();
    if (!editingSupplier || !editName.trim()) {
      alert("Supplier name is required.");
      return;
    }

    setSaving(true);
    try {
      await updateDoc(doc(db, "suppliers", editingSupplier), {
        name: editName.trim(),
        phone: editPhone.trim(),
        address: editAddress.trim(),
      });
      cancelEdit();
      alert("Supplier updated successfully!");
    } catch (error) {
      console.error("Supplier update error:", error.code);
      alert("Supplier update failed: " + error.code);
    } finally {
      setSaving(false);
    }
  };

  // Save a daily tea collection record
  const addCollection = async (e) => {
    e.preventDefault();

    const numericWeight = Number(weight);

    if (!selectedSupplier || !collectionDate) {
      alert("Please select supplier and date.");
      return;
    }

    if (
      weight.trim() === "" ||
      !Number.isFinite(numericWeight) ||
      numericWeight <= 0 ||
      numericWeight > 10000
    ) {
      alert("Please enter a valid weight (0 to 10000 kg).");
      return;
    }

    if (!suppliers.some((s) => s.id === selectedSupplier)) {
      alert("Please select a registered supplier.");
      return;
    }

    setSaving(true);

    try {
      await addDoc(collection(db, "teaCollections"), {
        supplierId: selectedSupplier,
        date: collectionDate,
        weightKg: numericWeight,
        createdAt: serverTimestamp(),
      });

      alert("Tea collection saved successfully!");

      setWeight("");
    } catch (error) {
      console.error("Collection save error:", error.code);
      alert("Failed to save collection: " + error.code);
    } finally {
      setSaving(false);
    }
  };

  const correctionById = new Map(
    corrections.map((correction) => [correction.id, correction])
  );

  const effectiveWeight = (record) =>
    Number(correctionById.get(record.id)?.correctedWeightKg ?? record.weightKg);

  // Current rules allow exactly one append-only correction per original record.
  const startCorrection = (record) => {
    if (!correctionsLoaded) {
      alert("Corrections are still loading.");
      return;
    }
    if (correctionById.has(record.id)) {
      alert("This record has already been corrected once.");
      return;
    }
    setEditingCollection(record);
    setCorrectedWeight(String(record.weightKg));
    setCorrectionReason("");
  };

  const cancelCorrection = () => {
    setEditingCollection(null);
    setCorrectedWeight("");
    setCorrectionReason("");
  };

  const saveCorrection = async (event) => {
    event.preventDefault();
    if (!editingCollection || !auth.currentUser || !correctionsLoaded) return;
    if (correctionById.has(editingCollection.id)) {
      alert("This collection has already been corrected.");
      return;
    }
    const newWeight = Number(correctedWeight);
    if (!Number.isFinite(newWeight) || newWeight <= 0 || newWeight > 10000) {
      alert("Enter a weight greater than 0 and at most 10000 kg.");
      return;
    }
    if (newWeight === Number(editingCollection.weightKg)) {
      alert("Corrected weight must differ from the original weight.");
      return;
    }
    const reason = correctionReason.trim();
    if (reason.length < 3 || reason.length > 500) {
      alert("Enter a correction reason between 3 and 500 characters.");
      return;
    }
    setSaving(true);
    try {
      await setDoc(doc(db, "collectionCorrections", editingCollection.id), {
        supplierId: editingCollection.supplierId,
        originalWeightKg: Number(editingCollection.weightKg),
        correctedWeightKg: newWeight,
        reason,
        correctedAt: serverTimestamp(),
        correctedBy: auth.currentUser.uid,
      });
      cancelCorrection();
      alert("Correction saved! Original record has been preserved.");
    } catch (error) {
      console.error("Correction save error:", error.code);
      alert("Correction failed: " + error.code);
    } finally {
      setSaving(false);
    }
  };

  // Calculate dashboard totals
  const today = getToday();
  const currentMonth = today.slice(0, 7);

  const todayTotal = teaCollections
    .filter((record) => record.date === today)
    .reduce(
      (total, record) => total + effectiveWeight(record),
      0
    );

  const monthlyTotal = teaCollections
    .filter((record) => record.date?.startsWith(currentMonth))
    .reduce(
      (total, record) => total + effectiveWeight(record),
      0
    );

  // Selected month report
  const monthlyRecords = teaCollections.filter(
    (record) => record.date?.startsWith(selectedMonth)
  );

  const supplierReports = suppliers.map((supplier) => {
    const records = monthlyRecords.filter(
      (record) => record.supplierId === supplier.id
    );

    return {
      ...supplier,
      deliveries: records.length,
      totalKg: records.reduce(
        (total, record) => total + effectiveWeight(record),
        0
      ),
    };
  });

  const reportTotal = monthlyRecords.reduce(
    (total, record) => total + effectiveWeight(record),
    0
  );

  // Individual supplier report uses the same correction-aware weight calculation.
  const individualSupplier = suppliers.find(
    (supplier) => supplier.id === selectedReportSupplier
  );
  const individualRecords = monthlyRecords
    .filter((record) => record.supplierId === selectedReportSupplier)
    .sort((a, b) => (a.date || "").localeCompare(b.date || ""));
  const individualTotal = individualRecords.reduce(
    (total, record) => total + effectiveWeight(record),
    0
  );

  // Report data uses effective (corrected) weights, matching the Monthly Reports UI.
  const exportReady =
    suppliersLoaded && collectionsLoaded && correctionsLoaded && !dataError;

  const exportExcel = async () => {
    if (!exportReady || exporting) return;
    setExporting("excel");
    try {
      // Loaded only when needed, keeping the initial app bundle smaller.
      const { default: writeExcelFile } = await import("write-excel-file/browser");
      const heading = (value) => ({
        value,
        fontWeight: "bold",
        backgroundColor: "#174D36",
        textColor: "#FFFFFF",
      });
      const numberCell = (value) => ({
        value: Number(value.toFixed(2)),
        format: "0.00",
      });

      const summaryRows = [
        ["TeaCollect - Monthly Tea Collection Report"],
        ["Month", selectedMonth],
        ["Factory Total (kg)", numberCell(reportTotal)],
        [],
        [
          heading("Supplier ID"),
          heading("Supplier Name"),
          heading("Deliveries"),
          heading("Total Weight (kg)"),
        ],
        ...supplierReports.map((supplier) => [
          supplier.id,
          supplier.name,
          supplier.deliveries,
          numberCell(supplier.totalKg),
        ]),
        ["FACTORY TOTAL", "", monthlyRecords.length, numberCell(reportTotal)],
      ];

      const detailedRows = [
        [
          heading("Date"),
          heading("Supplier ID"),
          heading("Supplier Name"),
          heading("Original (kg)"),
          heading("Final (kg)"),
          heading("Status"),
          heading("Correction Reason"),
        ],
        ...[...monthlyRecords]
          .sort((a, b) => (a.date || "").localeCompare(b.date || ""))
          .map((record) => {
            const supplier = suppliers.find((s) => s.id === record.supplierId);
            const correction = correctionById.get(record.id);
            return [
              record.date,
              record.supplierId,
              supplier?.name || "Unknown supplier",
              numberCell(Number(record.weightKg)),
              numberCell(effectiveWeight(record)),
              correction ? "Corrected" : "Original",
              correction?.reason || "",
            ];
          }),
      ];

      await writeExcelFile([
        {
          sheet: "Monthly Summary",
          data: summaryRows,
          columns: [{ width: 23 }, { width: 30 }, { width: 15 }, { width: 23 }],
          stickyRowsCount: 5,
        },
        {
          sheet: "Collection Details",
          data: detailedRows,
          columns: [
            { width: 17 }, { width: 19 }, { width: 28 },
            { width: 19 }, { width: 19 }, { width: 16 }, { width: 42 },
          ],
          stickyRowsCount: 1,
        },
      ]).toFile(`TeaCollect_Monthly_${selectedMonth}.xlsx`);
    } catch (error) {
      console.error("Excel export failed:", error);
      alert("Excel export failed. Please check the installed packages.");
    } finally {
      setExporting(null);
    }
  };

  const exportPDF = async () => {
    if (!exportReady || exporting) return;
    setExporting("pdf");
    try {
      const [{ jsPDF }, { autoTable }] = await Promise.all([
        import("jspdf"),
        import("jspdf-autotable"),
      ]);
      const pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
      pdf.setTextColor(23, 77, 54);
      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(17);
      pdf.text("TeaCollect - Monthly Tea Collection Report", 14, 19);
      pdf.setFont("helvetica", "normal");
      pdf.setFontSize(11);
      pdf.text(`Month: ${selectedMonth}`, 14, 29);
      pdf.text(`Factory Monthly Total: ${reportTotal.toFixed(2)} kg`, 14, 36);
      pdf.setTextColor(65, 70, 65);
      pdf.setFontSize(9);
      pdf.text("Totals use corrected weights when a correction exists.", 14, 43);

      autoTable(pdf, {
        startY: 50,
        margin: { left: 14, right: 14 },
        theme: "striped",
        head: [["Supplier ID", "Supplier Name", "Deliveries", "Total Weight (kg)"]],
        body: supplierReports.map((supplier) => [
          supplier.id,
          supplier.name,
          String(supplier.deliveries),
          supplier.totalKg.toFixed(2),
        ]),
        foot: [["FACTORY TOTAL", "", String(monthlyRecords.length), reportTotal.toFixed(2)]],
        headStyles: { fillColor: [23, 77, 54] },
        footStyles: { fillColor: [232, 243, 235], textColor: [23, 77, 54], fontStyle: "bold" },
        alternateRowStyles: { fillColor: [246, 250, 247] },
        styles: { font: "helvetica", fontSize: 10, cellPadding: 3 },
        columnStyles: { 2: { halign: "right" }, 3: { halign: "right" } },
      });

      pdf.save(`TeaCollect_Monthly_${selectedMonth}.pdf`);
    } catch (error) {
      console.error("PDF export failed:", error);
      alert("PDF export failed. Please check the installed packages.");
    } finally {
      setExporting(null);
    }
  };

  const exportIndividualExcel = async () => {
    if (!exportReady || exporting || !individualSupplier) return;
    setExporting("individualExcel");
    try {
      const { default: writeExcelFile } = await import("write-excel-file/browser");
      const header = (value) => ({
        value,
        fontWeight: "bold",
        backgroundColor: "#174D36",
        textColor: "#FFFFFF",
      });
      const numberCell = (value) => ({
        value: Number(value.toFixed(2)), format: "0.00",
      });
      const rows = [
        ["TeaCollect - Individual Supplier Monthly Report"],
        ["Month", selectedMonth],
        ["Supplier ID", individualSupplier.id],
        ["Supplier Name", individualSupplier.name],
        ["Deliveries", individualRecords.length],
        ["Monthly Total (kg)", numberCell(individualTotal)],
        [],
        [header("Date"), header("Original (kg)"), header("Final (kg)"), header("Status"), header("Correction Reason")],
        ...individualRecords.map((record) => {
          const correction = correctionById.get(record.id);
          return [
            record.date,
            numberCell(Number(record.weightKg)),
            numberCell(effectiveWeight(record)),
            correction ? "Corrected" : "Original",
            correction?.reason || "",
          ];
        }),
        ["MONTHLY TOTAL", "", numberCell(individualTotal)],
      ];
      await writeExcelFile(rows, {
        columns: [{ width: 25 }, { width: 23 }, { width: 23 }, { width: 18 }, { width: 45 }],
        fileName: `TeaCollect_${individualSupplier.id}_${selectedMonth}.xlsx`,
      });
    } catch (error) {
      console.error("Individual Excel export failed:", error);
      alert("Unable to export individual Excel report.");
    } finally {
      setExporting(null);
    }
  };

  const exportIndividualPDF = async () => {
    if (!exportReady || exporting || !individualSupplier) return;
    setExporting("individualPDF");
    try {
      const [{ jsPDF }, { autoTable }] = await Promise.all([
        import("jspdf"),
        import("jspdf-autotable"),
      ]);
      const pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
      pdf.setTextColor(23, 77, 54);
      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(16);
      pdf.text("TeaCollect - Individual Supplier Monthly Report", 14, 19);
      pdf.setFont("helvetica", "normal");
      pdf.setFontSize(11);
      pdf.text(`Supplier: ${individualSupplier.id} - ${individualSupplier.name}`, 14, 30);
      pdf.text(`Month: ${selectedMonth}`, 14, 38);
      pdf.text(`Deliveries: ${individualRecords.length}`, 14, 46);
      pdf.text(`Monthly Total: ${individualTotal.toFixed(2)} kg`, 14, 54);
      pdf.setFontSize(9);
      pdf.text("Final weights include approved corrections.", 14, 62);
      autoTable(pdf, {
        startY: 68,
        margin: { left: 14, right: 14 },
        theme: "striped",
        head: [["Date", "Original (kg)", "Final (kg)", "Status"]],
        body: individualRecords.map((record) => [
          record.date,
          Number(record.weightKg).toFixed(2),
          effectiveWeight(record).toFixed(2),
          correctionById.has(record.id) ? "Corrected" : "Original",
        ]),
        foot: [["MONTHLY TOTAL", "", individualTotal.toFixed(2), ""]],
        headStyles: { fillColor: [23, 77, 54] },
        footStyles: { fillColor: [232, 243, 235], textColor: [23, 77, 54], fontStyle: "bold" },
        styles: { font: "helvetica", fontSize: 10, cellPadding: 3 },
      });
      pdf.save(`TeaCollect_${individualSupplier.id}_${selectedMonth}.pdf`);
    } catch (error) {
      console.error("Individual PDF export failed:", error);
      alert("Unable to export individual PDF report.");
    } finally {
      setExporting(null);
    }
  };

  // Filter the Add Collection supplier list by ID or name.
  const normalizedCollectionSearch = collectionSupplierSearch.trim().toLowerCase();
  const matchingCollectionSuppliers = suppliers.filter((supplier) =>
    String(supplier.id ?? "").toLowerCase().includes(normalizedCollectionSearch) ||
    String(supplier.name ?? "").toLowerCase().includes(normalizedCollectionSearch)
  );

  const menus = [
    "Dashboard",
    "Suppliers",
    "Add Collection",
    "Monthly Reports",
    "Individual Supplier Report",
  ];

  return (
    
<div className={`app ${theme}`}>

      {/* Sidebar */}
      <aside className="sidebar">
        <h2>🍃 TeaCollect</h2>
        <p>Factory Management</p>

        <nav>
          {menus.map((item) => (
            <button
              key={item}
              type="button"
              className={page === item ? "active" : ""}
              onClick={() => setPage(item)}
            >
              {item}
            </button>
          ))}
        </nav>

        <button
          type="button"
          className="logout-btn"
          onClick={async () => {
            try {
              await signOut(auth);
            } catch (error) {
              console.error("Logout failed:", error.code);
              alert("Logout failed. Please try again.");
            }
          }}
        >
          Logout
        </button>
      </aside>

      {/* Main Content */}
      <main className="content">
        
<div className="page-header">
  <h1>{page}</h1>

  <button
    type="button"
    className="theme-toggle"
    onClick={toggleTheme}
    aria-label={
      theme === "light"
        ? "Switch to dark mode"
        : "Switch to light mode"
    }
    aria-pressed={theme === "dark"}
  >
    {theme === "light" ? "🌙 Dark Mode" : "☀️ Light Mode"}
  </button>
</div>

        <p>Tea Leaf Collection Management System</p>

        {dataError && (
          <p className="data-error" role="alert">
            {dataError}
          </p>
        )}

        {/* Dashboard */}
        {page === "Dashboard" && (
          <div className="cards">
            <div className="card">
              <h3>Total Suppliers</h3>
              <h2>
                {suppliersLoaded ? suppliers.length : "Loading..."}
              </h2>
            </div>

            <div className="card">
              <h3>Today's Collection</h3>
              <h2>
                {collectionsLoaded && correctionsLoaded
                  ? `${todayTotal.toFixed(2)} kg`
                  : "Loading..."}
              </h2>
            </div>

            <div className="card">
              <h3>Monthly Collection</h3>
              <h2>
                {collectionsLoaded && correctionsLoaded
                  ? `${monthlyTotal.toFixed(2)} kg`
                  : "Loading..."}
              </h2>
            </div>
          </div>
        )}

        {/* Suppliers Page */}
        {page === "Suppliers" && (
          <div className="card">
            <h2>Register New Supplier</h2>

            <form
              className="supplier-form"
              onSubmit={addSupplier}
            >
              <input
                type="text"
                placeholder="Supplier ID"
                value={supplierId}
                onChange={(e) => setSupplierId(e.target.value)}
                required
              />

              <input
                type="text"
                placeholder="Supplier Name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />

              <input
                type="tel"
                placeholder="Phone Number"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />

              <input
                type="text"
                placeholder="Address"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
              />

              <button
                type="submit"
                className="save-btn"
                disabled={saving || !suppliersLoaded || !!dataError}
              >
                {saving ? "Saving..." : "Add Supplier"}
              </button>
            </form>

            <h2>Registered Suppliers</h2>
            

<input
  type="text"
  className="supplier-search"
  placeholder="Search by Supplier ID or Name..."
  value={supplierSearch}
  onChange={(e) => setSupplierSearch(e.target.value)}
/>



            <div className="table-wrapper">
              <table>
                <thead>
                  <tr>
                    <th>Supplier ID</th>
                    <th>Name</th>
                    <th>Phone</th>
                    <th>Address</th>
                    <th>Actions</th>
                  </tr>
                </thead>

                <tbody>
                  {suppliers.length === 0 ? (
                    <tr>
                      <td colSpan="5">
                        {suppliersLoaded
                          ? "No suppliers registered yet."
                          : "Loading suppliers..."}
                      </td>
                    </tr>
                  ) : (
                    
suppliers
  .filter((supplier) =>
    supplier.id.toLowerCase().includes(supplierSearch.toLowerCase()) ||
    supplier.name.toLowerCase().includes(supplierSearch.toLowerCase())
  )
  .map((supplier) => (

                      <tr key={supplier.id}>
                        <td>{supplier.id}</td>
                        <td>{supplier.name}</td>
                        <td>{supplier.phone}</td>
                        <td>{supplier.address}</td>
                        <td>
                          <button
                            type="button"
                            className="edit-btn"
                            onClick={() => startEdit(supplier)}
                          >
                            Edit
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {editingSupplier && (
              <form className="edit-panel" onSubmit={saveEdit}>
                <h2>Edit Supplier: {editingSupplier}</h2>
                <label htmlFor="edit-supplier-name">Supplier Name</label>
                <input
                  id="edit-supplier-name"
                  type="text"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  required
                />
                <label htmlFor="edit-supplier-phone">Phone Number</label>
                <input
                  id="edit-supplier-phone"
                  type="tel"
                  value={editPhone}
                  onChange={(e) => setEditPhone(e.target.value)}
                />
                <label htmlFor="edit-supplier-address">Address</label>
                <input
                  id="edit-supplier-address"
                  type="text"
                  value={editAddress}
                  onChange={(e) => setEditAddress(e.target.value)}
                />
                <button type="submit" className="save-btn" disabled={saving}>
                  {saving ? "Saving..." : "Save Changes"}
                </button>
                <button
                  type="button"
                  className="cancel-btn"
                  disabled={saving}
                  onClick={cancelEdit}
                >
                  Cancel
                </button>
              </form>
            )}
          </div>
        )}

        {/* Add Collection Page */}
        {page === "Add Collection" && (
          <div className="card">
            <h2>Daily Tea Leaf Collection</h2>
            <p>Record daily tea leaves received from suppliers.</p>

            <form
              className="collection-form"
              onSubmit={addCollection}
            >
              <label htmlFor="collection-supplier-search">
                Search Supplier ID or Name
              </label>
              <input
                id="collection-supplier-search"
                type="search"
                placeholder="e.g. T001 or Kamal"
                value={collectionSupplierSearch}
                onChange={(e) => {
                  setCollectionSupplierSearch(e.target.value);
                  setSelectedSupplier("");
                }}
                autoComplete="off"
              />

              <label htmlFor="supplier-select">Select Supplier</label>
              <select
                id="supplier-select"
                value={selectedSupplier}
                onChange={(e) => setSelectedSupplier(e.target.value)}
                required
              >
                <option value="">Choose Supplier</option>
                {matchingCollectionSuppliers.map((supplier) => (
                  <option key={supplier.id} value={supplier.id}>
                    {supplier.id} - {supplier.name}
                  </option>
                ))}
              </select>
              {normalizedCollectionSearch && matchingCollectionSuppliers.length === 0 && (
                <p className="collection-search-note" role="status">
                  No matching supplier found. Check the ID or name.
                </p>
              )}
              {selectedSupplier && (
                <p className="collection-search-note" role="status">
                  Selected: {selectedSupplier} - {suppliers.find((s) => s.id === selectedSupplier)?.name}
                </p>
              )}

              <label htmlFor="collection-date">
                Collection Date
              </label>

              <input
                id="collection-date"
                type="date"
                value={collectionDate}
                onChange={(e) =>
                  setCollectionDate(e.target.value)
                }
                required
              />

              <label htmlFor="collection-weight">
                Tea Leaves Weight (kg)
              </label>

              <input
                id="collection-weight"
                type="number"
                min="0.01"
                max="10000"
                step="0.01"
                placeholder="Enter weight in kg"
                value={weight}
                onChange={(e) => setWeight(e.target.value)}
                required
              />

              <button
                type="submit"
                className="save-btn"
                disabled={
                  saving ||
                  !suppliersLoaded ||
                  !collectionsLoaded ||
                  suppliers.length === 0 ||
                  !!dataError
                }
              >
                {saving ? "Saving..." : "Save Collection"}
              </button>
            </form>

            <h2>Recent Tea Collections</h2>

            <div className="table-wrapper">
              <table>
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Supplier ID</th>
                    <th>Supplier Name</th>
                    <th>Weight (kg)</th>
                    <th>Actions</th>
                  </tr>
                </thead>

                <tbody>
                  {teaCollections.length === 0 ? (
                    <tr>
                      <td colSpan="5">
                        {collectionsLoaded && correctionsLoaded
                          ? "No collection records yet."
                          : "Loading collections..."}
                      </td>
                    </tr>
                  ) : (
                    [...teaCollections]
                      .sort((a, b) =>
                        (b.date || "").localeCompare(a.date || "")
                      )
                      .slice(0, 20)
                      .map((record) => {
                        const supplier = suppliers.find(
                          (s) => s.id === record.supplierId
                        );

                        return (
                          <tr key={record.id}>
                            <td>{record.date}</td>
                            <td>{record.supplierId}</td>
                            <td>
                              {supplier?.name || "Unknown"}
                            </td>
                            <td>
                              {effectiveWeight(record).toFixed(2)}
                              {correctionById.has(record.id) && (
                                <span className="correction-note"> (corrected)</span>
                              )}
                            </td>
                            <td>
                              <button
                                type="button"
                                className="edit-btn"
                                disabled={saving || !correctionsLoaded || correctionById.has(record.id) || !!dataError}
                                onClick={() => startCorrection(record)}
                              >
                                {correctionById.has(record.id) ? "Corrected" : "Correct"}
                              </button>
                            </td>
                          </tr>
                        );
                      })
                  )}
                </tbody>
              </table>
            </div>

            {editingCollection && (
              <form className="edit-panel" onSubmit={saveCorrection}>
                <h2>Correct Collection</h2>
                <p>
                  Supplier: {editingCollection.supplierId} | Date: {editingCollection.date}
                  | Original: {Number(editingCollection.weightKg).toFixed(2)} kg
                </p>
                <label htmlFor="correct-weight">Corrected Weight (kg)</label>
                <input
                  id="correct-weight"
                  type="number"
                  min="0.01"
                  max="10000"
                  step="0.01"
                  value={correctedWeight}
                  onChange={(e) => setCorrectedWeight(e.target.value)}
                  required
                />
                <label htmlFor="correction-reason">Reason for correction</label>
                <textarea
                  id="correction-reason"
                  minLength={3}
                  maxLength={500}
                  rows={3}
                  value={correctionReason}
                  onChange={(e) => setCorrectionReason(e.target.value)}
                  required
                />
                <button className="save-btn" type="submit" disabled={saving}>
                  {saving ? "Saving..." : "Save Correction"}
                </button>
                <button className="cancel-btn" type="button" disabled={saving} onClick={cancelCorrection}>
                  Cancel
                </button>
              </form>
            )}

            <h2>Correction History</h2>
            <div className="table-wrapper">
              <table>
                <thead>
                  <tr><th>Date</th><th>Supplier</th><th>Original (kg)</th><th>Corrected (kg)</th><th>Reason</th></tr>
                </thead>
                <tbody>
                  {!correctionsLoaded ? (
                    <tr><td colSpan="5">Loading corrections...</td></tr>
                  ) : corrections.length === 0 ? (
                    <tr><td colSpan="5">No corrections yet.</td></tr>
                  ) : corrections.map((correction) => {
                    const original = teaCollections.find((record) => record.id === correction.id);
                    return (
                      <tr key={correction.id}>
                        <td>{original?.date || "Unknown"}</td>
                        <td>{correction.supplierId}</td>
                        <td>{Number(correction.originalWeightKg).toFixed(2)}</td>
                        <td>{Number(correction.correctedWeightKg).toFixed(2)}</td>
                        <td>{correction.reason}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Individual Supplier Monthly Report */}
        {page === "Individual Supplier Report" && (
          <div className="card">
            <h2>Individual Supplier Monthly Report</h2>
            <p>Select a supplier ID and month to view every delivery and the corrected monthly total.</p>

            <div className="individual-report-filters">
              <div>
                <label htmlFor="individual-supplier">Select Supplier ID</label>
                <select
                  id="individual-supplier"
                  value={selectedReportSupplier}
                  onChange={(e) => setSelectedReportSupplier(e.target.value)}
                >
                  <option value="">Choose Supplier</option>
                  {[...suppliers].sort((a, b) => a.id.localeCompare(b.id)).map((supplier) => (
                    <option key={supplier.id} value={supplier.id}>
                      {supplier.id} - {supplier.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="individual-report-month">Select Month</label>
                <input
                  id="individual-report-month"
                  type="month"
                  value={selectedMonth}
                  onChange={(e) => setSelectedMonth(e.target.value)}
                />
              </div>
            </div>

            {!exportReady ? (
              <p className="data-error">Report data is still loading or could not be loaded.</p>
            ) : !individualSupplier ? (
              <p className="individual-empty">Choose a Supplier ID to view their monthly report.</p>
            ) : (
              <>
                <div className="individual-report-summary">
                  <h3>{individualSupplier.id} - {individualSupplier.name}</h3>
                  <p>Reporting month: {selectedMonth}</p>
                  <div className="individual-report-metrics">
                    <div><span>Total Deliveries</span><strong>{individualRecords.length}</strong></div>
                    <div><span>Monthly Tea Collection</span><strong>{individualTotal.toFixed(2)} kg</strong></div>
                  </div>
                </div>

                <div className="report-export-actions">
                  <button
                    type="button"
                    className="report-export-btn excel-export-btn"
                    disabled={!exportReady || !!exporting}
                    onClick={exportIndividualExcel}
                  >
                    {exporting === "individualExcel" ? "Preparing Excel..." : "Export Supplier Excel (.xlsx)"}
                  </button>
                  <button
                    type="button"
                    className="report-export-btn pdf-export-btn"
                    disabled={!exportReady || !!exporting}
                    onClick={exportIndividualPDF}
                  >
                    {exporting === "individualPDF" ? "Preparing PDF..." : "Export Supplier PDF (.pdf)"}
                  </button>
                </div>

                <h2>Daily Collection Details</h2>
                <div className="table-wrapper">
                  <table>
                    <thead>
                      <tr>
                        <th>Date</th>
                        <th>Original Weight (kg)</th>
                        <th>Final Weight (kg)</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {individualRecords.length === 0 ? (
                        <tr><td colSpan="4">No deliveries recorded for this supplier in the selected month.</td></tr>
                      ) : (
                        individualRecords.map((record) => (
                          <tr key={record.id}>
                            <td>{record.date}</td>
                            <td>{Number(record.weightKg).toFixed(2)}</td>
                            <td>{effectiveWeight(record).toFixed(2)}</td>
                            <td>{correctionById.has(record.id) ? "Corrected" : "Original"}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>
        )}

        {/* Monthly Reports Page */}
        {page === "Monthly Reports" && (
          <div className="card">
            <h2>Monthly Tea Collection Reports</h2>

            <div className="month-filter">
              <label htmlFor="report-month">
                Select Month
              </label>

              <input
                id="report-month"
                type="month"
                value={selectedMonth}
                onChange={(e) =>
                  setSelectedMonth(e.target.value)
                }
              />
            </div>

            <div className="report-summary">
              <h3>Factory Monthly Total</h3>
              <h2>
                {collectionsLoaded && correctionsLoaded
                  ? `${reportTotal.toFixed(2)} kg`
                  : "Loading..."}
              </h2>
            </div>

            <div className="report-export-actions">
              <button
                type="button"
                className="report-export-btn excel-export-btn"
                onClick={exportExcel}
                disabled={!exportReady || !!exporting}
              >
                {exporting === "excel" ? "Preparing Excel..." : "Export Excel (.xlsx)"}
              </button>
              <button
                type="button"
                className="report-export-btn pdf-export-btn"
                onClick={exportPDF}
                disabled={!exportReady || !!exporting}
              >
                {exporting === "pdf" ? "Preparing PDF..." : "Export PDF (.pdf)"}
              </button>
            </div>

            <h2>Individual Supplier Monthly Totals</h2>

            <div className="table-wrapper">
              <table>
                <thead>
                  <tr>
                    <th>Supplier ID</th>
                    <th>Supplier Name</th>
                    <th>Deliveries</th>
                    <th>Total Weight (kg)</th>
                  </tr>
                </thead>

                <tbody>
                  {!collectionsLoaded || !correctionsLoaded ? (
                    <tr><td colSpan="4">Loading report...</td></tr>
                  ) : supplierReports.length === 0 ? (
                    <tr>
                      <td colSpan="4">
                        {suppliersLoaded
                          ? "No registered suppliers."
                          : "Loading suppliers..."}
                      </td>
                    </tr>
                  ) : (
                    supplierReports.map((supplier) => (
                      <tr key={supplier.id}>
                        <td>{supplier.id}</td>
                        <td>{supplier.name}</td>
                        <td>{supplier.deliveries}</td>
                        <td>
                          {supplier.totalKg.toFixed(2)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

export default App;
