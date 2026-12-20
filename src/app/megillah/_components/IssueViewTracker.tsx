"use client";

import { useEffect, useState } from "react";
import ViewCount from "./ViewCount";

/** Count this tab's first view of the issue. Refreshes and back/forward do not count again. */
export default function IssueViewTracker({ issue, initial }: { issue: number; initial: number }) {
  const [count, setCount] = useState(initial);

  useEffect(() => {
    const key = `megillah_viewed_${issue}`;
    try {
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, "1");
    } catch {
      // Private mode can block sessionStorage. Still count the view.
    }
    void fetch("/api/megillah/views", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ issue }),
      keepalive: true,
    })
      .then((response) => response.json())
      .then((body: { counted?: boolean; count?: number | null }) => {
        if (body.counted && typeof body.count === "number") setCount(body.count);
      })
      .catch(() => undefined);
  }, [issue]);

  return <ViewCount count={count} />;
}
