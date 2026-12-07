import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Search } from 'lucide-react-native';
import type { MobileAdaptedTransaction } from '../utils/workspace';
import type { ThemeTokens } from '../utils/theme';
import TransactionItem from './TransactionItem';

interface Props {
  transactions: MobileAdaptedTransaction[];
  theme: ThemeTokens;
  onDelete?: (id: number) => void;
  hasFilter?: boolean;
  onClearFilter?: () => void;
}

export default function TransactionList({
  transactions,
  theme,
  onDelete,
  hasFilter = false,
  onClearFilter,
}: Props) {
  if (transactions.length === 0) {
    return (
      <View style={styles.empty}>
        <Search size={24} color={theme.muted} />
        <Text style={[styles.emptyTitle, { color: theme.ink }]}>
          {hasFilter ? 'Tidak ada transaksi cocok' : 'Belum ada transaksi'}
        </Text>
        <Text style={[styles.emptyText, { color: theme.muted }]}>
          {hasFilter
            ? 'Coba kata kunci nama atau kategori lain.'
            : 'Aktivitas pemasukan, pengeluaran, dan tabungan akan tampil di sini.'}
        </Text>
        {hasFilter && onClearFilter && (
          <TouchableOpacity onPress={onClearFilter} style={styles.clearBtn}>
            <Text style={[styles.clearText, { color: theme.accent }]}>
              Reset pencarian
            </Text>
          </TouchableOpacity>
        )}
      </View>
    );
  }

  return (
    <View>
      {transactions.map((tx, index) => (
        <TransactionItem
          key={tx.id}
          transaction={tx}
          theme={theme}
          onDelete={onDelete}
          showDivider={index > 0}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  empty: {
    alignItems: 'center',
    paddingVertical: 40,
    paddingHorizontal: 16,
    gap: 8,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '600',
    marginTop: 4,
  },
  emptyText: {
    fontSize: 12,
    textAlign: 'center',
    lineHeight: 18,
  },
  clearBtn: {
    marginTop: 8,
    paddingVertical: 6,
    paddingHorizontal: 12,
  },
  clearText: {
    fontSize: 12,
    fontWeight: '600',
    textDecorationLine: 'underline',
  },
});
