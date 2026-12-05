const revealBtn = document.querySelector('.reveal-btn');
const imageModal = document.getElementById('imageModal');
const modalImage = document.getElementById('modalImage');
const modalVideo = document.getElementById('modalVideo');
const modalFrame = document.getElementById('modalFrame');
const modalCaption = imageModal.querySelector('.modal-caption');
const imageModalClose = imageModal.querySelector('.modal-close');
const galleryGrid = document.querySelector('.gallery-grid');
const heroUploadBtn = document.getElementById('heroUploadBtn');
const heroUploadInput = document.getElementById('heroUploadInput');
const heroPhoto = document.getElementById('heroPhoto');
const viewGalleryBtn = document.getElementById('viewGalleryBtn');
const viewVideosBtn = document.getElementById('viewVideosBtn');
const galleryAddInput = document.getElementById('galleryAddInput');
const galleryVideoAddInput = document.getElementById('galleryVideoAddInput');
const galleryPopup = document.getElementById('galleryPopup');
const galleryPopupClose = galleryPopup.querySelector('.modal-close');
const popupGrid = document.getElementById('popupGrid');
const popupDetail = document.getElementById('popupDetail');
const galleryPopupModeTitle = document.getElementById('galleryPopupModeTitle');
const galleryPopupModeNote = document.getElementById('galleryPopupModeNote');
const galleryVideoStatus = document.getElementById('galleryVideoStatus');
const playPauseBtn = document.getElementById('playPauseBtn');
const prevTrackBtn = document.getElementById('prevTrackBtn');
const nextTrackBtn = document.getElementById('nextTrackBtn');
const musicTitle = document.getElementById('musicTitle');
const importMusicBtn = document.getElementById('importMusicBtn');
const musicUploadInput = document.getElementById('musicUploadInput');
const musicImportStatus = document.getElementById('musicImportStatus');
const notesForm = document.getElementById('notesForm');
const noteTextInput = document.getElementById('noteText');
const postNoteBtn = document.getElementById('postNoteBtn');
const notesStatus = document.getElementById('notesStatus');
const stickyNoteBoard = document.getElementById('stickyNoteBoard');
const flowerEditorToggle = document.getElementById('flowerEditorToggle');
const flowerEditorPanel = document.getElementById('flowerEditorPanel');
const flowerUploadChoices = document.getElementById('flowerUploadChoices');
const flowerPhotoChoice = document.getElementById('flowerPhotoChoice');
const flowerLinkChoice = document.getElementById('flowerLinkChoice');
const flowerPhotoForm = document.getElementById('flowerPhotoForm');
const flowerLinkForm = document.getElementById('flowerLinkForm');
const flowerLinkInput = document.getElementById('flowerLinkInput');
const flowerLinkNoteInput = document.getElementById('flowerLinkNoteInput');
const saveFlowerLinkBtn = document.getElementById('saveFlowerLinkBtn');
const flowerUploadBtn = document.getElementById('uploadFlowerBtn');
const flowerUploadInput = document.getElementById('flowerUploadInput');
const flowerSelectedFile = document.getElementById('flowerSelectedFile');
const postFlowerPhotoBtn = document.getElementById('postFlowerPhotoBtn');
const flowerNoteInput = document.getElementById('flowerNoteInput');
const flowerStatus = document.getElementById('flowerStatus');
const flowerDisplay = document.getElementById('flowerDisplay');
const galleryStateKey = 'savedGalleryImages';
const galleryVideoStateKey = 'savedGalleryVideos';
const deletedGalleryKey = 'deletedGalleryUrls';
const localNotesKey = 'herStoryNotes';
const localFlowerImagesKey = 'herStoryFlowerImages';
const localFlowerLinkKey = 'herStoryFlowerLink';
const localFlowerNotesKey = 'herStoryFlowerNotes';
const localFlowerLinkNoteKey = 'herStoryFlowerLinkNote';
let galleryState = { 0: [], 1: [], 2: [] };
const galleryContainerLabels = ['🌷A Glimpse of Her', '🎀 Matcha Girl', '🦋 Moments to Keep'];
const galleryContainerDefaultImages = [
  'images/tulips.jpg',
  'images/matcha.jpg',
  'images/cats.jpg',
];
const MAX_GALLERY_VIDEO_SIZE = 32 * 1024 * 1024;
const GALLERY_VIDEO_MIME_TYPES = {
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.mov': 'video/quicktime',
  '.m4v': 'video/x-m4v',
};
let currentGalleryTarget = 0;
let activePopupContainer = 0;
let activeGalleryMediaType = 'photos';
let galleryVideoState = { 0: [], 1: [], 2: [] };
let galleryVideoUploadInProgress = false;
let serverAvailable = false;
let notesState = [];
let flowerImageUrls = [];
let flowerLink = '';
let flowerNotes = {};
let flowerLinkNote = '';
let flowerBackgroundRemoverPromise = null;
const deletedGalleryUrls = new Set();
const loveSong = document.getElementById('loveSong');
const progressBar = document.getElementById('progressBar');
const timeDisplay = document.getElementById('timeDisplay');
const audioSource = document.getElementById('audioSource');
const defaultTrackList = [
  { title: 'Your Love 🎵', src: 'music/Yourlove.mp3' },
  { title: 'Play to hear it', src: 'music/ikawparin.mp3' },
];
let trackList = [...defaultTrackList];
let serverMusicTracks = [];
let currentTrackIndex = 0;
const savedHeroImageKey = 'savedHeroImage';
const sectionPopups = new Map(
  Array.from(document.querySelectorAll('.section-popup')).map((popup) => [popup.dataset.sectionPopup, popup]),
);
let activeSectionPopup = null;
let sectionPopupTrigger = null;
let sectionPopupCloseTimer = null;

function syncPageScrollLock() {
  const overlayIsOpen = Boolean(document.querySelector('.section-popup.active, .modal.active'));
  document.body.style.overflow = overlayIsOpen ? 'hidden' : '';
  document.documentElement.style.overflow = overlayIsOpen ? 'hidden' : '';
}

async function ensureSharedServer() {
  if (serverAvailable) return true;
  try {
    const response = await fetch('/api/state', { cache: 'no-store' });
    serverAvailable = response.ok;
    return serverAvailable;
  } catch {
    serverAvailable = false;
    return false;
  }
}

function openSectionPopup(sectionKey, trigger = null) {
  const popup = sectionPopups.get(sectionKey);
  if (!popup) return;

  if (sectionPopupCloseTimer) {
    window.clearTimeout(sectionPopupCloseTimer);
    sectionPopupCloseTimer = null;
  }

  if (activeSectionPopup && activeSectionPopup !== popup) {
    activeSectionPopup.classList.remove('active', 'is-opening', 'is-closing');
    activeSectionPopup.setAttribute('aria-hidden', 'true');
  }

  activeSectionPopup = popup;
  sectionPopupTrigger = trigger;
  popup.classList.remove('is-closing');
  popup.classList.add('active', 'is-opening');
  popup.setAttribute('aria-hidden', 'false');
  syncPageScrollLock();

  window.requestAnimationFrame(() => {
    if (activeSectionPopup === popup) popup.classList.remove('is-opening');
  });

  popup.querySelector('.section-popup-close').focus({ preventScroll: true });
}

function closeSectionPopup() {
  if (!activeSectionPopup) return;

  const popup = activeSectionPopup;
  const trigger = sectionPopupTrigger;
  activeSectionPopup = null;
  sectionPopupTrigger = null;
  popup.classList.remove('is-opening');
  popup.classList.add('is-closing');

  const closeDelay = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 300;
  sectionPopupCloseTimer = window.setTimeout(() => {
    popup.classList.remove('active', 'is-closing');
    popup.setAttribute('aria-hidden', 'true');
    sectionPopupCloseTimer = null;
    syncPageScrollLock();
    if (trigger && trigger.isConnected) {
      trigger.focus({ preventScroll: true });
    }
  }, closeDelay);
}

document.querySelectorAll('[data-popup-target]').forEach((button) => {
  button.addEventListener('click', () => openSectionPopup(button.dataset.popupTarget, button));
});

document.querySelectorAll('a[href^="#"]').forEach((link) => {
  const sectionKey = link.getAttribute('href').slice(1);
  if (!sectionPopups.has(sectionKey)) return;

  link.addEventListener('click', (event) => {
    event.preventDefault();
    openSectionPopup(sectionKey, link);
  });
});

document.querySelectorAll('.section-popup').forEach((popup) => {
  popup.querySelector('.section-popup-close').addEventListener('click', closeSectionPopup);
  popup.addEventListener('click', (event) => {
    if (event.target === popup) closeSectionPopup();
  });
});

document.addEventListener('keydown', (event) => {
  if (event.key !== 'Escape') return;

  if (imageModal.classList.contains('active')) closeModal();
  else if (galleryPopup.classList.contains('active')) closeGalleryPopup();
  else if (activeSectionPopup) closeSectionPopup();
});

function openModal(imageUrl, caption = 'Click outside or press close to return.', embedUrl = '') {
  imageModal.classList.remove('video-modal');
  modalVideo.pause();
  modalVideo.removeAttribute('src');
  modalVideo.load();
  modalVideo.hidden = true;
  modalImage.hidden = !imageUrl;
  modalFrame.hidden = !embedUrl;
  modalCaption.textContent = caption;
  if (imageUrl) {
    modalImage.src = imageUrl;
  } else {
    modalImage.removeAttribute('src');
  }
  if (embedUrl) {
    modalFrame.src = embedUrl;
  } else {
    modalFrame.removeAttribute('src');
  }
  imageModal.classList.add('active');
  syncPageScrollLock();
}

function openVideoModal(videoUrl, caption) {
  modalImage.removeAttribute('src');
  modalImage.hidden = true;
  modalFrame.removeAttribute('src');
  modalFrame.hidden = true;
  modalVideo.src = videoUrl;
  modalVideo.hidden = false;
  modalVideo.controls = true;
  modalVideo.autoplay = true;
  modalVideo.playsInline = true;
  modalCaption.textContent = caption;
  imageModal.classList.add('video-modal', 'active');
  syncPageScrollLock();

  const playback = modalVideo.play();
  if (playback && typeof playback.catch === 'function') {
    playback.catch(() => {
      modalCaption.textContent = `${caption} Click play to start the video.`;
    });
  }
}

