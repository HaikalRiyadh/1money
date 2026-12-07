import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import {
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  ChartNoAxesCombined,
  Home,
  Minus,
  Moon,
  Plus,
  RefreshCw,
  Search,
  Settings2,
  ShoppingBag,
  Sun,
  Target,
  Trash2,
  Wallet,
  X,
} from 'lucide-react-native';
import { BlurView } from 'expo-blur';
import CashFlowChart from './src/components/CashFlowChart';
import CategoryIcon from './src/components/CategoryIcon';
import DollarSignIcon, {
  type DollarSignIconHandle,
} from './src/components/DollarSignIcon';
import GlassPanel from './src/components/GlassPanel';
import TransactionList from './src/components/TransactionList';
import { useTransactions } from './src/hooks/useTransactions';
import AddTransactionScreen from './src/screens/AddTransactionScreen';
import {
  DEFAULT_MOBILE_GLASS,
  type GlassPreference,
  type SavingsGoal,
  clearApiBaseUrl,
  getApiBaseUrl,
  getDefaultApiBase,
  getGlassPreference,
  getThemePreference,
  initDatabase,
  setApiBaseUrl,
  setGlassPreference,
  setThemePreference,
} from './src/db/database';
import { checkServerHealth } from './src/services/api';
import { EXPENSE_CATEGORIES } from './src/utils/categories';
import {
  formatNumberDots,
  formatRupiah,
  getMonthLabel,
  todayISO,
} from './src/utils/format';
import {
  BACKDROP_IMAGE_URL,
  DARK_THEME,
  LIGHT_THEME,
  withAlpha,
} from './src/utils/theme';
import {
  type GoalMutationKind,
  buildMobileWorkspaceData,
} from './src/utils/workspace';

type WorkspaceTab = 'overview' | 'activity' | 'savings' | 'reports';

const TABS: Array<{ id: WorkspaceTab; label: string; icon: typeof Home }> = [
  { id: 'overview', label: 'Overview', icon: Home },
  { id: 'activity', label: 'Activity', icon: Wallet },
  { id: 'savings', label: 'Savings', icon: Target },
  { id: 'reports', label: 'Reports', icon: ChartNoAxesCombined },
];

const GLASS_PRESETS: Array<{ name: string; value: GlassPreference }> = [
  { name: 'Clear', value: { blur: 18, opacity: 0.36, tint: '#ffffff' } },
  { name: 'Frosted', value: DEFAULT_MOBILE_GLASS },
  { name: 'Solid', value: { blur: 70, opacity: 0.9, tint: '#ffffff' } },
];

const TINT_SWATCHES = ['#f8f5ef', '#ffffff', '#eadbc7', '#dce8de'];

