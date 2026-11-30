// Preload the selected Chinese font before text is translated.
try {
  const language = localStorage.getItem('ouronex.language');
  const fonts = {
    'zh-CN': '/assets/fonts/noto-sans-sc-cjk.woff2',
    'zh-TW': '/assets/fonts/noto-sans-tc-cjk.woff2',
  };
  if (Object.hasOwn(fonts, language)) {
    const link = document.createElement('link');
    link.rel = 'preload';
    link.as = 'font';
    link.type = 'font/woff2';
    link.crossOrigin = 'anonymous';
    link.href = fonts[language];
    document.head.appendChild(link);
  }
} catch {
  // The stylesheet can load the font when browser storage is unavailable.
}
