import { useState, useEffect } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
} from 'react-native';
import { router } from 'expo-router';
import { ArrowLeft, MapPin, Plus, Trash2, Check } from 'lucide-react-native';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';
import { Address } from '@/types/database';

export default function AddressesScreen() {
  const { user } = useAuth();
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [city, setCity] = useState('');
  const [address, setAddress] = useState('');
  const [saving, setSaving] = useState(false);

  const fetchAddresses = async () => {
    if (!user) return;
    const { data } = await supabase
      .from('addresses')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false });
    if (data) setAddresses(data);
    setLoading(false);
  };

  useEffect(() => { fetchAddresses(); }, [user]);

  const addAddress = async () => {
    if (!city || !address || !user) return;
    setSaving(true);
    const isFirst = addresses.length === 0;
    const { data } = await supabase
      .from('addresses')
      .insert({ user_id: user.id, city, address, is_default: isFirst })
      .select()
      .maybeSingle();
    if (data) setAddresses((prev) => [data, ...prev]);
    setCity('');
    setAddress('');
    setShowForm(false);
    setSaving(false);
  };

  const setDefault = async (id: string) => {
    if (!user) return;
    await supabase.from('addresses').update({ is_default: false }).eq('user_id', user.id);
    await supabase.from('addresses').update({ is_default: true }).eq('id', id);
    setAddresses((prev) => prev.map((a) => ({ ...a, is_default: a.id === id })));
  };

  const removeAddress = async (id: string) => {
    await supabase.from('addresses').delete().eq('id', id);
    setAddresses((prev) => prev.filter((a) => a.id !== id));
  };

  if (loading) {
    return (
      <View style={styles.loader}>
        <ActivityIndicator size="large" color="#D32F2F" />
      </View>
    );
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
            <ArrowLeft color="#fff" size={22} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Мои адреса</Text>
        </View>

        <FlatList
          data={addresses}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <MapPin color="#ddd" size={48} />
              <Text style={styles.emptyText}>Нет сохранённых адресов</Text>
            </View>
          }
          ListFooterComponent={
            showForm ? (
              <View style={styles.formCard}>
                <Text style={styles.formTitle}>Новый адрес</Text>
                <TextInput
                  style={styles.input}
                  value={city}
                  onChangeText={setCity}
                  placeholder="Город"
                  placeholderTextColor="#aaa"
                />
                <TextInput
                  style={[styles.input, styles.inputMulti]}
                  value={address}
                  onChangeText={setAddress}
                  placeholder="Улица, дом, квартира"
                  placeholderTextColor="#aaa"
                  multiline
                />
                <View style={styles.formRow}>
                  <TouchableOpacity style={styles.cancelBtn} onPress={() => setShowForm(false)}>
                    <Text style={styles.cancelBtnText}>Отмена</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.saveBtn, saving && styles.saveBtnDisabled]}
                    onPress={addAddress}
                    disabled={saving}
                  >
                    <Text style={styles.saveBtnText}>{saving ? 'Сохранение...' : 'Сохранить'}</Text>
                  </TouchableOpacity>
                </View>
              </View>
            ) : (
              <TouchableOpacity style={styles.addBtn} onPress={() => setShowForm(true)}>
                <Plus color="#D32F2F" size={20} />
                <Text style={styles.addBtnText}>Добавить адрес</Text>
              </TouchableOpacity>
            )
          }
          renderItem={({ item }) => (
            <View style={[styles.addressCard, item.is_default && styles.addressCardDefault]}>
              <View style={styles.addressLeft}>
                <View style={[styles.addrIconWrap, item.is_default && styles.addrIconWrapDefault]}>
                  <MapPin color={item.is_default ? '#fff' : '#D32F2F'} size={18} />
                </View>
                <View style={styles.addressInfo}>
                  <Text style={styles.addressCity}>{item.city}</Text>
                  <Text style={styles.addressText}>{item.address}</Text>
                  {item.is_default && <Text style={styles.defaultLabel}>Основной</Text>}
                </View>
              </View>
              <View style={styles.addressActions}>
                {!item.is_default && (
                  <TouchableOpacity onPress={() => setDefault(item.id)} style={styles.addrBtn}>
                    <Check color="#4CAF50" size={18} />
                  </TouchableOpacity>
                )}
                <TouchableOpacity onPress={() => removeAddress(item.id)} style={styles.addrBtn}>
                  <Trash2 color="#bbb" size={18} />
                </TouchableOpacity>
              </View>
            </View>
          )}
        />
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f5f5f5' },
  loader: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  header: {
    backgroundColor: '#D32F2F',
    paddingTop: 56,
    paddingBottom: 16,
    paddingHorizontal: 20,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  backBtn: { padding: 4 },
  headerTitle: { fontSize: 20, fontWeight: '800', color: '#fff' },
  list: { padding: 16, gap: 12 },
  emptyContainer: { alignItems: 'center', paddingTop: 40, gap: 12 },
  emptyText: { fontSize: 15, color: '#999' },
  addressCard: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1.5,
    borderColor: 'transparent',
  },
  addressCardDefault: { borderColor: '#D32F2F' },
  addressLeft: { flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 },
  addrIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#FFF5F5',
    justifyContent: 'center',
    alignItems: 'center',
  },
  addrIconWrapDefault: { backgroundColor: '#D32F2F' },
  addressInfo: { flex: 1 },
  addressCity: { fontSize: 14, fontWeight: '700', color: '#1a1a1a' },
  addressText: { fontSize: 13, color: '#666', marginTop: 2 },
  defaultLabel: { fontSize: 11, color: '#D32F2F', fontWeight: '600', marginTop: 2 },
  addressActions: { flexDirection: 'row', gap: 8 },
  addrBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#f5f5f5',
    justifyContent: 'center',
    alignItems: 'center',
  },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 16,
    backgroundColor: '#fff',
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: '#D32F2F',
    borderStyle: 'dashed',
    marginTop: 4,
  },
  addBtnText: { color: '#D32F2F', fontSize: 15, fontWeight: '700' },
  formCard: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 16,
    gap: 12,
    marginTop: 4,
  },
  formTitle: { fontSize: 16, fontWeight: '700', color: '#1a1a1a' },
  input: {
    borderWidth: 1.5,
    borderColor: '#e0e0e0',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 15,
    color: '#1a1a1a',
    backgroundColor: '#fafafa',
  },
  inputMulti: { minHeight: 70, textAlignVertical: 'top' },
  formRow: { flexDirection: 'row', gap: 12 },
  cancelBtn: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#e0e0e0',
    alignItems: 'center',
  },
  cancelBtnText: { fontSize: 14, fontWeight: '600', color: '#666' },
  saveBtn: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 12,
    backgroundColor: '#D32F2F',
    alignItems: 'center',
  },
  saveBtnDisabled: { opacity: 0.7 },
  saveBtnText: { fontSize: 14, fontWeight: '700', color: '#fff' },
});
