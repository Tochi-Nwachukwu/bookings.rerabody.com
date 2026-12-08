import { LoginForm } from "./LoginForm";

export const metadata = { title: "Sign in | Rera Beauty admin", robots: { index: false } };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ expired?: string }>;
}) {
  const { expired } = await searchParams;
  return (
    <main className="mx-auto w-full max-w-sm flex-1 px-4 py-16">
      <p className="font-serif text-2xl">Rera Beauty</p>
      <h1 className="mt-8 font-serif text-3xl">Sign in to manage bookings</h1>
      {expired && (
        <p className="mt-4 text-muted">You were signed out after 12 hours. Sign in again.</p>
      )}
      <LoginForm />
    </main>
  );
}
