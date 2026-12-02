import { beforeEach, expect, it, vi } from 'vitest';
import { IDBFactory } from 'fake-indexeddb';
import { createDefaultProject } from '../src/defaultProject';
import { deleteEntry, loadLibrary, saveEntry } from '../src/storage';
beforeEach(() => {
  vi.stubGlobal('indexedDB', new IDBFactory());
});
it('keeps independent projects and embedded image data across database connections', async () => {
  const a = { id: 'a', project: createDefaultProject(), persisted: true };
  a.project.notes = 'Launch notes';
  a.project.documents[0].background.imageSrc = 'data:image/png;base64,aGVsbG8=';
  const b = { id: 'b', project: { ...createDefaultProject(), name: 'Second app' }, persisted: true };
  await saveEntry(a);
  await saveEntry(b);
  const saved = await loadLibrary();
  expect(saved).toEqual([a, b]);
  await deleteEntry('a');
  expect(await loadLibrary()).toEqual([b]);
});
it('serializes pending writes before deletion', async () => {
  const entry = { id: 'a', project: createDefaultProject(), persisted: true };
  await Promise.all([
    saveEntry(entry),
    saveEntry({ ...entry, project: { ...entry.project, name: 'Edited' } }),
    deleteEntry('a'),
  ]);
  expect(await loadLibrary()).toEqual([]);
});
it('migrates a previous single-project database exactly once', async () => {
  const project = createDefaultProject();
  await new Promise<void>((resolve, reject) => {
    const request = indexedDB.open('vibe-screenshots-db', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('projects');
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const db = request.result;
      const tx = db.transaction('projects', 'readwrite');
      tx.objectStore('projects').put(project, 'current-project');
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
    };
  });
  const first = await loadLibrary();
  const second = await loadLibrary();
  expect(first).toHaveLength(1);
  expect(first[0].project).toEqual(project);
  expect(first[0].persisted).toBe(true);
  expect(second).toEqual(first);
});

it('stores repeated image bytes once while keeping projects portable after loading', async () => {
  const project = createDefaultProject();
  const image = 'data:image/png;base64,YQ==';
  for (const document of project.documents)
    document.background = {
      ...document.background,
      type: 'image',
      imageSrc: image,
      pageImages: { 0: image },
    };
  await saveEntry({ id: 'dedup', project, persisted: true });
  await saveEntry({ id: 'dedup', project: { ...project, name: 'After edit' }, persisted: true });
  const raw = await new Promise<{ count: number; project: typeof project }>((resolve, reject) => {
    const request = indexedDB.open('vibe-screenshots-db', 3);
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const db = request.result,
        tx = db.transaction(['assets', 'library']);
      const count = tx.objectStore('assets').count(),
        entry = tx.objectStore('library').get('dedup');
      tx.oncomplete = () => {
        resolve({ count: count.result, project: entry.result.project });
        db.close();
      };
    };
  });
  expect(raw.count).toBe(1);
  expect(raw.project.documents[0].background.imageSrc).toMatch(/^vibe-asset:[a-f0-9]{64}$/);
  expect((await loadLibrary())[0].project.documents[0].background.imageSrc).toBe(image);
});

it('registers reusable assets and rejects unresolved references without partial hydration', async () => {
  const { registerAsset, resolveAssetReferences } = await import('../src/storage');
  const image = 'data:image/png;base64,YQ==';
  const asset = await registerAsset(image);
  expect(await resolveAssetReferences({ patch: { src: asset.assetId }, text: 'normal' })).toEqual({
    patch: { src: image },
    text: 'normal',
  });
  await expect(resolveAssetReferences({ src: 'vibe-asset:' + '0'.repeat(64) })).rejects.toThrow('missing');
  await expect(registerAsset('https://example.com/image')).rejects.toThrow();
});

it('upgrades a version-2 library with embedded images and preserves it after saving again', async () => {
  const project = createDefaultProject();
  const image = 'data:image/png;base64,YQ==';
  project.documents[0].background = {
    ...project.documents[0].background,
    type: 'image',
    imageSrc: image,
    pageImages: { 1: image },
  };
  const entry = { id: 'existing-library-project', project, persisted: true };
  await new Promise<void>((resolve, reject) => {
    const request = indexedDB.open('vibe-screenshots-db', 2);
    request.onupgradeneeded = () => request.result.createObjectStore('library', { keyPath: 'id' });
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const db = request.result,
        tx = db.transaction('library', 'readwrite');
      tx.objectStore('library').put(entry);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onabort = () => {
        db.close();
        reject(tx.error);
      };
    };
  });
  const migrated = await loadLibrary();
  expect(migrated).toEqual([entry]);
  await saveEntry({ ...migrated[0], project: { ...migrated[0].project, name: 'After upgrade' } });
  const reloaded = (await loadLibrary())[0];
  expect(reloaded.id).toBe(entry.id);
  expect(reloaded.project.documents).toEqual(project.documents);
  expect(reloaded.project.name).toBe('After upgrade');
});
