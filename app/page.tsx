import { Suspense } from "react";
import { LunchBoard } from "@/components/lunch-board";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";

export default function HomePage() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col px-4 py-8 sm:px-6">
      <header className="mb-6">
        <p className="text-sm font-medium text-primary">Library lunch</p>
        <h1 className="mt-1 text-3xl font-semibold tracking-tight">Text of the day</h1>
        <p className="mt-2 max-w-xl text-muted-foreground">
          One message goes to everyone on the list. MacroDroid on your phone sends it. A missed day
          moves on, and after the last message the list starts again.
        </p>
      </header>
      <Suspense fallback={<BoardFallback />}>
        <LunchBoard />
      </Suspense>
    </main>
  );
}

function BoardFallback() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Reading the sheet…</CardTitle>
      </CardHeader>
    </Card>
  );
}