function closeModal() {
  imageModal.classList.remove('active');
  imageModal.classList.remove('video-modal');
  modalVideo.pause();
  modalVideo.removeAttribute('src');
  modalVideo.load();
  modalVideo.hidden = true;
  modalFrame.removeAttribute('src');
  syncPageScrollLock();
}

function openGalleryPopup(containerIndex = 0, mediaType = 'photos') {
  if (typeof containerIndex !== 'number' || Number.isNaN(containerIndex)) {
    containerIndex = 0;
  }

  activePopupContainer = containerIndex;
  currentGalleryTarget = containerIndex;
  activeGalleryMediaType = mediaType === 'videos' ? 'videos' : 'photos';
  galleryPopupModeTitle.textContent = activeGalleryMediaType === 'videos' ? 'Your Videos' : 'Your Gallery';
  galleryPopupModeNote.textContent = activeGalleryMediaType === 'videos'
    ? 'Select an album below to view or add videos. Videos are saved only in the album you choose.'
    : 'Select an album below to view or add its photos.';
  setGalleryVideoStatus('');
  galleryPopup.classList.add('active');
  syncPageScrollLock();
  refreshPopupGrid();
  refreshPopupDetail();
}

function closeGalleryPopup() {
  galleryPopup.classList.remove('active');
  syncPageScrollLock();
}

function saveGalleryImages() {
  localStorage.setItem(galleryStateKey, JSON.stringify(galleryState));
}

function saveDeletedGalleryUrls() {
  localStorage.setItem(deletedGalleryKey, JSON.stringify(Array.from(deletedGalleryUrls)));
}

function saveGalleryVideos() {
  const saved = { 0: [], 1: [], 2: [] };
  for (let index = 0; index < 3; index += 1) {
    saved[index] = (Array.isArray(galleryVideoState[index]) ? galleryVideoState[index] : [])
      .filter((url) => typeof url === 'string' && !url.startsWith('blob:'));
  }
  try {
    localStorage.setItem(galleryVideoStateKey, JSON.stringify(saved));
  } catch {
    // Shared server storage remains the source of truth when local storage is full.
  }
}

function setGalleryVideoStatus(message, state = '') {
  galleryVideoStatus.textContent = message;
  galleryVideoStatus.dataset.state = state;
  galleryVideoStatus.hidden = !message;
}

function loadDeletedGalleryUrls() {
  const saved = localStorage.getItem(deletedGalleryKey);
  if (!saved) return;
  try {
    const items = JSON.parse(saved);
    if (Array.isArray(items)) {
      items.forEach((url) => {
        if (typeof url === 'string') {
          deletedGalleryUrls.add(url);
        }
      });
    }
  } catch {
    // ignore invalid data
  }
}

function saveHeroImage(imageUrl) {
  localStorage.setItem(savedHeroImageKey, imageUrl);
}

function setHeroImage(imageUrl) {
  if (typeof imageUrl !== 'string' || !imageUrl) return;

  // A saved /uploads/... URL is root-relative on HTTP, but file:// pages need
  // it resolved beside index.html so locally opened pages can still reload it.
  const resolvedUrl = window.location.protocol === 'file:' && imageUrl.startsWith('/uploads/')
    ? new URL(imageUrl.slice(1), window.location.href).href
    : imageUrl;

  heroPhoto.src = resolvedUrl;
}

function loadSavedHeroImage() {
  const saved = localStorage.getItem(savedHeroImageKey);
  if (saved) {
    setHeroImage(saved);
  }
}

function getLocalGalleryState() {
  const saved = localStorage.getItem(galleryStateKey);
  if (!saved) {
    return { 0: [], 1: [], 2: [] };
  }

  try {
    const parsed = JSON.parse(saved);
    return sanitizeGalleryState({
      0: Array.isArray(parsed[0]) ? parsed[0] : Array.isArray(parsed['0']) ? parsed['0'] : [],
      1: Array.isArray(parsed[1]) ? parsed[1] : Array.isArray(parsed['1']) ? parsed['1'] : [],
      2: Array.isArray(parsed[2]) ? parsed[2] : Array.isArray(parsed['2']) ? parsed['2'] : [],
    });
  } catch {
    return { 0: [], 1: [], 2: [] };
  }
}

function sanitizeGalleryVideoState(state) {
  const clean = { 0: [], 1: [], 2: [] };
  for (let index = 0; index < 3; index += 1) {
    const items = Array.isArray(state?.[index])
      ? state[index]
      : Array.isArray(state?.[String(index)])
        ? state[String(index)]
        : [];
    clean[index] = items.filter((url) => typeof url === 'string' && url.trim()).map((url) => url.trim());
  }
  return clean;
}

function getLocalGalleryVideoState() {
  try {
    return sanitizeGalleryVideoState(JSON.parse(localStorage.getItem(galleryVideoStateKey) || '{}'));
  } catch {
    return { 0: [], 1: [], 2: [] };
  }
}

function mergeGalleryVideoState(serverState, localState) {
  const serverVideos = sanitizeGalleryVideoState(serverState);
  const localVideos = sanitizeGalleryVideoState(localState);
  const merged = { 0: [], 1: [], 2: [] };
  for (let index = 0; index < 3; index += 1) {
    const visitOnlyVideos = localVideos[index].filter((url) => url.startsWith('blob:'));
    merged[index] = serverVideos[index].concat(visitOnlyVideos.filter((url) => !serverVideos[index].includes(url)));
  }
  return merged;
}

function setGalleryVideoState(state) {
  galleryVideoState = sanitizeGalleryVideoState(state);
  saveGalleryVideos();
  if (galleryPopup.classList.contains('active') && activeGalleryMediaType === 'videos') {
    refreshPopupGrid();
    refreshPopupDetail();
  }
}

function sanitizeGalleryState(state) {
  const clean = { 0: [], 1: [], 2: [] };
  for (let index = 0; index < 3; index += 1) {
    if (!Array.isArray(state[index])) continue;
    clean[index] = state[index]
      .filter((url) => typeof url === 'string' && url.trim() !== '')
      .map((url) => url.trim());
  }
  return clean;
}

function applyDeletionFilter(state) {
  const filtered = { 0: [], 1: [], 2: [] };
  for (let index = 0; index < 3; index += 1) {
    filtered[index] = (Array.isArray(state[index]) ? state[index] : []).filter((url) => typeof url === 'string' && !deletedGalleryUrls.has(url));
  }
  return filtered;
}

async function syncDeletedGalleryUrlsToServer() {
  if (!serverAvailable || deletedGalleryUrls.size === 0) return false;
  const urlsToSync = Array.from(deletedGalleryUrls);
  let changed = false;

  for (const url of urlsToSync) {
    if (typeof url !== 'string' || url.trim() === '' || isDataUrl(url)) {
      deletedGalleryUrls.delete(url);
      changed = true;
      continue;
    }

    try {
      const response = await fetch('/api/remove-image', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ url }),
      });

      if (response.ok) {
        deletedGalleryUrls.delete(url);
        changed = true;
      } else {
        const text = await response.text();
        console.warn('Failed to sync deleted gallery URL to server:', url, response.status, text);
        if (response.status >= 500) {
          break;
        }
        deletedGalleryUrls.delete(url);
        changed = true;
      }
    } catch (error) {
      console.warn('Failed to sync deleted gallery URL to server:', url, error);
      break;
    }
  }

  if (changed) saveDeletedGalleryUrls();
  return changed;
}

async function fetchServerGalleryState() {
  try {
    const res = await fetch('/api/state', { cache: 'no-store' });
    if (!res.ok) return null;
    const json = await res.json();
    const normalized = { 0: [], 1: [], 2: [] };
    if (json && json.galleryState) {
      for (const k in json.galleryState) {
        const idx = Number(k);
        if (!Number.isNaN(idx) && Array.isArray(json.galleryState[k])) {
          normalized[idx] = json.galleryState[k];
        }
      }
    }
    return normalized;
  } catch {
    return null;
  }
}

async function refreshGalleryStateFromServer() {
  await syncDeletedGalleryUrlsToServer();
  const serverState = await fetchServerGalleryState();
  if (!serverState) return false;
  const merged = mergeGalleryState(serverState, getLocalGalleryState());
  const filtered = applyDeletionFilter(merged);
  galleryState = filtered;
  saveGalleryImages();
  refreshGalleryGrid();
  if (galleryPopup.classList.contains('active')) refreshPopupGrid();
  if (popupDetail.innerHTML.trim() !== '') refreshPopupDetail();
  return true;
}

function loadSavedGalleryImages() {
  galleryState = applyDeletionFilter(getLocalGalleryState());
  galleryVideoState = getLocalGalleryVideoState();
  refreshGalleryGrid();
  refreshPopupGrid();
}

function mergeGalleryState(serverState, localState) {
  const merged = { 0: [], 1: [], 2: [] };
  for (let index = 0; index < 3; index += 1) {
    const serverImages = Array.isArray(serverState[index]) ? serverState[index].slice() : [];
    const localImages = Array.isArray(localState[index]) ? localState[index] : [];
    const unsyncedLocal = localImages.filter((imageUrl) => imageUrl.startsWith('data:'));
    const filteredLocal = unsyncedLocal.filter((imageUrl) => !serverImages.includes(imageUrl));
    merged[index] = serverImages.concat(filteredLocal);
  }
  return merged;
}

function isDataUrl(value) {
  return typeof value === 'string' && value.startsWith('data:');
}

async function dataUrlToFile(dataUrl, filename) {
  const res = await fetch(dataUrl);
  const blob = await res.blob();
  return new File([blob], filename, { type: blob.type });
}