export default function App() {
  const {
    transactions,
    goals,
    loaded,
    isOnline,
    refresh,
    add,
    remove,
    createGoal,
    mutateGoal,
    deleteGoal,
  } = useTransactions();

  const [tab, setTab] = useState<WorkspaceTab>('overview');
  const brandIconRef = useRef<DollarSignIconHandle>(null);
  const [periodId, setPeriodId] = useState<'week' | 'month' | 'year'>('month');
  const [searchFilter, setSearchFilter] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  const [themeMode, setThemeMode] = useState<'light' | 'dark'>('light');
  const [glass, setGlass] = useState<GlassPreference>(DEFAULT_MOBILE_GLASS);
  const [backdropFailed, setBackdropFailed] = useState(false);

  const [addOpen, setAddOpen] = useState(false);
  const [glassModalOpen, setGlassModalOpen] = useState(false);
  const [serverModalOpen, setServerModalOpen] = useState(false);
  const [serverUrlInput, setServerUrlInput] = useState('');
  const [testingConnection, setTestingConnection] = useState(false);

  // Create Goal modal
  const [goalModalOpen, setGoalModalOpen] = useState(false);
  const [goalName, setGoalName] = useState('');
  const [goalInitialSaved, setGoalInitialSaved] = useState('');
  const [goalTarget, setGoalTarget] = useState('');
  const [goalSaving, setGoalSaving] = useState(false);

  // Mutate Goal modal
  const [mutationTarget, setMutationTarget] = useState<{
    goal: SavingsGoal;
    kind: GoalMutationKind;
  } | null>(null);
  const [mutAmount, setMutAmount] = useState('');
  const [mutCategory, setMutCategory] = useState('Pendidikan');
  const [mutNote, setMutNote] = useState('');
  const [mutSaving, setMutSaving] = useState(false);

  useEffect(() => {
    initDatabase();
    setThemeMode(getThemePreference());
    setGlass(getGlassPreference());
  }, []);

  useEffect(() => {
    setServerUrlInput(getApiBaseUrl());
  }, [serverModalOpen]);

  const theme = themeMode === 'dark' ? DARK_THEME : LIGHT_THEME;
  const monthLabel = useMemo(() => getMonthLabel(new Date()), []);
  const workspace = useMemo(
    () => buildMobileWorkspaceData(transactions, goals),
    [transactions, goals]
  );

  const selectedPeriod = useMemo(
    () =>
      workspace.cashFlowPeriods.find((p) => p.id === periodId) ??
      workspace.cashFlowPeriods[1],
    [workspace.cashFlowPeriods, periodId]
  );

  const periodIncome = useMemo(
    () => selectedPeriod.points.reduce((s, p) => s + p.income, 0),
    [selectedPeriod]
  );
  const periodExpenses = useMemo(
    () => selectedPeriod.points.reduce((s, p) => s + p.expenses, 0),
    [selectedPeriod]
  );
  const periodSpentTotal = useMemo(
    () => selectedPeriod.categories.reduce((s, c) => s + c.amount, 0),
    [selectedPeriod]
  );

  const visibleTransactions = useMemo(() => {
    const q = searchFilter.trim().toLowerCase();
    if (!q) return workspace.transactions;
    return workspace.transactions.filter((t) =>
      `${t.caption} ${t.category} ${t.status}`.toLowerCase().includes(q)
    );
  }, [workspace.transactions, searchFilter]);

  const defaultApiBase = getDefaultApiBase();

  const toggleTheme = () => {
    const next = themeMode === 'dark' ? 'light' : 'dark';
    setThemeMode(next);
    setThemePreference(next);
  };

  const updateGlass = (patch: Partial<GlassPreference>) => {
    const next: GlassPreference = {
      blur: Math.max(8, Math.min(90, patch.blur ?? glass.blur)),
      opacity: Math.max(0.2, Math.min(0.95, patch.opacity ?? glass.opacity)),
      tint: patch.tint ?? glass.tint,
    };
    setGlass(next);
    setGlassPreference(next);
  };

  const handlePullRefresh = async () => {
    setRefreshing(true);
    await refresh();
    setRefreshing(false);
  };

  const handleDeleteTransaction = (id: number) => {
    Alert.alert(
      'Hapus Transaksi',
      'Yakin ingin menghapus transaksi ini dari database?',
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Hapus',
          style: 'destructive',
          onPress: async () => {
            try {
              await remove(id);
            } catch (err) {
              Alert.alert(
                'Gagal Menghapus',
                err instanceof Error ? err.message : 'Gagal menghapus transaksi.'
              );
            }
          },
        },
      ]
    );
  };

  const persistServerUrl = (cleaned: string) => {
    if (cleaned === defaultApiBase) {
      clearApiBaseUrl();
    } else {
      setApiBaseUrl(cleaned);
    }
  };

  const handleSaveServerUrl = async () => {
    const cleaned = serverUrlInput.trim().replace(/\/+$/, '');
    let hasValidHost = false;
    try {
      const parsed = new URL(cleaned);
      hasValidHost =
        (parsed.protocol === 'http:' || parsed.protocol === 'https:') &&
        Boolean(parsed.hostname);
    } catch {
      hasValidHost = false;
    }
    if (!hasValidHost) {
      Alert.alert(
        'Format Salah',
        'URL harus lengkap dan diawali dengan http:// atau https://'
      );
      return;
    }

    setTestingConnection(true);
    const reachable = await checkServerHealth(cleaned);
    setTestingConnection(false);

    if (reachable) {
      persistServerUrl(cleaned);
      Alert.alert('Sukses', 'Berhasil terhubung ke database server laptop!');
      setServerModalOpen(false);
      refresh();
    } else {
      Alert.alert(
        'Koneksi Gagal',
        `Server di ${cleaned} tidak merespons.\n\nPastikan:\n1. Backend di laptop berjalan (cd backend && npm run dev)\n2. HP dan laptop di Wi-Fi yang sama\n3. Izinkan Local Network di iPhone`,
        [
          {
            text: 'Tetap Simpan',
            onPress: () => {
              persistServerUrl(cleaned);
              setServerModalOpen(false);
              refresh();
            },
          },
          { text: 'Coba Lagi', style: 'cancel' },
        ]
      );
    }
  };

  const handleCreateGoal = async () => {
    const targetNum = Number(goalTarget.replace(/\D/g, ''));
    const initialNum = Number(goalInitialSaved.replace(/\D/g, '')) || 0;
    if (!goalName.trim() || !targetNum || targetNum <= 0) {
      Alert.alert('Periksa Input', 'Nama target dan nominal target wajib diisi.');
      return;
    }

    setGoalSaving(true);
    try {
      await createGoal({
        name: goalName.trim(),
        target: targetNum,
        initialSaved: initialNum,
      });
      setGoalName('');
      setGoalInitialSaved('');
      setGoalTarget('');
      setGoalModalOpen(false);
    } catch (err) {
      Alert.alert(
        'Gagal Membuat Target',
        err instanceof Error
          ? err.message
          : 'Pastikan terhubung ke DB Server laptop dan Saldo Bebas cukup.'
      );
    } finally {
      setGoalSaving(false);
    }
  };

  const openGoalMutation = (goal: SavingsGoal, kind: GoalMutationKind) => {
    setMutAmount('');
    setMutNote('');
    setMutCategory('Pendidikan');
    setMutationTarget({ goal, kind });
  };

  const handleGoalMutation = async () => {
    if (!mutationTarget) return;
    const numericAmount = Number(mutAmount.replace(/\D/g, ''));
    if (!numericAmount || numericAmount <= 0) {
      Alert.alert('Periksa Input', 'Masukkan nominal yang valid.');
      return;
    }

    setMutSaving(true);
    try {
      await mutateGoal(mutationTarget.goal.id, {
        kind: mutationTarget.kind,
        amount: numericAmount,
        category: mutationTarget.kind === 'SPEND' ? mutCategory : 'Tabungan',
        description: mutNote.trim() || undefined,
        date: todayISO(),
      });
      setMutationTarget(null);
    } catch (err) {
      Alert.alert(
        'Mutasi Gagal',
        err instanceof Error
          ? err.message
          : 'Pastikan terhubung ke DB Server laptop dan dana mencukupi.'
      );
    } finally {
      setMutSaving(false);
    }
  };

  const handleDeleteGoal = (goal: SavingsGoal) => {
    const msg =
      goal.saved > 0
        ? `Hapus "${goal.name}"? Dana terkunci sebesar ${formatRupiah(goal.saved)} akan dikembalikan ke Saldo Bebas.`
        : `Hapus target "${goal.name}"?`;
    Alert.alert('Hapus Target Tabungan', msg, [
      { text: 'Batal', style: 'cancel' },
      {
        text: 'Hapus',
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteGoal(goal.id);
          } catch (err) {
            Alert.alert(
              'Gagal Menghapus',
              err instanceof Error
                ? err.message
                : 'Pastikan terhubung ke DB Server laptop.'
            );
          }
        },
      },
    ]);
  };

  const renderGoalCard = (goal: SavingsGoal, showActions: boolean) => {
    const progress =
      goal.target > 0
        ? Math.min(100, Math.max(0, Math.round((goal.saved / goal.target) * 100)))
        : 0;
    return (
      <View
        key={goal.id}
        style={[styles.goalItem, { borderTopColor: theme.border }]}
      >
        <View style={styles.goalTop}>
          <View style={[styles.goalIconBox, { backgroundColor: theme.accentSoft }]}>
            <Target size={16} color={theme.accent} />
          </View>
          <Text style={[styles.goalName, { color: theme.ink }]} numberOfLines={1}>
            {goal.name}
          </Text>
          <Text style={[styles.goalPercent, { color: theme.muted }]}>
            {progress}%
          </Text>
          {showActions && (
            <TouchableOpacity
              onPress={() => handleDeleteGoal(goal)}
              hitSlop={10}
              style={{ padding: 4 }}
              accessibilityLabel={`Hapus ${goal.name}`}
            >
              <Trash2 size={14} color={theme.muted} />
            </TouchableOpacity>
          )}
        </View>

        <View style={[styles.goalTrack, { backgroundColor: theme.border }]}>
          <View
            style={[
              styles.goalFill,
              {
                width: `${progress}%`,
                backgroundColor: goal.color || theme.accent,
              },
            ]}
          />
        </View>

        <View style={styles.goalFooterRow}>
          <Text style={[styles.goalSaved, { color: theme.ink }]}>
            {formatRupiah(goal.saved)}
          </Text>
          <Text style={[styles.goalTarget, { color: theme.muted }]}>
            dari {formatRupiah(goal.target)}
          </Text>
        </View>

        {showActions && (
          <View style={styles.goalActions}>
            <TouchableOpacity
              style={[
                styles.goalActionBtn,
                { backgroundColor: theme.secondary, borderColor: theme.border },
              ]}
              onPress={() => openGoalMutation(goal, 'ALLOCATE')}
            >
              <ArrowDownLeft size={13} color={theme.ink} />
              <Text style={[styles.goalActionText, { color: theme.ink }]}>
                Sisihkan
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.goalActionBtn,
                { backgroundColor: theme.secondary, borderColor: theme.border },
                goal.saved <= 0 && { opacity: 0.4 },
              ]}
              disabled={goal.saved <= 0}
              onPress={() => openGoalMutation(goal, 'RELEASE')}
            >
              <ArrowUpRight size={13} color={theme.ink} />
              <Text style={[styles.goalActionText, { color: theme.ink }]}>
                Tarik
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.goalActionBtn,
                { backgroundColor: theme.accentSoft, borderColor: theme.accent },
                goal.saved <= 0 && { opacity: 0.4 },
              ]}
              disabled={goal.saved <= 0}
              onPress={() => openGoalMutation(goal, 'SPEND')}
            >
              <ShoppingBag size={13} color={theme.accent} />
              <Text style={[styles.goalActionText, { color: theme.accent }]}>
                Pakai
              </Text>
            </TouchableOpacity>
          </View>
        )}
      </View>
    );
  };

  const renderPeriodSelector = () => (
    <View style={[styles.segment, { backgroundColor: theme.secondary }]}>
      {workspace.cashFlowPeriods.map((p) => {
        const active = selectedPeriod.id === p.id;
        return (
          <TouchableOpacity
            key={p.id}
            style={[
              styles.segmentBtn,
              active && { backgroundColor: theme.surface },
            ]}
            onPress={() => setPeriodId(p.id)}
          >
            <Text
              style={[
                styles.segmentText,
                { color: active ? theme.ink : theme.muted },
              ]}
            >
              {p.label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );

  return (
    <SafeAreaProvider>
      <View style={[styles.root, { backgroundColor: theme.background }]}>
        <StatusBar style={themeMode === 'dark' ? 'light' : 'dark'} />

        {!backdropFailed && (
          <Image
            source={{ uri: BACKDROP_IMAGE_URL }}
            style={StyleSheet.absoluteFill}
            resizeMode="cover"
            onError={() => setBackdropFailed(true)}
          />
        )}
        <View
          style={[StyleSheet.absoluteFill, { backgroundColor: theme.shade }]}
          pointerEvents="none"
        />

        <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
          {/* Floating Glass Topbar */}
          <GlassPanel
            theme={theme}
            glass={glass}
            elevated
            style={styles.topbarWrapper}
            contentStyle={styles.topbarContent}
          >
            <TouchableOpacity
              style={styles.brandRow}
              onPress={() => {
                brandIconRef.current?.startAnimation();
                setTab('overview');
              }}
              activeOpacity={0.8}
              accessibilityRole="button"
              accessibilityLabel="1Money beranda"
            >
              <View
                style={[
                  styles.brandIcon,
                  {
                    backgroundColor: theme.accent,
                    borderColor: withAlpha('#ffffff', theme.mode === 'dark' ? 0.36 : 0.22),
                  },
                ]}
              >
                <DollarSignIcon
                  ref={brandIconRef}
                  size={17}
                  color={theme.accentInk}
                  strokeWidth={2.2}
                />
              </View>
              <Text style={[styles.brandTitle, { color: theme.ink }]}>1Money</Text>
            </TouchableOpacity>

            <View style={styles.toolbar}>
              <TouchableOpacity
                style={[styles.primaryPill, { backgroundColor: theme.accent }]}
                onPress={() => setAddOpen(true)}
                activeOpacity={0.85}
              >
                <Plus size={14} color={theme.accentInk} />
                <Text style={[styles.primaryPillText, { color: theme.accentInk }]}>
                  Catat
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.iconCircle, { backgroundColor: theme.secondary }]}
                onPress={() => setGlassModalOpen(true)}
                accessibilityLabel="Adjust glass"
              >
                <Settings2 size={16} color={theme.ink} />
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.iconCircle, { backgroundColor: theme.secondary }]}
                onPress={toggleTheme}
                accessibilityLabel="Ganti tema"
              >
                {themeMode === 'dark' ? (
                  <Sun size={16} color={theme.accent} />
                ) : (
                  <Moon size={16} color={theme.ink} />
                )}
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.statusBadge,
                  {
                    backgroundColor:
                      isOnline === true
                        ? 'rgba(34, 197, 94, 0.16)'
                        : 'rgba(239, 68, 68, 0.16)',
                    borderColor:
                      isOnline === true
                        ? 'rgba(34, 197, 94, 0.4)'
                        : 'rgba(239, 68, 68, 0.4)',
                  },
                ]}
                onPress={() => setServerModalOpen(true)}
              >
                <View
                  style={[
                    styles.statusDot,
                    { backgroundColor: isOnline === true ? '#22c55e' : '#ef4444' },
                  ]}
                />
                <Text
                  style={[
                    styles.statusText,
                    { color: isOnline === true ? '#15803d' : '#dc2626' },
                  ]}
                >
                  {isOnline === true ? 'DB' : 'Offline'}
                </Text>
              </TouchableOpacity>
            </View>
          </GlassPanel>

          {/* Main Glass Content */}
          <ScrollView
            style={styles.scroll}
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={handlePullRefresh}
                tintColor={theme.accent}
              />
            }
          >
            {/* View Heading */}
            <View style={styles.viewHeading}>
              <View>
                <Text style={[styles.greeting, { color: theme.muted }]}>
                  Your personal workspace
                </Text>
                <Text style={[styles.viewTitle, { color: theme.ink }]}>
                  {tab === 'overview'
                    ? 'Overview'
                    : tab === 'activity'
                      ? 'Activity'
                      : tab === 'savings'
                        ? 'Savings & goals'
                        : 'Reports'}
                </Text>
              </View>

              <Text style={[styles.periodLabel, { color: theme.muted }]}>
                {monthLabel}
              </Text>
            </View>

            {tab === 'overview' && (
              <View style={styles.stack}>
                {/* Available Balance */}
                <GlassPanel theme={theme} glass={glass} elevated>
                  <View style={styles.panelHeader}>
                    <Text style={[styles.panelMutedTitle, { color: theme.muted }]}>
                      Available balance
                    </Text>
                    <Wallet size={17} color={theme.muted} />
                  </View>

                  <Text style={[styles.balanceHero, { color: theme.ink }]}>
                    {formatRupiah(workspace.balance)}
                  </Text>
                  <Text style={[styles.balanceSubnote, { color: theme.muted }]}>
                    Total kas {formatRupiah(workspace.totalCash)} · Terkunci{' '}
                    {formatRupiah(workspace.totalAllocated)}
                  </Text>

                  {workspace.balanceChange && (
                    <View style={styles.metaBadgeRow}>
                      <View
                        style={[
                          styles.percentPill,
                          { backgroundColor: theme.accentSoft },
                        ]}
                      >
                        <Text
                          style={[styles.percentText, { color: theme.accent }]}
                        >
                          {workspace.balanceChange.percent > 0 ? '+' : ''}
                          {workspace.balanceChange.percent}%
                        </Text>
                      </View>
                      <Text style={[styles.metaLabel, { color: theme.muted }]}>
                        {workspace.balanceChange.label}
                      </Text>
                    </View>
                  )}

                  <TouchableOpacity
                    style={[
                      styles.accountBar,
                      { backgroundColor: theme.secondary },
                    ]}
                    onPress={() => setTab('activity')}
                    activeOpacity={0.8}
                  >
                    <View
                      style={[
                        styles.accountIcon,
                        { backgroundColor: theme.accentSoft },
                      ]}
                    >
                      <Wallet size={16} color={theme.accent} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.accountName, { color: theme.ink }]}>
                        Dompet Utama
                      </Text>
                      <Text style={[styles.accountSub, { color: theme.muted }]}>
                        {workspace.transactions.length} mutasi tercatat
                      </Text>
                    </View>
                    <ArrowUpRight size={18} color={theme.ink} />
                  </TouchableOpacity>
                </GlassPanel>

                {/* Cash Flow */}
                <GlassPanel theme={theme} glass={glass} elevated>
                  <View style={styles.panelHeader}>
                    <Text style={[styles.panelTitle, { color: theme.ink }]}>
                      Cash flow
                    </Text>
                    {renderPeriodSelector()}
                  </View>

                  <View style={styles.summaryRow}>
                    <View>
                      <View style={styles.legendLine}>
                        <View
                          style={[styles.dot, { backgroundColor: theme.accent }]}
                        />
                        <Text style={[styles.legendLabel, { color: theme.muted }]}>
                          Money in
                        </Text>
                      </View>
                      <Text style={[styles.summaryNum, { color: theme.ink }]}>
                        {formatRupiah(periodIncome)}
                      </Text>
                    </View>
                    <View>
                      <View style={styles.legendLine}>
                        <View
                          style={[styles.dot, { backgroundColor: theme.muted }]}
                        />
                        <Text style={[styles.legendLabel, { color: theme.muted }]}>
                          Money out
                        </Text>
                      </View>
                      <Text style={[styles.summaryNum, { color: theme.ink }]}>
                        {formatRupiah(periodExpenses)}
                      </Text>
                    </View>
                  </View>

                  <CashFlowChart points={selectedPeriod.points} theme={theme} />
                </GlassPanel>

                {/* Recent Activity */}
                <GlassPanel theme={theme} glass={glass} elevated>
                  <View style={styles.panelHeader}>
                    <Text style={[styles.panelTitle, { color: theme.ink }]}>
                      Recent activity
                    </Text>
                    <TouchableOpacity
                      style={styles.textBtn}
                      onPress={() => setTab('activity')}
                    >
                      <Text style={[styles.textBtnLabel, { color: theme.accent }]}>
                        View all
                      </Text>
                      <ArrowRight size={14} color={theme.accent} />
                    </TouchableOpacity>
                  </View>

                  {!loaded ? (
                    <ActivityIndicator color={theme.accent} style={{ padding: 24 }} />
                  ) : (
                    <TransactionList
                      transactions={workspace.transactions.slice(0, 4)}
                      theme={theme}
                      onDelete={handleDeleteTransaction}
                    />
                  )}
                </GlassPanel>

                {/* Savings Goals Preview */}
                <GlassPanel theme={theme} glass={glass} elevated>
                  <View style={styles.panelHeader}>
                    <Text style={[styles.panelTitle, { color: theme.ink }]}>
                      Savings goals
                    </Text>
                    <TouchableOpacity
                      style={styles.textBtn}
                      onPress={() => setTab('savings')}
                    >
                      <Text style={[styles.textBtnLabel, { color: theme.accent }]}>
                        {goals.length} aktif
                      </Text>
                      <ArrowRight size={14} color={theme.accent} />
                    </TouchableOpacity>
                  </View>

                  {goals.length === 0 ? (
                    <Text style={[styles.emptySmall, { color: theme.muted }]}>
                      Belum ada target tabungan. Buka tab Savings untuk menambahkan.
                    </Text>
                  ) : (
                    goals.map((g) => renderGoalCard(g, false))
                  )}
                </GlassPanel>
              </View>
            )}

            {tab === 'activity' && (
              <GlassPanel theme={theme} glass={glass} elevated>
                <View style={styles.panelHeader}>
                  <Text style={[styles.panelTitle, { color: theme.ink }]}>
                    Transactions ({visibleTransactions.length})
                  </Text>
                  <TouchableOpacity
                    onPress={handlePullRefresh}
                    style={[styles.iconCircle, { backgroundColor: theme.secondary }]}
                  >
                    <RefreshCw size={15} color={theme.ink} />
                  </TouchableOpacity>
                </View>

                <View
                  style={[
                    styles.searchBox,
                    { backgroundColor: theme.inputBg, borderColor: theme.border },
                  ]}
                >
                  <Search size={15} color={theme.muted} />
                  <TextInput
                    style={[styles.searchInput, { color: theme.ink }]}
                    placeholder="Cari nama atau kategori..."
                    placeholderTextColor={theme.muted}
                    value={searchFilter}
                    onChangeText={setSearchFilter}
                  />
                  {searchFilter ? (
                    <TouchableOpacity onPress={() => setSearchFilter('')}>
                      <X size={15} color={theme.muted} />
                    </TouchableOpacity>
                  ) : null}
                </View>

                <TransactionList
                  transactions={visibleTransactions}
                  theme={theme}
                  onDelete={handleDeleteTransaction}
                  hasFilter={Boolean(searchFilter)}
                  onClearFilter={() => setSearchFilter('')}
                />
              </GlassPanel>
            )}

            {tab === 'savings' && (
              <View style={styles.stack}>
                <GlassPanel theme={theme} glass={glass} elevated>
                  <View style={styles.savingsHero}>
                    <View
                      style={[
                        styles.savingsOrb,
                        { backgroundColor: theme.accentSoft },
                      ]}
                    >
                      <Target size={26} color={theme.accent} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.panelMutedTitle, { color: theme.muted }]}>
                        Total terkunci
                      </Text>
                      <Text style={[styles.savingsValue, { color: theme.ink }]}>
                        {formatRupiah(workspace.totalAllocated)}
                      </Text>
                    </View>
                    <TouchableOpacity
                      style={[styles.primaryPill, { backgroundColor: theme.accent }]}
                      onPress={() => setGoalModalOpen(true)}
                    >
                      <Plus size={14} color={theme.accentInk} />
                      <Text
                        style={[styles.primaryPillText, { color: theme.accentInk }]}
                      >
                        Target
                      </Text>
                    </TouchableOpacity>
                  </View>
                  <Text style={[styles.savingsNote, { color: theme.muted }]}>
                    Saldo bebas siap pakai: {formatRupiah(workspace.balance)}
                  </Text>
                </GlassPanel>

                <GlassPanel theme={theme} glass={glass} elevated>
                  <View style={styles.panelHeader}>
                    <Text style={[styles.panelTitle, { color: theme.ink }]}>
                      Your goals
                    </Text>
                    <Text style={[styles.panelMutedTitle, { color: theme.muted }]}>
                      {goals.length} aktif
                    </Text>
                  </View>

                  {goals.length === 0 ? (
                    <Text style={[styles.emptySmall, { color: theme.muted }]}>
                      Belum ada pos tabungan. Ketuk + Target untuk mulai menyisihkan dana.
                    </Text>
                  ) : (
                    goals.map((g) => renderGoalCard(g, true))
                  )}
                </GlassPanel>
              </View>
            )}

            {tab === 'reports' && (
              <View style={styles.stack}>
                <View style={styles.kpiGrid}>
                  {[
                    {
                      label: 'Money in',
                      value: periodIncome,
                      icon: ArrowDownLeft,
                    },
                    {
                      label: 'Money out',
                      value: periodExpenses,
                      icon: ArrowUpRight,
                    },
                    {
                      label: 'Net cash flow',
                      value: periodIncome - periodExpenses,
                      icon: ChartNoAxesCombined,
                    },
                  ].map((k) => (
                    <GlassPanel
                      key={k.label}
                      theme={theme}
                      glass={glass}
                      elevated
                      style={{ flex: 1 }}
                      contentStyle={{ padding: 14 }}
                    >
                      <View style={styles.panelHeader}>
                        <Text
                          style={[styles.kpiLabel, { color: theme.muted }]}
                          numberOfLines={1}
                        >
                          {k.label}
                        </Text>
                        <k.icon size={15} color={theme.muted} />
                      </View>
                      <Text
                        style={[styles.kpiValue, { color: theme.ink }]}
                        numberOfLines={1}
                        adjustsFontSizeToFit
                      >
                        {formatRupiah(k.value)}
                      </Text>
                    </GlassPanel>
                  ))}
                </View>

                <GlassPanel theme={theme} glass={glass} elevated>
                  <View style={styles.panelHeader}>
                    <Text style={[styles.panelTitle, { color: theme.ink }]}>
                      Income & expenses
                    </Text>
                    {renderPeriodSelector()}
                  </View>
                  <CashFlowChart
                    points={selectedPeriod.points}
                    theme={theme}
                    height={165}
                  />
                  <Text style={[styles.chartFoot, { color: theme.muted }]}>
                    {selectedPeriod.description}
                  </Text>
                </GlassPanel>

                <GlassPanel theme={theme} glass={glass} elevated>
                  <View style={styles.panelHeader}>
                    <Text style={[styles.panelTitle, { color: theme.ink }]}>
                      Where it goes
                    </Text>
                    <Text style={[styles.panelMutedTitle, { color: theme.muted }]}>
                      {selectedPeriod.label}
                    </Text>
                  </View>

                  {selectedPeriod.categories.length === 0 ? (
                    <Text style={[styles.emptySmall, { color: theme.muted }]}>
                      Belum ada pengeluaran pada periode ini.
                    </Text>
                  ) : (
                    selectedPeriod.categories.map((cat, idx) => {
                      const pct = periodSpentTotal
                        ? Math.round((cat.amount / periodSpentTotal) * 100)
                        : 0;
                      return (
                        <View key={cat.category} style={styles.catRow}>
                          <View style={styles.catTop}>
                            <CategoryIcon
                              category={cat.category}
                              size={15}
                              color={theme.ink}
                            />
                            <Text style={[styles.catName, { color: theme.ink }]}>
                              {cat.category}
                            </Text>
                            <Text style={[styles.catVal, { color: theme.ink }]}>
                              {formatRupiah(cat.amount)}
                            </Text>
                          </View>
                          <View
                            style={[
                              styles.goalTrack,
                              { backgroundColor: theme.border, marginTop: 6 },
                            ]}
                          >
                            <View
                              style={[
                                styles.goalFill,
                                {
                                  width: `${pct}%`,
                                  backgroundColor: theme.accent,
                                  opacity: Math.max(0.45, 1 - idx * 0.14),
                                },
                              ]}
                            />
                          </View>
                        </View>
                      );
                    })
                  )}
                </GlassPanel>
              </View>
            )}
          </ScrollView>

          {/* Floating Bottom Glass Pill Dock */}
          <View style={styles.dockContainer}>
            <View
              style={[
                styles.dockWrapper,
                { borderColor: theme.border, borderTopColor: theme.edgeHighlight },
              ]}
            >
              <BlurView
                intensity={Math.max(20, glass.blur)}
                tint={theme.blurTint}
                style={StyleSheet.absoluteFill}
              />
              <View style={[styles.dockInner, { backgroundColor: theme.dockBg }]}>
                {TABS.map((item) => {
                  const active = tab === item.id;
                  const Icon = item.icon;
                  return (
                    <Pressable
                      key={item.id}
                      onPress={() => setTab(item.id)}
                      style={[
                        styles.dockBtn,
                        active && { backgroundColor: theme.dockActive },
                      ]}
                    >
                      <Icon
                        size={16}
                        color={active ? theme.dockInk : theme.ink}
                      />
                      <Text
                        style={[
                          styles.dockText,
                          { color: active ? theme.dockInk : theme.ink },
                        ]}
                      >
                        {item.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          </View>
        </SafeAreaView>

        {/* Modal: Tambah Transaksi */}
        <Modal
          visible={addOpen}
          animationType="slide"
          presentationStyle="pageSheet"
          onRequestClose={() => setAddOpen(false)}
        >
          <KeyboardAvoidingView
            style={{ flex: 1 }}
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          >
            {addOpen && (
              <AddTransactionScreen
                theme={theme}
                onClose={() => setAddOpen(false)}
                onAdd={add}
              />
            )}
          </KeyboardAvoidingView>
        </Modal>

        {/* Modal: Target Tabungan Baru */}
        <Modal
          visible={goalModalOpen}
          animationType="fade"
          transparent
          onRequestClose={() => {
            setGoalModalOpen(false);
            setGoalName('');
            setGoalInitialSaved('');
            setGoalTarget('');
          }}
        >
          <KeyboardAvoidingView
            style={styles.modalOverlay}
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          >
            <View
              style={[
                styles.modalCard,
                { backgroundColor: theme.surface, borderColor: theme.border },
              ]}
            >
              <View style={styles.panelHeader}>
                <Text style={[styles.modalTitle, { color: theme.ink }]}>
                  Target Tabungan Baru
                </Text>
                <TouchableOpacity
                  onPress={() => {
                    setGoalModalOpen(false);
                    setGoalName('');
                    setGoalInitialSaved('');
                    setGoalTarget('');
                  }}
                >
                  <X size={18} color={theme.muted} />
                </TouchableOpacity>
              </View>
              <Text style={[styles.modalDesc, { color: theme.muted }]}>
                Saldo bebas tersedia: {formatRupiah(workspace.balance)}
              </Text>

              <Text style={[styles.inputLabel, { color: theme.muted }]}>
                NAMA TARGET
              </Text>
              <TextInput
                style={[
                  styles.modalInput,
                  {
                    backgroundColor: theme.inputBg,
                    borderColor: theme.border,
                    color: theme.ink,
                  },
                ]}
                placeholder="Contoh: Dana Pendidikan Anak"
                placeholderTextColor={theme.muted}
                value={goalName}
                onChangeText={setGoalName}
              />

              <Text style={[styles.inputLabel, { color: theme.muted }]}>
                DANA AWAL (OPSIONAL)
              </Text>
              <TextInput
                style={[
                  styles.modalInput,
                  {
                    backgroundColor: theme.inputBg,
                    borderColor: theme.border,
                    color: theme.ink,
                  },
                ]}
                placeholder="0"
                placeholderTextColor={theme.muted}
                keyboardType="number-pad"
                value={formatNumberDots(goalInitialSaved)}
                onChangeText={(t) => setGoalInitialSaved(t.replace(/\D/g, ''))}
              />

              <Text style={[styles.inputLabel, { color: theme.muted }]}>
                TARGET NOMINAL (RP)
              </Text>
              <TextInput
                style={[
                  styles.modalInput,
                  {
                    backgroundColor: theme.inputBg,
                    borderColor: theme.border,
                    color: theme.ink,
                  },
                ]}
                placeholder="10.000.000"
                placeholderTextColor={theme.muted}
                keyboardType="number-pad"
                value={formatNumberDots(goalTarget)}
                onChangeText={(t) => setGoalTarget(t.replace(/\D/g, ''))}
              />

              <View style={styles.modalActions}>
                <TouchableOpacity
                  style={[styles.cancelBtn, { backgroundColor: theme.secondary }]}
                  onPress={() => setGoalModalOpen(false)}
                >
                  <Text style={[styles.cancelBtnText, { color: theme.ink }]}>
                    Batal
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.saveBtn, { backgroundColor: theme.accent }]}
                  onPress={handleCreateGoal}
                  disabled={goalSaving}
                >
                  {goalSaving ? (
                    <ActivityIndicator color={theme.accentInk} size="small" />
                  ) : (
                    <Text style={[styles.saveBtnText, { color: theme.accentInk }]}>
                      Simpan Target
                    </Text>
                  )}
                </TouchableOpacity>
              </View>
            </View>
          </KeyboardAvoidingView>
        </Modal>

        {/* Modal: Mutasi Tabungan (Sisihkan / Tarik / Pakai) */}
        <Modal
          visible={Boolean(mutationTarget)}
          animationType="fade"
          transparent
          onRequestClose={() => setMutationTarget(null)}
        >
          <KeyboardAvoidingView
            style={styles.modalOverlay}
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          >
            {mutationTarget && (
              <View
                style={[
                  styles.modalCard,
                  { backgroundColor: theme.surface, borderColor: theme.border },
                ]}
              >
                <View style={styles.panelHeader}>
                  <Text
                    style={[
                      styles.modalTitle,
                      { color: theme.ink, flex: 1, marginRight: 8 },
                    ]}
                    numberOfLines={2}
                  >
                    {mutationTarget.kind === 'ALLOCATE'
                      ? `Sisihkan ke ${mutationTarget.goal.name}`
                      : mutationTarget.kind === 'RELEASE'
                        ? `Tarik dari ${mutationTarget.goal.name}`
                        : `Pakai ${mutationTarget.goal.name}`}
                  </Text>
                  <TouchableOpacity onPress={() => setMutationTarget(null)}>
                    <X size={18} color={theme.muted} />
                  </TouchableOpacity>
                </View>

                <Text style={[styles.modalDesc, { color: theme.muted }]}>
                  {mutationTarget.kind === 'ALLOCATE'
                    ? `Saldo bebas tersedia: ${formatRupiah(workspace.balance)}`
                    : `Dana terkunci di target: ${formatRupiah(mutationTarget.goal.saved)}`}
                </Text>

                <Text style={[styles.inputLabel, { color: theme.muted }]}>
                  NOMINAL (RP)
                </Text>
                <TextInput
                  style={[
                    styles.modalInput,
                    {
                      backgroundColor: theme.inputBg,
                      borderColor: theme.border,
                      color: theme.ink,
                      fontSize: 18,
                      fontWeight: '700',
                    },
                  ]}
                  placeholder="10.000.000"
                  placeholderTextColor={theme.muted}
                  keyboardType="number-pad"
                  value={formatNumberDots(mutAmount)}
                  onChangeText={(t) => setMutAmount(t.replace(/\D/g, ''))}
                />

                {mutationTarget.kind === 'SPEND' && (
                  <>
                    <Text style={[styles.inputLabel, { color: theme.muted }]}>
                      KATEGORI PENGELUARAN
                    </Text>
                    <View style={styles.catChipsWrap}>
                      {EXPENSE_CATEGORIES.map((c) => {
                        const active = mutCategory === c.id;
                        return (
                          <TouchableOpacity
                            key={c.id}
                            onPress={() => setMutCategory(c.id)}
                            style={[
                              styles.miniChip,
                              {
                                backgroundColor: active
                                  ? theme.accentSoft
                                  : theme.secondary,
                                borderColor: active ? theme.accent : theme.border,
                              },
                            ]}
                          >
                            <Text
                              style={[
                                styles.miniChipText,
                                { color: active ? theme.accent : theme.ink },
                              ]}
                            >
                              {c.label}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  </>
                )}

                <Text style={[styles.inputLabel, { color: theme.muted }]}>
                  CAPTION / CATATAN (OPSIONAL)
                </Text>
                <TextInput
                  style={[
                    styles.modalInput,
                    {
                      backgroundColor: theme.inputBg,
                      borderColor: theme.border,
                      color: theme.ink,
                    },
                  ]}
                  placeholder="Contoh: Uang pangkal sekolah"
                  placeholderTextColor={theme.muted}
                  value={mutNote}
                  onChangeText={setMutNote}
                />

                <View style={styles.modalActions}>
                  <TouchableOpacity
                    style={[styles.cancelBtn, { backgroundColor: theme.secondary }]}
                    onPress={() => setMutationTarget(null)}
                  >
                    <Text style={[styles.cancelBtnText, { color: theme.ink }]}>
                      Batal
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.saveBtn, { backgroundColor: theme.accent }]}
                    onPress={handleGoalMutation}
                    disabled={mutSaving}
                  >
                    {mutSaving ? (
                      <ActivityIndicator color={theme.accentInk} size="small" />
                    ) : (
                      <Text style={[styles.saveBtnText, { color: theme.accentInk }]}>
                        Konfirmasi
                      </Text>
                    )}
                  </TouchableOpacity>
                </View>
              </View>
            )}
          </KeyboardAvoidingView>
        </Modal>

        {/* Modal: Adjust Glass */}
        <Modal
          visible={glassModalOpen}
          animationType="fade"
          transparent
          onRequestClose={() => setGlassModalOpen(false)}
        >
          <View style={styles.modalOverlay}>
            <View
              style={[
                styles.modalCard,
                { backgroundColor: theme.surface, borderColor: theme.border },
              ]}
            >
              <View style={styles.panelHeader}>
                <Text style={[styles.modalTitle, { color: theme.ink }]}>
                  Glass appearance
                </Text>
                <TouchableOpacity onPress={() => setGlassModalOpen(false)}>
                  <X size={18} color={theme.muted} />
                </TouchableOpacity>
              </View>

              <View style={styles.presetsRow}>
                {GLASS_PRESETS.map((p) => (
                  <TouchableOpacity
                    key={p.name}
                    style={[
                      styles.presetBtn,
                      { backgroundColor: theme.secondary, borderColor: theme.border },
                    ]}
                    onPress={() => updateGlass(p.value)}
                  >
                    <Text style={[styles.presetText, { color: theme.ink }]}>
                      {p.name}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <View style={styles.stepperRow}>
                <Text style={[styles.stepperLabel, { color: theme.ink }]}>
                  Blur ({Math.round(glass.blur)})
                </Text>
                <View style={styles.stepperBtns}>
                  <TouchableOpacity
                    style={[styles.stepperBtn, { backgroundColor: theme.secondary }]}
                    onPress={() => updateGlass({ blur: glass.blur - 8 })}
                  >
                    <Minus size={14} color={theme.ink} />
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.stepperBtn, { backgroundColor: theme.secondary }]}
                    onPress={() => updateGlass({ blur: glass.blur + 8 })}
                  >
                    <Plus size={14} color={theme.ink} />
                  </TouchableOpacity>
                </View>
              </View>

              <View style={styles.stepperRow}>
                <Text style={[styles.stepperLabel, { color: theme.ink }]}>
                  Opacity ({Math.round(glass.opacity * 100)}%)
                </Text>
                <View style={styles.stepperBtns}>
                  <TouchableOpacity
                    style={[styles.stepperBtn, { backgroundColor: theme.secondary }]}
                    onPress={() => updateGlass({ opacity: glass.opacity - 0.1 })}
                  >
                    <Minus size={14} color={theme.ink} />
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.stepperBtn, { backgroundColor: theme.secondary }]}
                    onPress={() => updateGlass({ opacity: glass.opacity + 0.1 })}
                  >
                    <Plus size={14} color={theme.ink} />
                  </TouchableOpacity>
                </View>
              </View>

              <Text style={[styles.inputLabel, { color: theme.muted }]}>
                GLASS TINT
              </Text>
              <View style={styles.swatchRow}>
                {TINT_SWATCHES.map((hex) => (
                  <TouchableOpacity
                    key={hex}
                    onPress={() => updateGlass({ tint: hex })}
                    style={[
                      styles.swatch,
                      {
                        backgroundColor: hex,
                        borderColor:
                          glass.tint === hex ? theme.accent : theme.border,
                        borderWidth: glass.tint === hex ? 2.5 : 1,
                      },
                    ]}
                  />
                ))}
              </View>

              <TouchableOpacity
                style={[
                  styles.resetGlassBtn,
                  { borderColor: theme.border, backgroundColor: theme.secondary },
                ]}
                onPress={() => updateGlass(DEFAULT_MOBILE_GLASS)}
              >
                <Text style={[styles.cancelBtnText, { color: theme.ink }]}>
                  Reset appearance
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </Modal>

        {/* Modal: Pengaturan Server IP */}
        <Modal
          visible={serverModalOpen}
          animationType="fade"
          transparent
          onRequestClose={() => setServerModalOpen(false)}
        >
          <KeyboardAvoidingView
            style={styles.modalOverlay}
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          >
            <View
              style={[
                styles.modalCard,
                { backgroundColor: theme.surface, borderColor: theme.border },
              ]}
            >
              <Text style={[styles.modalTitle, { color: theme.ink }]}>
                Koneksi Database Server
              </Text>
              <Text style={[styles.modalDesc, { color: theme.muted }]}>
                Masukkan alamat IP Laptop tempat backend Express berjalan agar transaksi & tabungan tersimpan ke database laptop.
              </Text>

              <Text style={[styles.inputLabel, { color: theme.muted }]}>
                URL BACKEND API
              </Text>
              <TextInput
                style={[
                  styles.modalInput,
                  {
                    backgroundColor: theme.inputBg,
                    borderColor: theme.border,
                    color: theme.ink,
                  },
                ]}
                value={serverUrlInput}
                onChangeText={setServerUrlInput}
                autoCapitalize="none"
                autoCorrect={false}
                placeholder={defaultApiBase}
                placeholderTextColor={theme.muted}
              />

              <TouchableOpacity
                style={{ marginTop: 8, alignSelf: 'flex-start' }}
                onPress={() => setServerUrlInput(defaultApiBase)}
              >
                <Text style={{ fontSize: 12, fontWeight: '600', color: theme.accent }}>
                  Gunakan Otomatis ({defaultApiBase})
                </Text>
              </TouchableOpacity>

              <View style={styles.modalActions}>
                <TouchableOpacity
                  style={[styles.cancelBtn, { backgroundColor: theme.secondary }]}
                  onPress={() => setServerModalOpen(false)}
                >
                  <Text style={[styles.cancelBtnText, { color: theme.ink }]}>
                    Batal
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[
                    styles.saveBtn,
                    { backgroundColor: theme.accent },
                    testingConnection && { opacity: 0.7 },
                  ]}
                  onPress={handleSaveServerUrl}
                  disabled={testingConnection}
                >
                  {testingConnection ? (
                    <ActivityIndicator color={theme.accentInk} size="small" />
                  ) : (
                    <Text style={[styles.saveBtnText, { color: theme.accentInk }]}>
                      Tes & Simpan
                    </Text>
                  )}
                </TouchableOpacity>
              </View>
            </View>
          </KeyboardAvoidingView>
        </Modal>
      </View>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  safe: { flex: 1 },
  topbarWrapper: {
    marginHorizontal: 14,
    marginTop: 6,
    borderRadius: 18,
  },
  topbarContent: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  brandIcon: {
    width: 30,
    height: 30,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandTitle: {
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: -0.3,
  },
  toolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  primaryPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 10,
  },
  primaryPillText: {
    fontSize: 12,
    fontWeight: '700',
  },
  iconCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: 1,
  },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  statusText: {
    fontSize: 11,
    fontWeight: '700',
  },
  scroll: { flex: 1 },
  scrollContent: {
    paddingHorizontal: 14,
    paddingTop: 14,
    paddingBottom: 96,
  },
  viewHeading: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    marginBottom: 14,
    paddingHorizontal: 4,
  },
  greeting: {
    fontSize: 12,
    marginBottom: 2,
  },
  viewTitle: {
    fontSize: 26,
    fontWeight: '600',
    letterSpacing: -0.6,
  },
  periodLabel: {
    fontSize: 12,
    fontWeight: '500',
  },
  stack: { gap: 14 },
  panelHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
    gap: 10,
  },
  panelTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  panelMutedTitle: {
    fontSize: 12,
    fontWeight: '600',
  },
  balanceHero: {
    fontSize: 32,
    fontWeight: '700',
    letterSpacing: -0.8,
    fontVariant: ['tabular-nums'],
  },
  balanceSubnote: {
    fontSize: 12,
    marginTop: 6,
  },
  metaBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 10,
  },
  percentPill: {
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 6,
  },
  percentText: {
    fontSize: 11,
    fontWeight: '700',
  },
  metaLabel: {
    fontSize: 11,
  },
  accountBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: 14,
    padding: 12,
    marginTop: 16,
  },
  accountIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  accountName: {
    fontSize: 12,
    fontWeight: '600',
  },
  accountSub: {
    fontSize: 11,
    marginTop: 1,
  },
  segment: {
    flexDirection: 'row',
    borderRadius: 10,
    padding: 3,
    gap: 2,
  },
  segmentBtn: {
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 7,
  },
  segmentText: {
    fontSize: 11,
    fontWeight: '600',
  },
  summaryRow: {
    flexDirection: 'row',
    gap: 28,
    marginBottom: 14,
  },
  legendLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginBottom: 3,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  legendLabel: {
    fontSize: 11,
  },
  summaryNum: {
    fontSize: 17,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  textBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  textBtnLabel: {
    fontSize: 12,
    fontWeight: '600',
  },
  emptySmall: {
    fontSize: 12,
    textAlign: 'center',
    paddingVertical: 16,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
    marginBottom: 12,
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    padding: 0,
  },
  savingsHero: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  savingsOrb: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
  },
  savingsValue: {
    fontSize: 24,
    fontWeight: '700',
    marginTop: 2,
    fontVariant: ['tabular-nums'],
  },
  savingsNote: {
    fontSize: 12,
    marginTop: 12,
  },
  goalItem: {
    paddingTop: 14,
    marginTop: 14,
    borderTopWidth: 1,
  },
  goalTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  goalIconBox: {
    width: 30,
    height: 30,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  goalName: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
  },
  goalPercent: {
    fontSize: 11,
    fontWeight: '600',
  },
  goalTrack: {
    height: 6,
    borderRadius: 4,
    overflow: 'hidden',
    marginVertical: 10,
  },
  goalFill: {
    height: '100%',
    borderRadius: 4,
  },
  goalFooterRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  goalSaved: {
    fontSize: 12,
    fontWeight: '600',
  },
  goalTarget: {
    fontSize: 11,
  },
  goalActions: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 12,
  },
  goalActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 9,
    borderWidth: 1,
  },
  goalActionText: {
    fontSize: 11,
    fontWeight: '600',
  },
  kpiGrid: {
    flexDirection: 'row',
    gap: 8,
  },
  kpiLabel: {
    fontSize: 10,
    fontWeight: '600',
    flex: 1,
  },
  kpiValue: {
    fontSize: 15,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  chartFoot: {
    fontSize: 10,
    marginTop: 10,
  },
  catRow: {
    marginTop: 14,
  },
  catTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  catName: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
  },
  catVal: {
    fontSize: 12,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  dockContainer: {
    position: 'absolute',
    left: 16,
    right: 16,
    bottom: Platform.OS === 'ios' ? 24 : 16,
    alignItems: 'center',
  },
  dockWrapper: {
    width: '100%',
    maxWidth: 420,
    borderRadius: 28,
    overflow: 'hidden',
    borderWidth: 1,
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.16,
    shadowRadius: 20,
    elevation: 8,
  },
  dockInner: {
    flexDirection: 'row',
    padding: 5,
    gap: 4,
  },
  dockBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 11,
    borderRadius: 22,
  },
  dockText: {
    fontSize: 11,
    fontWeight: '600',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  modalCard: {
    borderRadius: 22,
    borderWidth: 1,
    padding: 20,
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: '700',
  },
  modalDesc: {
    fontSize: 12,
    lineHeight: 18,
    marginTop: 4,
    marginBottom: 14,
  },
  inputLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.5,
    marginTop: 10,
    marginBottom: 6,
  },
  modalInput: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
  },
  catChipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  miniChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 9,
    borderWidth: 1,
  },
  miniChipText: {
    fontSize: 11,
    fontWeight: '600',
  },
  modalActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
    marginTop: 18,
  },
  cancelBtn: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10,
  },
  cancelBtnText: {
    fontSize: 13,
    fontWeight: '600',
  },
  saveBtn: {
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 10,
    minWidth: 100,
    alignItems: 'center',
  },
  saveBtnText: {
    fontSize: 13,
    fontWeight: '700',
  },
  presetsRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 14,
  },
  presetBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
  },
  presetText: {
    fontSize: 12,
    fontWeight: '600',
  },
  stepperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  stepperLabel: {
    fontSize: 13,
    fontWeight: '600',
  },
  stepperBtns: {
    flexDirection: 'row',
    gap: 8,
  },
  stepperBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  swatchRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 16,
  },
  swatch: {
    width: 34,
    height: 34,
    borderRadius: 17,
  },
  resetGlassBtn: {
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
  },
});
