"use client";

import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";

export function SetCurrentButton({ yearId }: { yearId: string }) {
  const router = useRouter();

  async function handleClick() {
    const res = await fetch(`/api/v1/academics/years?id=${yearId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isCurrent: true }),
    });
    if (res.ok) router.refresh();
  }

  return (
    <Button variant="outline" size="sm" onClick={handleClick}>
      Set as Current
    </Button>
  );
}
