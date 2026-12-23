"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Pencil, Plus, Search, TriangleAlert } from "lucide-react";
import { useState, type FormEvent } from "react";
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
import { apiGet, apiPatch, apiPost, ApiError } from "@/lib/api";
import type { ApiSuccess, CategorySummary } from "@/lib/types";

const dateFormatter = new Intl.DateTimeFormat("en-US", { dateStyle: "medium" });

type DialogState =
  | { mode: "create" }
  | { mode: "rename"; category: CategorySummary }
  | null;

/**
 * Admin categories (B4, backed by S8): every category including inactive
 * (`GET /api/categories/all`), create/rename with the server's duplicate
 * 409 surfaced inline, and activate/deactivate. Deactivated categories
 * disappear from public filters and cannot be picked in seller forms.
 */
export function AdminCategories() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [dialog, setDialog] = useState<DialogState>(null);
  const [nameDraft, setNameDraft] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

  const categoriesQuery = useQuery({
    queryKey: ["admin-categories"],
    queryFn: () => apiGet<ApiSuccess<CategorySummary[]>>("/api/categories/all"),
  });
  const categories = categoriesQuery.data?.data ?? [];
  const needle = search.trim().toLowerCase();
  const filtered = needle
    ? categories.filter((c) => c.name.toLowerCase().includes(needle))
    : categories;

  function refresh() {
    void queryClient.invalidateQueries({ queryKey: ["admin-categories"] });
    void queryClient.invalidateQueries({ queryKey: ["categories"] });
    void queryClient.invalidateQueries({ queryKey: ["admin-stats"] });
  }

  function openCreate() {
    setDialog({ mode: "create" });
    setNameDraft("");
    setFormError(null);
  }

  function openRename(category: CategorySummary) {
    setDialog({ mode: "rename", category });
    setNameDraft(category.name);
    setFormError(null);
  }

  function mutationError(err: unknown, fallback: string): string {
    return err instanceof ApiError ? err.message : fallback;
  }

  const createMutation = useMutation({
    mutationFn: (name: string) =>
      apiPost<ApiSuccess<CategorySummary>>("/api/categories", { name }),
    onSuccess: (res) => {
      toast.success(res.message || `Category “${res.data.name}” created`);
      setDialog(null);
      refresh();
    },
    onError: (err) => {
      const message = mutationError(err, "Could not create the category.");
      setFormError(message);
      toast.error(message);
    },
  });

  const renameMutation = useMutation({
    mutationFn: (payload: { id: string; name: string }) =>
      apiPatch<ApiSuccess<CategorySummary>>(`/api/categories/${payload.id}`, {
        name: payload.name,
      }),
    onSuccess: (res) => {
      toast.success(res.message || "Category renamed");
      setDialog(null);
      refresh();
    },
    onError: (err) => {
      const message = mutationError(err, "Could not rename the category.");
      setFormError(message);
      toast.error(message);
    },
  });

  const statusMutation = useMutation({
    mutationFn: (payload: { id: string; isActive: boolean }) =>
      apiPatch<ApiSuccess<CategorySummary>>(`/api/categories/${payload.id}/status`, {
        isActive: payload.isActive,
      }),
    onSuccess: (res) => {
      toast.success(res.message || "Category updated");
      refresh();
    },
    onError: (err) => {
      toast.error(mutationError(err, "Could not update the category status."));
    },
  });

  const formBusy = createMutation.isPending || renameMutation.isPending;
  const trimmedName = nameDraft.trim();
  const renameUnchanged =
    dialog?.mode === "rename" && trimmedName === dialog.category.name;

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!trimmedName) {
      setFormError("Name is required");
      return;
    }
    if (dialog?.mode === "create") {
      createMutation.mutate(trimmedName);
    } else if (dialog?.mode === "rename") {
      renameMutation.mutate({ id: dialog.category.id, name: trimmedName });
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Categories</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Inactive categories disappear from Explore filters and cannot be picked when
            sellers add products.
          </p>
        </div>
        <Button type="button" onClick={openCreate}>
          <Plus aria-hidden />
          New category
        </Button>
      </div>

      <div className="relative w-full max-w-md">
        <Search
          aria-hidden
          className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
        />
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Filter by name"
          aria-label="Filter categories by name"
          className="pl-9"
        />
      </div>

      {categoriesQuery.isPending ? (
        <div className="space-y-3" aria-busy>
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-14 w-full" />
          ))}
        </div>
      ) : categoriesQuery.isError ? (
        <Card>
          <CardContent className="flex flex-col items-center px-6 py-10 text-center">
            <TriangleAlert className="size-10 text-destructive" aria-hidden />
            <p className="mt-3 font-semibold">Couldn&apos;t load categories</p>
            <p className="mt-1 max-w-md text-sm text-muted-foreground">
              {categoriesQuery.error instanceof ApiError
                ? categoriesQuery.error.message
                : "Something went wrong while loading categories."}
            </p>
            <Button
              type="button"
              variant="outline"
              className="mt-4"
              onClick={() => void categoriesQuery.refetch()}
            >
              Try again
            </Button>
          </CardContent>
        </Card>
      ) : filtered.length === 0 ? (
        <Card>
          <CardContent className="px-6 py-10 text-center text-sm text-muted-foreground">
            {categories.length === 0
              ? "No categories yet. Create the first one to make it available to sellers."
              : `No categories match “${search.trim()}”.`}
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="px-0 py-0">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Category</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Created</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.map((category) => {
                    const statusBusy =
                      statusMutation.isPending &&
                      statusMutation.variables?.id === category.id;
                    return (
                      <TableRow key={category.id}>
                        <TableCell className="font-medium">{category.name}</TableCell>
                        <TableCell>
                          <Badge variant={category.isActive ? "default" : "outline"}>
                            {category.isActive ? "Active" : "Inactive"}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-muted-foreground">
                          {dateFormatter.format(new Date(category.createdAt))}
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-2">
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => openRename(category)}
                            >
                              <Pencil aria-hidden />
                              Rename
                            </Button>
                            <Button
                              type="button"
                              variant={category.isActive ? "destructive" : "outline"}
                              size="sm"
                              disabled={statusBusy}
                              onClick={() =>
                                statusMutation.mutate({
                                  id: category.id,
                                  isActive: !category.isActive,
                                })
                              }
                            >
                              {category.isActive ? "Deactivate" : "Activate"}
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      )}

      <Dialog
        open={Boolean(dialog)}
        onOpenChange={(open) => {
          if (!open) setDialog(null);
        }}
      >
        <DialogContent>
          <form onSubmit={onSubmit} className="space-y-5">
            <DialogHeader>
              <DialogTitle>
                {dialog?.mode === "rename" ? "Rename category" : "New category"}
              </DialogTitle>
              <DialogDescription>
                Names must be unique (case-insensitive). New categories start active.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-2">
              <Label htmlFor="categoryName">Name</Label>
              <Input
                id="categoryName"
                value={nameDraft}
                onChange={(e) => setNameDraft(e.target.value)}
                placeholder="e.g. Island Fonts"
                aria-invalid={Boolean(formError)}
                aria-describedby={formError ? "categoryNameError" : undefined}
                autoFocus
              />
            </div>

            {formError ? (
              <p
                id="categoryNameError"
                role="alert"
                className="rounded-lg border border-destructive/40 bg-destructive/5 px-3 py-2 text-sm text-destructive"
              >
                {formError}
              </p>
            ) : null}

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setDialog(null)}
                disabled={formBusy}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={
                  formBusy || !trimmedName || renameUnchanged
                }
              >
                {dialog?.mode === "rename" ? "Save name" : "Create category"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
