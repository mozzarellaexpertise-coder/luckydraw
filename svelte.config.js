import adapter from '@sveltejs/adapter-static';

export default {
  kit: {
    adapter: adapter({
      pages: 'dist',
      assets: 'dist',
      fallback: 'index.html', // <--- this enables SPA mode
      strict: false          // <--- ignore dynamic route errors
    })
  }
};