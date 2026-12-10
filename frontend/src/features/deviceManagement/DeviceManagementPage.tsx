"use client";

import { useState } from "react";
import { apiPost, displayApiError, erpRoutes } from "@/lib/apiClient";
import { useErpResource } from "@/lib/use-erp-resource";
import type { Device, DeviceInput } from "@/lib/types";
import { Button } from "@/components/ui/Button";
import { Feedback, LoadingState, ErrorPanel, EmptyState } from "@/components/ui/PageStates";
import { DeviceConfigModal } from "@/app/(admin)/_components/DeviceConfigModal";
import { page } from "@/features/shared/page";
import { deviceListSchema } from "@/lib/schemas";
import { pluralize } from "@/features/shared/format";

export function DeviceManagementPage() {
  const devices = useErpResource<Device[]>(erpRoutes.devices, deviceListSchema);
  const [open, setOpen] = useState(false); const [editing, setEditing] = useState<Device | null>(null);
  const [busy, setBusy] = useState(false); const [message, setMessage] = useState(""); const [failure, setFailure] = useState("");
  async function saveDevice(input: DeviceInput) {
    setBusy(true); setMessage(""); setFailure("");
    try { await apiPost<Device>(erpRoutes.devices, input); await devices.mutate(); setOpen(false); setEditing(null); setMessage(editing ? `Device ${input.sn} updated.` : `Device ${input.sn} registered.`); }
    catch (error) { setFailure(displayApiError(error)); } finally { setBusy(false); }
  }
  function add() { setEditing(null); setOpen(true); }
  function edit(device: Device) { setEditing(device); setOpen(true); }
  return <main className="page-wrap">{page("Hardware", "Device management", "Register attendance terminals and maintain their operational names and locations.", <Button onClick={add}>Register device</Button>)}
    {message && <div style={{ marginBottom: 12 }}><Feedback>{message}</Feedback></div>}{failure && <div style={{ marginBottom: 12 }}><Feedback error>{failure}</Feedback></div>}
    {devices.isLoading ? <LoadingState rows={5} /> : devices.error ? <ErrorPanel error={devices.error} retry={() => { void devices.mutate(); }} /> : !devices.data?.length ? <div className="panel"><EmptyState title="No devices registered" detail="Register a terminal using its ERP serial number to begin managing device details." /></div> : <section className="panel-white"><div className="panel-heading"><h2 className="panel-title">Registered devices</h2><span className="panel-caption">{pluralize(devices.data.length, "device", "devices")}</span></div><div className="table-wrap"><table><thead><tr><th>Serial number</th><th>Device name</th><th>Location</th><th>Configuration</th></tr></thead><tbody>{devices.data.map((device) => <tr key={device.id}><td className="mono">{device.sn}</td><td>{device.name}</td><td>{device.location}</td><td><Button variant="secondary" onClick={() => edit(device)}>Edit details</Button></td></tr>)}</tbody></table></div></section>}
    <DeviceConfigModal key={`${open ? "open" : "closed"}:${editing?.sn ?? "new"}`} open={open} onClose={() => { setOpen(false); setEditing(null); }} device={editing} onSave={saveDevice} busy={busy} />
  </main>;
}
