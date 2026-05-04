import { useEffect, useRef, useCallback } from 'react';
import { View, StyleSheet, Platform, Text } from 'react-native';

type MapMarker = {
  id: string;
  latitude: number;
  longitude: number;
  title?: string;
};

type WebMapProps = {
  latitude: number;
  longitude: number;
  zoom?: number;
  markers?: MapMarker[];
  onMapClick?: (lat: number, lng: number) => void;
  style?: any;
};

export function WebMap({ latitude, longitude, zoom = 13, markers = [], onMapClick, style }: WebMapProps) {
  const containerRef = useRef<any>(null);
  const mapRef = useRef<any>(null);
  const markerLayerRef = useRef<any>(null);
  useEffect(() => {
    if (Platform.OS !== 'web' || !containerRef.current) return;

    let destroyed = false;

    const init = async () => {
      const L = (await import('leaflet')).default;
      await import('leaflet/dist/leaflet.css');

      if (destroyed || !containerRef.current) return;

      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }

      const map = L.map(containerRef.current, {
        zoomControl: true,
        attributionControl: true,
      }).setView([latitude, longitude], zoom);

      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
        maxZoom: 19,
      }).addTo(map);

      const markerLayer = L.layerGroup().addTo(map);
      markerLayerRef.current = markerLayer;

      if (onMapClick) {
        map.on('click', (e: any) => {
          onMapClick(e.latlng.lat, e.latlng.lng);
        });
      }

      mapRef.current = map;

      setTimeout(() => map.invalidateSize(), 100);
    };

    init();

    return () => {
      destroyed = true;
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
    };
  }, [latitude, longitude, zoom, onMapClick]);

  useEffect(() => {
    if (!mapRef.current || !markerLayerRef.current) return;
    const updateMarkers = async () => {
      const L = (await import('leaflet')).default;
      markerLayerRef.current.clearLayers();
      markers.forEach((m) => {
        L.marker([m.latitude, m.longitude])
          .bindPopup(m.title ?? '')
          .addTo(markerLayerRef.current);
      });
    };
    updateMarkers();
  }, [markers]);

  useEffect(() => {
    if (!mapRef.current) return;
    mapRef.current.setView([latitude, longitude], zoom);
  }, [latitude, longitude, zoom]);

  if (Platform.OS === 'web') {
    return (
      <View style={[styles.container, style]}>
        <div ref={containerRef} style={{ width: '100%', height: '100%' }} />
      </View>
    );
  }

  // Native fallback: simple placeholder to avoid rendering web-only <div>
  return (
    <View style={[styles.nativeContainer, style]}>
      <Text style={{ color: '#999' }}>Карта недоступна в нативной сборке.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { overflow: 'hidden' },
  nativeContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#f5f5f5' },
  nativePlaceholder: { color: '#999' },
});
