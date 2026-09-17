import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { Transaction } from '../db/database';
import { formatDate } from '../utils/format';
import TransactionItem from './TransactionItem';

interface Group {
  date: string;
  items: Transaction[];
}

interface Props {
  transactions: Transaction[];
  onDelete?: (id: number) => void;
}

function groupByDate(transactions: Transaction[]): Group[] {
  const map = new Map<string, Transaction[]>();
  for (const tx of transactions) {
    const list = map.get(tx.date) ?? [];
    list.push(tx);
    map.set(tx.date, list);
  }
  return Array.from(map.entries())
    .sort((a, b) => (a[0] < b[0] ? 1 : -1))
    .map(([date, items]) => ({ date, items }));
}

export default function TransactionList({ transactions, onDelete }: Props) {
  const groups = groupByDate(transactions);

  if (groups.length === 0) {
    return (
      <View style={styles.empty}>
        <Text style={styles.emptyIcon}>📭</Text>
        <Text style={styles.emptyTitle}>Belum ada transaksi</Text>
        <Text style={styles.emptyText}>
          Tambahkan pemasukan atau pengeluaran pertama Anda dengan menekan tombol +
        </Text>
      </View>
    );
  }

  return (
    <View>
      {groups.map((g) => (
        <View key={g.date} style={styles.group}>
          <Text style={styles.groupHeader}>{formatDate(g.date)}</Text>
          {g.items.map((tx) => (
            <TransactionItem
              key={tx.id}
              transaction={tx}
              onDelete={onDelete}
            />
          ))}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  group: {
    marginBottom: 12,
  },
  groupHeader: {
    fontSize: 13,
    fontWeight: '700',
    color: '#64748B',
    textTransform: 'uppercase',
    marginBottom: 8,
    marginTop: 4,
  },
  empty: {
    alignItems: 'center',
    paddingVertical: 48,
    paddingHorizontal: 24,
  },
  emptyIcon: {
    fontSize: 48,
    marginBottom: 12,
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: '#1E293B',
    marginBottom: 4,
  },
  emptyText: {
    fontSize: 14,
    color: '#64748B',
    textAlign: 'center',
    lineHeight: 20,
  },
});