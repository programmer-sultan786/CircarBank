"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { ArrowLeft, Loader2, Trash2 } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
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

export default function AccountDetailPage() {
  const params = useParams();
  const router = useRouter();
  const id = Number(params.id);
  const [loading, setLoading] = useState(true);
  const [account, setAccount] = useState<Account | null>(null);
  const [tx, setTx] = useState<Tx[]>([]);
  const [toAccount, setToAccount] = useState("");
  const [amount, setAmount] = useState("");
  const [sending, setSending] = useState(false);
  const [deleting, setDeleting] = useState(false);

  async function load() {
    if (!Number.isFinite(id)) return;
    try {
      const [a, t] = await Promise.all([
        apiJson<{ account: Account }>(`/api/accounts/${id}`),
        apiJson<{ transactions: Tx[] }>(`/api/transactions?accountId=${id}`),
      ]);
      setAccount(a.account);
      setTx(t.transactions);
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : "Failed to load account");
      setAccount(null);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    setLoading(true);
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reload when id changes
  }, [id]);

  async function sendTransfer(e: React.FormEvent) {
    e.preventDefault();
    const to = Number(toAccount);
    const amt = Number(amount);
    if (!Number.isFinite(to) || !Number.isFinite(amt) || amt <= 0) {
      toast.error("Enter a valid recipient account ID and amount");
      return;
    }
    setSending(true);
    try {
      await apiJson("/api/transactions", {
        method: "POST",
        body: JSON.stringify({ fromAccount: id, toAccount: to, amount: amt }),
      });
      toast.success("Transfer completed");
      setToAccount("");
      setAmount("");
      await load();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Transfer failed");
    } finally {
      setSending(false);
    }
  }

  async function deleteAccount() {
    setDeleting(true);
    try {
      await apiJson(`/api/accounts/${id}`, { method: "DELETE" });
      toast.success("Account closed");
      router.push("/accounts");
      router.refresh();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Could not delete account");
    } finally {
      setDeleting(false);
    }
  }

  if (!Number.isFinite(id)) {
    return <p className="text-sm text-muted-foreground">Invalid account.</p>;
  }

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" asChild>
          <Link href="/accounts" aria-label="Back to accounts">
            <ArrowLeft className="h-5 w-5" />
          </Link>
        </Button>
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            {loading ? <Skeleton className="h-8 w-48" /> : account?.accountName || `Account #${id}`}
          </h1>
          <p className="text-slate-600 dark:text-slate-400">
            {account?.accountType && <span className="capitalize">{account.accountType}</span>} 
            {account?.accountType && " account"} • Balance, activity, and transfers
          </p>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardDescription>Current balance</CardDescription>
            <CardTitle className="text-3xl tabular-nums">
              {loading ? (
                <Skeleton className="h-10 w-36" />
              ) : account ? (
                formatMoney(account.balance)
              ) : (
                "—"
              )}
            </CardTitle>
          </CardHeader>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Danger zone</CardTitle>
            <CardDescription>Close this account only if it has no required activity.</CardDescription>
          </CardHeader>
          <CardContent>
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="destructive" disabled={loading || !account || deleting}>
                  {deleting ? (
                    <>
                      <Loader2 className="animate-spin" />
                      Closing…
                    </>
                  ) : (
                    <>
                      <Trash2 className="h-4 w-4" />
                      Delete account
                    </>
                  )}
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Delete this account?</AlertDialogTitle>
                  <AlertDialogDescription>
                    You must keep at least one account. Accounts with transaction history cannot be
                    deleted. This action cannot be undone.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction onClick={deleteAccount}>Delete</AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Send money</CardTitle>
          <CardDescription>
            Enter the recipient&apos;s account ID and amount. Transfers are instant and final.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={sendTransfer} className="grid gap-4 sm:grid-cols-2">
            <div className="grid gap-2 sm:col-span-2 md:col-span-1">
              <Label htmlFor="to">Recipient account ID</Label>
              <Input
                id="to"
                inputMode="numeric"
                value={toAccount}
                onChange={(e) => setToAccount(e.target.value)}
                placeholder="e.g. 2"
              />
            </div>
            <div className="grid gap-2 sm:col-span-2 md:col-span-1">
              <Label htmlFor="amount">Amount (USD)</Label>
              <Input
                id="amount"
                inputMode="decimal"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0.00"
              />
            </div>
            <div className="sm:col-span-2">
              <Button type="submit" disabled={sending || loading || !account}>
                {sending ? (
                  <>
                    <Loader2 className="animate-spin" />
                    Sending…
                  </>
                ) : (
                  "Send transfer"
                )}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Transactions</CardTitle>
          <CardDescription>Transfers involving this account.</CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <Skeleton className="h-24 w-full" />
          ) : tx.length === 0 ? (
            <p className="text-sm text-muted-foreground">No transactions for this account yet.</p>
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
