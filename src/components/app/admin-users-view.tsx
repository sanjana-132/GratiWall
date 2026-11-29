"use client";

import { useEffect, useMemo, useState } from "react";
import { Loader2, Search, Users } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { api, apiErrorMessage } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { RoleBadge } from "./status-badge";

// One user row in the admin users table (mirrors the server's PublicUser plus the role-specific optional fields).
interface AdminUser {
  id: string;
  email: string;
  fullName: string;
  role: string;
  studentId?: string | null;
  program?: string | null;
  yearOfStudy?: string | null;
  section?: string | null;
  facultyStaffId?: string | null;
  department?: string | null;
  designation?: string | null;
  createdAt: string;
}

// Shape of the /api/admin/users response.
interface UsersResponse {
  users: AdminUser[];
}

// Admin users page: a searchable table of every account registered on GratiWall.
export function AdminUsersView() {
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [state, setState] = useState<"loading" | "ok" | "error">("loading");
  const [error, setError] = useState<string | null>(null);
  // Free-text search query (matches name, email, role, IDs, program/department, designation).
  const [query, setQuery] = useState("");

  // On mount, fetch the full users list from the admin endpoint.
  useEffect(() => {
    let cancelled = false;
    api
      .get<UsersResponse>("/api/admin/users")
      .then((r) => {
        if (cancelled) return;
        setUsers(r.data.users ?? []);
        setState("ok");
      })
      .catch((e) => {
        if (cancelled) return;
        setError(apiErrorMessage(e, "Could not load users."));
        setState("error");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Filter the users list in memory based on the search query (matches any of the listed fields).
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return users;
    return users.filter((u) =>
      [u.fullName, u.email, u.role, u.studentId, u.program, u.yearOfStudy, u.section, u.facultyStaffId, u.department, u.designation]
        .filter(Boolean)
        .some((v) => (v as string).toLowerCase().includes(q)),
    );
  }, [users, query]);

  return (
    <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 py-8">
      <div className="mb-6 flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2">
            <Users className="size-7 text-amber-600 dark:text-amber-400" />
            Users
          </h1>
          <p className="text-muted-foreground mt-1">
            All accounts registered on GratiWall.
          </p>
        </div>
        <div className="relative w-full sm:w-80">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground pointer-events-none" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by name, email, ID…"
            className="h-11 pl-9"
          />
        </div>
      </div>

      {state === "loading" && (
        <div className="flex flex-col items-center justify-center py-16 text-muted-foreground">
          <Loader2 className="size-6 animate-spin mb-3" />
          Loading users…
        </div>
      )}

      {state === "error" && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {state === "ok" && (
        <>
          <div className="text-sm text-muted-foreground mb-3">
            {filtered.length} of {users.length} users
          </div>
          {filtered.length === 0 ? (
            <Card className="p-10 text-center">
              <Users className="size-10 text-muted-foreground mx-auto mb-3" />
              <h3 className="text-lg font-semibold">No users match</h3>
              <p className="text-sm text-muted-foreground mt-1">
                Try a different search.
              </p>
            </Card>
          ) : (
            <Card className="p-0 overflow-hidden">
              <div className="max-h-[calc(100vh-280px)] overflow-y-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Name</TableHead>
                      <TableHead>Email</TableHead>
                      <TableHead>Role</TableHead>
                      <TableHead>Program / Dept</TableHead>
                      <TableHead>Year / Section or Designation</TableHead>
                      <TableHead>ID</TableHead>
                      <TableHead>Joined</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filtered.map((u) => (
                      <TableRow key={u.id}>
                        <TableCell className="font-medium">{u.fullName}</TableCell>
                        <TableCell className="text-muted-foreground">{u.email}</TableCell>
                        <TableCell>
                          <RoleBadge role={u.role} />
                        </TableCell>
                        <TableCell>
                          {u.role === "student"
                            ? u.program || "—"
                            : u.department || "—"}
                        </TableCell>
                        <TableCell>
                          {u.role === "student"
                            ? [u.yearOfStudy, u.section].filter(Boolean).join(" · ") || "—"
                            : u.designation || "—"}
                        </TableCell>
                        <TableCell className="text-muted-foreground text-xs">
                          {u.studentId || u.facultyStaffId || "—"}
                        </TableCell>
                        <TableCell className="text-muted-foreground">
                          {formatDate(u.createdAt)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </Card>
          )}
        </>
      )}
    </div>
  );
}
