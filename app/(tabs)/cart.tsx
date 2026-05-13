import { useState, useCallback } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { Image } from 'expo-image';
import { router, useFocusEffect } from 'expo-router';
import { Plus, Minus, Trash2, ShoppingCart } from 'lucide-react-native';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';
import { CartItemWithProduct } from '@/types/database';

export default function CartScreen() {
  const { user } = useAuth();
  const [items, setItems] = useState<CartItemWithProduct[]>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchCart = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    const { data } = await supabase
      .from('cart_items')
      .select('*, product:products(*)')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false });
    if (data) {
      setItems(data as CartItemWithProduct[]);
      setSelected(new Set((data as CartItemWithProduct[]).map((i) => i.id)));
    }
    setLoading(false);
    setRefreshing(false);
  }, [user]);

  useFocusEffect(
    useCallback(() => {
      fetchCart();
    }, [fetchCart])
  );

  const toggleSelect = (id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSelectAll = () => {
    if (selected.size === items.length) {
      setSelected(new Set());
    } else {
      setSelected(new Set(items.map((i) => i.id)));
    }
  };

  const updateQty = async (item: CartItemWithProduct, delta: number) => {
    const newQty = item.quantity + delta;
    if (newQty <= 0) {
      await supabase.from('cart_items').delete().eq('id', item.id);
      setItems((prev) => prev.filter((i) => i.id !== item.id));
      setSelected((prev) => { const n = new Set(prev); n.delete(item.id); return n; });
    } else {
      await supabase.from('cart_items').update({ quantity: newQty }).eq('id', item.id);
      setItems((prev) => prev.map((i) => i.id === item.id ? { ...i, quantity: newQty } : i));
    }
  };

  const removeItem = async (itemId: string) => {
    await supabase.from('cart_items').delete().eq('id', itemId);
    setItems((prev) => prev.filter((i) => i.id !== itemId));
    setSelected((prev) => { const n = new Set(prev); n.delete(itemId); return n; });
  };

  const selectedItems = items.filter((i) => selected.has(i.id));
  const total = selectedItems.reduce((sum, i) => sum + i.product.price * i.quantity, 0);

  const goCheckout = () => {
    const ids = Array.from(selected).join(',');
    router.push(`/checkout?itemIds=${ids}`);
  };

  if (loading) {
    return (
      <View style={styles.loader}>
        <ActivityIndicator size="large" color="#D32F2F" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Корзина</Text>
        {items.length > 0 && (
          <Text style={styles.headerCount}>{items.length} товар{items.length > 4 ? 'ов' : items.length > 1 ? 'а' : ''}</Text>
        )}
      </View>

      {items.length === 0 ? (
        <View style={styles.emptyContainer}>
          <ShoppingCart color="#ddd" size={72} />
          <Text style={styles.emptyTitle}>Корзина пуста</Text>
          <Text style={styles.emptySub}>Добавьте товары из каталога</Text>
          <TouchableOpacity style={styles.catalogBtn} onPress={() => router.push('/(tabs)')}>
            <Text style={styles.catalogBtnText}>Перейти в каталог</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <>
          <View style={styles.selectAllRow}>
            <TouchableOpacity style={styles.checkbox} onPress={toggleSelectAll}>
              <View style={[styles.checkboxBox, selected.size === items.length && styles.checkboxBoxChecked]}>
                {selected.size === items.length && <Text style={styles.checkmark}>✓</Text>}
              </View>
              <Text style={styles.selectAllText}>Выбрать все</Text>
            </TouchableOpacity>
          </View>

          <FlatList
            data={items}
            keyExtractor={(item) => item.id}
            contentContainerStyle={styles.list}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); fetchCart(); }} tintColor="#D32F2F" />}
            renderItem={({ item }) => (
              <View style={styles.cartItem}>
                <TouchableOpacity onPress={() => toggleSelect(item.id)}>
                  <View style={[styles.checkboxBox, selected.has(item.id) && styles.checkboxBoxChecked]}>
                    {selected.has(item.id) && <Text style={styles.checkmark}>✓</Text>}
                  </View>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => router.push(`/product/${item.product_id}`)}>
                  <Image source={{ uri: item.product.image_url }} style={styles.itemImage} contentFit="cover" />
                </TouchableOpacity>
                <View style={styles.itemInfo}>
                  <Text style={styles.itemName} numberOfLines={2}>{item.product.name}</Text>
                  <Text style={styles.itemPrice}>{(item.product.price * item.quantity).toFixed(0)} ₽</Text>
                  <View style={styles.qtyRow}>
                    <TouchableOpacity style={styles.qtyBtn} onPress={() => updateQty(item, -1)}>
                      <Minus color="#D32F2F" size={16} />
                    </TouchableOpacity>
                    <Text style={styles.qtyText}>{item.quantity}</Text>
                    <TouchableOpacity style={styles.qtyBtn} onPress={() => updateQty(item, 1)}>
                      <Plus color="#D32F2F" size={16} />
                    </TouchableOpacity>
                    <TouchableOpacity style={styles.deleteBtn} onPress={() => removeItem(item.id)}>
                      <Trash2 color="#bbb" size={18} />
                    </TouchableOpacity>
                  </View>
                </View>
              </View>
            )}
          />

          <View style={styles.footer}>
            <View style={styles.totalRow}>
              <Text style={styles.totalLabel}>Итого ({selectedItems.length} товар{selectedItems.length > 4 ? 'ов' : selectedItems.length > 1 ? 'а' : ''}):</Text>
              <Text style={styles.totalPrice}>{total.toFixed(0)} ₽</Text>
            </View>
            <TouchableOpacity
              style={[styles.checkoutBtn, selectedItems.length === 0 && styles.checkoutBtnDisabled]}
              onPress={goCheckout}
              disabled={selectedItems.length === 0}
            >
              <Text style={styles.checkoutBtnText}>Перейти к оплате</Text>
            </TouchableOpacity>
          </View>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f5f5f5' },
  loader: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#f5f5f5' },
  header: {
    backgroundColor: '#D32F2F',
    paddingTop: 56,
    paddingBottom: 16,
    paddingHorizontal: 20,
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
  },
  headerTitle: { fontSize: 24, fontWeight: '800', color: '#fff' },
  headerCount: { fontSize: 13, color: 'rgba(255,255,255,0.8)', marginBottom: 2 },
  emptyContainer: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, padding: 32 },
  emptyTitle: { fontSize: 20, fontWeight: '700', color: '#333' },
  emptySub: { fontSize: 14, color: '#999' },
  catalogBtn: {
    marginTop: 8,
    backgroundColor: '#D32F2F',
    borderRadius: 14,
    paddingHorizontal: 24,
    paddingVertical: 14,
  },
  catalogBtnText: { color: '#fff', fontSize: 15, fontWeight: '700' },
  selectAllRow: {
    backgroundColor: '#fff',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  checkbox: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  checkboxBox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: '#ddd',
    justifyContent: 'center',
    alignItems: 'center',
  },
  checkboxBoxChecked: { backgroundColor: '#D32F2F', borderColor: '#D32F2F' },
  checkmark: { color: '#fff', fontSize: 13, fontWeight: '700' },
  selectAllText: { fontSize: 14, fontWeight: '600', color: '#333' },
  list: { padding: 12, gap: 10, paddingBottom: 24 },
  cartItem: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  itemImage: { width: 80, height: 80, borderRadius: 10 },
  itemInfo: { flex: 1, gap: 4 },
  itemName: { fontSize: 13, fontWeight: '600', color: '#1a1a1a', lineHeight: 18 },
  itemPrice: { fontSize: 16, fontWeight: '800', color: '#D32F2F' },
  qtyRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 4 },
  qtyBtn: {
    width: 30,
    height: 30,
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: '#D32F2F',
    justifyContent: 'center',
    alignItems: 'center',
  },
  qtyText: { fontSize: 15, fontWeight: '700', color: '#1a1a1a', minWidth: 20, textAlign: 'center' },
  deleteBtn: { marginLeft: 'auto' },
  footer: {
    backgroundColor: '#fff',
    padding: 16,
    paddingBottom: 24,
    borderTopWidth: 1,
    borderTopColor: '#f0f0f0',
    gap: 12,
  },
  totalRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  totalLabel: { fontSize: 14, color: '#666', fontWeight: '600' },
  totalPrice: { fontSize: 22, fontWeight: '800', color: '#1a1a1a' },
  checkoutBtn: {
    backgroundColor: '#D32F2F',
    borderRadius: 14,
    paddingVertical: 16,
    alignItems: 'center',
    shadowColor: '#D32F2F',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  checkoutBtnDisabled: { opacity: 0.4 },
  checkoutBtnText: { color: '#fff', fontSize: 16, fontWeight: '700' },
});