async function syncLocalGalleryToServer(localState) {
  for (let index = 0; index < 3; index += 1) {
    const images = Array.isArray(localState[index]) ? localState[index] : [];
    for (let imageIndex = 0; imageIndex < images.length; imageIndex += 1) {
      const imageUrl = images[imageIndex];
      if (!isDataUrl(imageUrl)) continue;
      try {
        const file = await dataUrlToFile(imageUrl, `local-upload-${index}-${Date.now()}.jpg`);
        const form = new FormData();
        form.append('file', file);
        form.append('index', String(index));
        const res = await fetch('/api/upload', { method: 'POST', body: form });
        if (!res.ok) throw new Error('Upload failed');
        const j = await res.json();
        if (j && j.url) {
          images[imageIndex] = j.url;
        }
      } catch (error) {
        console.warn('Failed to sync local gallery image to server:', error);
      }
    }
    localState[index] = images;
  }
  saveGalleryImages();
  return localState;
}

async function syncLocalHeroToServer(localHeroSrc) {
  if (!isDataUrl(localHeroSrc)) return null;
  try {
    const file = await dataUrlToFile(localHeroSrc, `hero-upload-${Date.now()}.jpg`);
    const form = new FormData();
    form.append('file', file);
    const res = await fetch('/api/upload/hero', { method: 'POST', body: form });
    if (!res.ok) throw new Error('Hero upload failed');
    const j = await res.json();
    if (j && j.url) {
      saveHeroImage(j.url);
      return j.url;
    }
  } catch (error) {
    console.warn('Failed to sync local hero image to server:', error);
  }
  return null;
}

function addGalleryImages(index, imageUrls) {
  galleryState[index] = galleryState[index] || [];
  galleryState[index] = galleryState[index].concat(imageUrls);
  saveGalleryImages();
  refreshGalleryGrid();
  refreshPopupGrid();
  refreshPopupDetail();
}

async function removeGalleryImage(containerIndex, imageIndex) {
  if (!Array.isArray(galleryState[containerIndex])) return;
  const imageUrl = galleryState[containerIndex][imageIndex];
  if (!imageUrl) return;

  const removeLocally = () => {
    deletedGalleryUrls.add(imageUrl);
    saveDeletedGalleryUrls();
    galleryState[containerIndex].splice(imageIndex, 1);
    saveGalleryImages();
    refreshGalleryGrid();
    refreshPopupGrid();
    refreshPopupDetail();
  };

  if (serverAvailable && !imageUrl.startsWith('data:')) {
    try {
      const response = await fetch('/api/remove-image', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ index: containerIndex, url: imageUrl }),
      });

      if (!response.ok) {
        const text = await response.text();
        console.warn('Server delete failed:', response.status, text);
        removeLocally();
        await refreshGalleryStateFromServer();
        return;
      }

      removeLocally();
      await refreshGalleryStateFromServer();
      return;
    } catch (error) {
      console.warn('Failed to remove image from server:', error);
      removeLocally();
      return;
    }
  }

  removeLocally();
}

async function removeGalleryVideo(containerIndex, videoIndex) {
  const albumVideos = Array.isArray(galleryVideoState[containerIndex]) ? galleryVideoState[containerIndex] : [];
  const videoUrl = albumVideos[videoIndex];
  if (!videoUrl) return;

  try {
    if (videoUrl.startsWith('blob:')) {
      URL.revokeObjectURL(videoUrl);
      galleryVideoState[containerIndex] = albumVideos.filter((_, index) => index !== videoIndex);
      setGalleryVideoState(galleryVideoState);
    } else if (await ensureSharedServer()) {
      const response = await fetch('/api/remove-gallery-video', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ index: containerIndex, url: videoUrl }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || 'The video could not be removed.');
      setGalleryVideoState(result.galleryVideos || {
        ...galleryVideoState,
        [containerIndex]: albumVideos.filter((_, index) => index !== videoIndex),
      });
    } else {
      throw new Error('Connect to the shared server to remove this saved video.');
    }
    setGalleryVideoStatus('Video removed from this album.');
  } catch (error) {
    console.error('Gallery video delete failed:', error);
    setGalleryVideoStatus(error.message || 'The video could not be removed. Please try again.', 'error');
  }
}


function refreshGalleryGrid() {
  galleryGrid.innerHTML = '';
  for (let index = 0; index < 3; index += 1) {
    galleryGrid.appendChild(createGalleryCard(index));
  }
}

function createGalleryCard(index) {
  const card = document.createElement('article');
  card.className = 'gallery-card gallery-container-card';
  card.dataset.index = index;

  const images = Array.isArray(galleryState[index]) ? galleryState[index] : [];

  const header = document.createElement('div');
  header.className = 'gallery-container-header';
  const title = document.createElement('h3');
  title.textContent = galleryContainerLabels[index] || `Container ${index + 1}`;
  const badge = document.createElement('span');
  badge.className = 'gallery-count-badge';
  badge.textContent = `${images.length} photo${images.length === 1 ? '' : 's'}`;
  header.appendChild(title);
  header.appendChild(badge);

  const imageWrapper = document.createElement('div');
  imageWrapper.className = 'gallery-card-image';

  const previewUrl = galleryContainerDefaultImages[index] || null;
  if (previewUrl) {
    const preview = document.createElement('img');
    preview.src = previewUrl;
    preview.alt = `${galleryContainerLabels[index] || `Container ${index + 1}`} preview`;
    preview.className = 'gallery-preview-image';
    imageWrapper.appendChild(preview);
  } else {
    const placeholder = document.createElement('div');
    placeholder.className = 'gallery-image-placeholder';
    placeholder.innerHTML = '<span>Select this container to add photos</span>';
    imageWrapper.appendChild(placeholder);
  }

  card.appendChild(header);
  card.appendChild(imageWrapper);

  card.tabIndex = 0;
  card.addEventListener('click', () => openGalleryPopup(index));
  card.addEventListener('keypress', (event) => {
    if (event.key === 'Enter') openGalleryPopup(index);
  });

  return card;
}

function refreshPopupGrid() {
  popupGrid.innerHTML = '';
  for (let index = 0; index < 3; index += 1) {
    popupGrid.appendChild(createPopupTabCard(index));
  }
}

function getActiveGalleryItems(index) {
  const state = activeGalleryMediaType === 'videos' ? galleryVideoState : galleryState;
  return Array.isArray(state[index]) ? state[index] : [];
}

function getActiveMediaCountLabel(count) {
  const noun = activeGalleryMediaType === 'videos' ? 'video' : 'photo';
  return `${count} ${noun}${count === 1 ? '' : 's'}`;
}

function createPopupTabCard(index) {
  const card = document.createElement('button');
  card.type = 'button';
  card.className = 'gallery-card popup-tab-card';
  card.dataset.index = index;
  if (activePopupContainer === index) {
    card.classList.add('selected-popup-tab');
  }

  const items = getActiveGalleryItems(index);
  if (activeGalleryMediaType === 'videos') {
    const preview = document.createElement('div');
    preview.className = 'popup-tab-preview popup-tab-video-preview';
    if (items.length > 0) {
      const video = document.createElement('video');
      video.src = items[0];
      video.muted = true;
      video.playsInline = true;
      video.preload = 'metadata';
      video.addEventListener('loadedmetadata', () => {
        if (Number.isFinite(video.duration) && video.duration > 0) video.currentTime = Math.min(0.1, video.duration);
      }, { once: true });
      preview.appendChild(video);
    }
    const playIcon = document.createElement('span');
    playIcon.className = 'popup-tab-play-icon';
    playIcon.setAttribute('aria-hidden', 'true');
    playIcon.textContent = '▶';
    preview.appendChild(playIcon);
    card.appendChild(preview);
  } else {
    const previewUrl = items.length > 0 ? items[0] : galleryContainerDefaultImages[index];
    if (previewUrl) {
      const preview = document.createElement('div');
      preview.className = 'popup-tab-preview';
      preview.style.backgroundImage = `url(${previewUrl})`;
      card.appendChild(preview);
    }
  }

  const title = document.createElement('h4');
  title.textContent = galleryContainerLabels[index] || `Container ${index + 1}`;
  const count = document.createElement('span');
  count.className = 'gallery-count-badge';
  count.textContent = getActiveMediaCountLabel(items.length);

  card.appendChild(title);
  card.appendChild(count);
  card.addEventListener('click', () => {
    activePopupContainer = index;
    currentGalleryTarget = index;
    refreshPopupGrid();
    refreshPopupDetail();
  });

  return card;
}

