import type { Background, LayoutDocument } from './types';

export type PageBackground = Omit<Background, 'pageImages' | 'pageOverrides'>;

/** Resolve legacy image overrides and complete page styles through one boundary. */
export function pageBackground(background: Background, page: number): PageBackground {
  const { pageImages, pageOverrides, ...base } = background;
  const override = pageOverrides?.[String(page)];
  const legacyImage = pageImages?.[String(page)];
  return { ...base, ...(legacyImage ? { imageSrc: legacyImage } : {}), ...override };
}

export function changeBackground(
  document: LayoutDocument,
  page: number | null,
  patch: Partial<PageBackground>,
): LayoutDocument {
  if (page === null) return { ...document, background: { ...document.background, ...patch } };
  const key = String(page);
  return {
    ...document,
    background: {
      ...document.background,
      pageOverrides: {
        ...document.background.pageOverrides,
        [key]: { ...pageBackground(document.background, page), ...patch },
      },
    },
  };
}

export function resetPageBackground(document: LayoutDocument, page: number): LayoutDocument {
  const pageOverrides = { ...document.background.pageOverrides },
    pageImages = { ...document.background.pageImages };
  delete pageOverrides[String(page)];
  delete pageImages[String(page)];
  return { ...document, background: { ...document.background, pageOverrides, pageImages } };
}
