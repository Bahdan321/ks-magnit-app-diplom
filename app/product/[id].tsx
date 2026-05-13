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
import { ArrowLeft, ShoppingCart, Plus, Minus } from 'lucide-react-native';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';
import { Product, CartItem } from '@/types/database';

export default function ProductDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth();
  const [product, setProduct] = useState<Product | null>(null);
  const [cartItem, setCartItem] = useState<CartItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [cartLoading, setCartLoading] = useState(false);

  useEffect(() => {
    const fetchProduct = async () => {
      const [prodRes, cartRes] = await Promise.all([
        supabase.from('products').select('*').eq('id', id).maybeSingle(),
        user
          ? supabase.from('cart_items').select('*').eq('user_id', user.id).eq('product_id', id).maybeSingle()
          : Promise.resolve({ data: null }),
      ]);
      if (prodRes.data) setProduct(prodRes.data);
      if (cartRes.data) setCartItem(cartRes.data);
      setLoading(false);
    };
    fetchProduct();
  }, [id, user]);

  const addToCart = async () => {
    if (!user || !product) return;
    setCartLoading(true);
    const { data } = await supabase
      .from('cart_items')
      .insert({ user_id: user.id, product_id: product.id, quantity: 1 })
      .select()
      .maybeSingle();
    if (data) setCartItem(data);
    setCartLoading(false);
  };

  const updateQty = async (delta: number) => {
    if (!cartItem) return;
    const newQty = cartItem.quantity + delta;
    setCartLoading(true);
    if (newQty <= 0) {
      await supabase.from('cart_items').delete().eq('id', cartItem.id);
      setCartItem(null);
    } else {
      const { data } = await supabase
        .from('cart_items')
        .update({ quantity: newQty })
        .eq('id', cartItem.id)
        .select()
        .maybeSingle();
      if (data) setCartItem(data);
    }
    setCartLoading(false);
  };

  if (loading) {
    return (
      <View style={styles.loader}>
        <ActivityIndicator size="large" color="#D32F2F" />
      </View>
    );
  }

  if (!product) {
    return (
      <View style={styles.loader}>
        <Text style={styles.notFound}>Товар не найден</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <ScrollView showsVerticalScrollIndicator={false}>
        <View style={styles.imageContainer}>
          <Image source={{ uri: product.image_url }} style={styles.image} contentFit="cover" />
          <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
            <ArrowLeft color="#1a1a1a" size={22} />
          </TouchableOpacity>
        </View>

        <View style={styles.content}>
          <Text style={styles.name}>{product.name}</Text>
          <Text style={styles.price}>{product.price.toFixed(0)} ₽</Text>

          <View style={styles.divider} />

          <Text style={styles.descLabel}>Описание</Text>
          <Text style={styles.description}>{product.description}</Text>
        </View>
      </ScrollView>

      <View style={styles.footer}>
        {cartItem ? (
          <View style={styles.qtyRow}>
            <TouchableOpacity
              style={styles.qtyBtn}
              onPress={() => updateQty(-1)}
              disabled={cartLoading}
            >
              <Minus color="#D32F2F" size={20} />
            </TouchableOpacity>
            <Text style={styles.qtyText}>{cartItem.quantity}</Text>
            <TouchableOpacity
              style={styles.qtyBtn}
              onPress={() => updateQty(1)}
              disabled={cartLoading}
            >
              <Plus color="#D32F2F" size={20} />
            </TouchableOpacity>
            <TouchableOpacity style={styles.goCartBtn} onPress={() => router.push('/(tabs)/cart')}>
              <ShoppingCart color="#fff" size={18} />
              <Text style={styles.goCartText}>В корзине</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <TouchableOpacity
            style={[styles.addBtn, cartLoading && styles.addBtnDisabled]}
            onPress={addToCart}
            disabled={cartLoading}
          >
            <ShoppingCart color="#fff" size={20} />
            <Text style={styles.addBtnText}>{cartLoading ? 'Добавляем...' : 'Добавить в корзину'}</Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff' },
  loader: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#fff' },
  notFound: { fontSize: 16, color: '#666' },
  imageContainer: { position: 'relative' },
  image: { width: '100%', height: 300 },
  backBtn: {
    position: 'absolute',
    top: 48,
    left: 16,
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.9)',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  content: { padding: 20 },
  name: { fontSize: 22, fontWeight: '800', color: '#1a1a1a', lineHeight: 28 },
  price: { fontSize: 28, fontWeight: '800', color: '#D32F2F', marginTop: 8 },
  divider: { height: 1, backgroundColor: '#f0f0f0', marginVertical: 16 },
  descLabel: { fontSize: 14, fontWeight: '700', color: '#333', marginBottom: 8 },
  description: { fontSize: 14, color: '#555', lineHeight: 22 },
  footer: {
    padding: 16,
    paddingBottom: 24,
    backgroundColor: '#fff',
    borderTopWidth: 1,
    borderTopColor: '#f0f0f0',
  },
  addBtn: {
    backgroundColor: '#D32F2F',
    borderRadius: 14,
    paddingVertical: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    shadowColor: '#D32F2F',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  addBtnDisabled: { opacity: 0.7 },
  addBtnText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  qtyRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  qtyBtn: {
    width: 48,
    height: 48,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#D32F2F',
    justifyContent: 'center',
    alignItems: 'center',
  },
  qtyText: { fontSize: 20, fontWeight: '800', color: '#1a1a1a', minWidth: 32, textAlign: 'center' },
  goCartBtn: {
    flex: 1,
    backgroundColor: '#D32F2F',
    borderRadius: 14,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  goCartText: { color: '#fff', fontSize: 15, fontWeight: '700' },
});