function refreshPopupDetail() {
  const items = getActiveGalleryItems(activePopupContainer);
  popupDetail.innerHTML = '';

  const detailHeader = document.createElement('div');
  detailHeader.className = 'popup-detail-header';

  const detailTitle = document.createElement('h3');
  const detailMediaName = activeGalleryMediaType === 'videos' ? 'Videos' : 'Gallery';
  detailTitle.textContent = `${galleryContainerLabels[activePopupContainer] || `Container ${activePopupContainer + 1}`} ${detailMediaName}`;
  const detailCount = document.createElement('span');
  detailCount.className = 'gallery-count-badge';
  detailCount.textContent = getActiveMediaCountLabel(items.length);

  detailHeader.appendChild(detailTitle);
  detailHeader.appendChild(detailCount);

  const addButton = document.createElement('button');
  addButton.type = 'button';
  addButton.className = 'secondary-btn gallery-card-action';
  addButton.textContent = activeGalleryMediaType === 'videos' ? 'Add Video' : 'Add Photo';
  addButton.disabled = activeGalleryMediaType === 'videos' && galleryVideoUploadInProgress;
  addButton.addEventListener('click', () => {
    currentGalleryTarget = activePopupContainer;
    if (activeGalleryMediaType === 'videos') galleryVideoAddInput.click();
    else galleryAddInput.click();
  });

  const detailContent = document.createElement('div');
  detailContent.className = 'popup-detail-content';

  if (items.length > 0) {
    const thumbList = document.createElement('div');
    thumbList.className = activeGalleryMediaType === 'videos'
      ? 'gallery-thumb-list popup-thumb-list gallery-video-list'
      : 'gallery-thumb-list popup-thumb-list';

    items.forEach((mediaUrl, mediaIndex) => {
      const thumbItem = document.createElement('div');
      thumbItem.className = activeGalleryMediaType === 'videos'
        ? 'gallery-thumb-item gallery-video-thumb-item'
        : 'gallery-thumb-item';

      if (activeGalleryMediaType === 'videos') {
        const openVideoButton = document.createElement('button');
        openVideoButton.type = 'button';
        openVideoButton.className = 'gallery-video-open-btn';
        openVideoButton.setAttribute('aria-label', `Play ${galleryContainerLabels[activePopupContainer]} video ${mediaIndex + 1}`);
        openVideoButton.addEventListener('click', () => {
          openVideoModal(mediaUrl, `${galleryContainerLabels[activePopupContainer]} · Video ${mediaIndex + 1}`);
        });

        const video = document.createElement('video');
        video.src = mediaUrl;
        video.muted = true;
        video.playsInline = true;
        video.preload = 'metadata';
        video.setAttribute('aria-hidden', 'true');
        video.addEventListener('loadedmetadata', () => {
          if (Number.isFinite(video.duration) && video.duration > 0) {
            video.currentTime = Math.min(0.1, video.duration);
          }
        }, { once: true });
        openVideoButton.appendChild(video);

        const playIcon = document.createElement('span');
        playIcon.className = 'gallery-video-play-icon';
        playIcon.setAttribute('aria-hidden', 'true');
        playIcon.textContent = '▶';
        openVideoButton.appendChild(playIcon);
        thumbItem.appendChild(openVideoButton);
      } else {
        const img = document.createElement('img');
        img.src = mediaUrl;
        img.alt = `Container ${activePopupContainer + 1} photo ${mediaIndex + 1}`;
        img.addEventListener('click', () => openModal(mediaUrl));
        thumbItem.appendChild(img);
      }

      const removeThumb = document.createElement('button');
      removeThumb.type = 'button';
      removeThumb.className = 'gallery-thumb-remove';
      removeThumb.setAttribute('aria-label', `Remove ${activeGalleryMediaType === 'videos' ? 'video' : 'photo'} ${mediaIndex + 1}`);
      removeThumb.textContent = '×';
      removeThumb.addEventListener('click', (event) => {
        event.stopPropagation();
        if (activeGalleryMediaType === 'videos') removeGalleryVideo(activePopupContainer, mediaIndex);
        else removeGalleryImage(activePopupContainer, mediaIndex);
      });

      thumbItem.appendChild(removeThumb);
      thumbList.appendChild(thumbItem);
    });

    detailContent.appendChild(thumbList);
  } else {
    const emptyState = document.createElement('div');
    emptyState.className = 'gallery-image-placeholder popup-empty-state';
    emptyState.textContent = activeGalleryMediaType === 'videos'
      ? 'No videos yet. Add one to this album.'
      : 'No photos yet. Add one to this album.';
    detailContent.appendChild(emptyState);
  }

  popupDetail.appendChild(detailHeader);
  popupDetail.appendChild(addButton);
  popupDetail.appendChild(detailContent);
}

function formatTime(seconds) {
  const rounded = Math.floor(seconds);
  const minutes = Math.floor(rounded / 60);
  const secs = rounded % 60;
  return `${minutes}:${secs.toString().padStart(2, '0')}`;
}

function normalizeMusicTracks(tracks) {
  if (!Array.isArray(tracks)) return [];
  return tracks
    .filter((track) => track && typeof track.title === 'string' && typeof track.src === 'string' && getAudioType(track.src))
    .map((track) => ({ title: track.title, src: track.src, type: getAudioType(track.src) }));
}

function setServerMusicTracks(tracks) {
  const currentSrc = trackList[currentTrackIndex]?.src;
  serverMusicTracks = normalizeMusicTracks(tracks);
  trackList = [...defaultTrackList, ...serverMusicTracks];

  const preservedIndex = trackList.findIndex((track) => track.src === currentSrc);
  if (preservedIndex >= 0) {
    currentTrackIndex = preservedIndex;
  } else {
    currentTrackIndex = Math.min(currentTrackIndex, trackList.length - 1);
  }

  updateTrackButtons();
}

function setMusicImportStatus(message, state = '') {
  musicImportStatus.textContent = message;
  musicImportStatus.dataset.state = state;
}

function normalizeNotes(notes) {
  if (!Array.isArray(notes)) return [];
  return notes
    .filter((note) => note && typeof note.text === 'string' && note.text.trim())
    .map((note) => ({
      id: typeof note.id === 'string' ? note.id : `${Date.now()}-${Math.random()}`,
      text: note.text.trim().slice(0, 500),
      createdAt: typeof note.createdAt === 'string' ? note.createdAt : new Date().toISOString(),
    }));
}

function renderNotes() {
  stickyNoteBoard.replaceChildren();
  if (notesState.length === 0) {
    const emptyState = document.createElement('p');
    emptyState.className = 'notes-empty';
    emptyState.textContent = 'No notes yet. Add the first little message.';
    stickyNoteBoard.appendChild(emptyState);
    return;
  }

  [...notesState].reverse().forEach((note) => {
    const sticky = document.createElement('article');
    sticky.className = 'sticky-note';
    const message = document.createElement('p');
    message.className = 'sticky-note-text';
    message.textContent = note.text;
    const date = document.createElement('time');
    const parsedDate = new Date(note.createdAt);
    if (!Number.isNaN(parsedDate.getTime())) {
      date.dateTime = parsedDate.toISOString();
      date.textContent = parsedDate.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
    } else {
      date.textContent = '';
    }

    const footer = document.createElement('div');
    footer.className = 'sticky-note-footer';
    const deleteButton = document.createElement('button');
    deleteButton.type = 'button';
    deleteButton.className = 'sticky-note-delete';
    deleteButton.textContent = 'Delete';
    deleteButton.setAttribute('aria-label', 'Delete this note');
    deleteButton.addEventListener('click', () => deleteNote(note.id, deleteButton));
    footer.append(date, deleteButton);
    sticky.append(message, footer);
    stickyNoteBoard.appendChild(sticky);
  });
}

async function deleteNote(noteId, button) {
  button.disabled = true;
  try {
    if (await ensureSharedServer()) {
      const response = await fetch(`/api/notes/${encodeURIComponent(noteId)}`, { method: 'DELETE' });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || 'The note could not be deleted.');
      setNotesState(result.notes || notesState.filter((note) => note.id !== noteId));
      setNotesStatus('The note was deleted.');
    } else {
      setNotesState(notesState.filter((note) => note.id !== noteId));
      setNotesStatus('The note was deleted on this device.', 'local');
    }
  } catch (error) {
    console.error('Note delete failed:', error);
    setNotesStatus(error.message || 'The note could not be deleted. Please try again.', 'error');
  } finally {
    button.disabled = false;
  }
}

function setNotesState(notes) {
  notesState = normalizeNotes(notes);
  renderNotes();
  try {
    localStorage.setItem(localNotesKey, JSON.stringify(notesState));
  } catch {
    // Notes remain visible for this visit if local storage is unavailable.
  }
}

function setNotesStatus(message, state = '') {
  notesStatus.textContent = message;
  notesStatus.dataset.state = state;
}

function setFlowerStatus(message, state = '') {
  flowerStatus.textContent = message;
  flowerStatus.dataset.state = state;
}

function showFlowerEditor(view) {
  const isClosed = view === 'closed';
  flowerEditorPanel.hidden = isClosed;
  flowerUploadChoices.hidden = view !== 'choices';
  flowerPhotoForm.hidden = view !== 'photo';
  flowerLinkForm.hidden = view !== 'link';
  flowerEditorToggle.setAttribute('aria-expanded', String(!isClosed));
  if (isClosed) return;

  const focusTarget = view === 'choices'
    ? flowerPhotoChoice
    : view === 'photo'
      ? flowerUploadBtn
      : flowerLinkInput;
  focusTarget.focus({ preventScroll: true });
}

function normalizeCanvaLink(value) {
  if (typeof value !== 'string') return '';
  let candidate = value.trim();
  const iframeSource = candidate.match(/\bsrc\s*=\s*["']([^"']+)["']/i);
  if (iframeSource) candidate = iframeSource[1].trim();

  try {
    const url = new URL(candidate);
    const host = url.hostname.toLowerCase();
    const allowedHost = host === 'canva.com'
      || host.endsWith('.canva.com')
      || host === 'canva.site'
      || host.endsWith('.canva.site')
      || host === 'canva.link';
    if (url.protocol !== 'https:' || !allowedHost || url.username || url.password || (url.port && url.port !== '443')) return '';

    if (/^\/design\/[^/]+\/edit\/?$/.test(url.pathname)) {
      url.pathname = url.pathname.replace(/\/edit\/?$/, '/view');
    }
    if (host.endsWith('canva.com') && /^\/design\/[^/]+\/view\/?$/.test(url.pathname) && !url.searchParams.has('embed')) {
      url.searchParams.set('embed', '');
    }
    return url.toString();
  } catch {
    return '';
  }
}

function isSupabaseFlowerImage(image) {
  if (typeof image !== 'string') return false;

  try {
    const url = new URL(image);
    const storagePath = '/storage/v1/object/public/site-assets/flowers/';
    const objectName = url.pathname.startsWith(storagePath)
      ? url.pathname.slice(storagePath.length)
      : '';
    return url.protocol === 'https:'
      && url.hostname.endsWith('.supabase.co')
      && objectName.length > 0
      && !objectName.includes('/')
      && /\.(jpe?g|png|webp|gif)$/i.test(objectName);
  } catch {
    return false;
  }
}

function isFlowerImageUrl(image) {
  return typeof image === 'string'
    && (image.startsWith('/uploads/flowers/')
      || image.startsWith('data:')
      || image.startsWith('blob:')
      || isSupabaseFlowerImage(image));
}

