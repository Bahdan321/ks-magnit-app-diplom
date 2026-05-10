import React, { useEffect, useState } from 'react';
import { Image, ImageProps, ActivityIndicator, View, StyleSheet } from 'react-native';
import { getCachedImage } from '@/lib/imageCache';

type Props = Omit<ImageProps, 'source'> & { uri?: string; fallbackStyle?: any };

export default function CachedImage({ uri, style, fallbackStyle, ...rest }: Props) {
  const [localUri, setLocalUri] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let mounted = true;
    if (!uri) return;
    setLoading(true);
    getCachedImage(uri)
      .then((u) => {
        if (!mounted) return;
        setLocalUri(u);
      })
      .finally(() => mounted && setLoading(false));
    return () => { mounted = false; };
  }, [uri]);

  if (loading) {
    return (
      <View style={[styles.loader, style, fallbackStyle]}>
        <ActivityIndicator color="#ddd" />
      </View>
    );
  }

  return (
    <Image
      source={localUri ? { uri: localUri } : uri ? { uri } : undefined}
      style={style}
      {...rest}
    />
  );
}

const styles = StyleSheet.create({
  loader: { justifyContent: 'center', alignItems: 'center', backgroundColor: '#fff' },
});
