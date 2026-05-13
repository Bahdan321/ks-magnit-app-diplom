import { useState, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Modal,
  TextInput,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { ArrowLeft, Truck, Store, CreditCard, Calendar, Clock, CircleCheck as CheckCircle, MapPin, Plus } from 'lucide-react-native';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';
import { CartItemWithProduct, Address } from '@/types/database';
import * as Notifications from 'expo-notifications';
import { storage } from '@/lib/storage';

function getAvailableDates() {
  const now = new Date();
  const currentHour = now.getHours();
  const dates = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date();
    d.setDate(d.getDate() + i);
    const isToday = i === 0;
    if (isToday && currentHour >= 21) continue;
    dates.push({
      label: isToday ? 'Сегодня' : i === 1 ? 'Завтра' : d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' }),
      value: d.toLocaleDateString('ru-RU'),
      isToday,
    });
  }
  return dates;
}

function getAvailableTimes(selectedDateIsToday: boolean) {
  const ALL_TIMES = ['09:00–11:00', '11:00–13:00', '13:00–15:00', '15:00–17:00', '17:00–19:00', '19:00–21:00'];
  if (!selectedDateIsToday) return ALL_TIMES;
  const now = new Date();
  const currentHour = now.getHours();
  return ALL_TIMES.filter((t) => {
    const startHour = parseInt(t.split(':')[0], 10);
    return startHour > currentHour;
  });
}