function setFlowerContent(images, link, notes = flowerNotes, linkNote = flowerLinkNote) {
  flowerImageUrls = Array.isArray(images)
    ? images.filter(isFlowerImageUrl)
    : [];
  flowerLink = normalizeCanvaLink(link);
  const sourceNotes = notes && typeof notes === 'object' && !Array.isArray(notes) ? notes : {};
  flowerNotes = {};
  flowerImageUrls.forEach((src) => {
    const note = sourceNotes[src];
    if (typeof note === 'string' && note.trim()) flowerNotes[src] = note.trim().slice(0, 500);
  });
  flowerLinkNote = flowerLink && typeof linkNote === 'string' ? linkNote.trim().slice(0, 500) : '';
  flowerDisplay.replaceChildren();

  flowerImageUrls.forEach((src, index) => {
    const card = document.createElement('div');
    card.className = 'flower-image-card';
    const previewButton = document.createElement('button');
    previewButton.type = 'button';
    previewButton.className = 'flower-preview-btn';
    previewButton.setAttribute('aria-label', 'Open flower photo ' + (index + 1) + ' with its note');
    const image = document.createElement('img');
    image.src = src;
    image.alt = 'Flower photo ' + (index + 1);
    image.loading = 'lazy';
    previewButton.appendChild(image);
    previewButton.addEventListener('click', () => {
      openModal(src, flowerNotes[src] || 'No note was added for this flower.');
    });
    const deleteButton = document.createElement('button');
    deleteButton.type = 'button';
    deleteButton.className = 'flower-delete-btn';
    deleteButton.textContent = 'Delete';
    deleteButton.setAttribute('aria-label', `Delete flower photo ${index + 1}`);
    deleteButton.addEventListener('click', () => deleteFlowerImage(src, deleteButton));
    card.append(previewButton, deleteButton);
    flowerDisplay.appendChild(card);
  });

  if (flowerLink) {
    const card = document.createElement('div');
    card.className = 'flower-embed-card';
    const frame = document.createElement('div');
    frame.className = 'flower-embed-frame';
    const iframe = document.createElement('iframe');
    iframe.src = flowerLink;
    iframe.title = 'Flower design from Canva';
    iframe.loading = 'lazy';
    iframe.referrerPolicy = 'strict-origin-when-cross-origin';
    iframe.allowFullscreen = true;
    frame.appendChild(iframe);

    const openLink = document.createElement('a');
    openLink.className = 'flower-open-link';
    openLink.href = flowerLink;
    openLink.target = '_blank';
    openLink.rel = 'noopener noreferrer';
    openLink.textContent = 'Open the flower design in Canva';
    const designPreviewButton = document.createElement('button');
    designPreviewButton.type = 'button';
    designPreviewButton.className = 'flower-design-preview';
    designPreviewButton.textContent = 'View flower + note';
    designPreviewButton.addEventListener('click', () => {
      openModal('', flowerLinkNote || 'No note was added for this design.', flowerLink);
    });
    const deleteLinkButton = document.createElement('button');
    deleteLinkButton.type = 'button';
    deleteLinkButton.className = 'flower-delete-btn flower-link-delete';
    deleteLinkButton.textContent = 'Delete';
    deleteLinkButton.setAttribute('aria-label', 'Delete the saved flower design link');
    deleteLinkButton.addEventListener('click', () => deleteFlowerLink(deleteLinkButton));
    card.append(frame, designPreviewButton, openLink, deleteLinkButton);
    flowerDisplay.appendChild(card);
  }

  if (flowerImageUrls.length === 0 && !flowerLink) {
    const emptyState = document.createElement('p');
    emptyState.className = 'flowers-empty';
    emptyState.textContent = 'Your flowers will appear here after you upload a photo or save a Canva link.';
    flowerDisplay.appendChild(emptyState);
  }

  if (document.activeElement !== flowerLinkInput) {
    flowerLinkInput.value = flowerLink;
  }
  if (document.activeElement !== flowerLinkNoteInput) {
    flowerLinkNoteInput.value = flowerLinkNote;
  }

  try {
    localStorage.setItem(localFlowerImagesKey, JSON.stringify(flowerImageUrls.filter((image) => !image.startsWith('blob:'))));
    localStorage.setItem(localFlowerLinkKey, flowerLink);
    const localNotes = Object.fromEntries(
      Object.entries(flowerNotes).filter(([image]) => !image.startsWith('blob:') && !image.startsWith('data:')),
    );
    localStorage.setItem(localFlowerNotesKey, JSON.stringify(localNotes));
    localStorage.setItem(localFlowerLinkNoteKey, flowerLinkNote);
  } catch {
    // The shared server remains the source of truth when storage is unavailable.
  }
}

async function deleteFlowerImage(src, button) {
  button.disabled = true;
  const nextImages = flowerImageUrls.filter((image) => image !== src);
  try {
    if (await ensureSharedServer() && (src.startsWith('/uploads/flowers/') || isSupabaseFlowerImage(src))) {
      const response = await fetch('/api/remove-flower', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ image: src }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || 'The flower photo could not be deleted.');
      setFlowerContent(result.flowerImages || nextImages, flowerLink, result.flowerNotes || flowerNotes, flowerLinkNote);
    } else {
      if (src.startsWith('blob:')) URL.revokeObjectURL(src);
      const nextNotes = { ...flowerNotes };
      delete nextNotes[src];
      setFlowerContent(nextImages, flowerLink, nextNotes, flowerLinkNote);
    }
    setFlowerStatus('The flower photo was deleted.');
  } catch (error) {
    console.error('Flower photo delete failed:', error);
    setFlowerStatus(error.message || 'The flower photo could not be deleted. Please try again.', 'error');
  } finally {
    button.disabled = false;
  }
}

async function deleteFlowerLink(button) {
  button.disabled = true;
  try {
    if (await ensureSharedServer()) {
      const response = await fetch('/api/flower-link', { method: 'DELETE' });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || 'The flower link could not be deleted.');
      setFlowerContent(flowerImageUrls, result.flowerLink || '', result.flowerNotes || flowerNotes, result.flowerLinkNote || '');
    } else {
      setFlowerContent(flowerImageUrls, '', flowerNotes, '');
    }
    setFlowerStatus('The flower design link was deleted.');
  } catch (error) {
    console.error('Flower link delete failed:', error);
    setFlowerStatus(error.message || 'The flower link could not be deleted. Please try again.', 'error');
  } finally {
    button.disabled = false;
  }
}

function loadLocalCommunityContent() {
  try {
    notesState = normalizeNotes(JSON.parse(localStorage.getItem(localNotesKey) || '[]'));
    flowerImageUrls = JSON.parse(localStorage.getItem(localFlowerImagesKey) || '[]');
    flowerLink = localStorage.getItem(localFlowerLinkKey) || '';
    flowerNotes = JSON.parse(localStorage.getItem(localFlowerNotesKey) || '{}');
    flowerLinkNote = localStorage.getItem(localFlowerLinkNoteKey) || '';
  } catch {
    notesState = [];
    flowerImageUrls = [];
    flowerLink = '';
    flowerNotes = {};
    flowerLinkNote = '';
  }
  renderNotes();
  setFlowerContent(flowerImageUrls, flowerLink);
}

function updateTimeDisplay() {
  const currentTime = formatTime(loveSong.currentTime || 0);
  const durationTime = formatTime(loveSong.duration || 0);
  timeDisplay.textContent = `${currentTime} / ${durationTime}`;
}

function syncProgressBar() {
  if (!loveSong.duration || !progressBar) return;
  const percent = (loveSong.currentTime / loveSong.duration) * 100;
  progressBar.value = percent.toFixed(1);
}

function getAudioType(path) {
  const cleanPath = String(path).split(/[?#]/, 1)[0];
  const extension = cleanPath.split('.').pop().toLowerCase();
  const mimeTypes = {
    mp3: 'audio/mpeg',
    wav: 'audio/wav',
    ogg: 'audio/ogg',
    m4a: 'audio/mp4',
    aac: 'audio/aac',
  };
  return mimeTypes[extension] || '';
}

function loadTrack(index) {
  const shouldContinue = !loveSong.paused && loveSong.currentTime > 0 && !loveSong.ended;
  currentTrackIndex = (index + trackList.length) % trackList.length;
  const track = trackList[currentTrackIndex];

  if (audioSource) {
    audioSource.src = track.src;
    audioSource.type = track.type || getAudioType(track.src);
  }

  loveSong.load();
  musicTitle.textContent = track.title || 'Play to hear it';
  updateTrackButtons();

  if (shouldContinue) {
    loveSong.play().catch((error) => {
      console.error('Audio playback failed after track change:', error);
      playPauseBtn.textContent = 'Play';
      alert(`Unable to start audio playback for ${track.src}. Please make sure the file exists and your browser supports the format.`);
    });
  }
}

function updateTrackButtons() {
  const disabled = trackList.length <= 1;
  prevTrackBtn.disabled = disabled;
  nextTrackBtn.disabled = disabled;
}

function toggleAudio() {
  if (loveSong.paused) {
    loveSong.play()
      .then(() => {
        playPauseBtn.textContent = 'Pause';
      })
      .catch((error) => {
        console.error('Audio playback failed:', error);
        playPauseBtn.textContent = 'Play';
        alert('Unable to start audio playback. Please make sure the file is available and your browser supports MP3.');
      });
  } else {
    loveSong.pause();
  }
}

async function importMusicFile(file) {
  if (!file) return;

  const fileType = getAudioType(file.name);
  if (!fileType) {
    setMusicImportStatus('Choose an MP3, WAV, OGG, M4A, or AAC audio file.', 'error');
    musicUploadInput.value = '';
    return;
  }

  if (file.size === 0) {
    setMusicImportStatus('That audio file is empty.', 'error');
    musicUploadInput.value = '';
    return;
  }

  const maxFileSize = 32 * 1024 * 1024;
  if (file.size > maxFileSize) {
    setMusicImportStatus('That file is too large. The limit is 32 MB.', 'error');
    musicUploadInput.value = '';
    return;
  }

  importMusicBtn.disabled = true;
  setMusicImportStatus('Importing music…');

  try {
    const sharedServerAvailable = await ensureSharedServer();

    if (sharedServerAvailable) {
      const signResponse = await fetch('/api/music-upload-url', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ filename: file.name, size: file.size }),
      });
      const upload = await signResponse.json().catch(() => ({}));
      let result;

      if (signResponse.status === 501 && upload.localFallback) {
        const form = new FormData();
        form.append('file', file);
        const response = await fetch('/api/upload/music', { method: 'POST', body: form });
        result = await response.json().catch(() => ({}));
        if (!response.ok || !result.track) {
          throw new Error(result.error || 'The music could not be uploaded.');
        }
      } else {
        if (!signResponse.ok || !upload.signedUrl || !upload.path) {
          throw new Error(upload.error || 'Could not prepare the music upload.');
        }

        const storageResponse = await fetch(upload.signedUrl, {
          method: 'PUT',
          headers: { 'Content-Type': fileType },
          body: file,
        });
        const storageResult = await storageResponse.json().catch(() => ({}));
        if (!storageResponse.ok) {
          throw new Error(storageResult.message || storageResult.error || 'Supabase Storage could not save the music file.');
        }

        const completeResponse = await fetch('/api/music-upload-complete', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ path: upload.path, title: upload.title }),
        });
        result = await completeResponse.json().catch(() => ({}));
        if (!completeResponse.ok || !result.track) {
          throw new Error(result.error || 'The music was uploaded but could not be added to the shared playlist.');
        }
      }

      setServerMusicTracks(result.musicTracks || [...serverMusicTracks, result.track]);
      currentTrackIndex = trackList.findIndex((track) => track.src === result.track.src);
      loadTrack(currentTrackIndex);
      setMusicImportStatus(`Added “${result.track.title}” to the shared playlist.`);
    } else {
      const localTrack = {
        title: file.name.replace(/\.[^.]+$/, '') || file.name,
        src: URL.createObjectURL(file),
        type: fileType,
        localOnly: true,
      };
      trackList.push(localTrack);
      currentTrackIndex = trackList.length - 1;
      loadTrack(currentTrackIndex);
      setMusicImportStatus('Added for this visit only. The Flask server is needed to share it by link.', 'local');
    }
  } catch (error) {
    console.error('Music import failed:', error);
    setMusicImportStatus(error.message || 'Music import failed. Please try again.', 'error');
  } finally {
    importMusicBtn.disabled = false;
    musicUploadInput.value = '';
  }
}

notesForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const text = noteTextInput.value.trim();
  if (!text) {
    setNotesStatus('Write a note before posting.', 'error');
    return;
  }
  if (text.length > 500) {
    setNotesStatus('Notes can be up to 500 characters.', 'error');
    return;
  }

  postNoteBtn.disabled = true;
  setNotesStatus('Posting your note…');
  try {
    if (await ensureSharedServer()) {
      const response = await fetch('/api/notes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || 'The note could not be posted.');
      setNotesState(result.notes || [...notesState, result.note]);
      setNotesStatus('Your note has been shared.');
    } else {
      const id = window.crypto && typeof window.crypto.randomUUID === 'function'
        ? window.crypto.randomUUID()
        : `${Date.now()}-${Math.random()}`;
      setNotesState([...notesState, { id, text, createdAt: new Date().toISOString() }]);
      setNotesStatus('Saved on this device only. The Flask server is needed to share notes by link.', 'local');
    }
    notesForm.reset();
  } catch (error) {
    console.error('Note post failed:', error);
    setNotesStatus(error.message || 'The note could not be posted. Please try again.', 'error');
  } finally {
    postNoteBtn.disabled = false;
  }
});

const FLOWER_BACKGROUND_LIBRARY_URL = 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2';
const FLOWER_BACKGROUND_MODEL = 'onnx-community/BEN2-ONNX';
const FLOWER_BACKGROUND_MODEL_REVISION = 'c552aa8';

function canvasToBlob(canvas, type, quality) {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('The flower image could not be prepared.'));
    }, type, quality);
  });
}

async function getFlowerBackgroundRemover() {
  if (!flowerBackgroundRemoverPromise) {
    flowerBackgroundRemoverPromise = (async () => {
      const transformers = await import(FLOWER_BACKGROUND_LIBRARY_URL);
      return transformers.pipeline('background-removal', FLOWER_BACKGROUND_MODEL, {
        revision: FLOWER_BACKGROUND_MODEL_REVISION,
      });
    })().catch((error) => {
      flowerBackgroundRemoverPromise = null;
      throw new Error('Could not load the flower background remover. Check your internet connection and try again.');
    });
  }
  return flowerBackgroundRemoverPromise;
}

async function prepareFlowerImage(file) {
  if (file.type === 'image/gif' || /\.gif$/i.test(file.name)) {
    return { file, skipped: 'GIF animation was kept as-is.' };
  }

  const bitmap = await createImageBitmap(file);
  try {
    const maxDimension = 1600;
    const scale = Math.min(1, maxDimension / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext('2d', { willReadFrequently: true });
    if (!context) throw new Error('Your browser could not prepare this flower image.');
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);

    const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
    let transparentPixels = 0;
    for (let index = 3; index < pixels.length; index += 4) {
      if (pixels[index] < 250) transparentPixels += 1;
    }
    if (transparentPixels / (canvas.width * canvas.height) > 0.001) {
      return { file, skipped: 'Existing transparency was kept.' };
    }

    let inputBlob = await canvasToBlob(canvas, 'image/webp', 0.94);
    if (!inputBlob.type.includes('webp')) inputBlob = await canvasToBlob(canvas, 'image/jpeg', 0.94);
    return { file, inputBlob, skipped: '' };
  } finally {
    bitmap.close();
  }
}

async function removeFlowerBackground(file, beforeModelLoad = null) {
  const prepared = await prepareFlowerImage(file);
  if (prepared.skipped) return { file: prepared.file, skipped: prepared.skipped };

  if (typeof beforeModelLoad === 'function') beforeModelLoad();
  const remover = await getFlowerBackgroundRemover();
  const sourceUrl = URL.createObjectURL(prepared.inputBlob);
  let result;
  try {
    const output = await remover(sourceUrl);
    const cutout = Array.isArray(output) ? output[0] : output;
    if (!cutout || typeof cutout.toCanvas !== 'function') {
      throw new Error('The background remover returned an invalid image.');
    }
    const canvas = cutout.toCanvas();
    const webp = await canvasToBlob(canvas, 'image/webp', 0.94);
    if (webp.type.includes('webp')) {
      result = webp;
    } else {
      result = await canvasToBlob(canvas, 'image/png');
    }
  } finally {
    URL.revokeObjectURL(sourceUrl);
  }

  if (result.size === 0 || result.size > 10 * 1024 * 1024) {
    throw new Error('The transparent flower image is too large to save. Try a smaller photo.');
  }
  const extension = result.type === 'image/webp' ? '.webp' : '.png';
  const baseName = file.name.replace(/\.[^.]+$/, '') || 'flower';
  return { file: new File([result], baseName + '-transparent' + extension, { type: result.type }), skipped: '' };
}

async function saveFlowerImage(file, note) {
  const signResponse = await fetch('/api/flower-upload-url', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ filename: file.name, size: file.size, note }),
  });
  const upload = await signResponse.json().catch(() => ({}));

  if (signResponse.status === 501 && upload.localFallback) {
    const form = new FormData();
    form.append('file', file);
    form.append('note', note);
    const response = await fetch('/api/upload/flower', { method: 'POST', body: form });
    const result = await response.json().catch(() => ({}));
    if (!response.ok || !result.image) throw new Error(result.error || 'A flower photo could not be uploaded.');
    return result;
  }

  if (!signResponse.ok || !upload.signedUrl || !upload.path) {
    throw new Error(upload.error || 'Could not prepare the flower photo upload.');
  }

  const storageResponse = await fetch(upload.signedUrl, {
    method: 'PUT',
    headers: { 'Content-Type': file.type || 'image/png' },
    body: file,
  });
  const storageResult = await storageResponse.json().catch(() => ({}));
  if (!storageResponse.ok) {
    throw new Error(storageResult.message || storageResult.error || 'Supabase could not save this flower photo.');
  }

  const completeResponse = await fetch('/api/flower-upload-complete', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ path: upload.path, note }),
  });
  const result = await completeResponse.json().catch(() => ({}));
  if (!completeResponse.ok || !result.image) {
    throw new Error(result.error || 'The flower photo was uploaded but could not be added to the display.');
  }
  return result;
}

flowerEditorToggle.addEventListener('click', () => {
  showFlowerEditor(flowerEditorPanel.hidden ? 'choices' : 'closed');
});

flowerPhotoChoice.addEventListener('click', () => {
  setFlowerStatus('');
  showFlowerEditor('photo');
});

flowerLinkChoice.addEventListener('click', () => {
  setFlowerStatus('');
  showFlowerEditor('link');
});

document.querySelectorAll('[data-flower-editor-back]').forEach((button) => {
  button.addEventListener('click', () => showFlowerEditor('choices'));
});

flowerLinkForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const normalizedLink = normalizeCanvaLink(flowerLinkInput.value);
  const note = flowerLinkNoteInput.value.trim();
  if (!normalizedLink) {
    setFlowerStatus('Paste a valid HTTPS Canva share or embed link.', 'error');
    flowerLinkInput.focus();
    return;
  }
  if (!note) {
    setFlowerStatus('Write a note for the flower before posting.', 'error');
    flowerLinkNoteInput.focus();
    return;
  }
  if (note.length > 500) {
    setFlowerStatus('Flower notes can be up to 500 characters.', 'error');
    return;
  }

  saveFlowerLinkBtn.disabled = true;
  setFlowerStatus('Saving your flower link…');
  try {
    if (await ensureSharedServer()) {
      const response = await fetch('/api/flower-link', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: normalizedLink, note }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || 'The Canva link could not be saved.');
      setFlowerContent(flowerImageUrls, result.flowerLink, result.flowerNotes || flowerNotes, result.flowerLinkNote || note);
      flowerLinkForm.reset();
      showFlowerEditor('choices');
      setFlowerStatus('Your Canva flower and note were posted.');
    } else {
      setFlowerContent(flowerImageUrls, normalizedLink, flowerNotes, note);
      flowerLinkForm.reset();
      showFlowerEditor('choices');
      setFlowerStatus('Canva flower added for this visit only. The Flask server is needed to share it by link.', 'local');
    }
  } catch (error) {
    console.error('Flower link save failed:', error);
    setFlowerStatus(error.message || 'The Canva link could not be saved. Please try again.', 'error');
  } finally {
    saveFlowerLinkBtn.disabled = false;
  }
});

