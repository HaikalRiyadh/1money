import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { Transaction } from '../db/database';
import { formatRupiah } from '../utils/format';
import { getCategoryIcon, getCategoryLabel } from '../utils/categories';

interface Props {
  transaction: Transaction;
  onDelete?: (id: number) => void;
}

export default function TransactionItem({ transaction, onDelete }: Props) {
  const isIncome = transaction.type === 'INCOME';
  const amountColor = isIncome ? '#10B981' : '#EF4444';
  const sign = isIncome ? '+' : '-';

  return (
    <Pressable
      style={({ pressed }) => [styles.container, pressed && styles.pressed]}
      onLongPress={onDelete ? () => onDelete(transaction.id) : undefined}
      delayLongPress={400}
    >
      <View style={styles.iconWrapper}>
        <Text style={styles.icon}>
          {getCategoryIcon(transaction.category, transaction.type)}
        </Text>
      </View>
      <View style={styles.info}>
        <Text style={styles.category} numberOfLines={1}>
          {getCategoryLabel(transaction.category, transaction.type)}
        </Text>
        {transaction.description ? (
          <Text style={styles.description} numberOfLines={1}>
            {transaction.description}
          </Text>
        ) : null}
      </View>
      <Text
        style={[styles.amount, { color: amountColor }]}
        numberOfLines={1}
      >
        {sign}
        {formatRupiah(transaction.amount)}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginBottom: 8,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 1,
  },
  pressed: {
    opacity: 0.7,
    transform: [{ scale: 0.98 }],
  },
  iconWrapper: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  icon: {
    fontSize: 20,
  },
  info: {
    flex: 1,
    marginRight: 8,
  },
  category: {
    fontSize: 15,
    fontWeight: '600',
    color: '#1E293B',
  },
  description: {
    fontSize: 13,
    color: '#94A3B8',
    marginTop: 2,
  },
  amount: {
    fontSize: 15,
    fontWeight: '700',
  },
});