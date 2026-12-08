import { adminApi, AdminSettings, GoogleStatus } from "@/lib/admin-api";
import { GoogleCalendar } from "./GoogleCalendar";
import { SettingsForm } from "./SettingsForm";

export const dynamic = "force-dynamic";

export default async function SettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ google?: string }>;
}) {
  const [{ google }, settings, status] = await Promise.all([
    searchParams,
    adminApi<AdminSettings>("/settings"),
    adminApi<GoogleStatus>("/google"),
  ]);
  return (
    <>
      <h1 className="font-serif text-3xl">Settings</h1>
      <SettingsForm settings={settings} />
      <div className="mt-12">
        <GoogleCalendar status={status} result={google} />
      </div>
    </>
  );
}