export default function CheckoutScreen() {
  const { itemIds } = useLocalSearchParams<{ itemIds: string }>();
  const { user } = useAuth();
  const [items, setItems] = useState<CartItemWithProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [placing, setPlacing] = useState(false);
  const [deliveryType, setDeliveryType] = useState<'pickup' | 'courier'>('courier');
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [selectedAddressId, setSelectedAddressId] = useState<string | null>(null);
  const [showAddressForm, setShowAddressForm] = useState(false);
  const [newCity, setNewCity] = useState('');
  const [newAddress, setNewAddress] = useState('');
  const [savingAddress, setSavingAddress] = useState(false);

  const availableDates = getAvailableDates();
  const [selectedDate, setSelectedDate] = useState(availableDates[0]?.value ?? '');
  const selectedDateIsToday = availableDates.find((d) => d.value === selectedDate)?.isToday ?? false;
  const availableTimes = getAvailableTimes(selectedDateIsToday);
  const [selectedTime, setSelectedTime] = useState('');
  const [orderNumber, setOrderNumber] = useState<string | null>(null);
  const [showSuccess, setShowSuccess] = useState(false);

  useEffect(() => {
    const fetchData = async () => {
      if (!itemIds || !user) return;
      const ids = itemIds.split(',').filter(Boolean);
      if (!ids.length) return;
      const [itemsRes, addrRes] = await Promise.all([
        supabase.from('cart_items').select('*, product:products(*)').in('id', ids).eq('user_id', user.id),
        supabase.from('addresses').select('*').eq('user_id', user.id).order('created_at', { ascending: false }),
      ]);
      if (itemsRes.data) setItems(itemsRes.data as CartItemWithProduct[]);
      if (addrRes.data) {
        setAddresses(addrRes.data);
        const defaultAddr = addrRes.data.find((a: Address) => a.is_default);
        if (defaultAddr) setSelectedAddressId(defaultAddr.id);
      }
      setLoading(false);
    };
    fetchData();
  }, [itemIds, user]);

  useEffect(() => {
    if (availableTimes.length > 0 && !availableTimes.includes(selectedTime)) {
      setSelectedTime(availableTimes[0]);
    }
  }, [availableTimes, selectedTime]);

  const total = items.reduce((sum, i) => sum + i.product.price * i.quantity, 0);
  const points = Math.floor(total);

  const needsAddress = deliveryType === 'courier';
  const hasAddress = selectedAddressId !== null;
  const canPay = !needsAddress || hasAddress;

  const saveNewAddress = async () => {
    if (!newCity || !newAddress || !user) return;
    setSavingAddress(true);
    const isFirst = addresses.length === 0;
    const { data } = await supabase
      .from('addresses')
      .insert({ user_id: user.id, city: newCity, address: newAddress, is_default: isFirst })
      .select()
      .maybeSingle();
    if (data) {
      setAddresses((prev) => [data, ...prev]);
      setSelectedAddressId(data.id);
    }
    setNewCity('');
    setNewAddress('');
    setShowAddressForm(false);
    setSavingAddress(false);
  };

  const placeOrder = async () => {
    if (!user || !canPay) return;
    setPlacing(true);
    const num = 'МГН-' + Date.now().toString().slice(-8);

    const { data: order, error } = await supabase
      .from('orders')
      .insert({
        user_id: user.id,
        status: 'created',
        delivery_type: deliveryType,
        delivery_date: selectedDate,
        delivery_time: selectedTime,
        payment_method: 'yukassa',
        total_price: total,
        points_earned: points,
        order_number: num,
      })
      .select()
      .maybeSingle();

    if (error || !order) {
      setPlacing(false);
      return;
    }

    const orderItemsPayload = items.map((i) => ({
      order_id: order.id,
      product_id: i.product_id,
      quantity: i.quantity,
      price: i.product.price,
    }));

    await supabase.from('order_items').insert(orderItemsPayload);

    const ids = itemIds?.split(',').filter(Boolean) ?? [];
    if (ids.length) {
      await supabase.from('cart_items').delete().in('id', ids);
    }

    setOrderNumber(num);
    setPlacing(false);
    setShowSuccess(true);

    const notificationsEnabled = storage.getBoolean('notifications_enabled');
    if (notificationsEnabled) {
      Notifications.scheduleNotificationAsync({
        content: {
          title: 'Заказ оформлен! 🎉',
          body: `Ваш заказ ${num} уже в пути.`,
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
          seconds: 3,
        },
      });
    }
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
          <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
            <ArrowLeft color="#fff" size={22} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Оформление заказа</Text>
        </View>

        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>
          {/* Delivery type */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Способ получения</Text>
            <View style={styles.optionRow}>
              <TouchableOpacity
                style={[styles.optionCard, deliveryType === 'courier' && styles.optionCardActive]}
                onPress={() => setDeliveryType('courier')}
              >
                <Truck color={deliveryType === 'courier' ? '#D32F2F' : '#999'} size={24} />
                <Text style={[styles.optionLabel, deliveryType === 'courier' && styles.optionLabelActive]}>Курьер</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.optionCard, deliveryType === 'pickup' && styles.optionCardActive]}
                onPress={() => setDeliveryType('pickup')}
              >
                <Store color={deliveryType === 'pickup' ? '#D32F2F' : '#999'} size={24} />
                <Text style={[styles.optionLabel, deliveryType === 'pickup' && styles.optionLabelActive]}>Самовывоз</Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Address selection (courier only) */}
          {needsAddress && (
            <View style={styles.section}>
              <View style={styles.sectionTitleRow}>
                <MapPin color="#D32F2F" size={18} />
                <Text style={styles.sectionTitle}>Адрес доставки</Text>
              </View>

              {addresses.length > 0 ? (
                <View style={styles.addressList}>
                  {addresses.map((addr) => (
                    <TouchableOpacity
                      key={addr.id}
                      style={[styles.addressOption, selectedAddressId === addr.id && styles.addressOptionActive]}
                      onPress={() => setSelectedAddressId(addr.id)}
                    >
                      <View style={[styles.radioOuter, selectedAddressId === addr.id && styles.radioOuterActive]}>
                        {selectedAddressId === addr.id && <View style={styles.radioInner} />}
                      </View>
                      <View style={styles.addressOptionInfo}>
                        <Text style={styles.addressOptionCity}>{addr.city}</Text>
                        <Text style={styles.addressOptionText}>{addr.address}</Text>
                      </View>
                    </TouchableOpacity>
                  ))}
                  <TouchableOpacity style={styles.addAddressBtn} onPress={() => setShowAddressForm(true)}>
                    <Plus color="#D32F2F" size={18} />
                    <Text style={styles.addAddressBtnText}>Новый адрес</Text>
                  </TouchableOpacity>
                </View>
              ) : (
                <View style={styles.noAddressContainer}>
                  <Text style={styles.noAddressText}>У вас нет сохранённых адресов</Text>
                  <TouchableOpacity style={styles.addFirstAddressBtn} onPress={() => setShowAddressForm(true)}>
                    <Plus color="#fff" size={18} />
                    <Text style={styles.addFirstAddressBtnText}>Добавить адрес</Text>
                  </TouchableOpacity>
                </View>
              )}

              {/* Inline new address form */}
              {showAddressForm && (
                <View style={styles.addressForm}>
                  <Text style={styles.addressFormTitle}>Новый адрес</Text>
                  <TextInput
                    style={styles.addressInput}
                    value={newCity}
                    onChangeText={setNewCity}
                    placeholder="Город"
                    placeholderTextColor="#aaa"
                  />
                  <TextInput
                    style={[styles.addressInput, styles.addressInputMulti]}
                    value={newAddress}
                    onChangeText={setNewAddress}
                    placeholder="Улица, дом, квартира"
                    placeholderTextColor="#aaa"
                    multiline
                  />
                  <View style={styles.addressFormRow}>
                    <TouchableOpacity style={styles.addressCancelBtn} onPress={() => setShowAddressForm(false)}>
                      <Text style={styles.addressCancelBtnText}>Отмена</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.addressSaveBtn, savingAddress && styles.addressSaveBtnDisabled]}
                      onPress={saveNewAddress}
                      disabled={savingAddress}
                    >
                      <Text style={styles.addressSaveBtnText}>{savingAddress ? 'Сохранение...' : 'Сохранить'}</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              )}
            </View>
          )}

          {/* Date picker */}
          <View style={styles.section}>
            <View style={styles.sectionTitleRow}>
              <Calendar color="#D32F2F" size={18} />
              <Text style={styles.sectionTitle}>Дата</Text>
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.dateList}>
              {availableDates.map((d) => (
                <TouchableOpacity
                  key={d.value}
                  style={[styles.dateChip, selectedDate === d.value && styles.dateChipActive]}
                  onPress={() => setSelectedDate(d.value)}
                >
                  <Text style={[styles.dateChipText, selectedDate === d.value && styles.dateChipTextActive]}>{d.label}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>

          {/* Time picker */}
          <View style={styles.section}>
            <View style={styles.sectionTitleRow}>
              <Clock color="#D32F2F" size={18} />
              <Text style={styles.sectionTitle}>Время</Text>
            </View>
            {availableTimes.length === 0 ? (
              <Text style={styles.noTimesText}>На сегодня нет доступных слотов. Выберите другую дату.</Text>
            ) : (
              <View style={styles.timeGrid}>
                {availableTimes.map((t) => (
                  <TouchableOpacity
                    key={t}
                    style={[styles.timeChip, selectedTime === t && styles.timeChipActive]}
                    onPress={() => setSelectedTime(t)}
                  >
                    <Text style={[styles.timeChipText, selectedTime === t && styles.timeChipTextActive]}>{t}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            )}
          </View>

          {/* Payment */}
          <View style={styles.section}>
            <View style={styles.sectionTitleRow}>
              <CreditCard color="#D32F2F" size={18} />
              <Text style={styles.sectionTitle}>Способ оплаты</Text>
            </View>
            <View style={[styles.optionCard, styles.optionCardActive, styles.paymentCard]}>
              <Text style={styles.paymentLabel}>ЮKassa</Text>
              <Text style={styles.paymentSub}>Онлайн-оплата картой</Text>
            </View>
          </View>

          {/* Order summary */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Состав заказа</Text>
            {items.map((item) => (
              <View key={item.id} style={styles.summaryItem}>
                <Image source={{ uri: item.product.image_url }} style={styles.summaryImage} contentFit="cover" />
                <View style={styles.summaryInfo}>
                  <Text style={styles.summaryName} numberOfLines={1}>{item.product.name}</Text>
                  <Text style={styles.summaryQty}>{item.quantity} шт.</Text>
                </View>
                <Text style={styles.summaryPrice}>{(item.product.price * item.quantity).toFixed(0)} ₽</Text>
              </View>
            ))}

            <View style={styles.divider} />
            <View style={styles.totalRow}>
              <Text style={styles.totalLabel}>Итого</Text>
              <Text style={styles.totalPrice}>{total.toFixed(0)} ₽</Text>
            </View>
            <View style={styles.pointsRow}>
              <Text style={styles.pointsLabel}>Начислим баллов</Text>
              <Text style={styles.pointsValue}>+{points} баллов</Text>
            </View>
          </View>
        </ScrollView>

        <View style={styles.footer}>
          {!canPay && needsAddress && (
            <Text style={styles.footerHint}>Выберите адрес доставки для продолжения</Text>
          )}
          <TouchableOpacity
            style={[styles.payBtn, (!canPay || placing) && styles.payBtnDisabled]}
            onPress={placeOrder}
            disabled={!canPay || placing}
          >
            <Text style={styles.payBtnText}>
              {placing ? 'Оформляем...' : `Оплатить ${total.toFixed(0)} ₽`}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Success modal */}
        <Modal visible={showSuccess} transparent animationType="fade">
          <View style={styles.modalOverlay}>
            <View style={styles.modalCard}>
              <CheckCircle color="#4CAF50" size={64} />
              <Text style={styles.modalTitle}>Заказ оформлен!</Text>
              <Text style={styles.modalSub}>Ваш номер заказа</Text>
              <View style={styles.orderNumBadge}>
                <Text style={styles.orderNum}>{orderNumber}</Text>
              </View>
              <Text style={styles.modalNote}>Ожидайте подтверждения от магазина</Text>
              <TouchableOpacity
                style={styles.modalBtn}
                onPress={() => {
                  setShowSuccess(false);
                  router.replace('/(tabs)');
                }}
              >
                <Text style={styles.modalBtnText}>На главную</Text>
              </TouchableOpacity>
            </View>
          </View>
        </Modal>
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
  scroll: { padding: 16, gap: 16, paddingBottom: 32 },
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
  sectionTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 12 },
  optionRow: { flexDirection: 'row', gap: 12 },
  optionCard: {
    flex: 1,
    borderWidth: 2,
    borderColor: '#e0e0e0',
    borderRadius: 14,
    padding: 14,
    alignItems: 'center',
    gap: 8,
  },
  optionCardActive: { borderColor: '#D32F2F', backgroundColor: '#FFF5F5' },
  optionLabel: { fontSize: 13, fontWeight: '600', color: '#999' },
  optionLabelActive: { color: '#D32F2F' },
  paymentCard: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-start', gap: 16 },
  paymentLabel: { fontSize: 15, fontWeight: '700', color: '#D32F2F' },
  paymentSub: { fontSize: 12, color: '#666' },
  // Address styles
  addressList: { gap: 8 },
  addressOption: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#e0e0e0',
    backgroundColor: '#fafafa',
  },
  addressOptionActive: { borderColor: '#D32F2F', backgroundColor: '#FFF5F5' },
  radioOuter: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: '#ccc',
    justifyContent: 'center',
    alignItems: 'center',
  },
  radioOuterActive: { borderColor: '#D32F2F' },
  radioInner: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#D32F2F',
  },
  addressOptionInfo: { flex: 1 },
  addressOptionCity: { fontSize: 14, fontWeight: '700', color: '#1a1a1a' },
  addressOptionText: { fontSize: 13, color: '#666', marginTop: 2 },
  addAddressBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#D32F2F',
    borderStyle: 'dashed',
  },
  addAddressBtnText: { color: '#D32F2F', fontSize: 14, fontWeight: '600' },
  noAddressContainer: { alignItems: 'center', gap: 12, paddingVertical: 8 },
  noAddressText: { fontSize: 14, color: '#999' },
  addFirstAddressBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#D32F2F',
    borderRadius: 12,
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  addFirstAddressBtnText: { color: '#fff', fontSize: 14, fontWeight: '700' },
  addressForm: {
    marginTop: 12,
    backgroundColor: '#fafafa',
    borderRadius: 12,
    padding: 14,
    gap: 10,
    borderWidth: 1,
    borderColor: '#f0f0f0',
  },
  addressFormTitle: { fontSize: 14, fontWeight: '700', color: '#1a1a1a' },
  addressInput: {
    borderWidth: 1.5,
    borderColor: '#e0e0e0',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 14,
    color: '#1a1a1a',
    backgroundColor: '#fff',
  },
  addressInputMulti: { minHeight: 60, textAlignVertical: 'top' },
  addressFormRow: { flexDirection: 'row', gap: 10, marginTop: 4 },
  addressCancelBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: '#e0e0e0',
    alignItems: 'center',
  },
  addressCancelBtnText: { fontSize: 13, fontWeight: '600', color: '#666' },
  addressSaveBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: '#D32F2F',
    alignItems: 'center',
  },
  addressSaveBtnDisabled: { opacity: 0.7 },
  addressSaveBtnText: { fontSize: 13, fontWeight: '700', color: '#fff' },
  // Date/time
  dateList: { gap: 8 },
  dateChip: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: '#e0e0e0',
    backgroundColor: '#fafafa',
  },
  dateChipActive: { borderColor: '#D32F2F', backgroundColor: '#D32F2F' },
  dateChipText: { fontSize: 13, fontWeight: '600', color: '#555' },
  dateChipTextActive: { color: '#fff' },
  noTimesText: { fontSize: 13, color: '#999', textAlign: 'center', paddingVertical: 8 },
  timeGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  timeChip: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: '#e0e0e0',
    backgroundColor: '#fafafa',
  },
  timeChipActive: { borderColor: '#D32F2F', backgroundColor: '#D32F2F' },
  timeChipText: { fontSize: 12, fontWeight: '600', color: '#555' },
  timeChipTextActive: { color: '#fff' },
  // Summary
  summaryItem: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 10 },
  summaryImage: { width: 52, height: 52, borderRadius: 8 },
  summaryInfo: { flex: 1 },
  summaryName: { fontSize: 13, fontWeight: '600', color: '#1a1a1a' },
  summaryQty: { fontSize: 12, color: '#999', marginTop: 2 },
  summaryPrice: { fontSize: 14, fontWeight: '700', color: '#1a1a1a' },
  divider: { height: 1, backgroundColor: '#f0f0f0', marginVertical: 12 },
  totalRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  totalLabel: { fontSize: 15, fontWeight: '600', color: '#333' },
  totalPrice: { fontSize: 22, fontWeight: '800', color: '#1a1a1a' },
  pointsRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  pointsLabel: { fontSize: 13, color: '#666' },
  pointsValue: { fontSize: 13, fontWeight: '700', color: '#4CAF50' },
  // Footer
  footer: {
    backgroundColor: '#fff',
    padding: 16,
    paddingBottom: 24,
    borderTopWidth: 1,
    borderTopColor: '#f0f0f0',
    gap: 8,
  },
  footerHint: { fontSize: 12, color: '#D32F2F', textAlign: 'center', fontWeight: '600' },
  payBtn: {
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
  payBtnDisabled: { opacity: 0.4 },
  payBtnText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  // Modal
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 32,
  },
  modalCard: {
    backgroundColor: '#fff',
    borderRadius: 24,
    padding: 32,
    alignItems: 'center',
    gap: 12,
    width: '100%',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.15,
    shadowRadius: 24,
    elevation: 10,
  },
  modalTitle: { fontSize: 22, fontWeight: '800', color: '#1a1a1a' },
  modalSub: { fontSize: 14, color: '#666' },
  orderNumBadge: {
    backgroundColor: '#FFF5F5',
    borderRadius: 12,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderWidth: 2,
    borderColor: '#D32F2F',
  },
  orderNum: { fontSize: 20, fontWeight: '800', color: '#D32F2F', letterSpacing: 1 },
  modalNote: { fontSize: 13, color: '#999', textAlign: 'center' },
  modalBtn: {
    backgroundColor: '#D32F2F',
    borderRadius: 14,
    paddingVertical: 14,
    paddingHorizontal: 40,
    marginTop: 8,
  },
  modalBtnText: { color: '#fff', fontSize: 16, fontWeight: '700' },
});
