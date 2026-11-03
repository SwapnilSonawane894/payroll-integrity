"use client";

import { useState } from "react";
import type { Device, DeviceInput } from "@/lib/types";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";

export function DeviceConfigModal({ open, onClose, device, onSave, busy }: { open: boolean; onClose: () => void; device: Device | null; onSave: (input: DeviceInput) => void; busy: boolean }) {
  const [form, setForm] = useState<DeviceInput>(() => device ? { sn: device.sn, name: device.name, location: device.location } : { sn: "", name: "", location: "" });
  const update = (key: keyof DeviceInput, value: string) => setForm((old) => ({ ...old, [key]: value }));
  return <Modal open={open} onClose={onClose} title={device ? "Edit device details" : "Register device"}>
    <form onSubmit={(event) => { event.preventDefault(); onSave(form); }}>
      <div className="form-field"><label className="field-label" htmlFor="device-sn">Serial number</label><input id="device-sn" className="field" required disabled={Boolean(device)} value={form.sn} onChange={(e) => update("sn", e.target.value)} /></div>
      <div className="form-field"><label className="field-label" htmlFor="device-name">Device name</label><input id="device-name" className="field" required value={form.name} onChange={(e) => update("name", e.target.value)} /></div>
      <div className="form-field"><label className="field-label" htmlFor="device-location">Location</label><input id="device-location" className="field" required value={form.location} onChange={(e) => update("location", e.target.value)} /></div>
      <p className="small muted">Only the device name and location can be edited. Registration and edits use the ERP device endpoint.</p>
      <div className="modal-footer"><Button variant="secondary" type="button" onClick={onClose}>Cancel</Button><Button disabled={busy || !form.sn.trim() || !form.name.trim() || !form.location.trim()} type="submit">{device ? "Save details" : "Register device"}</Button></div>
    </form>
  </Modal>;
}
