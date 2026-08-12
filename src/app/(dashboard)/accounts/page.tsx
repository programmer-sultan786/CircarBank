"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Loader2, Plus } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { apiJson, ApiError } from "@/lib/client-api";

type Account = { id: number; accountName: string; accountType: string; balance: number };

function formatMoney(n: number) {
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(n);
}

export default function AccountsPage() {
  const [loading, setLoading] = useState(true);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [creating, setCreating] = useState(false);

  async function load() {
    try {
      const data = await apiJson<{ accounts: Account[] }>("/api/accounts");
      setAccounts(data.accounts);
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : "Failed to load accounts");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function addAccount() {
    setCreating(true);
    try {
      await apiJson("/api/accounts", { method: "POST" });
      toast.success("New account opened");
      await load();
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : "Could not create account");
    } finally {
      setCreating(false);
    }
  }

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">Accounts</h1>
          <p className="text-slate-600 dark:text-slate-400">Select an account to view details and transfer funds.</p>
        </div>
        <Button onClick={addAccount} disabled={creating || loading}>
          {creating ? (
            <>
              <Loader2 className="animate-spin" />
              Opening…
            </>
          ) : (
            <>
              <Plus className="h-4 w-4" />
              New account
            </>
          )}
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Your accounts</CardTitle>
          <CardDescription>Each account has its own balance and history.</CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="space-y-2">
              <Skeleton className="h-14 w-full" />
              <Skeleton className="h-14 w-full" />
            </div>
          ) : accounts.length === 0 ? (
            <p className="text-sm text-muted-foreground">No accounts found.</p>
          ) : (
            <ul className="divide-y rounded-lg border">
              {accounts.map((a) => (
                <li key={a.id}>
                  <Link
                    href={`/accounts/${a.id}`}
                    className="flex items-center justify-between px-4 py-4 transition-colors hover:bg-accent/40"
                  >
                    <div>
                      <p className="font-medium">{a.accountName}</p>
                      <p className="text-xs text-muted-foreground">#{a.id}</p>
                    </div>
                    <span className="text-lg font-semibold tabular-nums">{formatMoney(a.balance)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
