import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
	base: './',
	plugins: [react()],
	server: {
		port: 5173,
		proxy: {
			'/sv-ap1': {
				target: 'http://127.0.0.1:3201',
				changeOrigin: true,
				rewrite: (path) => path.replace(/^\/sv-ap1/, ''),
			},
		},
	},
});
