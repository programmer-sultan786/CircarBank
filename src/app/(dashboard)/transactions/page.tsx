"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { apiJson, ApiError } from "@/lib/client-api";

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

export default function TransactionsPage() {
  const [loading, setLoading] = useState(true);
  const [transactions, setTransactions] = useState<Tx[]>([]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const data = await apiJson<{ transactions: Tx[] }>("/api/transactions");
        if (!cancelled) setTransactions(data.transactions);
      } catch (e) {
        if (!cancelled) toast.error(e instanceof ApiError ? e.message : "Failed to load transactions");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">Transaction history</h1>
        <p className="text-slate-600 dark:text-slate-400">
          All transfers where you are the sender or recipient.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Activity</CardTitle>
          <CardDescription>Sender and recipient emails help you recognize each transfer.</CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="space-y-2">
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
            </div>
          ) : transactions.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No transactions yet. Send money from an account page to see history here.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-left text-sm">
                <thead>
                  <tr className="border-b text-muted-foreground">
                    <th className="pb-2 pr-4 font-medium">Date</th>
                    <th className="pb-2 pr-4 font-medium">Amount</th>
                    <th className="pb-2 pr-4 font-medium">From</th>
                    <th className="pb-2 font-medium">To</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {transactions.map((t) => (
                    <tr key={t.id} className="align-top">
                      <td className="py-3 pr-4 whitespace-nowrap text-muted-foreground">
                        {new Date(t.createdAt).toLocaleString()}
                      </td>
                      <td className="py-3 pr-4 font-medium tabular-nums">{formatMoney(t.amount)}</td>
                      <td className="py-3 pr-4">
                        <span className="text-muted-foreground">{t.fromEmail}</span>
                        <span className="block text-xs text-muted-foreground/80">
                          Account #{t.fromAccount}
                        </span>
                      </td>
                      <td className="py-3">
                        <span className="text-muted-foreground">{t.toEmail}</span>
                        <span className="block text-xs text-muted-foreground/80">
                          Account #{t.toAccount}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
