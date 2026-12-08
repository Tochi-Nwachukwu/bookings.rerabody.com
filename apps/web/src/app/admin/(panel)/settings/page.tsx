import { adminApi, AdminSettings } from "@/lib/admin-api";
import { SettingsForm } from "./SettingsForm";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const settings = await adminApi<AdminSettings>("/settings");
  return (
    <>
      <h1 className="font-serif text-3xl">Settings</h1>
      <SettingsForm settings={settings} />
    </>
  );
}
