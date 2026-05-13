import { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  TextInput,
  FlatList,
  ActivityIndicator,
  Keyboard,
} from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { MapPin, Plus, Trash2, Check, Search, Crosshair, Navigation } from 'lucide-react-native';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';
import { Address } from '@/types/database';
import { WebMap } from '@/components/WebMap';
import { searchAddress, reverseGeocode, GeocodingResult } from '@/lib/geocoding';

const DEFAULT_CENTER = { latitude: 55.7558, longitude: 37.6173 }; // Moscow

export default function AddressScreen() {
  const { user } = useAuth();
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<GeocodingResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [showSearch, setShowSearch] = useState(false);
  const [mapCenter, setMapCenter] = useState(DEFAULT_CENTER);
  const [mapMarkers, setMapMarkers] = useState<any[]>([]);
  const [selectedLocation, setSelectedLocation] = useState<GeocodingResult | null>(null);
  const [saving, setSaving] = useState(false);

  const fetchAddresses = useCallback(async () => {
    if (!user) return;
    const { data } = await supabase
      .from('addresses')
      .select('*')
      .eq('user_id', user.id)
      .order('is_default', { ascending: false });
    if (data) {
      setAddresses(data);
      const markers = data
        .filter((a: Address) => a.city || a.address)
        .map((a: Address) => ({
          id: a.id,
          latitude: DEFAULT_CENTER.latitude,
          longitude: DEFAULT_CENTER.longitude,
          title: `${a.city}, ${a.address}`,
        }));
      setMapMarkers(markers);
    }
    setLoading(false);
  }, [user]);

  useFocusEffect(
    useCallback(() => {
      fetchAddresses();
    }, [fetchAddresses])
  );

  const handleSearch = async () => {
    if (!searchQuery.trim()) return;
    setSearching(true);
    Keyboard.dismiss();
    const results = await searchAddress(searchQuery);
    setSearchResults(results);
    setSearching(false);
  };

  const selectSearchResult = (result: GeocodingResult) => {
    setSelectedLocation(result);
    setMapCenter({ latitude: result.latitude, longitude: result.longitude });
    setMapMarkers([{ id: 'selected', latitude: result.latitude, longitude: result.longitude, title: result.displayName }]);
    setShowSearch(false);
    setSearchQuery('');
    setSearchResults([]);
  };

  const handleMapClick = async (lat: number, lng: number) => {
    setMapCenter({ latitude: lat, longitude: lng });
    setMapMarkers([{ id: 'clicked', latitude: lat, longitude: lng, title: 'Выбранная точка' }]);
    const result = await reverseGeocode(lat, lng);
    if (result) {
      setSelectedLocation(result);
    }
  };

  const saveAddress = async () => {
    if (!selectedLocation || !user) return;
    setSaving(true);
    const isFirst = addresses.length === 0;
    const { data } = await supabase
      .from('addresses')
      .insert({
        user_id: user.id,
        city: selectedLocation.city,
        address: selectedLocation.address,
        is_default: isFirst,
      })
      .select()
      .maybeSingle();
    if (data) {
      setAddresses((prev) => [data, ...prev]);
    }
    setSelectedLocation(null);
    setMapMarkers([]);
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

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Адреса</Text>
        <Text style={styles.headerSub}>Управление адресами доставки</Text>
      </View>

      {/* Search bar */}
      <View style={styles.searchBar}>
        <View style={styles.searchInputWrap}>
          <Search color="#999" size={18} />
          <TextInput
            style={styles.searchInput}
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder="Поиск адреса..."
            placeholderTextColor="#aaa"
            returnKeyType="search"
            onSubmitEditing={handleSearch}
            onFocus={() => setShowSearch(true)}
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity onPress={() => { setSearchQuery(''); setSearchResults([]); setShowSearch(false); }}>
              <Crosshair color="#999" size={16} />
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* Search results dropdown */}
      {showSearch && (searchResults.length > 0 || searching) && (
        <View style={styles.searchDropdown}>
          {searching ? (
            <View style={styles.searchingRow}>
              <ActivityIndicator size="small" color="#D32F2F" />
              <Text style={styles.searchingText}>Поиск...</Text>
            </View>
          ) : (
            <FlatList
              data={searchResults}
              keyExtractor={(item) => item.id}
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={styles.searchResult}
                  onPress={() => selectSearchResult(item)}
                >
                  <MapPin color="#D32F2F" size={18} />
                  <View style={styles.searchResultInfo}>
                    <Text style={styles.searchResultCity}>{item.city}</Text>
                    <Text style={styles.searchResultAddress} numberOfLines={1}>{item.address}</Text>
                  </View>
                </TouchableOpacity>
              )}
            />
          )}
        </View>
      )}

      {/* Map */}
      <View style={styles.mapContainer}>
        <WebMap
          latitude={mapCenter.latitude}
          longitude={mapCenter.longitude}
          zoom={13}
          markers={mapMarkers}
          onMapClick={handleMapClick}
          style={styles.map}
        />
        <View style={styles.mapHint}>
          <Navigation color="#fff" size={14} />
          <Text style={styles.mapHintText}>Нажмите на карту для выбора адреса</Text>
        </View>
      </View>

      {/* Selected location card */}
      {selectedLocation && (
        <View style={styles.selectedCard}>
          <View style={styles.selectedLeft}>
            <View style={styles.selectedIcon}>
              <MapPin color="#fff" size={18} />
            </View>
            <View style={styles.selectedInfo}>
              <Text style={styles.selectedCity}>{selectedLocation.city}</Text>
              <Text style={styles.selectedAddress} numberOfLines={1}>{selectedLocation.address}</Text>
            </View>
          </View>
          <TouchableOpacity
            style={[styles.saveBtn, saving && styles.saveBtnDisabled]}
            onPress={saveAddress}
            disabled={saving}
          >
            <Plus color="#fff" size={18} />
            <Text style={styles.saveBtnText}>{saving ? 'Сохранение...' : 'Сохранить'}</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Saved addresses */}
      <View style={[styles.addressesSection, { flex: 1 }]}>
        <Text style={styles.addressesTitle}>Сохранённые адреса</Text>
        {loading ? (
          <ActivityIndicator size="small" color="#D32F2F" style={{ marginTop: 16 }} />
        ) : addresses.length === 0 ? (
          <View style={styles.emptyAddresses}>
            <MapPin color="#ddd" size={32} />
            <Text style={styles.emptyText}>Нет сохранённых адресов</Text>
            <Text style={styles.emptySub}>Найдите адрес на карте или через поиск</Text>
          </View>
        ) : (
          <FlatList
            data={addresses}
            keyExtractor={(item) => item.id}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ paddingBottom: 20, gap: 10 }}
            renderItem={({ item: addr }) => (
              <View style={[styles.addressCard, addr.is_default && styles.addressCardDefault]}>
                <View style={styles.addressLeft}>
                  <View style={[styles.addrIcon, addr.is_default && styles.addrIconDefault]}>
                    <MapPin color={addr.is_default ? '#fff' : '#D32F2F'} size={16} />
                  </View>
                  <View style={styles.addressInfo}>
                    <Text style={styles.addressCity}>{addr.city}</Text>
                    <Text style={styles.addressText}>{addr.address}</Text>
                    {addr.is_default && <Text style={styles.defaultLabel}>Основной</Text>}
                  </View>
                </View>
                <View style={styles.addressActions}>
                  {!addr.is_default && (
                    <TouchableOpacity onPress={() => setDefault(addr.id)} style={styles.actionBtn}>
                      <Check color="#4CAF50" size={16} />
                    </TouchableOpacity>
                  )}
                  <TouchableOpacity onPress={() => removeAddress(addr.id)} style={styles.actionBtn}>
                    <Trash2 color="#bbb" size={16} />
                  </TouchableOpacity>
                </View>
              </View>
            )}
          />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f5f5f5' },
  header: {
    backgroundColor: '#D32F2F',
    paddingTop: 56,
    paddingBottom: 16,
    paddingHorizontal: 20,
  },
  headerTitle: { fontSize: 24, fontWeight: '800', color: '#fff' },
  headerSub: { fontSize: 13, color: 'rgba(255,255,255,0.8)', marginTop: 2 },
  searchBar: {
    backgroundColor: '#fff',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  searchInputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#f5f5f5',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 4,
    borderWidth: 1.5,
    borderColor: '#e8e8e8',
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    color: '#1a1a1a',
    paddingVertical: 8,
  },
  searchDropdown: {
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
    maxHeight: 220,
    overflow: 'hidden',
  },
  searchingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 16,
  },
  searchingText: { fontSize: 14, color: '#999' },
  searchResult: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f5f5f5',
  },
  searchResultInfo: { flex: 1 },
  searchResultCity: { fontSize: 14, fontWeight: '700', color: '#1a1a1a' },
  searchResultAddress: { fontSize: 12, color: '#666', marginTop: 2 },
  mapContainer: {
    height: 260,
    position: 'relative',
  },
  map: { width: '100%', height: '100%' },
  mapHint: {
    position: 'absolute',
    bottom: 12,
    left: 12,
    backgroundColor: 'rgba(0,0,0,0.7)',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  mapHintText: { color: '#fff', fontSize: 11, fontWeight: '600' },
  selectedCard: {
    backgroundColor: '#fff',
    marginHorizontal: 16,
    marginTop: -20,
    borderRadius: 16,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 6,
  },
  selectedLeft: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 },
  selectedIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#D32F2F',
    justifyContent: 'center',
    alignItems: 'center',
  },
  selectedInfo: { flex: 1 },
  selectedCity: { fontSize: 14, fontWeight: '700', color: '#1a1a1a' },
  selectedAddress: { fontSize: 12, color: '#666', marginTop: 2 },
  saveBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#D32F2F',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  saveBtnDisabled: { opacity: 0.7 },
  saveBtnText: { color: '#fff', fontSize: 13, fontWeight: '700' },
  addressesSection: {
    padding: 16,
    gap: 10,
  },
  addressesTitle: { fontSize: 16, fontWeight: '700', color: '#1a1a1a', marginBottom: 4 },
  emptyAddresses: {
    alignItems: 'center',
    gap: 8,
    paddingVertical: 24,
  },
  emptyText: { fontSize: 15, fontWeight: '600', color: '#333' },
  emptySub: { fontSize: 13, color: '#999', textAlign: 'center' },
  addressCard: {
    backgroundColor: '#fff',
    borderRadius: 14,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1.5,
    borderColor: 'transparent',
  },
  addressCardDefault: { borderColor: '#D32F2F' },
  addressLeft: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 },
  addrIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#FFF5F5',
    justifyContent: 'center',
    alignItems: 'center',
  },
  addrIconDefault: { backgroundColor: '#D32F2F' },
  addressInfo: { flex: 1 },
  addressCity: { fontSize: 14, fontWeight: '700', color: '#1a1a1a' },
  addressText: { fontSize: 12, color: '#666', marginTop: 2 },
  defaultLabel: { fontSize: 11, color: '#D32F2F', fontWeight: '600', marginTop: 2 },
  addressActions: { flexDirection: 'row', gap: 6 },
  actionBtn: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: '#f5f5f5',
    justifyContent: 'center',
    alignItems: 'center',
  },
});
