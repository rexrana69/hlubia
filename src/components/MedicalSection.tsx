"use client";
import { useState } from "react";
import { Medication, MedicalRecord, PartnerHealthProfile, User } from "@/lib/store";

export default function MedicalSection({
  me,
  partnerEmail,
  medications = [],
  medicalRecords = [],
  profiles = {},
  onSaveMedication,
  onDeleteMedication,
  onSaveRecord,
  onDeleteRecord,
  onSaveProfile,
}: {
  me: User;
  partnerEmail: string | null;
  medications: Medication[];
  medicalRecords: MedicalRecord[];
  profiles: Record<string, PartnerHealthProfile>;
  onSaveMedication: (med: Medication) => void;
  onDeleteMedication: (id: string) => void;
  onSaveRecord: (rec: MedicalRecord) => void;
  onDeleteRecord: (id: string) => void;
  onSaveProfile: (email: string, prof: PartnerHealthProfile) => void;
}) {
  const [subTab, setSubTab] = useState<"meds" | "records" | "profiles">("meds");

  // Medication form state
  const [medName, setMedName] = useState("");
  const [medDosage, setMedDosage] = useState("");
  const [medFrequency, setMedFrequency] = useState("Once daily");
  const [medFor, setMedFor] = useState(me.name || me.email);
  const [medInstructions, setMedInstructions] = useState("");
  const [medDoctor, setMedDoctor] = useState("");

  // Record form state
  const [recTitle, setRecTitle] = useState("");
  const [recCategory, setRecCategory] = useState<MedicalRecord["category"]>("prescription");
  const [recFor, setRecFor] = useState(me.name || me.email);
  const [recDoctor, setRecDoctor] = useState("");
  const [recClinic, setRecClinic] = useState("");
  const [recDate, setRecDate] = useState(new Date().toISOString().split("T")[0]);
  const [recNotes, setRecNotes] = useState("");
  const [recFile, setRecFile] = useState<{ name: string; data: string; type: string; size: string } | null>(null);

  // Profile edit state
  const myKey = me.email.toLowerCase();
  const myProfile = profiles[myKey] || {
    bloodGroup: "",
    allergies: "",
    chronicConditions: "",
    emergencyContact: "",
    emergencyPhone: "",
    primaryDoctor: "",
    doctorPhone: "",
    notes: "",
  };
  const [profForm, setProfForm] = useState<PartnerHealthProfile>(myProfile);
  const [profileSavedMsg, setProfileSavedMsg] = useState("");

  // Partner profile
  const partnerKey = partnerEmail ? partnerEmail.toLowerCase() : "";
  const partnerProfile = partnerKey ? profiles[partnerKey] : undefined;

  // Handle file selection
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      const data = event.target?.result as string;
      setRecFile({
        name: file.name,
        data,
        type: file.type || "application/octet-stream",
        size: `${(file.size / 1024).toFixed(1)} KB`,
      });
    };
    reader.readAsDataURL(file);
  };

  const handleAddMedication = (e: React.FormEvent) => {
    e.preventDefault();
    if (!medName.trim()) return;
    const newMed: Medication = {
      id: "med-" + Date.now(),
      name: medName.trim(),
      dosage: medDosage.trim() || "Standard dose",
      frequency: medFrequency,
      forWhom: medFor,
      instructions: medInstructions.trim(),
      prescribedBy: medDoctor.trim(),
      startDate: new Date().toISOString().split("T")[0],
      active: true,
      by: me.email,
      ts: Date.now(),
    };
    onSaveMedication(newMed);
    setMedName("");
    setMedDosage("");
    setMedInstructions("");
    setMedDoctor("");
  };

  const handleAddRecord = (e: React.FormEvent) => {
    e.preventDefault();
    if (!recTitle.trim()) return;
    const newRec: MedicalRecord = {
      id: "rec-" + Date.now(),
      title: recTitle.trim(),
      category: recCategory,
      date: recDate,
      forWhom: recFor,
      doctor: recDoctor.trim() || undefined,
      clinic: recClinic.trim() || undefined,
      notes: recNotes.trim() || undefined,
      fileName: recFile?.name,
      fileData: recFile?.data,
      fileType: recFile?.type,
      fileSize: recFile?.size,
      by: me.email,
      ts: Date.now(),
    };
    onSaveRecord(newRec);
    setRecTitle("");
    setRecDoctor("");
    setRecClinic("");
    setRecNotes("");
    setRecFile(null);
  };

  const handleDownloadFile = (record: MedicalRecord) => {
    if (!record.fileData) {
      // Create a text file from the record notes
      const content = `MEDICAL RECORD\n==============\nTitle: ${record.title}\nCategory: ${record.category}\nDate: ${record.date}\nFor: ${record.forWhom}\nDoctor: ${record.doctor || "N/A"}\nClinic: ${record.clinic || "N/A"}\nNotes: ${record.notes || "None"}\n`;
      const blob = new Blob([content], { type: "text/plain" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${record.title.replace(/\s+/g, "_")}_record.txt`;
      a.click();
      URL.revokeObjectURL(url);
      return;
    }
    const a = document.createElement("a");
    a.href = record.fileData;
    a.download = record.fileName || `${record.title}.dat`;
    a.click();
  };

  const handleDownloadDossier = () => {
    const report = {
      title: "Soren Couple Comprehensive Medical History Dossier",
      generatedAt: new Date().toISOString(),
      coupleCode: me.coupleCode,
      partner1: {
        email: me.email,
        name: me.name,
        profile: profForm,
      },
      partner2: partnerEmail
        ? {
            email: partnerEmail,
            profile: partnerProfile || "Not yet submitted",
          }
        : null,
      activeMedications: medications,
      records: medicalRecords.map((r) => ({
        title: r.title,
        category: r.category,
        date: r.date,
        forWhom: r.forWhom,
        doctor: r.doctor,
        clinic: r.clinic,
        notes: r.notes,
        hasAttachment: !!r.fileData,
      })),
    };

    const blob = new Blob([JSON.stringify(report, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `soren-couple-medical-history-${me.coupleCode}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Top Header & Actions */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 p-5 rounded-2xl glass border border-white/20">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-2xl"></span>
            <h2 className="text-xl font-black text-white">Couple Medical &amp; Health Locker</h2>
          </div>
          <p className="text-xs text-white/70 mt-1">
            Securely track medicines, chronic conditions, emergency doctors, and download medical files together.
          </p>
        </div>
        <button
          onClick={handleDownloadDossier}
          className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-pink-500 to-rose-600 hover:from-pink-400 hover:to-rose-500 text-white text-xs font-bold shadow-lg transition active:scale-95 shrink-0"
        >
          <span></span> Download Full Medical History
        </button>
      </div>

      {/* Sub Tabs */}
      <div className="flex gap-2 p-1.5 rounded-2xl bg-white/10 backdrop-blur-md max-w-md">
        <button
          onClick={() => setSubTab("meds")}
          className={`flex-1 py-2 px-3 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 ${
            subTab === "meds" ? "bg-white text-gray-900 shadow-md" : "text-white/80 hover:text-white"
          }`}
        >
          <span></span> Prescriptions ({medications.length})
        </button>
        <button
          onClick={() => setSubTab("records")}
          className={`flex-1 py-2 px-3 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 ${
            subTab === "records" ? "bg-white text-gray-900 shadow-md" : "text-white/80 hover:text-white"
          }`}
        >
          <span></span> Medical Files ({medicalRecords.length})
        </button>
        <button
          onClick={() => setSubTab("profiles")}
          className={`flex-1 py-2 px-3 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 ${
            subTab === "profiles" ? "bg-white text-gray-900 shadow-md" : "text-white/80 hover:text-white"
          }`}
        >
          <span></span> Health Profiles
        </button>
      </div>

      {/* SubTab 1: Medications */}
      {subTab === "meds" && (
        <div className="space-y-6">
          {/* Add Medication Form */}
          <form onSubmit={handleAddMedication} className="glass rounded-2xl p-5 border border-white/15 space-y-4">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <span></span> Add New Medication
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
              <div>
                <label className="text-[11px] text-white/70 block mb-1 font-medium">Medicine Name *</label>
                <input
                  type="text"
                  placeholder="e.g. Amoxicillin, Vitamin D"
                  value={medName}
                  onChange={(e) => setMedName(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl glass-input"
                  required
                />
              </div>
              <div>
                <label className="text-[11px] text-white/70 block mb-1 font-medium">Dosage</label>
                <input
                  type="text"
                  placeholder="e.g. 500mg, 1 tablet"
                  value={medDosage}
                  onChange={(e) => setMedDosage(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl glass-input"
                />
              </div>
              <div>
                <label className="text-[11px] text-white/70 block mb-1 font-medium">Frequency</label>
                <select
                  value={medFrequency}
                  onChange={(e) => setMedFrequency(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl glass-input"
                >
                  <option value="Once daily (Morning)">Once daily (Morning)</option>
                  <option value="Once daily (Night)">Once daily (Night)</option>
                  <option value="Twice daily (After meals)">Twice daily (After meals)</option>
                  <option value="3 times daily">3 times daily</option>
                  <option value="Every 8 hours">Every 8 hours</option>
                  <option value="As needed (SOS)">As needed (SOS)</option>
                  <option value="Weekly">Weekly</option>
                </select>
              </div>
              <div>
                <label className="text-[11px] text-white/70 block mb-1 font-medium">For Partner</label>
                <select
                  value={medFor}
                  onChange={(e) => setMedFor(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl glass-input"
                >
                  <option value={me.name || me.email}>{me.name || "Me"} ({me.email})</option>
                  {partnerEmail && (
                    <option value={partnerEmail}>Partner ({partnerEmail})</option>
                  )}
                  <option value="Both of Us">Both of Us</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-[11px] text-white/70 block mb-1 font-medium">Doctor / Prescriber</label>
                <input
                  type="text"
                  placeholder="e.g. Dr. Sharma (Cardiologist)"
                  value={medDoctor}
                  onChange={(e) => setMedDoctor(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl glass-input"
                />
              </div>
              <div>
                <label className="text-[11px] text-white/70 block mb-1 font-medium">Special Instructions</label>
                <input
                  type="text"
                  placeholder="e.g. Take with warm water, avoid dairy"
                  value={medInstructions}
                  onChange={(e) => setMedInstructions(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl glass-input"
                />
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                className="px-5 py-2.5 rounded-xl bg-pink-500 hover:bg-pink-400 text-white text-xs font-bold transition shadow-md"
              >
                Save Medication
              </button>
            </div>
          </form>

          {/* Active Medications List */}
          <div className="space-y-3">
            <h3 className="text-xs font-bold text-white/90 uppercase tracking-wider flex items-center gap-2">
              <span></span> Active Prescriptions ({medications.filter((m) => m.active).length})
            </h3>
            {medications.length === 0 ? (
              <div className="p-8 text-center rounded-2xl glass border border-white/10 text-white/60 text-xs">
                No medications logged yet. Add your first prescription above.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {medications.map((m) => (
                  <div
                    key={m.id}
                    className={`rounded-2xl p-4 border transition ${
                      m.active
                        ? "glass border-white/20 shadow-md"
                        : "bg-white/5 border-white/10 opacity-70"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-sm text-white">{m.name}</span>
                          <span className="text-[10px] px-2 py-0.5 rounded-full bg-pink-500/20 text-pink-200 border border-pink-500/30">
                            {m.dosage}
                          </span>
                        </div>
                        <div className="text-xs text-white/80 mt-1"> {m.frequency}</div>
                        <div className="text-[11px] text-white/60 mt-1">
                           <b>For:</b> {m.forWhom} {m.prescribedBy && `•  ${m.prescribedBy}`}
                        </div>
                        {m.instructions && (
                          <div className="text-[11px] text-amber-200/90 mt-1.5 italic bg-amber-500/10 px-2 py-1 rounded-lg border border-amber-500/20">
                             {m.instructions}
                          </div>
                        )}
                      </div>
                      <div className="flex flex-col items-end gap-1.5 shrink-0">
                        <button
                          onClick={() => onSaveMedication({ ...m, active: !m.active })}
                          className={`text-[10px] px-2.5 py-1 rounded-lg font-bold transition ${
                            m.active
                              ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 hover:bg-emerald-500/30"
                              : "bg-white/10 text-white/60 hover:bg-white/20"
                          }`}
                        >
                          {m.active ? "Active ✓" : "Completed"}
                        </button>
                        <button
                          onClick={() => onDeleteMedication(m.id)}
                          className="text-[10px] text-red-300 hover:text-red-200 p-1 transition"
                          title="Delete medication"
                        >
                          ✕
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* SubTab 2: Records & Files */}
      {subTab === "records" && (
        <div className="space-y-6">
          {/* Upload Record Form */}
          <form onSubmit={handleAddRecord} className="glass rounded-2xl p-5 border border-white/15 space-y-4">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <span></span> Upload / Log Medical Record or File
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
              <div>
                <label className="text-[11px] text-white/70 block mb-1 font-medium">Record Title *</label>
                <input
                  type="text"
                  placeholder="e.g. Annual Blood Panel, Knee X-Ray"
                  value={recTitle}
                  onChange={(e) => setRecTitle(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl glass-input"
                  required
                />
              </div>
              <div>
                <label className="text-[11px] text-white/70 block mb-1 font-medium">Category</label>
                <select
                  value={recCategory}
                  onChange={(e) => setRecCategory(e.target.value as MedicalRecord["category"])}
                  className="w-full px-3 py-2 text-xs rounded-xl glass-input"
                >
                  <option value="prescription">Prescription</option>
                  <option value="lab_report">Lab Report / Blood Test</option>
                  <option value="vaccination">Vaccination Record</option>
                  <option value="imaging">Imaging (X-Ray / MRI / Ultrasound)</option>
                  <option value="doctor_visit">Doctor Visit Note</option>
                  <option value="other">Other Document</option>
                </select>
              </div>
              <div>
                <label className="text-[11px] text-white/70 block mb-1 font-medium">For Partner</label>
                <select
                  value={recFor}
                  onChange={(e) => setRecFor(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl glass-input"
                >
                  <option value={me.name || me.email}>{me.name || "Me"} ({me.email})</option>
                  {partnerEmail && <option value={partnerEmail}>Partner ({partnerEmail})</option>}
                  <option value="Both">Both</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="text-[11px] text-white/70 block mb-1 font-medium">Date</label>
                <input
                  type="date"
                  value={recDate}
                  onChange={(e) => setRecDate(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl glass-input"
                />
              </div>
              <div>
                <label className="text-[11px] text-white/70 block mb-1 font-medium">Doctor Name</label>
                <input
                  type="text"
                  placeholder="e.g. Dr. Pradhan"
                  value={recDoctor}
                  onChange={(e) => setRecDoctor(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl glass-input"
                />
              </div>
              <div>
                <label className="text-[11px] text-white/70 block mb-1 font-medium">Clinic / Hospital</label>
                <input
                  type="text"
                  placeholder="e.g. Norvic Hospital"
                  value={recClinic}
                  onChange={(e) => setRecClinic(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl glass-input"
                />
              </div>
            </div>

            <div>
              <label className="text-[11px] text-white/70 block mb-1 font-medium">Attach File (PDF, Image, or Document)</label>
              <div className="flex items-center gap-3">
                <input
                  type="file"
                  onChange={handleFileChange}
                  className="text-xs text-white/80 file:mr-3 file:py-1.5 file:px-3 file:rounded-xl file:border-0 file:text-xs file:font-bold file:bg-white/20 file:text-white hover:file:bg-white/30 cursor-pointer"
                />
                {recFile && (
                  <span className="text-xs text-emerald-300 font-medium">
                    ✓ {recFile.name} ({recFile.size})
                  </span>
                )}
              </div>
            </div>

            <div>
              <label className="text-[11px] text-white/70 block mb-1 font-medium">Clinical Notes &amp; Findings</label>
              <textarea
                rows={2}
                placeholder="Key results, doctor's recommendations, next follow-up..."
                value={recNotes}
                onChange={(e) => setRecNotes(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-xl glass-input"
              />
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                className="px-5 py-2.5 rounded-xl bg-pink-500 hover:bg-pink-400 text-white text-xs font-bold transition shadow-md"
              >
                Save Medical Record
              </button>
            </div>
          </form>

          {/* Records List */}
          <div className="space-y-3">
            <h3 className="text-xs font-bold text-white/90 uppercase tracking-wider flex items-center gap-2">
              <span></span> Stored Medical Files &amp; Records ({medicalRecords.length})
            </h3>
            {medicalRecords.length === 0 ? (
              <div className="p-8 text-center rounded-2xl glass border border-white/10 text-white/60 text-xs">
                No medical files or records attached yet. Upload or log one above.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {medicalRecords.map((r) => (
                  <div key={r.id} className="rounded-2xl p-4 glass border border-white/20 shadow-md">
                    <div className="flex items-start justify-between gap-2">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-sm text-white">{r.title}</span>
                          <span className="text-[10px] px-2 py-0.5 rounded-full bg-white/10 text-white/80 border border-white/15 uppercase font-semibold">
                            {r.category.replace("_", " ")}
                          </span>
                        </div>
                        <div className="text-[11px] text-white/70">
                           {r.date} •  {r.forWhom}
                        </div>
                        {(r.doctor || r.clinic) && (
                          <div className="text-[11px] text-white/60">
                             {r.clinic || "Clinic"} {r.doctor && `(${r.doctor})`}
                          </div>
                        )}
                        {r.notes && (
                          <p className="text-xs text-white/80 bg-white/5 p-2 rounded-xl border border-white/10 mt-1">
                            {r.notes}
                          </p>
                        )}
                      </div>
                      <div className="flex flex-col items-end gap-2 shrink-0">
                        <button
                          onClick={() => handleDownloadFile(r)}
                          className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-indigo-500/30 hover:bg-indigo-500/40 text-indigo-200 border border-indigo-500/40 text-xs font-bold transition"
                          title="Download medical file"
                        >
                          <span></span> Download
                        </button>
                        <button
                          onClick={() => onDeleteRecord(r.id)}
                          className="text-[10px] text-red-300 hover:text-red-200 p-1"
                          title="Delete record"
                        >
                          ✕
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* SubTab 3: Comprehensive Health Profiles */}
      {subTab === "profiles" && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* User Profile Form */}
          <div className="glass rounded-2xl p-5 border border-white/20 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <span></span> Your Health Profile ({me.name || me.email})
              </h3>
              {profileSavedMsg && (
                <span className="text-xs text-emerald-300 font-semibold">{profileSavedMsg}</span>
              )}
            </div>

            <div className="space-y-3">
              <div>
                <label className="text-[11px] text-white/70 block mb-1 font-medium">Blood Group</label>
                <select
                  value={profForm.bloodGroup}
                  onChange={(e) => setProfForm({ ...profForm, bloodGroup: e.target.value })}
                  className="w-full px-3 py-2 text-xs rounded-xl glass-input"
                >
                  <option value="">Select Blood Group</option>
                  <option value="A+">A+</option>
                  <option value="A-">A-</option>
                  <option value="B+">B+</option>
                  <option value="B-">B-</option>
                  <option value="O+">O+</option>
                  <option value="O-">O-</option>
                  <option value="AB+">AB+</option>
                  <option value="AB-">AB-</option>
                </select>
              </div>

              <div>
                <label className="text-[11px] text-white/70 block mb-1 font-medium">Known Allergies (Drugs, Foods, Pollen)</label>
                <input
                  type="text"
                  placeholder="e.g. Penicillin, Peanuts, Sulfa drugs"
                  value={profForm.allergies}
                  onChange={(e) => setProfForm({ ...profForm, allergies: e.target.value })}
                  className="w-full px-3 py-2 text-xs rounded-xl glass-input"
                />
              </div>

              <div>
                <label className="text-[11px] text-white/70 block mb-1 font-medium">Chronic Conditions / Ongoing Issues</label>
                <input
                  type="text"
                  placeholder="e.g. Asthma, Thyroid, Migraines"
                  value={profForm.chronicConditions}
                  onChange={(e) => setProfForm({ ...profForm, chronicConditions: e.target.value })}
                  className="w-full px-3 py-2 text-xs rounded-xl glass-input"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] text-white/70 block mb-1 font-medium">Emergency Contact</label>
                  <input
                    type="text"
                    placeholder="Name & relation"
                    value={profForm.emergencyContact}
                    onChange={(e) => setProfForm({ ...profForm, emergencyContact: e.target.value })}
                    className="w-full px-3 py-2 text-xs rounded-xl glass-input"
                  />
                </div>
                <div>
                  <label className="text-[11px] text-white/70 block mb-1 font-medium">Emergency Phone</label>
                  <input
                    type="tel"
                    placeholder="+977 / +1..."
                    value={profForm.emergencyPhone}
                    onChange={(e) => setProfForm({ ...profForm, emergencyPhone: e.target.value })}
                    className="w-full px-3 py-2 text-xs rounded-xl glass-input"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] text-white/70 block mb-1 font-medium">Primary Doctor</label>
                  <input
                    type="text"
                    placeholder="Doctor Name"
                    value={profForm.primaryDoctor}
                    onChange={(e) => setProfForm({ ...profForm, primaryDoctor: e.target.value })}
                    className="w-full px-3 py-2 text-xs rounded-xl glass-input"
                  />
                </div>
                <div>
                  <label className="text-[11px] text-white/70 block mb-1 font-medium">Doctor Phone</label>
                  <input
                    type="tel"
                    placeholder="Clinic Phone"
                    value={profForm.doctorPhone}
                    onChange={(e) => setProfForm({ ...profForm, doctorPhone: e.target.value })}
                    className="w-full px-3 py-2 text-xs rounded-xl glass-input"
                  />
                </div>
              </div>

              <div>
                <label className="text-[11px] text-white/70 block mb-1 font-medium">General Medical Notes &amp; History</label>
                <textarea
                  rows={2}
                  placeholder="Past surgeries, family history, preferred hospital..."
                  value={profForm.notes}
                  onChange={(e) => setProfForm({ ...profForm, notes: e.target.value })}
                  className="w-full px-3 py-2 text-xs rounded-xl glass-input"
                />
              </div>

              <button
                onClick={() => {
                  onSaveProfile(myKey, profForm);
                  setProfileSavedMsg("Saved ✓");
                  setTimeout(() => setProfileSavedMsg(""), 3000);
                }}
                className="w-full py-2.5 rounded-xl bg-pink-500 hover:bg-pink-400 text-white text-xs font-bold transition shadow-md"
              >
                Save My Health Profile
              </button>
            </div>
          </div>

          {/* Partner Profile Display */}
          <div className="glass rounded-2xl p-5 border border-white/20 space-y-4">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <span></span> Partner&apos;s Health Profile ({partnerEmail || "Unpaired"})
            </h3>
            {!partnerEmail ? (
              <div className="p-8 text-center text-xs text-white/60">
                Pair your account using your couple code to see each other&apos;s medical profile.
              </div>
            ) : !partnerProfile ? (
              <div className="p-8 text-center text-xs text-white/60">
                Your partner has not filled out their health profile yet.
              </div>
            ) : (
              <div className="space-y-3 text-xs">
                <div className="flex items-center justify-between p-3 rounded-xl bg-white/5 border border-white/10">
                  <span className="text-white/70">Blood Group:</span>
                  <span className="font-bold text-white text-sm">{partnerProfile.bloodGroup || "Not specified"}</span>
                </div>
                <div className="p-3 rounded-xl bg-white/5 border border-white/10">
                  <span className="text-white/70 block mb-1 font-medium">Allergies:</span>
                  <span className="text-amber-200 font-semibold">{partnerProfile.allergies || "None declared"}</span>
                </div>
                <div className="p-3 rounded-xl bg-white/5 border border-white/10">
                  <span className="text-white/70 block mb-1 font-medium">Chronic Conditions:</span>
                  <span className="text-white">{partnerProfile.chronicConditions || "None declared"}</span>
                </div>
                <div className="p-3 rounded-xl bg-white/5 border border-white/10 space-y-1">
                  <span className="text-white/70 block font-medium">Emergency Contact:</span>
                  <div className="text-white font-semibold">{partnerProfile.emergencyContact || "N/A"}</div>
                  {partnerProfile.emergencyPhone && (
                    <a
                      href={`tel:${partnerProfile.emergencyPhone}`}
                      className="text-pink-300 hover:underline block text-xs"
                    >
                       {partnerProfile.emergencyPhone}
                    </a>
                  )}
                </div>
                <div className="p-3 rounded-xl bg-white/5 border border-white/10 space-y-1">
                  <span className="text-white/70 block font-medium">Primary Doctor:</span>
                  <div className="text-white font-semibold">{partnerProfile.primaryDoctor || "N/A"}</div>
                  {partnerProfile.doctorPhone && (
                    <a
                      href={`tel:${partnerProfile.doctorPhone}`}
                      className="text-pink-300 hover:underline block text-xs"
                    >
                       {partnerProfile.doctorPhone}
                    </a>
                  )}
                </div>
                {partnerProfile.notes && (
                  <div className="p-3 rounded-xl bg-white/5 border border-white/10">
                    <span className="text-white/70 block mb-1 font-medium">Notes:</span>
                    <p className="text-white/80">{partnerProfile.notes}</p>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
