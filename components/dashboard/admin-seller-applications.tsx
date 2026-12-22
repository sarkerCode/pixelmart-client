"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, ClipboardCheck, Eye, TriangleAlert, XCircle } from "lucide-react";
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
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { apiGet, apiPatch, ApiError } from "@/lib/api";
import type {
  AdminSellerApplication,
  AdminSellerApplicationsPage,
  ApiSuccess,
  SellerApplication,
} from "@/lib/types";

const PAGE_SIZE = 10;
const dateFormatter = new Intl.DateTimeFormat("en-US", { dateStyle: "medium" });
const selectClass =
  "flex h-10 w-full rounded-lg border border-input bg-background px-3 text-sm outline-none transition-colors focus:border-ring disabled:opacity-50";

const STATUS_VARIANTS = {
  pending: { label: "Pending", variant: "secondary" },
  approved: { label: "Approved", variant: "default" },
  rejected: { label: "Rejected", variant: "destructive" },
} as const;

/**
 * Admin seller applications (C27): queue with status filter from S9,
 * detail dialog (store info + applicant), approve (transactional role
 * flip on the server) or reject with a required reason.
 */
export function AdminSellerApplications() {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [rejecting, setRejecting] = useState(false);
  const [rejectReason, setRejectReason] = useState("");
  const [dialogError, setDialogError] = useState<string | null>(null);

  const listQuery = useQuery({
    queryKey: ["admin-seller-applications", page, statusFilter],
    queryFn: () =>
      apiGet<ApiSuccess<AdminSellerApplicationsPage>>(
        `/api/seller-applications?page=${page}&pageSize=${PAGE_SIZE}${statusFilter ? `&status=${statusFilter}` : ""}`,
      ),
  });

  const detailQuery = useQuery({
    queryKey: ["admin-seller-application", selectedId],
    enabled: Boolean(selectedId),
    queryFn: () =>
      apiGet<ApiSuccess<AdminSellerApplication>>(`/api/seller-applications/${selectedId}`),
    retry: false,
  });

  const applications = listQuery.data?.data?.applications ?? [];
  const pagination = listQuery.data?.data?.pagination;
  const selected = detailQuery.data?.data ?? null;

  function closeDialog() {
    setSelectedId(null);
    setRejecting(false);
    setRejectReason("");
    setDialogError(null);
  }

  function refresh() {
    void queryClient.invalidateQueries({ queryKey: ["admin-seller-applications"] });
    void queryClient.invalidateQueries({ queryKey: ["admin-seller-application"] });
    void queryClient.invalidateQueries({ queryKey: ["admin-users"] });
    void queryClient.invalidateQueries({ queryKey: ["admin-stats"] });
  }

  const approveMutation = useMutation({
    mutationFn: (id: string) =>
      apiPatch<ApiSuccess<SellerApplication>>(`/api/seller-applications/${id}/approve`),
    onSuccess: () => {
      toast.success("Application approved", {
        description: "The applicant's role is now seller.",
      });
      closeDialog();
      refresh();
    },
    onError: (err) => {
      const message = err instanceof ApiError ? err.message : "Could not approve the application.";
      setDialogError(message);
      toast.error(message);
    },
  });

  const rejectMutation = useMutation({
    mutationFn: (payload: { id: string; reason: string }) =>
      apiPatch<ApiSuccess<SellerApplication>>(`/api/seller-applications/${payload.id}/reject`, {
        reason: payload.reason,
      }),
    onSuccess: () => {
      toast.success("Application rejected");
      closeDialog();
      refresh();
    },
    onError: (err) => {
      const message = err instanceof ApiError ? err.message : "Could not reject the application.";
      setDialogError(message);
      toast.error(message);
    },
  });

  const busy = approveMutation.isPending || rejectMutation.isPending;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Seller applications</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Approve flips the applicant to a seller account; reject requires a reason the applicant
          sees.
        </p>
      </div>

      <div className="w-full max-w-xs">
        <label htmlFor="applicationStatusFilter" className="mb-1.5 block text-sm font-medium">
          Filter by status
        </label>
        <select
          id="applicationStatusFilter"
          className={selectClass}
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
        >
          <option value="">All statuses</option>
          <option value="pending">Pending</option>
          <option value="approved">Approved</option>
          <option value="rejected">Rejected</option>
        </select>
      </div>

      {listQuery.isPending ? (
        <div className="space-y-3" aria-busy>
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-20 w-full" />
          ))}
        </div>
      ) : listQuery.isError ? (
        <Card>
          <CardContent className="flex flex-col items-center px-6 py-10 text-center">
            <TriangleAlert className="size-10 text-destructive" aria-hidden />
            <p className="mt-3 font-semibold">Couldn&apos;t load applications</p>
            <p className="mt-1 max-w-md text-sm text-muted-foreground">
              {listQuery.error instanceof ApiError
                ? listQuery.error.message
                : "Something went wrong while loading applications."}
            </p>
            <Button type="button" variant="outline" className="mt-4" onClick={() => void listQuery.refetch()}>
              Try again
            </Button>
          </CardContent>
        </Card>
      ) : applications.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center px-6 py-12 text-center">
            <ClipboardCheck className="size-10 text-muted-foreground" aria-hidden />
            <p className="mt-3 font-semibold">
              {statusFilter ? "No applications with this status" : "No applications yet"}
            </p>
            <p className="mt-1 max-w-md text-sm text-muted-foreground">
              Buyer applications from the Become a Seller page appear here.
            </p>
          </CardContent>
        </Card>
      ) : (
        <>
          <ul className="space-y-3">
            {applications.map((application) => {
              const status = STATUS_VARIANTS[application.status];
              return (
                <li key={application.id}>
                  <Card>
                    <CardContent className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-4">
                      <div className="min-w-0 flex-1">
                        <p className="flex flex-wrap items-center gap-2">
                          <span className="truncate font-semibold">{application.storeName}</span>
                          <Badge variant={status.variant}>{status.label}</Badge>
                        </p>
                        <p className="mt-0.5 line-clamp-1 text-sm text-muted-foreground">
                          {application.user
                            ? `${application.user.name} · ${application.user.email}`
                            : `Applicant ${application.userId}`}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          Submitted {dateFormatter.format(new Date(application.createdAt))}
                        </p>
                      </div>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setSelectedId(application.id);
                          setRejecting(false);
                          setRejectReason("");
                          setDialogError(null);
                        }}
                      >
                        <Eye aria-hidden />
                        Review
                      </Button>
                    </CardContent>
                  </Card>
                </li>
              );
            })}
          </ul>

          {pagination && pagination.totalPages > 1 ? (
            <div className="flex items-center justify-between">
              <Button type="button" variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>
                Previous
              </Button>
              <span className="text-sm text-muted-foreground">
                Page {pagination.page} of {pagination.totalPages} ({pagination.total} applications)
              </span>
              <Button type="button" variant="outline" size="sm" disabled={page >= pagination.totalPages} onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}>
                Next
              </Button>
            </div>
          ) : null}
        </>
      )}

      <Dialog
        open={Boolean(selectedId)}
        onOpenChange={(open) => {
          if (!open) closeDialog();
        }}
      >
        <DialogContent className="max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Seller application</DialogTitle>
            <DialogDescription>
              {selected?.user ? `${selected.user.name} · ${selected.user.email}` : "Applicant details"}
            </DialogDescription>
          </DialogHeader>

          {detailQuery.isPending ? (
            <div className="space-y-3 py-2" aria-busy>
              <Skeleton className="h-16 w-full" />
              <Skeleton className="h-24 w-full" />
            </div>
          ) : detailQuery.isError || !selected ? (
            <p className="py-4 text-sm text-destructive">
              {detailQuery.error instanceof ApiError
                ? detailQuery.error.message
                : "Could not load this application."}
            </p>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant={STATUS_VARIANTS[selected.status].variant}>
                  {STATUS_VARIANTS[selected.status].label}
                </Badge>
                <span className="text-xs text-muted-foreground">
                  Submitted {dateFormatter.format(new Date(selected.createdAt))}
                </span>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Store name</p>
                <p className="font-semibold">{selected.storeName}</p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Store description</p>
                <p className="text-sm whitespace-pre-line">{selected.storeDescription}</p>
              </div>
              {selected.reason ? (
                <p className="rounded-lg bg-destructive/5 px-3 py-2 text-sm text-destructive">
                  Rejection reason: {selected.reason}
                </p>
              ) : null}

              {selected.status === "pending" ? (
                rejecting ? (
                  <div className="space-y-2">
                    <Label htmlFor="rejectReason">Rejection reason (required)</Label>
                    <Textarea
                      id="rejectReason"
                      value={rejectReason}
                      onChange={(e) => setRejectReason(e.target.value)}
                      rows={3}
                      maxLength={500}
                      disabled={busy}
                      placeholder="Explain what the applicant should fix…"
                    />
                    <div className="flex flex-wrap gap-2">
                      <Button
                        type="button"
                        variant="destructive"
                        disabled={busy || !rejectReason.trim()}
                        onClick={() =>
                          rejectMutation.mutate({ id: selected.id, reason: rejectReason.trim() })
                        }
                      >
                        {rejectMutation.isPending ? "Rejecting…" : "Confirm rejection"}
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        disabled={busy}
                        onClick={() => setRejecting(false)}
                      >
                        Back
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    <Button
                      type="button"
                      disabled={busy}
                      onClick={() => approveMutation.mutate(selected.id)}
                    >
                      <CheckCircle2 aria-hidden />
                      {approveMutation.isPending ? "Approving…" : "Approve application"}
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      className="hover:text-destructive"
                      disabled={busy}
                      onClick={() => setRejecting(true)}
                    >
                      <XCircle aria-hidden />
                      Reject…
                    </Button>
                  </div>
                )
              ) : (
                <p className="text-sm text-muted-foreground">
                  This application is already {selected.status}.
                </p>
              )}

              {dialogError ? (
                <p role="alert" className="rounded-lg border border-destructive/40 bg-destructive/5 px-3 py-2 text-sm text-destructive">
                  {dialogError}
                </p>
              ) : null}
            </div>
          )}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={closeDialog}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