flowerUploadBtn.addEventListener('click', () => flowerUploadInput.click());
flowerUploadInput.addEventListener('change', () => {
  const file = flowerUploadInput.files && flowerUploadInput.files[0];
  flowerSelectedFile.textContent = file
    ? file.name
    : 'Choose one JPG, PNG, WEBP, or GIF · up to 10 MB';
  flowerUploadBtn.textContent = file ? 'Change photo' : 'Choose a flower photo';
});

flowerPhotoForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const files = flowerUploadInput.files && flowerUploadInput.files[0]
    ? [flowerUploadInput.files[0]]
    : [];
  if (files.length === 0) {
    setFlowerStatus('Choose a flower photo first.', 'error');
    flowerUploadBtn.focus();
    return;
  }
  const note = flowerNoteInput.value.trim();

  if (!note) {
    setFlowerStatus('Write a note for the flower before posting.', 'error');
    flowerNoteInput.focus();
    return;
  }

  const allowedImage = /\.(jpe?g|png|webp|gif)$/i;
  if (files.length > 10) {
    setFlowerStatus('Choose up to 10 flower photos at a time.', 'error');
    flowerUploadInput.value = '';
    return;
  }
  if (files.some((file) => !allowedImage.test(file.name))) {
    setFlowerStatus('Choose JPG, PNG, WEBP, or GIF flower photos.', 'error');
    flowerUploadInput.value = '';
    return;
  }
  if (files.some((file) => file.size === 0 || file.size > 10 * 1024 * 1024)) {
    setFlowerStatus('Each flower photo must be between 1 byte and 10 MB.', 'error');
    flowerUploadInput.value = '';
    return;
  }
  if (note.length > 500) {
    setFlowerStatus('Flower notes can be up to 500 characters.', 'error');
    flowerUploadInput.value = '';
    return;
  }

  postFlowerPhotoBtn.disabled = true;
  flowerUploadBtn.disabled = true;
  try {
    const sharedServer = await ensureSharedServer();
    let preservedGifCount = 0;
    for (let index = 0; index < files.length; index += 1) {
      setFlowerStatus('Preparing flower photo ' + (index + 1) + ' of ' + files.length + '…');
      const prepared = await removeFlowerBackground(files[index], () => {
        setFlowerStatus('Loading the cut-out model. First use may download about 219 MB…');
      });
      if (prepared.skipped) {
        if (/\.gif$/i.test(files[index].name) || files[index].type === 'image/gif') preservedGifCount += 1;
        setFlowerStatus(prepared.skipped + ' Saving photo ' + (index + 1) + ' of ' + files.length + '…');
      } else {
        setFlowerStatus('Background removed. Saving photo ' + (index + 1) + ' of ' + files.length + '…');
      }

      if (sharedServer) {
        const result = await saveFlowerImage(prepared.file, note);
        const nextNotes = result.flowerNotes || { ...flowerNotes };
        if (note && !nextNotes[result.image]) nextNotes[result.image] = note;
        setFlowerContent(result.flowerImages || [...flowerImageUrls, result.image], flowerLink, nextNotes, flowerLinkNote);
      } else {
        const localUrl = URL.createObjectURL(prepared.file);
        const nextNotes = { ...flowerNotes };
        if (note) nextNotes[localUrl] = note;
        setFlowerContent([...flowerImageUrls, localUrl], flowerLink, nextNotes, flowerLinkNote);
      }
    }
    const preservedMessage = preservedGifCount
      ? ' GIF animation was preserved for ' + preservedGifCount + ' file' + (preservedGifCount === 1 ? '' : 's') + '; background cleanup was skipped for those files.'
      : '';
    flowerPhotoForm.reset();
    flowerUploadInput.value = '';
    flowerSelectedFile.textContent = 'Choose one JPG, PNG, WEBP, or GIF · up to 10 MB';
    flowerUploadBtn.textContent = 'Choose a flower photo';
    showFlowerEditor('choices');
    setFlowerStatus('Flower and note posted' + (sharedServer ? ' to the shared display.' : ' for this visit only.') + preservedMessage, sharedServer ? '' : 'local');
  } catch (error) {
    console.error('Flower photo upload failed:', error);
    setFlowerStatus(error.message || 'Flower photos could not be uploaded. Please try again.', 'error');
  } finally {
    postFlowerPhotoBtn.disabled = false;
    flowerUploadBtn.disabled = false;
  }
});

prevTrackBtn.addEventListener('click', () => {
  loadTrack(currentTrackIndex - 1);
});

nextTrackBtn.addEventListener('click', () => {
  loadTrack(currentTrackIndex + 1);
});

playPauseBtn.addEventListener('click', toggleAudio);
importMusicBtn.addEventListener('click', () => musicUploadInput.click());
musicUploadInput.addEventListener('change', (event) => {
  importMusicFile(event.target.files && event.target.files[0]);
});
loveSong.volume = 0.9;
loveSong.preload = 'metadata';
loadTrack(currentTrackIndex);

loveSong.addEventListener('loadedmetadata', () => {
  updateTimeDisplay();
});

loveSong.addEventListener('timeupdate', () => {
  syncProgressBar();
  updateTimeDisplay();
});

loveSong.addEventListener('play', () => {
  playPauseBtn.textContent = 'Pause';
});

loveSong.addEventListener('pause', () => {
  playPauseBtn.textContent = 'Play';
});

loveSong.addEventListener('ended', () => {
  playPauseBtn.textContent = 'Play';
  syncProgressBar();
  updateTimeDisplay();
});

prevTrackBtn.addEventListener('keydown', (event) => {
  if (event.key === 'Enter' || event.key === ' ') {
    loadTrack(currentTrackIndex - 1);
  }
});

nextTrackBtn.addEventListener('keydown', (event) => {
  if (event.key === 'Enter' || event.key === ' ') {
    loadTrack(currentTrackIndex + 1);
  }
});

progressBar.addEventListener('input', () => {
  if (!loveSong.duration) return;
  const seekTime = (progressBar.value / 100) * loveSong.duration;
  loveSong.currentTime = seekTime;
  updateTimeDisplay();
});

loveSong.addEventListener('canplay', () => {
  console.log('Audio is ready to play:', loveSong.currentSrc);
});

loveSong.addEventListener('error', () => {
  const err = loveSong.error;
  console.warn('Failed to load audio. Error code:', err ? err.code : 'none', 'Source:', loveSong.currentSrc);
  alert(`Audio could not be loaded: ${loveSong.currentSrc}. Please verify the music file is in the music folder and the path is correct.`);
});

loadLocalCommunityContent();

revealBtn.addEventListener('click', () => {
  window.location.assign('/Gift/');
});

imageModalClose.addEventListener('click', closeModal);
imageModal.addEventListener('click', (event) => {
  const backdrop = imageModal.querySelector('.modal-backdrop');
  if (event.target === imageModal || event.target === backdrop) {
    closeModal();
  }
});

heroUploadBtn.addEventListener('click', () => heroUploadInput.click());
heroPhoto.addEventListener('click', () => heroUploadInput.click());

heroUploadInput.addEventListener('change', async (event) => {
  const file = event.target.files[0];
  if (!file) return;

  if (serverAvailable) {
    try {
      const form = new FormData();
      form.append('file', file);

      const res = await fetch('/api/upload/hero', {
        method: 'POST',
        body: form,
      });

      if (!res.ok) throw new Error('Hero upload failed');
      const j = await res.json();
      if (j && j.url) {
        setHeroImage(j.url);
        saveHeroImage(j.url);
      }
    } catch (err) {
      console.error('Hero upload failed; image not saved to shared storage.', err);
      alert('Upload failed. Your hero photo was not saved to the shared server. Please try again.');
      return;
    }
  } else {
    const reader = new FileReader();
    reader.onload = () => {
      heroPhoto.src = reader.result;
      saveHeroImage(reader.result);
    };
    reader.readAsDataURL(file);
  }

  event.target.value = '';
});

viewGalleryBtn.addEventListener('click', () => openGalleryPopup(0, 'photos'));
viewVideosBtn.addEventListener('click', () => openGalleryPopup(0, 'videos'));
galleryAddInput.addEventListener('change', async (event) => {
  const targetIndex = Number(currentGalleryTarget);
  const files = Array.from(event.target.files || []).filter((file) => file.type.startsWith('image/'));
  if (!Number.isInteger(targetIndex) || targetIndex < 0 || targetIndex > 2) {
    event.target.value = '';
    alert('Choose a gallery before adding photos.');
    return;
  }

  if (!files.length) {
    event.target.value = '';
    return;
  }

  if (serverAvailable) {
    // upload each file to server with the target container index
    for (const file of files) {
      try {
        const form = new FormData();
        form.append('file', file);
        form.append('index', String(targetIndex));

        const res = await fetch('/api/upload', {
          method: 'POST',
          body: form,
        });

        if (!res.ok) throw new Error('Upload failed');
        const j = await res.json();
        if (j && j.url) {
          addGalleryImages(targetIndex, [j.url]);
        }
      } catch (err) {
        console.error('Server upload failed; image not saved to shared storage.', err);
        alert('Upload failed. The image was not saved to the shared server. Please try again.');
        return;
      }
    }
    await refreshGalleryStateFromServer();
  } else {
    // fallback to client-side localStorage DataURLs when the API server is unavailable
    for (const file of files) {
      const reader = new FileReader();
      reader.onload = () => {
        addGalleryImages(targetIndex, [reader.result]);
      };
      reader.readAsDataURL(file);
    }
  }

  event.target.value = '';
});

