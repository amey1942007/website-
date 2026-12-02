"use client";

import { AdminDashboard } from "@/components/admin/AdminDashboard";
import { RequireUser } from "@/lib/auth";

export default function AdminPage() {
  return (
    <RequireUser admin>
      <AdminDashboard />
    </RequireUser>
  );
}
