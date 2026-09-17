import React, { useMemo, useState } from 'react';
import {
  Alert,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import TransactionList from './src/components/TransactionList';
import AddTransactionScreen from './src/screens/AddTransactionScreen';
import { useTransactions } from './src/hooks/useTransactions';
import { formatRupiah, getMonthLabel } from './src/utils/format';

export default function App() {
  const { transactions, loaded, refresh, remove, balance, incomeTotal, expenseTotal } =
    useTransactions();

  const [addOpen, setAddOpen] = useState(false);
  const [filter, setFilter] = useState<'ALL' | 'INCOME' | 'EXPENSE'>('ALL');

  const currentMonth = useMemo(() => new Date(), []);
  const monthLabel = getMonthLabel(currentMonth);

  const filtered = useMemo(() => {
    if (filter === 'ALL') return transactions;
    return transactions.filter((t) => t.type === filter);
  }, [transactions, filter]);

  const handleDelete = (id: number) => {
    Alert.alert('Hapus Transaksi', 'Yakin ingin menghapus transaksi ini?', [
      { text: 'Batal', style: 'cancel' },
      { text: 'Hapus', style: 'destructive', onPress: () => remove(id) },
    ]);
  };

  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.safe} edges={['top']}>
        <StatusBar style="dark" />
        <View style={styles.container}>
          {/* Header */}
          <View style={styles.header}>
            <View style={styles.headerBrand}>
              <Image
                source={require('./assets/icon.png')}
                style={styles.headerLogo}
                resizeMode="cover"
              />
              <View>
                <Text style={styles.headerTitle}>1Money</Text>
                <Text style={styles.headerSubtitle}>{monthLabel}</Text>
              </View>
            </View>
          </View>

          {/* Balance card */}
          <View style={styles.balanceCard}>
            <Text style={styles.balanceLabel}>Total Saldo</Text>
            <Text style={styles.balanceValue}>{formatRupiah(balance)}</Text>
            <View style={styles.balanceRow}>
              <View style={styles.balanceItem}>
                <Text style={styles.balanceItemLabel}>Pemasukan</Text>
                <Text style={[styles.balanceItemValue, { color: '#86EFAC' }]}>
                  {formatRupiah(incomeTotal)}
                </Text>
              </View>
              <View style={styles.balanceDivider} />
              <View style={styles.balanceItem}>
                <Text style={styles.balanceItemLabel}>Pengeluaran</Text>
                <Text style={[styles.balanceItemValue, { color: '#FECACA' }]}>
                  {formatRupiah(expenseTotal)}
                </Text>
              </View>
            </View>
          </View>

          {/* Filter tabs */}
          <View style={styles.filterRow}>
            {(
              [
                { key: 'ALL', label: 'Semua' },
                { key: 'INCOME', label: 'Pemasukan' },
                { key: 'EXPENSE', label: 'Pengeluaran' },
              ] as const
            ).map((f) => (
              <TouchableOpacity
                key={f.key}
                style={[styles.filterButton, filter === f.key && styles.filterButtonActive]}
                onPress={() => setFilter(f.key)}
              >
                <Text
                  style={[
                    styles.filterButtonText,
                    filter === f.key && styles.filterButtonTextActive,
                  ]}
                >
                  {f.label}
                </Text>
              </TouchableOpacity>
            ))}
            <TouchableOpacity style={styles.refreshButton} onPress={refresh} hitSlop={8}>
              <Text style={styles.refreshText}>↻</Text>
            </TouchableOpacity>
          </View>

          {/* Transaction list */}
          <ScrollView
            contentContainerStyle={styles.listContent}
            showsVerticalScrollIndicator={false}
          >
            <Text style={styles.listTitle}>Riwayat Transaksi</Text>
            {!loaded ? (
              <Text style={styles.emptyText}>Memuat…</Text>
            ) : filtered.length === 0 ? (
              <Text style={styles.emptyText}>
                Belum ada transaksi. Tekan + untuk mencatat pengeluaran atau pemasukan.
              </Text>
            ) : (
              <TransactionList transactions={filtered} onDelete={handleDelete} />
            )}
          </ScrollView>

          {/* FAB */}
          <Pressable
            style={({ pressed }) => [styles.fab, pressed && styles.fabPressed]}
            onPress={() => setAddOpen(true)}
          >
            <Text style={styles.fabText}>+</Text>
          </Pressable>

          {/* Modal tambah transaksi */}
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
              <AddTransactionScreen
                onClose={() => setAddOpen(false)}
                onSaved={refresh}
              />
            </KeyboardAvoidingView>
          </Modal>
        </View>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F1F5F9' },
  container: { flex: 1 },
  header: {
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 12,
  },
  headerBrand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  headerLogo: {
    width: 44,
    height: 44,
    borderRadius: 12,
  },
  headerTitle: {
    fontSize: 26,
    fontWeight: '800',
    color: '#0F172A',
    letterSpacing: -0.5,
  },
  headerSubtitle: {
    fontSize: 13,
    color: '#64748B',
    marginTop: 1,
  },
  balanceCard: {
    marginHorizontal: 20,
    backgroundColor: '#0EA5E9',
    borderRadius: 20,
    padding: 20,
    shadowColor: '#0EA5E9',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.3,
    shadowRadius: 16,
    elevation: 6,
  },
  balanceLabel: { fontSize: 13, fontWeight: '600', color: '#E0F2FE' },
  balanceValue: {
    fontSize: 34,
    fontWeight: '800',
    color: '#FFFFFF',
    marginTop: 4,
  },
  balanceRow: {
    flexDirection: 'row',
    marginTop: 16,
    backgroundColor: 'rgba(255,255,255,0.15)',
    borderRadius: 14,
    padding: 12,
  },
  balanceItem: { flex: 1 },
  balanceDivider: { width: 1, backgroundColor: 'rgba(255,255,255,0.3)', marginHorizontal: 12 },
  balanceItemLabel: { fontSize: 12, color: '#E0F2FE' },
  balanceItemValue: { fontSize: 16, fontWeight: '700', marginTop: 2 },
  filterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    marginTop: 16,
    gap: 8,
  },
  filterButton: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#E2E8F0',
  },
  filterButtonActive: { backgroundColor: '#0F172A' },
  filterButtonText: { fontSize: 13, fontWeight: '600', color: '#475569' },
  filterButtonTextActive: { color: '#FFFFFF' },
  refreshButton: {
    marginLeft: 'auto',
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  refreshText: { fontSize: 18, color: '#0F172A' },
  listContent: { paddingHorizontal: 20, paddingBottom: 100, paddingTop: 8 },
  listTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1E293B',
    marginBottom: 8,
  },
  emptyText: {
    fontSize: 14,
    color: '#94A3B8',
    textAlign: 'center',
    marginTop: 40,
    lineHeight: 20,
  },
  fab: {
    position: 'absolute',
    right: 20,
    bottom: 28,
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#0EA5E9',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#0EA5E9',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.4,
    shadowRadius: 12,
    elevation: 8,
  },
  fabPressed: { transform: [{ scale: 0.95 }], opacity: 0.9 },
  fabText: { fontSize: 30, fontWeight: '700', color: '#FFFFFF', lineHeight: 34, marginTop: -2 },
});
