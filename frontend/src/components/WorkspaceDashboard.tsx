"use client";

import { useMemo, useState, useSyncExternalStore, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { ArrowDownLeft, ArrowUpRight, Plus, ShoppingBag, Target, X } from "lucide-react";
import GlassWorkspace, {
  type GlassSettings,
  type WorkspaceGoal,
} from "@/components/ui/adjustable-glass-dashboard";
import ThemeToggle from "@/components/ThemeToggle";
import TransactionForm, {
  TRANSACTION_CATEGORIES,
} from "@/components/TransactionForm";
import { deleteTransaction } from "@/actions/transactions";
import {
  createSavingsGoal,
  deleteSavingsGoal,
  mutateSavingsGoal,
} from "@/actions/goals";
import {
  toDayKey,
  type GoalMutationKind,
  type SavingsGoalItem,
  type TransactionItem,
} from "@/lib/validation";
import {
  buildWorkspaceData,
  parseSavedGlassJson,
} from "@/lib/workspace-adapter";

type Props = {
  initialTransactions: TransactionItem[];
  initialGoals: SavingsGoalItem[];
  periodLabel: string;
  initialNowIso: string;
};

const BACKDROP_URL =
  "https://images.unsplash.com/photo-1706486540611-3b4221f1c3ad?auto=format&fit=crop&w=1600&q=85";

const DEFAULT_GLASS: Partial<GlassSettings> = {
  blur: 22,
  opacity: 0.34,
  saturation: 1.25,
  edge: 0.65,
  tint: "#eadbc7",
};

const GLASS_STORAGE_KEY = "1money-glass-v1";
const GLASS_EVENT = "1money-glass-change";
const DEFAULT_GLASS_JSON = JSON.stringify(DEFAULT_GLASS);

function subscribeGlassEvent(callback: () => void) {
  window.addEventListener(GLASS_EVENT, callback);
  window.addEventListener("storage", callback);
  return () => {
    window.removeEventListener(GLASS_EVENT, callback);
    window.removeEventListener("storage", callback);
  };
}

function readStorageJson(key: string, fallbackJson: string): string {
  try {
    return localStorage.getItem(key) ?? fallbackJson;
  } catch {
    return fallbackJson;
  }
}

function formatIdr(value: number): string {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(value);
}

function formatDotsInput(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (!digits) return "";
  return new Intl.NumberFormat("id-ID").format(Number(digits));
}

function GlassModal({
  title,
  subtitle,
  onClose,
  children,
}: {
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: ReactNode;
}) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-lg rounded-3xl border border-border/70 bg-card/90 text-card-foreground backdrop-blur-xl shadow-2xl p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-foreground">{title}</h2>
            {subtitle && (
              <p className="text-xs text-muted-foreground">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-full flex items-center justify-center text-muted-foreground hover:bg-secondary transition-colors cursor-pointer"
            aria-label={`Tutup ${title}`}
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export default function WorkspaceDashboard({
  initialTransactions,
  initialGoals,
  periodLabel,
  initialNowIso,
}: Props) {
  const router = useRouter();
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [goalModalOpen, setGoalModalOpen] = useState(false);
  const [mutationTarget, setMutationTarget] = useState<{
    goal: SavingsGoalItem;
    kind: GoalMutationKind;
  } | null>(null);
  const [deletingTxId, setDeletingTxId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [selectedDate, setSelectedDate] = useState(() =>
    toDayKey(new Date(initialNowIso))
  );

  // Create Goal form state
  const [goalName, setGoalName] = useState("");
  const [goalInitialSaved, setGoalInitialSaved] = useState("");
  const [goalTarget, setGoalTarget] = useState("");
  const [goalSubmitting, setGoalSubmitting] = useState(false);
  const [goalError, setGoalError] = useState<string | null>(null);

  // Mutate Goal form state
  const [mutAmount, setMutAmount] = useState("");
  const [mutCategory, setMutCategory] = useState<string>("Pendidikan");
  const [mutNote, setMutNote] = useState("");
  const [mutDate, setMutDate] = useState(() =>
    toDayKey(new Date(initialNowIso))
  );
  const [mutSubmitting, setMutSubmitting] = useState(false);
  const [mutError, setMutError] = useState<string | null>(null);

  const glassJson = useSyncExternalStore(
    subscribeGlassEvent,
    () => readStorageJson(GLASS_STORAGE_KEY, DEFAULT_GLASS_JSON),
    () => DEFAULT_GLASS_JSON
  );

  const savedGlass: Partial<GlassSettings> = useMemo(
    () => parseSavedGlassJson(glassJson, DEFAULT_GLASS),
    [glassJson]
  );

  const referenceNow = useMemo(() => new Date(initialNowIso), [initialNowIso]);

  const workspaceData = useMemo(
    () => buildWorkspaceData(initialTransactions, initialGoals, referenceNow),
    [initialTransactions, initialGoals, referenceNow]
  );

  const workspaceGoals: WorkspaceGoal[] = useMemo(
    () =>
      initialGoals.map((g) => ({
        id: String(g.id),
        name: g.name,
        saved: g.saved,
        target: g.target,
        color: g.color ?? "#326b54",
      })),
    [initialGoals]
  );

  const handleDeleteTransaction = async (id: string) => {
    if (deletingTxId) return;
    if (
      typeof window !== "undefined" &&
      !window.confirm("Yakin ingin menghapus transaksi ini dari database?")
    ) {
      return;
    }
    const numericId = Number(id);
    if (!Number.isInteger(numericId) || numericId <= 0) return;

    setDeletingTxId(id);
    setActionError(null);
    try {
      await deleteTransaction(numericId);
      router.refresh();
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "Gagal menghapus transaksi."
      );
    } finally {
      setDeletingTxId(null);
    }
  };

  const handleCreateGoal = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetNum = Number(goalTarget.replace(/\D/g, ""));
    const initialNum = Number(goalInitialSaved.replace(/\D/g, "")) || 0;
    if (!goalName.trim() || !targetNum || targetNum <= 0) return;

    setGoalSubmitting(true);
    setGoalError(null);
    try {
      await createSavingsGoal({
        name: goalName.trim(),
        target: targetNum,
        initialSaved: initialNum,
      });
      setGoalName("");
      setGoalInitialSaved("");
      setGoalTarget("");
      setGoalModalOpen(false);
      router.refresh();
    } catch (err) {
      setGoalError(
        err instanceof Error ? err.message : "Gagal membuat target tabungan."
      );
    } finally {
      setGoalSubmitting(false);
    }
  };

  const openGoalMutation = (goalId: string, kind: GoalMutationKind) => {
    const goal = initialGoals.find((g) => String(g.id) === goalId);
    if (!goal) return;
    setMutAmount("");
    setMutNote("");
    setMutError(null);
    setMutCategory("Pendidikan");
    setMutDate(toDayKey(new Date()));
    setMutationTarget({ goal, kind });
  };

  const handleGoalMutation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mutationTarget) return;
    const numericAmount = Number(mutAmount.replace(/\D/g, ""));
    if (!numericAmount || numericAmount <= 0) return;

    setMutSubmitting(true);
    setMutError(null);
    try {
      await mutateSavingsGoal({
        goalId: mutationTarget.goal.id,
        kind: mutationTarget.kind,
        amount: numericAmount,
        category: mutationTarget.kind === "SPEND" ? mutCategory : "Tabungan",
        description: mutNote.trim() || undefined,
        date: new Date(`${mutDate}T00:00:00`),
      });
      setMutationTarget(null);
      router.refresh();
    } catch (err) {
      setMutError(
        err instanceof Error ? err.message : "Gagal memproses mutasi tabungan."
      );
    } finally {
      setMutSubmitting(false);
    }
  };

  const handleDeleteGoal = async (id: string) => {
    const goal = initialGoals.find((g) => String(g.id) === id);
    if (!goal) return;
    const confirmMsg =
      goal.saved > 0
        ? `Hapus target "${goal.name}"? Dana terkunci sebesar ${formatIdr(goal.saved)} akan dikembalikan ke Saldo Bebas.`
        : `Hapus target "${goal.name}"?`;
    if (typeof window !== "undefined" && !window.confirm(confirmMsg)) {
      return;
    }

    setActionError(null);
    try {
      await deleteSavingsGoal(goal.id);
      router.refresh();
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "Gagal menghapus target tabungan."
      );
    }
  };

  const handleGlassChange = (next: GlassSettings) => {
    try {
      localStorage.setItem(GLASS_STORAGE_KEY, JSON.stringify(next));
      window.dispatchEvent(new Event(GLASS_EVENT));
    } catch {
      // Ignore storage errors in private browsing
    }
  };

  return (
    <>
      {actionError && (
        <div
          role="alert"
          className="fixed top-4 left-1/2 -translate-x-1/2 z-50 flex items-center gap-3 rounded-xl border border-destructive/40 bg-card/95 px-4 py-2.5 text-xs font-semibold text-destructive shadow-lg backdrop-blur-md"
        >
          <span>{actionError}</span>
          <button
            type="button"
            onClick={() => setActionError(null)}
            aria-label="Tutup peringatan"
            className="text-muted-foreground hover:text-foreground cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      <GlassWorkspace
        brand="1Money"
        backgroundImage={BACKDROP_URL}
        balance={workspaceData.balance}
        balanceMetaNote={`Total kas ${formatIdr(workspaceData.totalCash)} · Terkunci di tabungan ${formatIdr(workspaceData.totalAllocated)}`}
        balanceChange={workspaceData.balanceChange}
        account={{ name: "Dompet Utama (MySQL)" }}
        periodLabel={periodLabel}
        cashFlowPeriods={workspaceData.cashFlowPeriods}
        initialPeriodId="month"
        footerNote="Saldo bebas otomatis dikurangi dana yang dikunci di tabungan"
        savingsNote="Dana yang disisihkan dikunci dari Saldo Bebas tanpa dihitung sebagai pengeluaran hingga dibelanjakan."
        transactions={workspaceData.transactions}
        goals={workspaceGoals}
        glass={savedGlass}
        defaultGlass={DEFAULT_GLASS}
        onGlassChange={handleGlassChange}
        currency="IDR"
        locale="id-ID"
        useHostTheme
        deletingTransactionId={deletingTxId}
        onDeleteTransaction={handleDeleteTransaction}
        onDeleteGoal={handleDeleteGoal}
        renderGoalActions={(g) => (
          <>
            <button
              type="button"
              onClick={() => openGoalMutation(g.id, "ALLOCATE")}
              className="inline-flex items-center gap-1 rounded-lg border border-border/80 bg-secondary/70 hover:bg-secondary px-2.5 py-1 text-[11px] font-semibold text-foreground transition-colors"
            >
              <ArrowDownLeft className="w-3 h-3" />
              Sisihkan
            </button>
            <button
              type="button"
              onClick={() => openGoalMutation(g.id, "RELEASE")}
              disabled={g.saved <= 0}
              className="inline-flex items-center gap-1 rounded-lg border border-border/80 bg-secondary/70 hover:bg-secondary px-2.5 py-1 text-[11px] font-semibold text-foreground transition-colors disabled:opacity-40"
            >
              <ArrowUpRight className="w-3 h-3" />
              Tarik
            </button>
            <button
              type="button"
              onClick={() => openGoalMutation(g.id, "SPEND")}
              disabled={g.saved <= 0}
              className="inline-flex items-center gap-1 rounded-lg border border-primary/40 bg-primary/15 hover:bg-primary/25 px-2.5 py-1 text-[11px] font-semibold text-primary transition-colors disabled:opacity-40"
            >
              <ShoppingBag className="w-3 h-3" />
              Pakai
            </button>
          </>
        )}
        headerActions={
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setAddModalOpen(true)}
              className="gw-button"
            >
              <Plus size={14} aria-hidden="true" />
              <span>Catat Transaksi</span>
            </button>
            <ThemeToggle />
          </div>
        }
        savingsActions={
          <button
            type="button"
            onClick={() => {
              setGoalError(null);
              setGoalModalOpen(true);
            }}
            className="gw-button ml-auto"
          >
            <Target size={14} aria-hidden="true" />
            <span>Tambah Target</span>
          </button>
        }
      />

      {addModalOpen && (
        <GlassModal
          title="Catat Transaksi Baru"
          subtitle="Simpan pemasukan atau pengeluaran ke database MySQL"
          onClose={() => setAddModalOpen(false)}
        >
          <TransactionForm
            date={selectedDate}
            onDateChange={setSelectedDate}
            onSuccess={() => {
              router.refresh();
              setAddModalOpen(false);
            }}
          />
        </GlassModal>
      )}

      {goalModalOpen && (
        <GlassModal
          title="Target Tabungan Baru"
          subtitle={`Saldo bebas tersedia: ${formatIdr(workspaceData.balance)}`}
          onClose={() => setGoalModalOpen(false)}
        >
          <form onSubmit={handleCreateGoal} className="space-y-4">
            {goalError && (
              <div
                role="alert"
                className="rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-2.5 text-xs font-medium text-destructive"
              >
                {goalError}
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-muted-foreground mb-1.5 uppercase tracking-wider">
                Nama Target
              </label>
              <input
                type="text"
                required
                value={goalName}
                onChange={(e) => setGoalName(e.target.value)}
                placeholder="Contoh: Dana Pendidikan Anak"
                className="w-full bg-input/70 border border-border rounded-xl px-4 py-2.5 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring/30"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-muted-foreground mb-1.5 uppercase tracking-wider">
                  Dana Awal (Rp)
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={formatDotsInput(goalInitialSaved)}
                  onChange={(e) =>
                    setGoalInitialSaved(e.target.value.replace(/\D/g, ""))
                  }
                  placeholder="0"
                  className="w-full bg-input/70 border border-border rounded-xl px-4 py-2.5 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring/30"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-muted-foreground mb-1.5 uppercase tracking-wider">
                  Target (Rp)
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  required
                  value={formatDotsInput(goalTarget)}
                  onChange={(e) =>
                    setGoalTarget(e.target.value.replace(/\D/g, ""))
                  }
                  placeholder="10.000.000"
                  className="w-full bg-input/70 border border-border rounded-xl px-4 py-2.5 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring/30"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={goalSubmitting}
              className="w-full py-2.5 rounded-xl bg-primary hover:opacity-90 text-primary-foreground text-sm font-semibold transition-opacity cursor-pointer disabled:opacity-50"
            >
              {goalSubmitting ? "Menyimpan..." : "Simpan Target"}
            </button>
          </form>
        </GlassModal>
      )}

      {mutationTarget && (
        <GlassModal
          title={
            mutationTarget.kind === "ALLOCATE"
              ? `Sisihkan ke ${mutationTarget.goal.name}`
              : mutationTarget.kind === "RELEASE"
                ? `Tarik dari ${mutationTarget.goal.name}`
                : `Pakai ${mutationTarget.goal.name}`
          }
          subtitle={
            mutationTarget.kind === "ALLOCATE"
              ? `Mengunci dana dari Saldo Bebas (tersedia ${formatIdr(workspaceData.balance)})`
              : mutationTarget.kind === "RELEASE"
                ? `Mengembalikan dana ke Saldo Bebas (terkunci ${formatIdr(mutationTarget.goal.saved)})`
                : `Membelanjakan dana tabungan (terkunci ${formatIdr(mutationTarget.goal.saved)})`
          }
          onClose={() => setMutationTarget(null)}
        >
          <form onSubmit={handleGoalMutation} className="space-y-4">
            {mutError && (
              <div
                role="alert"
                className="rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-2.5 text-xs font-medium text-destructive"
              >
                {mutError}
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-muted-foreground mb-1.5 uppercase tracking-wider">
                Nominal (Rp)
              </label>
              <input
                type="text"
                inputMode="numeric"
                required
                value={formatDotsInput(mutAmount)}
                onChange={(e) =>
                  setMutAmount(e.target.value.replace(/\D/g, ""))
                }
                placeholder="10.000.000"
                className="w-full bg-input/70 border border-border rounded-xl px-4 py-2.5 text-lg font-bold text-foreground focus:outline-none focus:ring-2 focus:ring-ring/30"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-muted-foreground mb-1.5 uppercase tracking-wider">
                  Tanggal
                </label>
                <input
                  type="date"
                  value={mutDate}
                  onChange={(e) => setMutDate(e.target.value)}
                  className="w-full bg-input/70 border border-border rounded-xl px-4 py-2.5 text-sm text-foreground dark:[color-scheme:dark]"
                />
              </div>

              {mutationTarget.kind === "SPEND" && (
                <div>
                  <label className="block text-xs font-semibold text-muted-foreground mb-1.5 uppercase tracking-wider">
                    Kategori Pengeluaran
                  </label>
                  <select
                    value={mutCategory}
                    onChange={(e) => setMutCategory(e.target.value)}
                    className="w-full bg-input/70 border border-border rounded-xl px-3 py-2.5 text-sm text-foreground"
                  >
                    {TRANSACTION_CATEGORIES.EXPENSE.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-muted-foreground mb-1.5 uppercase tracking-wider">
                Caption / Catatan (opsional)
              </label>
              <input
                type="text"
                value={mutNote}
                onChange={(e) => setMutNote(e.target.value)}
                placeholder={
                  mutationTarget.kind === "ALLOCATE"
                    ? "Contoh: Alokasi gaji Desember"
                    : mutationTarget.kind === "RELEASE"
                      ? "Contoh: Pindah balik ke kas"
                      : "Contoh: Bayar uang pangkal sekolah"
                }
                className="w-full bg-input/70 border border-border rounded-xl px-4 py-2.5 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring/30"
              />
            </div>

            <button
              type="submit"
              disabled={mutSubmitting || !mutAmount}
              className="w-full py-2.5 rounded-xl bg-primary hover:opacity-90 text-primary-foreground text-sm font-semibold transition-opacity cursor-pointer disabled:opacity-50"
            >
              {mutSubmitting ? "Memproses..." : "Konfirmasi Mutasi"}
            </button>
          </form>
        </GlassModal>
      )}
    </>
  );
}
