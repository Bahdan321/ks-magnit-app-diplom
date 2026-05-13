import { useState, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Platform,
} from 'react-native';
import { router } from 'expo-router';
import { User, Bell, CreditCard as Edit3, ShoppingBag, MapPin, LogOut, Copy, ChevronRight, Check, Star } from 'lucide-react-native';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';
import { useMMKVBoolean } from 'react-native-mmkv';
import { storage } from '@/lib/storage';
import * as Notifications from 'expo-notifications';

export default function ProfileScreen() {
  const { user, profile } = useAuth();
  const [notificationsOn = false, setNotificationsOn] = useMMKVBoolean('notifications_enabled', storage);
  const [copied, setCopied] = useState(false);
  const [points, setPoints] = useState(0);

  useEffect(() => {
    const fetchPoints = async () => {
      if (!user) return;
      const { data } = await supabase
        .from('orders')
        .select('points_earned')
        .eq('user_id', user.id);
      if (data) {
        setPoints(data.reduce((sum, o) => sum + o.points_earned, 0));
      }
    };
    fetchPoints();
  }, [user]);

  const handleLogout = async () => {
    await supabase.auth.signOut();
    router.replace('/(auth)/login');
  };

  const toggleNotifications = async () => {
    if (!notificationsOn) {
      const { status: existingStatus } = await Notifications.getPermissionsAsync();
      let finalStatus = existingStatus;
      if (existingStatus !== 'granted') {
        const { status } = await Notifications.requestPermissionsAsync();
        finalStatus = status;
      }
      if (finalStatus !== 'granted') {
        alert('Для работы уведомлений необходимо выдать разрешение в настройках');
        return;
      }
    }
    setNotificationsOn(!notificationsOn);
  };

  const copyId = () => {
    if (!user) return;
    if (Platform.OS === 'web' && navigator.clipboard) {
      navigator.clipboard.writeText(user.id);
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const shortId = user?.id?.slice(0, 8).toUpperCase() ?? '';

  return (
    <View style={styles.container}>
      <ScrollView showsVerticalScrollIndicator={false}>
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.avatarWrap}>
            <User color="#fff" size={40} />
          </View>
          <Text style={styles.fullName}>
            {profile?.name ?? ''} {profile?.last_name ?? ''}
          </Text>
          <Text style={styles.login}>@{profile?.login ?? ''}</Text>
          <Text style={styles.email}>{profile?.email ?? user?.email ?? ''}</Text>
        </View>

        {/* ID card */}
        <View style={styles.idCard}>
          <View style={styles.idRow}>
            <Text style={styles.idLabel}>Ваш ID</Text>
            <TouchableOpacity style={styles.copyBtn} onPress={copyId}>
              {copied ? <Check color="#4CAF50" size={16} /> : <Copy color="#D32F2F" size={16} />}
              <Text style={[styles.copyText, copied && styles.copiedText]}>
                {copied ? 'Скопировано' : shortId}
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Points card */}
        <View style={styles.pointsCard}>
          <View style={styles.pointsLeft}>
            <View style={styles.pointsIconWrap}>
              <Star color="#FF9800" size={20} />
            </View>
            <View>
              <Text style={styles.pointsLabel}>Баллы</Text>
              <Text style={styles.pointsValue}>{points} баллов</Text>
            </View>
          </View>
        </View>

        {/* Actions */}
        <View style={styles.actionsSection}>
          {/* Notifications toggle */}
          <TouchableOpacity
            style={styles.actionRow}
            onPress={toggleNotifications}
          >
            <View style={[styles.actionIcon, { backgroundColor: '#FFF3E0' }]}>
              <Bell color="#FF9800" size={20} />
            </View>
            <Text style={styles.actionLabel}>Уведомления</Text>
            <View style={[styles.toggle, notificationsOn && styles.toggleOn]}>
              <View style={[styles.toggleThumb, notificationsOn && styles.toggleThumbOn]} />
            </View>
          </TouchableOpacity>

          <View style={styles.divider} />

          <TouchableOpacity style={styles.actionRow} onPress={() => router.push('/profile/edit')}>
            <View style={[styles.actionIcon, { backgroundColor: '#E3F2FD' }]}>
              <Edit3 color="#2196F3" size={20} />
            </View>
            <Text style={styles.actionLabel}>Редактировать профиль</Text>
            <ChevronRight color="#ccc" size={20} />
          </TouchableOpacity>

          <View style={styles.divider} />

          <TouchableOpacity style={styles.actionRow} onPress={() => router.push('/profile/orders')}>
            <View style={[styles.actionIcon, { backgroundColor: '#F3E5F5' }]}>
              <ShoppingBag color="#9C27B0" size={20} />
            </View>
            <Text style={styles.actionLabel}>История покупок</Text>
            <ChevronRight color="#ccc" size={20} />
          </TouchableOpacity>

          <View style={styles.divider} />

          <TouchableOpacity style={styles.actionRow} onPress={() => router.push('/profile/addresses')}>
            <View style={[styles.actionIcon, { backgroundColor: '#E8F5E9' }]}>
              <MapPin color="#4CAF50" size={20} />
            </View>
            <Text style={styles.actionLabel}>Мои адреса</Text>
            <ChevronRight color="#ccc" size={20} />
          </TouchableOpacity>
        </View>

        {/* Logout */}
        <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout}>
          <LogOut color="#D32F2F" size={20} />
          <Text style={styles.logoutText}>Выйти из аккаунта</Text>
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f5f5f5' },
  header: {
    backgroundColor: '#D32F2F',
    paddingTop: 56,
    paddingBottom: 32,
    alignItems: 'center',
    gap: 6,
  },
  avatarWrap: {
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: 'rgba(255,255,255,0.25)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
    borderWidth: 3,
    borderColor: 'rgba(255,255,255,0.5)',
  },
  fullName: { fontSize: 22, fontWeight: '800', color: '#fff' },
  login: { fontSize: 14, color: 'rgba(255,255,255,0.8)' },
  email: { fontSize: 13, color: 'rgba(255,255,255,0.7)' },
  idCard: {
    backgroundColor: '#fff',
    marginHorizontal: 16,
    marginTop: -16,
    borderRadius: 16,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 4,
  },
  idRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  idLabel: { fontSize: 13, color: '#999', fontWeight: '600' },
  copyBtn: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  copyText: { fontSize: 13, fontWeight: '700', color: '#D32F2F', letterSpacing: 1 },
  copiedText: { color: '#4CAF50' },
  pointsCard: {
    backgroundColor: '#fff',
    marginHorizontal: 16,
    marginTop: 12,
    borderRadius: 16,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  pointsLeft: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  pointsIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#FFF3E0',
    justifyContent: 'center',
    alignItems: 'center',
  },
  pointsLabel: { fontSize: 12, color: '#999', fontWeight: '600' },
  pointsValue: { fontSize: 18, fontWeight: '800', color: '#FF9800', marginTop: 2 },
  actionsSection: {
    backgroundColor: '#fff',
    borderRadius: 16,
    marginHorizontal: 16,
    marginTop: 16,
    paddingVertical: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 14,
  },
  actionIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  actionLabel: { flex: 1, fontSize: 15, fontWeight: '600', color: '#1a1a1a' },
  toggle: {
    width: 44,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#e0e0e0',
    justifyContent: 'center',
    padding: 2,
  },
  toggleOn: { backgroundColor: '#D32F2F' },
  toggleThumb: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#fff',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.2,
    shadowRadius: 2,
    elevation: 2,
  },
  toggleThumbOn: { transform: [{ translateX: 20 }] },
  divider: { height: 1, backgroundColor: '#f5f5f5', marginHorizontal: 16 },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    margin: 16,
    marginTop: 16,
    paddingVertical: 16,
    backgroundColor: '#fff',
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: '#FFCDD2',
  },
  logoutText: { fontSize: 15, fontWeight: '700', color: '#D32F2F' },
});
