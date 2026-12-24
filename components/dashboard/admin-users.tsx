"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Ban, Search, ShieldCheck, TriangleAlert, UserCog } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { apiGet, apiPatch, ApiError } from "@/lib/api";
import type { AdminUsersPage, ApiSuccess, UserRole, UserSummary } from "@/lib/types";

const PAGE_SIZE = 10;
const dateFormatter = new Intl.DateTimeFormat("en-US", { dateStyle: "medium" });
const selectClass =
  "flex h-10 w-full rounded-lg border border-input bg-background px-3 text-sm outline-none transition-colors focus:border-ring disabled:opacity-50";

function initialsFor(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
}

function roleBadge(role: UserRole) {
  return (
    <Badge variant={role === "admin" ? "default" : role === "seller" ? "secondary" : "outline"} className="capitalize">
      {role}
    </Badge>
  );
}

/**
 * Admin users (C27): searchable/paginated user table (S7), a manage
 * dialog per user (change role, block/unblock) with the last-active-admin
 * guard surfaced as a note and as the server's 400 message.
 */
export function AdminUsers() {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [searchDraft, setSearchDraft] = useState("");
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<UserSummary | null>(null);
  const [roleDraft, setRoleDraft] = useState<UserRole>("buyer");
  const [manageError, setManageError] = useState<string | null>(null);

  const usersQuery = useQuery({
    queryKey: ["admin-users", page, search],
    queryFn: () =>
      apiGet<ApiSuccess<AdminUsersPage>>(
        `/api/users?page=${page}&pageSize=${PAGE_SIZE}${search ? `&search=${encodeURIComponent(search)}` : ""}`,
      ),
  });
  const users = usersQuery.data?.data?.users ?? [];
  const pagination = usersQuery.data?.data?.pagination;

  function openManage(user: UserSummary) {
    setSelected(user);
    setRoleDraft(user.role);
    setManageError(null);
  }

  function refresh() {
    void queryClient.invalidateQueries({ queryKey: ["admin-users"] });
    void queryClient.invalidateQueries({ queryKey: ["admin-stats"] });
  }

  const roleMutation = useMutation({
    mutationFn: (payload: { id: string; role: UserRole }) =>
      apiPatch<ApiSuccess<UserSummary>>(`/api/users/${payload.id}/role`, { role: payload.role }),
    onSuccess: (res) => {
      toast.success(`Role updated to ${res.data.role}`);
      setSelected(res.data);
      setRoleDraft(res.data.role);
      refresh();
    },
    onError: (err) => {
      const message = err instanceof ApiError ? err.message : "Could not change the role.";
      setManageError(message);
      toast.error(message);
    },
  });

  const statusMutation = useMutation({
    mutationFn: (payload: { id: string; status: "active" | "blocked" }) =>
      apiPatch<ApiSuccess<UserSummary>>(`/api/users/${payload.id}/status`, { status: payload.status }),
    onSuccess: (res) => {
      toast.success(res.data.status === "blocked" ? "User blocked" : "User unblocked");
      setSelected(res.data);
      refresh();
    },
    onError: (err) => {
      const message = err instanceof ApiError ? err.message : "Could not change the status.";
      setManageError(message);
      toast.error(message);
    },
  });

  const busy = roleMutation.isPending || statusMutation.isPending;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Users</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Every account on PixelMart. The last active admin can never be demoted or blocked.
        </p>
      </div>

      <form
        role="search"
        className="flex w-full max-w-md gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          setPage(1);
          setSearch(searchDraft.trim());
        }}
      >
        <Input
          value={searchDraft}
          onChange={(e) => setSearchDraft(e.target.value)}
          placeholder="Search name, email, or phone"
          aria-label="Search users"
        />
        <Button type="submit" variant="outline">
          <Search aria-hidden />
          Search
        </Button>
        {search ? (
          <Button
            type="button"
            variant="ghost"
            onClick={() => {
              setSearchDraft("");
              setSearch("");
              setPage(1);
            }}
          >
            Clear
          </Button>
        ) : null}
      </form>

      {usersQuery.isPending ? (
        <div className="space-y-3" aria-busy>
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-14 w-full" />
          ))}
        </div>
      ) : usersQuery.isError ? (
        <Card>
          <CardContent className="flex flex-col items-center px-6 py-10 text-center">
            <TriangleAlert className="size-10 text-destructive" aria-hidden />
            <p className="mt-3 font-semibold">Couldn&apos;t load users</p>
            <p className="mt-1 max-w-md text-sm text-muted-foreground">
              {usersQuery.error instanceof ApiError
                ? usersQuery.error.message
                : "Something went wrong while loading users."}
            </p>
            <Button type="button" variant="outline" className="mt-4" onClick={() => void usersQuery.refetch()}>
              Try again
            </Button>
          </CardContent>
        </Card>
      ) : users.length === 0 ? (
        <Card>
          <CardContent className="px-6 py-10 text-center text-sm text-muted-foreground">
            No users match {search ? `“${search}”` : "this filter"}.
          </CardContent>
        </Card>
      ) : (
        <>
          <Card>
            <CardContent className="px-0 py-0">
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>User</TableHead>
                      <TableHead>Role</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Registration Date</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {users.map((user) => (
                      <TableRow key={user.id}>
                        <TableCell>
                          <div className="flex items-center gap-3">
                            <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-secondary text-xs font-semibold text-primary">
                              {initialsFor(user.name) || "U"}
                            </span>
                            <div className="min-w-0">
                              <p className="truncate font-medium">{user.name}</p>
                              <p className="truncate text-xs text-muted-foreground">{user.email ?? "—"}</p>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell>{roleBadge(user.role)}</TableCell>
                        <TableCell>
                          <Badge variant={user.status === "active" ? "default" : "destructive"}>
                            {user.status}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          {user.createdAt
                            ? dateFormatter.format(new Date(user.createdAt))
                            : "—"}
                        </TableCell>
                        <TableCell className="text-right">
                          <Button type="button" variant="outline" size="sm" onClick={() => openManage(user)}>
                            <UserCog aria-hidden />
                            Manage
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>

          {pagination && pagination.totalPages > 1 ? (
            <div className="flex items-center justify-between">
              <Button type="button" variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>
                Previous
              </Button>
              <span className="text-sm text-muted-foreground">
                Page {pagination.page} of {pagination.totalPages} ({pagination.total} users)
              </span>
              <Button type="button" variant="outline" size="sm" disabled={page >= pagination.totalPages} onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}>
                Next
              </Button>
            </div>
          ) : null}
        </>
      )}

      <Dialog
        open={Boolean(selected)}
        onOpenChange={(open) => {
          if (!open) setSelected(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Manage user</DialogTitle>
            <DialogDescription>
              {selected ? (
                <>
                  {selected.name} · {selected.email ?? "no email"}
                </>
              ) : null}
            </DialogDescription>
          </DialogHeader>

          {selected ? (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center gap-2 text-sm">
                {roleBadge(selected.role)}
                <Badge variant={selected.status === "active" ? "default" : "destructive"}>
                  {selected.status}
                </Badge>
                {selected.createdAt ? (
                  <span className="text-muted-foreground">
                    Joined {dateFormatter.format(new Date(selected.createdAt))}
                  </span>
                ) : null}
              </div>

              {selected.role === "admin" && selected.status === "active" ? (
                <p className="flex items-start gap-2 rounded-lg bg-secondary px-3 py-2 text-xs text-muted-foreground">
                  <ShieldCheck className="mt-0.5 size-4 shrink-0" aria-hidden />
                  If this is the last active admin, demoting or blocking it is rejected by the
                  server to keep the console reachable.
                </p>
              ) : null}

              <div className="space-y-2">
                <Label htmlFor="manageRole">Role</Label>
                <div className="flex gap-2">
                  <select
                    id="manageRole"
                    className={selectClass}
                    value={roleDraft}
                    disabled={busy}
                    onChange={(e) => setRoleDraft(e.target.value as UserRole)}
                  >
                    <option value="buyer">buyer</option>
                    <option value="seller">seller</option>
                    <option value="admin">admin</option>
                  </select>
                  <Button
                    type="button"
                    disabled={busy || roleDraft === selected.role}
                    onClick={() => roleMutation.mutate({ id: selected.id, role: roleDraft })}
                  >
                    Save role
                  </Button>
                </div>
              </div>

              <div className="space-y-2">
                <Label>Account status</Label>
                <Button
                  type="button"
                  variant={selected.status === "active" ? "destructive" : "outline"}
                  disabled={busy}
                  onClick={() =>
                    statusMutation.mutate({
                      id: selected.id,
                      status: selected.status === "active" ? "blocked" : "active",
                    })
                  }
                >
                  <Ban aria-hidden />
                  {selected.status === "active" ? "Block user" : "Unblock user"}
                </Button>
                <p className="text-xs text-muted-foreground">
                  Blocked users are locked out on their next request (the server re-checks the DB
                  status, not the JWT).
                </p>
              </div>

              {manageError ? (
                <p role="alert" className="rounded-lg border border-destructive/40 bg-destructive/5 px-3 py-2 text-sm text-destructive">
                  {manageError}
                </p>
              ) : null}
            </div>
          ) : null}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setSelected(null)}>
              Done
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
