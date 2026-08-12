"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { ArrowRight, Wallet } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { apiJson, ApiError } from "@/lib/client-api";

type Account = { id: number; accountName: string; accountType: string; balance: number };
type Tx = {
  id: number;
  fromAccount: number;
  toAccount: number;
  amount: number;
  createdAt: string;
  fromEmail: string;
  toEmail: string;
};

function formatMoney(n: number) {
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(n);
}

export default function DashboardPage() {
  const [loading, setLoading] = useState(true);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [tx, setTx] = useState<Tx[]>([]);
  const [name, setName] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const [a, t, p] = await Promise.all([
          apiJson<{ accounts: Account[] }>("/api/accounts"),
          apiJson<{ transactions: Tx[] }>("/api/transactions"),
          apiJson<{ user: { name: string } }>("/api/profile"),
        ]);
        if (cancelled) return;
        setAccounts(a.accounts);
        setTx(t.transactions.slice(0, 5));
        setName(p.user.name);
      } catch (e) {
        if (!cancelled) toast.error(e instanceof ApiError ? e.message : "Failed to load dashboard");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const total = accounts.reduce((s, a) => s + a.balance, 0);

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight md:text-3xl text-slate-900 dark:text-slate-100">
          {loading ? (
            <Skeleton className="h-9 w-64" />
          ) : (
            <>Welcome back{name ? `, ${name}` : ""}</>
          )}
        </h1>
        <p className="mt-1 text-slate-600 dark:text-slate-400">
          Here is a snapshot of your balances and recent activity.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card className="border-primary/20 bg-gradient-to-br from-card to-primary/5">
          <CardHeader>
            <CardDescription>Total balance</CardDescription>
            <CardTitle className="text-3xl tabular-nums">
              {loading ? <Skeleton className="h-10 w-40" /> : formatMoney(total)}
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            <Badge variant="secondary">{accounts.length} account(s)</Badge>
            <Button variant="outline" size="sm" asChild>
              <Link href="/accounts">
                Manage accounts
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <Wallet className="h-5 w-5 text-primary" />
              Accounts
            </CardTitle>
            <CardDescription>Quick access to each account.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {loading ? (
              <>
                <Skeleton className="h-12 w-full" />
                <Skeleton className="h-12 w-full" />
              </>
            ) : accounts.length === 0 ? (
              <p className="text-sm text-muted-foreground">No accounts yet.</p>
            ) : (
              accounts.map((a) => (
                <Link
                  key={a.id}
                  href={`/accounts/${a.id}`}
                  className="flex items-center justify-between rounded-lg border bg-card px-3 py-2 text-sm transition-colors hover:bg-accent/50"
                >
                  <div className="flex flex-col">
                    <span className="font-medium">{a.accountName}</span>
                    <span className="text-xs text-muted-foreground">#{a.id}</span>
                  </div>
                  <span className="tabular-nums text-muted-foreground">{formatMoney(a.balance)}</span>
                </Link>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0">
          <div>
            <CardTitle className="text-lg">Recent transactions</CardTitle>
            <CardDescription>Latest movements across your accounts.</CardDescription>
          </div>
          <Button variant="ghost" size="sm" asChild>
            <Link href="/transactions">View all</Link>
          </Button>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="space-y-2">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          ) : tx.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No transactions yet. Transfer funds from an account page to get started.
            </p>
          ) : (
            <ul className="divide-y rounded-lg border">
              {tx.map((t) => (
                <li key={t.id} className="flex flex-col gap-1 px-4 py-3 text-sm sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="font-medium tabular-nums">{formatMoney(t.amount)}</p>
                    <p className="text-xs text-muted-foreground">
                      {t.fromEmail} → {t.toEmail}
                    </p>
                  </div>
                  <time className="text-xs text-muted-foreground" dateTime={t.createdAt}>
                    {new Date(t.createdAt).toLocaleString()}
                  </time>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
