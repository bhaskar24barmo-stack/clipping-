import Link from "next/link";
import { Button } from "@/components/ui/Button";

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-canvas px-4 text-center text-ink">
      <h1 className="font-display text-3xl font-bold tracking-tight">404 — Page not found</h1>
      <p className="mt-2 text-xs text-muted">
        The requested cutting-room route does not exist.
      </p>
      <Link href="/dashboard" className="mt-5">
        <Button variant="primary" size="md">
          Return to studio
        </Button>
      </Link>
    </div>
  );
}
