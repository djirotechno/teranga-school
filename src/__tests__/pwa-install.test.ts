import { describe, expect, it } from 'vitest';
import {
  detectIosBrowser,
  detectPwaPlatform,
  isInAppBrowser,
} from '@/lib/pwa-install';

describe('PWA install detection helpers', () => {
  describe('detectPwaPlatform', () => {
    it('détecte iPhone Safari comme ios', () => {
      const ua =
        'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1';
      expect(detectPwaPlatform(ua, 5, 'iPhone')).toBe('ios');
    });

    it('détecte iPadOS 13+ (Macintosh avec tactile) comme ios', () => {
      const ua =
        'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15';
      expect(detectPwaPlatform(ua, 5, 'MacIntel')).toBe('ios');
    });

    it('détecte Android Chrome comme android', () => {
      const ua =
        'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/123.0.0.0 Mobile Safari/537.36';
      expect(detectPwaPlatform(ua, 5, 'Linux armv81')).toBe('android');
    });

    it('détecte un ordinateur Windows/macOS sans tactile comme desktop', () => {
      const ua =
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36';
      expect(detectPwaPlatform(ua, 0, 'Win32')).toBe('desktop');
    });
  });

  describe('isInAppBrowser', () => {
    it('détecte WhatsApp, Instagram, Facebook et WebView Android', () => {
      expect(isInAppBrowser('WhatsApp/2.24.5 i')).toBe(true);
      expect(isInAppBrowser('Mozilla/5.0 ... Instagram 320.0.0.0')).toBe(true);
      expect(isInAppBrowser('Mozilla/5.0 ... [FBAN/FBIOS;FBAV/450.0]')).toBe(true);
      expect(
        isInAppBrowser(
          'Mozilla/5.0 (Linux; Android 13; SM-A525F; wv) AppleWebKit/537.36 Chrome/120.0'
        )
      ).toBe(true);
    });

    it('retourne false pour Chrome et Safari standards', () => {
      expect(
        isInAppBrowser(
          'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/123.0.0.0 Mobile Safari/537.36'
        )
      ).toBe(false);
      expect(
        isInAppBrowser(
          'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 Version/17.4 Mobile/15E148 Safari/604.1'
        )
      ).toBe(false);
    });
  });

  describe('detectIosBrowser', () => {
    it('distingue Safari, Chrome iOS et les autres navigateurs iOS', () => {
      expect(
        detectIosBrowser(
          'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) Version/17.4 Mobile/15E148 Safari/604.1'
        )
      ).toBe('safari');
      expect(
        detectIosBrowser(
          'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) CriOS/123.0.6312.52 Mobile/15E148 Safari/604.1'
        )
      ).toBe('chrome');
      expect(
        detectIosBrowser(
          'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) FxiOS/124.0 Mobile/15E148 Safari/605.1.15'
        )
      ).toBe('other');
    });
  });
});
