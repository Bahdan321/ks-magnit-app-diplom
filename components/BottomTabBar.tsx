import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { router } from 'expo-router';
import { ShoppingBag, MapPin, ShoppingCart, User } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const tabs = [
  { key: 'index', title: 'Каталог', icon: ShoppingBag, href: '/(tabs)' },
  { key: 'address', title: 'Адреса', icon: MapPin, href: '/(tabs)/address' },
  { key: 'cart', title: 'Корзина', icon: ShoppingCart, href: '/(tabs)/cart' },
  { key: 'profile', title: 'Профиль', icon: User, href: '/(tabs)/profile' },
] as const;

type Props = {
  activeTab?: string;
};

export function BottomTabBar({ activeTab }: Props) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.container, { paddingBottom: 8 + insets.bottom, height: 64 + insets.bottom }]}> 
      {tabs.map((tab) => {
        const Icon = tab.icon;
        const isActive = activeTab === tab.key;
        return (
          <TouchableOpacity
            key={tab.key}
            style={styles.tab}
            onPress={() => router.replace(tab.href as typeof tab.href)}
          >
            <Icon color={isActive ? '#D32F2F' : '#999'} size={22} />
            <Text style={[styles.label, isActive && styles.labelActive]}>{tab.title}</Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    backgroundColor: '#fff',
    borderTopWidth: 1,
    borderTopColor: '#f0f0f0',
    height: 64,
    paddingBottom: 8,
    paddingTop: 8,
  },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 2 },
  label: { fontSize: 11, fontWeight: '600', color: '#999' },
  labelActive: { color: '#D32F2F' },
});
