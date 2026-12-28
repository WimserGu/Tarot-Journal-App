import { Image, type ImageResolvedAssetSource, type ImageSourcePropType } from 'react-native';
import { createArtworkPreloadCache, resolveArtworkPreloadUri } from './artworkPreloadCache';
import { defaultDeckThemeId, getCardBackSource, getCardFrontSource } from './tarotArtworkRegistry';

const artworkPreloadCache = createArtworkPreloadCache((uri) => Image.prefetch(uri));

const imageApi: {
  resolveAssetSource?: (source: ImageSourcePropType) => ImageResolvedAssetSource;
} = Image;

const resolveAssetSource =
  typeof imageApi.resolveAssetSource === 'function' ? imageApi.resolveAssetSource : undefined;

export function preloadTarotCardFront(
  tarotCardId: number,
  deckThemeId = defaultDeckThemeId,
): Promise<boolean> {
  const source = getCardFrontSource(deckThemeId, tarotCardId);
  const uri = resolveArtworkPreloadUri(source, resolveAssetSource);
  if (!uri) return Promise.resolve(false);

  return artworkPreloadCache.preload(`${deckThemeId}:${tarotCardId}`, uri);
}

export function preloadTarotCardBack(deckThemeId = defaultDeckThemeId): Promise<boolean> {
  const source = getCardBackSource(deckThemeId);
  const uri = resolveArtworkPreloadUri(source, resolveAssetSource);
  if (!uri) return Promise.resolve(false);

  return artworkPreloadCache.preload(`${deckThemeId}:back`, uri);
}
