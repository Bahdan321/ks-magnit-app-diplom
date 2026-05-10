import * as FileSystem from 'expo-file-system';
import AsyncStorage from '@react-native-async-storage/async-storage';

const IMAGE_CACHE_KEY = 'image_cache_map_v1';

type ImageMap = Record<string, string>;

async function loadMap(): Promise<ImageMap> {
  const raw = await AsyncStorage.getItem(IMAGE_CACHE_KEY);
  return raw ? JSON.parse(raw) : {};
}

async function saveMap(map: ImageMap) {
  await AsyncStorage.setItem(IMAGE_CACHE_KEY, JSON.stringify(map));
}

function filenameForUrl(url: string) {
  // safe filename
  return encodeURIComponent(url).replace(/[%]/g, '') ;
}

export async function getCachedImage(uri: string): Promise<string | null> {
  try {
    const map = await loadMap();
    if (map[uri]) {
      const info = await FileSystem.getInfoAsync(map[uri]);
      if (info.exists) return map[uri];
      // missing file -> remove mapping
      delete map[uri];
      await saveMap(map);
    }

    // download to cache
    const filename = filenameForUrl(uri);
    const path = FileSystem.cacheDirectory + filename;
    const result = await FileSystem.downloadAsync(uri, path);
    if (result?.status === 200 || result?.status === 201 || result?.uri) {
      map[uri] = result.uri;
      await saveMap(map);
      return result.uri;
    }
    return null;
  } catch (e) {
    return null;
  }
}

export async function prefetchImages(uris: string[]) {
  await Promise.all(uris.map((u) => getCachedImage(u).catch(() => null)));
}

export default { getCachedImage, prefetchImages };
