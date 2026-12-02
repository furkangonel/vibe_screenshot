import type { EditorLayer, ScreenshotProject } from './types';

/** Clone editable containers while sharing immutable image strings. */
export function cloneLayer<T extends EditorLayer>(layer: T): T {
  if (layer.type === 'text')
    return {
      ...layer,
      localeOverrides: Object.fromEntries(
        Object.entries(layer.localeOverrides).map(([locale, style]) => [locale, { ...style }]),
      ),
    };
  if (layer.type === 'device')
    return {
      ...layer,
      localeScreens: { ...layer.localeScreens },
      ...(layer.crop ? { crop: { ...layer.crop } } : {}),
    };
  if (layer.type === 'image') return { ...layer, localeSources: { ...layer.localeSources } };
  return { ...layer };
}

export function cloneProject(original: ScreenshotProject): ScreenshotProject {
  return {
    ...original,
    locales: [...original.locales],
    copy: Object.fromEntries(Object.entries(original.copy).map(([key, values]) => [key, { ...values }])),
    ...(original.copyOrder ? { copyOrder: [...original.copyOrder] } : {}),
    documents: original.documents.map((document) => ({
      ...document,
      background: {
        ...document.background,
        ...(document.background.pageImages ? { pageImages: { ...document.background.pageImages } } : {}),
        ...(document.background.pageOverrides
          ? {
              pageOverrides: Object.fromEntries(
                Object.entries(document.background.pageOverrides).map(([page, style]) => [
                  page,
                  { ...style },
                ]),
              ),
            }
          : {}),
      },
      layers: document.layers.map(cloneLayer),
    })),
  };
}
