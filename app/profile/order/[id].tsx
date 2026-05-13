import { useState, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { ArrowLeft, Truck, Store, Calendar, Clock, CreditCard } from 'lucide-react-native';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';
import { Order, OrderItem, Product } from '@/types/database';
import { BottomTabBar } from '@/components/BottomTabBar';

type OrderItemWithProduct = OrderItem & { product: Product };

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

export default function OrderDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth();
  const [order, setOrder] = useState<Order | null>(null);
  const [items, setItems] = useState<OrderItemWithProduct[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchOrder = async () => {
      if (!user || !id) return;
      const [orderRes, itemsRes] = await Promise.all([
        supabase.from('orders').select('*').eq('id', id).eq('user_id', user.id).maybeSingle(),
        supabase
          .from('order_items')
          .select('*, product:products(*)')
          .eq('order_id', id),
      ]);
      if (orderRes.data) setOrder(orderRes.data);
      if (itemsRes.data) setItems(itemsRes.data as OrderItemWithProduct[]);
      setLoading(false);
    };
    fetchOrder();
  }, [id, user]);

  if (loading) {
    return (
      <View style={styles.loader}>
        <ActivityIndicator size="large" color="#D32F2F" />
      </View>
    );
  }

  if (!order) {
    return (
      <View style={styles.loader}>
        <Text style={styles.notFound}>Заказ не найден</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <ArrowLeft color="#fff" size={22} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Заказ {order.order_number}</Text>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>
        {/* Status */}
        <View style={styles.section}>
          <View style={styles.statusRow}>
            <View style={[styles.statusBadge, { backgroundColor: STATUS_COLORS[order.status] + '20' }]}>
              <Text style={[styles.statusText, { color: STATUS_COLORS[order.status] }]}>
                {STATUS_LABELS[order.status] ?? order.status}
              </Text>
            </View>
            <Text style={styles.orderDate}>
              {new Date(order.created_at).toLocaleDateString('ru-RU', {
                day: 'numeric',
                month: 'long',
                year: 'numeric',
              })}
            </Text>
          </View>
        </View>

        {/* Delivery info */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Информация о доставке</Text>
          <View style={styles.infoRow}>
            {order.delivery_type === 'courier' ? (
              <Truck color="#D32F2F" size={18} />
            ) : (
              <Store color="#D32F2F" size={18} />
            )}
            <Text style={styles.infoText}>
              {order.delivery_type === 'courier' ? 'Курьер' : 'Самовывоз'}
            </Text>
          </View>
          <View style={styles.infoRow}>
            <Calendar color="#D32F2F" size={18} />
            <Text style={styles.infoText}>{order.delivery_date}</Text>
          </View>
          <View style={styles.infoRow}>
            <Clock color="#D32F2F" size={18} />
            <Text style={styles.infoText}>{order.delivery_time}</Text>
          </View>
          <View style={styles.infoRow}>
            <CreditCard color="#D32F2F" size={18} />
            <Text style={styles.infoText}>ЮKassa</Text>
          </View>
        </View>

        {/* Products */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Товары в заказе</Text>
          {items.map((item) => (
            <TouchableOpacity
              key={item.id}
              style={styles.productRow}
              onPress={() => router.push(`/product/${item.product_id}`)}
            >
              <Image source={{ uri: item.product.image_url }} style={styles.productImage} contentFit="cover" />
              <View style={styles.productInfo}>
                <Text style={styles.productName} numberOfLines={2}>{item.product.name}</Text>
                <Text style={styles.productQty}>{item.quantity} шт.</Text>
              </View>
              <Text style={styles.productPrice}>{(item.price * item.quantity).toFixed(0)} ₽</Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Totals */}
        <View style={styles.section}>
          <View style={styles.totalRow}>
            <Text style={styles.totalLabel}>Итого</Text>
            <Text style={styles.totalPrice}>{order.total_price.toFixed(0)} ₽</Text>
          </View>
          <View style={styles.pointsRow}>
            <Text style={styles.pointsLabel}>Начислено баллов</Text>
            <Text style={styles.pointsValue}>+{order.points_earned}</Text>
          </View>
        </View>
      </ScrollView>

      <BottomTabBar activeTab="profile" />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f5f5f5' },
  loader: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  notFound: { fontSize: 16, color: '#666' },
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
  scroll: { padding: 16, gap: 12, paddingBottom: 32 },
  section: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: '#1a1a1a', marginBottom: 12 },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  statusBadge: { borderRadius: 8, paddingHorizontal: 12, paddingVertical: 6 },
  statusText: { fontSize: 13, fontWeight: '700' },
  orderDate: { fontSize: 13, color: '#999' },
  infoRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 8 },
  infoText: { fontSize: 14, color: '#333', fontWeight: '500' },
  productRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 10,
    paddingVertical: 4,
  },
  productImage: { width: 56, height: 56, borderRadius: 10 },
  productInfo: { flex: 1 },
  productName: { fontSize: 13, fontWeight: '600', color: '#1a1a1a', lineHeight: 18 },
  productQty: { fontSize: 12, color: '#999', marginTop: 2 },
  productPrice: { fontSize: 14, fontWeight: '700', color: '#1a1a1a' },
  totalRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  totalLabel: { fontSize: 15, fontWeight: '600', color: '#333' },
  totalPrice: { fontSize: 22, fontWeight: '800', color: '#D32F2F' },
  pointsRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  pointsLabel: { fontSize: 13, color: '#666' },
  pointsValue: { fontSize: 13, fontWeight: '700', color: '#4CAF50' },
});
