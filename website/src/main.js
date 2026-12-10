import './styles.css';

import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

import { loadLatestRelease } from './manifest';

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Entrance and scroll-reveal motion. Everything is additive: with reduced
 * motion enabled the page stays fully visible and static.
 */
function initMotion() {
  if (reduceMotion) return;

  gsap.registerPlugin(ScrollTrigger);

  const heroItems = document.querySelectorAll('[data-hero-item]');
  if (heroItems.length > 0) {
    gsap.from(heroItems, {
      y: 24,
      opacity: 0,
      duration: 0.8,
      ease: 'power3.out',
      stagger: 0.08,
    });
  }

  const heroVisual = document.querySelectorAll('[data-float]');
  if (heroVisual.length > 0) {
    gsap.from(heroVisual, {
      y: 34,
      opacity: 0,
      scale: 0.96,
      duration: 0.9,
      ease: 'power3.out',
      stagger: 0.12,
      delay: 0.15,
    });
  }

  document.querySelectorAll('[data-reveal]').forEach((element) => {
    gsap.from(element, {
      y: 28,
      opacity: 0,
      duration: 0.7,
      ease: 'power3.out',
      scrollTrigger: {
        trigger: element,
        start: 'top 86%',
        once: true,
      },
    });
  });
}

function formatDate(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Unknown date';
  return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(date);
}

function formatSize(bytes) {
  const size = Number(bytes);
  if (!Number.isFinite(size) || size <= 0) return null;
  if (size >= 1024 * 1024) return `${(size / (1024 * 1024)).toFixed(1)} MB`;
  return `${Math.round(size / 1024)} KB`;
}

function setText(selector, value) {
  const element = document.querySelector(selector);
  if (element && value) element.textContent = value;
}

/**
 * Fill the download card from the manifest, or show a friendly "coming soon"
 * state when the manifest is not published yet.
 */
async function initDownload() {
  const button = document.querySelector('#download-button');
  if (!button) return;

  const status = document.querySelector('#download-status');
  const fallback = document.querySelector('#download-fallback');
  const notes = document.querySelector('#release-notes');

  const { status: state, release, error } = await loadLatestRelease();

  if (state !== 'available') {
    console.warn('Tickit: release manifest unavailable.', error?.message);
    button.setAttribute('aria-disabled', 'true');
    button.textContent = 'Downloads coming soon';
    if (status) {
      status.textContent =
        'The first public Android build is being prepared. Check back shortly.';
    }
    if (fallback) fallback.hidden = false;
    return;
  }

  button.href = release.apkUrl;
  button.removeAttribute('aria-disabled');
  button.textContent = `Download Tickit ${release.version}`;

  setText('#release-version', release.version);
  setText('#release-date', release.publishedAt && formatDate(release.publishedAt));
  setText('#release-size', formatSize(release.sizeBytes));
  setText('#release-sha', release.sha256);

  if (status) {
    status.textContent = 'Signed APK · updates are checked inside the app.';
  }

  if (notes && release.notes) {
    notes.textContent = release.notes;
  }
}

initMotion();
void initDownload();
