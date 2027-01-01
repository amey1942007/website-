"use client";

import { AdminDashboard } from "@/components/admin/AdminDashboard";
import { RequireUser } from "@/lib/auth";
import "@/components/admin/admin-glass.css";

export default function AdminPage() {
  return (
    <RequireUser admin>
      <AdminDashboard />
    </RequireUser>
  );
}
