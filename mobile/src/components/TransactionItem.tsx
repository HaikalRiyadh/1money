import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Check, Trash2 } from 'lucide-react-native';
import type { MobileAdaptedTransaction } from '../utils/workspace';
import { formatRupiah } from '../utils/format';
import type { ThemeTokens } from '../utils/theme';
import CategoryIcon from './CategoryIcon';

interface Props {
  transaction: MobileAdaptedTransaction;
  theme: ThemeTokens;
  onDelete?: (id: number) => void;
  showDivider?: boolean;
}

export default function TransactionItem({
  transaction,
  theme,
  onDelete,
  showDivider = true,
}: Props) {
  const isIncome = transaction.type === 'INCOME';
  const isGoalLock = transaction.type === 'GOAL_ALLOCATE';
  const isGoalRelease = transaction.type === 'GOAL_RELEASE';
  const isPositive = isIncome || isGoalRelease;

  const iconBg = isIncome || isGoalLock || isGoalRelease
    ? theme.accentSoft
    : theme.secondary;
  const iconColor = isIncome || isGoalLock || isGoalRelease ? theme.accent : theme.ink;
  const amountColor = isIncome || isGoalRelease
    ? theme.accent
    : isGoalLock
      ? theme.goalLock
      : theme.ink;

  return (
    <View
      style={[
        styles.row,
        showDivider && { borderTopWidth: 1, borderTopColor: theme.border },
      ]}
    >
      <View style={[styles.iconBox, { backgroundColor: iconBg }]}>
        <CategoryIcon category={transaction.category} color={iconColor} size={17} />
      </View>

      <View style={styles.meta}>
        <Text style={[styles.caption, { color: theme.ink }]} numberOfLines={1}>
          {transaction.caption}
        </Text>
        <Text style={[styles.sub, { color: theme.muted }]} numberOfLines={1}>
          {transaction.category} · {transaction.dateLabel}
        </Text>
      </View>

      <View style={styles.right}>
        <View style={styles.statusRow}>
          {transaction.status === 'Completed' && (
            <Check size={11} color={theme.muted} />
          )}
          <Text
            style={[
              styles.statusText,
              {
                color: isGoalLock
                  ? theme.goalLock
                  : isGoalRelease
                    ? theme.accent
                    : theme.muted,
              },
            ]}
          >
            {transaction.status}
          </Text>
        </View>
        <Text style={[styles.amount, { color: amountColor }]} numberOfLines={1}>
          {isPositive ? '+' : '−'}
          {formatRupiah(transaction.amount)}
        </Text>
      </View>

      {onDelete && (
        <TouchableOpacity
          onPress={() => onDelete(transaction.id)}
          hitSlop={10}
          style={styles.deleteBtn}
          accessibilityLabel={`Hapus ${transaction.caption}`}
        >
          <Trash2 size={15} color={theme.muted} />
        </TouchableOpacity>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 11,
    gap: 10,
  },
  iconBox: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  meta: {
    flex: 1,
    minWidth: 0,
  },
  caption: {
    fontSize: 13,
    fontWeight: '600',
  },
  sub: {
    fontSize: 11,
    marginTop: 2,
  },
  right: {
    alignItems: 'flex-end',
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    marginBottom: 2,
  },
  statusText: {
    fontSize: 10,
    fontWeight: '500',
  },
  amount: {
    fontSize: 13,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  deleteBtn: {
    padding: 6,
    borderRadius: 8,
  },
});
