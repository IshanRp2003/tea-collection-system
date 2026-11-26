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
import { toast } from "sonner";
import Workspace from "./components/Workspace";
import { auth, db } from "./firebase";
import "./App.css";
import { useLiveList } from "./hooks/useLiveData";
import { submitCorrection } from "./lib/correctionRequests";

// Local date: YYYY-MM-DD
function getToday() {
  const date = new Date();

  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function isRealDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

function App({ theme, toggleTheme }) {
  const requests = useLiveList("correctionRequests");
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
  const [selectedMonth, setSelectedMonth] = useState(getToday().slice(0, 7));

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
      },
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

        setTeaCollections(list.filter((record) => !record.archivedAt));
        setCollectionsLoaded(true);
      },
      (error) => {
        console.error("Collection loading error:", error.code);
        setDataError("Unable to load tea collections: " + error.code);
      },
    );

    return () => unsubscribe();
  }, []);

  // Subscribe to immutable collection corrections. Each correction document ID
  // equals its original tea collection document ID.
  useEffect(() => {
    const unsubscribe = onSnapshot(
      collection(db, "collectionCorrections"),
      (snapshot) => {
        setCorrections(
          snapshot.docs.map((item) => ({
            ...item.data(),
            id: item.id,
          })),
        );
        setCorrectionsLoaded(true);
      },
      (error) => {
        console.error("Correction loading error:", error.code);
        setDataError("Unable to load corrections: " + error.code);
      },
    );
    return () => unsubscribe();
  }, []);

  // Add Supplier
  const addSupplier = async (e) => {
    e.preventDefault();

    const id = supplierId.trim();

    if (!id || !name.trim()) {
      toast.error("Enter Supplier ID and Name");
      return;
    }

    if (!/^[A-Za-z0-9_-]+$/.test(id)) {
      toast.error("Supplier ID can contain letters, numbers, _ and -");
      return;
    }

    if (!suppliersLoaded) {
      toast.error("Suppliers are not loaded yet.");
      return;
    }

    if (suppliers.some((s) => s.id.toLowerCase() === id.toLowerCase())) {
      toast.error("Supplier ID already exists!");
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

      toast.success("Supplier saved successfully!");

      setSupplierId("");
      setName("");
      setPhone("");
      setAddress("");
      return true;
    } catch (error) {
      console.error("Supplier save error:", error.code);
      toast.error("Failed to save supplier: " + error.code);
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
      toast.error("Supplier name is required.");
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
      toast.success("Supplier updated successfully!");
    } catch (error) {
      console.error("Supplier update error:", error.code);
      toast.error("Supplier update failed: " + error.code);
    } finally {
      setSaving(false);
    }
  };

  // Save a daily tea collection record
  const addCollection = async (e) => {
    e.preventDefault();

    const numericWeight = Number(weight);

    if (!selectedSupplier || !isRealDate(collectionDate)) {
      toast.error("Please select supplier and date.");
      return;
    }

    if (
      weight.trim() === "" ||
      !Number.isFinite(numericWeight) ||
      numericWeight <= 0 ||
      numericWeight > 10000
    ) {
      toast.error("Please enter a valid weight (0 to 10000 kg).");
      return;
    }

    if (!suppliers.some((s) => s.id === selectedSupplier && !s.archivedAt)) {
      toast.error("Please select a registered supplier.");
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

      toast.success("Tea collection saved successfully!");

      setWeight("");
    } catch (error) {
      console.error("Collection save error:", error.code);
      toast.error("Failed to save collection: " + error.code);
    } finally {
      setSaving(false);
    }
  };

  const correctionById = new Map(
    corrections.map((correction) => [correction.id, correction]),
  );

  const effectiveWeight = (record) =>
    Number(correctionById.get(record.id)?.correctedWeightKg ?? record.weightKg);

  // Current rules allow exactly one append-only correction per original record.
  const startCorrection = (record) => {
    if (requests.error) {
      toast.error("Unable to load correction requests. Check your connection and access, then reload.");
      return;
    }
    if (!correctionsLoaded || requests.loading) {
      toast.error("Corrections are still loading.");
      return;
    }
    if (
      correctionById.has(record.id) ||
      requests.rows.some((r) => r.id === record.id)
    ) {
      toast.error("This delivery already has a correction or request.");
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
      toast.error("This collection has already been corrected.");
      return;
    }
    const newWeight = Number(correctedWeight);
    if (!Number.isFinite(newWeight) || newWeight <= 0 || newWeight > 10000) {
      toast.error("Enter a weight greater than 0 and at most 10000 kg.");
      return;
    }
    if (newWeight === Number(editingCollection.weightKg)) {
      toast.error("Corrected weight must differ from the original weight.");
      return;
    }
    const reason = correctionReason.trim();
    if (reason.length < 3 || reason.length > 500) {
      toast.error("Enter a correction reason between 3 and 500 characters.");
      return;
    }
    setSaving(true);
    try {
      await submitCorrection(editingCollection, newWeight, reason);
      cancelCorrection();
      toast.success(
        "Correction request sent. Totals will change only after approval.",
      );
    } catch (error) {
      console.error("Correction save error:", error.code);
      toast.error("Correction failed: " + (error.code || error.message));
    } finally {
      setSaving(false);
    }
  };

  // Calculate dashboard totals
  const today = getToday();
  const currentMonth = today.slice(0, 7);

  const todayTotal = teaCollections
    .filter((record) => record.date === today)
    .reduce((total, record) => total + effectiveWeight(record), 0);

  const monthlyTotal = teaCollections
    .filter((record) => record.date?.startsWith(currentMonth))
    .reduce((total, record) => total + effectiveWeight(record), 0);

  // Selected month report
  const monthlyRecords = teaCollections.filter((record) =>
    record.date?.startsWith(selectedMonth),
  );

  const supplierReports = suppliers.map((supplier) => {
    const records = monthlyRecords.filter(
      (record) => record.supplierId === supplier.id,
    );

    return {
      ...supplier,
      deliveries: records.length,
      totalKg: records.reduce(
        (total, record) => total + effectiveWeight(record),
        0,
      ),
    };
  });

  const reportTotal = monthlyRecords.reduce(
    (total, record) => total + effectiveWeight(record),
    0,
  );

  // Individual supplier report uses the same correction-aware weight calculation.
  const individualSupplier = suppliers.find(
    (supplier) => supplier.id === selectedReportSupplier,
  );
  const individualRecords = monthlyRecords
    .filter((record) => record.supplierId === selectedReportSupplier)
    .sort((a, b) => (a.date || "").localeCompare(b.date || ""));
  const individualTotal = individualRecords.reduce(
    (total, record) => total + effectiveWeight(record),
    0,
  );

  // Report data uses effective (corrected) weights, matching the Monthly Reports UI.
  const exportReady =
    suppliersLoaded && collectionsLoaded && correctionsLoaded && !dataError;

  const exportExcel = async () => {
    if (!exportReady || exporting) return;
    setExporting("excel");
    try {
      // Loaded only when needed, keeping the initial app bundle smaller.
      const { default: writeExcelFile } =
        await import("write-excel-file/browser");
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
            { width: 17 },
            { width: 19 },
            { width: 28 },
            { width: 19 },
            { width: 19 },
            { width: 16 },
            { width: 42 },
          ],
          stickyRowsCount: 1,
        },
      ]).toFile(`TeaCollect_Monthly_${selectedMonth}.xlsx`);
    } catch (error) {
      console.error("Excel export failed:", error);
      toast.error("Excel export failed. Please check the installed packages.");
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
      const pdf = new jsPDF({
        orientation: "portrait",
        unit: "mm",
        format: "a4",
      });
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
      pdf.text(
        "Totals use corrected weights when a correction exists.",
        14,
        43,
      );

      autoTable(pdf, {
        startY: 50,
        margin: { left: 14, right: 14 },
        theme: "striped",
        head: [
          ["Supplier ID", "Supplier Name", "Deliveries", "Total Weight (kg)"],
        ],
        body: supplierReports.map((supplier) => [
          supplier.id,
          supplier.name,
          String(supplier.deliveries),
          supplier.totalKg.toFixed(2),
        ]),
        foot: [
          [
            "FACTORY TOTAL",
            "",
            String(monthlyRecords.length),
            reportTotal.toFixed(2),
          ],
        ],
        headStyles: { fillColor: [23, 77, 54] },
        footStyles: {
          fillColor: [232, 243, 235],
          textColor: [23, 77, 54],
          fontStyle: "bold",
        },
        alternateRowStyles: { fillColor: [246, 250, 247] },
        styles: { font: "helvetica", fontSize: 10, cellPadding: 3 },
        columnStyles: { 2: { halign: "right" }, 3: { halign: "right" } },
      });

      pdf.save(`TeaCollect_Monthly_${selectedMonth}.pdf`);
    } catch (error) {
      console.error("PDF export failed:", error);
      toast.error("PDF export failed. Please check the installed packages.");
    } finally {
      setExporting(null);
    }
  };

  const exportIndividualExcel = async () => {
    if (!exportReady || exporting || !individualSupplier) return;
    setExporting("individualExcel");
    try {
      const { default: writeExcelFile } =
        await import("write-excel-file/browser");
      const header = (value) => ({
        value,
        fontWeight: "bold",
        backgroundColor: "#174D36",
        textColor: "#FFFFFF",
      });
      const numberCell = (value) => ({
        value: Number(value.toFixed(2)),
        format: "0.00",
      });
      const rows = [
        ["TeaCollect - Individual Supplier Monthly Report"],
        ["Month", selectedMonth],
        ["Supplier ID", individualSupplier.id],
        ["Supplier Name", individualSupplier.name],
        ["Deliveries", individualRecords.length],
        ["Monthly Total (kg)", numberCell(individualTotal)],
        [],
        [
          header("Date"),
          header("Original (kg)"),
          header("Final (kg)"),
          header("Status"),
          header("Correction Reason"),
        ],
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
        columns: [
          { width: 25 },
          { width: 23 },
          { width: 23 },
          { width: 18 },
          { width: 45 },
        ],
      }).toFile(`TeaCollect_${individualSupplier.id}_${selectedMonth}.xlsx`);
    } catch (error) {
      console.error("Individual Excel export failed:", error);
      toast.error("Unable to export individual Excel report.");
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
      const pdf = new jsPDF({
        orientation: "portrait",
        unit: "mm",
        format: "a4",
      });
      pdf.setTextColor(23, 77, 54);
      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(16);
      pdf.text("TeaCollect - Individual Supplier Monthly Report", 14, 19);
      pdf.setFont("helvetica", "normal");
      pdf.setFontSize(11);
      pdf.text(
        `Supplier: ${individualSupplier.id} - ${individualSupplier.name}`,
        14,
        30,
      );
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
        footStyles: {
          fillColor: [232, 243, 235],
          textColor: [23, 77, 54],
          fontStyle: "bold",
        },
        styles: { font: "helvetica", fontSize: 10, cellPadding: 3 },
      });
      pdf.save(`TeaCollect_${individualSupplier.id}_${selectedMonth}.pdf`);
    } catch (error) {
      console.error("Individual PDF export failed:", error);
      toast.error("Unable to export individual PDF report.");
    } finally {
      setExporting(null);
    }
  };

  // Filter the Add Collection supplier list by ID or name.
  const normalizedCollectionSearch = collectionSupplierSearch
    .trim()
    .toLowerCase();
  const matchingCollectionSuppliers = suppliers.filter(
    (supplier) =>
      !supplier.archivedAt &&
      (String(supplier.id ?? "")
        .toLowerCase()
        .includes(normalizedCollectionSearch) ||
        String(supplier.name ?? "")
          .toLowerCase()
          .includes(normalizedCollectionSearch)),
  );

  return (
    <Workspace
      model={{
        requests,
        page,
        setPage,
        theme,
        toggleTheme,
        suppliers,
        teaCollections,
        corrections,
        correctionsLoaded,
        suppliersLoaded,
        collectionsLoaded,
        dataError,
        saving,
        exporting,
        todayTotal,
        monthlyTotal,
        today,
        effectiveWeight,
        correctionById,
        supplierSearch,
        setSupplierSearch,
        supplierId,
        setSupplierId,
        name,
        setName,
        phone,
        setPhone,
        address,
        setAddress,
        addSupplier,
        startEdit,
        editingSupplier,
        editName,
        setEditName,
        editPhone,
        setEditPhone,
        editAddress,
        setEditAddress,
        saveEdit,
        cancelEdit,
        collectionSupplierSearch,
        setCollectionSupplierSearch,
        selectedSupplier,
        setSelectedSupplier,
        matchingCollectionSuppliers,
        normalizedCollectionSearch,
        collectionDate,
        setCollectionDate,
        weight,
        setWeight,
        addCollection,
        startCorrection,
        editingCollection,
        correctedWeight,
        setCorrectedWeight,
        correctionReason,
        setCorrectionReason,
        saveCorrection,
        cancelCorrection,
        exportReady,
        exportExcel,
        exportPDF,
        exportIndividualExcel,
        exportIndividualPDF,
        selectedMonth,
        setSelectedMonth,
        selectedReportSupplier,
        setSelectedReportSupplier,
        individualSupplier,
        individualRecords,
        individualTotal,
        supplierReports,
        monthlyRecords,
        reportTotal,
      }}
    />
  );
}

export default App;
