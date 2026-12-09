import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api, fmtDay } from "../api.js";
import { Card, Chip, ErrorNote, useApi, PageHeader } from "../components/ui.jsx";

export default function Records({ embedded = false }) {
  const { data, error } = useApi("/documents");
  const [busy, setBusy] = useState(false);
  const [uploadError, setUploadError] = useState("");
  const navigate = useNavigate();

  const upload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const form = new FormData();
    form.append("file", file);
    setBusy(true);
    setUploadError("");
    try {
      const doc = await api("/documents/upload", { method: "POST", form });
      navigate(`/records/${doc.id}`);
    } catch (err) {
      setUploadError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      {!embedded && <PageHeader title="Clinic documents" back="/health-records?tab=documents" />}
      <Card title="Upload the latest record">
        <p className="mb-3 text-sm text-stone-600">
          Prescription, discharge summary, doctor's memo or medicine label. Photo or PDF.
          Nothing changes until you review and confirm.
        </p>
        <label className={`block cursor-pointer rounded-xl border-2 border-dashed border-teal-600 p-6 text-center font-semibold text-teal-700 ${busy ? "opacity-50" : ""}`}>
          {busy ? "Reading the document…" : "📷 Take photo or choose file"}
          <input type="file" accept="image/*,application/pdf" className="hidden" disabled={busy} onChange={upload} />
        </label>
        <div className="mt-2"><ErrorNote error={uploadError} /></div>
      </Card>

      <ErrorNote error={error} />
      <Card title="History">
        {(data || []).length === 0 && <p className="text-sm text-stone-500">No records yet.</p>}
        <ul className="divide-y divide-stone-100">
          {(data || []).map((d) => (
            <li key={d.id}>
              <Link to={`/records/${d.id}`} className="flex items-center justify-between py-2">
                <span>
                  <span className="font-medium">{d.doc_type}</span>
                  <span className="block text-xs text-stone-500">
                    {fmtDay(d.uploaded_at)} · from {d.uploaded_by} ({d.source})
                  </span>
                </span>
                <Chip value={d.status} />
              </Link>
            </li>
          ))}
        </ul>
      </Card>
    </>
  );
}
