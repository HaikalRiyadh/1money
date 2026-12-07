import React, { useMemo, useState } from 'react';
import {
  Alert,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import DateTimePicker, { DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { ArrowDownCircle, ArrowUpCircle, Plus, X } from 'lucide-react-native';
import type { Transaction, TransactionType } from '../db/database';
import type { NewTransactionInput } from '../hooks/useTransactions';
import { getCategories } from '../utils/categories';
import { formatNumberDots, todayISO } from '../utils/format';
import type { ThemeTokens } from '../utils/theme';
import CategoryIcon from '../components/CategoryIcon';

interface Props {
  theme: ThemeTokens;
  onClose: () => void;
  onAdd: (input: NewTransactionInput) => Promise<Transaction>;
}

export default function AddTransactionScreen({ theme, onClose, onAdd }: Props) {
  const [type, setType] = useState<TransactionType>('EXPENSE');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState('Makanan');
  const [description, setDescription] = useState('');
  const [date, setDate] = useState(todayISO());
  const [showPicker, setShowPicker] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const categories = useMemo(() => getCategories(type), [type]);

  const switchType = (newType: TransactionType) => {
    setType(newType);
    setCategory(getCategories(newType)[0].id);
    setError(null);
  };

  const handleDateChange = (
    event: DateTimePickerEvent,
    selected?: Date
  ) => {
    setShowPicker(Platform.OS === 'ios');
    if (event.type === 'set' && selected) {
      const year = selected.getFullYear();
      const month = String(selected.getMonth() + 1).padStart(2, '0');
      const day = String(selected.getDate()).padStart(2, '0');
      setDate(`${year}-${month}-${day}`);
    }
  };

  const handleSubmit = async () => {
    const numeric = parseFloat(amount.replace(/[^0-9]/g, ''));
    if (!numeric || numeric <= 0) {
      setError('Silakan masukkan nominal yang valid.');
      return;
    }
    if (!category) {
      setError('Silakan pilih kategori.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onAdd({
        type,
        amount: numeric,
        category,
        description: description.trim(),
        date,
      });
      onClose();
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Terjadi kesalahan saat menyimpan transaksi.';
      setError(msg);
      Alert.alert('Gagal Menyimpan', msg);
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: theme.background }]}>
      <View
        style={[
          styles.header,
          { backgroundColor: theme.surface, borderBottomColor: theme.border },
        ]}
      >
        <TouchableOpacity
          onPress={onClose}
          hitSlop={12}
          style={styles.closeBtn}
          accessibilityLabel="Tutup"
        >
          <X size={20} color={theme.muted} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: theme.ink }]}>
          Catat Transaksi
        </Text>
        <View style={{ width: 32 }} />
      </View>

      {/* Type toggle */}
      <View style={[styles.typeToggle, { backgroundColor: theme.secondary }]}>
        <TouchableOpacity
          style={[
            styles.typeButton,
            type === 'INCOME' && { backgroundColor: '#15803d' },
          ]}
          onPress={() => switchType('INCOME')}
        >
          <ArrowUpCircle
            size={16}
            color={type === 'INCOME' ? '#ffffff' : theme.muted}
          />
          <Text
            style={[
              styles.typeButtonText,
              { color: type === 'INCOME' ? '#ffffff' : theme.muted },
            ]}
          >
            Pemasukan
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[
            styles.typeButton,
            type === 'EXPENSE' && { backgroundColor: '#e11d48' },
          ]}
          onPress={() => switchType('EXPENSE')}
        >
          <ArrowDownCircle
            size={16}
            color={type === 'EXPENSE' ? '#ffffff' : theme.muted}
          />
          <Text
            style={[
              styles.typeButtonText,
              { color: type === 'EXPENSE' ? '#ffffff' : theme.muted },
            ]}
          >
            Pengeluaran
          </Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {error && (
          <View style={[styles.errorBox, { borderColor: theme.expense }]}>
            <Text style={[styles.errorText, { color: theme.expense }]}>{error}</Text>
          </View>
        )}

        {/* Amount */}
        <Text style={[styles.label, { color: theme.muted }]}>NOMINAL</Text>
        <View
          style={[
            styles.amountRow,
            { backgroundColor: theme.inputBg, borderColor: theme.border },
          ]}
        >
          <Text style={[styles.currencyPrefix, { color: theme.muted }]}>Rp</Text>
          <TextInput
            style={[styles.amountInput, { color: theme.ink }]}
            placeholder="0"
            placeholderTextColor={theme.muted}
            keyboardType="number-pad"
            value={formatNumberDots(amount)}
            onChangeText={(text) =>
              setAmount(text.replace(/[^0-9]/g, '').replace(/^0+/, '') || '')
            }
          />
        </View>

        {/* Date */}
        <Text style={[styles.label, { color: theme.muted }]}>TANGGAL</Text>
        <TouchableOpacity
          style={[
            styles.dateButton,
            { backgroundColor: theme.inputBg, borderColor: theme.border },
          ]}
          onPress={() => setShowPicker(true)}
        >
          <Text style={[styles.dateText, { color: theme.ink }]}>{date}</Text>
        </TouchableOpacity>
        {showPicker && (
          <DateTimePicker
            value={new Date(date + 'T00:00:00')}
            mode="date"
            display={Platform.OS === 'ios' ? 'spinner' : 'default'}
            onChange={handleDateChange}
            maximumDate={new Date()}
          />
        )}

        {/* Category */}
        <Text style={[styles.label, { color: theme.muted }]}>KATEGORI</Text>
        <View style={styles.categoryGrid}>
          {categories.map((cat) => {
            const active = category === cat.id;
            return (
              <TouchableOpacity
                key={cat.id}
                style={[
                  styles.categoryItem,
                  {
                    backgroundColor: active ? theme.accentSoft : theme.inputBg,
                    borderColor: active ? theme.accent : theme.border,
                  },
                ]}
                onPress={() => setCategory(cat.id)}
              >
                <CategoryIcon
                  category={cat.id}
                  size={15}
                  color={active ? theme.accent : theme.muted}
                />
                <Text
                  style={[
                    styles.categoryLabel,
                    { color: active ? theme.accent : theme.ink },
                  ]}
                >
                  {cat.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Description */}
        <Text style={[styles.label, { color: theme.muted }]}>
          CATATAN (OPSIONAL)
        </Text>
        <TextInput
          style={[
            styles.descriptionInput,
            {
              backgroundColor: theme.inputBg,
              borderColor: theme.border,
              color: theme.ink,
            },
          ]}
          placeholder="Contoh: Makan siang, transfer gaji..."
          placeholderTextColor={theme.muted}
          value={description}
          onChangeText={setDescription}
          multiline
        />
      </ScrollView>

      {/* Submit */}
      <View
        style={[
          styles.footer,
          { backgroundColor: theme.surface, borderTopColor: theme.border },
        ]}
      >
        <TouchableOpacity
          style={[
            styles.submitButton,
            { backgroundColor: theme.accent },
            saving && { opacity: 0.7 },
          ]}
          onPress={handleSubmit}
          disabled={saving}
        >
          <Plus size={18} color={theme.accentInk} />
          <Text style={[styles.submitText, { color: theme.accentInk }]}>
            {saving ? 'Menyimpan...' : 'Simpan Transaksi'}
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingTop: Platform.OS === 'ios' ? 18 : 24,
    paddingBottom: 14,
    borderBottomWidth: 1,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  typeToggle: {
    flexDirection: 'row',
    borderRadius: 14,
    margin: 16,
    padding: 4,
    gap: 4,
  },
  typeButton: {
    flex: 1,
    flexDirection: 'row',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  typeButtonText: {
    fontSize: 13,
    fontWeight: '600',
  },
  scrollContent: {
    paddingHorizontal: 18,
    paddingBottom: 24,
  },
  errorBox: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 10,
    marginBottom: 8,
    backgroundColor: 'rgba(220, 38, 38, 0.08)',
  },
  errorText: {
    fontSize: 12,
    fontWeight: '600',
  },
  label: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.6,
    marginTop: 14,
    marginBottom: 8,
  },
  amountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 14,
  },
  currencyPrefix: {
    fontSize: 22,
    fontWeight: '700',
    marginRight: 8,
  },
  amountInput: {
    flex: 1,
    fontSize: 26,
    fontWeight: '700',
    paddingVertical: 12,
  },
  dateButton: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
  },
  dateText: {
    fontSize: 15,
    fontWeight: '500',
  },
  categoryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  categoryItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  categoryLabel: {
    fontSize: 12,
    fontWeight: '600',
  },
  descriptionInput: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
    fontSize: 14,
    minHeight: 80,
    textAlignVertical: 'top',
  },
  footer: {
    padding: 16,
    borderTopWidth: 1,
  },
  submitButton: {
    flexDirection: 'row',
    gap: 8,
    borderRadius: 14,
    paddingVertical: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  submitText: {
    fontSize: 15,
    fontWeight: '700',
  },
});