galleryVideoAddInput.addEventListener('change', async (event) => {
  const albumIndex = Number(currentGalleryTarget);
  const files = Array.from(event.target.files || []);
  if (!Number.isInteger(albumIndex) || albumIndex < 0 || albumIndex > 2) {
    event.target.value = '';
    setGalleryVideoStatus('Choose an album before adding videos.', 'error');
    return;
  }
  if (!files.length) return;

  const allowedExtensions = new Set(Object.keys(GALLERY_VIDEO_MIME_TYPES));
  const invalidFile = files.find((file) => !allowedExtensions.has(file.name.slice(file.name.lastIndexOf('.')).toLowerCase()));
  if (invalidFile) {
    event.target.value = '';
    setGalleryVideoStatus('Choose MP4, WEBM, MOV, or M4V videos.', 'error');
    return;
  }
  const tooLarge = files.find((file) => file.size === 0 || file.size > MAX_GALLERY_VIDEO_SIZE);
  if (tooLarge) {
    event.target.value = '';
    setGalleryVideoStatus('Each video must be between 1 byte and 32 MB.', 'error');
    return;
  }

  galleryVideoUploadInProgress = true;
  refreshPopupDetail();
  try {
    const sharedServer = await ensureSharedServer();
    for (let index = 0; index < files.length; index += 1) {
      setGalleryVideoStatus(`Uploading video ${index + 1} of ${files.length} to ${galleryContainerLabels[albumIndex]}…`);
      if (sharedServer) {
        const result = await saveGalleryVideo(files[index], albumIndex);
        if (result.galleryVideos) {
          setGalleryVideoState(result.galleryVideos);
        } else if (result.video) {
          setGalleryVideoState({
            ...galleryVideoState,
            [albumIndex]: [...galleryVideoState[albumIndex], result.video],
          });
        }
      } else {
        const localUrl = URL.createObjectURL(files[index]);
        setGalleryVideoState({
          ...galleryVideoState,
          [albumIndex]: [...galleryVideoState[albumIndex], localUrl],
        });
      }
    }
    setGalleryVideoStatus(sharedServer
      ? `${files.length} video${files.length === 1 ? '' : 's'} saved to ${galleryContainerLabels[albumIndex]}.`
      : `Added to ${galleryContainerLabels[albumIndex]} for this visit only. Start the Flask server to share videos.`, sharedServer ? '' : 'local');
  } catch (error) {
    console.error('Gallery video upload failed:', error);
    setGalleryVideoStatus(error.message || 'The video could not be uploaded. Please try again.', 'error');
  } finally {
    galleryVideoUploadInProgress = false;
    refreshPopupDetail();
    event.target.value = '';
  }
});

galleryPopup.addEventListener('click', (event) => {
  const backdrop = galleryPopup.querySelector('.modal-backdrop');
  if (event.target === galleryPopup || event.target === galleryPopupClose || event.target === backdrop) {
    closeGalleryPopup();
  }
});

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('Unable to read file'));
    reader.readAsDataURL(file);
  });
}

async function saveGalleryVideo(file, albumIndex) {
  const extension = file.name.slice(file.name.lastIndexOf('.')).toLowerCase();
  const contentType = GALLERY_VIDEO_MIME_TYPES[extension];
  const signResponse = await fetch('/api/gallery-video-upload-url', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ index: albumIndex, filename: file.name, size: file.size, contentType }),
  });
  const upload = await signResponse.json().catch(() => ({}));

  if (signResponse.status === 501 && upload.localFallback) {
    const form = new FormData();
    form.append('file', file);
    form.append('index', String(albumIndex));
    const response = await fetch('/api/upload/video', { method: 'POST', body: form });
    const result = await response.json().catch(() => ({}));
    if (!response.ok || !result.video) {
      throw new Error(result.error || 'The video could not be saved to this album.');
    }
    return result;
  }

  if (!signResponse.ok || !upload.signedUrl || !upload.path) {
    throw new Error(upload.error || 'Could not prepare the video upload.');
  }

  const storageResponse = await fetch(upload.signedUrl, {
    method: 'PUT',
    headers: { 'Content-Type': contentType },
    body: file,
  });
  const storageResult = await storageResponse.json().catch(() => ({}));
  if (!storageResponse.ok) {
    throw new Error(storageResult.message || storageResult.error || 'Supabase could not save this video.');
  }

  const completeResponse = await fetch('/api/gallery-video-upload-complete', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ path: upload.path, index: albumIndex }),
  });
  const result = await completeResponse.json().catch(() => ({}));
  if (!completeResponse.ok || !result.video) {
    throw new Error(result.error || 'The video uploaded but could not be added to the selected album.');
  }
  return result;
}

(function () {
  (async function initSync() {
    loadDeletedGalleryUrls();
    let localSaved = getLocalGalleryState();
    const localVideos = getLocalGalleryVideoState();

    try {
      const res = await fetch('/api/state', { cache: 'no-store' });
      if (res.ok) {
        serverAvailable = true;
        const json = await res.json();
        galleryVideoState = mergeGalleryVideoState(json?.galleryVideos || {}, localVideos);
        saveGalleryVideos();
        // Apply the hero image as soon as server state arrives. Gallery sync can
        // involve large files, so it must not delay restoring the main photo.
        if (json && json.heroImage) {
          setHeroImage(json.heroImage);
          saveHeroImage(json.heroImage);
        }
        if (json && Array.isArray(json.musicTracks)) {
          setServerMusicTracks(json.musicTracks);
        }
        if (json && Array.isArray(json.notes)) {
          setNotesState(json.notes);
        }
        if (json && (Array.isArray(json.flowerImages) || Object.prototype.hasOwnProperty.call(json, 'flowerLink'))) {
          setFlowerContent(json.flowerImages || [], json.flowerLink || '', json.flowerNotes || {}, json.flowerLinkNote || '');
        }
        const norm = { 0: [], 1: [], 2: [] };
        if (json && json.galleryState) {
          // normalize keys (server may return string keys)
          for (const k in json.galleryState) {
            const idx = Number(k);
            if (!Number.isNaN(idx) && Array.isArray(json.galleryState[k])) {
              norm[idx] = json.galleryState[k];
            }
          }
        }

        await syncDeletedGalleryUrlsToServer();
        localSaved = await syncLocalGalleryToServer(localSaved);
        const latestServerState = (await fetchServerGalleryState()) || norm;
        galleryState = applyDeletionFilter(mergeGalleryState(latestServerState, localSaved));

        if (!json || !json.heroImage) {
          const localHero = localStorage.getItem(savedHeroImageKey);
          if (localHero) {
            const syncedHero = await syncLocalHeroToServer(localHero);
            if (syncedHero) {
              setHeroImage(syncedHero);
            }
          }
        }
      } else {
        serverAvailable = false;
      }
    } catch (e) {
      serverAvailable = false;
    }

    if (!serverAvailable) {
      loadSavedHeroImage();
      loadSavedGalleryImages();
    } else {
      saveGalleryImages();
      refreshGalleryGrid();
      // start polling so other devices' uploads appear without refresh
      setInterval(async () => {
        try {
          await syncDeletedGalleryUrlsToServer();
          const r = await fetch('/api/state', { cache: 'no-store' });
          if (!r.ok) return;
          const s = await r.json();
          if (s && Array.isArray(s.musicTracks)) {
            setServerMusicTracks(s.musicTracks);
          }
          if (s && s.galleryVideos) {
            const nextVideos = mergeGalleryVideoState(s.galleryVideos, getLocalGalleryVideoState());
            if (JSON.stringify(nextVideos) !== JSON.stringify(galleryVideoState)) {
              setGalleryVideoState(nextVideos);
            }
          }
          if (s && Array.isArray(s.notes) && JSON.stringify(normalizeNotes(s.notes)) !== JSON.stringify(notesState)) {
            setNotesState(s.notes);
          }
          if (s && (Array.isArray(s.flowerImages) || Object.prototype.hasOwnProperty.call(s, 'flowerLink'))) {
            const nextFlowerImages = Array.isArray(s.flowerImages) ? s.flowerImages : [];
            const nextFlowerLink = normalizeCanvaLink(s.flowerLink || '');
            const nextFlowerNotes = s.flowerNotes && typeof s.flowerNotes === 'object' ? s.flowerNotes : {};
            const nextFlowerLinkNote = typeof s.flowerLinkNote === 'string' ? s.flowerLinkNote : '';
            if (
              JSON.stringify(nextFlowerImages) !== JSON.stringify(flowerImageUrls)
              || nextFlowerLink !== flowerLink
              || JSON.stringify(nextFlowerNotes) !== JSON.stringify(flowerNotes)
              || nextFlowerLinkNote !== flowerLinkNote
            ) {
              setFlowerContent(nextFlowerImages, nextFlowerLink, nextFlowerNotes, nextFlowerLinkNote);
            }
          }
          if (s && s.galleryState) {
            const norm2 = { 0: [], 1: [], 2: [] };
            for (const k in s.galleryState) {
              const idx = Number(k);
              if (!Number.isNaN(idx) && Array.isArray(s.galleryState[k])) {
                norm2[idx] = s.galleryState[k];
              }
            }
            const merged = mergeGalleryState(norm2, getLocalGalleryState());
            const filtered = applyDeletionFilter(merged);
            const before = JSON.stringify(galleryState);
            const after = JSON.stringify(filtered);
            if (before !== after) {
              galleryState = filtered;
              saveGalleryImages();
              saveDeletedGalleryUrls();
              refreshGalleryGrid();
              if (galleryPopup.classList.contains('active')) refreshPopupGrid();
              if (popupDetail.innerHTML.trim() !== '') refreshPopupDetail();
            }
          }
        } catch (e) {
          /* ignore polling errors */
        }
      }, 5000);
    }
  })();
})();

window.addEventListener('load', () => {
  history.replaceState(null, '', '#home');
  window.setTimeout(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
  }, 0);
});

const heartCursor = document.createElement('div');
heartCursor.className = 'heart-cursor';
document.body.appendChild(heartCursor);

window.addEventListener('mousemove', (event) => {
  heartCursor.style.left = `${event.clientX - 12}px`;
  heartCursor.style.top = `${event.clientY - 12}px`;
});

window.addEventListener('click', (event) => {
  const sparkle = document.createElement('span');
  sparkle.className = 'sparkle';
  sparkle.style.left = `${event.clientX}px`;
  sparkle.style.top = `${event.clientY}px`;
  document.body.appendChild(sparkle);
  setTimeout(() => sparkle.remove(), 900);
});
