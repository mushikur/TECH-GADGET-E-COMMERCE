import { Link } from "react-router";

import { Button } from "@/components/ui/button";
import { useLocale } from "@/contexts/locale-context";

export function NotFoundPage() {
  const { messages } = useLocale();

  return (
    <section className="mx-auto grid min-h-[66vh] max-w-3xl place-items-center px-5 py-20 text-center">
      <div>
        <p className="text-sm font-semibold uppercase tracking-[0.3em] text-primary">404</p>
        <h1 className="mt-5 text-4xl font-semibold tracking-tight text-foreground sm:text-5xl">
          {messages.notFound.title}
        </h1>
        <p className="mx-auto mt-4 max-w-xl text-lg text-muted">{messages.notFound.body}</p>
        <Button asChild className="mt-8">
          <Link to="/">{messages.notFound.action}</Link>
        </Button>
      </div>
    </section>
  );
}

