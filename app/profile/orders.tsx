import { useState, useEffect } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import useNetwork from '@/hooks/useNetwork';
import { router } from 'expo-router';
import { ArrowLeft, Package } from 'lucide-react-native';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';
import { Order } from '@/types/database';
import { BottomTabBar } from '@/components/BottomTabBar';

const STATUS_LABELS: Record<string, string> = {
  created: 'Оформлен',
  processing: 'В обработке',
  delivered: 'Доставлен',
  cancelled: 'Отменён',
};

const STATUS_COLORS: Record<string, string> = {
  created: '#2196F3',
  processing: '#FF9800',
  delivered: '#4CAF50',
  cancelled: '#F44336',
};

export default function OrdersScreen() {
  const { user } = useAuth();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);

  const isConnected = useNetwork();

  useEffect(() => {
    const fetchOrders = async () => {
      if (!user) return;
      if (!isConnected) {
        // load cached orders
        try {
          const raw = await AsyncStorage.getItem('orders_v1');
          if (raw) setOrders(JSON.parse(raw));
        } catch (e) {}
        setLoading(false);
        return;
      }

      const { data } = await supabase
        .from('orders')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false });
      if (data) {
        setOrders(data);
        try { await AsyncStorage.setItem('orders_v1', JSON.stringify(data)); } catch (e) {}
      }
      setLoading(false);
    };
    fetchOrders();
  }, [user, isConnected]);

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
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <ArrowLeft color="#fff" size={22} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>История покупок</Text>
      </View>

      {orders.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Package color="#ddd" size={64} />
          <Text style={styles.emptyTitle}>Нет заказов</Text>
          <Text style={styles.emptySub}>Оформите свой первый заказ</Text>
        </View>
      ) : (
        <FlatList
          data={orders}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          renderItem={({ item }) => (
            <TouchableOpacity
              style={styles.orderCard}
              onPress={() => router.push(`/profile/order/${item.id}`)}
            >
              <View style={styles.orderTop}>
                <View>
                  <Text style={styles.orderNum}>{item.order_number}</Text>
                  <Text style={styles.orderDate}>
                    {new Date(item.created_at).toLocaleDateString('ru-RU', {
                      day: 'numeric',
                      month: 'long',
                      year: 'numeric',
                    })}
                  </Text>
                </View>
                <View style={[styles.statusBadge, { backgroundColor: STATUS_COLORS[item.status] + '20' }]}>
                  <Text style={[styles.statusText, { color: STATUS_COLORS[item.status] }]}>
                    {STATUS_LABELS[item.status] ?? item.status}
                  </Text>
                </View>
              </View>
              <View style={styles.orderDivider} />
              <View style={styles.orderBottom}>
                <View>
                  <Text style={styles.orderDelivery}>
                    {item.delivery_type === 'courier' ? 'Курьер' : 'Самовывоз'}
                    {' · '}
                    {item.delivery_date}
                  </Text>
                  <Text style={styles.orderPoints}>+{item.points_earned} баллов</Text>
                </View>
                <Text style={styles.orderTotal}>{item.total_price.toFixed(0)} ₽</Text>
              </View>
            </TouchableOpacity>
          )}
        />
      )}

      <BottomTabBar activeTab="profile" />
    </View>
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
  emptyContainer: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  emptyTitle: { fontSize: 20, fontWeight: '700', color: '#333' },
  emptySub: { fontSize: 14, color: '#999' },
  list: { padding: 16, gap: 12, paddingBottom: 24 },
  orderCard: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  orderTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  orderNum: { fontSize: 15, fontWeight: '800', color: '#1a1a1a', letterSpacing: 0.5 },
  orderDate: { fontSize: 12, color: '#999', marginTop: 2 },
  statusBadge: { borderRadius: 8, paddingHorizontal: 10, paddingVertical: 4 },
  statusText: { fontSize: 12, fontWeight: '700' },
  orderDivider: { height: 1, backgroundColor: '#f5f5f5', marginVertical: 12 },
  orderBottom: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' },
  orderDelivery: { fontSize: 13, color: '#666' },
  orderPoints: { fontSize: 12, color: '#4CAF50', fontWeight: '600', marginTop: 2 },
  orderTotal: { fontSize: 20, fontWeight: '800', color: '#D32F2F' },
});
