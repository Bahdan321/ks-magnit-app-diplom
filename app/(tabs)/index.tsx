import { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  Image,
  ScrollView,
  RefreshControl,
  ActivityIndicator,
} from 'react-native';
import useNetwork from '@/hooks/useNetwork';
import CachedImage from '@/components/CachedImage';
import imageCache from '@/lib/imageCache';
import { router } from 'expo-router';
import { Plus } from 'lucide-react-native';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';
import { Category, Product } from '@/types/database';
import { Toast } from '@/components/Toast';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export default function CatalogScreen() {
  const { user } = useAuth();
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [toastVisible, setToastVisible] = useState(false);
  const [toastMessage, setToastMessage] = useState('');

  const fetchData = useCallback(async () => {
    const [catRes, prodRes] = await Promise.all([
      supabase.from('categories').select('*').order('name'),
      supabase.from('products').select('*').order('name'),
    ]);
    if (catRes.data) setCategories(catRes.data);
    if (prodRes.data) setProducts(prodRes.data);
    // prefetch images when online
    try {
      const urls = (prodRes.data ?? []).map((p: Product) => p.image_url).filter(Boolean);
      await imageCache.prefetchImages(urls);
    } catch (e) { }
    setLoading(false);
    setRefreshing(false);
  }, []);

  useEffect(() => { fetchData(); }, [fetchData]);

  const insets = useSafeAreaInsets();
  const isConnected = useNetwork();

  const onRefresh = () => {
    setRefreshing(true);
    fetchData();
  };

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setToastVisible(true);
  };

  const addToCart = async (product: Product) => {
    if (!user) return;
    await supabase
      .from('cart_items')
      .upsert({ user_id: user.id, product_id: product.id, quantity: 1 }, { onConflict: 'user_id,product_id' });
    showToast(`${product.name} добавлен в корзину`);
  };
  const filteredProducts = selectedCategory
    ? products.filter((p) => p.category_id === selectedCategory)
    : products;

  const renderProduct = ({ item }: { item: Product }) => (
    <TouchableOpacity style={styles.card} onPress={() => router.push(`/product/${item.id}`)}>
      <CachedImage uri={item.image_url} style={styles.cardImage} fallbackStyle={{ backgroundColor: '#fff' }} resizeMode="cover" />
      <View style={styles.cardBody}>
        <Text style={styles.cardName} numberOfLines={2}>{item.name}</Text>
        <View style={styles.cardPriceRow}>
          <Text style={styles.cardPrice}>{item.price.toFixed(0)} ₽</Text>
          <TouchableOpacity
            style={styles.addBtn}
            onPress={(e) => { e.stopPropagation(); addToCart(item); }}
          >
            <Plus color="#fff" size={16} />
          </TouchableOpacity>
        </View>
      </View>
    </TouchableOpacity>
  );

  if (loading) {
    return (
      <View style={styles.loader}>
        <ActivityIndicator size="large" color="#D32F2F" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={[styles.header, { paddingTop: insets.top + 12 }]}>
        <Text style={styles.headerTitle}>Магнит</Text>
        <Text style={styles.headerSub}>Каталог товаров</Text>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.catScroll}
        contentContainerStyle={styles.catContent}
      >
        <TouchableOpacity
          style={[styles.catChip, !selectedCategory && styles.catChipActive]}
          onPress={() => setSelectedCategory(null)}
        >
          <Text style={[styles.catChipText, !selectedCategory && styles.catChipTextActive]}>Все</Text>
        </TouchableOpacity>
        {categories.map((cat) => (
          <TouchableOpacity
            key={cat.id}
            style={[styles.catChip, selectedCategory === cat.id && styles.catChipActive]}
            onPress={() => setSelectedCategory(cat.id)}
          >
            <Text style={[styles.catChipText, selectedCategory === cat.id && styles.catChipTextActive]}>
              {cat.name}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {!isConnected ? (
        <View style={styles.offlinePlaceholderWrap}>
          <Text style={styles.offlineIcon}>📡</Text>
          <Text style={styles.offlineTitle}>Нет подключения к интернету</Text>
          <Text style={styles.offlineSub}>Каталог недоступен в оффлайн-режиме</Text>
        </View>
      ) : (
        <FlatList
          data={filteredProducts}
          renderItem={renderProduct}
          keyExtractor={(item) => item.id}
          numColumns={2}
          columnWrapperStyle={styles.row}
          contentContainerStyle={[styles.list, { paddingBottom: 24 + insets.bottom }]}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#D32F2F" />}
          ListEmptyComponent={
            <Text style={styles.empty}>Товары не найдены</Text>
          }
        />
      )}

      <Toast
        visible={toastVisible}
        message={toastMessage}
        onHide={() => setToastVisible(false)}
      />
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
  },
  headerTitle: { fontSize: 24, fontWeight: '800', color: '#fff', letterSpacing: 0.5 },
  headerSub: { fontSize: 13, color: 'rgba(255,255,255,0.8)', marginTop: 2 },
  catScroll: { backgroundColor: '#fff', flexGrow: 0 },
  catContent: { paddingHorizontal: 16, paddingVertical: 12 },
  catChip: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#f5f5f5',
    borderWidth: 1.5,
    borderColor: '#e0e0e0',
    marginRight: 8,
    minHeight: 36,
    justifyContent: 'center',
    alignItems: 'center',
  },
  catChipActive: { backgroundColor: '#D32F2F', borderColor: '#D32F2F' },
  catChipText: { fontSize: 13, fontWeight: '600', color: '#555' },
  catChipTextActive: { color: '#fff' },
  list: { paddingHorizontal: 12, paddingTop: 12, paddingBottom: 24 },
  row: { gap: 12, marginBottom: 12 },
  card: {
    flex: 1,
    backgroundColor: '#fff',
    borderRadius: 16,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 3,
  },
  cardImage: { width: '100%', height: 140 },
  cardBody: { padding: 10 },
  cardName: { fontSize: 13, fontWeight: '600', color: '#1a1a1a', lineHeight: 18, marginBottom: 6 },
  cardPriceRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  cardPrice: { fontSize: 16, fontWeight: '800', color: '#D32F2F' },
  addBtn: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: '#D32F2F',
    justifyContent: 'center',
    alignItems: 'center',
  },
  empty: { textAlign: 'center', color: '#999', fontSize: 15, marginTop: 48 },
  offlinePlaceholderWrap: { padding: 40, alignItems: 'center', justifyContent: 'center' },
  offlineIcon: { fontSize: 40, marginBottom: 12 },
  offlineTitle: { fontSize: 16, fontWeight: '700', color: '#333' },
  offlineSub: { fontSize: 13, color: '#777', marginTop: 6, textAlign: 'center' },
});
