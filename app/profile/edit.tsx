import { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { router } from 'expo-router';
import { ArrowLeft, Check } from 'lucide-react-native';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';

export default function EditProfileScreen() {
  const { profile, refreshProfile } = useAuth();
  const [name, setName] = useState(profile?.name ?? '');
  const [lastName, setLastName] = useState(profile?.last_name ?? '');
  const [login, setLogin] = useState(profile?.login ?? '');
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (profile) {
      setName(profile.name);
      setLastName(profile.last_name);
      setLogin(profile.login);
    }
  }, [profile]);

  const handleSave = async () => {
    if (!name || !lastName || !login) {
      setError('Заполните все поля');
      return;
    }
    setLoading(true);
    setError(null);
    const { error: err } = await supabase
      .from('users')
      .update({ name, last_name: lastName, login })
      .eq('id', profile?.id ?? '');
    setLoading(false);
    if (err) {
      setError('Ошибка сохранения');
    } else {
      await refreshProfile();
      setSuccess(true);
      setTimeout(() => { setSuccess(false); router.back(); }, 1200);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
            <ArrowLeft color="#fff" size={22} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Редактировать профиль</Text>
        </View>

        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          {error && <Text style={styles.error}>{error}</Text>}
          {success && (
            <View style={styles.successBanner}>
              <Check color="#4CAF50" size={16} />
              <Text style={styles.successText}>Сохранено!</Text>
            </View>
          )}

          <Text style={styles.label}>Имя</Text>
          <TextInput style={styles.input} value={name} onChangeText={setName} placeholder="Имя" placeholderTextColor="#aaa" />

          <Text style={styles.label}>Фамилия</Text>
          <TextInput style={styles.input} value={lastName} onChangeText={setLastName} placeholder="Фамилия" placeholderTextColor="#aaa" />

          <Text style={styles.label}>Логин</Text>
          <TextInput
            style={styles.input}
            value={login}
            onChangeText={setLogin}
            placeholder="Логин"
            placeholderTextColor="#aaa"
            autoCapitalize="none"
          />

          <TouchableOpacity
            style={[styles.saveBtn, loading && styles.saveBtnDisabled]}
            onPress={handleSave}
            disabled={loading}
          >
            <Text style={styles.saveBtnText}>{loading ? 'Сохранение...' : 'Сохранить'}</Text>
          </TouchableOpacity>
        </ScrollView>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f5f5f5' },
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
  scroll: { padding: 20 },
  label: { fontSize: 13, fontWeight: '600', color: '#333', marginBottom: 4, marginTop: 12 },
  input: {
    borderWidth: 1.5,
    borderColor: '#e0e0e0',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 15,
    color: '#1a1a1a',
    backgroundColor: '#fff',
  },
  error: {
    backgroundColor: '#FFEBEE',
    color: '#C62828',
    borderRadius: 10,
    padding: 12,
    fontSize: 13,
    marginBottom: 8,
  },
  successBanner: {
    backgroundColor: '#E8F5E9',
    borderRadius: 10,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  successText: { color: '#2E7D32', fontSize: 13, fontWeight: '600' },
  saveBtn: {
    backgroundColor: '#D32F2F',
    borderRadius: 14,
    paddingVertical: 16,
    alignItems: 'center',
    marginTop: 24,
  },
  saveBtnDisabled: { opacity: 0.7 },
  saveBtnText: { color: '#fff', fontSize: 16, fontWeight: '700' },
});
