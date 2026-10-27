import { isRouteErrorResponse, Link, useRouteError } from "react-router";

import { Button } from "@/components/ui/button";

export function RouteErrorState() {
  const error = useRouteError();
  const message = isRouteErrorResponse(error)
    ? `${error.status} ${error.statusText}`
    : error instanceof Error
      ? error.message
      : "The page could not be loaded.";

  return (
    <main className="grid min-h-screen place-items-center bg-background px-5 text-foreground">
      <div className="max-w-lg text-center">
        <p className="text-sm font-semibold uppercase tracking-[0.28em] text-error">Error</p>
        <h1 className="mt-4 text-3xl font-semibold">Something interrupted the experience.</h1>
        <p className="mt-3 text-muted">{message}</p>
        <Button asChild className="mt-7">
          <Link to="/">Return home</Link>
        </Button>
      </div>
    </main>
  );
}

